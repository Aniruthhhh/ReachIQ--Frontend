'use client';

import { useParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { useEffect, useState, useRef } from 'react';
import { apiFetch, formatNumber } from '@/lib/api';
import { io as socketIo } from 'socket.io-client';
import { ArrowLeft, Zap, Activity, CheckCircle, Sparkles } from 'lucide-react';
import Link from 'next/link';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer
} from 'recharts';
import clsx from 'clsx';

interface LiveEvent {
  id: string;
  communicationId: string;
  status: string;
  timestamp: Date;
}

const FUNNEL_STAGES = [
  { key: 'sent', label: 'Sent', color: '#6B7280', bg: 'bg-gray-500' },
  { key: 'delivered', label: 'Delivered', color: '#3B82F6', bg: 'bg-blue-500' },
  { key: 'opened', label: 'Opened', color: '#8B5CF6', bg: 'bg-purple-500' },
  { key: 'clicked', label: 'Clicked', color: '#F59E0B', bg: 'bg-amber-500' },
  { key: 'converted', label: 'Converted', color: '#22C55E', bg: 'bg-green-500' },
];

function AnimatedCounter({ value }: { value: number }) {
  const [displayed, setDisplayed] = useState(0);
  useEffect(() => {
    const diff = value - displayed;
    if (diff === 0) return;
    const step = Math.max(1, Math.floor(Math.abs(diff) / 10));
    const timer = setInterval(() => {
      setDisplayed(prev => {
        const next = prev + (diff > 0 ? step : -step);
        if ((diff > 0 && next >= value) || (diff < 0 && next <= value)) {
          clearInterval(timer);
          return value;
        }
        return next;
      });
    }, 50);
    return () => clearInterval(timer);
  }, [value]);
  return <span>{formatNumber(displayed)}</span>;
}

function FunnelBar({ label, value, total, color, bg }: any) {
  const pct = total > 0 ? (value / total) * 100 : 0;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-text-primary">{label}</span>
        <div className="flex items-center gap-3">
          <span className="text-xs text-text-secondary">{pct.toFixed(1)}%</span>
          <span className="text-sm font-bold text-text-primary w-12 text-right"><AnimatedCounter value={value} /></span>
        </div>
      </div>
      <div className="progress-bar">
        <motion.div
          className={`progress-fill ${bg}`}
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.8, ease: 'easeOut', delay: 0.2 }}
        />
      </div>
    </div>
  );
}

function EventBadge({ status }: { status: string }) {
  const config: Record<string, { color: string; label: string }> = {
    sent: { color: 'bg-gray-100 text-gray-700', label: '📤 Sent' },
    delivered: { color: 'bg-blue-50 text-blue-700', label: '✅ Delivered' },
    opened: { color: 'bg-purple-50 text-purple-700', label: '👁 Opened' },
    clicked: { color: 'bg-amber-50 text-amber-700', label: '🖱 Clicked' },
    converted: { color: 'bg-green-50 text-green-700', label: '💰 Converted' },
    failed: { color: 'bg-red-50 text-red-700', label: '❌ Failed' },
  };
  const c = config[status] || config.sent;
  return <span className={`badge ${c.color} text-xs`}>{c.label}</span>;
}

export default function LiveMonitorPage() {
  const params = useParams();
  const router = useRouter();
  const [liveEvents, setLiveEvents] = useState<LiveEvent[]>([]);
  const [stats, setStats] = useState<any>({ sent: 0, delivered: 0, opened: 0, clicked: 0, converted: 0, failed: 0 });
  const [chartData, setChartData] = useState<any[]>([]);
  const [campaignStatus, setCampaignStatus] = useState<string>('active');
  const eventListRef = useRef<HTMLDivElement>(null);

  const { data: campaign, refetch: refetchCampaign } = useQuery({
    queryKey: ['campaign', params.id],
    queryFn: () => apiFetch<any>(`/api/campaigns/${params.id}`),
    refetchInterval: 3000,
  });

  // Poll stats every 2s
  const { data: liveStats } = useQuery({
    queryKey: ['campaign-stats', params.id],
    queryFn: () => apiFetch<any>(`/api/campaigns/${params.id}/stats`),
    refetchInterval: 2000,
  });

  useEffect(() => {
    if (liveStats) setStats(liveStats);
  }, [liveStats]);

  useEffect(() => {
    if (campaign?.status) setCampaignStatus(campaign.status);
  }, [campaign?.status]);

  // Socket.io for real-time events
  useEffect(() => {
    const socket = socketIo('http://localhost:3001', { transports: ['websocket'] });

    socket.on('communication:update', (data: any) => {
      if (data.campaignId === params.id) {
        const event: LiveEvent = {
          id: Date.now().toString(),
          communicationId: data.communicationId,
          status: data.status,
          timestamp: new Date(),
        };
        setLiveEvents(prev => {
          if (prev.some(e => e.communicationId === data.communicationId && e.status === data.status)) {
            return prev;
          }
          return [event, ...prev].slice(0, 50);
        });

        // Update chart
        setChartData(prev => {
          const now = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
          const last = prev[prev.length - 1];
          if (last?.time === now) {
            return [...prev.slice(0, -1), { ...last, [data.status]: (last[data.status] || 0) + 1 }];
          }
          return [...prev, { time: now, [data.status]: 1 }].slice(-20);
        });
      }
    });

    socket.on('campaign:completed', (data: any) => {
      if (data.campaignId === params.id) {
        setCampaignStatus('completed');
        refetchCampaign();
      }
    });

    socket.on('campaign:cancelled', (data: any) => {
      if (data.campaignId === params.id) {
        setCampaignStatus('cancelled');
        refetchCampaign();
      }
    });

    return () => { socket.disconnect(); };
  }, [params.id]);

  // Sync liveEvents and chartData from polled campaign communications (reliable production fallback)
  useEffect(() => {
    if (!campaign || !campaign.communications || campaign.communications.length === 0) return;

    // Map communications to LiveEvent format
    const commEvents = campaign.communications
      .filter((comm: any) => comm.status && comm.status !== 'pending')
      .map((comm: any) => ({
        id: comm.id,
        communicationId: comm.id,
        status: comm.status,
        timestamp: new Date(comm.updated_at || comm.sent_at || Date.now()),
      }))
      .sort((a: any, b: any) => b.timestamp.getTime() - a.timestamp.getTime());

    setLiveEvents(commEvents.slice(0, 50));

    // Generate chart data by grouping events by time
    const statusTimeline: Record<string, any> = {};
    campaign.communications.forEach((comm: any) => {
      if (!comm.updated_at) return;
      const timeStr = new Date(comm.updated_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      if (!statusTimeline[timeStr]) {
        statusTimeline[timeStr] = { time: timeStr, sent: 0, delivered: 0, opened: 0, clicked: 0, converted: 0 };
      }
      statusTimeline[timeStr][comm.status] = (statusTimeline[timeStr][comm.status] || 0) + 1;
    });

    const sortedTimeline = Object.values(statusTimeline)
      .sort((a: any, b: any) => a.time.localeCompare(b.time))
      .slice(-20);

    setChartData(sortedTimeline);
  }, [campaign]);

  useEffect(() => {
    if (eventListRef.current) {
      eventListRef.current.scrollTop = 0;
    }
  }, [liveEvents.length]);

  const total = stats.sent || 1;
  const isCompleted = campaignStatus === 'completed';

  return (
    <div className="page-content">
      <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} className="page-header">
        <Link href="/dashboard/campaigns" className="btn-ghost mb-4 inline-flex">
          <ArrowLeft className="w-4 h-4" /> Back to Campaigns
        </Link>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div>
              <div className="flex items-center gap-2 mb-1">
                {isCompleted ? (
                  <><CheckCircle className="w-3.5 h-3.5 text-green-500" /><span className="text-xs font-medium text-green-600">Campaign completed</span></>
                ) : (
                  <><div className="live-dot" /><span className="text-xs font-medium text-text-secondary">Live tracking</span></>
                )}
              </div>
              <h1 className="page-title">{campaign?.name || 'Campaign Monitor'}</h1>
            </div>
          </div>
          {isCompleted && (
            <Link href="/dashboard/reports">
              <motion.button
                className="btn-primary"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                whileHover={{ scale: 1.03 }}
              >
                <Sparkles className="w-4 h-4" /> View AI Insights Report
              </motion.button>
            </Link>
          )}
        </div>
      </motion.div>

      {/* Completed Banner */}
      <AnimatePresence>
        {isCompleted && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="mb-6 p-4 bg-gradient-to-r from-green-50 to-emerald-50 rounded-xl border border-green-200 flex items-center gap-4"
          >
            <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0">
              <CheckCircle className="w-5 h-5 text-green-600" />
            </div>
            <div className="flex-1">
              <p className="font-semibold text-green-800 text-sm">Campaign completed successfully!</p>
              <p className="text-xs text-green-600 mt-0.5">
                All {stats.sent} messages dispatched. {stats.converted} conversions recorded.
                Click "View AI Insights Report" to see your post-campaign intelligence.
              </p>
            </div>
            <Link href="/dashboard/reports">
              <button className="btn-primary text-xs py-2 px-4 bg-green-600 hover:bg-green-700 border-green-600">
                <Sparkles className="w-3.5 h-3.5" /> View Report
              </button>
            </Link>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Stats Grid */}
      <motion.div
        className="grid grid-cols-3 lg:grid-cols-6 gap-3 mb-6"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
      >
        {FUNNEL_STAGES.map((stage, i) => (
          <motion.div
            key={stage.key}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 + i * 0.06 }}
            className="card text-center py-4"
          >
            <div className={`text-2xl font-bold mb-1`} style={{ color: stage.color }}>
              <AnimatedCounter value={stats[stage.key] || 0} />
            </div>
            <div className="text-xs text-text-secondary font-medium">{stage.label}</div>
          </motion.div>
        ))}
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Funnel */}
        <motion.div
          className="lg:col-span-2 card"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <h2 className="section-title mb-6">Delivery Funnel</h2>
          <div className="space-y-5">
            {FUNNEL_STAGES.map(stage => (
              <FunnelBar
                key={stage.key}
                label={stage.label}
                value={stats[stage.key] || 0}
                total={total}
                color={stage.color}
                bg={stage.bg}
              />
            ))}
          </div>

          {/* Chart */}
          <div className="mt-8">
            <h3 className="text-sm font-semibold text-text-secondary mb-4">Real-Time Activity</h3>
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height={160}>
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="colorDelivered" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="colorConverted" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#22C55E" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#22C55E" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
                  <XAxis dataKey="time" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Area type="monotone" dataKey="delivered" stroke="#3B82F6" fill="url(#colorDelivered)" strokeWidth={2} />
                  <Area type="monotone" dataKey="converted" stroke="#22C55E" fill="url(#colorConverted)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[160px] flex items-center justify-center text-text-secondary text-sm">
                <Activity className="w-4 h-4 mr-2" />
                Waiting for live events...
              </div>
            )}
          </div>
        </motion.div>

        {/* Live Event Feed */}
        <motion.div
          className="card"
          initial={{ opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.3 }}
        >
          <div className="flex items-center gap-2 mb-4">
            {isCompleted ? <CheckCircle className="w-3.5 h-3.5 text-green-500" /> : <div className="live-dot" />}
            <h2 className="section-title">Live Event Feed</h2>
          </div>
          <div ref={eventListRef} className="space-y-2 max-h-[500px] overflow-auto">
            <AnimatePresence initial={false}>
              {liveEvents.length === 0 ? (
                <div className="text-center py-12 text-text-secondary text-sm">
                  <Zap className="w-6 h-6 mx-auto mb-2 opacity-30" />
                  <p>Events will appear here in real-time</p>
                </div>
              ) : (
                liveEvents.map(event => (
                  <motion.div
                    key={event.id}
                    initial={{ opacity: 0, x: 12, height: 0 }}
                    animate={{ opacity: 1, x: 0, height: 'auto' }}
                    className="flex items-center justify-between py-2 border-b border-border last:border-0"
                  >
                    <EventBadge status={event.status} />
                    <span className="text-xs text-text-secondary">
                      {event.timestamp.toLocaleTimeString('en-IN')}
                    </span>
                  </motion.div>
                ))
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

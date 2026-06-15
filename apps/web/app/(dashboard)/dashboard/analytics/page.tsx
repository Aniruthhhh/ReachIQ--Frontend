'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  BarChart, Bar, LineChart, Line, AreaChart, Area,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, PieChart, Pie, Cell
} from 'recharts';
import { apiFetch, formatCurrency, channelLabel } from '@/lib/api';
import { Download } from 'lucide-react';
import clsx from 'clsx';

const DATE_FILTERS = [
  { label: '7 Days', value: '7' },
  { label: '30 Days', value: '30' },
  { label: '90 Days', value: '90' },
];

const CHANNEL_COLORS: Record<string, string> = {
  whatsapp: '#22C55E',
  email: '#3B82F6',
  sms: '#F59E0B',
};

const PIE_COLORS = ['#7C3AED', '#3B82F6', '#22C55E', '#F59E0B', '#EF4444'];

function ChartCard({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <motion.div
      className="card"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <div className="mb-5">
        <h3 className="font-semibold text-text-primary">{title}</h3>
        {subtitle && <p className="text-xs text-text-secondary mt-0.5">{subtitle}</p>}
      </div>
      {children}
    </motion.div>
  );
}

export default function AnalyticsPage() {
  const [days, setDays] = useState('30');

  const { data: trends, isLoading: trendsLoading } = useQuery({
    queryKey: ['analytics-trends', days],
    queryFn: () => apiFetch<any[]>(`/api/analytics/trends?days=${days}`),
  });

  const { data: channelData, isLoading: channelLoading } = useQuery({
    queryKey: ['channel-comparison'],
    queryFn: () => apiFetch<any[]>('/api/analytics/channel-comparison'),
  });

  const { data: campaigns, isLoading: campaignsLoading } = useQuery({
    queryKey: ['analytics-campaigns', days],
    queryFn: () => apiFetch<any[]>(`/api/analytics/campaigns?days=${days}`),
  });

  // Funnel data from latest campaign
  const funnelData = campaigns?.[0] ? [
    { stage: 'Sent', value: campaigns[0].sent, fill: '#6B7280' },
    { stage: 'Delivered', value: campaigns[0].delivered, fill: '#3B82F6' },
    { stage: 'Opened', value: campaigns[0].opened, fill: '#8B5CF6' },
    { stage: 'Clicked', value: campaigns[0].clicked, fill: '#F59E0B' },
    { stage: 'Converted', value: campaigns[0].converted, fill: '#22C55E' },
  ] : [];

  // Channel pie data
  const channelPie = (channelData || []).map((c: any, i: number) => ({
    name: channelLabel(c.channel),
    value: c.sent,
    color: PIE_COLORS[i] || '#ccc',
  }));

  const exportCSV = () => {
    if (!campaigns || campaigns.length === 0) return;
    const headers = ['Campaign', 'Channel', 'Sent', 'Delivered', 'Opened', 'Clicked', 'Converted', 'Open Rate %', 'CTR %', 'Conversion %', 'Revenue Influenced'];
    const rows = campaigns.map((c: any) => [
      `"${c.name}"`, channelLabel(c.channel), c.sent, c.delivered, c.opened, c.clicked, c.converted,
      c.openRate, c.clickRate, c.conversionRate, c.revenueInfluenced || 0
    ]);
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reachiq-analytics-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="page-content">
      <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} className="page-header">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="page-title">Analytics</h1>
            <p className="page-subtitle text-text-secondary text-sm leading-relaxed mt-1">Deep dive into your campaign performance and customer engagement.</p>
          </div>
          <div className="flex gap-1 bg-white/5 rounded-xl p-1 border border-white/5 backdrop-blur-md">
            {DATE_FILTERS.map(f => (
              <button
                key={f.value}
                onClick={() => setDays(f.value)}
                className={clsx(
                  'px-4 py-1.5 rounded-lg text-sm font-medium transition-all duration-150',
                  days === f.value ? 'bg-primary-500/25 border border-primary-500/35 text-purple-300 shadow-sm' : 'text-text-secondary hover:text-text-primary'
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </motion.div>

      {/* Top KPIs */}
      {!campaignsLoading && campaigns && campaigns.length > 0 && (
        <motion.div
          className="grid grid-cols-4 gap-4 mb-6"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          {[
            { label: 'Avg. Open Rate', value: `${(campaigns.reduce((s: number, c: any) => s + c.openRate, 0) / campaigns.length).toFixed(1)}%`, bg: 'rgba(59, 130, 246, 0.06)', border: 'rgba(59, 130, 246, 0.18)', text: '#60A5FA' },
            { label: 'Avg. Click Rate', value: `${(campaigns.reduce((s: number, c: any) => s + c.clickRate, 0) / campaigns.length).toFixed(1)}%`, bg: 'rgba(168, 85, 247, 0.06)', border: 'rgba(168, 85, 247, 0.18)', text: '#C084FC' },
            { label: 'Avg. Conversion', value: `${(campaigns.reduce((s: number, c: any) => s + c.conversionRate, 0) / campaigns.length).toFixed(1)}%`, bg: 'rgba(16, 185, 129, 0.06)', border: 'rgba(16, 185, 129, 0.18)', text: '#34D399' },
            { label: 'Revenue Influenced', value: formatCurrency(campaigns.reduce((s: number, c: any) => s + (c.revenueInfluenced || 0), 0)), bg: 'rgba(236, 72, 153, 0.06)', border: 'rgba(236, 72, 153, 0.18)', text: '#F472B6' },
          ].map((kpi, i) => (
            <motion.div 
              key={kpi.label} 
              initial={{ opacity: 0, y: 8 }} 
              animate={{ opacity: 1, y: 0 }} 
              transition={{ delay: 0.1 + i * 0.05 }} 
              className="card relative overflow-hidden"
              style={{ backgroundColor: kpi.bg, borderColor: kpi.border }}
            >
              <div className="absolute top-0 right-0 w-16 h-16 bg-white/2 rounded-full blur-xl pointer-events-none" />
              <div className="text-2xl font-bold mb-1" style={{ color: kpi.text, textShadow: `0 0 10px ${kpi.text}30` }}>{kpi.value}</div>
              <div className="text-xs text-text-secondary">{kpi.label}</div>
            </motion.div>
          ))}
        </motion.div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Engagement Trends */}
        <ChartCard title="Engagement Trends" subtitle={`Last ${days} days`}>
          {trendsLoading ? <div className="shimmer h-64 rounded-xl" /> : (
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={trends || []}>
                <defs>
                  <linearGradient id="gradSent" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6B7280" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#6B7280" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gradOpened" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gradConverted" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22C55E" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#22C55E" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255, 255, 255, 0.05)" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#9CA3AF' }} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#9CA3AF' }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ backgroundColor: 'rgba(12, 10, 24, 0.95)', borderRadius: 12, border: '1px solid rgba(139, 92, 246, 0.2)', color: '#F3F4F6' }} />
                <Legend />
                <Area type="monotone" dataKey="sent" stroke="#6B7280" fill="url(#gradSent)" strokeWidth={2} dot={false} />
                <Area type="monotone" dataKey="opened" stroke="#8B5CF6" fill="url(#gradOpened)" strokeWidth={2} dot={false} />
                <Area type="monotone" dataKey="converted" stroke="#22C55E" fill="url(#gradConverted)" strokeWidth={2} dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        {/* Channel Comparison */}
        <ChartCard title="Channel Performance" subtitle="Open, click & conversion rates by channel">
          {channelLoading ? <div className="shimmer h-64 rounded-xl" /> : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={channelData || []} barSize={28}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255, 255, 255, 0.05)" />
                <XAxis dataKey="channel" tickFormatter={channelLabel} tick={{ fontSize: 11, fill: '#9CA3AF' }} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#9CA3AF' }} tickLine={false} axisLine={false} unit="%" />
                <Tooltip
                  contentStyle={{ backgroundColor: 'rgba(12, 10, 24, 0.95)', borderRadius: 12, border: '1px solid rgba(139, 92, 246, 0.2)', color: '#F3F4F6' }}
                  formatter={(val: any) => `${val}%`}
                />
                <Legend />
                <Bar dataKey="openRate" name="Open Rate" fill="#8B5CF6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="clickRate" name="Click Rate" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="conversionRate" name="Conversion" fill="#22C55E" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        {/* Campaign Funnel */}
        <ChartCard title="Campaign Funnel" subtitle="Best performing campaign breakdown">
          {campaignsLoading ? <div className="shimmer h-64 rounded-xl" /> : (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={funnelData} layout="vertical" barSize={20}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255, 255, 255, 0.05)" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#9CA3AF' }} tickLine={false} />
                <YAxis type="category" dataKey="stage" tick={{ fontSize: 12, fill: '#9CA3AF' }} tickLine={false} width={70} />
                <Tooltip contentStyle={{ backgroundColor: 'rgba(12, 10, 24, 0.95)', borderRadius: 12, border: '1px solid rgba(139, 92, 246, 0.2)', color: '#F3F4F6' }} />
                <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                  {funnelData.map((entry, i) => (
                    <Cell key={i} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        {/* Revenue Trend */}
        <ChartCard title="Revenue Influenced" subtitle="Revenue attributed to campaigns">
          {trendsLoading ? <div className="shimmer h-64 rounded-xl" /> : (
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={trends || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255, 255, 255, 0.05)" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#9CA3AF' }} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#9CA3AF' }} tickLine={false} axisLine={false} tickFormatter={(v: number) => `₹${(v / 1000).toFixed(0)}K`} />
                <Tooltip
                  contentStyle={{ backgroundColor: 'rgba(12, 10, 24, 0.95)', borderRadius: 12, border: '1px solid rgba(139, 92, 246, 0.2)', color: '#F3F4F6' }}
                  formatter={(v: any) => [`₹${v.toLocaleString('en-IN')}`, 'Revenue']}
                />
                <Line type="monotone" dataKey="revenue" stroke="#8B5CF6" strokeWidth={2.5} dot={false} activeDot={{ r: 5 }} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </div>

      {/* Campaign Performance Table */}
      {!campaignsLoading && campaigns && campaigns.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="card p-0 overflow-hidden mt-6 border border-purple-500/10 bg-black/40">
          <div className="px-6 py-4 border-b border-white/5 flex items-center justify-between">
            <h3 className="font-semibold text-text-primary">Campaign Performance Table</h3>
            <button
              onClick={exportCSV}
              className="btn-secondary text-xs flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
          </div>
          <table className="w-full">
            <thead>
              <tr className="border-b border-white/5 bg-white/2">
                {['Campaign', 'Channel', 'Sent', 'Open Rate', 'CTR', 'Conversion', 'Revenue'].map(h => (
                  <th key={h} className="text-left px-6 py-3 text-xs font-semibold text-text-secondary uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {campaigns.slice(0, 8).map((c: any, i: number) => (
                <motion.tr key={c.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.04 }} className="border-b border-white/5 last:border-0 hover:bg-white/5">
                  <td className="px-6 py-3 text-sm font-medium text-text-primary">{c.name}</td>
                  <td className="px-6 py-3"><span className="badge badge-purple text-xs">{channelLabel(c.channel)}</span></td>
                  <td className="px-6 py-3 text-sm text-text-secondary">{c.sent}</td>
                  <td className="px-6 py-3 text-sm text-blue-400 font-semibold">{c.openRate}%</td>
                  <td className="px-6 py-3 text-sm text-purple-400 font-semibold">{c.clickRate}%</td>
                  <td className="px-6 py-3 text-sm text-green-400 font-semibold">{c.conversionRate}%</td>
                  <td className="px-6 py-3 text-sm font-semibold text-text-primary">{formatCurrency(c.revenueInfluenced || 0)}</td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </motion.div>
      )}
    </div>
  );
}

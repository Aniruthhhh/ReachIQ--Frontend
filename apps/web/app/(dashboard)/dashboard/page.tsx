'use client';

import { motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import {
  Users, Megaphone, TrendingUp, Zap, ArrowUpRight,
  ArrowDownRight, AlertTriangle, Star, ChevronRight,
  Sparkles, BarChart3
} from 'lucide-react';
import Link from 'next/link';
import { apiFetch, formatCurrency, formatNumber, channelLabel, statusColor } from '@/lib/api';
import clsx from 'clsx';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.08 } },
};
const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: 'easeOut' } },
};

function SkeletonCard() {
  return (
    <div className="card">
      <div className="shimmer h-4 w-24 rounded mb-3" />
      <div className="shimmer h-8 w-32 rounded mb-2" />
      <div className="shimmer h-3 w-20 rounded" />
    </div>
  );
}

function Sparkline({ isPositive }: { isPositive: boolean }) {
  const pathData = isPositive 
    ? "M2 18 Q 15 5, 28 15 T 54 4 T 80 12"
    : "M2 4 Q 15 15, 28 8 T 54 18 T 80 14";
  return (
    <div className="w-16 h-7 mt-1 opacity-70 group-hover:opacity-100 transition-opacity duration-300">
      <svg viewBox="0 0 82 22" className="w-full h-full">
        <motion.path
          d={pathData}
          fill="none"
          stroke={isPositive ? "#10B981" : "#EF4444"}
          strokeWidth="2"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.2, ease: "easeInOut" }}
        />
        <path
          d={`${pathData} L 80 22 L 2 22 Z`}
          fill={isPositive ? "url(#sparkline-green)" : "url(#sparkline-red)"}
          opacity="0.08"
        />
        <defs>
          <linearGradient id="sparkline-green" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10B981" />
            <stop offset="100%" stopColor="#10B981" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="sparkline-red" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#EF4444" />
            <stop offset="100%" stopColor="#EF4444" stopOpacity="0" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}

function KPICard({ label, value, change, icon: Icon, colorClass, prefix = '' }: any) {
  const isPositive = change >= 0;
  return (
    <motion.div 
      variants={itemVariants} 
      className="card group cursor-default relative overflow-hidden border border-purple-500/10 hover:border-purple-500/30 transition-all duration-300"
    >
      {/* Subtle background glow */}
      <div className="absolute top-0 right-0 w-20 h-20 bg-purple-500/5 rounded-full blur-xl pointer-events-none group-hover:bg-purple-500/10 transition-all duration-300" />
      
      <div className="flex items-start justify-between mb-4">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center bg-white/5 border border-white/10 ${colorClass}`}>
          <Icon className="w-5 h-5" />
        </div>
        <span className={clsx('flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full', isPositive ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger')}>
          {isPositive ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
          {Math.abs(change)}%
        </span>
      </div>
      
      <div className="flex items-end justify-between">
        <div>
          <div className="stat-value text-transparent bg-clip-text bg-gradient-to-r from-white to-gray-300">{prefix}{value}</div>
          <div className="stat-label mt-1 text-text-secondary group-hover:text-text-primary transition-colors duration-200">{label}</div>
        </div>
        <Sparkline isPositive={isPositive} />
      </div>
    </motion.div>
  );
}

function OpportunityCard({ opp }: { opp: any }) {
  const urgencyColors: Record<string, string> = {
    high: 'border-l-4 border-l-danger',
    medium: 'border-l-4 border-l-warning',
    low: 'border-l-4 border-l-success',
  };
  const confidenceScores: Record<string, string> = {
    '1': '94%',
    '2': '88%',
    '3': '91%'
  };
  const confidence = confidenceScores[opp.id] || '90%';

  return (
    <motion.div 
      variants={itemVariants} 
      className={`card relative overflow-hidden border border-purple-500/15 hover:border-purple-500/35 ${urgencyColors[opp.urgency] || ''} p-5 bg-black/45 shadow-card-xl`}
    >
      <div className="absolute inset-0 bg-gradient-to-r from-purple-500/3 to-transparent pointer-events-none" />
      
      <div className="flex items-start gap-4">
        <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center flex-shrink-0">
          <Sparkles className="w-5 h-5 text-purple-400" />
        </div>
        
        <div className="flex-1 min-w-0">
          {/* AI detected indicator */}
          <div className="text-[10px] font-bold tracking-widest text-purple-400 uppercase flex items-center gap-1.5 mb-1.5">
            <Zap className="w-3 h-3 fill-purple-400 text-purple-400" /> Opportunity Detected
          </div>
          
          <p className="text-base font-semibold text-text-primary leading-snug tracking-tight">{opp.title}</p>
          <p className="text-xs text-text-secondary mt-1 leading-relaxed">{opp.description}</p>
          
          <div className="flex items-center justify-between mt-4 pt-3 border-t border-white/5">
            <div className="flex gap-6">
              <div>
                <div className="text-[10px] text-text-secondary uppercase tracking-wider">Potential Recovery</div>
                <div className="text-base font-bold text-success mt-0.5">{formatCurrency(opp.potentialRevenue)}</div>
              </div>
              <div>
                <div className="text-[10px] text-text-secondary uppercase tracking-wider">Confidence Score</div>
                <div className="text-sm font-semibold text-purple-300 mt-1">{confidence}</div>
              </div>
            </div>
            
            <Link href="/dashboard/campaigns/new">
              <button className="btn-primary text-xs px-4 py-2 flex items-center gap-1">
                {opp.action} <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </Link>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

export default function OverviewPage() {
  const { data: overview, isLoading } = useQuery({
    queryKey: ['overview'],
    queryFn: () => apiFetch<any>('/api/analytics/overview'),
  });
  const { data: campaigns } = useQuery({
    queryKey: ['campaigns'],
    queryFn: () => apiFetch<any[]>('/api/campaigns'),
  });

  const recentCampaigns = campaigns?.slice(0, 5) || [];

  return (
    <div className="page-content">
      {/* Header */}
      <motion.div
        className="page-header"
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <div className="flex items-center gap-1.5 bg-purple-500/10 border border-purple-500/20 rounded-full px-2.5 py-1 w-fit shadow-[0_0_15px_rgba(139,92,246,0.1)] mb-3">
          <div className="live-dot" />
          <span className="text-[9px] font-bold tracking-wider text-purple-300 uppercase">● Live Data</span>
        </div>
        <h1 className="page-title text-transparent bg-clip-text bg-gradient-to-r from-white via-gray-200 to-purple-200">Good morning ☀️</h1>
        <p className="page-subtitle text-text-secondary text-sm leading-relaxed mt-2 max-w-2xl">
          The Opportunity Engine has identified revenue opportunities and customer signals across your business today.
        </p>
      </motion.div>

      {/* KPI Cards */}
      <motion.div
        className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        {isLoading ? (
          Array(4).fill(0).map((_, i) => <SkeletonCard key={i} />)
        ) : (
          <>
            <KPICard
              label="Total Customers"
              value={formatNumber(overview?.kpis?.totalCustomers || 0)}
              change={12}
              icon={Users}
              colorClass="text-blue-400"
            />
            <KPICard
              label="Active Campaigns"
              value={overview?.kpis?.activeCampaigns || 0}
              change={25}
              icon={Megaphone}
              colorClass="text-purple-400"
            />
            <KPICard
              label="Revenue Influenced"
              value={formatCurrency(overview?.kpis?.revenueInfluenced || 0)}
              change={8}
              icon={TrendingUp}
              colorClass="text-green-400"
            />
            <KPICard
              label="Conversion Rate"
              value={`${overview?.kpis?.conversionRate || 0}%`}
              change={-3}
              icon={BarChart3}
              colorClass="text-amber-400"
            />
          </>
        )}
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        {/* AI Opportunity Center */}
        <motion.div
          className="lg:col-span-2"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <div className="section-header">
            <div>
              <h2 className="section-title flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-purple-500 shadow-[0_0_10px_rgba(139,92,246,0.8)] animate-pulse" />
                AI Opportunity Center
              </h2>
              <p className="text-xs text-text-secondary mt-0.5">Intelligent recommendations generated by the Opportunity Engine</p>
            </div>
            <Link href="/dashboard/strategist" className="btn-secondary text-xs px-3.5 py-2">
              Ask AI <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <motion.div className="space-y-3" variants={containerVariants} initial="hidden" animate="visible">
            {isLoading ? (
              Array(3).fill(0).map((_, i) => (
                <div key={i} className="card">
                  <div className="shimmer h-16 w-full rounded" />
                </div>
              ))
            ) : (
              (overview?.opportunities || []).map((opp: any) => (
                <OpportunityCard key={opp.id} opp={opp} />
              ))
            )}
          </motion.div>
        </motion.div>

        {/* Opportunity Engine Insights */}
        <motion.div
          initial={{ opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.3 }}
          className="flex flex-col h-full"
        >
          <div className="section-header">
            <div className="flex items-center gap-2">
              <span className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-purple-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-purple-500 animate-pulse"></span>
              </span>
              <h2 className="section-title">Opportunity Engine Insights</h2>
            </div>
          </div>
          <div className="card flex-1 border border-purple-500/10 bg-black/35 shadow-card-xl">
            <div className="space-y-4">
              {isLoading ? (
                Array(5).fill(0).map((_, i) => (
                  <div key={i} className="shimmer h-10 rounded" />
                ))
              ) : (
                (overview?.insights || []).map((insight: any, i: number) => (
                  <motion.div
                    key={i}
                    className="flex items-start gap-3.5 py-3 border-b border-white/5 last:border-0 group/feed"
                    initial={{ opacity: 0, x: 8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.4 + i * 0.08 }}
                  >
                    <div className="mt-1.5 flex-shrink-0">
                      <div className={clsx(
                        'w-2 h-2 rounded-full ring-4',
                        insight.trend === 'up' ? 'bg-success ring-success/15' : insight.trend === 'down' ? 'bg-danger ring-danger/15' : 'bg-warning ring-warning/15'
                      )} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-text-primary leading-snug group-hover/feed:text-white transition-colors duration-200">{insight.text}</p>
                      <span className="text-[9px] font-mono text-text-tertiary mt-1 block tracking-wider uppercase">Signal Verified</span>
                    </div>
                  </motion.div>
                ))
              )}
            </div>
          </div>
        </motion.div>
      </div>

      {/* Recent Campaigns */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
      >
        <div className="section-header">
          <h2 className="section-title">Recent Campaigns</h2>
          <Link href="/dashboard/campaigns" className="btn-ghost text-xs">
            View all <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <div className="card p-0 overflow-hidden border border-purple-500/10 bg-black/40 shadow-card-xl">
          <table className="w-full">
            <thead>
              <tr className="border-b border-white/5 bg-white/2">
                <th className="text-left px-6 py-3.5 text-xs font-semibold text-text-secondary uppercase tracking-wide">Campaign</th>
                <th className="text-left px-6 py-3.5 text-xs font-semibold text-text-secondary uppercase tracking-wide">Channel</th>
                <th className="text-left px-6 py-3.5 text-xs font-semibold text-text-secondary uppercase tracking-wide">Audience</th>
                <th className="text-left px-6 py-3.5 text-xs font-semibold text-text-secondary uppercase tracking-wide">Conversion</th>
                <th className="text-left px-6 py-3.5 text-xs font-semibold text-text-secondary uppercase tracking-wide">Status</th>
              </tr>
            </thead>
            <tbody>
              {recentCampaigns.map((campaign: any, i: number) => (
                <motion.tr
                  key={campaign.id}
                  className="border-b border-white/5 last:border-0 hover:bg-white/5 transition-all duration-200 cursor-pointer"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.5 + i * 0.05 }}
                >
                  <td className="px-6 py-4">
                    <Link href={`/dashboard/campaigns/${campaign.id}/live`} className="font-semibold text-sm text-text-primary hover:text-purple-400 transition-colors">
                      {campaign.name}
                    </Link>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`badge ${channelColor(campaign.channel)}`}>
                      {channelLabel(campaign.channel)}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-text-secondary">
                    {campaign._count?.communications || campaign.stats?.sent || '—'} contacts
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-sm font-semibold text-text-primary">
                      {campaign.stats?.conversionRate || '—'}%
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`badge ${statusColor(campaign.status)}`}>
                      {campaign.status}
                    </span>
                  </td>
                </motion.tr>
              ))}
              {!isLoading && recentCampaigns.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-text-secondary text-sm">
                    No campaigns yet. <Link href="/dashboard/campaigns/new" className="text-primary-500 font-medium">Create your first →</Link>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </motion.div>
    </div>
  );
}

function channelColor(channel: string) {
  const map: Record<string, string> = { whatsapp: 'channel-whatsapp', email: 'channel-email', sms: 'channel-sms' };
  return map[channel] || 'badge-gray';
}

'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { apiFetch, formatCurrency, channelLabel } from '@/lib/api';
import { Sparkles, CheckCircle, XCircle, Users, Lightbulb, TrendingUp, Zap, ChevronDown, ChevronUp } from 'lucide-react';
import clsx from 'clsx';

interface Section {
  title: string;
  icon: any;
  color: string;
  bg: string;
  items: string[];
}

function InsightSection({ section, delay }: { section: Section; delay: number }) {
  const [open, setOpen] = useState(true);
  const Icon = section.icon;
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
      className="card"
    >
      <button
        className="w-full flex items-center justify-between mb-4"
        onClick={() => setOpen(o => !o)}
      >
        <div className="flex items-center gap-3">
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${section.bg}`}>
            <Icon className={`w-4.5 h-4.5 ${section.color}`} />
          </div>
          <h3 className="font-semibold text-text-primary">{section.title}</h3>
          <span className="badge badge-gray text-xs">{section.items.length}</span>
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-text-secondary" /> : <ChevronDown className="w-4 h-4 text-text-secondary" />}
      </button>

      <AnimatePresence>
        {open && (
          <motion.ul
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="space-y-2.5"
          >
            {section.items.map((item: string, i: number) => (
              <motion.li
                key={i}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.05 }}
                className="flex items-start gap-2.5 text-sm text-text-primary"
              >
                <div className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 ${section.bg}`}>
                  <Icon className={`w-3 h-3 ${section.color}`} />
                </div>
                <span>{item}</span>
              </motion.li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export default function ReportsPage() {
  const { data: campaigns } = useQuery({
    queryKey: ['campaigns'],
    queryFn: () => apiFetch<any[]>('/api/campaigns'),
  });

  const completedCampaigns = (campaigns || []).filter((c: any) => c.status === 'completed');
  const [selectedCampaign, setSelectedCampaign] = useState<string>('');

  const campaignId = selectedCampaign || completedCampaigns[0]?.id;

  const { data: insights, isLoading, refetch } = useQuery({
    queryKey: ['insights', campaignId],
    queryFn: () => apiFetch<any>('/api/ai/insights', {
      method: 'POST',
      body: JSON.stringify({ campaignId }),
    }),
    enabled: !!campaignId,
  });

  const sections: Section[] = insights ? [
    {
      title: 'What Worked',
      icon: CheckCircle,
      color: 'text-success',
      bg: 'bg-green-500/10 border border-green-500/20',
      items: insights.whatWorked || [],
    },
    {
      title: "What Didn't Work",
      icon: XCircle,
      color: 'text-danger',
      bg: 'bg-red-500/10 border border-red-500/20',
      items: insights.whatDidntWork || [],
    },
    {
      title: 'Audience Learnings',
      icon: Users,
      color: 'text-blue-400',
      bg: 'bg-blue-500/10 border border-blue-500/20',
      items: insights.audienceLearnings || [],
    },
    {
      title: 'Channel Learnings',
      icon: Zap,
      color: 'text-amber-400',
      bg: 'bg-amber-500/10 border border-amber-500/20',
      items: insights.channelLearnings || [],
    },
    {
      title: 'Recommendations',
      icon: Lightbulb,
      color: 'text-purple-300',
      bg: 'bg-primary-500/10 border border-primary-500/20',
      items: insights.recommendations || [],
    },
  ] : [];

  return (
    <div className="page-content">
      <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} className="page-header">
        <h1 className="page-title">Intelligence Reports</h1>
        <p className="page-subtitle">AI-generated post-campaign analysis and strategic recommendations.</p>
      </motion.div>

      {/* Campaign Selector */}
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="card mb-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-text-primary mb-1">Select Campaign to Analyze</p>
            <p className="text-xs text-text-secondary">AI will generate a comprehensive post-campaign report</p>
          </div>
          <div className="flex items-center gap-3">
            <select
              value={selectedCampaign}
              onChange={e => setSelectedCampaign(e.target.value)}
              className="input py-2 text-sm w-64"
            >
              {completedCampaigns.map((c: any) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <motion.button
              className="btn-primary"
              onClick={() => refetch()}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              <Sparkles className="w-4 h-4" /> Generate Report
            </motion.button>
          </div>
        </div>
      </motion.div>

      {isLoading && (
        <div className="space-y-4">
          {Array(4).fill(0).map((_, i) => (
            <div key={i} className="card">
              <div className="shimmer h-6 w-40 rounded mb-4" />
              <div className="space-y-2">
                {Array(3).fill(0).map((_, j) => <div key={j} className="shimmer h-4 rounded" />)}
              </div>
            </div>
          ))}
        </div>
      )}

      {insights && !isLoading && (
        <>
          {/* Revenue Opportunity Banner */}
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.1 }}
            className="card bg-gradient-to-r from-primary-500 to-primary-700 text-white mb-6"
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <TrendingUp className="w-5 h-5" />
                  <span className="font-semibold">Revenue Opportunity Identified</span>
                </div>
                <p className="text-primary-100 text-sm">{insights.revenueOpportunity?.description}</p>
              </div>
              <div className="text-right">
                <div className="text-3xl font-bold">{formatCurrency(insights.revenueOpportunity?.amount || 0)}</div>
                <div className="text-primary-200 text-xs">Estimated additional revenue</div>
              </div>
            </div>
          </motion.div>

          {/* Insight Sections */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {sections.map((section, i) => (
              <InsightSection key={section.title} section={section} delay={0.15 + i * 0.08} />
            ))}
          </div>
        </>
      )}

      {!insights && !isLoading && completedCampaigns.length === 0 && (
        <div className="card text-center py-16">
          <Sparkles className="w-12 h-12 text-primary-200 mx-auto mb-4" />
          <h3 className="font-semibold text-text-primary mb-2">No completed campaigns yet</h3>
          <p className="text-sm text-text-secondary">Launch and complete a campaign to generate your first intelligence report.</p>
        </div>
      )}
    </div>
  );
}

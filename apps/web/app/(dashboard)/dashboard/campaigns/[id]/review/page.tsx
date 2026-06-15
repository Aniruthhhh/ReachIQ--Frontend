'use client';

import { useParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { apiFetch, formatCurrency, formatNumber, channelLabel } from '@/lib/api';
import { Zap, Users, TrendingUp, BarChart3, ArrowLeft, AlertCircle } from 'lucide-react';
import { useState } from 'react';
import clsx from 'clsx';

export default function CampaignReviewPage() {
  const params = useParams();
  const router = useRouter();
  const [isLaunching, setIsLaunching] = useState(false);

  const { data: campaign, isLoading } = useQuery({
    queryKey: ['campaign', params.id],
    queryFn: () => apiFetch<any>(`/api/campaigns/${params.id}`),
  });

  const launchCampaign = async () => {
    setIsLaunching(true);
    try {
      await apiFetch(`/api/campaigns/${params.id}/launch`, { method: 'POST' });
      router.push(`/dashboard/campaigns/${params.id}/live`);
    } catch {
      setIsLaunching(false);
    }
  };

  const audienceSize = campaign?.segment?.audienceSize ?? 80;
  const predictions = {
    openRate: campaign?.channel === 'whatsapp' ? 68 : campaign?.channel === 'sms' ? 85 : 52,
    ctr: campaign?.channel === 'whatsapp' ? 24 : campaign?.channel === 'sms' ? 18 : 14,
    conversion: campaign?.channel === 'whatsapp' ? 9.2 : 6.8,
    revenue: audienceSize * 2800 * 0.092,
  };

  if (isLoading) return (
    <div className="page-content">
      <div className="space-y-4">
        {Array(4).fill(0).map((_, i) => <div key={i} className="shimmer h-24 rounded-2xl" />)}
      </div>
    </div>
  );

  return (
    <div className="page-content max-w-3xl">
      <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} className="page-header">
        <button onClick={() => router.back()} className="btn-ghost mb-4">
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
        <h1 className="page-title">Campaign Review</h1>
        <p className="page-subtitle">Review everything before you launch.</p>
      </motion.div>

      {/* Campaign Details */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="card mb-6">
        <h2 className="text-lg font-semibold mb-4">{campaign?.name}</h2>
        <div className="grid grid-cols-2 gap-4">
          {[
            { label: 'Channel', value: channelLabel(campaign?.channel) },
            { label: 'Audience', value: campaign?.segment?.name || 'All Customers' },
            { label: 'Audience Size', value: formatNumber(audienceSize) + ' contacts' },
            { label: 'Status', value: campaign?.status },
          ].map(m => (
            <div key={m.label} className="bg-surface rounded-xl p-3">
              <div className="text-xs text-text-secondary mb-1">{m.label}</div>
              <div className="font-semibold text-text-primary">{m.value}</div>
            </div>
          ))}
        </div>

        {/* Message Preview */}
        <div className="mt-4 p-4 bg-gray-50 rounded-xl border border-border">
          <div className="text-xs text-text-secondary mb-2 font-medium">Message Preview</div>
          <p className="text-sm text-text-primary whitespace-pre-wrap leading-relaxed">{campaign?.message}</p>
        </div>
      </motion.div>

      {/* AI Predictions */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="card mb-6">
        <div className="flex items-center gap-2 mb-4">
          <div className="w-8 h-8 rounded-xl bg-primary-50 flex items-center justify-center">
            <BarChart3 className="w-4 h-4 text-primary-500" />
          </div>
          <h2 className="text-lg font-semibold">AI Performance Predictions</h2>
        </div>
        <div className="grid grid-cols-4 gap-4">
          {[
            { label: 'Predicted Open Rate', value: `${predictions.openRate}%`, color: 'text-blue-600', bg: 'bg-blue-50' },
            { label: 'Predicted CTR', value: `${predictions.ctr}%`, color: 'text-primary-600', bg: 'bg-primary-50' },
            { label: 'Predicted Conversion', value: `${predictions.conversion}%`, color: 'text-success', bg: 'bg-green-50' },
            { label: 'Revenue Impact', value: formatCurrency(predictions.revenue), color: 'text-amber-600', bg: 'bg-amber-50' },
          ].map((m, i) => (
            <motion.div
              key={m.label}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 + i * 0.08 }}
              className={`${m.bg} rounded-xl p-4 text-center`}
            >
              <div className={`text-2xl font-bold mb-1 ${m.color}`}>{m.value}</div>
              <div className="text-xs text-text-secondary leading-snug">{m.label}</div>
            </motion.div>
          ))}
        </div>
      </motion.div>

      {/* Warning */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }} className="p-4 bg-amber-50 rounded-xl border border-amber-100 flex items-start gap-3 mb-6">
        <AlertCircle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
        <p className="text-sm text-amber-800">Once launched, this campaign will send messages to <strong>{formatNumber(audienceSize)} customers</strong>. This action cannot be undone.</p>
      </motion.div>

      {/* Launch CTA */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }} className="flex gap-3">
        <button className="btn-secondary flex-1 justify-center" onClick={() => router.push('/dashboard/campaigns')}>Save as Draft</button>
        <motion.button
          className="btn-primary flex-[2] justify-center text-base py-3 shadow-glow"
          onClick={launchCampaign}
          disabled={isLaunching}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
        >
          {isLaunching ? (
            <><motion.div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full" animate={{ rotate: 360 }} transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }} /> Launching...</>
          ) : (
            <><Zap className="w-5 h-5" fill="white" /> Launch Campaign</>
          )}
        </motion.button>
      </motion.div>
    </div>
  );
}

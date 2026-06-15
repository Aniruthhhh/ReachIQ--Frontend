'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import { apiFetch, formatCurrency, channelLabel } from '@/lib/api';
import { Plus, Search, Megaphone, ArrowUpRight, XCircle, Trash2, FileText } from 'lucide-react';

function statusBadge(status: string) {
  const map: Record<string, string> = {
    active: 'badge badge-green',
    completed: 'badge badge-purple',
    draft: 'badge badge-gray',
    cancelled: 'badge badge-red',
  };
  return map[status] || 'badge badge-gray';
}

function channelBadge(channel: string) {
  const map: Record<string, string> = {
    whatsapp: 'badge channel-whatsapp',
    email: 'badge channel-email',
    sms: 'badge channel-sms',
  };
  return map[channel] || 'badge badge-gray';
}

export default function CampaignsPage() {
  const [search, setSearch] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const { data: campaigns, isLoading } = useQuery({
    queryKey: ['campaigns'],
    queryFn: () => apiFetch<any[]>('/api/campaigns'),
  });

  const filtered = (campaigns || []).filter(c =>
    c.name.toLowerCase().includes(search.toLowerCase())
  );

  const handleCancelOrDelete = async (campaign: any) => {
    const action = campaign.status === 'active' ? 'cancel' : 'delete';
    const confirmed = window.confirm(
      campaign.status === 'active'
        ? `Cancel the active campaign "${campaign.name}"? It will stop sending messages.`
        : `Delete the campaign "${campaign.name}"? This cannot be undone.`
    );
    if (!confirmed) return;
    setDeletingId(campaign.id);
    try {
      await apiFetch(`/api/campaigns/${campaign.id}`, { method: 'DELETE' });
      queryClient.invalidateQueries({ queryKey: ['campaigns'] });
    } catch (err: any) {
      alert(`Failed to ${action}: ${err.message}`);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="page-content">
      <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} className="page-header">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="page-title">Campaigns</h1>
            <p className="page-subtitle">Manage and monitor all your marketing campaigns.</p>
          </div>
          <Link href="/dashboard/campaigns/new">
            <motion.button className="btn-primary" whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
              <Plus className="w-4 h-4" /> New Campaign
            </motion.button>
          </Link>
        </div>
      </motion.div>

      {/* Search */}
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="relative mb-6">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary" />
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search campaigns..."
          className="input pl-10 max-w-md"
        />
      </motion.div>

      {/* Campaigns Table */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="card p-0 overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border">
              <th className="text-left px-6 py-4 text-xs font-semibold text-text-secondary uppercase tracking-wide">Name</th>
              <th className="text-left px-6 py-4 text-xs font-semibold text-text-secondary uppercase tracking-wide">Channel</th>
              <th className="text-left px-6 py-4 text-xs font-semibold text-text-secondary uppercase tracking-wide">Sent</th>
              <th className="text-left px-6 py-4 text-xs font-semibold text-text-secondary uppercase tracking-wide">Open Rate</th>
              <th className="text-left px-6 py-4 text-xs font-semibold text-text-secondary uppercase tracking-wide">Conversion</th>
              <th className="text-left px-6 py-4 text-xs font-semibold text-text-secondary uppercase tracking-wide">Revenue</th>
              <th className="text-left px-6 py-4 text-xs font-semibold text-text-secondary uppercase tracking-wide">Status</th>
              <th className="px-6 py-4" />
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              Array(6).fill(0).map((_, i) => (
                <tr key={i} className="border-b border-border">
                  {Array(7).fill(0).map((_, j) => (
                    <td key={j} className="px-6 py-4"><div className="shimmer h-4 rounded w-20" /></td>
                  ))}
                  <td className="px-6 py-4" />
                </tr>
              ))
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-6 py-16 text-center">
                  <Megaphone className="w-10 h-10 text-gray-200 mx-auto mb-3" />
                  <p className="text-text-secondary text-sm mb-3">No campaigns found</p>
                  <Link href="/dashboard/campaigns/new">
                    <button className="btn-primary text-xs">Create your first campaign</button>
                  </Link>
                </td>
              </tr>
            ) : (
              filtered.map((campaign: any, i: number) => (
                <motion.tr
                  key={campaign.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: i * 0.04 }}
                  className="border-b border-border last:border-0 hover:bg-surface/50 transition-colors group"
                >
                  <td className="px-6 py-4">
                    <div className="font-medium text-sm text-text-primary">{campaign.name}</div>
                    <div className="text-xs text-text-secondary mt-0.5">
                      {new Date(campaign.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={channelBadge(campaign.channel)}>{channelLabel(campaign.channel)}</span>
                  </td>
                  <td className="px-6 py-4 text-sm text-text-primary">{campaign.stats?.sent || campaign._count?.communications || 0}</td>
                  <td className="px-6 py-4">
                    <span className="text-sm font-semibold text-text-primary">{campaign.stats?.openRate || '—'}%</span>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-sm font-semibold text-success">{campaign.stats?.conversionRate || '—'}%</span>
                  </td>
                  <td className="px-6 py-4 text-sm text-text-primary">
                    {campaign.stats?.converted ? formatCurrency(campaign.stats.converted * 2800) : '—'}
                  </td>
                  <td className="px-6 py-4">
                    <span className={statusBadge(campaign.status)}>{campaign.status}</span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      {campaign.status === 'completed' && (
                        <Link href={`/dashboard/reports`} className="btn-ghost text-xs py-1.5 px-2 text-purple-300">
                          <FileText className="w-3 h-3" /> Report
                        </Link>
                      )}
                      <Link href={`/dashboard/campaigns/${campaign.id}/live`} className="btn-ghost text-xs py-1.5 px-2">
                        View <ArrowUpRight className="w-3 h-3" />
                      </Link>
                      {(campaign.status === 'active' || campaign.status === 'draft') && (
                        <button
                          onClick={() => handleCancelOrDelete(campaign)}
                          disabled={deletingId === campaign.id}
                          className="btn-ghost text-xs py-1.5 px-2 text-danger hover:bg-red-500/10"
                        >
                          {campaign.status === 'active' ? <XCircle className="w-3 h-3" /> : <Trash2 className="w-3 h-3" />}
                        </button>
                      )}
                    </div>
                  </td>
                </motion.tr>
              ))
            )}
          </tbody>
        </table>
      </motion.div>
    </div>
  );
}

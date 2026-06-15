'use client';

import { useParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { apiFetch, formatCurrency, channelLabel } from '@/lib/api';
import { ArrowLeft, Sparkles, ShoppingBag, MessageSquare, Phone, Mail, MapPin, Calendar, TrendingDown, TrendingUp } from 'lucide-react';
import Link from 'next/link';
import clsx from 'clsx';

const EVENT_CONFIG: Record<string, { icon: string; color: string; label: string }> = {
  sent: { icon: '📤', color: 'bg-white/5 text-gray-300 border border-white/10', label: 'Message Sent' },
  delivered: { icon: '✅', color: 'bg-blue-500/10 text-blue-400 border border-blue-500/20', label: 'Delivered' },
  opened: { icon: '👁', color: 'bg-purple-500/10 text-purple-400 border border-purple-500/20', label: 'Opened' },
  clicked: { icon: '🖱', color: 'bg-amber-500/10 text-amber-400 border border-amber-500/20', label: 'Clicked' },
  converted: { icon: '💰', color: 'bg-green-500/10 text-green-400 border border-green-500/20', label: 'Converted' },
  failed: { icon: '❌', color: 'bg-red-500/10 text-red-400 border border-red-500/20', label: 'Failed' },
};

export default function CustomerProfilePage() {
  const params = useParams();
  const router = useRouter();

  const { data: customer, isLoading } = useQuery({
    queryKey: ['customer', params.id],
    queryFn: () => apiFetch<any>(`/api/customers/${params.id}`),
  });

  if (isLoading) return (
    <div className="page-content">
      <div className="grid grid-cols-3 gap-6">
        <div className="shimmer h-80 rounded-2xl" />
        <div className="col-span-2 space-y-4">
          {Array(3).fill(0).map((_, i) => <div key={i} className="shimmer h-32 rounded-2xl" />)}
        </div>
      </div>
    </div>
  );

  if (!customer) return null;

  const daysSincePurchase = customer.last_purchase
    ? Math.floor((Date.now() - new Date(customer.last_purchase).getTime()) / (1000 * 60 * 60 * 24))
    : null;

  const churnPct = customer.aiSummary?.churnProbability || 0;
  const churnColor = churnPct > 70 ? 'text-danger' : churnPct > 40 ? 'text-warning' : 'text-success';
  const churnBg = churnPct > 70 ? 'bg-red-500/10 border border-red-500/20' : churnPct > 40 ? 'bg-amber-500/10 border border-amber-500/20' : 'bg-green-500/10 border border-green-500/20';

  return (
    <div className="page-content">
      <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} className="mb-6">
        <button onClick={() => router.push('/dashboard/customers')} className="btn-ghost mb-4">
          <ArrowLeft className="w-4 h-4" /> All Customers
        </button>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Profile Card */}
        <motion.div initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 }} className="space-y-4">
          {/* Identity */}
          <div className="card">
            <div className="flex flex-col items-center text-center mb-4">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary-400 to-primary-700 flex items-center justify-center text-white text-xl font-bold mb-3 shadow-sm">
                {customer.name.charAt(0)}
              </div>
              <h1 className="text-xl font-bold text-text-primary">{customer.name}</h1>
              <span className="text-sm text-text-secondary">{customer.industry}</span>
            </div>

            <div className="space-y-2.5">
              {[
                { icon: Mail, value: customer.email },
                { icon: Phone, value: customer.phone },
                { icon: MapPin, value: `${customer.city}, India` },
                { icon: Calendar, value: `Age ${customer.age} · ${customer.gender}` },
              ].map(({ icon: Icon, value }) => (
                <div key={value} className="flex items-center gap-2.5 text-sm text-text-secondary">
                  <Icon className="w-3.5 h-3.5 flex-shrink-0" />
                  <span className="truncate">{value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Stats */}
          <div className="card">
            <h3 className="text-sm font-semibold mb-3">Customer Metrics</h3>
            <div className="space-y-3">
              {[
                { label: 'Lifetime Value', value: formatCurrency(customer.total_spent), highlight: true },
                { label: 'Total Orders', value: customer.orders?.length || 0 },
                { label: 'Last Purchase', value: daysSincePurchase !== null ? `${daysSincePurchase} days ago` : 'Never' },
                { label: 'Avg. Order Value', value: customer.orders?.length ? formatCurrency(customer.total_spent / customer.orders.length) : '—' },
                { label: 'Engagement Score', value: `${(customer.engagement_score * 100).toFixed(0)}%` },
              ].map(m => (
                <div key={m.label} className="flex justify-between items-center">
                  <span className="text-xs text-text-secondary">{m.label}</span>
                  <span className={clsx('text-sm font-semibold', m.highlight ? 'text-purple-300' : 'text-text-primary')}>{m.value}</span>
                </div>
              ))}
            </div>
          </div>
        </motion.div>

        {/* Right Column */}
        <div className="lg:col-span-2 space-y-5">
          {/* AI Summary */}
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="card border-primary-500/20 bg-gradient-to-br from-black/40 to-primary-950/10">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <h2 className="font-semibold text-text-primary">AI Customer Summary</h2>
            </div>
            <p className="text-sm text-text-secondary leading-relaxed mb-4">{customer.aiSummary?.insight}</p>
            <div className="flex items-center gap-4">
              <div className={`${churnBg} rounded-xl p-3 flex-1 text-center`}>
                <div className="text-xs text-text-secondary mb-1">Churn Probability</div>
                <div className={`text-2xl font-bold ${churnColor}`}>{churnPct}%</div>
              </div>
              <div className="flex-[2]">
                <div className="text-xs text-text-secondary mb-1.5">Suggested Action</div>
                <p className="text-sm font-medium text-text-primary">{customer.aiSummary?.suggestedAction}</p>
                <Link href="/dashboard/campaigns/new">
                  <button className="btn-primary text-xs mt-2 px-3 py-1.5">Take Action</button>
                </Link>
              </div>
            </div>
          </motion.div>

          {/* Recent Orders */}
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="card">
            <h2 className="section-title mb-4">Recent Orders</h2>
            <div className="space-y-2">
              {customer.orders?.slice(0, 5).map((order: any) => (
                <div key={order.id} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl bg-surface flex items-center justify-center">
                      <ShoppingBag className="w-4 h-4 text-text-secondary" />
                    </div>
                    <div>
                      <div className="text-sm font-medium text-text-primary">{order.category}</div>
                      <div className="text-xs text-text-secondary">
                        {new Date(order.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                      </div>
                    </div>
                  </div>
                  <div className="font-semibold text-sm">{formatCurrency(order.amount)}</div>
                </div>
              ))}
              {(!customer.orders || customer.orders.length === 0) && (
                <p className="text-sm text-text-secondary text-center py-4">No orders yet</p>
              )}
            </div>
          </motion.div>

          {/* Communication Timeline */}
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="card">
            <h2 className="section-title mb-4">Engagement Timeline</h2>
            <div className="space-y-3 max-h-[300px] overflow-auto">
              {customer.communications?.length > 0 ? (
                customer.communications.flatMap((comm: any) =>
                  comm.events.map((event: any) => ({
                    ...event,
                    campaign: comm.campaign,
                    channel: comm.channel,
                  }))
                )
                .sort((a: any, b: any) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
                .slice(0, 15)
                .map((event: any, i: number) => {
                  const cfg = EVENT_CONFIG[event.event_type] || EVENT_CONFIG.sent;
                  return (
                    <div key={`${event.id}-${i}`} className="flex items-start gap-3">
                      <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-sm flex-shrink-0 ${cfg.color}`}>
                        {cfg.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium text-text-primary">{cfg.label}</div>
                        <div className="text-xs text-text-secondary truncate">
                          {event.campaign?.name} · {channelLabel(event.channel)}
                        </div>
                      </div>
                      <div className="text-xs text-text-secondary whitespace-nowrap">
                        {new Date(event.timestamp).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="text-center py-8 text-text-secondary text-sm">
                  <MessageSquare className="w-6 h-6 mx-auto mb-2 opacity-30" />
                  No engagement history yet
                </div>
              )}
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}

'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Search, Plus, Users, TrendingUp, Zap, ChevronRight,
  Sparkles, AlertCircle, Star, Clock, Tag, Sliders, Trash2, ChevronDown
} from 'lucide-react';
import { apiFetch, formatCurrency, formatNumber } from '@/lib/api';
import Link from 'next/link';

const SEGMENT_ICONS: Record<string, any> = {
  'High Value At Risk': AlertCircle,
  'Dormant Customers': Clock,
  'VIP Customers': Star,
  'Frequent Buyers': TrendingUp,
  'Recent Buyers': Zap,
  'Coupon Users': Tag,
};

const SEGMENT_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  'High Value At Risk': { bg: 'rgba(239, 68, 68, 0.08)', text: '#F87171', border: 'rgba(239, 68, 68, 0.2)' },
  'Dormant Customers': { bg: 'rgba(156, 163, 175, 0.08)', text: '#9CA3AF', border: 'rgba(156, 163, 175, 0.15)' },
  'VIP Customers': { bg: 'rgba(245, 158, 11, 0.08)', text: '#FBBF24', border: 'rgba(245, 158, 11, 0.2)' },
  'Frequent Buyers': { bg: 'rgba(16, 185, 129, 0.08)', text: '#34D399', border: 'rgba(16, 185, 129, 0.2)' },
  'Recent Buyers': { bg: 'rgba(59, 130, 246, 0.08)', text: '#60A5FA', border: 'rgba(59, 130, 246, 0.2)' },
  'Coupon Users': { bg: 'rgba(139, 92, 246, 0.08)', text: '#C084FC', border: 'rgba(139, 92, 246, 0.2)' },
};

const RULE_FIELDS = [
  { label: 'Total Spent (₹)', field: 'total_spent', type: 'number', unit: '₹' },
  { label: 'Days Since Purchase', field: 'days_since_purchase', type: 'number', unit: 'days' },
  { label: 'Engagement Score', field: 'engagement_score', type: 'number', unit: '' },
  { label: 'City', field: 'city', type: 'text', unit: '' },
  { label: 'Order Count (90d)', field: 'order_count_90d', type: 'number', unit: '' },
  { label: 'Age', field: 'age', type: 'number', unit: 'yrs' },
];

const RULE_OPS: Record<string, string[]> = {
  number: ['>', '<', '>=', '<=', '='],
  text: ['=', 'contains'],
};

interface Rule {
  field: string;
  op: string;
  value: string;
}

function ManualRuleBuilder({ onSave }: { onSave: (name: string, query: string) => void }) {
  const [open, setOpen] = useState(false);
  const [rules, setRules] = useState<Rule[]>([{ field: 'total_spent', op: '>', value: '' }]);
  const [logic, setLogic] = useState<'AND' | 'OR'>('AND');
  const [segName, setSegName] = useState('');

  const addRule = () => setRules(r => [...r, { field: 'total_spent', op: '>', value: '' }]);
  const removeRule = (i: number) => setRules(r => r.filter((_, idx) => idx !== i));
  const updateRule = (i: number, field: keyof Rule, val: string) =>
    setRules(r => r.map((rule, idx) => idx === i ? { ...rule, [field]: val } : rule));

  const buildQuery = () =>
    rules
      .filter(r => r.value.trim() !== '')
      .map(r => `${r.field} ${r.op} ${r.value}`)
      .join(` ${logic} `);

  const handleSave = () => {
    const query = buildQuery();
    if (!segName.trim() || !query) return;
    onSave(segName.trim(), query);
    setRules([{ field: 'total_spent', op: '>', value: '' }]);
    setSegName('');
    setOpen(false);
  };

  return (
    <div className="card mb-8 border-primary-500/20 bg-gradient-to-br from-black/40 to-primary-950/10">
      <button onClick={() => setOpen(o => !o)} className="w-full flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sliders className="w-4 h-4 text-purple-400" />
          <span className="text-sm font-semibold text-purple-300">Manual Rule Builder</span>
          <span className="badge badge-purple text-xs">No-code</span>
        </div>
        <ChevronDown className={`w-4 h-4 text-text-secondary transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-4"
          >
            <p className="text-xs text-text-secondary mb-4">Build filter rules without writing any code. Combine multiple conditions to define precise customer cohorts.</p>

            <div className="flex items-center gap-3 mb-3">
              <span className="text-xs text-text-secondary font-medium">Match</span>
              {(['AND', 'OR'] as const).map(l => (
                <button key={l} onClick={() => setLogic(l)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${logic === l ? 'bg-primary-500 text-white' : 'bg-white/5 text-text-secondary border border-white/5'}`}>
                  {l}
                </button>
              ))}
              <span className="text-xs text-text-secondary">of the following rules:</span>
            </div>

            <div className="space-y-2 mb-4">
              {rules.map((rule, i) => {
                const fieldDef = RULE_FIELDS.find(f => f.field === rule.field);
                const ops = RULE_OPS[fieldDef?.type || 'number'];
                return (
                  <div key={i} className="flex items-center gap-2 p-3 bg-black/20 rounded-xl border border-white/5">
                    <select
                      value={rule.field}
                      onChange={e => updateRule(i, 'field', e.target.value)}
                      className="input py-1.5 text-xs flex-1 max-w-[180px]"
                    >
                      {RULE_FIELDS.map(f => <option key={f.field} value={f.field}>{f.label}</option>)}
                    </select>
                    <select
                      value={rule.op}
                      onChange={e => updateRule(i, 'op', e.target.value)}
                      className="input py-1.5 text-xs w-16"
                    >
                      {ops.map(op => <option key={op} value={op}>{op}</option>)}
                    </select>
                    <input
                      value={rule.value}
                      onChange={e => updateRule(i, 'value', e.target.value)}
                      placeholder={fieldDef?.type === 'text' ? 'e.g. Chennai' : '0'}
                      className="input py-1.5 text-xs flex-1"
                    />
                    {fieldDef?.unit && <span className="text-xs text-text-secondary flex-shrink-0">{fieldDef.unit}</span>}
                    {rules.length > 1 && (
                      <button onClick={() => removeRule(i)} className="text-danger hover:text-red-700 flex-shrink-0">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <button onClick={addRule} className="btn-secondary text-xs mb-4">
              <Plus className="w-3.5 h-3.5" /> Add Rule
            </button>

            <div className="flex items-center gap-3 pt-3 border-t border-border">
              <input
                value={segName}
                onChange={e => setSegName(e.target.value)}
                placeholder="Segment name, e.g. Mumbai High Spenders"
                className="input text-xs flex-1"
              />
              <button
                onClick={handleSave}
                disabled={!segName.trim() || rules.every(r => !r.value.trim())}
                className="btn-primary text-xs disabled:opacity-40"
              >
                <Plus className="w-3.5 h-3.5" /> Save Segment
              </button>
            </div>

            {rules.some(r => r.value.trim()) && (
              <div className="mt-3 p-2 bg-black/30 border border-white/5 rounded-lg text-xs font-mono text-text-secondary">
                Query: <span className="text-purple-300 font-semibold">{buildQuery()}</span>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function SegmentCard({ segment, onDelete }: { segment: any; onDelete: (id: string) => void }) {
  const Icon = SEGMENT_ICONS[segment.name] || Users;
  const themeStyle = SEGMENT_COLORS[segment.name] || { bg: 'rgba(139, 92, 246, 0.08)', text: '#C084FC', border: 'rgba(139, 92, 246, 0.2)' };
  const [preview, setPreview] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [show, setShow] = useState(false);

  const togglePreview = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (preview) {
      setShow(!show);
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<any>(`/api/segments/${segment.id}/preview`);
      setPreview(res);
      setShow(true);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      className="card group cursor-default"
      whileHover={{ y: -2, boxShadow: '0 8px 24px rgba(0,0,0,0.08)' }}
      transition={{ duration: 0.15 }}
    >
      <div className="flex items-start justify-between mb-4">
        <div 
          className="w-10 h-10 rounded-xl flex items-center justify-center border"
          style={{ backgroundColor: themeStyle.bg, color: themeStyle.text, borderColor: themeStyle.border }}
        >
          <Icon className="w-5 h-5" />
        </div>
        <div className="flex items-center gap-1">
          <Link href="/dashboard/campaigns/new">
            <button className="opacity-0 group-hover:opacity-100 transition-opacity btn-primary text-xs px-3 py-1.5">
              Create Campaign
            </button>
          </Link>
          <button
            onClick={() => onDelete(segment.id)}
            className="opacity-0 group-hover:opacity-100 transition-opacity btn-ghost text-xs px-2 py-1.5 text-danger hover:bg-red-50"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <h3 className="font-semibold text-text-primary mb-1">{segment.name}</h3>
      <p className="text-xs text-text-secondary mb-4 leading-snug">{segment.description}</p>

      <div className="grid grid-cols-2 gap-3">
        <div className="bg-black/20 rounded-xl p-3 border border-white/5">
          <div className="text-xs text-text-secondary mb-1">Audience</div>
          <div className="font-bold text-text-primary">{formatNumber(segment.audienceSize)}</div>
        </div>
        <div className="bg-black/20 rounded-xl p-3 border border-white/5">
          <div className="text-xs text-text-secondary mb-1">Avg. Spend</div>
          <div className="font-bold text-text-primary">{formatCurrency(segment.avgSpend)}</div>
        </div>
      </div>

      <div className="mt-3 pt-3 border-t border-white/5 flex items-center justify-between">
        <div>
          <div className="text-xs text-text-secondary">Revenue Opportunity</div>
          <div className="text-sm font-semibold text-success">{formatCurrency(segment.revenueOpportunity)}</div>
        </div>
        <div className="text-right flex flex-col items-end">
          <div className="text-xs text-text-secondary">Engagement</div>
          <div className="text-sm font-semibold text-text-primary">
            {segment.engagementScore ? (parseFloat(segment.engagementScore) * 100).toFixed(0) : '0'}%
          </div>
        </div>
      </div>

      {/* Member Preview Toggle */}
      <div className="mt-3 pt-3 border-t border-border flex items-center justify-between">
        <button
          onClick={togglePreview}
          className="text-xs text-primary-600 hover:text-primary-800 font-semibold flex items-center gap-1"
        >
          {loading ? 'Loading preview...' : show ? 'Hide Preview' : 'Preview Members'}
        </button>
      </div>

      {/* Member Preview Display */}
      {show && preview && (
        <div className="mt-3 pt-3 border-t border-white/5 space-y-2 text-xs">
          <p className="font-semibold text-text-primary">Matching Members (Sample):</p>
          <div className="space-y-1.5 max-h-[160px] overflow-auto pr-1">
            {preview.customers.map((c: any) => (
              <div key={c.id} className="flex justify-between py-1 border-b border-white/5 last:border-0 hover:bg-white/5 rounded px-1">
                <span className="text-text-primary font-medium">{c.name}</span>
                <span className="text-text-secondary">₹{c.total_spent.toLocaleString('en-IN')} ({c.city})</span>
              </div>
            ))}
            {preview.customers.length === 0 && (
              <p className="text-text-secondary text-center py-2">No matching customers in DB</p>
            )}
          </div>
        </div>
      )}
    </motion.div>
  );
}


export default function AudiencesPage() {
  const [nlQuery, setNlQuery] = useState('');
  const [aiResult, setAiResult] = useState<any>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const queryClient = useQueryClient();

  const { data: segments, isLoading } = useQuery({
    queryKey: ['segments'],
    queryFn: () => apiFetch<any[]>('/api/segments'),
  });

  const analyzeQuery = async () => {
    if (!nlQuery.trim()) return;
    setIsAnalyzing(true);
    try {
      const result = await apiFetch<any>('/api/ai/segment', {
        method: 'POST',
        body: JSON.stringify({ query: nlQuery }),
      });
      setAiResult(result);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const saveSegment = async () => {
    if (!aiResult) return;
    await apiFetch('/api/segments', {
      method: 'POST',
      body: JSON.stringify({
        name: aiResult.segmentName,
        description: `AI-generated: ${nlQuery}`,
        query: nlQuery,
      }),
    });
    queryClient.invalidateQueries({ queryKey: ['segments'] });
    setAiResult(null);
    setNlQuery('');
  };

  const deleteSegment = async (id: string) => {
    if (!confirm('Delete this segment? This cannot be undone.')) return;
    try {
      await apiFetch(`/api/segments/${id}`, { method: 'DELETE' });
      queryClient.invalidateQueries({ queryKey: ['segments'] });
    } catch (err: any) {
      alert(`Failed: ${err.message}`);
    }
  };

  const saveManualSegment = async (name: string, query: string) => {
    try {
      await apiFetch('/api/segments', {
        method: 'POST',
        body: JSON.stringify({ name, description: `Rule-based: ${query}`, query }),
      });
      queryClient.invalidateQueries({ queryKey: ['segments'] });
    } catch (err: any) {
      alert(`Failed to save segment: ${err.message}`);
    }
  };

  return (
    <div className="page-content">
      <motion.div className="page-header" initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="page-title">Audience Explorer</h1>
        <p className="page-subtitle">Discover and segment your customers using natural language or custom rules.</p>
      </motion.div>

      {/* Manual Rule Builder */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
        <ManualRuleBuilder onSave={saveManualSegment} />
      </motion.div>

      {/* NL Segment Builder */}
      <motion.div
        className="card mb-8 border-primary-500/20 bg-gradient-to-br from-black/40 to-primary-950/10"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
      >
        <div className="flex items-center gap-2 mb-3">
          <Sparkles className="w-4 h-4 text-purple-400" />
          <span className="text-sm font-semibold text-purple-300">AI Segment Builder</span>
        </div>
        <p className="text-xs text-text-secondary mb-4">
          Describe your target audience in plain English. ReachIQ will analyze your customer database and create a precise segment.
        </p>
        <div className="flex gap-3">
          <div className="flex-1 relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary" />
            <input
              value={nlQuery}
              onChange={e => setNlQuery(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && analyzeQuery()}
              placeholder="e.g. Customers who spent more than ₹5000 and haven't purchased in 45 days"
              className="input pl-10"
            />
          </div>
          <motion.button
            onClick={analyzeQuery}
            disabled={!nlQuery.trim() || isAnalyzing}
            className="btn-primary disabled:opacity-40"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            {isAnalyzing ? (
              <div className="flex items-center gap-2">
                <motion.div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full" animate={{ rotate: 360 }} transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }} />
                Analyzing...
              </div>
            ) : (
              <><Sparkles className="w-4 h-4" /> Analyze</>
            )}
          </motion.button>
        </div>

        {/* AI Result */}
        <AnimatePresence>
          {aiResult && (
            <motion.div
              initial={{ opacity: 0, y: 12, height: 0 }}
              animate={{ opacity: 1, y: 0, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="mt-4 p-4 bg-black/45 rounded-xl border border-primary-500/20 shadow-card-xl"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="live-dot" />
                    <span className="text-xs font-medium text-text-secondary">Segment created</span>
                  </div>
                  <h3 className="font-semibold text-text-primary">{aiResult.segmentName}</h3>
                  <div className="grid grid-cols-4 gap-3 mt-3">
                    {[
                      { label: 'Audience', value: formatNumber(aiResult.audienceSize) },
                      { label: 'Avg. Spend', value: formatCurrency(aiResult.avgSpend) },
                      { label: 'Revenue Opp.', value: formatCurrency(aiResult.revenueOpportunity) },
                      { label: 'Engagement', value: `${(parseFloat(aiResult.engagementScore) * 100).toFixed(0)}%` },
                    ].map(m => (
                      <div key={m.label} className="bg-black/20 rounded-xl border border-white/5 p-3">
                        <div className="text-xs text-text-secondary mb-1">{m.label}</div>
                        <div className="font-bold text-text-primary text-sm">{m.value}</div>
                      </div>
                    ))}
                  </div>

                  {/* AI matching preview customers list */}
                  {aiResult.previewCustomers && aiResult.previewCustomers.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-white/5">
                      <p className="text-xs font-semibold text-text-primary mb-2">Matching Customers Preview:</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {aiResult.previewCustomers.map((c: any) => (
                          <div key={c.id} className="p-2.5 bg-black/20 rounded-xl border border-white/5 text-xs flex justify-between">
                            <span className="font-semibold text-text-primary">{c.name} ({c.city})</span>
                            <span className="text-text-secondary">₹{c.total_spent.toLocaleString('en-IN')}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                <div className="flex gap-2 flex-shrink-0 ml-4">
                  <button onClick={() => setAiResult(null)} className="btn-secondary text-xs">Discard</button>
                  <button onClick={saveSegment} className="btn-primary text-xs">
                    <Plus className="w-3.5 h-3.5" /> Save Segment
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* Segments Grid */}
      <div className="section-header">
        <h2 className="section-title">Suggested Segments</h2>
        <span className="text-sm text-text-secondary">{segments?.length || 0} segments</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {isLoading
          ? Array(6).fill(0).map((_, i) => (
            <div key={i} className="card">
              <div className="shimmer h-10 w-10 rounded-xl mb-4" />
              <div className="shimmer h-5 w-32 rounded mb-2" />
              <div className="shimmer h-3 w-full rounded mb-1" />
              <div className="shimmer h-3 w-2/3 rounded mb-4" />
              <div className="grid grid-cols-2 gap-3">
                <div className="shimmer h-16 rounded-xl" />
                <div className="shimmer h-16 rounded-xl" />
              </div>
            </div>
          ))
          : (segments || []).map((segment: any, i: number) => (
            <motion.div
              key={segment.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06 }}
            >
              <SegmentCard segment={segment} onDelete={deleteSegment} />
            </motion.div>
          ))
        }
      </div>
    </div>
  );
}

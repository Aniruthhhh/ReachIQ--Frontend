'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import {
  Users, MessageSquare, Calendar, Eye, Sparkles,
  CheckCircle, ChevronRight, Smartphone, Mail,
  Phone, Zap, RefreshCw, ArrowLeft
} from 'lucide-react';
import { apiFetch, formatCurrency, formatNumber, channelLabel } from '@/lib/api';
import { useRouter } from 'next/navigation';
import clsx from 'clsx';

const STEPS = ['Audience', 'Channel', 'Message', 'Schedule', 'Preview'];
const CHANNELS = [
  { id: 'whatsapp', label: 'WhatsApp', icon: '💬', desc: 'Highest open rates, personal touch', openRate: '68%', color: 'border-green-500/20 bg-green-500/10 text-green-400' },
  { id: 'email', label: 'Email', icon: '📧', desc: 'Rich content, detailed messaging', openRate: '52%', color: 'border-blue-500/20 bg-blue-500/10 text-blue-400' },
  { id: 'sms', label: 'SMS', icon: '💬', desc: 'Instant delivery, wide reach', openRate: '85%', color: 'border-amber-500/20 bg-amber-500/10 text-amber-400' },
];
const TONES = ['Friendly', 'Professional', 'Urgent', 'Celebratory', 'Empathetic'];

function StepIndicator({ current, steps }: { current: number; steps: string[] }) {
  return (
    <div className="flex items-center gap-2">
      {steps.map((step, i) => (
        <div key={step} className="flex items-center gap-2">
          <div className={clsx(
            'w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold transition-all duration-300',
            i < current ? 'bg-success text-white' :
            i === current ? 'bg-primary-500 text-white shadow-glow' :
            'bg-white/5 border border-white/10 text-text-secondary'
          )}>
            {i < current ? <CheckCircle className="w-4 h-4" /> : i + 1}
          </div>
          <span className={clsx(
            'text-sm font-medium hidden sm:block',
            i === current ? 'text-text-primary' : 'text-text-secondary'
          )}>{step}</span>
          {i < steps.length - 1 && <div className={clsx('w-8 h-0.5 mx-1', i < current ? 'bg-success' : 'bg-border')} />}
        </div>
      ))}
    </div>
  );
}

function WhatsAppPreview({ message, name = 'Sarah' }: { message: string; name?: string }) {
  const formatted = message.replace('{name}', name);
  return (
    <div className="bg-[#ECE5DD] rounded-2xl p-4 max-w-[300px]">
      <div className="bg-[#128C7E] rounded-t-xl px-3 py-2 mb-3 flex items-center gap-2">
        <div className="w-7 h-7 rounded-full bg-green-200 flex items-center justify-center text-xs">🏪</div>
        <div>
          <div className="text-white text-xs font-semibold">Your Brand</div>
          <div className="text-green-200 text-[10px]">Business Account</div>
        </div>
      </div>
      <div className="bg-white rounded-xl rounded-tl-none px-3 py-2.5 shadow-sm">
        <p className="text-sm text-[#111] whitespace-pre-wrap leading-relaxed">{formatted}</p>
        <div className="text-right mt-1">
          <span className="text-[10px] text-[#667781]">10:30 AM ✓✓</span>
        </div>
      </div>
    </div>
  );
}

function EmailPreview({ message, subject, name = 'Sarah' }: { message: string; subject?: string; name?: string }) {
  const formatted = message.replace('{name}', name);
  return (
    <div className="bg-gray-100 rounded-2xl p-4 max-w-[380px]">
      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <div className="bg-[#1a1a2e] px-4 py-3">
          <div className="text-white text-xs font-medium">{subject || 'Special offer just for you ✨'}</div>
          <div className="text-gray-400 text-[10px] mt-0.5">noreply@yourbrand.com → {name.toLowerCase()}@gmail.com</div>
        </div>
        <div className="p-4">
          <p className="text-sm text-[#111] whitespace-pre-wrap leading-relaxed">{formatted}</p>
        </div>
      </div>
    </div>
  );
}

export default function CampaignBuilderPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({
    name: '',
    segment_id: '',
    channel: 'whatsapp',
    message: '',
    subject: '',
    tone: 'Friendly',
    scheduledAt: '',
    goal: '',
  });
  const [isGenerating, setIsGenerating] = useState(false);
  const [prediction, setPrediction] = useState<any>(null);

  const { data: segments } = useQuery({
    queryKey: ['segments'],
    queryFn: () => apiFetch<any[]>('/api/segments'),
  });

  const generateMessage = async () => {
    setIsGenerating(true);
    try {
      const res = await apiFetch<any>('/api/ai/campaign', {
        method: 'POST',
        body: JSON.stringify({ goal: form.goal, audience: form.segment_id, tone: form.tone }),
      });
      setForm(prev => ({ ...prev, message: res.message, name: res.name, subject: res.subject }));
      if (!form.channel) setForm(prev => ({ ...prev, channel: res.channel }));
      setPrediction({ openRate: res.predictedOpenRate, ctr: res.predictedCTR, conversion: res.predictedConversion });
    } finally {
      setIsGenerating(false);
    }
  };

  const createCampaign = async () => {
    const campaign = await apiFetch<any>('/api/campaigns', {
      method: 'POST',
      body: JSON.stringify({
        name: form.name || 'New Campaign',
        segment_id: form.segment_id || null,
        channel: form.channel,
        message: form.message,
        status: 'draft',
      }),
    });
    router.push(`/dashboard/campaigns/${campaign.id}/review`);
  };

  const selectedSegment = segments?.find(s => s.id === form.segment_id);

  return (
    <div className="page-content max-w-4xl">
      <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} className="page-header">
        <div className="flex items-center gap-3 mb-4">
          <button onClick={() => router.push('/dashboard/campaigns')} className="btn-ghost">
            <ArrowLeft className="w-4 h-4" /> Back
          </button>
        </div>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="page-title">Campaign Builder</h1>
            <p className="page-subtitle">AI-powered campaign creation in 5 simple steps.</p>
          </div>
          <StepIndicator current={step} steps={STEPS} />
        </div>
      </motion.div>

      <AnimatePresence mode="wait">
        {/* Step 0: Audience */}
        {step === 0 && (
          <motion.div key="step0" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-6">
            <div className="card">
              <h2 className="text-lg font-semibold mb-2">What's your campaign goal?</h2>
              <p className="text-sm text-text-secondary mb-4">Describe what you want to achieve. AI will help generate your message later.</p>
              <input
                value={form.goal}
                onChange={e => setForm(p => ({ ...p, goal: e.target.value }))}
                placeholder="e.g. Win back customers who haven't purchased in 60 days"
                className="input mb-4"
              />
              <h3 className="text-sm font-semibold mb-3">Select Target Audience</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(segments || []).map(seg => (
                  <button
                    key={seg.id}
                    onClick={() => setForm(p => ({ ...p, segment_id: seg.id }))}
                    className={clsx(
                      'text-left p-4 rounded-xl border-2 transition-all duration-150',
                      form.segment_id === seg.id
                        ? 'border-primary-500 bg-primary-500/10 text-purple-300 shadow-glow'
                        : 'border-white/5 bg-white/3 hover:border-primary-500/20'
                    )}
                  >
                    <div className="font-medium text-sm">{seg.name}</div>
                    <div className="text-xs text-text-secondary mt-1">{formatNumber(seg.audienceSize)} customers</div>
                  </button>
                ))}
              </div>
            </div>
            <div className="flex justify-end">
              <button className="btn-primary" onClick={() => setStep(1)}>
                Next: Choose Channel <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}

        {/* Step 1: Channel */}
        {step === 1 && (
          <motion.div key="step1" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-6">
            <div className="card">
              <h2 className="text-lg font-semibold mb-2">Choose Your Channel</h2>
              <p className="text-sm text-text-secondary mb-4">ReachIQ recommends WhatsApp for your audience based on engagement data.</p>
              <div className="space-y-3">
                {CHANNELS.map(ch => (
                  <button
                    key={ch.id}
                    onClick={() => setForm(p => ({ ...p, channel: ch.id }))}
                    className={clsx(
                      'w-full text-left p-4 rounded-xl border-2 transition-all',
                      form.channel === ch.id ? 'border-primary-500 bg-primary-500/10 text-purple-300 shadow-glow' : 'border-white/5 bg-white/3 hover:border-primary-500/20'
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl ${ch.color}`}>
                          {ch.icon}
                        </div>
                        <div>
                          <div className="font-semibold text-sm">{ch.label}</div>
                          <div className="text-xs text-text-secondary">{ch.desc}</div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs text-text-secondary">Open Rate</div>
                        <div className="font-bold text-text-primary">{ch.openRate}</div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
            <div className="flex justify-between">
              <button className="btn-secondary" onClick={() => setStep(0)}><ArrowLeft className="w-4 h-4" /> Back</button>
              <button className="btn-primary" onClick={() => setStep(2)}>Next: Write Message <ChevronRight className="w-4 h-4" /></button>
            </div>
          </motion.div>
        )}

        {/* Step 2: Message */}
        {step === 2 && (
          <motion.div key="step2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-6">
            <div className="card">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold">Craft Your Message</h2>
                <div className="flex items-center gap-2">
                  <select
                    value={form.tone}
                    onChange={e => setForm(p => ({ ...p, tone: e.target.value }))}
                    className="input py-1.5 text-xs w-auto"
                  >
                    {TONES.map(t => <option key={t}>{t}</option>)}
                  </select>
                  <button
                    onClick={generateMessage}
                    disabled={isGenerating}
                    className="btn-primary text-xs px-3 py-1.5"
                  >
                    {isGenerating ? (
                      <><motion.div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full" animate={{ rotate: 360 }} transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }} /> Generating...</>
                    ) : (
                      <><Sparkles className="w-3.5 h-3.5" /> Generate with AI</>
                    )}
                  </button>
                </div>
              </div>

              {form.channel === 'email' && (
                <input
                  value={form.subject}
                  onChange={e => setForm(p => ({ ...p, subject: e.target.value }))}
                  placeholder="Email subject line..."
                  className="input mb-3"
                />
              )}

              <textarea
                value={form.message}
                onChange={e => setForm(p => ({ ...p, message: e.target.value }))}
                placeholder="Your message... or click 'Generate with AI' above."
                className="input resize-none min-h-[180px]"
                rows={8}
              />
              <div className="text-right text-xs text-text-secondary mt-1">{form.message.length} characters</div>

              {prediction && (
                <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-4 grid grid-cols-3 gap-3">
                  {[
                    { label: 'Predicted Open Rate', value: `${prediction.openRate}%`, color: 'text-blue-400' },
                    { label: 'Predicted CTR', value: `${prediction.ctr}%`, color: 'text-purple-400' },
                    { label: 'Predicted Conversion', value: `${prediction.conversion}%`, color: 'text-success' },
                  ].map(m => (
                    <div key={m.label} className="bg-black/25 border border-white/5 rounded-xl p-3 text-center">
                      <div className="text-xs text-text-secondary mb-1">{m.label}</div>
                      <div className={`text-lg font-bold ${m.color}`}>{m.value}</div>
                    </div>
                  ))}
                </motion.div>
              )}
            </div>
            <div className="flex justify-between">
              <button className="btn-secondary" onClick={() => setStep(1)}><ArrowLeft className="w-4 h-4" /> Back</button>
              <button className="btn-primary" onClick={() => setStep(3)} disabled={!form.message.trim()}>Next: Schedule <ChevronRight className="w-4 h-4" /></button>
            </div>
          </motion.div>
        )}

        {/* Step 3: Schedule */}
        {step === 3 && (
          <motion.div key="step3" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-6">
            <div className="card">
              <h2 className="text-lg font-semibold mb-4">Schedule Your Campaign</h2>
              <div className="grid grid-cols-2 gap-4">
                <button
                  onClick={() => setForm(p => ({ ...p, scheduledAt: 'now' }))}
                  className={clsx('p-4 rounded-xl border-2 text-left transition-all', form.scheduledAt === 'now' ? 'border-primary-500 bg-primary-500/10 text-purple-300 shadow-glow' : 'border-white/5 bg-white/3 hover:border-primary-500/20')}
                >
                  <Zap className="w-5 h-5 text-purple-400 mb-2" />
                  <div className="font-semibold text-sm">Send Now</div>
                  <div className="text-xs text-text-secondary">Launch immediately after review</div>
                </button>
                <div className={clsx('p-4 rounded-xl border-2 transition-all', form.scheduledAt && form.scheduledAt !== 'now' ? 'border-primary-500 bg-primary-500/10 text-purple-300' : 'border-white/5 bg-white/3')}>
                  <Calendar className="w-5 h-5 text-text-secondary mb-2" />
                  <div className="font-semibold text-sm mb-2">Schedule for Later</div>
                  <input
                    type="datetime-local"
                    className="input text-xs py-1.5"
                    onChange={e => setForm(p => ({ ...p, scheduledAt: e.target.value }))}
                  />
                </div>
              </div>
              <div className="mt-4 p-4 bg-amber-500/10 rounded-xl border border-amber-500/20 text-amber-300">
                <p className="text-xs">💡 <strong>AI Tip:</strong> Tuesday–Thursday between 10am–12pm drives the highest open rates for your audience segment.</p>
              </div>
              <div className="mt-4">
                <label className="text-sm font-medium text-text-primary mb-2 block">Campaign Name</label>
                <input
                  value={form.name}
                  onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
                  placeholder="Give your campaign a name..."
                  className="input"
                />
              </div>
            </div>
            <div className="flex justify-between">
              <button className="btn-secondary" onClick={() => setStep(2)}><ArrowLeft className="w-4 h-4" /> Back</button>
              <button className="btn-primary" onClick={() => setStep(4)}>Preview Campaign <ChevronRight className="w-4 h-4" /></button>
            </div>
          </motion.div>
        )}

        {/* Step 4: Preview */}
        {step === 4 && (
          <motion.div key="step4" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-6">
            <div className="card">
              <h2 className="text-lg font-semibold mb-4">Preview Your Campaign</h2>
              <div className="flex gap-8">
                <div className="flex-1">
                  <h3 className="text-sm font-medium text-text-secondary mb-3">Message Preview</h3>
                  {form.channel === 'whatsapp' ? (
                    <WhatsAppPreview message={form.message} />
                  ) : (
                    <EmailPreview message={form.message} subject={form.subject} />
                  )}
                </div>
                <div className="flex-1 space-y-3">
                  <h3 className="text-sm font-medium text-text-secondary mb-3">Campaign Summary</h3>
                  {[
                    { label: 'Campaign Name', value: form.name || 'Unnamed Campaign' },
                    { label: 'Channel', value: channelLabel(form.channel) },
                    { label: 'Audience', value: selectedSegment?.name || 'All Customers' },
                    { label: 'Audience Size', value: formatNumber(selectedSegment?.audienceSize || 500) },
                    { label: 'Schedule', value: form.scheduledAt === 'now' ? 'Send Immediately' : form.scheduledAt || 'Not set' },
                  ].map(m => (
                    <div key={m.label} className="flex justify-between py-2 border-b border-border last:border-0">
                      <span className="text-sm text-text-secondary">{m.label}</span>
                      <span className="text-sm font-medium text-text-primary">{m.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex justify-between">
              <button className="btn-secondary" onClick={() => setStep(3)}><ArrowLeft className="w-4 h-4" /> Back</button>
              <button className="btn-primary" onClick={createCampaign}>
                Save Campaign <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

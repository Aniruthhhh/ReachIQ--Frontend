'use client';

import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, Sparkles, Users, TrendingUp, MessageSquare, Zap, ChevronRight } from 'lucide-react';
import { apiFetch, formatCurrency, formatNumber, channelLabel } from '@/lib/api';
import Link from 'next/link';
import clsx from 'clsx';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  intelligence?: any;
  suggestions?: string[];
  timestamp: Date;
}

const SUGGESTED_PROMPTS = [
  'Bring back customers who haven\'t purchased in 60 days',
  'Increase repeat purchases from coffee customers',
  'Launch a campaign for VIP high-value customers',
  'Find customers at risk of churning',
  'Create a win-back campaign for fashion segment',
];

function TypingIndicator() {
  return (
    <div className="flex items-center gap-1.5 px-4 py-3">
      {[0, 1, 2].map(i => (
        <motion.div
          key={i}
          className="w-2 h-2 bg-primary-400 rounded-full"
          animate={{ y: [0, -6, 0] }}
          transition={{ duration: 0.6, delay: i * 0.15, repeat: Infinity }}
        />
      ))}
    </div>
  );
}

function MessageBubble({ message }: { message: Message }) {
  const isUser = message.role === 'user';
  const [displayed, setDisplayed] = useState(isUser ? message.content : '');
  const [done, setDone] = useState(isUser);

  useEffect(() => {
    if (isUser) return;
    let i = 0;
    const text = message.content;
    const interval = setInterval(() => {
      setDisplayed(text.slice(0, i + 1));
      i++;
      if (i >= text.length) { clearInterval(interval); setDone(true); }
    }, 12);
    return () => clearInterval(interval);
  }, [message.content, isUser]);

  // Parse markdown-like bold
  const renderText = (text: string) => {
    const parts = text.split(/\*\*(.*?)\*\*/g);
    return parts.map((part, i) =>
      i % 2 === 1 ? <strong key={i} className="font-semibold text-text-primary">{part}</strong> : part
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className={clsx('flex', isUser ? 'justify-end' : 'justify-start')}
    >
      {!isUser && (
        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center mr-3 flex-shrink-0 mt-1 shadow-sm">
          <Sparkles className="w-4 h-4 text-white" />
        </div>
      )}
      <div className={clsx('max-w-[80%] space-y-3', isUser ? 'items-end' : 'items-start')}>
        <div 
          className={clsx(
            'px-4 py-3 rounded-2xl text-sm leading-relaxed',
            isUser
              ? 'bg-primary-500 text-white rounded-br-sm'
              : 'border border-purple-500/10 text-text-primary rounded-bl-sm shadow-card-xl backdrop-blur-md'
          )}
          style={isUser ? {} : { backgroundColor: 'rgba(255, 255, 255, 0.04)' }}
        >
          <div className="whitespace-pre-wrap">
            {renderText(displayed)}
            {!done && <span className="cursor-blink ml-0.5">|</span>}
          </div>
        </div>

        {/* Suggestions */}
        {done && message.suggestions && message.suggestions.length > 0 && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="space-y-2">
            <p className="text-xs text-text-secondary px-1">Suggested actions:</p>
            {message.suggestions.map((s: string, i: number) => (
              <Link key={i} href="/dashboard/campaigns/new">
                <div className="inline-flex items-center gap-2 px-3 py-1.5 border border-primary-500/20 text-purple-300 rounded-xl text-xs font-medium cursor-pointer hover:bg-primary-500/15 transition-all mr-2" style={{ backgroundColor: 'rgba(139, 92, 246, 0.08)' }}>
                  <Zap className="w-3 h-3" />
                  {s}
                </div>
              </Link>
            ))}
          </motion.div>
        )}
      </div>
    </motion.div>
  );
}

function IntelligencePanel({ data }: { data: any }) {
  if (!data) return (
    <div className="flex flex-col items-center justify-center h-full text-center p-8">
      <div className="w-16 h-16 rounded-2xl bg-primary-500/10 border border-primary-500/25 flex items-center justify-center mb-4 float shadow-[0_0_15px_rgba(139,92,246,0.15)]">
        <Sparkles className="w-8 h-8 text-primary-400" />
      </div>
      <p className="text-sm font-medium text-text-primary mb-1">Intelligence Panel</p>
      <p className="text-xs text-text-secondary">Ask a question to see real-time customer insights here.</p>
    </div>
  );

  const metrics = [
    { label: 'Audience Size', value: formatNumber(data.audienceSize), icon: Users, color: 'text-blue-400 bg-blue-500/10 border border-blue-500/20' },
    { label: 'Avg. Spend', value: formatCurrency(data.avgSpend), icon: TrendingUp, color: 'text-green-400 bg-green-500/10 border border-green-500/20' },
    { label: 'Customer Value', value: data.customerValue, icon: Zap, color: 'text-amber-400 bg-amber-500/10 border border-amber-500/20' },
    { label: 'Predicted Revenue', value: formatCurrency(data.predictedRevenue), icon: TrendingUp, color: 'text-purple-400 bg-primary-500/10 border border-primary-500/20' },
  ];

  return (
    <motion.div
      className="h-full flex flex-col"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      <div className="p-5 border-b border-white/5">
        <div className="flex items-center gap-2 mb-1">
          <div className="live-dot" />
          <span className="text-xs font-medium text-text-secondary">Live Intelligence</span>
        </div>
        <h3 className="font-semibold text-text-primary">{data.segment}</h3>
      </div>

      <div className="flex-1 overflow-auto p-5 space-y-3">
        {metrics.map((metric, i) => (
          <motion.div
            key={metric.label}
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.08 }}
            className="flex items-center justify-between py-3 border-b border-white/5 last:border-0"
          >
            <div className="flex items-center gap-2.5">
              <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${metric.color.split(' ').slice(1).join(' ')}`}>
                <metric.icon className={clsx("w-3.5 h-3.5", metric.color.split(' ')[0])} />
              </div>
              <span className="text-sm text-text-secondary">{metric.label}</span>
            </div>
            <span className="text-sm font-semibold text-text-primary">{metric.value}</span>
          </motion.div>
        ))}

        {/* Channel & Prediction */}
        <div className="pt-2 space-y-3">
          <div className="p-3.5 bg-green-500/10 rounded-xl border border-green-500/20">
            <div className="text-xs text-green-400 font-semibold mb-1">Recommended Channel</div>
            <div className="text-base font-bold text-green-300">{channelLabel(data.recommendedChannel)}</div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="p-3 bg-black/20 rounded-xl border border-white/5">
              <div className="text-xs text-text-secondary mb-1">Open Rate</div>
              <div className="text-lg font-bold text-text-primary">{data.predictedOpenRate}%</div>
            </div>
            <div className="p-3 bg-black/20 rounded-xl border border-white/5">
              <div className="text-xs text-text-secondary mb-1">Conversion</div>
              <div className="text-lg font-bold text-purple-400">{data.predictedConversion}%</div>
            </div>
          </div>
        </div>

        <Link href="/dashboard/campaigns/new">
          <motion.button
            className="btn-primary w-full justify-center mt-2"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            <Zap className="w-4 h-4" />
            Create Campaign
          </motion.button>
        </Link>
      </div>
    </motion.div>
  );
}

export default function StrategistPage() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '0',
      role: 'assistant',
      content: 'Hi! I\'m your AI Marketing Strategist. Tell me your business goal and I\'ll analyze your customer data, recommend the best strategy, and help you create a campaign.\n\nWhat would you like to achieve today?',
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [intelligence, setIntelligence] = useState<any>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const sendMessage = async (text: string) => {
    if (!text.trim() || isLoading) return;

    const userMsg: Message = { id: Date.now().toString(), role: 'user', content: text, timestamp: new Date() };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
      const res = await apiFetch<any>('/api/ai/strategist', {
        method: 'POST',
        body: JSON.stringify({ message: text }),
      });

      const aiMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: res.message,
        intelligence: res.intelligence,
        suggestions: res.suggestions,
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, aiMsg]);
      setIntelligence(res.intelligence);
    } catch {
      setMessages(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: 'I\'m having trouble connecting to the analysis engine. Please make sure the API server is running.',
        timestamp: new Date(),
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex h-screen">
      {/* Chat Panel */}
      <div className="flex-1 flex flex-col bg-transparent">
        {/* Header */}
        <div className="px-6 py-5 border-b border-white/5 backdrop-blur-md" style={{ backgroundColor: 'rgba(12, 10, 24, 0.45)' }}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary-500 to-purple-600 flex items-center justify-center shadow-glow">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-text-primary">AI Strategist</h1>
              <div className="flex items-center gap-1.5">
                <div className="live-dot" />
                <span className="text-xs text-text-secondary">Analyzing your customer database</span>
              </div>
            </div>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-auto px-6 py-6 space-y-4">
          <AnimatePresence>
            {messages.map(msg => <MessageBubble key={msg.id} message={msg} />)}
          </AnimatePresence>

          {isLoading && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-3"
            >
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary-500 to-purple-600 flex items-center justify-center shadow-glow">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <div className="bg-black/55 border border-purple-500/10 rounded-2xl rounded-bl-sm shadow-card-xl backdrop-blur-md">
                <TypingIndicator />
              </div>
            </motion.div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Suggested prompts (when empty) */}
        {messages.length === 1 && (
          <div className="px-6 pb-2">
            <p className="text-xs text-text-secondary mb-2">Suggested goals:</p>
            <div className="flex flex-wrap gap-2">
              {SUGGESTED_PROMPTS.map(prompt => (
                <button
                  key={prompt}
                  onClick={() => sendMessage(prompt)}
                  className="text-xs px-3 py-1.5 bg-white/5 border border-white/5 rounded-xl text-text-secondary hover:text-purple-300 hover:border-primary-500/30 hover:bg-primary-500/10 transition-all"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Input */}
        <div className="px-6 py-4 border-t border-white/5 backdrop-blur-md" style={{ backgroundColor: 'rgba(12, 10, 24, 0.3)' }}>
          <div className="flex items-end gap-3">
            <div className="flex-1 relative">
              <textarea
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(input); } }}
                placeholder="Describe your marketing goal... (e.g. Bring back customers who haven't purchased in 60 days)"
                className="input resize-none min-h-[48px] max-h-[120px] pr-4"
                rows={1}
              />
            </div>
            <motion.button
              onClick={() => sendMessage(input)}
              disabled={!input.trim() || isLoading}
              className="btn-primary px-4 py-3 disabled:opacity-40 disabled:cursor-not-allowed"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              <Send className="w-4 h-4" />
            </motion.button>
          </div>
        </div>
      </div>

      {/* Intelligence Panel */}
      <div className="w-[300px] flex-shrink-0 border-l border-white/5 backdrop-blur-xl" style={{ backgroundColor: 'rgba(10, 8, 20, 0.7)' }}>
        <IntelligencePanel data={intelligence} />
      </div>
    </div>
  );
}

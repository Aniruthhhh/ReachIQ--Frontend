'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Zap, Database, Bell, Palette, Shield, Globe, RefreshCw, AlertTriangle } from 'lucide-react';
import { apiFetch } from '@/lib/api';

export default function SettingsPage() {
  const [isResetting, setIsResetting] = useState(false);
  const [resetMessage, setResetMessage] = useState('');

  const handleReset = async () => {
    setIsResetting(true);
    setResetMessage('');
    try {
      const res = await apiFetch<any>('/api/analytics/reset-db', { method: 'POST' });
      setResetMessage(res.message || 'Database successfully reset & re-seeded!');
    } catch (err: any) {
      setResetMessage('Failed to reset database: ' + err.message);
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <div className="page-content max-w-3xl">
      <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} className="page-header">
        <h1 className="page-title">Settings</h1>
        <p className="page-subtitle">Configure your ReachIQ workspace.</p>
      </motion.div>

      <div className="space-y-4 mb-6">
        {[
          { icon: Zap, title: 'AI Configuration', desc: 'Manage your OpenAI API key and AI model preferences', tag: 'Mock Mode Active' },
          { icon: Database, title: 'Database', desc: 'SQLite local database — 500 customers, 15 campaigns', tag: 'Connected' },
          { icon: Bell, title: 'Notifications', desc: 'Campaign alerts, performance summaries, and AI insights', tag: null },
          { icon: Palette, title: 'Branding', desc: 'Customize sender name, logo, and message templates', tag: null },
          { icon: Shield, title: 'Security', desc: 'API keys, webhooks, and access control', tag: null },
          { icon: Globe, title: 'Integrations', desc: 'Connect Shopify, WooCommerce, and other platforms', tag: 'Coming Soon' },
        ].map((item, i) => {
          const Icon = item.icon;
          return (
            <motion.div
              key={item.title}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06 }}
              className="card flex items-center gap-4 cursor-pointer hover:shadow-card-hover"
            >
              <div className="w-10 h-10 rounded-xl bg-primary-500/10 border border-primary-500/20 flex items-center justify-center flex-shrink-0">
                <Icon className="w-5 h-5 text-purple-300" />
              </div>
              <div className="flex-1">
                <div className="font-semibold text-text-primary text-sm">{item.title}</div>
                <div className="text-xs text-text-secondary mt-0.5">{item.desc}</div>
              </div>
              {item.tag && (
                <span className="badge badge-green text-xs">{item.tag}</span>
              )}
            </motion.div>
          );
        })}
      </div>

      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="card border-red-500/20 bg-red-500/5 mb-6"
      >
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center flex-shrink-0">
            <AlertTriangle className="w-5 h-5 text-red-400" />
          </div>
          <div className="flex-1">
            <h3 className="font-semibold text-text-primary text-sm">Reset Workspace Database</h3>
            <p className="text-xs text-text-secondary mt-0.5 mb-3">
              Clear all campaigns, custom audiences, orders, events, and re-seed the SQLite database with fresh mock datasets.
            </p>
            <div className="flex items-center gap-3">
              <button
                onClick={handleReset}
                disabled={isResetting}
                className="btn-danger text-xs py-1.5 px-3 flex items-center gap-1.5"
              >
                {isResetting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    Resetting...
                  </>
                ) : (
                  'Reset & Re-seed Database'
                )}
              </button>
              {resetMessage && (
                <span className="text-xs font-medium text-purple-300 animate-pulse">
                  {resetMessage}
                </span>
              )}
            </div>
          </div>
        </div>
      </motion.div>

      {/* Info */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} className="mt-6 p-4 bg-primary-500/5 rounded-xl border border-primary-500/15">
        <p className="text-sm text-purple-300">
          <strong>ReachIQ v1.0</strong> — Running in demo mode with mock AI and local SQLite database.
          To enable live AI features, add your <code className="bg-white/5 border border-white/10 px-1.5 py-0.5 rounded text-xs text-text-primary">OPENAI_API_KEY</code> to <code className="bg-white/5 border border-white/10 px-1.5 py-0.5 rounded text-xs text-text-primary">apps/api/.env</code>.
        </p>
      </motion.div>
    </div>
  );
}

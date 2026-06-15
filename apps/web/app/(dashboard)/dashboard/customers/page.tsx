'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import { apiFetch, formatCurrency } from '@/lib/api';
import { Search, ChevronRight, UserCircle, ArrowUpRight, Plus } from 'lucide-react';

function IngestionModal({ isOpen, onClose, onRefresh }: { isOpen: boolean; onClose: () => void; onRefresh: () => void }) {
  const [csvText, setCsvText] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const loadSample = () => {
    setCsvText(`name,email,phone,city,age,gender,industry,total_spent,engagement_score
Kabir Roy,kabir.roy@gmail.com,+919911223344,Mumbai,28,Male,D2C Brand,12500,0.85
Isha Gupta,isha.gupta@gmail.com,+919922334455,Delhi,32,Female,Fashion Brand,24000,0.92
Neil Sinha,neil.sinha@gmail.com,+919933445566,Bangalore,24,Male,Coffee Chain,4500,0.68`);
    setError('');
  };

  const handleImport = async () => {
    if (!csvText.trim()) {
      setError('Please paste some CSV data first.');
      return;
    }

    setLoading(true);
    setError('');
    setMessage('');

    try {
      const lines = csvText.split('\n').map(l => l.trim()).filter(Boolean);
      if (lines.length < 2) {
        throw new Error('CSV must contain a header row and at least one data row.');
      }

      const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
      
      // Basic headers validation
      if (!headers.includes('name') || !headers.includes('email') || !headers.includes('phone')) {
        throw new Error('CSV must contain at least "name", "email", and "phone" columns.');
      }

      const customers = lines.slice(1).map(line => {
        const values = line.split(',').map(v => v.trim());
        const obj: any = {};
        headers.forEach((header, index) => {
          let val: any = values[index];
          if (header === 'age') val = parseInt(val) || 30;
          if (header === 'total_spent') val = parseFloat(val) || 0;
          if (header === 'engagement_score') val = parseFloat(val) || 0.5;
          obj[header] = val;
        });
        return obj;
      });

      const res = await apiFetch<any>('/api/customers/bulk', {
        method: 'POST',
        body: JSON.stringify({ customers })
      });

      setMessage(`Successfully imported ${res.count} customers!`);
      setTimeout(() => {
        onRefresh();
        onClose();
      }, 1500);
    } catch (err: any) {
      setError(err.message || 'Failed to parse and import CSV data.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-[#0c0a18]/90 backdrop-blur-xl rounded-2xl w-full max-w-lg shadow-2xl border border-primary-500/20 p-6 flex flex-col"
      >
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-sm font-bold text-text-primary">Bulk Import Customers (CSV)</h2>
          <button onClick={onClose} className="text-text-secondary hover:text-text-primary text-sm font-semibold">✕</button>
        </div>

        <p className="text-xs text-text-secondary mb-3 leading-relaxed">
          Paste comma-separated rows below. The first row must be the header. Required columns: <code className="bg-surface px-1 py-0.5 rounded font-mono">name,email,phone</code>. Optional: <code className="bg-surface px-1 py-0.5 rounded font-mono">city,age,gender,industry,total_spent,engagement_score</code>.
        </p>

        <textarea
          value={csvText}
          onChange={e => setCsvText(e.target.value)}
          placeholder="name,email,phone,city,age,gender,industry,total_spent,engagement_score&#10;John Doe,john@gmail.com,+919999999999,Delhi,29,Male,D2C Brand,5400,0.72"
          className="input font-mono text-xs h-40 resize-none mb-3 p-3 leading-relaxed bg-surface"
        />

        {error && <p className="text-xs text-danger mb-3 font-medium">⚠️ {error}</p>}
        {message && <p className="text-xs text-success mb-3 font-medium">✅ {message}</p>}

        <div className="flex gap-2 justify-end">
          <button onClick={loadSample} className="btn-secondary text-xs py-1.5 px-3">Load Sample CSV</button>
          <button onClick={onClose} className="btn-secondary text-xs py-1.5 px-3">Cancel</button>
          <button
            onClick={handleImport}
            disabled={loading}
            className="btn-primary text-xs py-1.5 px-3 disabled:opacity-40"
          >
            {loading ? 'Importing...' : 'Upload & Ingest'}
          </button>
        </div>
      </motion.div>
    </div>
  );
}

export default function CustomersPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const queryClient = useQueryClient();

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['customers', page, search],
    queryFn: () => apiFetch<any>(`/api/customers?page=${page}&limit=20&search=${search}`),
  });

  const customers = data?.customers || [];
  const total = data?.total || 0;
  const totalPages = data?.totalPages || 1;

  const handleRefresh = () => {
    queryClient.invalidateQueries({ queryKey: ['customers'] });
    refetch();
  };

  return (
    <div className="page-content">
      <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} className="page-header">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="page-title">Customers</h1>
            <p className="page-subtitle">{total.toLocaleString('en-IN')} total customers in your database.</p>
          </div>
          <button
            onClick={() => setShowModal(true)}
            className="btn-primary text-xs flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Import Customers
          </button>
        </div>
      </motion.div>

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }} className="relative mb-6">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary" />
        <input
          value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); }}
          placeholder="Search by name, email, or phone..."
          className="input pl-10 max-w-md"
        />
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="card p-0 overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border">
              <th className="text-left px-6 py-4 text-xs font-semibold text-text-secondary uppercase tracking-wide">Customer</th>
              <th className="text-left px-6 py-4 text-xs font-semibold text-text-secondary uppercase tracking-wide">City</th>
              <th className="text-left px-6 py-4 text-xs font-semibold text-text-secondary uppercase tracking-wide">Industry</th>
              <th className="text-left px-6 py-4 text-xs font-semibold text-text-secondary uppercase tracking-wide">Total Spent</th>
              <th className="text-left px-6 py-4 text-xs font-semibold text-text-secondary uppercase tracking-wide">Orders</th>
              <th className="text-left px-6 py-4 text-xs font-semibold text-text-secondary uppercase tracking-wide">Engagement</th>
              <th className="px-6 py-4" />
            </tr>
          </thead>
          <tbody>
            {isLoading ? Array(10).fill(0).map((_, i) => (
              <tr key={i} className="border-b border-border">
                {Array(6).fill(0).map((_, j) => (
                  <td key={j} className="px-6 py-4"><div className="shimmer h-4 rounded w-20" /></td>
                ))}
                <td className="px-6 py-4" />
              </tr>
            )) : customers.map((c: any, i: number) => (
              <motion.tr
                key={c.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: i * 0.03 }}
                className="border-b border-border last:border-0 hover:bg-surface/50 transition-colors group"
              >
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary-200 to-primary-400 flex items-center justify-center text-white text-xs font-semibold flex-shrink-0">
                      {c.name.charAt(0)}
                    </div>
                    <div>
                      <div className="font-medium text-sm text-text-primary">{c.name}</div>
                      <div className="text-xs text-text-secondary">{c.email}</div>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4 text-sm text-text-secondary">{c.city}</td>
                <td className="px-6 py-4">
                  <span className="badge badge-purple text-xs">{c.industry}</span>
                </td>
                <td className="px-6 py-4 text-sm font-semibold text-text-primary">{formatCurrency(c.total_spent)}</td>
                <td className="px-6 py-4 text-sm text-text-primary">{c._count?.orders || 0}</td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2">
                    <div className="progress-bar w-16">
                      <div
                        className="progress-fill bg-primary-500"
                        style={{ width: `${(c.engagement_score * 100).toFixed(0)}%` }}
                      />
                    </div>
                    <span className="text-xs text-text-secondary">{(c.engagement_score * 100).toFixed(0)}%</span>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <Link href={`/dashboard/customers/${c.id}`} className="opacity-0 group-hover:opacity-100 transition-opacity btn-ghost text-xs py-1.5 px-3">
                    Profile <ArrowUpRight className="w-3 h-3" />
                  </Link>
                </td>
              </motion.tr>
            ))}
          </tbody>
        </table>
      </motion.div>

      {/* Pagination */}
      <div className="flex items-center justify-between mt-4">
        <span className="text-sm text-text-secondary">
          Page {page} of {totalPages} · {total.toLocaleString('en-IN')} customers
        </span>
        <div className="flex gap-2">
          <button
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page === 1}
            className="btn-secondary text-xs py-1.5 disabled:opacity-40"
          >
            Previous
          </button>
          <button
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="btn-secondary text-xs py-1.5 disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>

      {/* CSV Ingestion Modal */}
      <AnimatePresence>
        {showModal && (
          <IngestionModal
            isOpen={showModal}
            onClose={() => setShowModal(false)}
            onRefresh={handleRefresh}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

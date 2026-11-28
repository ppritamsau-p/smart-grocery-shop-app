import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Lock, ShieldCheck, ShoppingBag } from 'lucide-react';
import { api, setStoredAdminToken } from '../../lib/api';
import type { AdminUser } from '../../types';
import { useToast } from '../../components/ui/Toast';

export function AdminLoginPage({ onAuthenticated }: { onAuthenticated: (admin: AdminUser) => void }) {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [checkingSetup, setCheckingSetup] = useState(true);
  const [hasAdmin, setHasAdmin] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [shopName, setShopName] = useState('GreenBasket Smart Grocery');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get<{ hasAdmin: boolean }>('/api/auth/setup-status')
      .then((res) => setHasAdmin(res.hasAdmin))
      .catch(() => setHasAdmin(true))
      .finally(() => setCheckingSetup(false));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (hasAdmin) {
        const res = await api.post<{ token: string; admin: AdminUser }>('/api/auth/login', {
          email,
          password,
        });
        setStoredAdminToken(res.token);
        onAuthenticated(res.admin);
        showToast(`Welcome back, ${res.admin.name}!`, 'success');
      } else {
        const res = await api.post<{ token: string; admin: AdminUser }>('/api/auth/setup', {
          name,
          email,
          password,
          shopName,
          whatsappNumber,
        });
        setStoredAdminToken(res.token);
        onAuthenticated(res.admin);
        showToast('Admin account & shop configured!', 'success');
      }
      navigate('/admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-950 via-emerald-900 to-emerald-800 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl bg-white shadow-2xl p-8 space-y-6 animate-fade-slide-up">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-emerald-700 text-white flex items-center justify-center">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-extrabold text-slate-900 text-lg leading-tight">
                {checkingSetup
                  ? 'Admin Portal'
                  : hasAdmin
                    ? 'Admin Sign In'
                    : 'First-Time Shop Setup'}
              </h1>
              <p className="text-xs text-slate-500">
                {hasAdmin
                  ? 'Manage products, stock, orders & billing'
                  : 'Create your shop administrator account'}
              </p>
            </div>
          </div>
          <ShieldCheck className="w-6 h-6 text-emerald-700" />
        </div>

        {error && (
          <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-semibold text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {!hasAdmin && (
            <>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Admin Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Shop Owner Name"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Shop Name</label>
                <input
                  type="text"
                  required
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Shop WhatsApp Number (optional)
                </label>
                <input
                  type="tel"
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  placeholder="e.g. 919876543210"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@yourshop.com"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Password</label>
            <input
              type="password"
              required
              minLength={hasAdmin ? 1 : 8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={hasAdmin ? '••••••••' : 'Minimum 8 characters'}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || checkingSetup}
            className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-bold py-3 text-sm shadow-sm transition-colors cursor-pointer"
          >
            <Lock className="w-4 h-4" />
            {submitting
              ? 'Signing in...'
              : hasAdmin
                ? 'Sign In to Dashboard'
                : 'Create Admin Account'}
          </button>
        </form>

        <div className="pt-2 border-t border-slate-100 text-center">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Customer Storefront
          </Link>
        </div>
      </div>
    </div>
  );
}

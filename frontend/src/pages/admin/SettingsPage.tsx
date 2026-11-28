import React, { useEffect, useState } from 'react';
import { Download, KeyRound, QrCode, Save, Store } from 'lucide-react';
import QRCode from 'qrcode';
import { api, downloadAuthenticatedFile } from '../../lib/api';
import type { ShopSettings } from '../../types';
import { useToast } from '../../components/ui/Toast';

export function SettingsPage({ onSettingsUpdated }: { onSettingsUpdated: () => void }) {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [shopName, setShopName] = useState('');
  const [tagline, setTagline] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [currencySymbol, setCurrencySymbol] = useState('₹');
  const [liveWebsiteUrl, setLiveWebsiteUrl] = useState('');
  const [whatsappWebhookVerifyToken, setWhatsappWebhookVerifyToken] = useState('');

  const [qrPreviewPng, setQrPreviewPng] = useState<string>('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  useEffect(() => {
    api
      .get<{ settings: ShopSettings }>('/api/settings')
      .then((res) => {
        const s = res.settings;
        setShopName(s.shopName);
        setTagline(s.tagline);
        setWhatsappNumber(s.whatsappNumber);
        setPhone(s.phone);
        setAddress(s.address);
        setGstNumber(s.gstNumber);
        setCurrencySymbol(s.currencySymbol);
        setLiveWebsiteUrl(s.liveWebsiteUrl);
        setWhatsappWebhookVerifyToken(s.whatsappWebhookVerifyToken);
      })
      .catch((err) => showToast(err instanceof Error ? err.message : 'Failed to load settings.', 'error'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const trimmed = liveWebsiteUrl.trim();
    if (!trimmed) {
      setQrPreviewPng('');
      return;
    }
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        QRCode.toDataURL(parsed.toString(), {
          width: 320,
          margin: 2,
          color: { dark: '#14532D', light: '#FFFFFF' },
        })
          .then(setQrPreviewPng)
          .catch(() => setQrPreviewPng(''));
      } else {
        setQrPreviewPng('');
      }
    } catch {
      setQrPreviewPng('');
    }
  }, [liveWebsiteUrl]);

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/api/settings', {
        shopName,
        tagline,
        whatsappNumber,
        phone,
        address,
        gstNumber,
        currencySymbol,
        liveWebsiteUrl,
        whatsappWebhookVerifyToken,
      });
      onSettingsUpdated();
      showToast('Shop settings saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save settings.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handlePasswordUpdate(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.put('/api/auth/password', { currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      showToast('Admin password updated.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to change password.', 'error');
    }
  }

  async function handleDownloadQr(format: 'png' | 'svg') {
    try {
      const params = new URLSearchParams({
        format,
        url: liveWebsiteUrl.trim(),
      });
      await downloadAuthenticatedFile(
        `/api/settings/qr?${params.toString()}`,
        `shop-qr-code.${format}`,
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'QR download failed.', 'error');
    }
  }

  if (loading) {
    return (
      <div className="rounded-3xl bg-white border border-emerald-100 p-10 text-center text-xs text-slate-500">
        Loading shop settings...
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <form
        onSubmit={handleSaveSettings}
        className="lg:col-span-2 rounded-3xl bg-white border border-emerald-100 p-6 space-y-5"
      >
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Store className="w-5 h-5 text-emerald-700" />
          <div>
            <h2 className="font-bold text-slate-900">Shop Profile & WhatsApp Configuration</h2>
            <p className="text-xs text-slate-500">
              Controls storefront branding, invoice headers, and Click-to-Chat WhatsApp target
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Shop Name *</label>
            <input
              type="text"
              required
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Currency Symbol</label>
            <input
              type="text"
              required
              value={currencySymbol}
              onChange={(e) => setCurrencySymbol(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-700 mb-1">Tagline</label>
            <input
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Shop WhatsApp Number (with country code)
            </label>
            <input
              type="tel"
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              placeholder="e.g. 919876543210"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Shop Phone</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-700 mb-1">Shop Address</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">GST / Tax ID (Optional)</label>
            <input
              type="text"
              value={gstNumber}
              onChange={(e) => setGstNumber(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              WhatsApp Webhook Verify Token
            </label>
            <input
              type="text"
              value={whatsappWebhookVerifyToken}
              onChange={(e) => setWhatsappWebhookVerifyToken(e.target.value)}
              placeholder="For Meta WhatsApp Business Cloud API"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Live Storefront URL (for QR Code)
            </label>
            <input
              type="url"
              value={liveWebsiteUrl}
              onChange={(e) => setLiveWebsiteUrl(e.target.value)}
              placeholder="https://your-live-store.pages.dev"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-full bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white px-6 py-2.5 text-xs font-bold cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Shop Settings'}
          </button>
        </div>
      </form>

      {/* Right Column: Live QR Code & Password */}
      <div className="space-y-6">
        <div className="rounded-3xl bg-white border border-emerald-100 p-6 space-y-4">
          <div className="flex items-center gap-2">
            <QrCode className="w-5 h-5 text-emerald-700" />
            <h2 className="font-bold text-slate-900">Storefront QR Code</h2>
          </div>

          {qrPreviewPng ? (
            <div className="space-y-3 text-center">
              <div className="inline-block rounded-2xl border border-emerald-100 p-3 bg-white shadow-2xs">
                <img src={qrPreviewPng} alt="Shop QR Code" className="w-44 h-44 mx-auto" />
              </div>
              <p className="text-[11px] text-slate-500 break-all">{liveWebsiteUrl}</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleDownloadQr('png')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white py-2 text-xs font-bold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> PNG
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadQr('svg')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full border border-emerald-700 text-emerald-900 hover:bg-emerald-50 py-2 text-xs font-bold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> SVG
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-emerald-50 border border-emerald-100 p-4 text-xs text-emerald-900">
              Enter your deployed live website URL (e.g. Cloudflare Pages URL) on the left and save to generate downloadable PNG & SVG QR codes for your shop counter.
            </div>
          )}
        </div>

        <form
          onSubmit={handlePasswordUpdate}
          className="rounded-3xl bg-white border border-emerald-100 p-6 space-y-3"
        >
          <div className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-emerald-700" />
            <h2 className="font-bold text-slate-900">Change Admin Password</h2>
          </div>
          <input
            type="password"
            required
            placeholder="Current Password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="New Password (8+ chars)"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
          />
          <button
            type="submit"
            className="w-full rounded-full bg-slate-900 hover:bg-slate-800 text-white py-2.5 text-xs font-bold cursor-pointer"
          >
            Update Password
          </button>
        </form>
      </div>
    </div>
  );
}

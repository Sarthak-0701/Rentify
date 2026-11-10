import React, { useState, useEffect } from 'react';
import { X, QrCode, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { supabase } from '../../supabase/client';
import { useAuthStore } from '../../supabase/store/AuthStore';
import { apiClient } from '../../api/client';

export default function UpiSettingsModal({ isOpen, onClose }) {
  const user = useAuthStore((state) => state.user);
  const profile = useAuthStore((state) => state.profile);

  const [upiId, setUpiId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setUpiId(profile?.upi_id || '');
      setError(null);
      setSuccess(false);
    }
  }, [isOpen, profile?.upi_id]);

  if (!isOpen) return null;

  const handleSaveUpi = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    const cleanedUpi = upiId.trim();

    // Standard UPI ID pattern: identifier@bank
    const upiRegex = /^[\w.-]+@[\w.-]+$/;
    if (cleanedUpi && !upiRegex.test(cleanedUpi)) {
      setError('Please enter a valid UPI ID (e.g. yourname@okhdfcbank or 9876543210@paytm).');
      return;
    }

    try {
      setLoading(true);

      let savedUpi = cleanedUpi || null;

      // 1. Call backend API to persist UPI ID and invalidate Redis cache
      try {
        const res = await apiClient('/payments/upi-settings', {
          method: 'PUT',
          body: { upi_id: savedUpi },
        });
        if (res?.data?.upi_id !== undefined) {
          savedUpi = res.data.upi_id;
        }
      } catch (apiErr) {
        // Fallback: If endpoint is unavailable, write directly via Supabase client
        console.warn('Backend UPI route fallback to Supabase:', apiErr.message);
        const { error: sbError } = await supabase
          .from('profiles')
          .update({
            upi_id: savedUpi,
            updated_at: new Date().toISOString(),
          })
          .eq('id', user?.id);

        if (sbError) throw sbError;
      }

      // 2. Update Zustand store
      useAuthStore.setState((state) => ({
        profile: {
          ...state.profile,
          upi_id: savedUpi,
        },
      }));

      setSuccess(true);
      setTimeout(() => {
        onClose();
      }, 1000);
    } catch (err) {
      console.error('Failed to update UPI ID:', err);
      setError(err.message || 'Failed to update UPI ID.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs">
      <div className="relative w-full max-w-md bg-linear-to-b from-app-card-from to-app-card-to border border-app-card-border p-6 rounded-2xl shadow-2xl transition-colors">
        
        <button
          type="button"
          onClick={onClose}
          disabled={loading}
          className="absolute top-4 right-4 p-1.5 hover:bg-app-card-hover/20 text-app-text-muted hover:text-app-text-primary rounded-lg transition cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 bg-emerald-500/10 text-app-tenant-accent rounded-xl">
            <QrCode className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-bold text-app-text-primary">Landlord UPI Settings</h3>
            <p className="text-xs text-app-text-muted">Receive direct 0% commission rent payments</p>
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 p-3 mb-4 text-xs text-rose-400 bg-rose-950/40 border border-rose-800/60 rounded-xl">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="flex items-center gap-2 p-3 mb-4 text-xs text-emerald-400 bg-emerald-950/40 border border-emerald-800/60 rounded-xl">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>UPI ID saved successfully!</span>
          </div>
        )}

        <form onSubmit={handleSaveUpi} className="space-y-4">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-app-text-muted mb-1.5">
              Virtual Payment Address (UPI ID)
            </label>
            <input
              type="text"
              required
              placeholder="e.g. landlord@okhdfcbank or 9876543210@paytm"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              className="w-full bg-app-card-from border border-app-card-border focus:border-app-tenant-accent rounded-xl px-3.5 py-2.5 text-xs text-app-text-primary font-mono outline-none transition"
            />
            <p className="text-[10px] text-app-text-muted mt-1.5 leading-relaxed">
              Tenants will scan this UPI ID to transfer monthly rent directly into your bank account.
            </p>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 text-xs font-semibold text-app-text-secondary hover:text-app-text-primary rounded-xl border border-app-card-border hover:bg-app-card-hover/20 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 bg-app-tenant-accent hover:bg-app-tenant-accent-hover text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md transition disabled:opacity-50 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving...
                </>
              ) : (
                'Save UPI ID'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
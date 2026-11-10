import React, { useState } from 'react';
import { ArrowLeft, Copy, ExternalLink, CheckCircle2, Loader2, AlertCircle } from 'lucide-react';

export default function DirectUpiPaymentView({
  ownerName,
  ownerUpi,
  qrCodeUrl,
  upiPaymentUri,
  onBack,
  onOpenRazorpay,
  onConfirmPayment,
}) {
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [utrNumber, setUtrNumber] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleCopyUpi = () => {
    if (!ownerUpi) return;
    navigator.clipboard.writeText(ownerUpi);
    setCopiedUpi(true);
    setTimeout(() => setCopiedUpi(false), 2500);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    await onConfirmPayment(utrNumber);
    setSubmitting(false);
  };

  return (
    <div className="space-y-3.5 sm:space-y-4">
      <div className="flex items-center gap-2 mb-1">
        <button
          type="button"
          onClick={onBack}
          className="p-1.5 text-app-text-muted hover:text-app-text-primary rounded-lg transition"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div>
          <h3 className="text-sm sm:text-base font-bold text-app-text-primary">Pay via UPI</h3>
          <p className="text-[10px] sm:text-[11px] text-app-text-muted">Landlord: {ownerName}</p>
        </div>
      </div>

      {ownerUpi ? (
        <>
          {/* Responsive QR Code View */}
          <div className="p-3 sm:p-4 bg-white rounded-xl sm:rounded-2xl border border-app-card-border flex flex-col items-center justify-center text-center shadow-inner">
            <img
              src={qrCodeUrl}
              alt="UPI QR Code"
              className="w-36 h-36 sm:w-44 sm:h-44 object-contain rounded-lg"
              loading="lazy"
            />
            <span className="text-[10px] font-bold text-zinc-600 mt-2">
              Scan with GPay, PhonePe, Paytm, or BHIM
            </span>
          </div>

          {/* Copyable UPI Box */}
          <div className="p-2.5 sm:p-3 bg-app-card-from border border-app-card-border rounded-xl flex items-center justify-between text-xs">
            <div className="truncate mr-2">
              <span className="text-[9px] font-bold uppercase text-app-text-muted block">Owner UPI ID</span>
              <span className="font-mono font-bold text-app-text-primary truncate block">{ownerUpi}</span>
            </div>
            <button
              type="button"
              onClick={handleCopyUpi}
              className="shrink-0 flex items-center gap-1 px-2.5 sm:px-3 py-1.5 bg-app-card-to hover:bg-app-card-hover/30 border border-app-card-border rounded-lg text-[11px] font-semibold text-app-text-secondary hover:text-app-text-primary transition"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{copiedUpi ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          {/* Intent Link (Mobile users) */}
          <a
            href={upiPaymentUri}
            className="w-full flex items-center justify-center gap-2 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs shadow-md transition"
          >
            <ExternalLink className="w-4 h-4" />
            <span>Open UPI App (Mobile)</span>
          </a>

          {/* Settle Confirmation Form */}
          <form onSubmit={handleFormSubmit} className="pt-2 sm:pt-3 border-t border-app-card-border space-y-2.5">
            <div>
              <label className="block text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-app-text-muted mb-1">
                UTR / Reference Number (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g. 432156789012"
                value={utrNumber}
                onChange={(e) => setUtrNumber(e.target.value)}
                className="w-full bg-app-card-from border border-app-card-border focus:border-app-tenant-accent rounded-xl px-3 py-2 text-xs text-app-text-primary outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 bg-app-tenant-accent hover:bg-app-tenant-accent-hover disabled:opacity-50 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Verifying...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>I Have Completed the UPI Payment</span>
                </>
              )}
            </button>
          </form>
        </>
      ) : (
        <div className="p-6 text-center space-y-3 border border-dashed border-app-card-border rounded-xl bg-app-card-from">
          <AlertCircle className="w-7 h-7 text-amber-500 mx-auto" />
          <h4 className="text-xs font-bold text-app-text-primary">No UPI ID Found</h4>
          <p className="text-[11px] text-app-text-muted">
            {ownerName} has not added a UPI ID yet. You can complete payment using the online gateway.
          </p>
          <button
            type="button"
            onClick={onOpenRazorpay}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition"
          >
            Pay with Gateway
          </button>
        </div>
      )}
    </div>
  );
}
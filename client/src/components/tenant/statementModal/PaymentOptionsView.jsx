import React from 'react';
import { ArrowLeft, QrCode, CreditCard, Loader2, ShieldCheck } from 'lucide-react';

export default function PaymentOptionsView({
  totalAmount,
  ownerName,
  isProcessingRazorpay,
  onBack,
  onSelectDirectUpi,
  onSelectRazorpay,
}) {
  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex items-center gap-2 mb-2">
        <button
          type="button"
          onClick={onBack}
          className="p-1.5 text-app-text-muted hover:text-app-text-primary rounded-lg transition"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div>
          <h3 className="text-sm sm:text-base font-bold text-app-text-primary">Choose Payment Method</h3>
          <p className="text-[10px] sm:text-[11px] text-app-text-muted">
            Total amount: ₹{totalAmount.toLocaleString('en-IN')}
          </p>
        </div>
      </div>

      {/* Option A: Direct UPI */}
      <div
        onClick={onSelectDirectUpi}
        className="p-3.5 sm:p-4 bg-app-card-from border border-app-card-border hover:border-app-tenant-accent/60 rounded-xl sm:rounded-2xl cursor-pointer transition flex items-center justify-between group"
      >
        <div className="flex items-center gap-3">
          <div className="p-2.5 sm:p-3 bg-emerald-500/10 text-app-tenant-accent rounded-xl group-hover:bg-app-tenant-accent group-hover:text-white transition">
            <QrCode className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div>
            <h4 className="text-xs sm:text-sm font-bold text-app-text-primary group-hover:text-app-tenant-accent transition">
              Direct UPI to Landlord (0% Fee)
            </h4>
            <p className="text-[10px] sm:text-[11px] text-app-text-muted mt-0.5">
              Pay straight to {ownerName}'s personal UPI account
            </p>
          </div>
        </div>
      </div>

      {/* Option B: Razorpay Online Gateway */}
      <div
        onClick={onSelectRazorpay}
        className="p-3.5 sm:p-4 bg-app-card-from border border-app-card-border hover:border-blue-500/60 rounded-xl sm:rounded-2xl cursor-pointer transition flex items-center justify-between group"
      >
        <div className="flex items-center gap-3">
          <div className="p-2.5 sm:p-3 bg-blue-500/10 text-blue-500 rounded-xl group-hover:bg-blue-600 group-hover:text-white transition">
            {isProcessingRazorpay ? (
              <Loader2 className="w-5 h-5 sm:w-6 sm:h-6 animate-spin" />
            ) : (
              <CreditCard className="w-5 h-5 sm:w-6 sm:h-6" />
            )}
          </div>
          <div>
            <h4 className="text-xs sm:text-sm font-bold text-app-text-primary group-hover:text-blue-400 transition">
              Razorpay Online Gateway
            </h4>
            <p className="text-[10px] sm:text-[11px] text-app-text-muted mt-0.5">
              Pay via Cards, NetBanking, or Wallet
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-center gap-1.5 text-[10px] text-app-text-muted pt-1">
        <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
        <span>100% Encrypted & Authenticated Transaction</span>
      </div>
    </div>
  );
}
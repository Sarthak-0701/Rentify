import React from 'react';
import { CheckCircle2 } from 'lucide-react';

export default function PaymentSuccessView({ totalAmount, onClose }) {
  return (
    <div className="py-6 sm:py-8 text-center space-y-3 sm:space-y-4">
      <CheckCircle2 className="w-12 h-12 sm:w-16 sm:h-16 text-app-tenant-accent mx-auto animate-bounce" />
      <h3 className="text-base sm:text-lg font-black text-app-text-primary">Payment Succeeded!</h3>
      <p className="text-xs text-app-text-muted leading-relaxed max-w-xs mx-auto">
        Statement bill worth{' '}
        <span className="text-app-tenant-accent font-bold font-mono">
          ₹{totalAmount.toLocaleString('en-IN')}
        </span>{' '}
        has been verified and marked as settled.
      </p>

      <div className="pt-2 sm:pt-4">
        <button
          type="button"
          id="btn-close-pay-success"
          onClick={onClose}
          className="px-6 py-2.5 bg-app-card-to hover:bg-app-card-hover/20 text-app-text-secondary rounded-xl text-xs font-bold transition cursor-pointer"
        >
          Done
        </button>
      </div>
    </div>
  );
}
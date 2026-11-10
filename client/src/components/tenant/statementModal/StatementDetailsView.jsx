import React from 'react';
import { DollarSign, Share2, Download, CreditCard, CheckCircle2 } from 'lucide-react';

export default function StatementDetailsView({
  receipt,
  room,
  ownerName,
  tenantName,
  electricityUnits,
  electricityTotal,
  totalAmount,
  isPaid,
  onProceedToPay,
  onTriggerExport,
}) {
  return (
    <>
      <div className="mb-4 sm:mb-6">
        <h2 className="text-base sm:text-lg font-black text-app-text-primary tracking-tight flex items-center gap-2 mb-1">
          <DollarSign className="w-4 h-4 sm:w-5 sm:h-5 text-app-tenant-accent" />
          Rent Statement Details
        </h2>
        <p className="text-[11px] sm:text-xs text-app-text-muted">
          Full billing breakdown for the selected rent statement period.
        </p>
      </div>

      {/* Responsive Rental Room Info */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 bg-app-card-from/30 border border-app-card-border rounded-xl sm:rounded-2xl p-3 sm:p-4 mb-4 sm:mb-6 text-xs text-app-text-secondary">
        <div>
          <div className="text-[9px] font-bold uppercase tracking-wider text-app-text-muted">Property / Room</div>
          <div className="font-bold text-app-text-primary mt-0.5 sm:mt-1 truncate">{room?.properties?.name || 'Property'}</div>
          <div className="text-[10px] text-app-text-muted">Room {room?.room_number || '-'}</div>
        </div>
        <div>
          <div className="text-[9px] font-bold uppercase tracking-wider text-app-text-muted">Billing Date</div>
          <div className="font-bold text-app-text-primary mt-0.5 sm:mt-1">{receipt?.billing_date}</div>
        </div>
        <div>
          <div className="text-[9px] font-bold uppercase tracking-wider text-app-text-muted">Tenant</div>
          <div className="font-bold text-app-text-primary mt-0.5 sm:mt-1 capitalize truncate">{tenantName}</div>
        </div>
        <div>
          <div className="text-[9px] font-bold uppercase tracking-wider text-app-text-muted">Landlord</div>
          <div className="font-bold text-app-text-primary mt-0.5 sm:mt-1 truncate">{ownerName}</div>
        </div>
      </div>

      {/* Charges Breakdown */}
      <div className="border-t border-b border-app-card-border py-3 sm:py-4 mb-4 sm:mb-6 space-y-2.5 sm:space-y-3">
        <div className="text-[9px] font-bold uppercase tracking-wider text-app-text-muted">Breakdown of Charges</div>

        <div className="flex justify-between text-xs">
          <span className="text-app-text-secondary">Monthly Base Rent</span>
          <span className="font-semibold text-app-text-primary font-mono">
            ₹{Number(receipt?.base_rent || 0).toLocaleString('en-IN')}
          </span>
        </div>

        <div className="flex justify-between items-start text-xs">
          <div className="flex flex-col">
            <span className="text-app-text-secondary">Electricity Charges</span>
            <span className="text-[9px] text-app-text-muted">
              ({electricityUnits} units @ ₹{receipt?.electricity_rate || 0}/unit)
            </span>
          </div>
          <span className="font-semibold text-app-text-primary font-mono">
            ₹{Number(electricityTotal || 0).toLocaleString('en-IN')}
          </span>
        </div>

        {Number(receipt?.water_charges) > 0 && (
          <div className="flex justify-between text-xs">
            <span className="text-app-text-secondary">Water Charges</span>
            <span className="font-semibold text-app-text-primary font-mono">
              ₹{Number(receipt.water_charges).toLocaleString('en-IN')}
            </span>
          </div>
        )}

        {Number(receipt?.trash_charges) > 0 && (
          <div className="flex justify-between text-xs">
            <span className="text-app-text-secondary">Trash Charges</span>
            <span className="font-semibold text-app-text-primary font-mono">
              ₹{Number(receipt.trash_charges).toLocaleString('en-IN')}
            </span>
          </div>
        )}

        {Number(receipt?.previous_balance) > 0 && (
          <div className="flex justify-between text-xs">
            <span className="text-app-text-secondary">Previous Balance</span>
            <span className="font-semibold text-app-text-primary font-mono">
              ₹{Number(receipt.previous_balance).toLocaleString('en-IN')}
            </span>
          </div>
        )}
      </div>

      {/* Total Amount Due */}
      <div className="flex justify-between items-center mb-5 sm:mb-6">
        <div>
          <span className="text-[9px] font-bold uppercase tracking-wider text-app-text-muted">Total Outstanding</span>
          <div className="text-xl sm:text-2xl font-black text-app-tenant-accent font-mono mt-0.5">
            ₹{totalAmount.toLocaleString('en-IN')}
          </div>
        </div>
        <span
          className={`text-[10px] px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full font-bold border ${
            isPaid
              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
              : 'bg-amber-500/10 text-amber-500 border-amber-500/20'
          }`}
        >
          {isPaid ? 'Settled' : 'Pending Settle'}
        </span>
      </div>

      {/* Responsive Action Toolbar */}
      <div className="grid grid-cols-3 gap-2 pt-3 sm:pt-4 border-t border-app-card-border">
        <button
          type="button"
          onClick={() => onTriggerExport('share')}
          className="flex items-center justify-center gap-1.5 py-2.5 bg-app-card-to hover:bg-app-card-hover/20 border border-app-card-border rounded-xl transition text-xs font-semibold text-app-text-secondary hover:text-app-text-primary"
        >
          <Share2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          <span>Share</span>
        </button>

        <button
          type="button"
          onClick={() => onTriggerExport('download')}
          className="flex items-center justify-center gap-1.5 py-2.5 bg-app-card-to hover:bg-app-card-hover/20 border border-app-card-border rounded-xl transition text-xs font-semibold text-app-text-secondary hover:text-app-text-primary"
        >
          <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          <span>Download</span>
        </button>

        {!isPaid ? (
          <button
            type="button"
            onClick={onProceedToPay}
            className="flex items-center justify-center gap-1.5 py-2.5 bg-app-tenant-accent hover:bg-app-tenant-accent-hover text-white rounded-xl font-bold text-xs shadow-md shadow-emerald-500/10 transition"
          >
            <CreditCard className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span>Pay Rent</span>
          </button>
        ) : (
          <button
            disabled
            className="flex items-center justify-center gap-1.5 py-2.5 bg-emerald-950/30 border border-emerald-800 text-emerald-400 rounded-xl font-bold text-xs cursor-default"
          >
            <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span>Paid</span>
          </button>
        )}
      </div>
    </>
  );
}
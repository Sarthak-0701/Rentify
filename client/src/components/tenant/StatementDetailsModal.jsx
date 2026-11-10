import React, { useState } from 'react';
import { X, AlertCircle } from 'lucide-react';
import { createPaymentOrderApi, verifyPaymentApi } from '../../api/paymentApi.js';
import { rentalService } from '../../supabase/services/rentalServices.js';

import StatementDetailsView from './statementModal/StatementDetailsView';
import PaymentOptionsView from './statementModal/PaymentOptionsView';
import DirectUpiPaymentView from './statementModal/DirectUpiPaymentView';
import PaymentSuccessView from './statementModal/PaymentSuccessView';

export default function StatementDetailsModal({
  selectedReceipt,
  rooms = [],
  owners = {},
  profile = {},
  paymentLoading = false,
  paymentSuccess = false,
  closeDetailsModal,
  triggerExport,
  onPaymentSuccess = () => {},
}) {
  const [currentView, setCurrentView] = useState('view'); // 'view' | 'pay_options' | 'direct_upi' | 'success'
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  const [isPaidSuccess, setIsPaidSuccess] = useState(paymentSuccess);

  const room = rooms.find(
    (r) =>
      r.id === selectedReceipt?.room_id ||
      r.tenancy_id === selectedReceipt?.tenancy_id ||
      r.id === selectedReceipt?.tenancies?.room_id
  );

  // 1. Dynamic Owner Details Resolution
  const ownerId = room?.properties?.owner_id || selectedReceipt?.owner_id;
  const ownerObj = typeof owners[ownerId] === 'object' ? owners[ownerId] : null;
  const ownerName =
    ownerObj?.full_name ||
    room?.properties?.owner_name ||
    owners[ownerId] ||
    'Landlord';

  // 2. Dynamic Owner UPI Resolution: Prioritize live owner profile & active rental over stale receipt snapshot
  const resolvedUpi =
    ownerObj?.upi_id ||
    room?.properties?.owner_upi ||
    room?.properties?.owner?.upi_id ||
    selectedReceipt?.owner_upi ||
    selectedReceipt?.tenancies?.properties?.owner?.upi_id ||
    '';

  const ownerUpi = resolvedUpi ? String(resolvedUpi).trim() : '';

  const electricityUnits = Math.max(
    0,
    Number(selectedReceipt?.new_reading || 0) - Number(selectedReceipt?.old_reading || 0)
  );
  const electricityTotal = electricityUnits * Number(selectedReceipt?.electricity_rate || 0);
  const totalAmount = Number(selectedReceipt?.total_bill || 0);

  // 3. UPI deep link & QR Code URI (only generate valid URI if ownerUpi exists)
  const upiPaymentUri = ownerUpi
    ? `upi://pay?pa=${encodeURIComponent(ownerUpi)}&pn=${encodeURIComponent(ownerName)}&am=${totalAmount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(`Rent_Room_${room?.room_number || 'Unit'}`)}`
    : '';

  const qrCodeUrl = ownerUpi
    ? `https://api.qrserver.com/v1/create-qr-code/?size=200x200&margin=10&data=${encodeURIComponent(upiPaymentUri)}`
    : '';

  const isPaid = selectedReceipt?.status?.toLowerCase() === 'paid' || isPaidSuccess;

  // Confirm Direct UPI payment
  const handleConfirmDirectUpi = async (utr) => {
    if (!selectedReceipt?.id) return;
    try {
      setErrorMessage(null);
      const updated = await rentalService.settleReceiptPayment(selectedReceipt.id, {
        method: 'UPI_DIRECT',
        utr: utr?.trim(),
      });
      setIsPaidSuccess(true);
      setCurrentView('success');
      onPaymentSuccess(selectedReceipt.id, updated || { status: 'paid' });
    } catch (err) {
      console.error('Error confirming direct UPI payment:', err);
      setErrorMessage(err.message || 'Failed to update receipt status.');
    }
  };

  // Launch Razorpay standard checkout
  const handleRazorpayPayment = async () => {
    if (!selectedReceipt?.id) return;
    setErrorMessage(null);

    if (typeof window.Razorpay === 'undefined') {
      setErrorMessage('Razorpay SDK failed to load. Please check your internet connection.');
      return;
    }

    try {
      setIsProcessing(true);
      const orderData = await createPaymentOrderApi(selectedReceipt.id);

      if (!orderData?.success) {
        throw new Error(orderData?.error || orderData?.message || 'Failed to initialize payment order.');
      }

      const options = {
        key: orderData.keyId || orderData.order?.key,
        amount: orderData.amount || orderData.order?.amount,
        currency: orderData.currency || orderData.order?.currency || 'INR',
        name: 'Rentify',
        description: `Rent - ${room?.properties?.name || 'Room ' + room?.room_number}`,
        order_id: orderData.orderId || orderData.order?.id,
        prefill: {
          name: profile?.full_name || '',
          email: profile?.email || '',
        },
        theme: {
          color: '#10b981',
        },
        handler: async (response) => {
          try {
            const verifyPayload = {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              receiptId: selectedReceipt.id,
            };

            const verificationResult = await verifyPaymentApi(verifyPayload);

            if (verificationResult?.success) {
              setIsPaidSuccess(true);
              setCurrentView('success');
              onPaymentSuccess(selectedReceipt.id, verificationResult.receipt);
            } else {
              throw new Error(verificationResult?.message || 'Payment signature verification failed.');
            }
          } catch (err) {
            console.error('Signature verification error:', err);
            setErrorMessage(err.message || 'Payment verification failed on the server.');
          } finally {
            setIsProcessing(false);
          }
        },
        modal: {
          ondismiss: () => {
            setIsProcessing(false);
          },
        },
      };

      const rzpInstance = new window.Razorpay(options);
      rzpInstance.on('payment.failed', (resp) => {
        setIsProcessing(false);
        setErrorMessage(resp.error?.description || 'Payment failed or declined by bank.');
      });
      rzpInstance.open();
    } catch (err) {
      console.error('Payment initiation error:', err);
      setErrorMessage(err.response?.data?.message || err.message || 'Payment initiation failed.');
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
      <div className="relative w-full max-w-lg bg-linear-to-b from-app-card-from to-app-card-to border border-app-card-border p-4 sm:p-6 rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col my-auto transition-colors">
        
        {/* Modal Close Button */}
        <button
          id="btn-close-pay-modal"
          onClick={closeDetailsModal}
          disabled={isProcessing || paymentLoading}
          className="absolute top-3 right-3 sm:top-4 sm:right-4 p-1.5 hover:bg-app-card-hover/20 text-app-text-muted hover:text-app-text-primary rounded-lg transition"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Global Error Banner */}
        {errorMessage && (
          <div className="flex items-center gap-2 p-3 mb-3 text-xs text-rose-400 bg-rose-950/40 border border-rose-800/60 rounded-xl">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span className="flex-1">{errorMessage}</span>
          </div>
        )}

        {/* View Router */}
        {currentView === 'view' && !isPaidSuccess && (
          <StatementDetailsView
            receipt={selectedReceipt}
            room={room}
            ownerName={ownerName}
            tenantName={profile?.full_name || 'Tenant'}
            electricityUnits={electricityUnits}
            electricityTotal={electricityTotal}
            totalAmount={totalAmount}
            isPaid={isPaid}
            onProceedToPay={() => setCurrentView('pay_options')}
            onTriggerExport={(action) => triggerExport(selectedReceipt, action)}
          />
        )}

        {currentView === 'pay_options' && !isPaidSuccess && (
          <PaymentOptionsView
            totalAmount={totalAmount}
            ownerName={ownerName}
            isProcessingRazorpay={isProcessing}
            onBack={() => setCurrentView('view')}
            onSelectDirectUpi={() => setCurrentView('direct_upi')}
            onSelectRazorpay={handleRazorpayPayment}
          />
        )}

        {currentView === 'direct_upi' && !isPaidSuccess && (
          <DirectUpiPaymentView
            ownerName={ownerName}
            ownerUpi={ownerUpi}
            qrCodeUrl={qrCodeUrl}
            upiPaymentUri={upiPaymentUri}
            onBack={() => setCurrentView('pay_options')}
            onOpenRazorpay={handleRazorpayPayment}
            onConfirmPayment={handleConfirmDirectUpi}
          />
        )}

        {(currentView === 'success' || isPaidSuccess) && (
          <PaymentSuccessView
            totalAmount={totalAmount}
            onClose={closeDetailsModal}
          />
        )}
      </div>
    </div>
  );
}
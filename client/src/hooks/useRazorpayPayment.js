import { useState } from 'react';
import { createPaymentOrderApi, verifyPaymentApi } from '../api/paymentApi.js';
import useAuthStore from '../supabase/store/AuthStore.js';

export const useRazorpayPayment = ({ onPaymentSuccess, onPaymentError }) => {
  const [processingReceiptId, setProcessingReceiptId] = useState(null);
  const { user } = useAuthStore();

  const initiatePayment = async (receipt) => {
    if (!receipt || !receipt.id) return;

    if (typeof window.Razorpay === 'undefined') {
      const err = new Error('Razorpay SDK failed to load. Please check your internet connection.');
      if (onPaymentError) onPaymentError(err);
      return;
    }

    try {
      setProcessingReceiptId(receipt.id);

      // 1. Request backend to create an order
      const orderData = await createPaymentOrderApi(receipt.id);

      if (!orderData?.success) {
        throw new Error(orderData?.error || 'Failed to initialize payment.');
      }

      // 2. Configure Razorpay modal options
      const options = {
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency || 'INR',
        name: 'Rentify',
        description: `Rent & Utilities - ${receipt.billing_date ? new Date(receipt.billing_date).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) : 'Bill Settlement'}`,
        order_id: orderData.orderId,
        prefill: {
          name: user?.user_metadata?.full_name || '',
          email: user?.email || '',
        },
        theme: {
          color: '#2563eb', // Matches blue-600
        },
        modal: {
          ondismiss: () => {
            setProcessingReceiptId(null);
          },
        },
        handler: async (response) => {
          try {
            // 3. Post transaction details to server for HMAC SHA-256 verification
            const verifyPayload = {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              receiptId: receipt.id,
            };

            const verificationResult = await verifyPaymentApi(verifyPayload);

            if (verificationResult?.success) {
              if (onPaymentSuccess) {
                onPaymentSuccess(receipt.id, verificationResult.receipt);
              }
            } else {
              throw new Error(verificationResult?.error || 'Payment signature verification failed.');
            }
          } catch (verifyErr) {
            console.error('Verification error:', verifyErr);
            if (onPaymentError) onPaymentError(verifyErr);
          } finally {
            setProcessingReceiptId(null);
          }
        },
      };

      // 4. Open Razorpay modal
      const rzpInstance = new window.Razorpay(options);
      rzpInstance.on('payment.failed', (failedResponse) => {
        setProcessingReceiptId(null);
        if (onPaymentError) {
          onPaymentError(new Error(failedResponse.error.description || 'Payment failed'));
        }
      });
      rzpInstance.open();
    } catch (err) {
      setProcessingReceiptId(null);
      console.error('Payment initiation error:', err);
      if (onPaymentError) onPaymentError(err);
    }
  };

  return {
    initiatePayment,
    processingReceiptId,
    isProcessing: Boolean(processingReceiptId),
  };
};
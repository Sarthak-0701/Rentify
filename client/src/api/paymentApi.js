import { apiClient } from './client.js';

/**
 * Request server to initiate a Razorpay order for an unpaid receipt
 */
export const createPaymentOrderApi = async (receiptId) => {
  return await apiClient('/payments/create-order', {
    method: 'POST',
    body: { receiptId },
  });
};

/**
 * Send Razorpay transaction credentials for cryptographic signature verification
 */
export const verifyPaymentApi = async (verificationPayload) => {
  return await apiClient('/payments/verify', {
    method: 'POST',
    body: verificationPayload,
  });
};

/**
 * update owner upi id
 */
export const updateOwnerUpi = (upiId) =>
  apiClient('/payments/upi-settings', {
    method: 'PUT',
    body: { upi_id: upiId },
  });
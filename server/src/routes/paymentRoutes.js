import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {createOrder, verifyPayment, handleWebhook, getPaymentHistory, updateOwnerUpi} from '../controllers/paymentController.js';

const router = Router();

// Public route: Razorpay calls this webhook directly
// (Authentication is handled via cryptographic webhook signature verification)
router.post('/webhook', handleWebhook);

// Protected routes: Require user authentication
router.use(requireAuth);

router.put('/upi-settings', updateOwnerUpi);
router.post('/create-order', createOrder);
router.post('/verify', verifyPayment);
router.get('/history', getPaymentHistory);

export default router;
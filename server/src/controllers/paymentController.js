import crypto from "crypto";
import { razorpayInstance } from "../config/razorpay.js";
import { adminSupabase } from "../config/supabase.js";
import { invalidateCachePattern } from "../config/redis.js";

/**
 * 1. Create Razorpay Order
 * Only tenants can initiate payments for their own unpaid receipts.
 */
export const createOrder = async (req, res, next) => {
  try {
    const { receiptId } = req.body;
    const tenantId = req.user.id;

    if (!receiptId) {
      return res.status(400).json({ success: false, message: "receiptId is required" });
    }

    // Fetch receipt and tenancy details using user-scoped or admin supabase
    const client = req.supabase || adminSupabase;
    const { data: receipt, error: receiptError } = await client
      .from("receipts")
      .select("*, tenancies(*)")
      .eq("id", receiptId)
      .single();

    if (receiptError || !receipt) {
      return res.status(404).json({ success: false, message: "Receipt not found" });
    }

    // Security check: user must be the assigned tenant
    if (receipt.tenant_id !== tenantId) {
      return res.status(403).json({ success: false, message: "Unauthorized to pay for this receipt" });
    }

    // Status checks
    if (receipt.status === "paid") {
      return res.status(400).json({ success: false, message: "This receipt has already been paid" });
    }

    if (receipt.status === "cancelled") {
      return res.status(400).json({ success: false, message: "Cannot pay a cancelled receipt" });
    }

    // Convert INR to Paise
    const amountInPaise = Math.round(Number(receipt.total_bill) * 100);

    if (isNaN(amountInPaise) || amountInPaise <= 0) {
      return res.status(400).json({ success: false, message: "Invalid total bill amount" });
    }

    // Short receipt identifier (max 40 chars)
    const receiptIdentifier = `rcpt_${receipt.id.slice(0, 8)}_${Date.now().toString().slice(-6)}`;

    // Create Razorpay Order
    const razorpayOrder = await razorpayInstance.orders.create({
      amount: amountInPaise,
      currency: "INR",
      receipt: receiptIdentifier,
      notes: {
        receipt_id: receipt.id,
        tenancy_id: receipt.tenancy_id,
        tenant_id: tenantId,
        owner_id: receipt.owner_id,
      },
    });

    // Record order in payments table
    const { error: paymentInsertError } = await adminSupabase.from("payments").insert({
      receipt_id: receipt.id,
      tenancy_id: receipt.tenancy_id,
      tenant_id: tenantId,
      owner_id: receipt.owner_id,
      razorpay_order_id: razorpayOrder.id,
      amount: receipt.total_bill,
      currency: "INR",
      status: "created",
    });

    if (paymentInsertError) {
      console.error("Error logging payment record:", paymentInsertError);
      return res.status(500).json({ success: false, message: "Failed to initialize payment record" });
    }

    // Update receipt with the latest order ID
    await adminSupabase
      .from("receipts")
      .update({ razorpay_order_id: razorpayOrder.id })
      .eq("id", receipt.id);

    return res.status(200).json({
      success: true,
      orderId: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,
      keyId: process.env.RAZORPAY_KEY_ID,
      order: {
        id: razorpayOrder.id,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
        key: process.env.RAZORPAY_KEY_ID,
      },
      receipt: {
        id: receipt.id,
        total_bill: receipt.total_bill,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * 2. Verify Razorpay Payment Signature
 * Verifies HMAC SHA-256: generated_signature === razorpay_signature
 */
export const verifyPayment = async (req, res, next) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, receiptId } = req.body;
    const tenantId = req.user.id;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({
        success: false,
        message: "Missing payment verification parameters",
      });
    }

    // Generate expected signature
    const body = `${razorpay_order_id}|${razorpay_payment_id}`;
    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(body.toString())
      .digest("hex");

    const isSignatureValid = expectedSignature === razorpay_signature;

    if (!isSignatureValid) {
      // Record failure attempt
      await adminSupabase
        .from("payments")
        .update({
          status: "failed",
          razorpay_payment_id,
          error_code: "SIGNATURE_VERIFICATION_FAILED",
          error_description: "Calculated HMAC signature does not match received signature",
          updated_at: new Date().toISOString(),
        })
        .eq("razorpay_order_id", razorpay_order_id);

      return res.status(400).json({
        success: false,
        message: "Invalid payment signature. Transaction unverified.",
      });
    }

    // Fetch payment record
    const { data: paymentRecord, error: paymentFetchError } = await adminSupabase
      .from("payments")
      .select("*, receipts(*)")
      .eq("razorpay_order_id", razorpay_order_id)
      .single();

    if (paymentFetchError || !paymentRecord) {
      return res.status(404).json({ success: false, message: "Payment transaction record not found" });
    }

    // Verify requesting user is the tenant
    if (paymentRecord.tenant_id !== tenantId) {
      return res.status(403).json({ success: false, message: "Unauthorized payment verification" });
    }

    const now = new Date().toISOString();

    // Idempotent update: update payments table to captured
    const { error: paymentUpdateError } = await adminSupabase
      .from("payments")
      .update({
        razorpay_payment_id,
        razorpay_signature,
        status: "captured",
        updated_at: now,
      })
      .eq("razorpay_order_id", razorpay_order_id);

    if (paymentUpdateError) {
      console.error("Failed to update payment status:", paymentUpdateError);
    }

    // Update receipt status to paid
    const targetReceiptId = receiptId || paymentRecord.receipt_id;
    const { data: updatedReceipt, error: receiptUpdateError } = await adminSupabase
      .from("receipts")
      .update({
        status: "paid",
        paid_at: now,
      })
      .eq("id", targetReceiptId)
      .select()
      .single();

    if (receiptUpdateError) {
      console.error("Failed to update receipt status to paid:", receiptUpdateError);
      return res.status(500).json({
        success: false,
        message: "Payment captured but failed to update receipt status.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Payment verified successfully",
      paymentId: razorpay_payment_id,
      receipt: updatedReceipt,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * 3. Webhook Handler
 * Verifies Razorpay Webhook Signatures using raw request body
 */
export const handleWebhook = async (req, res) => {
  try {
    const webhookSignature = req.headers["x-razorpay-signature"];
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

    if (!webhookSecret || !webhookSignature) {
      return res.status(400).send("Webhook configuration error");
    }

    // Verify HMAC using rawBody
    const expectedSignature = crypto
      .createHmac("sha256", webhookSecret)
      .update(req.rawBody)
      .digest("hex");

    if (expectedSignature !== webhookSignature) {
      console.warn("Invalid webhook signature received");
      return res.status(400).send("Invalid webhook signature");
    }

    const event = req.body;
    const now = new Date().toISOString();

    if (event.event === "payment.captured") {
      const paymentEntity = event.payload.payment.entity;
      const orderId = paymentEntity.order_id;
      const paymentId = paymentEntity.id;
      const method = paymentEntity.method;

      // Update payment record
      const { data: updatedPayment } = await adminSupabase
        .from("payments")
        .update({
          razorpay_payment_id: paymentId,
          status: "captured",
          payment_method: method,
          updated_at: now,
        })
        .eq("razorpay_order_id", orderId)
        .select()
        .single();

      if (updatedPayment?.receipt_id) {
        // Mark receipt as paid
        await adminSupabase
          .from("receipts")
          .update({
            status: "paid",
            paid_at: now,
          })
          .eq("id", updatedPayment.receipt_id);
      }
    } else if (event.event === "payment.failed") {
      const paymentEntity = event.payload.payment.entity;
      const orderId = paymentEntity.order_id;

      await adminSupabase
        .from("payments")
        .update({
          status: "failed",
          error_code: paymentEntity.error_code || "PAYMENT_FAILED",
          error_description: paymentEntity.error_description || "Payment failed at gateway",
          updated_at: now,
        })
        .eq("razorpay_order_id", orderId);
    }

    return res.status(200).json({ status: "ok" });
  } catch (error) {
    console.error("Webhook processing error:", error);
    return res.status(500).send("Internal server error");
  }
};

/**
 * 4. Fetch Payment History
 */
export const getPaymentHistory = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const userRole = req.user.role;

    let query = adminSupabase
      .from("payments")
      .select("*, receipts(*)")
      .order("created_at", { ascending: false });

    if (userRole === "tenant") {
      query = query.eq("tenant_id", userId);
    } else if (userRole === "owner") {
      query = query.eq("owner_id", userId);
    }

    const { data: payments, error } = await query;

    if (error) {
      return res.status(500).json({ success: false, message: error.message });
    }

    return res.status(200).json({ success: true, payments });
  } catch (error) {
    next(error);
  }
};

/**
 * 5. Set UPI id
 */
export const updateOwnerUpi = async (req, res, next) => {
  try {
    const ownerId = req.user.id;
    const { upi_id } = req.body;

    const cleanUpi = upi_id ? String(upi_id).trim() : null;

    // 1. Update owner's profile
    const { data, error } = await adminSupabase
      .from('profiles')
      .update({ upi_id: cleanUpi, updated_at: new Date().toISOString() })
      .eq('id', ownerId)
      .select('id, full_name, upi_id')
      .single();

    if (error) throw error;

    // 2. Invalidate owner properties and all tenant caches so updates reflect instantly
    try {
      await Promise.all([
        invalidateCachePattern(`owner:properties:${ownerId}*`),
        invalidateCachePattern('tenant:rentals:*'),
        invalidateCachePattern('receipts:user:*'),
      ]);
    } catch (cacheErr) {
      console.warn('Redis cache invalidation warning:', cacheErr.message);
    }

    return res.status(200).json({
      success: true,
      message: 'UPI ID updated successfully.',
      data,
    });
  } catch (err) {
    next(err);
  }
};
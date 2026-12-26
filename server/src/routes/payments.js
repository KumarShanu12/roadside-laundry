import express from 'express';
import crypto from 'node:crypto';
import { db } from '../config/db.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

const hasRazorpay = () =>
  Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);

const getUpiConfig = () => ({
  vpa: process.env.UPI_VPA || '7541874701@ybl',
  merchantName: process.env.UPI_MERCHANT_NAME || 'Roadside Laundry',
  currency: process.env.UPI_CURRENCY || 'INR',
  // Optional conversion rate when catalog prices are shown in USD (set to 1 if pricing in INR)
  usdToInrRate: Number(process.env.USD_TO_INR_RATE) || 85,
});

const buildUpiUri = ({ vpa, merchantName, amount, currency, note, tr }) => {
  const params = new URLSearchParams({
    pa: vpa,
    pn: merchantName,
    am: Number(amount).toFixed(2),
    cu: currency,
    tn: note,
    tr,
  });
  return `upi://pay?${params.toString()}`;
};

// GET /api/payments/config — active payment gateway & UPI info
router.get('/config', (req, res) => {
  const upi = getUpiConfig();
  res.json({
    mode: hasRazorpay() ? 'razorpay' : 'upi-direct',
    razorpayKeyId: hasRazorpay() ? process.env.RAZORPAY_KEY_ID : null,
    upi,
  });
});

// POST /api/payments/create-intent — create Razorpay order OR direct UPI intent for an Order
router.post('/create-intent', protect, async (req, res) => {
  try {
    const { orderId } = req.body;
    const order = await db.findOrderById(orderId);
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    if (String(order.user) !== String(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized for this order.' });
    }

    const upi = getUpiConfig();
    const amountInr = Math.max(1, Math.round(Number(order.total) * upi.usdToInrRate * 100) / 100);
    const txnRef = `RL${Date.now().toString().slice(-8)}`;

    // 1. Real Razorpay Order API if configured
    if (hasRazorpay()) {
      const auth = Buffer.from(
        `${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`
      ).toString('base64');

      const resp = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Basic ${auth}`,
        },
        body: JSON.stringify({
          amount: Math.round(amountInr * 100), // paise
          currency: 'INR',
          receipt: order.orderNumber,
          notes: { orderId: String(order._id), userEmail: order.userEmail },
        }),
      });
      const rzpOrder = await resp.json();
      if (!resp.ok || !rzpOrder.id) {
        console.error('Razorpay create order failed:', rzpOrder);
        return res.status(502).json({ message: 'Could not initialize Razorpay checkout.' });
      }

      return res.json({
        mode: 'razorpay',
        razorpayKeyId: process.env.RAZORPAY_KEY_ID,
        razorpayOrderId: rzpOrder.id,
        amountPaise: rzpOrder.amount,
        amountInr,
        currency: 'INR',
        orderNumber: order.orderNumber,
        prefill: { name: req.user.name, email: req.user.email, contact: req.user.phone || '' },
      });
    }

    // 2. Direct UPI deep-link + QR payload (works immediately with zero API keys)
    const upiUri = buildUpiUri({
      vpa: upi.vpa,
      merchantName: upi.merchantName,
      amount: amountInr,
      currency: upi.currency,
      note: `Roadside Laundry ${order.orderNumber}`,
      tr: txnRef,
    });

    return res.json({
      mode: 'upi-direct',
      upiVpa: upi.vpa,
      merchantName: upi.merchantName,
      amountUsd: Number(order.total),
      amountInr,
      txnRef,
      upiUri,
      orderNumber: order.orderNumber,
    });
  } catch (err) {
    console.error('Payment create-intent error:', err);
    res.status(500).json({ message: 'Failed to prepare payment.' });
  }
});

// GET /api/payments/status/:orderId — polled by frontend every 2.5s for automatic detection
router.get('/status/:orderId', protect, async (req, res) => {
  try {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.set('Pragma', 'no-cache');
    res.set('Expires', '0');
    const order = await db.findOrderById(req.params.orderId);
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    if (String(order.user) !== String(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized.' });
    }
    res.json({
      orderId: order._id,
      orderNumber: order.orderNumber,
      paymentStatus: order.paymentStatus,
      paymentRef: order.paymentRef || '',
      paymentProvider: order.paymentProvider || '',
      total: order.total,
    });
  } catch (err) {
    console.error('Payment status check error:', err);
    res.status(500).json({ message: 'Could not check payment status.' });
  }
});

// POST /api/payments/webhook — Razorpay automatic server-to-server payment capture webhook
router.post('/webhook', async (req, res) => {
  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    const signature = req.headers['x-razorpay-signature'];

    if (!webhookSecret) {
      return res.status(501).json({ message: 'RAZORPAY_WEBHOOK_SECRET not configured.' });
    }
    if (!signature) {
      return res.status(400).json({ message: 'Missing webhook signature.' });
    }

    const rawBody = req.rawBody ? req.rawBody : JSON.stringify(req.body || {});
    const expected = crypto
      .createHmac('sha256', webhookSecret)
      .update(rawBody)
      .digest('hex');

    const sigBuf = Buffer.from(String(signature));
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return res.status(400).json({ message: 'Invalid webhook signature.' });
    }

    const event = req.body?.event;
    if (event === 'payment.captured' || event === 'order.paid') {
      const entity = req.body?.payload?.payment?.entity || {};
      const orderId = entity.notes?.orderId;
      const paymentId = entity.id || '';

      if (orderId) {
        const order = await db.findOrderById(orderId);
        if (order && order.paymentStatus !== 'paid') {
          const history = Array.isArray(order.statusHistory) ? [...order.statusHistory] : [];
          history.push({
            status: order.status,
            timestamp: new Date().toISOString(),
            note: `Payment auto-detected via Razorpay webhook (${paymentId})`,
          });
          await db.updateOrder(order._id, {
            paymentStatus: 'paid',
            paymentProvider: 'razorpay',
            paymentRef: paymentId,
            statusHistory: history,
          });
        }
      }
    }

    return res.json({ received: true });
  } catch (err) {
    console.error('Webhook error:', err);
    return res.status(500).json({ message: 'Webhook processing failed.' });
  }
});

// POST /api/payments/verify — verify Razorpay HMAC signature OR record UPI UTR ref
router.post('/verify', protect, async (req, res) => {
  try {
    const {
      orderId,
      mode,
      utr,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = req.body;

    const order = await db.findOrderById(orderId);
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    if (String(order.user) !== String(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to verify this payment.' });
    }

    if (mode === 'razorpay') {
      if (!hasRazorpay() || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
        return res.status(400).json({ message: 'Incomplete Razorpay payment verification payload.' });
      }
      const expected = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest('hex');

      if (expected !== razorpay_signature) {
        return res.status(400).json({ message: 'Invalid payment signature. Verification failed.' });
      }

      const history = Array.isArray(order.statusHistory) ? [...order.statusHistory] : [];
      history.push({
        status: order.status,
        timestamp: new Date().toISOString(),
        note: `Payment verified via Razorpay (${razorpay_payment_id})`,
      });

      const updated = await db.updateOrder(order._id, {
        paymentStatus: 'paid',
        paymentProvider: 'razorpay',
        paymentRef: razorpay_payment_id,
        statusHistory: history,
      });
      return res.json({ verified: true, order: updated });
    }

    // Direct UPI UTR confirmation
    const cleanRef = String(utr || '').trim();
    if (cleanRef.length < 6) {
      return res.status(400).json({
        message: 'Please enter a valid UPI Transaction ID / UTR (at least 6 characters).',
      });
    }

    const history = Array.isArray(order.statusHistory) ? [...order.statusHistory] : [];
    history.push({
      status: order.status,
      timestamp: new Date().toISOString(),
      note: `UPI payment submitted — UTR/Ref: ${cleanRef}`,
    });

    const updated = await db.updateOrder(order._id, {
      paymentStatus: 'paid',
      paymentProvider: 'upi',
      paymentRef: cleanRef,
      statusHistory: history,
    });
    return res.json({ verified: true, order: updated });
  } catch (err) {
    console.error('Payment verify error:', err);
    res.status(500).json({ message: 'Payment verification failed.' });
  }
});

export default router;

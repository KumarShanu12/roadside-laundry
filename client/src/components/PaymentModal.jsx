import { useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import toast from 'react-hot-toast';
import {
  Copy,
  CheckCircle2,
  Smartphone,
  ShieldCheck,
  ExternalLink,
  CreditCard,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { api } from '../api';
import Modal from './Modal';
import InteractiveButton from './InteractiveButton';

const loadRazorpayScript = () =>
  new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });

export default function PaymentModal({ open, onClose, order, intent, onVerified }) {
  const [utr, setUtr] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [paidDone, setPaidDone] = useState(false);
  const [paidRef, setPaidRef] = useState('');

  // Reset modal state whenever a different order opens
  useEffect(() => {
    if (open) {
      setUtr('');
      setVerifying(false);
      setPaidDone(order?.paymentStatus === 'paid');
      setPaidRef(order?.paymentRef || '');
    }
  }, [open, order?._id, order?.paymentStatus, order?.paymentRef]);

  // Automatically poll backend every 2.5s to detect payment captured by
  // Razorpay webhook, checkout handler, OR Admin confirmation!
  useEffect(() => {
    if (!open || !order?._id || paidDone) return undefined;

    const timer = setInterval(async () => {
      try {
        const { data } = await api.get(`/payments/status/${order._id}`);
        if (data.paymentStatus === 'paid') {
          setPaidDone(true);
          setPaidRef(data.paymentRef || 'Verified');
          confetti({
            particleCount: 90,
            spread: 72,
            origin: { y: 0.6 },
            colors: ['#10b981', '#06b6d4', '#f59e0b'],
          });
          toast.success(`Payment received for ${order.orderNumber}! ✅`);
          setTimeout(() => {
            onVerified?.(data);
          }, 1600);
        }
      } catch {
        // Ignore transient poll glitches silently
      }
    }, 2500);

    return () => clearInterval(timer);
  }, [open, order?._id, order?.orderNumber, paidDone, onVerified]);

  if (!order || !intent) return null;

  const isRazorpay = intent.mode === 'razorpay';
  const qrUrl = intent.upiUri
    ? `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=10&data=${encodeURIComponent(
        intent.upiUri
      )}`
    : '';

  const copyVpa = () => {
    navigator.clipboard?.writeText(intent.upiVpa);
    toast.success(`Copied UPI ID: ${intent.upiVpa}`);
  };

  const celebrateAndFinish = (updatedOrder, ref = '') => {
    setPaidDone(true);
    setPaidRef(ref || updatedOrder?.paymentRef || 'Verified');
    confetti({
      particleCount: 90,
      spread: 72,
      origin: { y: 0.6 },
      colors: ['#10b981', '#06b6d4', '#f59e0b'],
    });
    setTimeout(() => onVerified?.(updatedOrder), 1400);
  };

  const handleRazorpayCheckout = async () => {
    setVerifying(true);
    const ok = await loadRazorpayScript();
    if (!ok) {
      setVerifying(false);
      return toast.error('Could not load Razorpay checkout script.');
    }

    const rzp = new window.Razorpay({
      key: intent.razorpayKeyId,
      amount: intent.amountPaise,
      currency: intent.currency || 'INR',
      name: 'Roadside Laundry',
      description: `Order ${intent.orderNumber}`,
      order_id: intent.razorpayOrderId,
      prefill: intent.prefill || {},
      theme: { color: '#0e7490' },
      handler: async (response) => {
        try {
          const { data } = await api.post('/payments/verify', {
            orderId: order._id,
            mode: 'razorpay',
            ...response,
          });
          toast.success('Payment verified automatically via Razorpay!');
          celebrateAndFinish(data.order, response.razorpay_payment_id);
        } catch (err) {
          toast.error(err.message);
        } finally {
          setVerifying(false);
        }
      },
      modal: {
        ondismiss: () => setVerifying(false),
      },
    });
    rzp.open();
  };

  const handleUtrConfirm = async (e) => {
    e.preventDefault();
    if (utr.trim().length < 6) {
      return toast.error('Enter your 12-digit UPI UTR / Transaction Reference ID.');
    }
    setVerifying(true);
    try {
      const { data } = await api.post('/payments/verify', {
        orderId: order._id,
        mode: 'upi-direct',
        utr: utr.trim(),
      });
      toast.success(`UPI payment confirmed for ${order.orderNumber}!`);
      setUtr('');
      celebrateAndFinish(data.order, data.order.paymentRef);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setVerifying(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        paidDone
          ? 'Payment Done!'
          : isRazorpay
          ? 'Complete Secure Payment'
          : 'Pay with UPI (GPay / PhonePe / Paytm)'
      }
      subtitle={`Order ${order.orderNumber} • ₹${Number(intent.amountInr || 0).toLocaleString('en-IN')}`}
      maxWidth="max-w-md"
    >
      {paidDone ? (
        <div className="py-6 text-center space-y-4">
          <div className="w-20 h-20 rounded-full bg-emerald-500/15 text-emerald-500 mx-auto flex items-center justify-center">
            <CheckCircle2 className="w-12 h-12" />
          </div>
          <div>
            <h4 className="font-display font-extrabold text-2xl text-emerald-600 dark:text-emerald-400">
              Payment Confirmed!
            </h4>
            <p className="text-sm text-slate-500 mt-1">
              ₹{Number(intent.amountInr || 0).toLocaleString('en-IN')} received for{' '}
              <strong>{order.orderNumber}</strong>
            </p>
            {paidRef && (
              <p className="text-xs font-mono text-slate-400 mt-1">Ref: {paidRef}</p>
            )}
          </div>
          <InteractiveButton variant="emerald" size="md" onClick={() => onVerified?.(order)}>
            View My Orders
          </InteractiveButton>
        </div>
      ) : isRazorpay ? (
        <div className="space-y-5 text-center">
          <div className="w-16 h-16 rounded-2xl bg-cyan-500/12 text-cyan-600 mx-auto flex items-center justify-center">
            <CreditCard className="w-8 h-8" />
          </div>
          <div>
            <div className="text-sm text-slate-500">Total Payable</div>
            <div className="font-display font-extrabold text-3xl tabular-nums mt-0.5">
              ₹{Number(intent.amountInr).toLocaleString('en-IN')}
            </div>
            <div className="text-xs text-slate-400 mt-1">
              Auto-detects UPI, GPay, PhonePe, Paytm, Cards &amp; Netbanking instantly
            </div>
          </div>
          <InteractiveButton
            variant="primary"
            size="lg"
            className="w-full"
            loading={verifying}
            icon={ShieldCheck}
            onClick={handleRazorpayCheckout}
          >
            Pay Securely with Razorpay
          </InteractiveButton>
          <div className="inline-flex items-center gap-2 text-xs text-cyan-600 dark:text-cyan-400 font-medium">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            Listening for automatic payment confirmation…
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Amount banner */}
          <div className="rounded-2xl bg-gradient-to-r from-cyan-700 to-emerald-600 text-white px-4 py-3.5 flex items-center justify-between">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-cyan-100 font-semibold">
                Payable Amount
              </div>
              <div className="font-display font-extrabold text-2xl tabular-nums">
                ₹{Number(intent.amountInr).toLocaleString('en-IN')}
              </div>
            </div>
            <div className="text-right text-[11px] text-cyan-100 font-semibold">
              Order {order.orderNumber}
              <div className="flex items-center justify-end gap-1 mt-0.5 text-emerald-200">
                <Loader2 className="w-3 h-3 animate-spin" /> Live auto-check
              </div>
            </div>
          </div>

          {/* Honest notice on direct UPI vs Razorpay webhook */}
          <div className="flex items-start gap-2 p-3 rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-[11px] text-amber-800 dark:text-amber-200 leading-relaxed">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              <strong>Why confirm UTR?</strong> Personal UPI IDs don&apos;t send bank webhooks to websites.
              Enter your UTR below (or wait for Admin confirmation — this screen auto-updates!). Add{' '}
              <code className="font-mono">RAZORPAY_KEY_ID</code> for 100% instant bank auto-detection.
            </span>
          </div>

          {/* QR Code */}
          <div className="flex flex-col items-center p-4 rounded-2xl bg-white border border-slate-200 dark:border-slate-700">
            <img
              src={qrUrl}
              alt="Roadside Laundry UPI QR Code"
              className="w-44 h-44 rounded-xl border border-slate-100"
            />
            <div className="text-xs text-slate-500 mt-2 text-center">
              Scan with <strong>GPay</strong>, <strong>PhonePe</strong>, <strong>Paytm</strong>, or <strong>BHIM</strong>
            </div>

            <button
              type="button"
              onClick={copyVpa}
              className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-mono font-bold hover:bg-cyan-50 hover:text-cyan-700 transition cursor-pointer"
            >
              {intent.upiVpa} <Copy className="w-3 h-3" />
            </button>
          </div>

          {/* Mobile UPI App Deep Link */}
          <a
            href={intent.upiUri}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-md active:scale-[0.98] transition"
          >
            <Smartphone className="w-4 h-4" />
            Open UPI App (GPay / PhonePe / Paytm)
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          {/* UTR Confirmation Form */}
          <form onSubmit={handleUtrConfirm} className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              After paying, enter your UPI Transaction ID / UTR:
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                required
                minLength={6}
                placeholder="e.g. 436128945123"
                value={utr}
                onChange={(e) => setUtr(e.target.value)}
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
              />
              <InteractiveButton
                type="submit"
                variant="emerald"
                size="sm"
                loading={verifying}
                icon={CheckCircle2}
              >
                Confirm
              </InteractiveButton>
            </div>
          </form>
        </div>
      )}
    </Modal>
  );
}

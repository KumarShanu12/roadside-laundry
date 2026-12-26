import express from 'express';
import { db } from '../config/db.js';
import { protect, adminOnly } from '../middleware/auth.js';
import { STATUS_PIPELINE } from '../seedData.js';
import { sendOrderCompletedEmail } from '../services/mailer.js';

const router = express.Router();

const ADDON_PRICES = {
  ecoDetergent: 2.5,
  stainTreatment: 4.0,
  hangerDelivery: 2.5,
};

const TAX_RATE = 0.08;

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

const generateOrderNumber = () => {
  const yr = new Date().getFullYear();
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `FF-${yr}-${rand}`;
};

const computeDeliveryDate = (pickupDateStr, express) => {
  const base = pickupDateStr ? new Date(pickupDateStr) : new Date();
  if (Number.isNaN(base.getTime())) return new Date(Date.now() + 86400000).toISOString().split('T')[0];
  base.setDate(base.getDate() + (express ? 1 : 2));
  return base.toISOString().split('T')[0];
};

// GET /api/orders (user sees own, admin sees all)
router.get('/', protect, async (req, res) => {
  try {
    const isAdmin = req.user.role === 'admin';
    const scope = isAdmin && req.query.mine !== 'true' ? null : req.user._id;
    let orders = await db.listOrders({ userId: scope });

    if (req.query.status && req.query.status !== 'all') {
      orders = orders.filter((o) => o.status === req.query.status);
    }
    if (req.query.search?.trim()) {
      const q = req.query.search.trim().toLowerCase();
      orders = orders.filter(
        (o) =>
          o.orderNumber.toLowerCase().includes(q) ||
          (o.userName || '').toLowerCase().includes(q) ||
          (o.userEmail || '').toLowerCase().includes(q) ||
          (o.pickupAddress?.street || '').toLowerCase().includes(q)
      );
    }

    res.json({ orders });
  } catch (err) {
    console.error('List orders error:', err);
    res.status(500).json({ message: 'Failed to load orders.' });
  }
});

// GET /api/orders/:id
router.get('/:id', protect, async (req, res) => {
  const order = await db.findOrderById(req.params.id);
  if (!order) return res.status(404).json({ message: 'Order not found.' });
  if (req.user.role !== 'admin' && String(order.user) !== String(req.user._id)) {
    return res.status(403).json({ message: 'Not authorized to view this order.' });
  }
  res.json({ order });
});

// POST /api/orders (create new laundry order)
router.post('/', protect, async (req, res) => {
  try {
    const {
      items,
      pickupAddress,
      pickupDate,
      pickupSlot,
      deliverySlot,
      express,
      addons,
      notes,
      promoCode,
      paymentMethod,
    } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Please add at least one garment or service.' });
    }
    if (!pickupAddress?.street?.trim() || !pickupAddress?.city?.trim() || !pickupAddress?.zip?.trim()) {
      return res.status(400).json({ message: 'Please provide a complete pickup address.' });
    }

    // Recompute prices server-side from catalog
    const normalizedItems = [];
    let subtotal = 0;

    for (const item of items) {
      const qty = Math.max(1, Math.min(200, Number(item.quantity) || 1));
      const service = await db.findServiceById(item.serviceId);
      if (!service) {
        return res.status(400).json({ message: `Service not found for item: ${item.name || item.serviceId}` });
      }
      const lineTotal = round2(service.price * qty);
      subtotal += lineTotal;
      normalizedItems.push({
        serviceId: String(service._id),
        name: service.name,
        category: service.category,
        price: service.price,
        unit: service.unit,
        quantity: qty,
        subtotal: lineTotal,
      });
    }

    subtotal = round2(subtotal);
    const isExpress = Boolean(express);
    const expressFee = isExpress ? round2(subtotal * 0.4) : 0;

    const cleanAddons = {
      ecoDetergent: Boolean(addons?.ecoDetergent),
      stainTreatment: Boolean(addons?.stainTreatment),
      hangerDelivery: Boolean(addons?.hangerDelivery),
    };
    const addonFee = round2(
      (cleanAddons.ecoDetergent ? ADDON_PRICES.ecoDetergent : 0) +
        (cleanAddons.stainTreatment ? ADDON_PRICES.stainTreatment : 0) +
        (cleanAddons.hangerDelivery ? ADDON_PRICES.hangerDelivery : 0)
    );

    let discount = 0;
    let appliedCode = '';
    if (promoCode?.trim()) {
      const promo = await db.findPromoByCode(promoCode);
      if (promo && promo.isActive && subtotal >= (promo.minOrder || 0)) {
        if (promo.discountType === 'percent') {
          discount = Math.min(promo.maxDiscount || 999, round2((subtotal * promo.value) / 100));
        } else {
          discount = Math.min(subtotal, round2(promo.value));
        }
        appliedCode = promo.code;
        await db.updatePromo(promo._id, { usageCount: (promo.usageCount || 0) + 1 });
      }
    }

    const taxable = Math.max(0, subtotal + expressFee + addonFee - discount);
    const tax = round2(taxable * TAX_RATE);
    const total = round2(taxable + tax);
    const rewardPointsEarned = Math.round(total);

    const safePickupDate = pickupDate || new Date().toISOString().split('T')[0];
    const deliveryDate = computeDeliveryDate(safePickupDate, isExpress);

    const order = await db.createOrder({
      orderNumber: generateOrderNumber(),
      user: req.user._id,
      userName: req.user.name,
      userEmail: req.user.email,
      items: normalizedItems,
      pickupAddress: {
        label: pickupAddress.label || 'Pickup Address',
        street: pickupAddress.street.trim(),
        city: pickupAddress.city.trim(),
        zip: pickupAddress.zip.trim(),
        instructions: pickupAddress.instructions?.trim() || '',
      },
      pickupDate: safePickupDate,
      pickupSlot: pickupSlot || '9:00 AM - 12:00 PM',
      deliveryDate,
      deliverySlot: deliverySlot || '5:00 PM - 8:00 PM',
      express: isExpress,
      addons: cleanAddons,
      notes: notes?.trim() || '',
      promoCode: appliedCode,
      subtotal,
      expressFee,
      addonFee,
      discount,
      tax,
      total,
      status: 'placed',
      statusHistory: [
        {
          status: 'placed',
          timestamp: new Date().toISOString(),
          note: isExpress ? 'Express 24h order placed & queued for priority pickup' : 'Order confirmed & pickup scheduled',
        },
      ],
      paymentMethod: ['Card', 'UPI', 'Cash on Delivery'].includes(paymentMethod) ? paymentMethod : 'Card',
      paymentStatus: 'pending',
      paymentProvider: paymentMethod === 'Cash on Delivery' ? 'cod' : paymentMethod === 'UPI' ? 'upi' : 'card',
      paymentRef: '',
      assignedDriver: 'Unassigned',
      rewardPointsEarned,
    });

    // Credit reward points
    await db.updateUser(req.user._id, {
      rewardPoints: (req.user.rewardPoints || 0) + rewardPointsEarned,
    });

    res.status(201).json({ order });
  } catch (err) {
    console.error('Create order error:', err);
    res.status(500).json({ message: 'Failed to place order.' });
  }
});

// PATCH /api/orders/:id/status (admin)
router.patch('/:id/status', protect, adminOnly, async (req, res) => {
  try {
    const { status, note, assignedDriver, paymentStatus } = req.body;
    const order = await db.findOrderById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found.' });

    const validStatuses = [...STATUS_PIPELINE, 'cancelled'];
    const updates = {};

    if (status) {
      if (!validStatuses.includes(status)) {
        return res.status(400).json({ message: 'Invalid status value.' });
      }
      updates.status = status;
      const history = Array.isArray(order.statusHistory) ? [...order.statusHistory] : [];
      history.push({
        status,
        timestamp: new Date().toISOString(),
        note: note?.trim() || `Updated to ${status.replace(/_/g, ' ')} by ${req.user.name}`,
      });
      updates.statusHistory = history;
      if (status === 'delivered' && order.paymentStatus === 'pending') {
        updates.paymentStatus = 'paid';
      }
    }

    if (typeof assignedDriver === 'string') {
      updates.assignedDriver = assignedDriver.trim() || 'Unassigned';
    }

    if (paymentStatus && ['pending', 'paid', 'refunded'].includes(paymentStatus)) {
      updates.paymentStatus = paymentStatus;
    }

    const updated = await db.updateOrder(req.params.id, updates);

    // Send Thank You email when order newly transitions to delivered (completed)
    if (status === 'delivered' && order.status !== 'delivered' && updated) {
      sendOrderCompletedEmail(updated).catch(() => {});
    }

    res.json({ order: updated });
  } catch (err) {
    console.error('Status update error:', err);
    res.status(500).json({ message: 'Failed to update order status.' });
  }
});

// PATCH /api/orders/:id/cancel (user can cancel placed orders; admin can cancel any)
router.patch('/:id/cancel', protect, async (req, res) => {
  const order = await db.findOrderById(req.params.id);
  if (!order) return res.status(404).json({ message: 'Order not found.' });

  const isAdmin = req.user.role === 'admin';
  if (!isAdmin && String(order.user) !== String(req.user._id)) {
    return res.status(403).json({ message: 'Not authorized to cancel this order.' });
  }
  if (!isAdmin && !['placed', 'picked_up'].includes(order.status)) {
    return res.status(400).json({ message: 'Order is already being cleaned and cannot be cancelled.' });
  }

  const history = Array.isArray(order.statusHistory) ? [...order.statusHistory] : [];
  history.push({
    status: 'cancelled',
    timestamp: new Date().toISOString(),
    note: req.body?.reason?.trim() || `Cancelled by ${isAdmin ? 'admin' : 'customer'}`,
  });

  const updated = await db.updateOrder(req.params.id, {
    status: 'cancelled',
    paymentStatus: order.paymentStatus === 'paid' ? 'refunded' : order.paymentStatus,
    statusHistory: history,
  });

  res.json({ order: updated });
});

// DELETE /api/orders/:id (admin)
router.delete('/:id', protect, adminOnly, async (req, res) => {
  const ok = await db.deleteOrder(req.params.id);
  if (!ok) return res.status(404).json({ message: 'Order not found.' });
  res.json({ success: true });
});

export default router;

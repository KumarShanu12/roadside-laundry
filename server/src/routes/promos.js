import express from 'express';
import { db } from '../config/db.js';
import { protect, adminOnly } from '../middleware/auth.js';

const router = express.Router();

// POST /api/promos/validate (authenticated or public preview)
router.post('/validate', async (req, res) => {
  const { code, subtotal } = req.body;
  if (!code?.trim()) return res.status(400).json({ message: 'Enter a promo code.' });
  const promo = await db.findPromoByCode(code);
  if (!promo || !promo.isActive) {
    return res.status(404).json({ message: 'Invalid or expired promo code.' });
  }
  const sub = Number(subtotal) || 0;
  if (sub < (promo.minOrder || 0)) {
    return res.status(400).json({
      message: `Minimum order of $${promo.minOrder.toFixed(2)} required for ${promo.code}.`,
    });
  }
  const discount =
    promo.discountType === 'percent'
      ? Math.min(promo.maxDiscount || 999, Math.round((sub * promo.value) / 100 * 100) / 100)
      : Math.min(sub, promo.value);

  res.json({ promo, discount });
});

// GET /api/promos (public active promos for banner, or all for admin)
router.get('/', async (req, res) => {
  const all = await db.listPromoCodes();
  res.json({ promos: req.query.all === 'true' ? all : all.filter((p) => p.isActive) });
});

// POST /api/promos (admin)
router.post('/', protect, adminOnly, async (req, res) => {
  const { code, description, discountType, value, minOrder, maxDiscount } = req.body;
  if (!code?.trim() || !description?.trim() || value == null) {
    return res.status(400).json({ message: 'Code, description, and value are required.' });
  }
  const exists = await db.findPromoByCode(code);
  if (exists) return res.status(409).json({ message: 'Promo code already exists.' });
  const promo = await db.createPromo({
    code: code.trim().toUpperCase(),
    description: description.trim(),
    discountType: discountType === 'fixed' ? 'fixed' : 'percent',
    value: Number(value),
    minOrder: Number(minOrder) || 0,
    maxDiscount: Number(maxDiscount) || 50,
    isActive: true,
  });
  res.status(201).json({ promo });
});

// PATCH /api/promos/:id (admin)
router.patch('/:id', protect, adminOnly, async (req, res) => {
  const updated = await db.updatePromo(req.params.id, req.body);
  if (!updated) return res.status(404).json({ message: 'Promo code not found.' });
  res.json({ promo: updated });
});

// DELETE /api/promos/:id (admin)
router.delete('/:id', protect, adminOnly, async (req, res) => {
  const ok = await db.deletePromo(req.params.id);
  if (!ok) return res.status(404).json({ message: 'Promo code not found.' });
  res.json({ success: true });
});

export default router;

import express from 'express';
import { db } from '../config/db.js';
import { protect, adminOnly } from '../middleware/auth.js';

const router = express.Router();

// GET /api/services (public active list, or all with ?all=true for admin)
router.get('/', async (req, res) => {
  try {
    const showAll = req.query.all === 'true';
    const services = await db.listServices({ onlyActive: !showAll });
    res.json({ services });
  } catch (err) {
    console.error('List services error:', err);
    res.status(500).json({ message: 'Failed to load services.' });
  }
});

// POST /api/services (admin)
router.post('/', protect, adminOnly, async (req, res) => {
  try {
    const { name, category, description, price, unit, turnaroundHours, icon, tag, popular, isActive } = req.body;
    if (!name?.trim() || !category || !description?.trim() || price == null) {
      return res.status(400).json({ message: 'Name, category, description, and price are required.' });
    }
    const created = await db.createService({
      name: name.trim(),
      category,
      description: description.trim(),
      price: Number(price),
      unit: unit || 'item',
      turnaroundHours: Number(turnaroundHours) || 48,
      icon: icon || 'sparkles',
      tag: tag?.trim() || '',
      popular: Boolean(popular),
      isActive: isActive ?? true,
    });
    res.status(201).json({ service: created });
  } catch (err) {
    console.error('Create service error:', err);
    res.status(500).json({ message: 'Failed to create service.' });
  }
});

// PUT /api/services/:id (admin)
router.put('/:id', protect, adminOnly, async (req, res) => {
  try {
    const updated = await db.updateService(req.params.id, {
      ...req.body,
      ...(req.body.price !== undefined ? { price: Number(req.body.price) } : {}),
      ...(req.body.turnaroundHours !== undefined ? { turnaroundHours: Number(req.body.turnaroundHours) } : {}),
    });
    if (!updated) return res.status(404).json({ message: 'Service not found.' });
    res.json({ service: updated });
  } catch (err) {
    console.error('Update service error:', err);
    res.status(500).json({ message: 'Failed to update service.' });
  }
});

// DELETE /api/services/:id (admin)
router.delete('/:id', protect, adminOnly, async (req, res) => {
  try {
    const ok = await db.deleteService(req.params.id);
    if (!ok) return res.status(404).json({ message: 'Service not found.' });
    res.json({ success: true });
  } catch (err) {
    console.error('Delete service error:', err);
    res.status(500).json({ message: 'Failed to delete service.' });
  }
});

export default router;

import express from 'express';
import { db } from '../config/db.js';
import { protect, adminOnly } from '../middleware/auth.js';
import { getMailerStatus, sendTestEmail } from '../services/mailer.js';
import { WhatsAppLog } from '../models/WhatsAppLog.js';
import {
  getNextSaturdayIst,
  getWhatsAppProviderInfo,
  runSaturdayWhatsAppBlast,
} from '../services/whatsappScheduler.js';

const router = express.Router();

router.use(protect, adminOnly);

// GET /api/admin/stats
router.get('/stats', async (req, res) => {
  try {
    const [orders, users, services] = await Promise.all([
      db.listOrders(),
      db.listUsers(),
      db.listServices(),
    ]);

    const customers = users.filter((u) => u.role === 'user');
    const nonCancelled = orders.filter((o) => o.status !== 'cancelled');
    const totalRevenue = nonCancelled.reduce((sum, o) => sum + (Number(o.total) || 0), 0);
    const activeOrders = orders.filter(
      (o) => !['delivered', 'cancelled'].includes(o.status)
    ).length;
    const deliveredOrders = orders.filter((o) => o.status === 'delivered').length;
    const expressOrders = orders.filter((o) => o.express).length;
    const avgOrderValue = nonCancelled.length ? totalRevenue / nonCancelled.length : 0;

    // Status breakdown
    const statusMap = {};
    for (const o of orders) {
      statusMap[o.status] = (statusMap[o.status] || 0) + 1;
    }
    const statusBreakdown = Object.entries(statusMap).map(([status, count]) => ({
      status,
      label: status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      count,
    }));

    // Category revenue breakdown
    const categoryMap = {};
    for (const o of nonCancelled) {
      for (const item of o.items || []) {
        categoryMap[item.category] = (categoryMap[item.category] || 0) + (item.subtotal || 0);
      }
    }
    const categoryRevenue = Object.entries(categoryMap)
      .map(([name, revenue]) => ({ name, revenue: Math.round(revenue * 100) / 100 }))
      .sort((a, b) => b.revenue - a.revenue);

    // 7-day trend
    const daily = [];
    const now = new Date();
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const iso = d.toISOString().split('T')[0];
      const dayLabel = d.toLocaleDateString('en-US', { weekday: 'short' });
      const dayOrders = nonCancelled.filter((o) => (o.createdAt || '').startsWith(iso));
      const rev = dayOrders.reduce((s, o) => s + (o.total || 0), 0);
      daily.push({
        day: dayLabel,
        date: iso,
        orders: dayOrders.length,
        revenue: Math.round(rev * 100) / 100,
      });
    }

    res.json({
      kpis: {
        totalRevenue: Math.round(totalRevenue * 100) / 100,
        activeOrders,
        deliveredOrders,
        totalOrders: orders.length,
        totalCustomers: customers.length,
        activeServices: services.filter((s) => s.isActive).length,
        expressOrders,
        avgOrderValue: Math.round(avgOrderValue * 100) / 100,
      },
      statusBreakdown,
      categoryRevenue,
      dailyTrend: daily,
      recentOrders: orders.slice(0, 6),
    });
  } catch (err) {
    console.error('Admin stats error:', err);
    res.status(500).json({ message: 'Failed to load analytics.' });
  }
});

// GET /api/admin/customers
router.get('/customers', async (req, res) => {
  try {
    const [users, orders] = await Promise.all([db.listUsers(), db.listOrders()]);
    const customers = users
      .filter((u) => u.role === 'user')
      .map((u) => {
        const userOrders = orders.filter((o) => String(o.user) === String(u._id));
        const spent = userOrders
          .filter((o) => o.status !== 'cancelled')
          .reduce((s, o) => s + (o.total || 0), 0);
        return {
          ...u,
          orderCount: userOrders.length,
          totalSpent: Math.round(spent * 100) / 100,
          lastOrderDate: userOrders[0]?.createdAt || null,
        };
      });
    res.json({ customers });
  } catch (err) {
    console.error('Admin customers error:', err);
    res.status(500).json({ message: 'Failed to load customers.' });
  }
});

// PATCH /api/admin/customers/:id/toggle
router.patch('/customers/:id/toggle', async (req, res) => {
  const user = await db.findUserById(req.params.id);
  if (!user || user.role === 'admin') {
    return res.status(404).json({ message: 'Customer not found.' });
  }
  const updated = await db.updateUser(user._id, { isActive: !user.isActive });
  res.json({ customer: updated });
});

// GET /api/admin/emails
router.get('/emails', async (req, res) => {
  try {
    const emails = await db.listEmailLogs({ limit: 80 });
    res.json({ emails, mailer: getMailerStatus() });
  } catch (err) {
    console.error('List emails error:', err);
    res.status(500).json({ message: 'Failed to load email logs.' });
  }
});

// POST /api/admin/emails/test
router.post('/emails/test', async (req, res) => {
  try {
    const targetEmail = (req.body?.to || req.user.email || '').trim();
    if (!targetEmail) {
      return res.status(400).json({ message: 'Please enter a valid recipient email.' });
    }
    const log = await sendTestEmail({ to: targetEmail, recipientName: req.user.name });
    res.json({ email: log, mailer: getMailerStatus() });
  } catch (err) {
    console.error('Test email error:', err);
    res.status(500).json({ message: 'Failed to send test email.' });
  }
});

// DELETE /api/admin/emails/:id
router.delete('/emails/:id', async (req, res) => {
  const ok = await db.deleteEmailLog(req.params.id);
  if (!ok) return res.status(404).json({ message: 'Email log not found.' });
  res.json({ success: true });
});

// GET /api/admin/whatsapp — Saturday 9 AM IST scheduler status & logs
router.get('/whatsapp', async (req, res) => {
  try {
    const logs = await WhatsAppLog.find().sort({ createdAt: -1 }).limit(80);
    res.json({
      logs: logs.map((l) => JSON.parse(JSON.stringify(l))),
      scheduler: {
        ...getWhatsAppProviderInfo(),
        nextRunIso: getNextSaturdayIst(),
      },
    });
  } catch (err) {
    console.error('List WhatsApp logs error:', err);
    res.status(500).json({ message: 'Failed to load WhatsApp logs.' });
  }
});

// POST /api/admin/whatsapp/send-now — manually trigger Saturday 9 AM reminder blast
router.post('/whatsapp/send-now', async (req, res) => {
  try {
    const results = await runSaturdayWhatsAppBlast('manual_blast');
    res.json({
      count: results.length,
      logs: results.map((r) => JSON.parse(JSON.stringify(r))),
      scheduler: {
        ...getWhatsAppProviderInfo(),
        nextRunIso: getNextSaturdayIst(),
      },
    });
  } catch (err) {
    console.error('WhatsApp blast error:', err);
    res.status(500).json({ message: 'Failed to run WhatsApp reminder blast.' });
  }
});

export default router;

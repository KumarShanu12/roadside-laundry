import { db } from '../config/db.js';
import { WhatsAppLog } from '../models/WhatsAppLog.js';

let lastTriggeredKey = '';
let schedulerTimer = null;

export const normalizeIndianPhone = (raw = '') => {
  const digits = String(raw).replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return digits;
  if (digits.length >= 10) return digits;
  return '';
};

const buildWaLink = (phoneDigits, message) =>
  `https://wa.me/${phoneDigits}?text=${encodeURIComponent(message)}`;

const buildSaturdayMessage = (name) => {
  const first = (name || 'Friend').split(' ')[0];
  const baseUrl = process.env.CLIENT_URL || 'http://localhost:5173';
  return `Namaste ${first} ji! 🙏\nIt's Saturday 9:00 AM — weekend laundry time with *Roadside Laundry*! ✨\n\nSchedule your doorstep pickup in 60 seconds and relax:\n👉 ${baseUrl}/dashboard?tab=book\n\n🎁 Use code *FRESH20* for 20% off!\nNeed help? Reply here or call +91 7541874701.`;
};

export const getWhatsAppProviderInfo = () => {
  if (process.env.WHATSAPP_CLOUD_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID) {
    return { configured: true, provider: 'meta-cloud-api', schedule: 'Every Saturday at 9:00 AM IST' };
  }
  if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_WHATSAPP_FROM) {
    return { configured: true, provider: 'twilio-whatsapp', schedule: 'Every Saturday at 9:00 AM IST' };
  }
  return {
    configured: false,
    provider: 'wa-link-queue',
    schedule: 'Every Saturday at 9:00 AM IST',
  };
};

// Compute next Saturday 9:00 AM IST timestamp
export const getNextSaturdayIst = () => {
  const now = new Date();
  const istMs = now.getTime() + 5.5 * 3600000;
  const ist = new Date(istMs);
  const day = ist.getUTCDay(); // 6 = Saturday
  let daysAhead = (6 - day + 7) % 7;
  if (daysAhead === 0 && (ist.getUTCHours() > 9 || (ist.getUTCHours() === 9 && ist.getUTCMinutes() >= 1))) {
    daysAhead = 7;
  }
  const target = new Date(istMs);
  target.setUTCDate(target.getUTCDate() + daysAhead);
  target.setUTCHours(9, 0, 0, 0);
  // Convert IST back to UTC ISO string
  return new Date(target.getTime() - 5.5 * 3600000).toISOString();
};

const deliverWhatsApp = async (phoneDigits, message) => {
  // 1. Meta WhatsApp Cloud API
  if (process.env.WHATSAPP_CLOUD_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID) {
    const resp = await fetch(
      `https://graph.facebook.com/v20.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.WHATSAPP_CLOUD_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: phoneDigits,
          type: 'text',
          text: { body: message },
        }),
      }
    );
    if (!resp.ok) {
      const errBody = await resp.text();
      throw new Error(`Meta WhatsApp API error: ${errBody.slice(0, 140)}`);
    }
    return { status: 'sent', provider: 'meta-cloud-api' };
  }

  // 2. Twilio WhatsApp API
  if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_WHATSAPP_FROM) {
    const auth = Buffer.from(
      `${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`
    ).toString('base64');
    const resp = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${process.env.TWILIO_ACCOUNT_SID}/Messages.json`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          From: process.env.TWILIO_WHATSAPP_FROM,
          To: `whatsapp:+${phoneDigits}`,
          Body: message,
        }),
      }
    );
    if (!resp.ok) {
      const errBody = await resp.text();
      throw new Error(`Twilio WhatsApp error: ${errBody.slice(0, 140)}`);
    }
    return { status: 'sent', provider: 'twilio-whatsapp' };
  }

  // 3. Fallback: queue with ready-to-tap wa.me link in MongoDB whatsapplogs
  return { status: 'queued', provider: 'wa-link-queue' };
};

export const runSaturdayWhatsAppBlast = async (type = 'saturday_reminder') => {
  const users = await db.listUsers();
  const recipients = users.filter((u) => u.role === 'user' && u.isActive && normalizeIndianPhone(u.phone));
  const results = [];

  for (const u of recipients) {
    const phoneDigits = normalizeIndianPhone(u.phone);
    const message = buildSaturdayMessage(u.name);
    const waLink = buildWaLink(phoneDigits, message);
    try {
      const delivery = await deliverWhatsApp(phoneDigits, message);
      const log = await WhatsAppLog.create({
        user: u._id,
        recipientName: u.name,
        phone: `+${phoneDigits}`,
        message,
        type,
        status: delivery.status,
        provider: delivery.provider,
        waLink,
      });
      results.push(log);
    } catch (err) {
      const log = await WhatsAppLog.create({
        user: u._id,
        recipientName: u.name,
        phone: `+${phoneDigits}`,
        message,
        type,
        status: 'failed',
        provider: getWhatsAppProviderInfo().provider,
        waLink,
        error: err.message,
      });
      results.push(log);
    }
  }

  console.log(`📲 WhatsApp Saturday 9 AM blast finished: ${results.length} recipient(s) processed.`);
  return results;
};

// Lightweight minute-tick scheduler checking IST Saturday 09:00 AM
export const startWhatsAppScheduler = () => {
  if (schedulerTimer) return;
  schedulerTimer = setInterval(async () => {
    try {
      const ist = new Date(Date.now() + 5.5 * 3600000);
      const isSaturday = ist.getUTCDay() === 6;
      const isNineAm = ist.getUTCHours() === 9 && ist.getUTCMinutes() === 0;
      const dateKey = ist.toISOString().split('T')[0];

      if (isSaturday && isNineAm && lastTriggeredKey !== dateKey) {
        lastTriggeredKey = dateKey;
        await runSaturdayWhatsAppBlast('saturday_reminder');
      }
    } catch (err) {
      console.error('WhatsApp scheduler tick error:', err.message);
    }
  }, 60000);
  console.log('🕘 Saturday 9:00 AM IST WhatsApp reminder scheduler armed.');
};

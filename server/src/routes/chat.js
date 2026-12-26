import express from 'express';
import jwt from 'jsonwebtoken';
import { db } from '../config/db.js';
import { ChatMessage } from '../models/ChatMessage.js';

const router = express.Router();

const INR_RATE = () => Number(process.env.USD_TO_INR_RATE) || 85;
const inr = (usd) => `₹${Math.round(Number(usd || 0) * INR_RATE()).toLocaleString('en-IN')}`;

const getWhatsAppNumber = () =>
  (process.env.WHATSAPP_NUMBER || '917541874701').replace(/\D/g, '');

const buildWhatsAppLink = (message) => {
  const text = encodeURIComponent(
    message || 'Hi Roadside Laundry! I need help with my laundry pickup.'
  );
  return `https://wa.me/${getWhatsAppNumber()}?text=${text}`;
};

const optionalAuth = async (req) => {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) return null;
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'freshfold_dev_secret');
    return await db.findUserById(decoded.id);
  } catch {
    return null;
  }
};

// Build live MongoDB Atlas context snapshot for both LLM and smart engine
const buildLiveContext = async (user) => {
  const [services, promos, orders] = await Promise.all([
    db.listServices({ onlyActive: true }),
    db.listPromoCodes(),
    user ? db.listOrders({ userId: user.role === 'admin' ? null : user._id }) : Promise.resolve([]),
  ]);
  const activePromos = promos.filter((p) => p.isActive);
  return { services, activePromos, orders, user };
};

const formatContextPrompt = ({ services, activePromos, orders, user }) => {
  const wa = '+91 7541874701';
  const srvLines = services
    .map(
      (s) =>
        `- ${s.name} (${s.category}): ${inr(s.price)}/${s.unit}, ${s.turnaroundHours}h standard — ${s.description}`
    )
    .join('\n');
  const promoLines = activePromos
    .map(
      (p) =>
        `- ${p.code}: ${p.discountType === 'percent' ? `${p.value}% off` : `${inr(p.value)} off`}, min ${inr(p.minOrder)}, max ${inr(p.maxDiscount)} (${p.description})`
    )
    .join('\n');

  let userSection = 'Visitor is NOT signed in.';
  if (user) {
    const addrText = (user.addresses || [])
      .map((a) => `${a.label}: ${a.street}, ${a.city} ${a.zip}${a.isDefault ? ' (default)' : ''}`)
      .join('; ');
    const ordText = orders
      .slice(0, 10)
      .map((o) => {
        const items = (o.items || []).map((i) => `${i.quantity}x ${i.name}`).join(', ');
        return `  * ${o.orderNumber} | status=${o.status} | total=${inr(o.total)} | pickup=${o.pickupDate} (${o.pickupSlot}) | delivery=${o.deliveryDate} (${o.deliverySlot}) | driver=${o.assignedDriver} | payment=${o.paymentMethod}/${o.paymentStatus} | items=[${items}]`;
      })
      .join('\n');
    userSection = [
      `Signed-in ${user.role}: ${user.name} (${user.email}), phone=${user.phone || 'not set'}, rewardPoints=${user.rewardPoints || 0}`,
      `Preferences: detergent=${user.preferences?.detergent}, starch=${user.preferences?.starch}, fold=${user.preferences?.foldStyle}`,
      `Saved addresses: ${addrText || 'none'}`,
      `Orders (${orders.length} total):\n${ordText || '  (none yet)'}`,
    ].join('\n');
  }

  return `You are the official AI Assistant for Roadside Laundry, a smart pickup-and-delivery laundry app.
Answer concisely (under 140 words), accurately, and warmly using ONLY the live MongoDB data below. Use **bold** for key values and bullet points when listing items. Always remind users they can reach WhatsApp support (${wa}) for human help or custom requests.

LIVE SERVICES:
${srvLines}

PRICING RULES:
- Express 24h turnaround: +40% of subtotal
- Add-ons: Eco Plant Detergent $2.50, Targeted Stain Rescue $4.00, Contour Hanger Pack $2.50
- Tax: 8%
- Pickup windows: 8:00 AM - 8:00 PM daily

ACTIVE PROMO CODES:
${promoLines || '(none)'}

CURRENT USER & ORDERS:
${userSection}

WHATSAPP SUPPORT: ${wa}`;
};

// Optional real LLM call (Gemini or OpenAI) if API key is configured in server/.env
const tryLlmReply = async ({ systemPrompt, history, message }) => {
  // 1. Google Gemini API
  if (process.env.GEMINI_API_KEY) {
    try {
      const contents = [
        ...history.slice(-8).map((h) => ({
          role: h.sender === 'bot' ? 'model' : 'user',
          parts: [{ text: String(h.text || '') }],
        })),
        { role: 'user', parts: [{ text: message }] },
      ];
      const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents,
            generationConfig: { temperature: 0.4, maxOutputTokens: 350 },
          }),
        }
      );
      if (resp.ok) {
        const data = await resp.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (text) return { text, engine: `gemini (${model})` };
      }
    } catch (err) {
      console.warn('Gemini fallback:', err.message);
    }
  }

  // 2. OpenAI API
  if (process.env.OPENAI_API_KEY) {
    try {
      const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.4,
          max_tokens: 350,
          messages: [
            { role: 'system', content: systemPrompt },
            ...history.slice(-8).map((h) => ({
              role: h.sender === 'bot' ? 'assistant' : 'user',
              content: String(h.text || ''),
            })),
            { role: 'user', content: message },
          ],
        }),
      });
      if (resp.ok) {
        const data = await resp.json();
        const text = data.choices?.[0]?.message?.content?.trim();
        if (text) return { text, engine: `openai (${model})` };
      }
    } catch (err) {
      console.warn('OpenAI fallback:', err.message);
    }
  }

  return null;
};

// Smart Atlas-grounded calculator & Q&A engine (zero external API key needed)
const runAtlasSmartEngine = (rawMsg, { services, activePromos, orders, user }) => {
  const q = rawMsg.toLowerCase();
  const wa = '+91 7541874701';
  let waText = `Hi Roadside Laundry! ${rawMsg}`;
  let quickReplies = ['Calculate a quote', 'Check my order', 'Active offers', 'Chat on WhatsApp'];

  // 1. Live multi-item price calculation (e.g. "how much for 5 kg wash and 2 shirts with express")
  const qtyMatches = [];
  const serviceKeywords = [
    { key: 'wash', rx: /(\d+)\s*(?:kg|kilo|kilos)?\s*(?:of\s*)?(?:everyday\s*)?wash/i },
    { key: 'delicate', rx: /(\d+)\s*(?:kg|kilo|kilos)?\s*(?:of\s*)?(?:delicate|activewear|gym)/i },
    { key: 'suit', rx: /(\d+)\s*(?:two[- ]piece\s*)?suit/i },
    { key: 'dress', rx: /(\d+)\s*(?:evening\s*)?(?:dress|gown)/i },
    { key: 'shirt', rx: /(\d+)\s*(?:dress\s*)?shirt/i },
    { key: 'trouser', rx: /(\d+)\s*(?:trouser|pant|chino)/i },
    { key: 'duvet', rx: /(\d+)\s*(?:duvet|comforter|blanket)/i },
    { key: 'curtain', rx: /(\d+)\s*(?:curtain|drape)/i },
    { key: 'sneaker', rx: /(\d+)\s*(?:sneaker|shoe)/i },
    { key: 'coat', rx: /(\d+)\s*(?:winter\s*)?(?:coat|jacket|wool)/i },
  ];

  for (const rule of serviceKeywords) {
    const m = rawMsg.match(rule.rx);
    if (m) {
      const qty = Math.min(100, Math.max(1, Number(m[1])));
      const srv = services.find((s) => s.name.toLowerCase().includes(rule.key));
      if (srv) qtyMatches.push({ srv, qty, sub: srv.price * qty });
    }
  }

  if (qtyMatches.length > 0 && /(how much|price|cost|quote|total|calculate|estimate|\d)/.test(q)) {
    const subtotal = qtyMatches.reduce((a, b) => a + b.sub, 0);
    const wantsExpress = /(express|urgent|24|fast|next[- ]day)/.test(q);
    const expressFee = wantsExpress ? subtotal * 0.4 : 0;
    const bestPromo = activePromos
      .filter((p) => subtotal >= (p.minOrder || 0))
      .map((p) => ({
        code: p.code,
        off:
          p.discountType === 'percent'
            ? Math.min(p.maxDiscount || 999, (subtotal * p.value) / 100)
            : Math.min(subtotal, p.value),
      }))
      .sort((a, b) => b.off - a.off)[0];
    const discount = bestPromo ? bestPromo.off : 0;
    const tax = Math.max(0, subtotal + expressFee - discount) * 0.08;
    const total = Math.max(0, subtotal + expressFee - discount) + tax;

    const lines = qtyMatches.map(
      (x) => `• **${x.qty}× ${x.srv.name}** = ${inr(x.sub)}`
    );
    const summary = [
      `Here's your live quote calculated from our catalog:`,
      ...lines,
      `• Subtotal: ${inr(subtotal)}`,
      ...(wantsExpress ? [`• Express 24h (+40%): +${inr(expressFee)}`] : []),
      ...(bestPromo ? [`• Best Promo (**${bestPromo.code}**): -${inr(discount)}`] : []),
      `• Est. Tax (8%): ${inr(tax)}`,
      `**Estimated Total: ${inr(total)}** (+${Math.round(total)} reward pts!)`,
    ].join('\n');

    waText = `Hi Roadside Laundry! I got a quote of ${inr(total)} for: ${qtyMatches
      .map((x) => `${x.qty}x ${x.srv.name}`)
      .join(', ')}.`;
    return { reply: summary, waText, quickReplies: ['Active offers', 'Check my order', 'Chat on WhatsApp'] };
  }

  // 2. Specific order # or all orders lookup
  const explicitMatch = rawMsg.match(/FF-\d{4}-\d{4}/i);
  if (explicitMatch || /(track|status|where|my order|orders|delivery|driver|spent|history)/.test(q)) {
    if (!user) {
      return {
        reply: `Please **sign in** so I can look up your orders, reward points, and addresses live from MongoDB Atlas — or share your order # on WhatsApp (${wa}).`,
        waText,
        quickReplies: ['Show prices', 'Active offers', 'Chat on WhatsApp'],
      };
    }

    if (explicitMatch) {
      const target = orders.find(
        (o) => o.orderNumber.toUpperCase() === explicitMatch[0].toUpperCase()
      );
      if (target) {
        const items = (target.items || []).map((i) => `${i.quantity}× ${i.name}`).join(', ');
        const pretty = target.status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
        waText = `Hi Roadside Laundry! Question about order ${target.orderNumber} (${pretty}).`;
        return {
          reply: `**${target.orderNumber}** is **${pretty}**.\n• Items: ${items}\n• Pickup: ${target.pickupDate} (${target.pickupSlot})\n• Delivery: ${target.deliveryDate}\n• Driver: ${target.assignedDriver || 'Unassigned'}\n• Total: ${inr(target.total)} (${target.paymentMethod}, ${target.paymentStatus})`,
          waText,
          quickReplies: ['All my orders', 'My rewards', 'Chat on WhatsApp'],
        };
      }
      return {
        reply: `I couldn't find **${explicitMatch[0].toUpperCase()}** on your account. Double-check the number or tap WhatsApp below so our team can locate it!`,
        waText: `Hi Roadside Laundry! Please help me check order ${explicitMatch[0].toUpperCase()}.`,
        quickReplies: ['Check my order', 'Chat on WhatsApp'],
      };
    }

    if (/(all|list|history|spent|total)/.test(q)) {
      const active = orders.filter((o) => !['delivered', 'cancelled'].includes(o.status));
      const spent = orders
        .filter((o) => o.status !== 'cancelled')
        .reduce((s, o) => s + Number(o.total || 0), 0);
      const top = orders
        .slice(0, 4)
        .map((o) => `• **${o.orderNumber}** — ${o.status.replace(/_/g, ' ')} (${inr(o.total)})`)
        .join('\n');
      return {
        reply: `You have **${orders.length} order(s)** (${active.length} active), lifetime spend **${inr(spent)}**:\n${top || '• No orders yet.'}\n\nAsk about any order # (e.g. *FF-2026-1041*) for full details!`,
        waText,
        quickReplies: ['My rewards', 'Calculate a quote', 'Chat on WhatsApp'],
      };
    }

    const latest = orders[0];
    if (latest) {
      const pretty = latest.status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
      const items = (latest.items || []).map((i) => `${i.quantity}× ${i.name}`).join(', ');
      waText = `Hi Roadside Laundry! Checking on my order ${latest.orderNumber} (${pretty}).`;
      return {
        reply: `Your latest order **${latest.orderNumber}** is **${pretty}**:\n• Items: ${items}\n• Pickup: ${latest.pickupDate} (${latest.pickupSlot})\n• Driver: ${latest.assignedDriver || 'Unassigned'}\n• Total: ${inr(latest.total)} (${latest.paymentStatus})`,
        waText,
        quickReplies: ['All my orders', 'My rewards', 'Chat on WhatsApp'],
      };
    }
    return {
      reply: `You don't have any orders yet! Say **"5 kg wash and 2 shirts"** to get an instant quote, or open **Book Pickup** in your dashboard.`,
      waText,
      quickReplies: ['Show prices', 'Active offers', 'Chat on WhatsApp'],
    };
  }

  // 3. Profile, reward points, addresses, preferences
  if (/(reward|point|address|profile|preference|detergent|starch|fold|account|my email)/.test(q)) {
    if (!user) {
      return {
        reply: `Sign in to view your **reward points**, **saved addresses**, and **detergent preferences**. New users get **+50 bonus points** on signup!`,
        waText,
        quickReplies: ['Show prices', 'Active offers', 'Chat on WhatsApp'],
      };
    }
    const defAddr = (user.addresses || []).find((a) => a.isDefault) || user.addresses?.[0];
    return {
      reply: `Here's your **Roadside Laundry** profile:\n• **Name:** ${user.name} (${user.email})\n• **Reward Points:** ${user.rewardPoints || 0} pts\n• **Preferences:** ${user.preferences?.detergent}, ${user.preferences?.starch} starch, ${user.preferences?.foldStyle} fold\n• **Default Address:** ${defAddr ? `${defAddr.street}, ${defAddr.city} ${defAddr.zip}` : 'None saved yet'}`,
      waText,
      quickReplies: ['Check my order', 'Active offers', 'Chat on WhatsApp'],
    };
  }

  // 4. Pricing / services catalog
  if (/(price|cost|rate|service|wash|dry clean|iron|press|shirt|suit|duvet|sneaker|shoe|coat|curtain|kg|menu|catalog)/.test(q)) {
    const matched = services.filter(
      (s) =>
        q.includes(s.name.toLowerCase().split(' ')[0]) ||
        q.includes(s.category.toLowerCase().split(' ')[0])
    );
    const list = matched.length > 0 ? matched : services.slice(0, 6);
    const lines = list.map(
      (s) => `• **${s.name}**: ${inr(s.price)}/${s.unit} (${s.turnaroundHours}h)`
    );
    return {
      reply: `Live prices from MongoDB Atlas:\n${lines.join('\n')}\n\nTry asking: *"How much for 5 kg wash and 2 shirts with express?"*`,
      waText: `Hi Roadside Laundry! I'd like pricing details for: ${rawMsg}`,
      quickReplies: ['5 kg wash and 2 shirts', 'Active offers', 'Chat on WhatsApp'],
    };
  }

  // 5. Promo codes
  if (/(promo|coupon|discount|offer|code|deal|save)/.test(q)) {
    const lines = activePromos.map(
      (p) =>
        `• **${p.code}** — ${p.discountType === 'percent' ? `${p.value}% off` : `${inr(p.value)} off`} (min ${inr(p.minOrder)})`
    );
    return {
      reply: lines.length
        ? `Live active promo codes:\n${lines.join('\n')}\n\nApply any code during **Book Pickup** checkout!`
        : `No active coupons right now — ask us on WhatsApp (${wa}) for bundle pricing!`,
      waText,
      quickReplies: ['5 kg wash and 2 shirts', 'Check my order', 'Chat on WhatsApp'],
    };
  }

  // 6. Express / slots / turnaround
  if (/(express|fast|urgent|24|hour|time|slot|schedule|open|today|tomorrow|add-on|addon|stain|eco|hanger)/.test(q)) {
    return {
      reply: `**Turnaround & Care Options:**\n• **Express 24h:** +40% priority wash & next-day delivery\n• **Pickup windows:** 8 AM – 8 PM daily\n• **Add-ons:** Eco Detergent (${inr(2.5)}), Stain Rescue (${inr(4)}), Contour Hangers (${inr(2.5)})\n\nNeed same-day rush pickup? Message us on WhatsApp!`,
      waText: `Hi Roadside Laundry! I'd like an urgent/express pickup.`,
      quickReplies: ['5 kg wash and 2 shirts', 'Active offers', 'Chat on WhatsApp'],
    };
  }

  // 7. WhatsApp / human support
  if (/(whatsapp|human|agent|support|contact|call|phone|number|talk|owner|help|complaint|missing|refund)/.test(q)) {
    return {
      reply: `I can connect you straight to **Roadside Laundry** on WhatsApp (**${wa}**). Tap the green button below with your message prefilled!`,
      waText: `Hi Roadside Laundry! I need support with: ${rawMsg}`,
      quickReplies: ['Check my order', 'Show prices'],
    };
  }

  // 8. Default / Greeting
  return {
    reply: `Hi${user ? ` ${user.name.split(' ')[0]}` : ''}! I'm connected live to **Roadside Laundry's MongoDB Atlas** data.\nTry asking:\n• *"5 kg wash and 2 shirts with express"*\n• *"Check my order"* or *"All my orders"*\n• *"My rewards & preferences"*\n• *"Active offers"*`,
    waText,
    quickReplies,
  };
};

// GET /api/chat/history — restore saved MongoDB chat history for session
router.get('/history', async (req, res) => {
  try {
    const sessionId = String(req.query.sessionId || '').trim();
    if (!sessionId) return res.json({ messages: [], engine: getActiveEngineLabel() });
    const rows = await ChatMessage.find({ sessionId }).sort({ createdAt: 1 }).limit(40);
    res.json({
      messages: rows.map((r) => ({
        id: String(r._id),
        sender: r.sender,
        text: r.text,
        whatsappUrl: r.whatsappUrl || '',
        engine: r.engine || 'atlas-smart-engine',
        createdAt: r.createdAt,
      })),
      engine: getActiveEngineLabel(),
    });
  } catch (err) {
    console.error('Chat history error:', err);
    res.status(500).json({ message: 'Failed to load chat history.' });
  }
});

// DELETE /api/chat/history — clear session chat history
router.delete('/history', async (req, res) => {
  const sessionId = String(req.query.sessionId || '').trim();
  if (sessionId) await ChatMessage.deleteMany({ sessionId });
  res.json({ success: true });
});

const getActiveEngineLabel = () => {
  if (process.env.GEMINI_API_KEY) return `gemini (${process.env.GEMINI_MODEL || 'gemini-2.5-flash'})`;
  if (process.env.OPENAI_API_KEY) return `openai (${process.env.OPENAI_MODEL || 'gpt-4o-mini'})`;
  return 'atlas-smart-engine';
};

// POST /api/chat — real contextual chatbot using live MongoDB Atlas data + optional Gemini/OpenAI
router.post('/', async (req, res) => {
  try {
    const rawMsg = String(req.body?.message || '').trim();
    const sessionId = String(req.body?.sessionId || 'default').trim();
    const history = Array.isArray(req.body?.history) ? req.body.history : [];
    if (!rawMsg) return res.status(400).json({ message: 'Please type a message.' });

    const user = await optionalAuth(req);
    const context = await buildLiveContext(user);
    const systemPrompt = formatContextPrompt(context);

    // Save user message to MongoDB Atlas
    await ChatMessage.create({
      sessionId,
      user: user?._id || null,
      sender: 'user',
      text: rawMsg,
    });

    // Try real LLM (Gemini/OpenAI) first if key configured; otherwise use Atlas smart quote/Q&A engine
    const llm = await tryLlmReply({ systemPrompt, history, message: rawMsg });
    let reply = '';
    let engine = 'atlas-smart-engine';
    let waText = `Hi Roadside Laundry! ${rawMsg}`;
    let quickReplies = ['5 kg wash and 2 shirts', 'Check my order', 'Active offers', 'Chat on WhatsApp'];

    if (llm) {
      reply = llm.text;
      engine = llm.engine;
    } else {
      const smart = runAtlasSmartEngine(rawMsg, context);
      reply = smart.reply;
      waText = smart.waText;
      quickReplies = smart.quickReplies;
    }

    const whatsappUrl = buildWhatsAppLink(waText);

    // Save bot response to MongoDB Atlas
    const saved = await ChatMessage.create({
      sessionId,
      user: user?._id || null,
      sender: 'bot',
      text: reply,
      whatsappUrl,
      engine,
    });

    res.json({
      id: String(saved._id),
      reply,
      whatsappUrl,
      whatsappNumber: '+91 7541874701',
      quickReplies,
      engine,
    });
  } catch (err) {
    console.error('Chat error:', err);
    res.status(500).json({ message: 'Chat assistant is temporarily unavailable.' });
  }
});

export default router;

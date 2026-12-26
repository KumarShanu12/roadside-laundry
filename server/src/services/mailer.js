import nodemailer from 'nodemailer';
import { db } from '../config/db.js';

let cachedTransporter = null;
let cachedProvider = 'uninitialized';
let transporterPromise = null;

const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const INR_RATE = Number(process.env.USD_TO_INR_RATE) || 85;
const money = (n) => `₹${Math.round(Number(n || 0) * INR_RATE).toLocaleString('en-IN')}`;

const hasRealSmtp = () =>
  Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

export const getMailerStatus = () => {
  if (hasRealSmtp()) {
    return {
      configured: true,
      mode: 'smtp',
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      from: process.env.MAIL_FROM || `Roadside Laundry <${process.env.SMTP_USER}>`,
    };
  }
  return {
    configured: false,
    mode: cachedProvider === 'ethereal' ? 'ethereal-sandbox' : 'local-preview',
    host: cachedProvider === 'ethereal' ? 'smtp.ethereal.email' : 'MongoDB EmailLog Preview',
    port: 587,
    from: process.env.MAIL_FROM || 'Roadside Laundry <no-reply@roadsidelaundry.com>',
  };
};

const getTransporter = async () => {
  if (cachedTransporter) return { transporter: cachedTransporter, provider: cachedProvider };
  if (transporterPromise) return transporterPromise;

  transporterPromise = (async () => {
    if (hasRealSmtp()) {
      const port = Number(process.env.SMTP_PORT) || 587;
      cachedTransporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port,
        secure: process.env.SMTP_SECURE === 'true' || port === 465,
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });
      cachedProvider = 'smtp';
      return { transporter: cachedTransporter, provider: cachedProvider };
    }

    // Zero-setup Ethereal test SMTP inbox so preview URLs work immediately
    try {
      const testAccount = await nodemailer.createTestAccount();
      cachedTransporter = nodemailer.createTransport({
        host: testAccount.smtp.host,
        port: testAccount.smtp.port,
        secure: testAccount.smtp.secure,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass,
        },
      });
      cachedProvider = 'ethereal';
      console.log(
        `📧 Ethereal test mail inbox ready (${testAccount.user}). Set SMTP_HOST/SMTP_USER/SMTP_PASS in server/.env to send real emails.`
      );
      return { transporter: cachedTransporter, provider: cachedProvider };
    } catch (err) {
      console.warn(`⚠️  Ethereal inbox unavailable (${err.message}). Storing email previews in MongoDB.`);
      transporterPromise = null;
      return { transporter: null, provider: 'mongo-preview' };
    }
  })();

  return transporterPromise;
};

// Shared responsive FreshFold HTML wrapper
const wrapEmail = ({ accentGradient, badgeText, title, subtitle, bodyHtml, ctaLabel, ctaUrl }) => `
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1.0" />
    <title>${escapeHtml(title)}</title>
  </head>
  <body style="margin:0;padding:28px 12px;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:24px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:0 12px 32px rgba(15,23,42,0.08);">
      <tr>
        <td style="padding:36px 32px;background:${accentGradient};color:#ffffff;text-align:center;">
          <div style="display:inline-block;padding:6px 14px;border-radius:999px;background:rgba(255,255,255,0.18);font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;margin-bottom:14px;">
            ${escapeHtml(badgeText)}
          </div>
          <h1 style="margin:0;font-size:28px;line-height:1.2;font-weight:800;letter-spacing:-0.02em;">
            ${escapeHtml(title)}
          </h1>
          <p style="margin:10px 0 0;font-size:14px;line-height:1.5;opacity:0.92;">
            ${escapeHtml(subtitle)}
          </p>
        </td>
      </tr>
      <tr>
        <td style="padding:32px;">
          ${bodyHtml}
          <div style="text-align:center;margin-top:28px;">
            <a href="${escapeHtml(ctaUrl)}" style="display:inline-block;padding:14px 30px;border-radius:14px;background:#0e7490;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;box-shadow:0 6px 18px rgba(14,116,144,0.28);">
              ${escapeHtml(ctaLabel)}
            </a>
          </div>
        </td>
      </tr>
      <tr>
        <td style="padding:20px 32px;background:#f8fafc;border-top:1px solid #e2e8f0;text-align:center;font-size:12px;color:#64748b;">
          <strong style="color:#0e7490;">Roadside Laundry</strong> — Smart Laundry &amp; Garment Care<br/>
          Eco-friendly cleaning • Free doorstep pickup &amp; delivery
        </td>
      </tr>
    </table>
  </body>
</html>
`;

const buildWelcomeLoginHtml = ({ user, clientUrl }) => {
  const firstName = (user.name || 'Friend').split(' ')[0];
  const loginTime = new Date().toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  return wrapEmail({
    accentGradient: 'linear-gradient(135deg, #0b2239 0%, #0e7490 55%, #06b6d4 100%)',
    badgeText: 'Roadside Laundry Account Alert',
    title: `Welcome back, ${firstName}!`,
    subtitle: 'Your FreshFold laundry account was just signed in.',
    ctaLabel: 'Open My Dashboard',
    ctaUrl: `${clientUrl}/${user.role === 'admin' ? 'admin' : 'dashboard'}`,
    bodyHtml: `
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#334155;">
        Hi <strong>${escapeHtml(user.name)}</strong>, welcome to <strong>Roadside Laundry</strong>! We&apos;re glad to have you here. Your clothes deserve crisp, effortless care.
      </p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f0fdfa;border:1px solid #99f6e4;border-radius:16px;margin:20px 0;">
        <tr>
          <td style="padding:18px 20px;font-size:13px;color:#115e59;">
            <strong>Signed in:</strong> ${escapeHtml(loginTime)}<br/>
            <strong>Account Role:</strong> ${user.role === 'admin' ? 'Administrator' : 'Customer'}<br/>
            ${user.role !== 'admin' ? `<strong>Reward Points:</strong> ${Number(user.rewardPoints || 0)} pts` : ''}
          </td>
        </tr>
      </table>
      ${
        user.role !== 'admin'
          ? `<div style="padding:16px 20px;border:1px dashed #06b6d4;border-radius:14px;background:#ecfeff;text-align:center;">
              <div style="font-size:12px;color:#0e7490;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;">Limited-Time Offer</div>
              <div style="font-size:18px;font-weight:800;color:#0f172a;margin:4px 0;">20% OFF with code <span style="font-family:monospace;color:#0e7490;">FRESH20</span></div>
              <div style="font-size:12px;color:#64748b;">Apply at checkout on qualifying orders</div>
            </div>`
          : ''
      }
      <p style="margin:18px 0 0;font-size:12px;color:#94a3b8;line-height:1.5;">
        If this sign-in wasn&apos;t you, please update your password or contact support immediately.
      </p>
    `,
  });
};

const buildOrderCompletedHtml = ({ order, clientUrl }) => {
  const firstName = (order.userName || 'Valued Customer').split(' ')[0];
  const itemRows = (order.items || [])
    .map(
      (item) => `
      <tr>
        <td style="padding:10px 0;border-bottom:1px solid #f1f5f9;font-size:14px;color:#1e293b;">
          <strong>${escapeHtml(item.quantity)}×</strong> ${escapeHtml(item.name)}
          <span style="color:#94a3b8;font-size:12px;">(${escapeHtml(item.unit)})</span>
        </td>
        <td style="padding:10px 0;border-bottom:1px solid #f1f5f9;font-size:14px;color:#0f172a;text-align:right;font-weight:600;">
          ${money(item.subtotal)}
        </td>
      </tr>`
    )
    .join('');

  return wrapEmail({
    accentGradient: 'linear-gradient(135deg, #065f46 0%, #059669 55%, #10b981 100%)',
    badgeText: 'Order Completed & Delivered',
    title: `Thank you, ${firstName}!`,
    subtitle: `Order ${order.orderNumber} has been freshly delivered.`,
    ctaLabel: 'View Receipt & Reorder',
    ctaUrl: `${clientUrl}/dashboard?tab=orders`,
    bodyHtml: `
      <p style="margin:0 0 18px;font-size:15px;line-height:1.6;color:#334155;">
        Your garments from order <strong>${escapeHtml(order.orderNumber)}</strong> have been cleaned, pressed, inspected, and delivered right to your doorstep. Thank you for trusting <strong>Roadside Laundry</strong>!
      </p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:16px 0;">
        <thead>
          <tr>
            <th align="left" style="padding:8px 0;border-bottom:2px solid #e2e8f0;font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:#64748b;">Service</th>
            <th align="right" style="padding:8px 0;border-bottom:2px solid #e2e8f0;font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:#64748b;">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${itemRows}
        </tbody>
      </table>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px;font-size:13px;color:#475569;">
        <tr><td style="padding:4px 0;">Subtotal</td><td align="right">${money(order.subtotal)}</td></tr>
        ${order.expressFee > 0 ? `<tr><td style="padding:4px 0;color:#d97706;">Express 24h Fee</td><td align="right" style="color:#d97706;">+${money(order.expressFee)}</td></tr>` : ''}
        ${order.addonFee > 0 ? `<tr><td style="padding:4px 0;">Care Add-ons</td><td align="right">+${money(order.addonFee)}</td></tr>` : ''}
        ${order.discount > 0 ? `<tr><td style="padding:4px 0;color:#059669;">Promo (${escapeHtml(order.promoCode)})</td><td align="right" style="color:#059669;">-${money(order.discount)}</td></tr>` : ''}
        <tr><td style="padding:4px 0;">Tax</td><td align="right">${money(order.tax)}</td></tr>
        <tr>
          <td style="padding:12px 0 0;border-top:2px solid #e2e8f0;font-size:17px;font-weight:800;color:#0f172a;">Total Paid</td>
          <td align="right" style="padding:12px 0 0;border-top:2px solid #e2e8f0;font-size:17px;font-weight:800;color:#059669;">${money(order.total)}</td>
        </tr>
      </table>
      <div style="margin-top:22px;padding:14px 18px;border-radius:14px;background:#fef3c7;border:1px solid #fde68a;font-size:13px;color:#92400e;text-align:center;">
        You earned <strong>+${Number(order.rewardPointsEarned || 0)} Roadside Laundry reward points</strong> on this order!
      </div>
    `,
  });
};

const sendAndLog = async ({ to, recipientName, subject, type, orderNumber = '', html }) => {
  const from = process.env.MAIL_FROM || `Roadside Laundry <${process.env.SMTP_USER || 'no-reply@roadsidelaundry.com'}>`;
  try {
    const { transporter, provider } = await getTransporter();
    if (!transporter) {
      return await db.createEmailLog({
        to,
        recipientName,
        subject,
        type,
        orderNumber,
        status: 'preview',
        provider,
        html,
      });
    }

    const info = await transporter.sendMail({
      from,
      to,
      subject,
      html,
    });

    const previewUrl =
      provider === 'ethereal' ? nodemailer.getTestMessageUrl(info) || '' : '';

    const status = provider === 'smtp' ? 'sent' : 'preview';
    console.log(
      `📧 [${type}] → ${to} (${status})${previewUrl ? ` | Preview: ${previewUrl}` : ''}`
    );

    return await db.createEmailLog({
      to,
      recipientName,
      subject,
      type,
      orderNumber,
      status,
      provider,
      messageId: info.messageId || '',
      previewUrl,
      html,
    });
  } catch (err) {
    console.error(`❌ Email send failed [${type}] → ${to}:`, err.message);
    return await db.createEmailLog({
      to,
      recipientName,
      subject,
      type,
      orderNumber,
      status: 'failed',
      provider: cachedProvider || 'smtp',
      html,
      error: err.message,
    });
  }
};

export const sendWelcomeLoginEmail = async (user) => {
  const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
  const subject = `Welcome to Roadside Laundry, ${(user.name || 'Friend').split(' ')[0]}! ✨`;
  const html = buildWelcomeLoginHtml({ user, clientUrl });
  return sendAndLog({
    to: user.email,
    recipientName: user.name,
    subject,
    type: 'welcome_login',
    html,
  });
};

export const sendOrderCompletedEmail = async (order) => {
  if (!order?.userEmail) return null;
  const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
  const subject = `Thank you for choosing Roadside Laundry! Order ${order.orderNumber} delivered ✅`;
  const html = buildOrderCompletedHtml({ order, clientUrl });
  return sendAndLog({
    to: order.userEmail,
    recipientName: order.userName || '',
    subject,
    type: 'order_completed',
    orderNumber: order.orderNumber || '',
    html,
  });
};

export const sendTestEmail = async ({ to, recipientName = 'Admin' }) => {
  const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
  const html = wrapEmail({
    accentGradient: 'linear-gradient(135deg, #312e81 0%, #4f46e5 60%, #06b6d4 100%)',
    badgeText: 'SMTP Test Notification',
    title: 'Mail System Working!',
    subtitle: 'Your FreshFold email delivery pipeline is live and verified.',
    ctaLabel: 'Open Admin Console',
    ctaUrl: `${clientUrl}/admin`,
    bodyHtml: `
      <p style="margin:0;font-size:15px;line-height:1.6;color:#334155;">
        Hi <strong>${escapeHtml(recipientName)}</strong>, this test confirms that Roadside Laundry can generate, deliver, and log branded HTML emails in MongoDB.
      </p>
      <p style="margin:14px 0 0;font-size:13px;color:#64748b;">
        Active transport: <strong>${escapeHtml(getMailerStatus().mode)}</strong>
      </p>
    `,
  });
  return sendAndLog({
    to,
    recipientName,
    subject: 'Roadside Laundry Mail System — Test Email ✅',
    type: 'test',
    html,
  });
};

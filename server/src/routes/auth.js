import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db } from '../config/db.js';
import { protect, signToken } from '../middleware/auth.js';
import { sendWelcomeLoginEmail } from '../services/mailer.js';

const router = express.Router();

const AVATAR_COLORS = ['#0E7490', '#0891B2', '#4F46E5', '#059669', '#D97706', '#E11D48'];

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, phone } = req.body;
    if (!name?.trim() || !email?.trim() || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required.' });
    }
    const phoneDigits = String(phone || '').replace(/\D/g, '');
    if (phoneDigits.length < 10) {
      return res.status(400).json({ message: 'Please enter a valid 10-digit mobile / WhatsApp number.' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }
    const normalizedPhone = phoneDigits.length === 10 ? `+91${phoneDigits}` : `+${phoneDigits}`;
    const existing = await db.findUserByEmail(email);
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const avatarColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
    const user = await db.createUser({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password: hashedPassword,
      role: 'user',
      phone: normalizedPhone,
      avatarColor,
      rewardPoints: 50, // welcome bonus!
      addresses: [],
    });

    const token = signToken(user);
    // Send welcome email asynchronously without slowing down registration
    sendWelcomeLoginEmail(user).catch(() => {});
    res.status(201).json({ token, user });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ message: 'Could not create account.' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password, roleHint } = req.body;
    if (!email?.trim() || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }
    const found = await db.findUserByEmail(email);
    if (!found) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }
    if (!found.isActive) {
      return res.status(403).json({ message: 'This account has been suspended.' });
    }
    const match = await bcrypt.compare(password, found.password);
    if (!match) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }
    if (roleHint === 'admin' && found.role !== 'admin') {
      return res.status(403).json({ message: 'This account does not have admin access.' });
    }

    const user = { ...found };
    delete user.password;
    const token = signToken(user);
    // Send welcome email on every login (non-blocking)
    sendWelcomeLoginEmail(user).catch(() => {});
    res.json({ token, user });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ message: 'Could not sign in.' });
  }
});

// GET /api/auth/providers
router.get('/providers', (req, res) => {
  res.json({
    google: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
  });
});

// Helper: resolve server & client base URLs for OAuth redirects
const getClientUrl = () => (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, '');
const getGoogleCallbackUrl = (req) => {
  const explicit = process.env.GOOGLE_CALLBACK_URL;
  if (explicit) return explicit;
  const serverBase = (process.env.SERVER_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
  return `${serverBase}/api/auth/google/callback`;
};

// GET /api/auth/google — initiate real Google OAuth 2.0 redirect
router.get('/google', (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const clientUrl = getClientUrl();

  if (!clientId || !clientSecret) {
    return res.redirect(
      `${clientUrl}/login?oauth_error=${encodeURIComponent(
        'Google OAuth is not configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in server/.env.'
      )}`
    );
  }

  const state = jwt.sign(
    { purpose: 'google_oauth', nonce: Math.random().toString(36).slice(2) },
    process.env.JWT_SECRET || 'freshfold_dev_secret',
    { expiresIn: '10m' }
  );

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: getGoogleCallbackUrl(req),
    response_type: 'code',
    scope: 'openid email profile',
    access_type: 'online',
    prompt: 'select_account',
    state,
  });

  return res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
});

// GET /api/auth/google/callback — verify code, upsert Atlas user, issue JWT
router.get('/google/callback', async (req, res) => {
  const clientUrl = getClientUrl();
  const { code, state, error } = req.query;

  if (error) {
    return res.redirect(
      `${clientUrl}/login?oauth_error=${encodeURIComponent('Google sign-in was cancelled.')}`
    );
  }
  if (!code || !state) {
    return res.redirect(
      `${clientUrl}/login?oauth_error=${encodeURIComponent('Missing Google authorization response.')}`
    );
  }

  try {
    const decoded = jwt.verify(String(state), process.env.JWT_SECRET || 'freshfold_dev_secret');
    if (decoded.purpose !== 'google_oauth') throw new Error('Invalid OAuth state');

    // 1. Exchange authorization code for access token
    const tokenResp = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: String(code),
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        redirect_uri: getGoogleCallbackUrl(req),
        grant_type: 'authorization_code',
      }),
    });
    const tokenData = await tokenResp.json();
    if (!tokenResp.ok || !tokenData.access_token) {
      console.error('Google token exchange failed:', tokenData);
      return res.redirect(
        `${clientUrl}/login?oauth_error=${encodeURIComponent('Google token verification failed.')}`
      );
    }

    // 2. Fetch verified Google profile
    const profileResp = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const profile = await profileResp.json();
    if (!profileResp.ok || !profile.email) {
      return res.redirect(
        `${clientUrl}/login?oauth_error=${encodeURIComponent('Could not read email from Google account.')}`
      );
    }

    const email = String(profile.email).trim().toLowerCase();
    let user = await db.findUserByEmail(email);
    let isNew = false;

    if (!user) {
      isNew = true;
      user = await db.createUser({
        name: (profile.name || email.split('@')[0]).trim(),
        email,
        role: 'user',
        authProvider: 'google',
        providerId: String(profile.sub || ''),
        avatarColor: '#EA4335',
        rewardPoints: 50,
        addresses: [],
      });
    } else {
      if (!user.isActive) {
        return res.redirect(
          `${clientUrl}/login?oauth_error=${encodeURIComponent('This account has been suspended.')}`
        );
      }
      user = { ...user };
      delete user.password;
      if (!user.providerId && profile.sub) {
        await db.updateUser(user._id, { providerId: String(profile.sub) });
      }
    }

    const appToken = signToken(user);
    sendWelcomeLoginEmail(user).catch(() => {});

    return res.redirect(
      `${clientUrl}/login?token=${encodeURIComponent(appToken)}&provider=google&new=${isNew ? '1' : '0'}`
    );
  } catch (err) {
    console.error('Google OAuth callback error:', err);
    return res.redirect(
      `${clientUrl}/login?oauth_error=${encodeURIComponent('Google sign-in failed. Please try again.')}`
    );
  }
});

// POST /api/auth/social (Google fallback when OAuth keys aren't configured)
router.post('/social', async (req, res) => {
  try {
    const { provider, email, name, providerId } = req.body;
    if (provider !== 'google') {
      return res.status(400).json({ message: 'Only Google sign-in is supported.' });
    }
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }

    let user = await db.findUserByEmail(cleanEmail);
    let isNew = false;

    if (!user) {
      isNew = true;
      const fallbackName = cleanEmail.split('@')[0].replace(/[._-]+/g, ' ');
      const displayName = (name?.trim() || fallbackName).replace(/\b\w/g, (c) => c.toUpperCase());

      user = await db.createUser({
        name: displayName,
        email: cleanEmail,
        role: 'user',
        authProvider: 'google',
        providerId: providerId || `google_${Date.now()}`,
        avatarColor: '#EA4335',
        rewardPoints: 50,
        addresses: [],
      });
    } else {
      if (!user.isActive) {
        return res.status(403).json({ message: 'This account has been suspended.' });
      }
      user = { ...user };
      delete user.password;
      // Record provider link if not set
      if (user.authProvider === 'local' || !user.authProvider) {
        await db.updateUser(user._id, {
          providerId: user.providerId || providerId || `${provider}_${Date.now()}`,
        });
      }
    }

    const token = signToken(user);
    sendWelcomeLoginEmail(user).catch(() => {});
    res.status(isNew ? 201 : 200).json({ token, user, isNew, provider });
  } catch (err) {
    console.error('Social login error:', err);
    res.status(500).json({ message: 'Could not complete social sign-in.' });
  }
});

// GET /api/auth/me
router.get('/me', protect, async (req, res) => {
  res.json({ user: req.user });
});

// PATCH /api/auth/phone — save compulsory mobile / WhatsApp number (for Google sign-ins)
router.patch('/phone', protect, async (req, res) => {
  try {
    const digits = String(req.body?.phone || '').replace(/\D/g, '');
    if (digits.length < 10) {
      return res.status(400).json({ message: 'Please enter a valid 10-digit mobile / WhatsApp number.' });
    }
    const normalizedPhone = digits.length === 10 ? `+91${digits}` : `+${digits}`;
    const updated = await db.updateUser(req.user._id, { phone: normalizedPhone });
    res.json({ user: updated });
  } catch (err) {
    console.error('Phone update error:', err);
    res.status(500).json({ message: 'Failed to save phone number.' });
  }
});

// PATCH /api/auth/profile
router.patch('/profile', protect, async (req, res) => {
  try {
    const { name, phone, preferences } = req.body;
    const updates = {};
    if (name?.trim()) updates.name = name.trim();
    if (typeof phone === 'string') updates.phone = phone.trim();
    if (preferences && typeof preferences === 'object') {
      updates.preferences = {
        detergent: preferences.detergent || req.user.preferences?.detergent || 'Fresh Ocean',
        starch: preferences.starch || req.user.preferences?.starch || 'Light',
        foldStyle: preferences.foldStyle || req.user.preferences?.foldStyle || 'Standard',
      };
    }
    const updated = await db.updateUser(req.user._id, updates);
    res.json({ user: updated });
  } catch (err) {
    console.error('Profile update error:', err);
    res.status(500).json({ message: 'Failed to update profile.' });
  }
});

// POST /api/auth/addresses
router.post('/addresses', protect, async (req, res) => {
  try {
    const { label, street, city, zip, instructions, isDefault } = req.body;
    if (!label?.trim() || !street?.trim() || !city?.trim() || !zip?.trim()) {
      return res.status(400).json({ message: 'Label, street, city, and ZIP are required.' });
    }
    const existing = Array.isArray(req.user.addresses) ? [...req.user.addresses] : [];
    const makeDefault = Boolean(isDefault) || existing.length === 0;
    const normalized = makeDefault ? existing.map((a) => ({ ...a, isDefault: false })) : existing;
    normalized.push({
      label: label.trim(),
      street: street.trim(),
      city: city.trim(),
      zip: zip.trim(),
      instructions: instructions?.trim() || '',
      isDefault: makeDefault,
    });
    const updated = await db.updateUser(req.user._id, { addresses: normalized });
    res.status(201).json({ user: updated });
  } catch (err) {
    console.error('Add address error:', err);
    res.status(500).json({ message: 'Failed to add address.' });
  }
});

// PATCH /api/auth/addresses/:addressId/default
router.patch('/addresses/:addressId/default', protect, async (req, res) => {
  const { addressId } = req.params;
  const addresses = (req.user.addresses || []).map((a) => ({
    ...a,
    isDefault: String(a._id) === String(addressId),
  }));
  const updated = await db.updateUser(req.user._id, { addresses });
  res.json({ user: updated });
});

// DELETE /api/auth/addresses/:addressId
router.delete('/addresses/:addressId', protect, async (req, res) => {
  const { addressId } = req.params;
  let addresses = (req.user.addresses || []).filter((a) => String(a._id) !== String(addressId));
  if (addresses.length > 0 && !addresses.some((a) => a.isDefault)) {
    addresses = addresses.map((a, idx) => ({ ...a, isDefault: idx === 0 }));
  }
  const updated = await db.updateUser(req.user._id, { addresses });
  res.json({ user: updated });
});

export default router;

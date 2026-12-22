import express from 'express';
import bcrypt from 'bcryptjs';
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
    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }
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
      phone: phone?.trim() || '',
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
    facebook: Boolean(process.env.FACEBOOK_APP_ID && process.env.FACEBOOK_APP_SECRET),
    instagram: Boolean(process.env.INSTAGRAM_CLIENT_ID && process.env.INSTAGRAM_CLIENT_SECRET),
  });
});

// POST /api/auth/social (Google / Facebook / Instagram sign-in)
router.post('/social', async (req, res) => {
  try {
    const { provider, email, name, providerId } = req.body;
    const validProviders = ['google', 'facebook', 'instagram'];
    if (!validProviders.includes(provider)) {
      return res.status(400).json({ message: 'Unsupported social login provider.' });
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
      const avatarColor =
        provider === 'google' ? '#EA4335' : provider === 'facebook' ? '#1877F2' : '#E1306C';

      user = await db.createUser({
        name: displayName,
        email: cleanEmail,
        role: 'user',
        authProvider: provider,
        providerId: providerId || `${provider}_${Date.now()}`,
        avatarColor,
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

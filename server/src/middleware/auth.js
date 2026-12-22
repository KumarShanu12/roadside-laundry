import jwt from 'jsonwebtoken';
import { db } from '../config/db.js';

export const signToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET || 'freshfold_dev_secret', {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

export const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) {
      return res.status(401).json({ message: 'Please sign in to continue.' });
    }
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'freshfold_dev_secret');
    const user = await db.findUserById(decoded.id);
    if (!user) {
      return res.status(401).json({ message: 'Account no longer exists.' });
    }
    if (!user.isActive) {
      return res.status(403).json({ message: 'This account has been suspended. Contact support.' });
    }
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ message: 'Session expired or invalid. Please sign in again.' });
  }
};

export const adminOnly = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Admin privileges required.' });
  }
  next();
};

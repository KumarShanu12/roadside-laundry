import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { buildSeedData } from '../seedData.js';
import { User } from '../models/User.js';
import { Service } from '../models/Service.js';
import { Order } from '../models/Order.js';
import { PromoCode } from '../models/PromoCode.js';
import { EmailLog } from '../models/EmailLog.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MONGO_DATA_DIR = path.join(__dirname, '../../data/mongodb');

let dbMode = 'uninitialized';
let activeMongoUri = '';
let embeddedMongod = null;

const ensureMongoSeeded = async () => {
  const userCount = await User.countDocuments();
  if (userCount > 0) return;

  console.log('🌱 Empty MongoDB detected — seeding FreshFold collections...');
  const seed = await buildSeedData();
  const idMap = {};

  for (const u of seed.users) {
    const { _id, addresses = [], ...rest } = u;
    const cleanAddresses = addresses.map(({ _id: _addrId, ...addrRest }) => addrRest);
    const created = await User.create({ ...rest, addresses: cleanAddresses });
    idMap[_id] = created._id;
  }

  for (const s of seed.services) {
    const { _id, ...rest } = s;
    await Service.create(rest);
  }

  for (const p of seed.promoCodes) {
    const { _id, ...rest } = p;
    await PromoCode.create(rest);
  }

  for (const o of seed.orders) {
    const { _id, user, ...rest } = o;
    await Order.create({ ...rest, user: idMap[user] });
  }

  console.log('✅ Seeded MongoDB collections: users, services, promocodes, orders.');
};

const isLocalUri = (uri) =>
  /^mongodb:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/.test(String(uri || ''));

const startEmbeddedMongod = async () => {
  await fs.mkdir(MONGO_DATA_DIR, { recursive: true });
  console.log(`🗄️  Starting local persistent MongoDB (WiredTiger) at ${MONGO_DATA_DIR}...`);

  embeddedMongod = await MongoMemoryServer.create({
    instance: {
      dbName: 'freshfold',
      dbPath: MONGO_DATA_DIR,
      storageEngine: 'wiredTiger',
      port: 27017,
    },
  }).catch(async () => {
    // Fallback to an ephemeral free port if 27017 is unavailable
    return MongoMemoryServer.create({
      instance: {
        dbName: 'freshfold',
        dbPath: MONGO_DATA_DIR,
        storageEngine: 'wiredTiger',
      },
    });
  });

  const uri = embeddedMongod.getUri('freshfold');
  return uri;
};

export const connectDatabase = async () => {
  const configuredUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/freshfold';
  const useEmbeddedIfMissing = process.env.USE_EMBEDDED_MONGODB !== 'false';

  try {
    await mongoose.connect(configuredUri, { serverSelectionTimeoutMS: 10000 });
    dbMode = 'mongodb';
    activeMongoUri = configuredUri;
    await ensureMongoSeeded();
    console.log(`✅ Connected to MongoDB (${configuredUri.replace(/\/\/.*@/, '//***@')})`);
    return;
  } catch (err) {
    if (!useEmbeddedIfMissing || !isLocalUri(configuredUri)) {
      throw new Error(`Could not connect to MongoDB at MONGO_URI: ${err.message}`);
    }
    console.log(
      `ℹ️  No external mongod detected on ${configuredUri}. Booting embedded persistent MongoDB...`
    );
  }

  const embeddedUri = await startEmbeddedMongod();
  await mongoose.connect(embeddedUri, { serverSelectionTimeoutMS: 10000 });
  dbMode = 'mongodb';
  activeMongoUri = embeddedUri;
  await ensureMongoSeeded();
  console.log(`✅ Connected to real persistent MongoDB (${embeddedUri})`);
};

export const closeDatabase = async () => {
  try {
    await mongoose.disconnect();
  } catch {
    // ignore
  }
  if (embeddedMongod) {
    await embeddedMongod.stop({ doCleanup: false, force: false });
    embeddedMongod = null;
  }
};

export const getDbMode = () => dbMode;

export const getDbInfo = async () => {
  const isConnected = mongoose.connection.readyState === 1;
  let collections = {};
  if (isConnected) {
    const [users, services, orders, promoCodes, emailLogs] = await Promise.all([
      User.countDocuments(),
      Service.countDocuments(),
      Order.countDocuments(),
      PromoCode.countDocuments(),
      EmailLog.countDocuments(),
    ]);
    collections = { users, services, orders, promoCodes, emailLogs };
  }
  return {
    dbMode,
    connected: isConnected,
    engine: embeddedMongod ? 'local-persistent-mongod (WiredTiger)' : 'external-mongodb',
    database: mongoose.connection.name || 'freshfold',
    host: activeMongoUri ? activeMongoUri.replace(/\/\/.*@/, '//***@') : null,
    dataDir: embeddedMongod ? MONGO_DATA_DIR : null,
    collections,
  };
};

// Serialize Mongoose documents cleanly so all ObjectIds & Dates become strings
const plain = (doc) => {
  if (!doc) return null;
  return JSON.parse(JSON.stringify(doc));
};

const stripPassword = (doc) => {
  if (!doc) return null;
  const copy = plain(doc);
  delete copy.password;
  return copy;
};

export const db = {
  // ---------- USERS ----------
  async findUserByEmail(email) {
    const normalized = String(email || '').trim().toLowerCase();
    return plain(await User.findOne({ email: normalized }));
  },

  async findUserById(id, { includePassword = false } = {}) {
    if (!mongoose.isValidObjectId(id)) return null;
    const found = await User.findById(id);
    return includePassword ? plain(found) : stripPassword(found);
  },

  async listUsers() {
    const rows = await User.find().sort({ createdAt: -1 });
    return rows.map(stripPassword);
  },

  async createUser(data) {
    const created = await User.create(data);
    return stripPassword(created);
  },

  async updateUser(id, updates) {
    if (!mongoose.isValidObjectId(id)) return null;
    const updated = await User.findByIdAndUpdate(id, updates, { new: true, runValidators: true });
    return stripPassword(updated);
  },

  // ---------- SERVICES ----------
  async listServices({ onlyActive = false } = {}) {
    const filter = onlyActive ? { isActive: true } : {};
    const rows = await Service.find(filter).sort({ popular: -1, createdAt: 1 });
    return rows.map(plain);
  },

  async findServiceById(id) {
    if (!mongoose.isValidObjectId(id)) return null;
    return plain(await Service.findById(id));
  },

  async createService(data) {
    return plain(await Service.create(data));
  },

  async updateService(id, updates) {
    if (!mongoose.isValidObjectId(id)) return null;
    return plain(await Service.findByIdAndUpdate(id, updates, { new: true, runValidators: true }));
  },

  async deleteService(id) {
    if (!mongoose.isValidObjectId(id)) return false;
    return Boolean(await Service.findByIdAndDelete(id));
  },

  // ---------- ORDERS ----------
  async listOrders({ userId = null } = {}) {
    const filter = userId ? { user: userId } : {};
    const rows = await Order.find(filter).sort({ createdAt: -1 });
    return rows.map(plain);
  },

  async findOrderById(id) {
    if (!mongoose.isValidObjectId(id)) return null;
    return plain(await Order.findById(id));
  },

  async createOrder(data) {
    return plain(await Order.create(data));
  },

  async updateOrder(id, updates) {
    if (!mongoose.isValidObjectId(id)) return null;
    return plain(await Order.findByIdAndUpdate(id, updates, { new: true, runValidators: true }));
  },

  async deleteOrder(id) {
    if (!mongoose.isValidObjectId(id)) return false;
    return Boolean(await Order.findByIdAndDelete(id));
  },

  // ---------- PROMO CODES ----------
  async listPromoCodes() {
    const rows = await PromoCode.find().sort({ createdAt: -1 });
    return rows.map(plain);
  },

  async findPromoByCode(code) {
    const upper = String(code || '').trim().toUpperCase();
    return plain(await PromoCode.findOne({ code: upper }));
  },

  async createPromo(data) {
    return plain(await PromoCode.create({ ...data, code: data.code.toUpperCase() }));
  },

  async updatePromo(id, updates) {
    if (!mongoose.isValidObjectId(id)) return null;
    return plain(await PromoCode.findByIdAndUpdate(id, updates, { new: true, runValidators: true }));
  },

  async deletePromo(id) {
    if (!mongoose.isValidObjectId(id)) return false;
    return Boolean(await PromoCode.findByIdAndDelete(id));
  },

  // ---------- EMAIL LOGS ----------
  async createEmailLog(data) {
    return plain(await EmailLog.create(data));
  },

  async listEmailLogs({ limit = 60 } = {}) {
    const rows = await EmailLog.find().sort({ createdAt: -1 }).limit(limit);
    return rows.map(plain);
  },

  async deleteEmailLog(id) {
    if (!mongoose.isValidObjectId(id)) return false;
    return Boolean(await EmailLog.findByIdAndDelete(id));
  },

  // ---------- RESET / SEED ----------
  async reseed() {
    await Promise.all([
      User.deleteMany({}),
      Service.deleteMany({}),
      Order.deleteMany({}),
      PromoCode.deleteMany({}),
    ]);
    await ensureMongoSeeded();
  },
};

# FreshFold — MERN Laundry Management System

A full-stack **MERN** (MongoDB, Express, React, Node.js) laundry & garment care platform featuring **User & Admin Login**, an interactive pricing estimator, live 7-stage order tracking, analytics charts, and tactile animated UI buttons.

## Demo Credentials

| Role | Email | Password |
| :--- | :--- | :--- |
| **Customer** | `maya@freshfold.com` | `user123` |
| **Admin** | `admin@freshfold.com` | `admin123` |

> Tip: The Sign In screen also provides **one-click Demo Customer / Demo Admin** buttons.

## Active Promo Codes (Seeded)
- `FRESH20` — 20% off orders over $25
- `FIRST10` — $10 off orders over $20
- `ECO15` — 15% off orders over $15

## Quick Start

```bash
# 1. Install dependencies (server + client)
npm run install:all

# 2. Run both backend (port 5001) and frontend (port 5173)
npm run dev
```

Open **http://localhost:5173** in your browser.

## MongoDB Configuration

FreshFold uses **real MongoDB via Mongoose** (`User`, `Service`, `Order`, `PromoCode` collections) — there is no JSON mock fallback.

- Default `MONGO_URI` in `server/.env`: `mongodb://127.0.0.1:27017/freshfold`
- **External / Atlas MongoDB:** Replace `MONGO_URI` with your MongoDB Atlas (`mongodb+srv://...`) or local `mongod` URI and set `USE_EMBEDDED_MONGODB=false`.
- **Zero-setup local MongoDB:** If no external `mongod` is running locally, the server automatically starts a real embedded `mongod` process (via `mongodb-memory-server`) using the **WiredTiger** storage engine persisted on disk at `server/data/mongodb`. All reads and writes go through Mongoose and survive restarts.
- Check live MongoDB status and collection counts anytime at **http://localhost:5001/api/health**.
- Reseed sample collections anytime with `npm run seed`.

## Tech Stack
- **Frontend**: React 18, Vite, Tailwind CSS v4, Framer Motion, Recharts, Lucide Icons, canvas-confetti, react-hot-toast, Axios
- **Backend**: Node.js, Express 4, Mongoose 8 (MongoDB), JWT Auth, bcryptjs, CORS, dotenv, morgan

## Key Features
- **Landing Page**: Animated hero with live tracking card preview, interactive category estimator, Express 24h toggle, copyable promo strip, 4-step workflow & testimonials
- **Auth System**: Split-screen Login / Sign Up with animated Customer / Admin switcher, JWT persistence, protected routes, bcrypt password hashing
- **Customer Portal (`/dashboard`)**: KPI overview, live 7-stage order tracker, quick-book bundles, interactive cart & pickup scheduler, promo validation, confetti order confirmation, digital receipt modal, reorder & cancel actions, saved addresses, laundry care preferences, light/dark theme toggle
- **Admin Console (`/admin`)**: Revenue & category Recharts dashboards, order status pipeline donut chart, live order queue with one-click status advancement, driver assignment, payment management, full Services CRUD, Customer account status toggles, Promo Codes CRUD

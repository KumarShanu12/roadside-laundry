# Roadside Laundry — Technical System Design & Architecture

A complete engineering blueprint of the **Roadside Laundry** full-stack MERN platform (MongoDB Atlas, Express 4, React 18, Node.js).

---

## 1. High-Level System Architecture

```mermaid
flowchart LR
    User["Customer / Admin Browser<br/>(EN • हिं • भोज)"]
    Geo["OpenStreetMap Nominatim<br/>(Reverse Geocoding)"]
    Google["Google OAuth 2.0<br/>(accounts.google.com)"]
    Rzp["Razorpay PG / UPI QR<br/>(GPay • PhonePe • Paytm)"]
    WA["WhatsApp Cloud / Twilio<br/>(+91 7541874701)"]
    SMTP["Nodemailer SMTP / Ethereal<br/>(Welcome & Thank-You Mail)"]

    subgraph Server["Node.js + Express API (Single-Port Production)"]
        SPA["Static React Build (client/dist)<br/>Code-Split Vite Bundles"]
        Auth["Auth & RBAC Middleware<br/>(JWT + bcrypt + Compulsory +91 Phone)"]
        Routes["REST API Routes<br/>/auth • /services • /orders<br/>/promos • /payments • /chat • /admin"]
        Cron["IST Scheduler<br/>(Every Saturday 9:00 AM IST)"]
    end

    DB[("MongoDB Atlas<br/>db: freshfold")]

    User <-->|"HTTPS / JSON + JWT"| SPA
    User <-->|"HTTPS / REST"| Routes
    User -.->|"GPS → Address"| Geo
    Routes <--> Auth
    Auth <--> DB
    Routes <--> DB
    Routes <-->|"OAuth Code + Profile"| Google
    Routes <-->|"Orders + HMAC Webhook"| Rzp
    Routes -->|"Welcome / Delivered"| SMTP
    Cron -->|"Weekly Blast"| WA
    Cron --> DB
```

---

## 2. Database Entity-Relationship (MongoDB Atlas)

```mermaid
erDiagram
    USERS ||--o{ ORDERS : places
    USERS ||--o{ CHAT_MESSAGES : sends
    USERS ||--o{ WHATSAPP_LOGS : receives
    ORDERS ||--o{ EMAIL_LOGS : triggers

    USERS {
        ObjectId _id PK
        string name
        string email UK
        string password "optional for Google"
        enum authProvider "local | google"
        string providerId
        enum role "user | admin"
        string phone "compulsory +91..."
        array addresses "embedded subdocs"
        object preferences "detergent, starch, foldStyle"
        number rewardPoints
        boolean isActive
    }

    SERVICES {
        ObjectId _id PK
        string name
        enum category
        string description
        number price "base price (×85 → ₹ INR)"
        enum unit "kg | item | set"
        number turnaroundHours
        boolean popular
        boolean isActive
    }

    ORDERS {
        ObjectId _id PK
        string orderNumber UK
        ObjectId user FK
        array items "snapshot prices"
        object pickupAddress
        string pickupDate
        string pickupSlot
        boolean express
        object addons
        string promoCode
        number total
        enum status "7-stage pipeline + cancelled"
        array statusHistory
        enum paymentMethod "Card | UPI | Cash on Delivery"
        enum paymentStatus "pending | paid | refunded"
        string paymentProvider "razorpay | upi | cod"
        string paymentRef "UTR or Razorpay ID"
        string assignedDriver
    }

    PROMO_CODES {
        ObjectId _id PK
        string code UK
        enum discountType "percent | fixed"
        number value
        number minOrder
        number maxDiscount
        number usageCount
        boolean isActive
    }

    EMAIL_LOGS {
        ObjectId _id PK
        string to
        enum type "welcome_login | order_completed | test"
        enum status "sent | preview | failed"
        string previewUrl
        string html
    }

    WHATSAPP_LOGS {
        ObjectId _id PK
        ObjectId user FK
        string phone
        enum type "saturday_reminder | manual_blast"
        enum status "sent | queued | failed"
        string waLink
    }

    CHAT_MESSAGES {
        ObjectId _id PK
        string sessionId
        ObjectId user FK
        enum sender "user | bot"
        string text
        string whatsappUrl
        string engine
    }
```

---

## 3. Payment Auto-Detection Flow (Razorpay Webhook + Polling)

```mermaid
sequenceDiagram
    participant C as Customer (React)
    participant API as Express /api/payments
    participant DB as MongoDB Atlas
    participant RZP as Razorpay / Bank

    C->>API: POST /api/orders (status: placed, paymentStatus: pending)
    API->>DB: Insert Order (server-side price/tax/promo calc)
    C->>API: POST /api/payments/create-intent { orderId }
    API-->>C: Razorpay orderId OR direct upi://pay QR URI
    loop Every 2.5s while modal open
        C->>API: GET /api/payments/status/:orderId
        API->>DB: Read paymentStatus
        API-->>C: { paymentStatus }
    end
    Note over RZP,API: Automatic Mode (Razorpay Keys Configured)
    RZP->>API: POST /api/payments/webhook (HMAC-SHA256 signed)
    API->>API: timingSafeEqual(signature)
    API->>DB: Update paymentStatus = "paid", paymentRef = pay_xxx
    C->>API: Next poll returns paymentStatus: "paid"
    C-->>C: Confetti + "Payment Confirmed!" ✅
```

> **Direct UPI Note:** Personal VPAs (e.g. `7541874701@ybl`) do not emit bank webhooks per NPCI rules. In `upi-direct` mode, payment flips to `paid` when either the customer submits their **12-digit UTR** OR the **Admin marks the order Paid** in `/admin` (which the customer's open polling modal picks up within 2.5s!).

---

## 4. Google OAuth 2.0 & Compulsory Phone Flow

```mermaid
sequenceDiagram
    participant U as User Browser
    participant API as Express /api/auth
    participant G as Google OAuth
    participant DB as MongoDB Atlas

    U->>API: GET /api/auth/google
    API-->>U: 302 → accounts.google.com (signed CSRF state JWT)
    U->>G: User selects Gmail account
    G-->>U: 302 → /api/auth/google/callback?code=...&state=...
    API->>API: Verify CSRF state JWT
    API->>G: POST /token (exchange code) + GET /userinfo
    API->>DB: Find or create User (authProvider: "google", +50 pts)
    API-->>U: 302 → /login?token=<JWT>&provider=google
    U->>API: GET /api/auth/me (check phone)
    alt phone missing (< 10 digits)
        U-->>U: Non-dismissible PhoneRequiredModal (+91)
        U->>API: PATCH /api/auth/phone
        API->>DB: Save normalized +91 phone
    end
```

---

## 5. Complete API Surface

| Group | Method & Path | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| **Health** | `GET /api/health` | Public | DB status & collection counts |
| **Auth** | `POST /api/auth/register` | Public | Signup (requires 10-digit phone) |
| **Auth** | `POST /api/auth/login` | Public | Email/password login + Welcome email |
| **Auth** | `GET /api/auth/google` & `/callback` | Public | Live Google OAuth 2.0 flow |
| **Auth** | `PATCH /api/auth/phone` | User | Compulsory `+91` phone save |
| **Auth** | `PATCH /api/auth/profile` & `/addresses` | User | Preferences & saved addresses |
| **Services** | `GET /api/services` | Public | Active catalog (Admin CRUD via POST/PUT/DELETE) |
| **Orders** | `POST /api/orders` | User | Server-validated order creation |
| **Orders** | `PATCH /api/orders/:id/status` | Admin | 7-stage pipeline + Thank-You email on `delivered` |
| **Payments** | `GET /api/payments/config` | Public | Active mode (`razorpay` vs `upi-direct`) |
| **Payments** | `POST /api/payments/create-intent` | User | Create Razorpay order or UPI QR URI |
| **Payments** | `GET /api/payments/status/:orderId` | User | Live polling endpoint (every 2.5s) |
| **Payments** | `POST /api/payments/webhook` | HMAC | Razorpay auto-capture webhook |
| **Payments** | `POST /api/payments/verify` | User | Verify Razorpay signature or UPI UTR |
| **Chat** | `POST /api/chat` & `GET/DELETE /history` | Optional | Live Atlas quote engine / Gemini / OpenAI + WhatsApp link |
| **Admin** | `GET /api/admin/stats` & `/customers` | Admin | Aggregated KPIs & revenue charts |
| **Admin** | `GET/POST/DELETE /api/admin/emails` | Admin | Email delivery logs & test sender |
| **Admin** | `GET /api/admin/whatsapp` & `POST /send-now` | Admin | Saturday 9 AM IST WhatsApp scheduler & logs |

---

## 6. Performance, SEO & Security Posture

- **Performance:** Route-level `React.lazy` code splitting (`143 kB` gzip landing bundle; Recharts isolated to `/admin` chunk), GPU-only CSS SVG washing animation (`transform`/`opacity` + `prefers-reduced-motion`).
- **SEO:** Full `<meta>` tags, canonical URL, Open Graph, Twitter Card, `robots.txt`, `sitemap.xml`, SVG favicon, JSON-LD `DryCleaningOrLaundry` schema, and dynamic `noindex` on `/dashboard` & `/admin`.
- **Security Implemented:** `bcryptjs` password hashing, signed JWT auth & role guards (`protect`, `adminOnly`), CSRF-signed OAuth `state`, server-side order pricing/tax/promo calculation, `crypto.timingSafeEqual` webhook signature verification, rawBody preservation.
- **Recommended Next Hardening (Before Scale):** Add `helmet`, `express-rate-limit`, `zod` input validation, `httpOnly` refresh cookies, Redis/BullMQ for scheduled jobs across multiple instances, and automated Supertest + Playwright CI checks.

# Multi-Tenant SaaS ERP & POS System

A modern, production-ready **Multi-Tenant SaaS ERP & Point of Sale** system built with the MERN stack.

Multiple independent businesses can sign up, manage branches, inventory, suppliers, run a fast retail POS, track expenses, and view real-time profit/loss analytics — with strict tenant isolation.

---

## Tech Stack

| Layer | Technologies |
|-------|-------------|
| **Frontend** | React 18 (Vite), Tailwind CSS, React Router v6, Axios, TanStack Query, Lucide Icons, Recharts, react-hot-toast |
| **Backend** | Node.js, Express.js, MongoDB + Mongoose, JWT (access + refresh), bcryptjs, express-validator, helmet, cors, express-rate-limit |
| **Architecture** | Multi-tenant (shared DB, `tenantId` on every business document), MVC backend, feature-based frontend |

---

## Features

- **Strict multi-tenancy** — every query scoped by JWT `tenantId`; client-supplied tenant IDs are rejected
- **RBAC** — Owner / Admin / Manager / Cashier with role-gated routes and UI
- **Branch management** — multi-outlet support with branch switcher
- **Products & inventory** — SKU/barcode, branch-wise stock, low-stock alerts, stock adjustment audit log
- **High-speed POS** — product grid, category filters, live cart, discounts, multi-tender (cash/card/split/credit), hold cart, printable receipt, keyboard shortcuts (F2/F4)
- **Purchase orders** — create PO → receive stock (atomic inventory increment)
- **Customers & credit (Khata)** — profiles, purchase history, credit limit / balance
- **Expenses & P&L** — categorized expenses, date-range profit & loss with COGS
- **Executive dashboard** — KPIs, revenue vs expense chart, top products, recent transactions

---

## Project Structure

```
├── backend/
│   ├── config/          # DB connection
│   ├── models/          # 11 Mongoose schemas
│   ├── middleware/      # auth, tenantScope, RBAC, rate limiter, error handler
│   ├── controllers/     # Business logic
│   ├── routes/          # Express routers
│   ├── validators/      # express-validator rules
│   ├── utils/           # tokens, AppError, asyncHandler, slugify
│   ├── seeder/          # Demo data seed script
│   ├── app.js
│   └── server.js
│
├── frontend/
│   ├── src/
│   │   ├── components/  # UI primitives + layout (Sidebar, Topbar)
│   │   ├── context/     # AuthContext, BranchContext
│   │   ├── pages/       # All feature pages
│   │   ├── services/    # Axios instance with token refresh
│   │   ├── hooks/
│   │   └── utils/       # formatCurrency, formatDate, etc.
│   └── ...
│
└── README.md
```

---

## Local Development

### Prerequisites

- Node.js 18+
- MongoDB (local or [Atlas](https://www.mongodb.com/atlas) free tier)

### 1. Backend

```bash
cd backend
cp .env.example .env
```

Edit `.env`:

```env
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb://localhost:27017/saas_erp_pos
# Or Atlas:
# MONGODB_URI=mongodb+srv://USER:PASS@cluster0.xxxxx.mongodb.net/saas_erp_pos?retryWrites=true&w=majority

JWT_ACCESS_SECRET=change_me_to_a_long_random_string_32chars
JWT_REFRESH_SECRET=change_me_to_another_long_random_string
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
FRONTEND_URL=http://localhost:5173
```

```bash
npm install
npm run dev          # starts on http://localhost:5000
```

### 2. Seed demo data

```bash
cd backend
npm run seed
```

**Demo logins** (password for all: `password123`):

| Role    | Email                  |
|---------|------------------------|
| Owner   | owner@demostore.com    |
| Manager | manager@demostore.com  |
| Cashier | cashier@demostore.com  |

Demo includes: 1 tenant, 2 branches, 3 users, 5 categories, 20 products, 2 suppliers, 4 customers, ~14 days of sales, and sample expenses.

### 3. Frontend

```bash
cd frontend
cp .env.example .env
```

```env
VITE_API_URL=http://localhost:5000/api
```

```bash
npm install
npm run dev          # starts on http://localhost:5173
```

Open **http://localhost:5173** → log in with a demo account, or register a new business.

---

## Deployment

### MongoDB Atlas

1. Create a free cluster at [mongodb.com/atlas](https://www.mongodb.com/atlas)
2. Database → Connect → Drivers → copy the connection string
3. Network Access → add `0.0.0.0/0` (or your server IPs)
4. Use the URI as `MONGODB_URI` in backend env

### Backend → Render

1. Push the repo to GitHub
2. [Render](https://render.com) → New → Web Service → connect repo
3. Settings:
   - **Root Directory:** `backend`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Environment:** add all vars from `.env.example` (use strong JWT secrets; set `NODE_ENV=production`; set `FRONTEND_URL` to your Vercel URL)
4. Deploy. Note the service URL (e.g. `https://your-api.onrender.com`)

### Frontend → Vercel

1. [Vercel](https://vercel.com) → New Project → import repo
2. Settings:
   - **Root Directory:** `frontend`
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
   - **Environment Variable:** `VITE_API_URL` = `https://your-api.onrender.com/api`
3. Deploy

### Post-deploy checklist

- [ ] Backend health: `GET https://your-api.onrender.com/health`
- [ ] CORS: `FRONTEND_URL` matches the Vercel domain exactly
- [ ] Run seed against production DB if you want demo data:  
      `MONGODB_URI=... node seeder/seed.js` (from `backend/`)
- [ ] Register a real business via `/register` and verify POS checkout

---

## API Overview

| Area | Key Endpoints |
|------|---------------|
| Auth | `POST /api/auth/register` `login` `refresh` `logout` · `GET /me` · `PATCH /switch-branch` |
| Branches | `GET/POST /api/branches` · `GET/PUT/DELETE /:id` |
| Categories | `GET/POST /api/categories` · `GET/PUT/DELETE /:id` |
| Products | `GET/POST /api/products` · `PUT/DELETE /:id` · `POST /:id/adjust-stock` · `GET /:id/stock-movements` |
| Suppliers | `GET/POST /api/suppliers` · `GET/PUT/DELETE /:id` |
| Purchase Orders | `GET/POST /api/purchase-orders` · `POST /:id/receive` · `PATCH /:id/cancel` |
| Customers | `GET/POST /api/customers` · `GET/PUT/DELETE /:id` · `GET /:id/sales` |
| Sales | `GET/POST /api/sales` · `GET /held` · `GET /:id` · `POST /:id/void` |
| Expenses | `GET/POST /api/expenses` · `GET/PUT/DELETE /:id` |
| Dashboard | `GET /api/dashboard` · `GET /api/dashboard/profit-loss` |

All business routes require a valid JWT. Tenant scoping is enforced server-side.

---

## Security Notes

- Passwords hashed with bcrypt (cost 12)
- Short-lived access tokens + rotating refresh tokens
- `helmet`, CORS allowlist, rate limiting on `/api` and stricter on auth
- `tenantScope` middleware never trusts client-supplied `tenantId`
- Input validation via express-validator on all write endpoints

---

## License

MIT

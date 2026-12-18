# BeRAM — Delivery Management Console

A full-stack hyperlocal delivery operations console built with **React, Vite, Tailwind CSS, Node.js, Express, MongoDB Atlas, Mongoose, JWT, React Leaflet, and OpenStreetMap**.

The console models real-time delivery dispatch around **Nagpur, India** with strict role-based access control, Haversine nearest-rider assignment, two-active-order capacity enforcement, automatic stale-order cancellation, and server-side GPS movement simulation.

---

## Features

### Admin Dashboard (`/admin`)
- **Operations Overview**: Live MongoDB statistics (total, active, delivered, cancelled orders, active riders, stores, delivered revenue, fulfillment rate), 7-day order volume trend chart, lifecycle breakdown, store performance chart, and recent activity feed.
- **Orders Management (`/admin/orders`)**: Search, status tab filters, store filter, sorting, pagination, live 2-minute auto-cancel countdown badges for `Placed` orders, order creation modal with interactive Nagpur coordinate picker map, Accept/Cancel actions with confirmation dialogs, and an Order Detail slide-over drawer with route preview and full timestamped audit history.
- **Live Delivery Map (`/admin/map`)**: Interactive React Leaflet + OpenStreetMap view showing stores, riders (available, on delivery, unavailable), customer drops, and active route polylines. Polls the backend every 3 seconds to reflect server-side rider movement simulation. Clicking any rider focuses the map and displays their load, coordinates, and assigned orders.
- **Rider Fleet (`/admin/riders`)**: Create/edit riders, adjust starting coordinates on a map, toggle availability, inspect `0/2`–`2/2` capacity bars, view completed deliveries, and inspect each rider's active and historical orders.
- **Store Network (`/admin/stores`)**: Create/edit fulfillment stores with map-pinned coordinates, pause/activate stores, view live order counts and revenue per store, and jump straight to filtered orders.

### Rider Portal (`/rider`)
- Separate JWT-protected dashboard showing **only** the logged-in rider's assigned orders.
- Online/Offline availability toggle (`PATCH /api/riders/me/availability`).
- Live route map with pickup store and drop customer markers.
- Customer, store, distance (Haversine), and order value details.
- Progress controls (`Mark Picked Up` → `Mark Delivered`) with confirmation dialogs.
- Active deliveries and completed history tabs with full order lifecycle timeline.

---

## Business Logic & Rules (Enforced Server-Side)

- **Strict Order Lifecycle**:
  `placed` → `accepted` → `rider_assigned` → `picked_up` → `delivered`
  (`cancelled` is a separate terminal status; allowed from `placed`, `accepted`, and `rider_assigned`).
  Invalid or skipped transitions are rejected by the API (`400 Bad Request`).
- **Admin-Only Acceptance & Assignment**: Only admins can accept `placed` orders.
- **Haversine Nearest-Rider Assignment**: Ranks all eligible riders (role `rider`, `isAvailable: true`, `activeOrderCount < 2`, valid numeric `lat`/`lng`) by great-circle distance to the store.
- **Two-Active-Order Limit**: Active orders are `rider_assigned` and `picked_up`. Slots are claimed atomically (`findOneAndUpdate` with `activeOrderCount < 2`) so concurrent accepts cannot assign a third order.
- **Safe Failure Handling**: If no eligible rider is available, the API returns `409 Conflict` with a clear message and leaves the order safely in `placed` status.
- **Auto-Cancellation**: A background server job runs every 10 seconds and cancels any order remaining in `placed` for more than **2 minutes**, recording a system audit entry.
- **Server-Side Rider Movement Simulation**: Every 3 seconds (configurable via `MOVEMENT_INTERVAL_MS` & `RIDER_SPEED_KMH`):
  1. Moves each busy rider towards the store (if `rider_assigned`) or customer (if `picked_up`).
  2. Persists updated rider coordinates in MongoDB.
  3. On arrival at the store (~80 m), transitions order to `picked_up`.
  4. On arrival at the customer (~80 m), transitions order to `delivered`, sets `deliveredAt`, and releases the rider's active order slot.
  5. Stops automatically when orders are delivered or cancelled.
- **Audit History**: Every status change is appended to `statusHistory` with `from`, `to`, `at`, `actor`, `actorName`, and `source` (`admin` / `rider` / `system`).

---

## Demo Credentials

Seeded via `cd server && npm run seed`:

| Role | Email | Password | Notes |
| --- | --- | --- | --- |
| **Admin** | `admin@beram.com` | `Admin@123` | Full console access |
| **Rider (Active)** | `rider1@beram.com` – `rider9@beram.com` | `Rider@123` | Available Nagpur riders |
| **Rider (Unavailable)** | `rider10@beram.com` | `Rider@123` | Marked unavailable (Pooja Verma) |

> **Note:** Seeded `placed` orders will automatically cancel after 2 minutes once the backend server is running.

---

## Project Structure

```text
beram-delivery-management-console/
├── client/                  # React + Vite + Tailwind CSS + Leaflet frontend
│   ├── public/
│   ├── src/
│   │   ├── components/      # layout, map, orders, ui
│   │   ├── context/         # AuthContext, ToastContext
│   │   ├── hooks/           # usePolling
│   │   ├── pages/           # LoginPage, admin/*, rider/*
│   │   ├── services/        # Axios API client (api.js)
│   │   └── utils/           # formatting, status metadata, Haversine
│   ├── .env.example
│   └── vercel.json          # SPA rewrite rule for Vercel
└── server/                  # Node.js + Express + Mongoose backend
    ├── controllers/         # auth, order, rider, store, tracking
    ├── middleware/          # authMiddleware (JWT + RBAC), errorMiddleware
    ├── models/              # User, Order, Store, Counter
    ├── routes/              # auth, order, rider, store, tracking
    ├── seed/                # Idempotent seed.js (1 admin, 10 riders, 5 stores, 200 orders)
    ├── services/            # orderService, orderRules, riderLoad, movementService, cancellationService, jobs
    ├── utils/               # AppError, asyncHandler, haversine
    ├── .env.example
    └── server.js
```

---

## Local Setup & Running

### 1. Prerequisites
- Node.js 18+ (20+ recommended)
- MongoDB Atlas connection string

### 2. Backend Setup
```bash
cd server
npm install
cp .env.example .env
# Edit .env and fill in MONGO_URI and a strong JWT_SECRET
npm run seed          # Idempotent seed (preserves existing data)
# Or reset demo orders explicitly: node seed/seed.js --reset
npm run dev           # Starts Express API on http://localhost:5000
```

### 3. Frontend Setup
In a second terminal:
```bash
cd client
npm install
cp .env.example .env
# Default VITE_API_URL=http://localhost:5000/api
npm run dev           # Starts Vite dev server on http://localhost:5173
```

Open `http://localhost:5173` and sign in using the demo credentials above.

---

## API Documentation

All endpoints except `/`, `/api/health`, and `/api/auth/login` require header:
`Authorization: Bearer <JWT_TOKEN>`

### Health
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | API & MongoDB connection status |

### Auth
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/login` | Public | Authenticate admin or rider, returns JWT & user |
| `GET` | `/api/auth/me` | Authenticated | Return fresh current user profile |

### Orders
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/orders/stats` | Admin | Live KPIs, status counts, store breakdown, 7-day trend, recent activity |
| `GET` | `/api/orders/my-orders` | Rider | List orders assigned to logged-in rider |
| `GET` | `/api/orders` | Admin | Paginated list (`page`, `limit`, `status`, `store`, `rider`, `search`, `sort`) |
| `POST` | `/api/orders` | Admin | Create new `placed` order |
| `GET` | `/api/orders/:id` | Admin / Owner Rider | Order details + storeInfo + statusHistory |
| `PUT` | `/api/orders/:id/accept` | Admin | Accept `placed` order and assign nearest eligible rider |
| `PUT` | `/api/orders/:id/cancel` | Admin | Cancel `placed`, `accepted`, or `rider_assigned` order (releases rider slot) |
| `PUT` | `/api/orders/:id/status` | Owner Rider | Advance own order (`picked_up` or `delivered`) |

### Riders
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/riders/me` | Rider | Logged-in rider profile + assigned & completed orders |
| `PATCH` | `/api/riders/me/availability` | Rider | Toggle own availability |
| `GET` | `/api/riders` | Admin | List riders with availability, load (`0-2`), completed count & active orders |
| `POST` | `/api/riders` | Admin | Create a new rider account |
| `GET` | `/api/riders/:id` | Admin | Rider details + last 50 orders |
| `PUT` | `/api/riders/:id` | Admin | Update rider name, phone, location, availability |
| `PATCH` | `/api/riders/:id/availability` | Admin | Toggle rider availability |

### Stores
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/stores` | Admin / Rider | List stores with order counts & revenue |
| `POST` | `/api/stores` | Admin | Create store |
| `PUT` | `/api/stores/:id` | Admin | Update store details, coordinates, or active flag |

### Live Tracking
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/tracking` | Admin | Combined snapshot: stores, riders, activeOrders, simulation telemetry |

---

## Deployment Guide

### 1. Database — MongoDB Atlas
1. Use your existing MongoDB Atlas cluster.
2. Under **Network Access**, allow connections from your Render backend (or `0.0.0.0/0` for Render's dynamic IPs).
3. Copy the connection URI (`mongodb+srv://...`). Never commit `.env` files.

### 2. Backend — Render
1. Push your project to GitHub (after reviewing `git status` to ensure `.env` and `node_modules` are excluded).
2. Create a **New Web Service** on [Render](https://render.com) connected to your repo.
3. Configure:
   - **Root Directory**: `server`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
4. Set **Environment Variables** on Render:
   - `MONGO_URI` = your MongoDB Atlas connection string
   - `JWT_SECRET` = a strong random string
   - `CLIENT_ORIGIN` = your Vercel frontend URL (e.g., `https://beram-console.vercel.app`)
   - `MOVEMENT_INTERVAL_MS` = `3000`
   - `RIDER_SPEED_KMH` = `55`
5. Deploy and verify `https://<your-render-url>/api/health` returns `{ "status": "ok", "database": "connected" }`.

### 3. Frontend — Vercel
1. Create a **New Project** on [Vercel](https://vercel.com) connected to your repo.
2. Configure:
   - **Root Directory**: `client`
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
3. Set **Environment Variable** on Vercel:
   - `VITE_API_URL` = `https://<your-render-url>/api`
4. Deploy. `client/vercel.json` is already configured for SPA client-side routing (`/admin/*`, `/rider`, `/login`).
5. Copy the live Vercel URL back into Render's `CLIENT_ORIGIN` environment variable so CORS allows requests.

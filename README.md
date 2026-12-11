# PingBoard

Full-stack uptime monitoring, automated incident detection, and public status page platform built with the MERN stack.

PingBoard addresses the need for lightweight, self-hosted service reliability monitoring for developers and small teams—continuously probing HTTP/HTTPS endpoints, recording response latency, automatically opening and resolving downtime incidents, and exposing a shareable read-only public status page.

---

## Live Deployment

- **Frontend (Vercel):** https://ping-board.vercel.app
- **Backend API (Render):** https://pingboard-api-kv56.onrender.com
- **API Health Check:** https://pingboard-api-kv56.onrender.com/api/health
- **GitHub Repository:** https://github.com/Kartikeyyyyaaa/PingBoard

---

## Core Features & User Workflows

1. **Authentication & Session Management**
   - Email/password registration and login with bcrypt password hashing, Zod request validation, rate-limiting on auth routes, and stateless Bearer JWT authentication (`/api/auth/register`, `/api/auth/login`, `/api/auth/me`).
2. **HTTP/HTTPS Service Monitoring**
   - Create, view, edit, pause/resume, and delete monitors (`/api/monitors`) with custom check intervals, timeout thresholds, expected HTTP status codes, and per-user monitor cap enforcement.
3. **SSRF-Protected Background Probe Worker**
   - Automated background scheduler claims due monitors atomically, pins resolved public DNS addresses to block private/loopback/link-local IP ranges (SSRF protection), measures HTTP response latency, and persists check results.
4. **Automated Incident Lifecycle**
   - Consecutive failed checks automatically open an incident record; once a subsequent probe succeeds, the incident automatically transitions to resolved with exact downtime duration (`/api/incidents`).
5. **Real-Time Dashboard & Check History**
   - Live overview cards displaying total monitors, operational vs. down counts, 24-hour uptime percentage, response latency metrics, and paginated check/incident histories (`/api/dashboard`).
6. **Shareable Public Status Page**
   - Users can enable a custom public slug, choose which monitors are publicly visible, and share a read-only status page (`/api/public/status/:slug`) without requiring authentication.

---

## Technologies Used

- **Frontend (`client/`):** React 19, Vite, Tailwind CSS, React Router, Axios
- **Backend (`server/`):** Node.js, Express.js, JWT (`jsonwebtoken`), `bcryptjs`, Zod validation, `express-rate-limit`, `cors`
- **Database:** MongoDB Atlas with Mongoose ODM
- **Testing:** Vitest, Supertest, React Testing Library
- **Deployment & Dev Tools:** Vercel (Frontend), Render (Backend), MongoDB Atlas (Database), Code0 VS Code Extension

---

## Application Architecture

PingBoard follows a clean, layered 3-tier architecture separating presentation, REST API/worker logic, and persistence (see full design notes in [`docs/architecture.md`](docs/architecture.md)):

```text
┌─────────────────────────┐      HTTPS / Bearer JWT       ┌──────────────────────────────────┐
│   React + Vite Client   │ ────────────────────────────▶ │   Express REST API (Node.js)     │
│   (Vercel)              │ ◀──────────────────────────── │   Routes → Controllers → Services│
└─────────────────────────┘        JSON Responses         └────────────────┬─────────────────┘
                                                                           │
                          ┌───────────────────────────────┐                │ Mongoose ODM
                          │   Background Probe Scheduler  │                ▼
                          │   • Atomic due-monitor claim  │ ──────▶ ┌─────────────────────────┐
                          │   • DNS-pinned SSRF check     │         │   MongoDB Atlas         │
                          │   • Incident state machine    │         │   Users, Monitors,      │
                          └───────────────────────────────┘         │   Checks, Incidents     │
                                                                    └─────────────────────────┘
# PingBoard 72-hour MVP architecture

## Goal and scope

Build a secure, maintainable MERN uptime and incident monitoring MVP within 72 hours. This is the architecture and scaffold baseline; feature behavior will be implemented in later steps. The design prioritizes strict ownership checks, safe outbound URL checks, and a simple deployable worker, while excluding operational features that would make the MVP unreliable or too broad.

## Repository structure

```text
client/
  src/
    app/                 # router and providers
    api/                 # Axios client and API calls
    features/
      auth/               # login and registration
      dashboard/          # monitor cards and uptime summaries
      monitors/           # monitor list, editor, details and history
      incidents/          # incident timeline
      public-status/      # read-only public page
    components/           # shared UI
    main.jsx
  vite.config.js

server/
  src/
    app.js                # Express middleware and route mounting
    server.js             # DB connection and HTTP startup
    config/               # environment parsing and Mongo connection
    models/               # User, Monitor, CheckResult, Incident
    routes/               # route declarations
    controllers/          # HTTP request/response mapping
    middleware/           # auth, validation, rate limiting, errors
    validators/           # Zod request schemas
    services/             # auth, monitor, check, incident, dashboard
    security/             # URL/DNS/IP validation and safe HTTP probe
    jobs/                 # cron registration and due-monitor dispatch
    utils/
  tests/
```

Keep controllers thin: validate at the route boundary, call a service, and map results/errors to HTTP. Services own business rules and persistence; authorization-aware reads and writes stay centralized. The scheduler calls the same check service as tests instead of duplicating incident logic.

## Data model

Use four MongoDB collections with Mongoose schemas:

- **Users**: normalized unique `email`, `passwordHash`, transactionally maintained `monitorCount` (default 0), optional `publicStatusSlug`, `publicStatusEnabled` (default false), timestamps. Indexes: unique `{ email: 1 }`; unique sparse `{ publicStatusSlug: 1 }`.
- **Monitors**: `userId`, `name`, normalized `url`, `active`, `showOnStatusPage`, `intervalSeconds` (default/minimum 60), `timeoutMs`, `nextCheckAt`, `consecutiveFailures`, `consecutiveFailureStartedAt`, `lastCheckedAt`, `lastStatus` (`up`/`down`/`pending`), optional `currentIncidentId`, `deletedAt`, timestamps. Indexes: `{ userId: 1, deletedAt: 1, createdAt: -1 }`; scheduler index `{ active: 1, deletedAt: 1, nextCheckAt: 1 }`; unique `{ userId: 1, normalizedUrl: 1 }` to prevent duplicate targets per account.
- **CheckResults**: `monitorId`, `checkedAt`, `success`, nullable `statusCode`, `responseTimeMs`, bounded `failureReason` (no response body). Index `{ monitorId: 1, checkedAt: -1 }`; TTL index on `checkedAt` with `expireAfterSeconds: 7776000` (90 days).
- **Incidents**: `userId`, `monitorId`, `state` (`open`/`resolved`), `startedAt` (first failure in the qualifying streak), `openedAt` (third failed check), `resolvedAt`, `downtimeMs`, timestamps. Index `{ userId: 1, createdAt: -1 }`; unique partial index `{ monitorId: 1 }` for documents where `state: "open"`.

Create a monitor and increment `User.monitorCount` in one MongoDB transaction, atomically requiring the existing count to be below the per-user cap (default 20). Soft-delete monitors by setting `deletedAt`, decrement the counter transactionally, and exclude deleted monitors from normal reads and scheduling; retain their history.

## REST API

Authenticated routes derive ownership only from the verified JWT. Use stable JSON error codes; Zod validation failures return `422`, unauthenticated requests `401`, and foreign or missing resources both return `404`.

| Endpoint | Method | Success | Purpose |
|---|---|---:|---|
| `/api/auth/register` | POST | 201 | Create account |
| `/api/auth/login` | POST | 200 | Return access JWT |
| `/api/auth/me` | GET | 200 | Current account summary |
| `/api/monitors` | GET | 200 | List owned, non-deleted monitors |
| `/api/monitors` | POST | 201 | Create monitor; `409` for cap/duplicate |
| `/api/monitors/:id` | GET | 200 | Read owned monitor |
| `/api/monitors/:id` | PATCH | 200 | Update allowed fields |
| `/api/monitors/:id` | DELETE | 204 | Soft-delete owned monitor |
| `/api/monitors/:id/checks` | GET | 200 | Paginated history with bounded date range |
| `/api/monitors/:id/incidents` | GET | 200 | Monitor incident history |
| `/api/dashboard` | GET | 200 | Monitor states and sampled uptime |
| `/api/incidents` | GET | 200 | Paginated current-user timeline |
| `/api/settings/public-status` | GET/PATCH | 200 | Read/update opt-in page and slug |
| `/api/public/status/:slug` | GET | 200 | Public, read-only published status |

Use `400` for malformed protocol-level requests, `401` for missing/invalid authentication, `404` to conceal ownership mismatches, `409` for duplicate/cap conflicts, `422` for schema or URL validation failures, and `429` for rate limits. Bound pagination and query windows. The public route returns only explicitly selected public fields.

## Authentication and ownership

Return JWT access tokens from register/login and send them from the client as `Authorization: Bearer <token>` using a shared Axios client. Do not store tokens in local storage; keep the token in memory for the active session. Use a short token lifetime and require reauthentication after expiry in the MVP. Hash passwords with bcryptjs using a deployment-appropriate cost factor and rate-limit registration/login. Restrict CORS to `CLIENT_URL`, allow the `Authorization` header, validate environment configuration at startup, and never expose secrets in responses or logs. Bearer headers avoid cross-origin third-party-cookie requirements for Vercel + Render deployments and do not rely on cookie-based authentication.

Centralize ownership-scoped reads and mutations in monitor services using `{ _id, userId, deletedAt: null }`. For check/incident subresources, first establish ownership through the parent monitor, then query by its ID. Never authorize from a body, query parameter, or client-provided owner ID.

## SSRF protection

- Parse with the platform URL parser. Accept only `http:` and `https:`, require a hostname, reject credentials, malformed/ambiguous hostnames, and unsupported ports. Normalize before persistence.
- Reject localhost names and IP literals in loopback, private, link-local, unspecified, multicast, and IPv4-mapped IPv6 ranges. Use maintained `ipaddr.js` range checks rather than hand-written IPv6 rules.
- Resolve A and AAAA records before each probe and reject the target if any answer is non-public. Pin the validated address in the actual HTTP request's custom DNS lookup to prevent DNS rebinding; preserve the original hostname for TLS SNI and certificate validation.
- Disable redirects so a public URL cannot redirect to a private address. Apply connection and total timeouts, cap response bytes, send no cookies/credentials, and do not persist response bodies.

## Scheduler and incident state machine

Register a `node-cron` job every 15 seconds. It claims due active monitors atomically by advancing `nextCheckAt` before probing, preventing overlapping ticks in the single-instance MVP. Each probe records one `CheckResult`; a MongoDB transaction updates the monitor and any incident transition together.

1. On failure, set `consecutiveFailureStartedAt` if this is the first failure in a streak, increment the count, and update `lastStatus`.
2. On the third consecutive failure, create one open incident with `startedAt = consecutiveFailureStartedAt` and `openedAt = checkedAt`; store its ID on the monitor. Further failures leave it open.
3. On success, resolve an open incident at `checkedAt`, calculate `downtimeMs = checkedAt - startedAt`, clear the incident pointer, and reset the failure count/start time. A success before the third failure resets the streak without creating an incident.
4. An HTTP 2xx is a successful probe. Timeouts, DNS/connect errors, and non-2xx statuses are failed checks; preserve any received status code.
5. On startup, due monitors are eligible on the next cron tick. Run exactly one worker-enabled app instance in the MVP; multi-instance deployment later requires a distributed lease or queue.

## Frontend and delivery

Use React Router routes `/login`, `/register`, authenticated `/app/dashboard`, `/app/monitors/:id`, `/app/incidents`, and public `/status/:slug`. Protected routes redirect to login on `401`. Dashboard cards show current status, last check, and sampled uptime. Recharts consumes bounded response-time history; the incident timeline distinguishes open and resolved incidents.

Suggested 72-hour sequence: hours 0–12 scaffold, configuration, MongoDB connection, and auth; 12–28 monitor CRUD, ownership, cap, and URL/IP safety; 28–44 check history, cron, and incident transitions; 44–60 dashboard/history APIs, React screens, charts, and public page; 60–72 hardening, pagination/rate limits, deployment configuration, and failure-path tests/manual security review.

## Out of scope

Multi-region probes; distributed queues or multi-worker coordination; retries beyond the next scheduled check; email/SMS/chat/webhook alerts and escalation policies; password reset, email verification, OAuth, MFA, and refresh-token/session management; teams, roles, billing, and plans; TLS-expiry, content/keyword, or browser checks; custom domains and public-page subscriptions; manual incident editing; advanced SLO/forecasting/exports; and mobile apps.

## Risks and verification

DNS policy and request-time address pinning are security-critical: test IPv4, IPv6, mixed public/private DNS answers, redirects, and rebinding scenarios. MongoDB transactions require a replica set (MongoDB Atlas satisfies this). The MVP assumes one worker-enabled process and sampled uptime; missed checks during downtime are not backfilled. The 20-monitor cap and 90-day result TTL are initial defaults.

The scaffold should install cleanly. Once feature implementation exists, verify with `npm --prefix server test`, `npm --prefix client test`, and `npm --prefix client run build`. Server tests should cover auth/ownership, incident transitions, and SSRF controls.

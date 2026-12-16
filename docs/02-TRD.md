# 2. Technical Requirements Document (TRD) — MedCore HIMS

## Chosen Technology Stack & Rationale

| Layer | Technology | Rationale |
|---|---|---|
| **Frontend** | React 19, Vite 6, TypeScript, Tailwind CSS v4, shadcn/ui (Radix UI) | Fast HMR, strict compile-time contracts, accessible Radix primitives, and utility-first clinical UI density without runtime CSS bloat |
| **Client State & Forms** | TanStack Query v5, React Router DOM v7, Axios, React Hook Form, Zod, Recharts, Sonner, Lucide React | Declarative server cache invalidation, declarative schema validation matching backend contracts, responsive SVG charts, and centralized JWT interceptor |
| **Backend** | Node.js (>=20), Express 4, TypeScript, Zod | Layered REST APIs (`Routes → Validators → Controllers → Services → Models`) with shared runtime schema coercion and strong error predictability |
| **Database** | MongoDB + Mongoose 8 | Schema validation, partial unique indexes for concurrency invariants, and native aggregation pipelines for real-time KPIs & 7 reports |
| **Testing & Docs** | Vitest, Supertest, ESLint, Swagger UI (`swagger-ui-express`), Postman v2.1 | Automated E2E + security penetration test suites against isolated test DBs (`hims_test_db`, `hims_sec_test_db`) plus live OpenAPI 3.0 spec |
| **Deployment** | Frontend: Vercel (`client/vercel.json`) • Backend: Render (`render.yaml`) • DB: MongoDB Atlas | Zero-ops TLS hosting, SPA fallback routing, Render health checks (`/api/v1/health`), and optional startup auto-seed (`SEED_ON_EMPTY=true`) |

---

## System Architecture

```mermaid
flowchart LR
  UI["React 19 + Vite SPA (Vercel)"] -->|"HTTPS JSON + Bearer JWT"| MW["Express Middleware: Helmet, CORS, Sanitizer, RateLimit, Auth/RBAC"]
  MW --> CTRL["Zod Validators + Controllers"]
  CTRL --> SVC["Business Services: Atomic Locks & Paise Math"]
  SVC --> DB["MongoDB / Atlas + Mongoose Models & Partial Indexes"]
```

### Layered Backend Separation (`server/src/`)
1. **Routes (`routes/`):** Mount endpoint groups under `/api/v1` with `requireAuth`, `requirePermission` / `requireAnyPermission`, `validateObjectIdParam`, and `validateBody`.
2. **Validators (`validators/`):** Zod schemas parse, trim, coerce, and strip unknown client fields (`req.body = result.data`), preventing mass-assignment injection (`uhid`, `grandTotal`, `paymentStatus`, `passwordHash`).
3. **Controllers (`controllers/`):** Thin HTTP adapters invoking services and emitting consistent `{ success, message, data, meta }` envelopes via `asyncHandler`.
4. **Services (`services/`):** Encapsulate all business rules, doctor IDOR scoping, integer paise billing recalculation, atomic bed/payment conditional updates, and transaction-aware rollbacks.
5. **Models (`models/`):** Enforce DB-level constraints, transforms (`__v`, `passwordHash` omitted in JSON), and partial unique indexes.

---

## Authentication & Authorization Architecture
- **Password Hashing:** `bcryptjs` with cost factor `12`.
- **Token Structure:** `HS256`-pinned JWT signed with `env.JWT_SECRET` (validated `>= 16` chars at boot via Zod in `server/src/config/env.ts`), containing `sub`, `role`, `tv` (`tokenVersion`), and UUID `jti`.
- **Stateful Revocation & Rotation:**
  - `POST /api/v1/auth/logout` stores `(jti, expiresAt)` inside `RevokedToken` with a MongoDB TTL index (`expireAfterSeconds: 0`) so logged-out JWTs fail immediately (`401`).
  - Admin user updates affecting `password`, `role`, or `active: false` increment `User.tokenVersion`, invalidating all pre-existing sessions immediately (`auth.middleware.ts`).
- **Centralized RBAC (`server/src/config/permissions.ts`):** All route checks map roles (`ADMIN`, `RECEPTION`, `DOCTOR`, `NURSE`, `BILLING`, `LAB`) to explicit granular permissions (`31` constants in `PERMISSIONS`), mirrored on the client (`client/src/config/permissions.ts`) for navigation visibility while never trusting UI hiding alone.

---

## Key Technical Decisions & Trade-offs

1. **Standalone MongoDB vs Replica Set Support (`runWithOptionalTransaction` in `server/src/config/database.ts`):**
   - Local standalone MongoDB (`ReplicaSet=false`) throws if `session.startTransaction()` is called. At startup, the backend checks `db.admin().command({ hello: 1 })`. On MongoDB Atlas / Replica Sets (`setName` present), admissions and discharges execute inside multi-document ACID transactions; on standalone instances, they execute atomic `findOneAndUpdate` conditional claims plus explicit compensating rollbacks on error.
2. **Integer Paise Currency Representation (`1 INR = 100 paise`):**
   - Avoids IEEE-754 floating-point errors (`0.1 + 0.2 !== 0.3`). Inputs convert rupees to integer paise cleanly, Mongoose `intValidator` rejects fractional values, and `recalculateAndSaveBill` always computes totals server-side from `items[]` and `Payment` aggregates.
3. **Atomic Concurrency Guards:**
   - **Double Booking:** Appointment schema uses `{ doctorId, appointmentDateKey, timeSlot }` unique index with `partialFilterExpression: { isActiveSlot: true }`, allowing re-booking of previously cancelled slots while blocking simultaneous active bookings (`409`).
   - **Bed Double-Allocation:** `Bed.findOneAndUpdate({ _id: bedId, status: 'Available' }, ...)` claims the bed atomically before saving the admission (`409` on race losers).
   - **Overpayment Race Condition:** `recordPayment` executes `Bill.findOneAndUpdate({ _id, outstandingBalance: { $gte: amount } }, { $inc: { totalPaid: amount, outstandingBalance: -amount } })` before creating `Payment`, blocking concurrent full-balance double payments (`400`) with compensating rollback if insertion fails.
4. **Client Session Isolation & Chunk Splitting:**
   - `AuthContext` clears the entire TanStack Query cache (`queryClient.clear()`) on login and logout so cached responses never leak between role switches.
   - `client/vite.config.ts` splits `react-vendor`, `query-form-vendor`, `charts-vendor`, `radix-vendor`, and `ui-vendor`, keeping every bundle chunk under 500 kB (`index` chunk ~473 kB).

---

## Security & Performance Requirements
- **HTTP Hardening:** `helmet()`, `express.json({ limit: '1mb' })`, trailing-slash-normalized `CLIENT_URL` CORS allowlist, `app.set('trust proxy', 1)` for Render/reverse proxies.
- **Rate Limiting (`rateLimit.middleware.ts`):** `loginRateLimiter` (`15 min` window, `env.RATE_LIMIT_LOGIN_MAX`) and global `apiRateLimiter` (`60s` window, `300` req/min in production).
- **Injection Defense:** Recursive `sanitizeMongoOperators` strips `$`-prefixed keys, `.`-containing keys, and prototype keys (`__proto__`, `constructor`, `prototype`); search endpoints and `createWard` escape regex metacharacters to prevent ReDoS.
- **Error Masking (`error.middleware.ts`):** Maps malformed JSON (`400`), oversized payload (`413`), Zod validation (`400`), Mongoose `CastError` (`400`), duplicate key `11000` (`409`), and JWT failures (`401`) without returning stack traces or sensitive values.

---

## Deployment Configuration
- **Backend (`render.yaml`):** `rootDir: server`, `buildCommand: npm install && npm run build`, `startCommand: npm run start`, `healthCheckPath: /api/v1/health`, `SEED_ON_EMPTY=true`. Required env vars: `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL`, `NODE_ENV=production`.
- **Frontend (`client/vercel.json`):** SPA rewrite rule `/(.*) -> /index.html`, required env var: `VITE_API_BASE_URL`.

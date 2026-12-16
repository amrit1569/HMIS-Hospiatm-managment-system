# 6. Implementation Plan — MedCore HIMS

This plan captures the exact phased engineering sequence used to design, build, harden, test, and prepare **MedCore HIMS** for production deployment.

---

## Phase 1: Workspace, Monorepo & Infrastructure Setup
- **Deliverables:** Root workspace (`package.json` workspaces `client` + `server`), TypeScript configs, `.gitignore`, `.env.example` / `server/.env.example` / `client/.env.example`, Express app shell (`server/src/app.ts`), env validation (`server/src/config/env.ts`), MongoDB connection + replica-set detector (`server/src/config/database.ts`), `GET /api/v1/health`.
- **Exit Gate:** Both dev servers start cleanly (`npm run dev`), MongoDB connects, and `/api/v1/health` returns `200 OK` (`database: "connected"`).

## Phase 2: Database Schemas, Auth, RBAC & Seed Data
- **Deliverables:** All `15` Mongoose schemas & unique/partial indexes (`server/src/models/`), `bcryptjs` password hashing, `HS256` JWT signing + `RevokedToken` logout revocation + `tokenVersion` invalidation (`auth.service.ts`, `auth.middleware.ts`), centralized `6`-role RBAC (`permissions.ts`), and idempotent demo seeder (`server/src/seed/seed.ts` for all 6 roles, 5 doctors, 4 wards, 16 beds, patients, appointments, admissions, bills, payments, lab requests).
- **Exit Gate:** Repeated `npm run seed` produces zero duplicate documents; login/logout/me work and enforce `401`/`403` correctly.

## Phase 3: Core Patient & OPD Modules
- **Deliverables:** Sequential UHID generation + patient registry & 6-tab clinical profile (`patient.service.ts`), doctor profiles & shift availability (`doctor.service.ts`), conflict-protected appointment booking (`appointment.service.ts` + active slot partial index), and consultation recording with vitals, prescriptions & lab test triggers (`consultation.service.ts`).
- **Exit Gate:** Registering a patient generates `HIMS-YYYY-XXXXXX`, booking conflicting active slots returns `409`, and saving consultation completes the visit + creates lab orders.

## Phase 4: IPD Admissions & Atomic Bed Management
- **Deliverables:** Ward/bed directory & color-coded status management (`wardBed.service.ts`), inpatient admission with atomic `Bed.findOneAndUpdate({ _id, status: 'Available' })` claim + compensating rollback (`admission.service.ts`), inpatient nursing notes, and atomic bed transfer/release guards (`409` if occupied bed modified manually).
- **Exit Gate:** Concurrent `Promise.all` admissions targeting one bed succeed strictly once (`201`) and fail for the competitor (`409`).

## Phase 5: Itemized Billing, Payment Ledger & Audited Discharge
- **Deliverables:** Server-only integer **paise** calculations (`billing.service.ts`), itemized line add/update/delete + post-discharge charge lock (`409`), idempotent + atomically locked `recordPayment` (`400` on overpayment race), and atomic discharge (`discharge.service.ts`) blocking `outstandingBalance > 0` unless an `ADMIN` supplies a documented override reason, then marking admission `Discharged` and bed `Available`.
- **Exit Gate:** Subtotal/discount/tax/balance math verifies in integer paise, unpaid non-admin discharge fails (`400`/`403`), Admin override records audit fields, and completed discharge releases the bed.

## Phase 6: Clinical Telemetry UI, Dashboard & Reports
- **Deliverables:** Swiss Clinical Telemetry UI (`index.css`, `DashboardLayout`, `Sidebar`, `Header`, `StatCard`, `StatusBadge`, `DataTable`, `FilterDropdown`, `LoginPage`, `BedsPage`), live MongoDB aggregations (`dashboardAndReports.service.ts`), custom-tooltip Recharts charts, and `7` filterable reports (`Patients`, `Appointments`, `Admissions`, `Bed Occupancy`, `Revenue`, `Outstanding Dues`, `Discharges`).
- **Exit Gate:** Responsive verification passes across `1280×800` desktop, `950×760` compact laptop, and `390×844` mobile with zero horizontal overflow or clipping.

## Phase 7: Automated QA, Security Hardening & Bug Fixing
- **Deliverables:** `helmet`, normalized CORS, `apiRateLimiter` + `loginRateLimiter`, recursive `sanitizeMongoOperators`, masked `errorHandler`, `security.test.ts` (OWASP / JWT / IDOR / mass assignment / regex / concurrent payment race tests), `hims.e2e.test.ts` (13 E2E API workflow tests), Swagger OpenAPI 3.0 (`/api/v1/docs`), and Postman v2.1 collection (`server/src/docs/`).
- **Exit Gate:** `npm run typecheck`, `npm run build` (all bundles < 500 kB), `npm run lint` (`0` errors), and `npm test` (`18/18` passing) succeed after the final edit, backed by live browser verification (`0` console errors, `0` HTTP 4xx/5xx).

## Phase 8: Production Deployment & Final Submission Handoff
- **Deliverables:** `render.yaml` (`SEED_ON_EMPTY=true`, `/api/v1/health`), `client/vercel.json` (SPA rewrites), [README.md](../README.md), [DEVELOPMENT_STATUS.md](../DEVELOPMENT_STATUS.md), and the 6 engineering documents in `docs/`.
- **Remaining User Actions:** Push repository to GitHub (`origin`), configure MongoDB Atlas `MONGODB_URI`, deploy backend on Render and frontend on Vercel, test public URLs, and record a 3–5 minute walkthrough.

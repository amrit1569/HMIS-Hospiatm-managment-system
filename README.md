# MedCore HIMS — Hospital Information Management System

A full-stack, database-connected **Hospital Information Management System (HIMS)** built for the **CodeShape 48-Hour Full-Stack Technical Assignment**. It manages the complete connected clinical and financial patient journey:

> **Patient Registration (UHID)** → **Appointment Booking** → **OPD Consultation** → **IPD Admission** → **Bed Allocation** → **Itemized Billing** → **Payment Ledger** → **Audited Discharge** → **Bed Release**

> **Demo Disclaimer:** All patient, clinical, doctor, and billing records in this repository and seed script are 100% synthetic demo data created solely for software evaluation. Never use real patient information or use this application for clinical decision-making.

---

## Main Features

- **Role-Based Authentication & Access Control (RBAC):** JWT authentication + `bcryptjs` password hashing + central backend permission middleware (`ADMIN`, `RECEPTION`, `DOCTOR`, `NURSE`, `BILLING`, `LAB`), user activation/deactivation, and login rate limiting.
- **Patient Management & Auto-UHID:** Atomic sequential UHID generation (`HIMS-2026-000001`), search by UHID/name/phone, and a 6-tab clinical profile (Overview, Appointments, Consultations, Admissions, Billing, Discharge History).
- **Doctor Directory & Scheduling:** Department/speciality profiles, shift schedules, consultation fees, and assigned appointment views.
- **OPD Appointments & Conflict Protection:** Status lifecycle (`Booked` → `Confirmed` → `Checked-in` → `Completed` / `Cancelled`) with both service validation and a MongoDB partial unique index preventing duplicate active bookings for the same doctor, date, and time slot.
- **OPD Consultation Workspace:** Vitals capture, symptoms, diagnosis, clinical notes, advice, dynamic prescription items, and automatic lab test order creation.
- **IPD Admissions & Visual Bed Management:** Color-coded ward/bed board (`Available` Green, `Occupied` Red, `Cleaning` Orange, `Maintenance` Grey), atomic conditional `findOneAndUpdate` bed claiming + replica-set-aware transactions to block concurrent double-allocation, and inpatient nursing notes.
- **Billing & Payment Ledger (Integer Paise Precision):** All monetary calculations (`subtotal`, `discount`, `tax`, `grandTotal`, `totalPaid`, `outstandingBalance`, `paymentStatus`) are enforced strictly on the server in integer paise (`1 INR = 100 paise`) to prevent floating-point drift, with idempotency keys preventing duplicate payment submissions.
- **Audited Discharge & Atomic Bed Release:** Normal discharge is blocked whenever `outstandingBalance > 0`. Only an `ADMIN` can execute an audited override with a mandatory reason (`overrideUsed`, `overrideReason`, `approvedBy`, `outstandingAtDischarge`). Successful discharge marks the admission `Discharged` and releases the allocated bed back to `Available`.
- **Live Dashboard & 7 Operational Reports:** Real-time MongoDB aggregations for 8 KPI cards, Recharts visualizations, and filterable reports (Patients, Appointments, Admissions, Bed Occupancy, Revenue, Outstanding Dues, Discharges).

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, Vite 6, TypeScript, Tailwind CSS v4, shadcn/ui (Radix UI), React Router DOM v7, Axios, TanStack Query v5, React Hook Form, Zod, Lucide React, Recharts, Sonner |
| **Backend** | Node.js, Express 4, TypeScript, Mongoose 8, JWT (`jsonwebtoken`), `bcryptjs`, Zod, Helmet, CORS, `express-rate-limit`, Morgan, Swagger UI (`swagger-ui-express`) |
| **Database** | MongoDB / MongoDB Atlas |
| **Testing & Tooling** | Vitest, Supertest, ESLint, Prettier, Postman Collection, OpenAPI 3.0 |
| **Deployment Targets** | Frontend: Vercel (`client/vercel.json`) • Backend: Render (`render.yaml`) • Database: MongoDB Atlas |

---

## Architecture & Folder Structure

The backend follows a strict layered separation: **Routes → Validation Middleware → Controllers → Services → Mongoose Models**, with centralized RBAC (`server/src/config/permissions.ts`) and error handling (`server/src/middleware/error.middleware.ts`).

```text
hims-hospital-management/
├── client/
│   ├── src/
│   │   ├── components/
│   │   │   ├── common/          # StatCard, StatusBadge, SearchBar, FilterDropdown, ConfirmDialog, Loading/Empty/Error states
│   │   │   ├── forms/           # PatientForm, DoctorForm, AppointmentForm, AdmissionForm, BillingForm, PaymentForm, DischargeForm
│   │   │   ├── layout/          # DashboardLayout, Sidebar, Header
│   │   │   ├── tables/          # DataTable (sortable/paginated/responsive)
│   │   │   └── ui/              # shadcn/ui primitives
│   │   ├── config/permissions.ts
│   │   ├── context/AuthContext.tsx
│   │   ├── pages/               # auth, dashboard, patients, appointments, doctors, consultations, admissions, beds, billing, payments, discharge, lab, reports, users, settings
│   │   ├── routes/ProtectedRoute.tsx
│   │   ├── services/            # Central Axios client & typed API modules
│   │   ├── types/hims.ts
│   │   └── utils/format.ts
│   ├── vercel.json
│   └── package.json
├── server/
│   ├── src/
│   │   ├── config/              # env.ts, database.ts (replica-set transaction detector), permissions.ts
│   │   ├── controllers/         # HTTP request/response handlers
│   │   ├── docs/                # OpenAPI 3.0 spec (swagger.ts) & Postman collection
│   │   ├── middleware/          # auth.middleware.ts, validate.middleware.ts, rateLimit.middleware.ts, error.middleware.ts
│   │   ├── models/              # Counter, User, Patient, Doctor, Appointment, Consultation, Ward, Bed, Admission, Bill, Payment, Discharge, LabRequest, HospitalSettings
│   │   ├── routes/              # Modular v1 routers
│   │   ├── seed/seed.ts         # Idempotent demo data seeder
│   │   ├── services/            # Business logic, atomic bed allocation, paise math, discharge clearance
│   │   ├── validators/          # Zod schemas
│   │   ├── utils/               # AppError, apiResponse, asyncHandler, currency
│   │   ├── __tests__/           # Vitest + Supertest E2E suite
│   │   ├── app.ts
│   │   └── server.ts
│   └── package.json
├── .env.example
├── .gitignore
├── DEVELOPMENT_STATUS.md
├── docs/                        # PRD, TRD, App Flow, UI/UX Brief, Backend Schema & Implementation Plan
├── package.json
├── render.yaml
└── README.md
```

---

## Engineering & Architecture Documents (`docs/`)

- [01-PRD.md](docs/01-PRD.md) — Product overview, target roles, user stories, MVP scope, and non-goals
- [02-TRD.md](docs/02-TRD.md) — Technology stack, layered backend architecture, concurrency locks, and security decisions
- [03-APP-FLOW.md](docs/03-APP-FLOW.md) — Route inventory, RBAC matrix, end-to-end flows, button actions, and UI states
- [04-UI-UX-BRIEF.md](docs/04-UI-UX-BRIEF.md) — Color palette, typography, responsive layout behavior, and chart/card conventions
- [05-BACKEND-SCHEMA.md](docs/05-BACKEND-SCHEMA.md) — Complete Mongoose collections, fields, types, relationships, partial indexes, and ownership rules
- [06-IMPLEMENTATION-PLAN.md](docs/06-IMPLEMENTATION-PLAN.md) — Phased build plan and deployment verification checklist
- [WALKTHROUGH.md](docs/WALKTHROUGH.md) — Step-by-step 3–5 minute video recording & live QA evaluation guide

---

## Database Models & Integrity Constraints

- **Counter:** Atomic `$inc` sequence generator for `HIMS-YYYY-XXXXXX`, `APT-YYYY-XXXXXX`, `ADM-YYYY-XXXXXX`, `BILL-YYYY-XXXXXX`, `PAY-YYYY-XXXXXX`, `LAB-YYYY-XXXXXX`.
- **User:** `name`, `email` (unique), `passwordHash` (`select: false`), `role`, `doctorId` (ref Doctor), `active`.
- **Patient:** `uhid` (unique), `fullName`, `age`, `dateOfBirth`, `gender`, `phone`, `bloodGroup`, `address`, `emergencyContact`, `allergies`.
- **Doctor:** `name`, `email` (unique), `phone`, `department`, `speciality`, `qualification`, `availability`, `consultationFee` (integer paise), `active`.
- **Appointment:** `appointmentNumber` (unique), `patientId`, `doctorId`, `department`, `appointmentDate`, `appointmentDateKey`, `timeSlot`, `reason`, `status`, `isActiveSlot`. Partial unique index `{ doctorId, appointmentDateKey, timeSlot }` where `isActiveSlot: true`.
- **Consultation:** `appointmentId` (unique), `patientId`, `doctorId`, `symptoms`, `diagnosis`, `clinicalNotes`, `advice`, `vitals`, `prescriptionItems`, `labTestsRequested`.
- **Ward & Bed:** Ward (`name` unique, `type`, `floor`, `dailyRate`); Bed (`wardId`, `bedNumber`, `type`, `status`, `dailyRate`, `currentAdmissionId`, `currentPatientId`) with compound unique index `{ wardId, bedNumber }`.
- **Admission:** `admissionNumber` (unique), `patientId`, `doctorId`, `department`, `bedId`, `admissionAt`, `admissionReason`, `status`, `nursingNotes`. Partial unique indexes ensure at most one active `Admitted` record per patient and per bed.
- **Bill & Payment:** Bill (`billNumber` unique, `admissionId` unique, itemized `items[]`, integer paise `subtotal`, `discount`, `tax`, `grandTotal`, `totalPaid`, `outstandingBalance`, `paymentStatus`); Payment (`billId`, `amount`, `mode`, `paidAt`, `reference` unique, `idempotencyKey` partial unique, `receivedBy`).
- **Discharge:** `admissionId` (unique), `patientId`, `billId`, `dischargeAt`, `diagnosis`, `summary`, `advice`, `followUp`, `finalStatus`, `overrideUsed`, `overrideReason`, `approvedBy`, `outstandingAtDischarge`.
- **LabRequest & HospitalSettings:** Diagnostic queue tracking and configurable hospital defaults.

---

## Key API Endpoints (`/api/v1`)

Interactive API docs are available at **`/api/v1/docs`** (Swagger UI) and **`/api/v1/docs.json`**. A ready-to-import Postman collection is located at [`server/src/docs/hims_postman_collection.json`](server/src/docs/hims_postman_collection.json).

- **System & Auth:** `GET /health`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `GET/POST /users`, `PATCH /users/:id`
- **Patients:** `GET/POST /patients`, `GET/PUT /patients/:id`, `GET /patients/:id/history`
- **Doctors:** `GET/POST /doctors`, `GET/PUT /doctors/:id`, `GET /doctors/:id/appointments`
- **Appointments:** `GET/POST /appointments`, `GET /appointments/:id`, `PATCH /appointments/:id/status`, `PATCH /appointments/:id/cancel`
- **Consultations:** `GET/POST /consultations`, `GET/PUT /consultations/:id`
- **Admissions, Wards & Beds:** `GET/POST /admissions`, `GET /admissions/:id`, `POST /admissions/:id/nursing-notes`, `GET/POST /wards`, `GET/POST /beds`, `PATCH /beds/:id/status`, `POST /beds/:id/allocate`, `POST /beds/:id/release`
- **Billing & Payments:** `GET/POST /bills`, `GET /bills/:id`, `POST /bills/:id/items`, `PATCH/DELETE /bills/:id/items/:itemId`, `PATCH /bills/:id/financials`, `GET/POST /payments`, `GET /bills/:id/payments`
- **Discharge & Lab:** `GET/POST /discharges`, `GET/POST /lab-requests`, `PATCH /lab-requests/:id`
- **Dashboard & Reports:** `GET /dashboard/stats`, `GET /dashboard/appointments`, `GET /dashboard/recent-activities`, `GET /reports/{patients,appointments,admissions,bed-occupancy,revenue,outstanding-dues,discharges}`

---

## Local Installation & Setup

### Prerequisites
- Node.js `>= 20.0.0`
- MongoDB running locally (`mongodb://127.0.0.1:27017`) or a MongoDB Atlas connection string.

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` into `server/.env` and `client/.env`:
- **`server/.env`**:
  ```env
  NODE_ENV=development
  PORT=5000
  MONGODB_URI=mongodb://127.0.0.1:27017/hims_db
  JWT_SECRET=replace_with_a_secure_random_string_minimum_32_characters
  JWT_EXPIRES_IN=1d
  CLIENT_URL=http://localhost:5173
  RATE_LIMIT_LOGIN_MAX=50
  ```
- **`client/.env`**:
  ```env
  VITE_API_BASE_URL=http://localhost:5000/api/v1
  ```

### 3. Seed Demo Data (Safe & Repeatable)
```bash
npm run seed
```

### 4. Run Locally
```bash
npm run dev
```
- Frontend UI: `http://localhost:5173`
- Backend API: `http://localhost:5000/api/v1`
- Swagger UI: `http://localhost:5000/api/v1/docs`

---

## Demo Reviewer Credentials

Password for all demo accounts: **`Demo@1234`** (also clickable as 1-click quick-fill cards on the Login page).

| Role | Email | Key Capabilities |
|---|---|---|
| **ADMIN** | `admin@hims.demo` | Full access, user management, wards/beds setup, audited discharge overrides |
| **RECEPTION** | `reception@hims.demo` | Patient registration, search, appointment booking/check-in, IPD admissions |
| **DOCTOR** | `doctor@hims.demo` | View assigned appointments, record consultations, diagnosis, prescriptions |
| **NURSE** | `nurse@hims.demo` | View inpatients, bed map, update cleaning/available status, nursing notes |
| **BILLING** | `billing@hims.demo` | Generate bills, add charges, adjust tax/discount, record payments, discharge cleared bills |
| **LAB** | `lab@hims.demo` | Manage diagnostic test queue and enter lab result summaries |

---

## Testing Instructions

### Automated Backend Integration Tests (Vitest + Supertest)
Runs against a dedicated `hims_test_db` database covering all 10 end-to-end scenarios plus negative/security tests (invalid login, RBAC enforcement, duplicate appointments, concurrent bed protection, invalid/duplicate payments, unpaid discharge block, Admin override audit, bed release):
```bash
npm test
```

### Production Builds & Linting
```bash
npm run build
npm run lint
```

---

## Deployment Guide

### Database (MongoDB Atlas)
1. Create a MongoDB Atlas cluster (M0 free tier works; Atlas clusters run as replica sets, enabling full multi-document ACID transactions automatically via `runWithOptionalTransaction`).
2. Copy the connection string as `MONGODB_URI` and run `npm run seed` once against the Atlas URI to populate demo users, doctors, wards, beds, and sample records.

### Backend (Render)
1. Connect the GitHub repository in Render using the included [`render.yaml`](render.yaml) blueprint (root directory: `server`, build: `npm install && npm run build`, start: `npm run start`, health check: `/api/v1/health`).
2. Set `MONGODB_URI`, `JWT_SECRET`, and `CLIENT_URL` (your Vercel frontend URL, comma-separated if multiple) in Render environment variables.
3. `SEED_ON_EMPTY=true` is enabled in `render.yaml` so an empty MongoDB Atlas database automatically seeds demo accounts and sample hospital data on initial startup without requiring paid SSH shell access.

### Frontend (Vercel)
1. Import the GitHub repository in Vercel with **Root Directory** set to `client`.
2. Set `VITE_API_BASE_URL` to `https://<your-render-service>.onrender.com/api/v1`.
3. `client/vercel.json` handles React Router SPA rewrites automatically.

---

## Known Limitations & Design Notes

- **Standalone vs Replica Set MongoDB:** Local standalone MongoDB instances do not support multi-document transactions. The backend automatically detects replica-set capability (`db.admin().command({ hello: 1 })`) and uses real MongoDB transactions on Atlas/Replica Sets, while enforcing atomic conditional `findOneAndUpdate` + partial unique indexes + compensating rollbacks on standalone instances.
- **Currency Units:** All database and API monetary fields are stored as integer **paise** (`1 INR = 100 paise`) to prevent floating-point rounding drift; the UI converts ₹ inputs to paise automatically.
- **Scope Choices:** Real payment gateways, HL7/FHIR integrations, and SMS/email notifications are intentionally out of scope for this 48-hour MVP.

---

## Third-Party Libraries & AI Assistance Disclosure

- **Open-Source Libraries:** React, Vite, Tailwind CSS, shadcn/ui (Radix UI), Lucide React, Recharts, TanStack Query, React Hook Form, Zod, Axios, Sonner, Express, Mongoose, bcryptjs, jsonwebtoken, Helmet, CORS, express-rate-limit, Swagger UI Express, Vitest, Supertest.
- **AI Coding Assistance Disclosure:** An AI coding assistant (Google Antigravity) was used to assist in architecting, scaffolding, implementing, and testing this codebase, with all workflows, schemas, RBAC rules, and builds verified directly via automated tests and live browser execution.

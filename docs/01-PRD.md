# 1. Product Requirements Document (PRD) — MedCore HIMS

## App Overview
- **Product Name:** MedCore HIMS (Hospital Information Management System)
- **One-Line Idea:** An end-to-end, role-aware clinical and hospital revenue workflow platform connecting patient registration, OPD visits, inpatient bed occupancy, itemized billing, and audited discharge.
- **Evaluation Scope:** Built as a full-stack TypeScript MERN MVP for the CodeShape 48-Hour Full-Stack Technical Assignment using strictly synthetic demo data.

---

## Problem Statement
Small and mid-sized hospitals frequently suffer from disconnected workflows where reception, OPD doctors, ward nursing stations, billing clerks, and discharge desks operate on isolated spreadsheets or paper slips. This causes:
- Duplicate patient files or manual UHID errors
- Double-booked doctor appointment slots
- Concurrent double-allocation of the same hospital bed
- Calculation drift in itemized inpatient bills and missed uncollected dues at discharge
- Delayed bed turnover because ward availability is not tied atomically to discharge completion

MedCore HIMS solves these bottlenecks with a single database-backed workflow where every downstream clinical and financial step inherits verified upstream state.

---

## Target Users & Implemented Roles

| Role | Demo Account (`Demo@1234`) | Primary Responsibilities |
|---|---|---|
| **ADMIN** | `admin@hims.demo` | Full platform control, user provisioning/deactivation, wards & beds setup, reports, settings, and audited discharge overrides with mandatory reason |
| **RECEPTION** | `reception@hims.demo` | Patient registration (auto-UHID), patient edits, OPD appointment booking/check-in/cancellation, IPD admission & bed assignment |
| **DOCTOR** | `doctor@hims.demo` | Scoped view of assigned OPD schedule, clinical consultation capture (vitals, diagnosis, advice, prescriptions, lab triggers), admission & standard discharge |
| **NURSE** | `nurse@hims.demo` | View inpatients and ward bed map, record inpatient nursing notes, manage permitted bed cleaning/available transitions, read-only lab queue view |
| **BILLING** | `billing@hims.demo` | Generate itemized IPD bills, manage charges/discount/tax, record idempotent payments, settle cleared discharges, access financial reports |
| **LAB** | `lab@hims.demo` | Create diagnostic orders and update lab sample/processing status and result summaries |

---

## Main Features & MVP Scope

1. **Authentication & Session Control:** Email/password login (`bcryptjs`), `HS256` JWT bearer auth with `jti` revocation on logout and `tokenVersion` invalidation on password/role/status changes, protected frontend routes, and backend RBAC middleware.
2. **Patient Registry & Profile:** Auto-generated sequential UHID (`HIMS-YYYY-XXXXXX`), optional Date of Birth auto-calculating Age, search by UHID/name/phone, edit details, and a 6-tab clinical history view (`Overview`, `Appointments`, `Consultations`, `Admissions`, `Billing`, `Discharges`).
3. **Doctors & OPD Appointments:** Specialist profiles with department, fee (integer paise), and shift availability; conflict-protected slot booking (`Booked` → `Confirmed` → `Checked-in` → `Completed` / `Cancelled`) backed by a MongoDB partial unique index and live UI disabled `(Booked)` slot indicators.
4. **OPD Consultation:** Doctor-scoped pending queue, structured capture of vitals, symptoms, diagnosis, clinical notes, advice, medicine prescriptions, and automatic `LabRequest` creation.
5. **IPD Admission & Bed Management:** Visual color-coded ward/bed board (`Available`, `Occupied`, `Cleaning`, `Maintenance`), atomic conditional bed claiming preventing double occupancy, bed transfers, and inpatient nursing notes.
6. **Itemized Billing & Payments:** Server-side integer **paise** calculations (`Subtotal - Discount + Tax = Grand Total`, `Outstanding Balance = Grand Total - Total Paid`), post-discharge charge lock, partial/full payments (`Cash`, `UPI`, `Card`, `Bank Transfer`), and idempotency keys preventing duplicate payment submissions.
7. **Discharge & Bed Release:** Pre-discharge bill summary + dues clearance check; blocks discharge when `outstandingBalance > 0` unless an `ADMIN` supplies a mandatory audit reason (`overrideUsed`, `overrideReason`, `approvedBy`, `outstandingAtDischarge`); atomically marks admission `Discharged` and releases bed to `Available`.
8. **Dashboard & Operational Reports:** Live KPI telemetry strip (`8` metrics), Ward Bed Occupancy stacked chart, Appointment Status breakdown donut, live activity timeline, and `7` filterable reports (Patients, Appointments, Admissions, Bed Occupancy, Revenue, Outstanding Dues, Discharges).

---

## Core User Stories
- **As Receptionist**, I want UHID codes to generate automatically on patient registration and already-booked doctor time slots to be blocked, so patients are never registered twice or double-booked.
- **As a Doctor**, I want to see only my assigned appointments and save diagnosis, vitals, prescriptions, and lab requests in one consultation screen so visit history stays tied to the patient profile.
- **As Admission/Ward Staff**, I want bed allocation to claim an `Available` bed atomically so two staff members can never assign the same bed simultaneously.
- **As a Billing Officer**, I want all line totals, taxes, discounts, and balances computed strictly on the backend in integer paise so invoices never suffer floating-point drift or client tampering.
- **As an Administrator**, I want unpaid discharges blocked by default while allowing an audited emergency Admin override with a mandatory reason, ensuring every bed release preserves complete financial accountability.

---

## Success Metrics
- **Workflow Completion:** 100% of the 8-step core journey (Register → Book → Consult → Admit → Occupy Bed → Bill/Pay → Discharge → Release Bed) persists cleanly to MongoDB via API.
- **Integrity Guarantees:** Zero duplicate active appointments (`409`), zero double-allocated beds (`409`), zero overpayments (`400`), and zero unauthorized cross-role/IDOR mutations (`403`).
- **Verification Gates:** Passing TypeScript `typecheck`, production `build` (with zero Vite chunk-size warnings), ESLint (`0` errors), and `18/18` automated Vitest + Supertest integration & security tests.

---

## Explicitly Out of Scope for v1 (MVP Boundaries)
- Live payment gateway integration (Razorpay / Stripe checkout) — payments use recorded offline/POS modes (`Cash`, `UPI`, `Card`, `Bank Transfer`) without card collection.
- External HL7 / FHIR hospital integration or DICOM imaging viewer.
- SMS / WhatsApp / Email notification dispatchers and refresh-token cookie rotation across multiple browser domains.
- Pharmacy inventory / stock batch expiry depletion and multi-branch hospital tenancy.

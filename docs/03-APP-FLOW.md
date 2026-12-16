# 3. App Flow Document — MedCore HIMS

## End-to-End Connected Journey

```mermaid
flowchart LR
  Login["/login\nJWT + Role Session"] --> Dash["/dashboard\nLive KPIs & Quick Actions"]
  Dash --> Pat["/patients\nRegister Patient (Auto UHID)"]
  Pat --> Apt["/appointments\nBook Slot (Booked Lock)"]
  Apt --> Cons["/consultations\nVitals, Dx, Rx & Lab Trigger"]
  Cons --> Adm["/admissions\nAdmit + Select Available Bed"]
  Adm --> Beds["/beds\nBed Marked Occupied"]
  Beds --> Bill["/billing/:id\nAdd Charges + Server Paise Math"]
  Bill --> Pay["Record Payment\nPaid / Balance 0"]
  Pay --> Dis["/discharge\nClear Dues / Admin Override"]
  Dis --> Rel["Admission Discharged\nBed Released -> Available"]
```

---

## Screen Inventory & Access Matrix

| Route | Component | Required Permission | Primary User Actions |
|---|---|---|---|
| `/login` | `LoginPage` | Public | Email/password login, 1-click demo role selector (`6` roles) |
| `/dashboard` | `DashboardPage` | `dashboard:read` | View live 8 KPI cards, Ward Occupancy chart, OPD breakdown donut, queues, quick actions |
| `/patients` | `PatientsPage` | `patients:read` | Search by UHID/name/phone, filter gender, open Register/Edit modal |
| `/patients/:id` | `PatientProfilePage` | `patients:read` | Inspect 6 history tabs (`Overview`, `Appointments`, `Consultations`, `Admissions`, `Billing`, `Discharges`) |
| `/doctors` | `DoctorsPage` | `doctors:read` | Add/edit doctors (Admin), filter department/status, view availability & fee |
| `/appointments` | `AppointmentsPage` | `appointments:read` | Search/filter, Book OPD modal (auto-disables occupied slots), Confirm / Check-in / Cancel |
| `/consultations` | `ConsultationsPage` | `consultations:read` | Select pending OPD appointment, enter vitals/symptoms/diagnosis/advice/Rx/labs, mark Completed |
| `/admissions` | `AdmissionsPage` | `admissions:read` | Admit inpatient with `admissionAt` & available bed, navigate to `/billing?admissionId=` or details |
| `/admissions/:id` | `AdmissionDetailsPage` | `admissions:read` | View linked patient/bed/bill/discharge, add nursing notes (`Nurse`/`Reception`/`Doctor`/`Admin`) |
| `/beds` | `BedsPage` | `beds:read` | Color-coded ward map, Add Ward/Bed (`Admin`), Allocate bed (`Occupied`), transition `Cleaning`/`Available`/`Maintenance` |
| `/billing` | `BillingPage` | `bills:read` | Search/filter bills, handle `?admissionId=` redirect or open pre-filled Generate IPD Bill modal |
| `/billing/:id` | `BillDetailsPage` | `bills:read` | Add/edit/remove itemized charges (locked post-discharge), update discount/tax, record payment |
| `/payments` | `PaymentsPage` | `payments:read` | Ledger of payments across bills with mode/reference filter |
| `/discharge` | `DischargePage` | `discharges:read` | Select active admission, inspect final bill, enforce `₹0` balance rule or audited `ADMIN` override, finalize |
| `/lab` | `LabPage` | `lab:read` | View lab queue (`NURSE` read-only), create order (`DOCTOR`/`LAB`/`ADMIN`), update status/results (`LAB`/`ADMIN`) |
| `/reports` | `ReportsPage` | `reports:read` | Switch across 7 operational/financial reports with date-range & status filters |
| `/users` | `UsersPage` | `users:manage` | Create staff users, change roles, link `DOCTOR` profile, activate/deactivate accounts (`ADMIN`) |
| `/settings` | `SettingsPage` | Signed-in user (view); `settings:manage` (edit) | View signed-in permissions; update hospital info & default consultation/tax config (`ADMIN`) |

---

## Core Button Actions & State Flows

### 1. Login / Logout Flow
- **Action:** Submit credentials on `/login` (`Sign In`) or click any of the 6 demo role cards to auto-fill credentials.
  - **Success:** Stores JWT + user profile, clears any prior TanStack Query cache (`queryClient.clear()`), shows toast `"Welcome back, <Name>"`, navigates to `/dashboard`.
  - **Error:** Invalid credentials (`401`), deactivated user (`403`), or rate-limit hit (`429`) renders inline alert banner with server message.
- **Action:** Click sidebar `Logout` or header avatar menu `Logout`.
  - **Behavior:** Calls `POST /api/v1/auth/logout` (revoking token `jti` on backend), clears `localStorage` + React Query cache, redirects to `/login`.

### 2. Patient Registration → Appointment → Consultation
- **Register Patient:** Entering `Date of Birth` automatically computes and populates `Age`. Submitting sends `POST /patients`, generating `HIMS-YYYY-XXXXXX`, closes modal, refreshes table, and displays success toast.
- **Book Appointment:** Selecting Doctor auto-fills Department and fetches active slots (`appointmentsApi.list({ doctorId, date })`). Occupied active slots render `<slot> (Booked)` disabled in the selector. Submitting enforces conflict protection (`409` error toast if concurrent conflict occurs).
- **Record Consultation:** Opening a pending OPD visit allows Doctors/Admins to record vitals, diagnosis, advice, prescription rows, and lab test names; non-writing roles see an explicit read-only `<Alert>` banner. Saving creates `Consultation`, creates `LabRequest` rows if tests specified, and marks appointment `Completed` (`isActiveSlot: false`).

### 3. Admission → Bed Allocation → Billing → Discharge
- **Admit Inpatient:** Selecting an available bed and `admissionAt` creates `Admission` (`ADM-YYYY-XXXXXX`) and atomically sets Bed `status = 'Occupied'`.
- **Billing Shortcut (`?admissionId=`):** Clicking `Billing` on an inpatient row opens `/billing?admissionId=<id>`:
  - If a bill exists (`billsApi.list({ admissionId })`), immediately redirects to `/billing/<billId>`.
  - Otherwise, opens **Generate IPD Bill** modal pre-selecting that admission and pre-filling ward/bed daily rate.
- **Record Payment:** Opening `Record Payment` validates `amount > 0` and `amount <= outstandingBalance`, attaches an idempotency key, updates server totals (`Paid` / `Partially Paid`), and displays receipt reference (`PAY-YYYY-XXXXXX`).
- **Finalize Discharge:** Selecting an active admission displays financial clearance:
  - **Balance `> 0` (Non-Admin or Override unchecked):** Blocks confirmation cleanly.
  - **Balance `> 0` (`ADMIN` Override checked):** Requires mandatory `overrideReason` (>= 5 chars) + `ConfirmDialog` confirmation; records `Completed with Admin Override` and audit fields.
  - **Success:** Marks admission `Discharged`, writes immutable `Discharge` record, releases bed back to `Available`, invalidates admissions/beds/bills/dashboard queries.

---

## Loading, Empty & Error States
- **Loading States:** `LoadingState` renders skeleton KPI cards and skeleton table rows matching the active layout grid; buttons disable with `"Saving..."` / `"Generating..."` text during mutations.
- **Empty States:** `EmptyState` renders dashed clinical containers with icon, explanation, and role-permitted CTA (e.g., `"No upcoming OPD appointments"` with `"Schedule Appointment"`, `"No patients found"`).
- **Error States:** `ErrorState` renders actionable error alerts with a `Retry` button wired to `query.refetch()`, and form fields display inline Zod validation errors underneath inputs.
- **Access Denied State:** Unauthorized routes inside `ProtectedRoute` display an explicit `"Access Restricted"` `ErrorState` rather than blank screens.

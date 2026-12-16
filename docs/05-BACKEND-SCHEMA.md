# 5. Backend Schema Document — MedCore HIMS

## Entity Relationship Overview

```mermaid
erDiagram
  User ||--o| Doctor : "optional doctorId link"
  Patient ||--o{ Appointment : "books"
  Doctor ||--o{ Appointment : "assigned"
  Appointment ||--o| Consultation : "1-to-1 clinical visit"
  Consultation ||--o{ LabRequest : "orders"
  Ward ||--o{ Bed : "contains"
  Patient ||--o{ Admission : "admitted"
  Doctor ||--o{ Admission : "attending"
  Bed ||--o| Admission : "currentAdmissionId"
  Admission ||--o| Bill : "1-to-1 invoice"
  Bill ||--o{ Payment : "settled by"
  Admission ||--o| Discharge : "finalized via"
```

---

## Collections, Columns, Types & Indexes (`server/src/models/`)

### 1. `users` (`User.model.ts`)
| Field | Type | Constraints / Notes |
|---|---|---|
| `_id` | `ObjectId` | Primary Key |
| `name` | `String` | Required, trimmed (`2..100`) |
| `email` | `String` | Required, **unique**, lowercase |
| `passwordHash` | `String` | Required, `bcryptjs` cost 12, `select: false`, stripped in `toJSON` |
| `role` | `String (Enum)` | `'ADMIN' \| 'RECEPTION' \| 'DOCTOR' \| 'NURSE' \| 'BILLING' \| 'LAB'` |
| `doctorId` | `ObjectId (ref Doctor)` | Nullable; links `DOCTOR` login to Doctor schedule & IDOR ownership |
| `active` | `Boolean` | Default `true`; deactivated users blocked in login and `requireAuth` |
| `tokenVersion` | `Number` | Default `0`; incremented on password/role/deactivation changes |
| `createdAt`, `updatedAt` | `Date` | Mongoose timestamps |
- **Indexes:** `email` (unique), `{ role: 1, active: 1 }`.

### 2. `revokedtokens` (`RevokedToken.model.ts`)
- `_id` (`ObjectId`), `jti` (`String`, **unique**), `expiresAt` (`Date`, **TTL index** `expireAfterSeconds: 0` auto-purging expired logout entries).

### 3. `counters` (`Counter.model.ts`)
- `_id` (`String` e.g. `patient_uhid_2026`, `appointment_num_2026`), `seq` (`Number`, atomic `$inc`).

### 4. `patients` (`Patient.model.ts`)
- `uhid` (`String`, **unique**, uppercase, auto-generated `HIMS-YYYY-XXXXXX`)
- `fullName` (`String`), `dateOfBirth` (`Date \| null`), `age` (`Number`, `0..130`), `gender` (`Male \| Female \| Other`), `phone` (`String`), `email` (`String`), `bloodGroup` (`Enum`), `address` (`String`), `allergies` (`String`)
- `emergencyContact` (embedded `{ name, relation, phone }`)
- `createdBy` (`ObjectId ref User`), `createdAt`, `updatedAt`
- **Indexes:** `uhid` (unique), `{ phone: 1 }`, `{ fullName: 1 }`, `{ createdAt: -1 }`.

### 5. `doctors` (`Doctor.model.ts`)
- `name` (`String`), `email` (`String`, **unique**, lowercase), `phone` (`String`), `department` (`String`), `speciality` (`String`), `qualification` (`String`)
- `availability` (embedded `{ days: string[], startTime, endTime, slotDurationMinutes }`)
- `consultationFee` (`Number`, integer **paise** validated by `Number.isInteger`), `active` (`Boolean`)
- **Indexes:** `email` (unique), `{ department: 1, active: 1 }`, `{ name: 1 }`.

### 6. `appointments` (`Appointment.model.ts`)
- `appointmentNumber` (`String`, **unique**, `APT-YYYY-XXXXXX`), `patientId` (`ref Patient`), `doctorId` (`ref Doctor`), `department` (`String`)
- `appointmentDate` (`Date`), `appointmentDateKey` (`YYYY-MM-DD`), `timeSlot` (`HH:mm`), `reason` (`String`)
- `status` (`Booked \| Confirmed \| Checked-in \| Completed \| Cancelled`), `isActiveSlot` (`Boolean`, derived in `pre('validate')`), `cancellationReason` (`String`), `createdBy` (`ref User`)
- **Indexes:**
  - Partial unique `{ doctorId: 1, appointmentDateKey: 1, timeSlot: 1 }` with `partialFilterExpression: { isActiveSlot: true }` (prevents concurrent double booking of active slots while allowing re-use after cancellation/completion)
  - `{ patientId: 1, appointmentDate: -1 }`, `{ appointmentDateKey: 1, status: 1 }`.

### 7. `consultations` (`Consultation.model.ts`)
- `appointmentId` (`ref Appointment`, **unique**), `patientId` (`ref Patient`), `doctorId` (`ref Doctor`), `symptoms` (`String`), `diagnosis` (`String`), `clinicalNotes` (`String`), `advice` (`String`)
- `vitals` (`{ bp, temperature, pulse, spo2, weight }`), `prescriptionItems` (`[{ medicineName, dosage, frequency, duration, instructions }]`), `labTestsRequested` (`string[]`), `createdBy` (`ref User`)
- **Indexes:** `appointmentId` (unique), `{ patientId: 1, createdAt: -1 }`, `{ doctorId: 1, createdAt: -1 }`.

### 8. `wards` & `beds` (`Ward.model.ts`, `Bed.model.ts`)
- **Ward:** `name` (`String`, **unique**), `type` (`General \| Semi-Private \| Private \| ICU \| Emergency \| Pediatric \| Maternity`), `floor` (`String`), `dailyRate` (integer **paise**), `description`, `active` (`Boolean`).
- **Bed:** `wardId` (`ref Ward`), `bedNumber` (`String`, uppercase), `type` (`Standard \| Semi-Private \| Private \| ICU \| Pediatric \| Isolation`), `status` (`Available \| Occupied \| Cleaning \| Maintenance`), `dailyRate` (integer **paise**), `currentAdmissionId` (`ref Admission \| null`), `currentPatientId` (`ref Patient \| null`), `notes` (`String`).
- **Indexes (Bed):** Compound unique `{ wardId: 1, bedNumber: 1 }`, `{ status: 1 }`.

### 9. `admissions` (`Admission.model.ts`)
- `admissionNumber` (`String`, **unique**, `ADM-YYYY-XXXXXX`), `patientId` (`ref Patient`), `doctorId` (`ref Doctor`), `department` (`String`), `bedId` (`ref Bed`), `admissionAt` (`Date`), `admissionReason` (`String`), `status` (`Admitted \| Discharged`), `nursingNotes` (`[{ _id, note, vitalsSummary, recordedBy, recordedByName, recordedAt }]`), `createdBy` (`ref User`).
- **Indexes:**
  - Partial unique `{ patientId: 1 }` where `status: 'Admitted'` (prevents multiple simultaneous active admissions for one patient)
  - Partial unique `{ bedId: 1 }` where `status: 'Admitted'` (prevents two active admissions sharing one bed)
  - `{ status: 1, admissionAt: -1 }`.

### 10. `bills` & `payments` (`Bill.model.ts`, `Payment.model.ts`)
- **Bill:** `patientId` (`ref Patient`), `admissionId` (`ref Admission`, **unique**), `billNumber` (`String`, **unique**, `BILL-YYYY-XXXXXX`), `items` (`[{ _id, description, category, quantity, unitPrice, total, addedBy, addedAt }]`), `subtotal`, `discount`, `tax`, `grandTotal`, `totalPaid`, `outstandingBalance` (all integer **paise** via `intValidator`), `paymentStatus` (`Unpaid \| Partially Paid \| Paid`), `createdBy` (`ref User`).
  - **Indexes (Bill):** `admissionId` (unique), `billNumber` (unique), `{ patientId: 1, createdAt: -1 }`, `{ paymentStatus: 1, outstandingBalance: -1 }`.
- **Payment:** `billId` (`ref Bill`), `patientId` (`ref Patient`), `amount` (integer **paise** >= 1), `mode` (`Cash \| UPI \| Card \| Bank Transfer`), `paidAt` (`Date`), `reference` (`String`, **unique**, uppercase, `PAY-YYYY-XXXXXX`), `idempotencyKey` (`String \| null`), `notes` (`String`), `receivedBy` (`ref User`).
  - **Indexes (Payment):** `reference` (unique), `{ billId: 1, paidAt: -1 }`, `{ patientId: 1, paidAt: -1 }`, partial unique `{ idempotencyKey: 1 }` where `{ idempotencyKey: { $type: 'string' } }`.

### 11. `discharges`, `labrequests` & `hospitalsettings`
- **Discharge (`Discharge.model.ts`):** `admissionId` (`ref Admission`, **unique**), `patientId` (`ref Patient`), `billId` (`ref Bill`), `dischargeAt` (`Date`), `diagnosis`, `summary`, `advice`, `followUp`, `finalStatus` (`Completed \| Completed with Admin Override \| Against Medical Advice`), `overrideUsed` (`Boolean`), `overrideReason` (`String`), `approvedBy` (`ref User \| null`), `outstandingAtDischarge` (integer **paise**), `dischargedBy` (`ref User`). Indexes: `admissionId` (unique), `{ patientId: 1, dischargeAt: -1 }`, `{ dischargeAt: -1 }`.
- **LabRequest (`LabRequest.model.ts`):** `requestNumber` (`String`, **unique**, `LAB-YYYY-XXXXXX`), `patientId` (`ref Patient`), `doctorId` (`ref Doctor`), `consultationId`, `admissionId`, `testName`, `category`, `priority` (`Routine \| Urgent`), `status` (`Requested \| Sample Collected \| In Progress \| Completed \| Cancelled`), `resultSummary`, `updatedBy`. Indexes: `{ status: 1, createdAt: -1 }`, `{ patientId: 1 }`.
- **HospitalSettings (`HospitalSettings.model.ts`):** Singleton `key: 'DEFAULT'` holding `hospitalName`, `hospitalCode`, `address`, `phone`, `email`, `defaultTaxPercent`, `currency`, `defaultConsultationFee`.

---

## Permissions & Data Ownership Rules
- **Backend RBAC (`server/src/config/permissions.ts`):** Every route behind `/api/v1` (except `/health`, `/auth/login`, `/docs*`) requires `requireAuth` + explicit `requirePermission` / `requireAnyPermission`.
- **Doctor Data Scoping (IDOR Prevention):** `DOCTOR` users fail closed (`doctorId` required): `listAppointments` and `listConsultations` scope to `currentUser.doctorId`; single-item reads/updates and `GET /doctors/:id/appointments` return `403` on mismatched or unlinked `doctorId`.
- **Discharge Override Audit Rule:** Only `ADMIN` can override `outstandingBalance > 0` during discharge, requiring `overrideReason.length >= 5` and persisting `approvedBy` + `outstandingAtDischarge`.
- **Post-Discharge Billing Lock:** Charge additions/edits/deletions/discount/tax changes return `409` after discharge, while payment collection remains allowed to settle override dues.

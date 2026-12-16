# End-to-End Walkthrough & Reviewer Guide (3–5 Min Demo) — MedCore HIMS

Follow this chronological script when recording the submission walkthrough video or executing remote QA evaluation against the live URL. All records below use synthetic demo data only (`Demo@1234` across all 6 role accounts).

---

## 0. Login & Dashboard Telemetry (`0:00 – 0:45`)
1. Open `/login` and show the 6 quick-fill role cards (`ADMIN`, `RECEPTION`, `DOCTOR`, `NURSE`, `BILLING`, `LAB`).
2. Click **Hospital Admin** (`admin@hims.demo` / `Demo@1234`) and sign in.
3. Highlight the **Hospital Command Center** banner, the `8` live MongoDB KPI tiles, **Ward Bed Occupancy Overview** stacked chart, **Appointment Status Breakdown** donut, and recent clinical activity timeline.

## 1. Patient Registration & Auto-UHID (`0:45 – 1:15`)
1. Click **Register Patient** (or navigate to `/patients` → **Register New Patient**).
2. Enter a Date of Birth (e.g., `1994-05-15`) and observe **Age** auto-calculate (`32`).
3. Fill full name (e.g., `Riya Sen Demo`), gender, phone, address, emergency contact, and submit.
4. Confirm a unique sequential UHID (`HIMS-YYYY-XXXXXX`) is assigned and open `/patients/:id` to show the 6-tab clinical profile (`Overview`, `Appointments`, `Consultations`, `Admissions`, `Billing`, `Discharges`).

## 2. Conflict-Protected Appointment Booking (`1:15 – 1:50`)
1. Navigate to `/appointments` → **Book OPD Appointment**.
2. Select the newly registered patient and `Dr. Arjun Mehta` (`Cardiology` auto-fills).
3. Select a date and notice occupied active slots render disabled as `<slot> (Booked)`. Pick an available slot and submit (`APT-YYYY-XXXXXX`).
4. Optional quick proof: reopen **Book OPD Appointment** for the same doctor and date to confirm the newly booked slot now renders disabled as `(Booked)`.

## 3. OPD Consultation & Lab Order (`1:50 – 2:30`)
1. Navigate to `/consultations` (or sign in as `doctor@hims.demo` to demonstrate Doctor-scoped access).
2. Open the pending appointment, record vitals, symptoms, diagnosis, clinical notes, advice, and a prescription medicine line, and check **Mark appointment as Completed**.
3. Save and confirm the appointment moves to `Completed` and persists on reload.

## 4. IPD Admission & Atomic Bed Allocation (`2:30 – 3:10`)
1. Navigate to `/admissions` → **Admit Inpatient & Allocate Bed**.
2. Select the patient, attending doctor, verified `admissionAt` datetime-local value, admission reason, and an `Available` bed (e.g., `GEN-101`).
3. Navigate to `/beds` and confirm the selected bed turned **`Occupied`** with the patient's name, UHID, and admission number attached (preventing double allocation to another patient).

## 5. Itemized Billing & Payment Settlement (`3:10 – 4:00`)
1. From `/admissions`, click **Billing** on the active admission (routes cleanly to `/billing?admissionId=...` and pre-selects the admission + daily bed charge).
2. Generate the bill (`BILL-YYYY-XXXXXX`), then add a second line item (e.g., `Procedure` or `Lab` charge). Verify server-calculated **Subtotal**, **Grand Total**, and **Outstanding Balance** (`Subtotal - Discount + Tax`).
3. Demonstrate the unpaid discharge rule on `/discharge` (`Discharge blocked` when `outstandingBalance > 0`, or Admin-only audited override checkbox with mandatory reason).
4. Return to `/billing/:id` → **Record Payment**, settle the exact outstanding balance via `UPI` or `Cash`, and verify `Paid` status and `₹0.00` balance (`PAY-YYYY-XXXXXX` preserved).

## 6. Final Discharge & Automatic Bed Release (`4:00 – 4:35`)
1. Navigate to `/discharge`, verify `"Financial Clearance Verified"` (`₹0.00` dues) and pre-filled `dischargeAt`.
2. Enter Final Diagnosis, Summary, Advice, and Follow-up, then confirm **Confirm Discharge**.
3. Verify admission status updates to **`Discharged`**, discharge history saves the record, and `/beds` shows the previously occupied bed released back to **`Available`**.

## 7. Reports, Swagger API Docs & Multi-Role Check (`4:35 – 5:00`)
1. Open `/reports` to demonstrate date/status filtering across the 7 operational & financial reports.
2. Briefly open `/api/v1/docs` (Swagger UI) to show interactive OpenAPI 3.0 documentation, or switch to `nurse@hims.demo` / `reception@hims.demo` to demonstrate strict RBAC navigation and read-only enforcement.

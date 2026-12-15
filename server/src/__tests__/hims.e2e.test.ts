import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/hims_test_db';
process.env.JWT_SECRET = 'hims_vitest_secret_key_for_automated_testing_2026';

import { createApp } from '../app';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { Bed } from '../models/Bed.model';
import { Doctor } from '../models/Doctor.model';
import { Ward } from '../models/Ward.model';
import { seedDatabase } from '../seed/seed';

const app = createApp();

describe('HIMS Complete Workflow & Business Integrity API Tests', () => {
  let adminToken = '';
  let receptionToken = '';
  let doctorToken = '';
  let billingToken = '';
  let nurseToken = '';
  let labToken = '';

  let createdPatientId = '';
  let secondPatientId = '';
  let doctorId = '';
  let appointmentId = '';
  let availableBedId = '';
  let secondAvailableBedId = '';
  let admissionId = '';
  let billId = '';

  beforeAll(async () => {
    await connectDatabase(process.env.MONGODB_URI!);
    await mongoose.connection.dropDatabase();
    await seedDatabase();
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  });

  it('HEALTH & SEED IDEMPOTENCY: health endpoint works and re-seeding creates no duplicates', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.database).toBe('connected');

    const beforeDoctors = await Doctor.countDocuments();
    await seedDatabase();
    const afterDoctors = await Doctor.countDocuments();
    expect(afterDoctors).toBe(beforeDoctors);
  });

  it('TEST 1 & NEGATIVE AUTH: rejects invalid login and logs in all 6 demo roles', async () => {
    const badLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@hims.demo', password: 'WrongPassword123' });
    expect(badLogin.status).toBe(401);
    expect(badLogin.body.success).toBe(false);

    const loginRole = async (email: string) => {
      const r = await request(app)
        .post('/api/v1/auth/login')
        .send({ email, password: 'Demo@1234' });
      expect(r.status).toBe(200);
      expect(r.body.data.token).toBeTruthy();
      return r.body.data.token as string;
    };

    adminToken = await loginRole('admin@hims.demo');
    receptionToken = await loginRole('reception@hims.demo');
    doctorToken = await loginRole('doctor@hims.demo');
    nurseToken = await loginRole('nurse@hims.demo');
    billingToken = await loginRole('billing@hims.demo');
    labToken = await loginRole('lab@hims.demo');
  });

  it('UNAUTHORIZED ACCESS: blocks unauthenticated & insufficient-role requests', async () => {
    const noAuth = await request(app).get('/api/v1/patients');
    expect(noAuth.status).toBe(401);

    // Reception cannot manage users or create bills
    const receptionUsers = await request(app)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${receptionToken}`);
    expect(receptionUsers.status).toBe(403);

    const receptionBill = await request(app)
      .post('/api/v1/bills')
      .set('Authorization', `Bearer ${receptionToken}`)
      .send({ admissionId: new mongoose.Types.ObjectId().toString() });
    expect(receptionBill.status).toBe(403);

    // Nurse cannot record payments
    const nursePayment = await request(app)
      .post('/api/v1/payments')
      .set('Authorization', `Bearer ${nurseToken}`)
      .send({ billId: new mongoose.Types.ObjectId().toString(), amount: 5000, mode: 'Cash' });
    expect(nursePayment.status).toBe(403);
  });

  it('TEST 2: registers new patients and auto-generates unique UHIDs; rejects missing fields', async () => {
    const invalidRes = await request(app)
      .post('/api/v1/patients')
      .set('Authorization', `Bearer ${receptionToken}`)
      .send({ fullName: 'A' });
    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body.success).toBe(false);
    expect(Array.isArray(invalidRes.body.errors)).toBe(true);

    const res1 = await request(app)
      .post('/api/v1/patients')
      .set('Authorization', `Bearer ${receptionToken}`)
      .send({
        fullName: 'Vikramaditya Rao',
        age: 41,
        gender: 'Male',
        phone: '+91-9900112233',
        address: '12 Residency Road, Bengaluru',
        emergencyContact: { name: 'Kavya Rao', relation: 'Spouse', phone: '+91-9900112244' },
      });
    expect(res1.status).toBe(201);
    expect(res1.body.data.patient.uhid).toMatch(/^HIMS-\d{4}-\d{6}$/);
    createdPatientId = res1.body.data.patient._id;

    const res2 = await request(app)
      .post('/api/v1/patients')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        fullName: 'Nandini Verma',
        age: 36,
        gender: 'Female',
        phone: '+91-9900223344',
        address: '55 MG Road, Bengaluru',
        emergencyContact: { name: 'Suresh Verma', relation: 'Father', phone: '+91-9900223355' },
      });
    expect(res2.status).toBe(201);
    expect(res2.body.data.patient.uhid).not.toBe(res1.body.data.patient.uhid);
    secondPatientId = res2.body.data.patient._id;
  });

  it('TEST 3 & DUPLICATE APPOINTMENT PROTECTION: books appointment and blocks double-booking', async () => {
    const doc = await Doctor.findOne({ email: 'arjun.mehta@hims.demo' });
    expect(doc).toBeTruthy();
    doctorId = String(doc!._id);

    const todayKey = new Date().toISOString().slice(0, 10);

    const bookRes = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${receptionToken}`)
      .send({
        patientId: createdPatientId,
        doctorId,
        department: doc!.department,
        appointmentDate: todayKey,
        timeSlot: '15:30',
        reason: 'Chest tightness & ECG check',
      });
    expect(bookRes.status).toBe(201);
    appointmentId = bookRes.body.data.appointment._id;

    // Duplicate booking for same doctor + date + slot must fail with 409
    const dupRes = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${receptionToken}`)
      .send({
        patientId: secondPatientId,
        doctorId,
        department: doc!.department,
        appointmentDate: todayKey,
        timeSlot: '15:30',
        reason: 'Routine check',
      });
    expect(dupRes.status).toBe(409);

    const listRes = await request(app)
      .get('/api/v1/appointments')
      .set('Authorization', `Bearer ${doctorToken}`);
    expect(listRes.status).toBe(200);
    const found = listRes.body.data.some((a: { _id: string }) => a._id === appointmentId);
    expect(found).toBe(true);
  });

  it('TEST 4: doctor opens appointment and saves consultation + marks Completed', async () => {
    const consultRes = await request(app)
      .post('/api/v1/consultations')
      .set('Authorization', `Bearer ${doctorToken}`)
      .send({
        appointmentId,
        symptoms: 'Intermittent substernal tightness',
        diagnosis: 'Unstable Angina — Admit for Telemetry',
        clinicalNotes: 'BP 148/90, advise inpatient observation and cardiac enzymes.',
        advice: 'Strict bed rest, NPO till ECG review.',
        prescriptionItems: [
          {
            medicineName: 'Aspirin 150mg',
            dosage: '1 tab',
            frequency: 'Stat',
            duration: '1 day',
          },
        ],
        labTestsRequested: ['Cardiac Troponin T'],
        markCompleted: true,
      });

    expect(consultRes.status).toBe(201);
    expect(consultRes.body.data.consultation.diagnosis).toContain('Unstable Angina');

    const aptRes = await request(app)
      .get(`/api/v1/appointments/${appointmentId}`)
      .set('Authorization', `Bearer ${doctorToken}`);
    expect(aptRes.status).toBe(200);
    expect(aptRes.body.data.appointment.status).toBe('Completed');

    // Lab tech can view and complete requested lab test
    const labsRes = await request(app)
      .get('/api/v1/lab-requests')
      .set('Authorization', `Bearer ${labToken}`);
    expect(labsRes.status).toBe(200);
    expect(labsRes.body.data.length).toBeGreaterThan(0);
  });

  it('TEST 5 & TEST 6: admits patient, allocates bed atomically, and blocks double bed allocation', async () => {
    const availBeds = await Bed.find({ status: 'Available' }).limit(2);
    expect(availBeds.length).toBeGreaterThanOrEqual(2);
    availableBedId = String(availBeds[0]._id);
    secondAvailableBedId = String(availBeds[1]._id);

    // Duplicate bed number within same ward blocked
    const ward = await Ward.findById(availBeds[0].wardId);
    const dupBedRes = await request(app)
      .post('/api/v1/beds')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        wardId: String(ward!._id),
        bedNumber: availBeds[0].bedNumber,
        type: availBeds[0].type,
      });
    expect(dupBedRes.status).toBe(409);

    // Admit patient 1 to bed 1
    const admitRes = await request(app)
      .post('/api/v1/admissions')
      .set('Authorization', `Bearer ${receptionToken}`)
      .send({
        patientId: createdPatientId,
        doctorId,
        department: 'Cardiology',
        bedId: availableBedId,
        admissionReason: 'Telemetry & cardiac enzyme observation',
      });
    expect(admitRes.status).toBe(201);
    admissionId = admitRes.body.data.admission._id;

    const occupiedBed = await Bed.findById(availableBedId);
    expect(occupiedBed?.status).toBe('Occupied');

    // Attempt to allocate the same Occupied bed to patient 2 -> MUST FAIL (409)
    const doubleBedRes = await request(app)
      .post('/api/v1/admissions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        patientId: secondPatientId,
        doctorId,
        department: 'Cardiology',
        bedId: availableBedId,
        admissionReason: 'Attempted conflict allocation',
      });
    expect(doubleBedRes.status).toBe(409);

    // Attempt to admit same already-admitted patient to another bed -> MUST FAIL (409)
    const doublePatientRes = await request(app)
      .post('/api/v1/admissions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        patientId: createdPatientId,
        doctorId,
        department: 'Cardiology',
        bedId: secondAvailableBedId,
        admissionReason: 'Duplicate active admission check',
      });
    expect(doublePatientRes.status).toBe(409);

    // Nurse can record nursing note on active admission
    const noteRes = await request(app)
      .post(`/api/v1/admissions/${admissionId}/nursing-notes`)
      .set('Authorization', `Bearer ${nurseToken}`)
      .send({
        note: 'Patient resting comfortably on telemetry.',
        vitalsSummary: 'BP 130/80, HR 72',
      });
    expect(noteRes.status).toBe(201);
  });

  it('TEST 7: generates itemized bill and accurately computes server-side totals in paise', async () => {
    const createBillRes = await request(app)
      .post('/api/v1/bills')
      .set('Authorization', `Bearer ${billingToken}`)
      .send({
        admissionId,
        items: [
          {
            description: 'Ward Bed Charge (2 days)',
            category: 'Room/Bed',
            quantity: 2,
            unitPrice: 150000, // ₹1,500
          },
        ],
        discount: 50000, // ₹500
        tax: 0,
      });

    expect(createBillRes.status).toBe(201);
    billId = createBillRes.body.data.bill._id;
    expect(createBillRes.body.data.bill.subtotal).toBe(300000);
    expect(createBillRes.body.data.bill.grandTotal).toBe(250000);
    expect(createBillRes.body.data.bill.outstandingBalance).toBe(250000);

    // Add second charge item
    const addItemRes = await request(app)
      .post(`/api/v1/bills/${billId}/items`)
      .set('Authorization', `Bearer ${billingToken}`)
      .send({
        description: 'ECG & Cardiac Biomarkers',
        category: 'Lab',
        quantity: 1,
        unitPrice: 120000, // ₹1,200
      });

    expect(addItemRes.status).toBe(201);
    expect(addItemRes.body.data.bill.subtotal).toBe(420000);
    expect(addItemRes.body.data.bill.grandTotal).toBe(370000); // 420000 - 50000
    expect(addItemRes.body.data.bill.outstandingBalance).toBe(370000);
    expect(addItemRes.body.data.bill.paymentStatus).toBe('Unpaid');

    // Update second item qty 1 -> 2, verify server recalculation, then restore to 1
    const secondItemId = addItemRes.body.data.bill.items[1]._id as string;
    const updQtyRes = await request(app)
      .patch(`/api/v1/bills/${billId}/items/${secondItemId}`)
      .set('Authorization', `Bearer ${billingToken}`)
      .send({ quantity: 2 });
    expect(updQtyRes.status).toBe(200);
    expect(updQtyRes.body.data.bill.subtotal).toBe(540000);
    expect(updQtyRes.body.data.bill.grandTotal).toBe(490000);

    // Reject discount exceeding subtotal
    const badDiscountRes = await request(app)
      .patch(`/api/v1/bills/${billId}/financials`)
      .set('Authorization', `Bearer ${billingToken}`)
      .send({ discount: 9999999 });
    expect(badDiscountRes.status).toBe(400);

    // Restore second item quantity back to 1
    const restoreQtyRes = await request(app)
      .patch(`/api/v1/bills/${billId}/items/${secondItemId}`)
      .set('Authorization', `Bearer ${billingToken}`)
      .send({ quantity: 1 });
    expect(restoreQtyRes.status).toBe(200);
    expect(restoreQtyRes.body.data.bill.grandTotal).toBe(370000);
  });

  it('TEST 8: blocks discharge with pending dues & restricts override to ADMIN', async () => {
    // Normal discharge blocked when balance > 0
    const blockedRes = await request(app)
      .post('/api/v1/discharges')
      .set('Authorization', `Bearer ${billingToken}`)
      .send({
        admissionId,
        diagnosis: 'Resolved Angina',
        summary: 'Stable for discharge.',
        advice: 'Continue medication.',
        followUp: '7 days OPD.',
      });
    expect(blockedRes.status).toBe(400);

    // Non-admin attempting override -> 403 Forbidden
    const nonAdminOverride = await request(app)
      .post('/api/v1/discharges')
      .set('Authorization', `Bearer ${billingToken}`)
      .send({
        admissionId,
        diagnosis: 'Resolved Angina',
        summary: 'Stable for discharge.',
        advice: 'Continue medication.',
        followUp: '7 days OPD.',
        overrideUsed: true,
        overrideReason: 'Trying unauthorized override',
      });
    expect(nonAdminOverride.status).toBe(403);

    // Bed must remain Occupied because discharge failed
    const bedStillOccupied = await Bed.findById(availableBedId);
    expect(bedStillOccupied?.status).toBe('Occupied');
  });

  it('TEST 9: validates payment rules, prevents invalid/duplicate payments, and settles balance', async () => {
    // Invalid payment <= 0
    const zeroPay = await request(app)
      .post('/api/v1/payments')
      .set('Authorization', `Bearer ${billingToken}`)
      .send({ billId, amount: 0, mode: 'Cash' });
    expect(zeroPay.status).toBe(400);

    // Overpayment > outstandingBalance
    const overPay = await request(app)
      .post('/api/v1/payments')
      .set('Authorization', `Bearer ${billingToken}`)
      .send({ billId, amount: 9999999, mode: 'Card' });
    expect(overPay.status).toBe(400);

    // Partial payment with idempotency key
    const idemKey = 'test-pay-idem-key-001';
    const partialRes = await request(app)
      .post('/api/v1/payments')
      .set('Authorization', `Bearer ${billingToken}`)
      .send({
        billId,
        amount: 170000,
        mode: 'UPI',
        idempotencyKey: idemKey,
      });
    expect(partialRes.status).toBe(201);
    expect(partialRes.body.data.bill.paymentStatus).toBe('Partially Paid');
    expect(partialRes.body.data.bill.outstandingBalance).toBe(200000);

    // Duplicate payment submission with same idempotencyKey blocked (409)
    const dupPay = await request(app)
      .post('/api/v1/payments')
      .set('Authorization', `Bearer ${billingToken}`)
      .send({
        billId,
        amount: 170000,
        mode: 'UPI',
        idempotencyKey: idemKey,
      });
    expect(dupPay.status).toBe(409);

    // Final settlement payment
    const finalPay = await request(app)
      .post('/api/v1/payments')
      .set('Authorization', `Bearer ${billingToken}`)
      .send({
        billId,
        amount: 200000,
        mode: 'Card',
        idempotencyKey: 'test-pay-idem-key-002',
      });
    expect(finalPay.status).toBe(201);
    expect(finalPay.body.data.bill.paymentStatus).toBe('Paid');
    expect(finalPay.body.data.bill.outstandingBalance).toBe(0);
  });

  it('TEST 10: completes discharge, releases bed to Available, blocks duplicate discharge, updates dashboard', async () => {
    const disRes = await request(app)
      .post('/api/v1/discharges')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        admissionId,
        diagnosis: 'Stabilized Angina',
        summary: 'Telemetry normal for 24h; discharged in stable condition.',
        advice: 'Continue dual antiplatelets and low-salt diet.',
        followUp: 'Cardiology OPD after 7 days.',
      });
    expect(disRes.status).toBe(201);
    expect(disRes.body.data.discharge.finalStatus).toBe('Completed');

    // Admission marked Discharged
    const admRes = await request(app)
      .get(`/api/v1/admissions/${admissionId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(admRes.body.data.admission.status).toBe('Discharged');

    // Bed released to Available
    const releasedBed = await Bed.findById(availableBedId);
    expect(releasedBed?.status).toBe('Available');
    expect(releasedBed?.currentAdmissionId).toBeNull();

    // Payment records preserved
    const payHistory = await request(app)
      .get(`/api/v1/bills/${billId}/payments`)
      .set('Authorization', `Bearer ${billingToken}`);
    expect(payHistory.status).toBe(200);
    expect(payHistory.body.data.length).toBe(2);

    // Duplicate discharge attempt blocked (409)
    const dupDischarge = await request(app)
      .post('/api/v1/discharges')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        admissionId,
        diagnosis: 'Duplicate',
        summary: 'Duplicate attempt',
        advice: 'None',
        followUp: 'None',
      });
    expect(dupDischarge.status).toBe(409);

    // Audited Admin Override test on second patient
    const adm2Res = await request(app)
      .post('/api/v1/admissions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        patientId: secondPatientId,
        doctorId,
        department: 'Cardiology',
        bedId: secondAvailableBedId,
        admissionReason: 'Short stay observation',
      });
    expect(adm2Res.status).toBe(201);
    const adm2Id = adm2Res.body.data.admission._id;

    const bill2Res = await request(app)
      .post('/api/v1/bills')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        admissionId: adm2Id,
        items: [{ description: 'Bed Stay', category: 'Room/Bed', quantity: 1, unitPrice: 150000 }],
      });
    expect(bill2Res.status).toBe(201);

    const overrideDisRes = await request(app)
      .post('/api/v1/discharges')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        admissionId: adm2Id,
        diagnosis: 'Recovered',
        summary: 'Corporate credit guarantee approved.',
        advice: 'Oral hydration.',
        followUp: 'PRN',
        overrideUsed: true,
        overrideReason: 'Corporate TPA letter #TPA-9988 verified by Medical Director',
      });
    expect(overrideDisRes.status).toBe(201);
    expect(overrideDisRes.body.data.discharge.overrideUsed).toBe(true);
    expect(overrideDisRes.body.data.discharge.finalStatus).toBe('Completed with Admin Override');

    const bed2AfterOverride = await Bed.findById(secondAvailableBedId);
    expect(bed2AfterOverride?.status).toBe('Available');

    // QA Regression 1: Completed appointment cannot be reverted to Booked or Cancelled
    const revertAptRes = await request(app)
      .patch(`/api/v1/appointments/${appointmentId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'Booked' });
    expect(revertAptRes.status).toBe(400);

    // QA Regression 2: Discharged bill locks charge edits (409) but allows settling pending override dues (201)
    const bill2Id = bill2Res.body.data.bill._id as string;
    const postDischargeAddItem = await request(app)
      .post(`/api/v1/bills/${bill2Id}/items`)
      .set('Authorization', `Bearer ${billingToken}`)
      .send({
        description: 'Late unauthorized charge',
        category: 'Other',
        quantity: 1,
        unitPrice: 50000,
      });
    expect(postDischargeAddItem.status).toBe(409);

    const postOverridePay = await request(app)
      .post('/api/v1/payments')
      .set('Authorization', `Bearer ${billingToken}`)
      .send({
        billId: bill2Id,
        amount: 150000,
        mode: 'Bank Transfer',
        idempotencyKey: 'test-post-override-settle-001',
      });
    expect(postOverridePay.status).toBe(201);
    expect(postOverridePay.body.data.bill.paymentStatus).toBe('Paid');
    expect(postOverridePay.body.data.bill.outstandingBalance).toBe(0);

    // Dashboard live stats & reports return valid real metrics
    const dashRes = await request(app)
      .get('/api/v1/dashboard/stats')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.summary.totalPatients).toBeGreaterThanOrEqual(8);
    expect(dashRes.body.data.summary.todayDischarges).toBeGreaterThanOrEqual(2);
  });

  it('CONCURRENCY, SLOT RELEASE, USER DEACTIVATION, REPORTS & SWAGGER: verifies race-condition safety and operational endpoints', async () => {
    // 1. Concurrent bed allocation race condition test (2 patients targeting the exact same Available bed)
    const pA = await request(app)
      .post('/api/v1/patients')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        fullName: 'Race Test Alpha',
        age: 30,
        gender: 'Male',
        phone: '+91-9911000011',
        address: 'Bengaluru',
        emergencyContact: { name: 'Alpha Kin', relation: 'Sibling', phone: '+91-9911000012' },
      });
    const pB = await request(app)
      .post('/api/v1/patients')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        fullName: 'Race Test Beta',
        age: 32,
        gender: 'Female',
        phone: '+91-9911000021',
        address: 'Bengaluru',
        emergencyContact: { name: 'Beta Kin', relation: 'Spouse', phone: '+91-9911000022' },
      });
    expect(pA.status).toBe(201);
    expect(pB.status).toBe(201);

    const raceBed = await Bed.findOne({ status: 'Available' });
    expect(raceBed).toBeTruthy();

    const [r1, r2] = await Promise.all([
      request(app)
        .post('/api/v1/admissions')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          patientId: pA.body.data.patient._id,
          doctorId,
          department: 'Cardiology',
          bedId: String(raceBed!._id),
          admissionReason: 'Concurrent test A',
        }),
      request(app)
        .post('/api/v1/admissions')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          patientId: pB.body.data.patient._id,
          doctorId,
          department: 'Cardiology',
          bedId: String(raceBed!._id),
          admissionReason: 'Concurrent test B',
        }),
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([201, 409]);

    // 2. Cancelled appointment releases slot for rebooking
    const nextDateKey = '2026-12-20';
    const slotBook = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${receptionToken}`)
      .send({
        patientId: pA.body.data.patient._id,
        doctorId,
        department: 'Cardiology',
        appointmentDate: nextDateKey,
        timeSlot: '11:30',
        reason: 'Initial slot',
      });
    expect(slotBook.status).toBe(201);

    const cancelRes = await request(app)
      .patch(`/api/v1/appointments/${slotBook.body.data.appointment._id}/cancel`)
      .set('Authorization', `Bearer ${receptionToken}`)
      .send({ cancellationReason: 'Patient rescheduled' });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.appointment.status).toBe('Cancelled');

    const rebookRes = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${receptionToken}`)
      .send({
        patientId: pB.body.data.patient._id,
        doctorId,
        department: 'Cardiology',
        appointmentDate: nextDateKey,
        timeSlot: '11:30',
        reason: 'Rebooked released slot',
      });
    expect(rebookRes.status).toBe(201);

    // 3. Deactivated user JWT is rejected immediately
    const tempUserRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Temp Staff',
        email: 'temp.staff@hims.demo',
        password: 'TempPass@123',
        role: 'RECEPTION',
      });
    expect(tempUserRes.status).toBe(201);
    const tempUserId = tempUserRes.body.data.user._id;

    const tempLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'temp.staff@hims.demo', password: 'TempPass@123' });
    expect(tempLogin.status).toBe(200);
    const tempToken = tempLogin.body.data.token as string;

    const deactivateRes = await request(app)
      .patch(`/api/v1/users/${tempUserId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ active: false });
    expect(deactivateRes.status).toBe(200);

    const blockedAfterDeactivate = await request(app)
      .get('/api/v1/patients')
      .set('Authorization', `Bearer ${tempToken}`);
    expect(blockedAfterDeactivate.status).toBe(403);

    // 4. All 7 reports + Swagger JSON verify cleanly
    const reportEndpoints = [
      '/api/v1/reports/patients',
      '/api/v1/reports/appointments',
      '/api/v1/reports/admissions',
      '/api/v1/reports/bed-occupancy',
      '/api/v1/reports/revenue',
      '/api/v1/reports/outstanding-dues',
      '/api/v1/reports/discharges',
    ];
    for (const ep of reportEndpoints) {
      const r = await request(app).get(ep).set('Authorization', `Bearer ${adminToken}`);
      expect(r.status).toBe(200);
      expect(r.body.success).toBe(true);
    }

    const swaggerJson = await request(app).get('/api/v1/docs.json');
    expect(swaggerJson.status).toBe(200);
    expect(swaggerJson.body.openapi).toBe('3.0.3');
  });

  it('DOCTOR ISOLATION, BED TRANSFER/RELEASE GUARD & TAX/PAID FLOOR: verifies deep RBAC and financial invariants', async () => {
    // 1. Doctor isolation: doctor@hims.demo cannot read or consult on another doctor's appointment
    const otherDoc = await Doctor.findOne({ email: 'priya.deshmukh@hims.demo' });
    expect(otherDoc).toBeTruthy();

    const otherAptRes = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${receptionToken}`)
      .send({
        patientId: createdPatientId,
        doctorId: String(otherDoc!._id),
        department: otherDoc!.department,
        appointmentDate: '2026-12-22',
        timeSlot: '10:00',
        reason: 'General medicine checkup',
      });
    expect(otherAptRes.status).toBe(201);
    const otherAptId = otherAptRes.body.data.appointment._id as string;

    const crossDocRead = await request(app)
      .get(`/api/v1/appointments/${otherAptId}`)
      .set('Authorization', `Bearer ${doctorToken}`);
    expect(crossDocRead.status).toBe(403);

    const crossDocConsult = await request(app)
      .post('/api/v1/consultations')
      .set('Authorization', `Bearer ${doctorToken}`)
      .send({
        appointmentId: otherAptId,
        symptoms: 'Fever',
        diagnosis: 'Viral syndrome',
      });
    expect(crossDocConsult.status).toBe(403);

    // 2. Bed transfer & occupied release guard on a clean newly admitted patient
    const patRes = await request(app)
      .post('/api/v1/patients')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        fullName: 'Transfer QA Patient',
        age: 45,
        gender: 'Male',
        phone: '+91-9922001100',
        address: 'Bengaluru',
        emergencyContact: { name: 'Transfer Kin', relation: 'Spouse', phone: '+91-9922001101' },
      });
    expect(patRes.status).toBe(201);

    const freeBeds = await Bed.find({ status: 'Available' }).limit(2);
    expect(freeBeds.length).toBeGreaterThanOrEqual(2);
    const oldBedId = String(freeBeds[0]._id);
    const newBedId = String(freeBeds[1]._id);

    const freshAdmRes = await request(app)
      .post('/api/v1/admissions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        patientId: patRes.body.data.patient._id,
        doctorId,
        department: 'Cardiology',
        bedId: oldBedId,
        admissionReason: 'QA bed transfer & tax floor test',
      });
    expect(freshAdmRes.status).toBe(201);
    const activeAdmId = freshAdmRes.body.data.admission._id as string;

    // Manual release on occupied bed must fail with 409
    const manualReleaseBlocked = await request(app)
      .post(`/api/v1/beds/${oldBedId}/release`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(manualReleaseBlocked.status).toBe(409);

    const transferRes = await request(app)
      .post(`/api/v1/beds/${newBedId}/allocate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ admissionId: activeAdmId });
    expect(transferRes.status).toBe(200);

    const oldBedAfter = await Bed.findById(oldBedId);
    const newBedAfter = await Bed.findById(newBedId);
    expect(oldBedAfter?.status).toBe('Available');
    expect(newBedAfter?.status).toBe('Occupied');

    // 3. Tax percent calculation & delete-item below paid floor protection
    const taxBillRes = await request(app)
      .post('/api/v1/bills')
      .set('Authorization', `Bearer ${billingToken}`)
      .send({
        admissionId: activeAdmId,
        items: [
          { description: 'Room Stay', category: 'Room/Bed', quantity: 1, unitPrice: 100000 },
          { description: 'Lab Workup', category: 'Lab', quantity: 1, unitPrice: 50000 },
        ],
        discount: 0,
        taxPercent: 18,
      });
    expect(taxBillRes.status).toBe(201);
    const taxBill = taxBillRes.body.data.bill;
    expect(taxBill.subtotal).toBe(150000);
    expect(taxBill.tax).toBe(27000); // 18% of 150000
    expect(taxBill.grandTotal).toBe(177000);

    // Pay 150000 (leaving 27000 due)
    const payPart = await request(app)
      .post('/api/v1/payments')
      .set('Authorization', `Bearer ${billingToken}`)
      .send({
        billId: taxBill._id,
        amount: 150000,
        mode: 'Cash',
        idempotencyKey: 'qa-tax-bill-part-001',
      });
    expect(payPart.status).toBe(201);

    // Attempting to delete the 50000 Lab item would reduce grandTotal below 150000 paid -> blocked 400!
    const secondTaxItemId = taxBill.items[1]._id as string;
    const deleteBelowPaid = await request(app)
      .delete(`/api/v1/bills/${taxBill._id}/items/${secondTaxItemId}`)
      .set('Authorization', `Bearer ${billingToken}`);
    expect(deleteBelowPaid.status).toBe(400);
  });
});

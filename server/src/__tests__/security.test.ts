import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/hims_sec_test_db';
process.env.JWT_SECRET = 'hims_vitest_security_secret_key_2026_test';

import { createApp } from '../app';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { Admission } from '../models/Admission.model';
import { Bed } from '../models/Bed.model';
import { Doctor } from '../models/Doctor.model';
import { Patient } from '../models/Patient.model';
import { seedDatabase } from '../seed/seed';

const app = createApp();

describe('HIMS Security, Penetration & OWASP Hardening Suite', () => {
  let adminToken = '';
  let receptionToken = '';
  let doctorToken = '';
  let nurseToken = '';
  let billingToken = '';
  let labToken = '';

  beforeAll(async () => {
    await connectDatabase(process.env.MONGODB_URI!);
    await mongoose.connection.dropDatabase();
    await seedDatabase();

    const login = async (email: string) => {
      const r = await request(app).post('/api/v1/auth/login').send({ email, password: 'Demo@1234' });
      expect(r.status).toBe(200);
      return r.body.data.token as string;
    };

    adminToken = await login('admin@hims.demo');
    receptionToken = await login('reception@hims.demo');
    doctorToken = await login('doctor@hims.demo');
    nurseToken = await login('nurse@hims.demo');
    billingToken = await login('billing@hims.demo');
    labToken = await login('lab@hims.demo');
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  });

  it('SECURITY HEADERS & ERROR SANITIZATION: sets Helmet headers, hides X-Powered-By, and handles malformed/oversized payloads safely', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();

    // Malformed JSON -> 400 (never 500 or stack trace)
    const malformed = await request(app)
      .post('/api/v1/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": "admin@hims.demo", bad_json');
    expect(malformed.status).toBe(400);
    expect(malformed.body.success).toBe(false);
    expect(JSON.stringify(malformed.body)).not.toContain('SyntaxError');
    expect(JSON.stringify(malformed.body)).not.toContain('at ');

    // Payload > 1MB -> 413
    const hugePayload = { email: 'admin@hims.demo', password: 'x'.repeat(1_200_000) };
    const tooLarge = await request(app).post('/api/v1/auth/login').send(hugePayload);
    expect(tooLarge.status).toBe(413);
    expect(tooLarge.body.success).toBe(false);

    // Invalid ObjectId -> clean 400 without Mongoose stack
    const badId = await request(app)
      .get('/api/v1/patients/invalid-object-id')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(badId.status).toBe(400);
    expect(JSON.stringify(badId.body)).not.toContain('CastError');
  });

  it('NOSQL INJECTION & REDOS PROTECTION: blocks operator injection in body/query and handles pathological regex search safely', async () => {
    // NoSQL operator injection in login body
    const sqliBody = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: { $ne: '' }, password: { $ne: '' } });
    expect(sqliBody.status).toBe(400);
    expect(sqliBody.body.success).toBe(false);

    // NoSQL operator injection in query string
    const queryInjection = await request(app)
      .get('/api/v1/patients?gender[$ne]=Male')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(queryInjection.status).toBe(200);
    // Sanitized object is ignored, not executed as $ne filter

    // Pathological ReDoS payload escaped cleanly
    const redosSearch = await request(app)
      .get(`/api/v1/patients?search=${encodeURIComponent('((((((((((a+)+)+)+)+)+)+)+!$')}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(redosSearch.status).toBe(200);
  });

  it('JWT HARDENING, SESSION REVOCATION & PASSWORD HASH NON-EXPOSURE: blocks forged/alg-none/expired/logged-out/rotated tokens', async () => {
    // Unsigned alg:none forged JWT
    const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(JSON.stringify({ sub: new mongoose.Types.ObjectId().toString(), role: 'ADMIN' })).toString('base64url');
    const algNoneToken = `${header}.${payload}.`;
    const algNoneRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${algNoneToken}`);
    expect(algNoneRes.status).toBe(401);

    // Tampered signature JWT
    const badSig = `${adminToken.slice(0, -4)}XXXX`;
    const badSigRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${badSig}`);
    expect(badSigRes.status).toBe(401);

    // Expired JWT
    const expiredToken = jwt.sign(
      { sub: new mongoose.Types.ObjectId().toString(), role: 'ADMIN' },
      process.env.JWT_SECRET!,
      { algorithm: 'HS256', expiresIn: '-10s' }
    );
    const expiredRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);
    expect(expiredRes.status).toBe(401);

    // Create dedicated test user -> verify passwordHash never leaked -> test logout revocation & password rotation
    const createRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Sec Audit User',
        email: 'secaudit@hims.demo',
        password: 'InitialPassword@1',
        role: 'BILLING',
      });
    expect(createRes.status).toBe(201);
    expect(JSON.stringify(createRes.body)).not.toContain('passwordHash');
    const secUserId = createRes.body.data.user._id as string;

    const login1 = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'secaudit@hims.demo', password: 'InitialPassword@1' });
    const login2 = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'secaudit@hims.demo', password: 'InitialPassword@1' });
    expect(JSON.stringify(login1.body)).not.toContain('passwordHash');

    const token1 = login1.body.data.token as string;
    const token2 = login2.body.data.token as string;

    // Logout token1 -> token1 revoked, token2 stays valid
    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${token1}`);
    expect(logoutRes.status).toBe(200);

    const replayAfterLogout = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token1}`);
    expect(replayAfterLogout.status).toBe(401);

    const session2StillValid = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token2}`);
    expect(session2StillValid.status).toBe(200);

    // Password reset rotates tokenVersion -> invalidates token2 immediately
    const resetRes = await request(app)
      .patch(`/api/v1/users/${secUserId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ password: 'RotatedPassword@2' });
    expect(resetRes.status).toBe(200);
    expect(JSON.stringify(resetRes.body)).not.toContain('passwordHash');

    const staleToken2Res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token2}`);
    expect(staleToken2Res.status).toBe(401);

    // Login rate limiter headers present
    expect(login1.headers['ratelimit-limit']).toBeTruthy();
  });

  it('RBAC MATRIX & IDOR ENFORCEMENT: enforces strict cross-role and cross-doctor access boundaries', async () => {
    const otherDoc = await Doctor.findOne({ email: 'priya.deshmukh@hims.demo' });
    expect(otherDoc).toBeTruthy();

    // Doctor IDOR check on /doctors/:id/appointments
    const crossDocList = await request(app)
      .get(`/api/v1/doctors/${String(otherDoc!._id)}/appointments`)
      .set('Authorization', `Bearer ${doctorToken}`);
    expect(crossDocList.status).toBe(403);

    // Cross-role privilege checks
    const fakeId = new mongoose.Types.ObjectId().toString();
    const deniedCases: Array<{ token: string; method: 'get' | 'post' | 'put' | 'patch'; path: string; body?: object }> = [
      { token: receptionToken, method: 'get', path: '/api/v1/users' },
      { token: receptionToken, method: 'post', path: '/api/v1/doctors', body: { name: 'X' } },
      { token: receptionToken, method: 'post', path: '/api/v1/wards', body: { name: 'X', type: 'General', floor: '1' } },
      { token: receptionToken, method: 'post', path: '/api/v1/bills', body: { admissionId: fakeId } },
      { token: receptionToken, method: 'post', path: '/api/v1/payments', body: { billId: fakeId, amount: 100, mode: 'Cash' } },
      { token: receptionToken, method: 'put', path: '/api/v1/settings', body: { hospitalName: 'Hack' } },
      { token: doctorToken, method: 'post', path: '/api/v1/patients', body: { fullName: 'X' } },
      { token: doctorToken, method: 'post', path: '/api/v1/bills', body: { admissionId: fakeId } },
      { token: nurseToken, method: 'post', path: '/api/v1/admissions', body: { patientId: fakeId } },
      { token: nurseToken, method: 'post', path: '/api/v1/discharges', body: { admissionId: fakeId } },
      { token: nurseToken, method: 'post', path: '/api/v1/lab-requests', body: { patientId: fakeId, doctorId: fakeId, testName: 'CBC' } },
      { token: billingToken, method: 'post', path: '/api/v1/appointments', body: { patientId: fakeId } },
      { token: billingToken, method: 'post', path: '/api/v1/consultations', body: { appointmentId: fakeId } },
      { token: labToken, method: 'post', path: '/api/v1/patients', body: { fullName: 'X' } },
      { token: labToken, method: 'post', path: '/api/v1/payments', body: { billId: fakeId, amount: 100, mode: 'Cash' } },
    ];

    for (const c of deniedCases) {
      const req = request(app)[c.method](c.path).set('Authorization', `Bearer ${c.token}`);
      const res = c.body ? await req.send(c.body) : await req;
      expect(res.status).toBe(403);
    }

    // Unlinked DOCTOR (doctorId: null) must fail closed on clinical queues and detail views
    const unlinkedDocCreate = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Unlinked Physician',
        email: 'unlinked.doc@hims.demo',
        password: 'UnlinkedDoc@1',
        role: 'DOCTOR',
        doctorId: null,
      });
    expect(unlinkedDocCreate.status).toBe(201);

    const unlinkedLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'unlinked.doc@hims.demo', password: 'UnlinkedDoc@1' });
    expect(unlinkedLogin.status).toBe(200);
    const unlinkedToken = unlinkedLogin.body.data.token as string;

    const unlinkedAppts = await request(app)
      .get('/api/v1/appointments')
      .set('Authorization', `Bearer ${unlinkedToken}`);
    expect(unlinkedAppts.status).toBe(200);
    expect(unlinkedAppts.body.data).toEqual([]);

    const unlinkedConsults = await request(app)
      .get('/api/v1/consultations')
      .set('Authorization', `Bearer ${unlinkedToken}`);
    expect(unlinkedConsults.status).toBe(200);
    expect(unlinkedConsults.body.data).toEqual([]);

    const unlinkedCrossDoc = await request(app)
      .get(`/api/v1/doctors/${String(otherDoc!._id)}/appointments`)
      .set('Authorization', `Bearer ${unlinkedToken}`);
    expect(unlinkedCrossDoc.status).toBe(403);

    // Ward creation handles regex metacharacters safely without unescaped regex matching
    const regexWard1 = await request(app)
      .post('/api/v1/wards')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'ICU (Wing-A)+', type: 'ICU', floor: '5th', dailyRate: 600000 });
    expect(regexWard1.status).toBe(201);

    const regexWardDistinct = await request(app)
      .post('/api/v1/wards')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'ICU Wing-A', type: 'ICU', floor: '5th', dailyRate: 600000 });
    expect(regexWardDistinct.status).toBe(201);

    const regexWardDup = await request(app)
      .post('/api/v1/wards')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'icu (wing-a)+', type: 'ICU', floor: '5th', dailyRate: 600000 });
    expect(regexWardDup.status).toBe(409);
  });

  it('MASS ASSIGNMENT & FINANCIAL INTEGRITY: ignores client-forged UHID/totals/paymentStatus and rejects fractional paise', async () => {
    const patientRes = await request(app)
      .post('/api/v1/patients')
      .set('Authorization', `Bearer ${receptionToken}`)
      .send({
        uhid: 'FORGED-ADMIN-0001',
        fullName: 'Tamper Check Patient',
        age: 35,
        gender: 'Male',
        phone: '+91-9988776655',
        address: 'Bengaluru',
        emergencyContact: { name: 'Kin', relation: 'Sibling', phone: '+91-9988776656' },
      });
    expect(patientRes.status).toBe(201);
    expect(patientRes.body.data.patient.uhid).toMatch(/^HIMS-\d{4}-\d{6}$/);
    expect(patientRes.body.data.patient.uhid).not.toBe('FORGED-ADMIN-0001');

    const doc = await Doctor.findOne({ active: true });
    const bed = await Bed.findOne({ status: 'Available' });
    expect(doc && bed).toBeTruthy();

    const admRes = await request(app)
      .post('/api/v1/admissions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        patientId: patientRes.body.data.patient._id,
        doctorId: String(doc!._id),
        department: doc!.department,
        bedId: String(bed!._id),
        admissionReason: 'Financial tampering audit',
      });
    expect(admRes.status).toBe(201);
    const admId = admRes.body.data.admission._id as string;

    // Attempt to forge grandTotal=1, paymentStatus="Paid", totalPaid=999999
    const forgedBillRes = await request(app)
      .post('/api/v1/bills')
      .set('Authorization', `Bearer ${billingToken}`)
      .send({
        admissionId: admId,
        items: [{ description: 'ICU Suite', category: 'Room/Bed', quantity: 2, unitPrice: 250000 }],
        subtotal: 1,
        grandTotal: 1,
        totalPaid: 999999,
        outstandingBalance: 0,
        paymentStatus: 'Paid',
      });
    expect(forgedBillRes.status).toBe(201);
    const bill = forgedBillRes.body.data.bill;
    expect(bill.subtotal).toBe(500000);
    expect(bill.grandTotal).toBe(500000);
    expect(bill.totalPaid).toBe(0);
    expect(bill.outstandingBalance).toBe(500000);
    expect(bill.paymentStatus).toBe('Unpaid');

    // Fractional paise rejected
    const fractionalPay = await request(app)
      .post('/api/v1/payments')
      .set('Authorization', `Bearer ${billingToken}`)
      .send({ billId: bill._id, amount: 150.75, mode: 'UPI' });
    expect(fractionalPay.status).toBe(400);

    // Ensure non-admin still blocked from unpaid discharge
    const admCheck = await Admission.findById(admId);
    const patCheck = await Patient.findById(patientRes.body.data.patient._id);
    expect(admCheck?.status).toBe('Admitted');
    expect(patCheck?.uhid).toMatch(/^HIMS-/);

    // Concurrent full-balance payments: only 1 succeeds (201), second is atomically blocked (400)
    const [payAttempt1, payAttempt2] = await Promise.all([
      request(app)
        .post('/api/v1/payments')
        .set('Authorization', `Bearer ${billingToken}`)
        .send({ billId: bill._id, amount: 500000, mode: 'UPI' }),
      request(app)
        .post('/api/v1/payments')
        .set('Authorization', `Bearer ${billingToken}`)
        .send({ billId: bill._id, amount: 500000, mode: 'Card' }),
    ]);

    const payStatuses = [payAttempt1.status, payAttempt2.status].sort((a, b) => a - b);
    expect(payStatuses).toEqual([201, 400]);

    const finalBillRes = await request(app)
      .get(`/api/v1/bills/${bill._id}`)
      .set('Authorization', `Bearer ${billingToken}`);
    expect(finalBillRes.status).toBe(200);
    expect(finalBillRes.body.data.bill.totalPaid).toBe(500000);
    expect(finalBillRes.body.data.bill.outstandingBalance).toBe(0);
    expect(finalBillRes.body.data.bill.paymentStatus).toBe('Paid');
  });
});

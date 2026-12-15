import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { env } from '../config/env';
import { Admission } from '../models/Admission.model';
import { Appointment } from '../models/Appointment.model';
import { Bed } from '../models/Bed.model';
import { Bill } from '../models/Bill.model';
import { Consultation } from '../models/Consultation.model';
import { Counter } from '../models/Counter.model';
import { Discharge } from '../models/Discharge.model';
import { Doctor } from '../models/Doctor.model';
import { HospitalSettings } from '../models/HospitalSettings.model';
import { LabRequest } from '../models/LabRequest.model';
import { Patient } from '../models/Patient.model';
import { Payment } from '../models/Payment.model';
import { User } from '../models/User.model';
import { Ward } from '../models/Ward.model';

function getDateKey(offsetDays = 0): string {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

async function ensureCounterAtLeast(key: string, minSeq: number) {
  const existing = await Counter.findById(key);
  if (!existing) {
    await Counter.create({ _id: key, seq: minSeq });
  } else if (existing.seq < minSeq) {
    existing.seq = minSeq;
    await existing.save();
  }
}

export async function seedDatabase(): Promise<void> {
  const year = new Date().getFullYear();

  await HospitalSettings.findOneAndUpdate(
    { key: 'DEFAULT' },
    {
      $setOnInsert: {
        key: 'DEFAULT',
        hospitalName: 'MedCore Multispeciality Hospital',
        hospitalCode: 'HIMS',
        address: '100 Healthcare Avenue, Indiranagar, Bengaluru 560038',
        phone: '+91-80-4000-1200',
        email: 'care@medcorehims.demo',
        defaultTaxPercent: 0,
        currency: 'INR',
        defaultConsultationFee: 60000,
      },
    },
    { upsert: true, new: true }
  );

  // 1. Seed Doctors
  const doctorSeeds = [
    {
      name: 'Dr. Arjun Mehta',
      email: 'arjun.mehta@hims.demo',
      phone: '+91-9845011001',
      department: 'Cardiology',
      speciality: 'Interventional Cardiology',
      qualification: 'MD, DM (Cardiology)',
      consultationFee: 100000, // ₹1,000.00
      availability: {
        days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
        startTime: '09:00',
        endTime: '17:00',
        slotDurationMinutes: 30,
      },
      active: true,
    },
    {
      name: 'Dr. Priya Deshmukh',
      email: 'priya.deshmukh@hims.demo',
      phone: '+91-9845011002',
      department: 'General Medicine',
      speciality: 'Internal Medicine & Diabetes Care',
      qualification: 'MBBS, MD (General Medicine)',
      consultationFee: 60000, // ₹600.00
      availability: {
        days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
        startTime: '09:30',
        endTime: '16:30',
        slotDurationMinutes: 30,
      },
      active: true,
    },
    {
      name: 'Dr. Rohan Kulkarni',
      email: 'rohan.kulkarni@hims.demo',
      phone: '+91-9845011003',
      department: 'Orthopedics',
      speciality: 'Joint Replacement & Trauma',
      qualification: 'MBBS, MS (Orthopedics)',
      consultationFee: 85000, // ₹850.00
      availability: {
        days: ['Mon', 'Wed', 'Thu', 'Fri', 'Sat'],
        startTime: '10:00',
        endTime: '18:00',
        slotDurationMinutes: 30,
      },
      active: true,
    },
    {
      name: 'Dr. Sneha Iyer',
      email: 'sneha.iyer@hims.demo',
      phone: '+91-9845011004',
      department: 'Pediatrics',
      speciality: 'Neonatology & Child Health',
      qualification: 'MBBS, MD (Pediatrics)',
      consultationFee: 70000, // ₹700.00
      availability: {
        days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
        startTime: '09:00',
        endTime: '15:00',
        slotDurationMinutes: 30,
      },
      active: true,
    },
    {
      name: 'Dr. Siddharth Bose',
      email: 'siddharth.bose@hims.demo',
      phone: '+91-9845011005',
      department: 'Neurology',
      speciality: 'Stroke & Clinical Neurophysiology',
      qualification: 'MD, DM (Neurology)',
      consultationFee: 110000, // ₹1,100.00
      availability: {
        days: ['Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
        startTime: '10:30',
        endTime: '17:30',
        slotDurationMinutes: 30,
      },
      active: true,
    },
  ];

  const doctors = [];
  for (const docSeed of doctorSeeds) {
    const doc = await Doctor.findOneAndUpdate(
      { email: docSeed.email },
      { $setOnInsert: docSeed },
      { upsert: true, new: true }
    );
    doctors.push(doc);
  }
  const primaryDoctor = doctors[0];

  // 2. Seed Users (Demo password: Demo@1234)
  const demoPasswordHash = await bcrypt.hash('Demo@1234', 12);
  const userSeeds = [
    {
      name: 'Dr. Vikram Rao',
      email: 'admin@hims.demo',
      role: 'ADMIN' as const,
      doctorId: null,
      active: true,
    },
    {
      name: 'Ananya Nair',
      email: 'reception@hims.demo',
      role: 'RECEPTION' as const,
      doctorId: null,
      active: true,
    },
    {
      name: 'Dr. Arjun Mehta',
      email: 'doctor@hims.demo',
      role: 'DOCTOR' as const,
      doctorId: primaryDoctor._id,
      active: true,
    },
    {
      name: 'Kavita Devi',
      email: 'nurse@hims.demo',
      role: 'NURSE' as const,
      doctorId: null,
      active: true,
    },
    {
      name: 'Rajesh Menon',
      email: 'billing@hims.demo',
      role: 'BILLING' as const,
      doctorId: null,
      active: true,
    },
    {
      name: 'Deepa Verma',
      email: 'lab@hims.demo',
      role: 'LAB' as const,
      doctorId: null,
      active: true,
    },
  ];

  const usersByRole = new Map<string, (typeof User)['prototype']>();
  for (const u of userSeeds) {
    const user = await User.findOneAndUpdate(
      { email: u.email },
      {
        $setOnInsert: {
          name: u.name,
          email: u.email,
          passwordHash: demoPasswordHash,
          role: u.role,
          doctorId: u.doctorId,
          active: u.active,
        },
      },
      { upsert: true, new: true }
    );
    usersByRole.set(u.role, user);
  }

  const adminUser = usersByRole.get('ADMIN')!;
  const receptionUser = usersByRole.get('RECEPTION')!;
  const doctorUser = usersByRole.get('DOCTOR')!;
  const nurseUser = usersByRole.get('NURSE')!;
  const billingUser = usersByRole.get('BILLING')!;

  // 3. Seed Wards
  const wardSeeds = [
    {
      name: 'General Ward A',
      type: 'General' as const,
      floor: '1st Floor',
      dailyRate: 150000, // ₹1,500/day
      description: 'Multi-bed monitored general inpatient care unit.',
    },
    {
      name: 'Semi-Private Ward B',
      type: 'Semi-Private' as const,
      floor: '2nd Floor',
      dailyRate: 280000, // ₹2,800/day
      description: 'Twin-sharing air-conditioned recovery suites.',
    },
    {
      name: 'Private Deluxe Suites',
      type: 'Private' as const,
      floor: '3rd Floor',
      dailyRate: 450000, // ₹4,500/day
      description: 'Single-occupancy suites with attendant lounge.',
    },
    {
      name: 'Intensive Care Unit (ICU)',
      type: 'ICU' as const,
      floor: '4th Floor',
      dailyRate: 750000, // ₹7,500/day
      description: '24/7 critical care with multi-para telemetry and ventilator bays.',
    },
  ];

  const wards = [];
  for (const w of wardSeeds) {
    const ward = await Ward.findOneAndUpdate(
      { name: w.name },
      { $setOnInsert: w },
      { upsert: true, new: true }
    );
    wards.push(ward);
  }

  // 4. Seed Beds (16 beds across 4 wards; statuses Available, Cleaning, Maintenance; Occupied set cleanly via admissions)
  const bedTemplates = [
    { ward: wards[0], bedNumber: 'GEN-101', type: 'Standard' as const, status: 'Available' as const },
    { ward: wards[0], bedNumber: 'GEN-102', type: 'Standard' as const, status: 'Available' as const },
    { ward: wards[0], bedNumber: 'GEN-103', type: 'Standard' as const, status: 'Cleaning' as const },
    { ward: wards[0], bedNumber: 'GEN-104', type: 'Standard' as const, status: 'Available' as const },
    { ward: wards[1], bedNumber: 'SEM-201', type: 'Semi-Private' as const, status: 'Available' as const },
    { ward: wards[1], bedNumber: 'SEM-202', type: 'Semi-Private' as const, status: 'Available' as const },
    { ward: wards[1], bedNumber: 'SEM-203', type: 'Semi-Private' as const, status: 'Maintenance' as const },
    { ward: wards[1], bedNumber: 'SEM-204', type: 'Semi-Private' as const, status: 'Available' as const },
    { ward: wards[2], bedNumber: 'PVT-301', type: 'Private' as const, status: 'Available' as const },
    { ward: wards[2], bedNumber: 'PVT-302', type: 'Private' as const, status: 'Available' as const },
    { ward: wards[2], bedNumber: 'PVT-303', type: 'Private' as const, status: 'Cleaning' as const },
    { ward: wards[2], bedNumber: 'PVT-304', type: 'Private' as const, status: 'Available' as const },
    { ward: wards[3], bedNumber: 'ICU-401', type: 'ICU' as const, status: 'Available' as const },
    { ward: wards[3], bedNumber: 'ICU-402', type: 'ICU' as const, status: 'Available' as const },
    { ward: wards[3], bedNumber: 'ICU-403', type: 'ICU' as const, status: 'Available' as const },
    { ward: wards[3], bedNumber: 'ICU-404', type: 'ICU' as const, status: 'Maintenance' as const },
  ];

  const beds = [];
  for (const b of bedTemplates) {
    const bed = await Bed.findOneAndUpdate(
      { wardId: b.ward._id, bedNumber: b.bedNumber },
      {
        $setOnInsert: {
          wardId: b.ward._id,
          bedNumber: b.bedNumber,
          type: b.type,
          status: b.status,
          dailyRate: b.ward.dailyRate,
        },
      },
      { upsert: true, new: true }
    );
    beds.push(bed);
  }

  // 5. Seed Demo Patients (Strictly synthetic demo data)
  const patientSeeds = [
    {
      uhid: `HIMS-${year}-000001`,
      fullName: 'Aarav Sharma',
      age: 48,
      gender: 'Male' as const,
      phone: '+91-9811000101',
      email: 'aarav.sharma@demo.mail',
      bloodGroup: 'O+' as const,
      address: '14 Lotus Enclave, Koramangala, Bengaluru',
      emergencyContact: { name: 'Neha Sharma', relation: 'Spouse', phone: '+91-9811000102' },
      allergies: 'Penicillin',
    },
    {
      uhid: `HIMS-${year}-000002`,
      fullName: 'Meera Krishnan',
      age: 34,
      gender: 'Female' as const,
      phone: '+91-9811000201',
      email: 'meera.k@demo.mail',
      bloodGroup: 'A+' as const,
      address: '72 Jayanagar 4th Block, Bengaluru',
      emergencyContact: { name: 'Karthik Krishnan', relation: 'Brother', phone: '+91-9811000202' },
      allergies: 'None reported',
    },
    {
      uhid: `HIMS-${year}-000003`,
      fullName: 'Devansh Patel',
      age: 62,
      gender: 'Male' as const,
      phone: '+91-9811000301',
      email: 'devansh.p@demo.mail',
      bloodGroup: 'B+' as const,
      address: '29 Malleswaram 8th Cross, Bengaluru',
      emergencyContact: { name: 'Riya Patel', relation: 'Daughter', phone: '+91-9811000302' },
      allergies: 'Sulfa drugs',
    },
    {
      uhid: `HIMS-${year}-000004`,
      fullName: 'Zoya Khan',
      age: 28,
      gender: 'Female' as const,
      phone: '+91-9811000401',
      email: 'zoya.khan@demo.mail',
      bloodGroup: 'AB+' as const,
      address: '118 HSR Layout Sector 2, Bengaluru',
      emergencyContact: { name: 'Imran Khan', relation: 'Father', phone: '+91-9811000402' },
      allergies: 'None',
    },
    {
      uhid: `HIMS-${year}-000005`,
      fullName: 'Raghavendra Rao',
      age: 55,
      gender: 'Male' as const,
      phone: '+91-9811000501',
      email: 'raghav.rao@demo.mail',
      bloodGroup: 'O-' as const,
      address: '88 Whitefield Main Rd, Bengaluru',
      emergencyContact: { name: 'Lakshmi Rao', relation: 'Spouse', phone: '+91-9811000502' },
      allergies: 'Aspirin sensitivity',
    },
    {
      uhid: `HIMS-${year}-000006`,
      fullName: 'Anika Sen',
      age: 9,
      gender: 'Female' as const,
      phone: '+91-9811000601',
      email: 'sen.family@demo.mail',
      bloodGroup: 'B-' as const,
      address: '51 Sadashivanagar, Bengaluru',
      emergencyContact: { name: 'Subir Sen', relation: 'Father', phone: '+91-9811000602' },
      allergies: 'Dust mites',
    },
  ];

  const patients = [];
  for (const p of patientSeeds) {
    const patient = await Patient.findOneAndUpdate(
      { uhid: p.uhid },
      { $setOnInsert: { ...p, createdBy: receptionUser._id } },
      { upsert: true, new: true }
    );
    patients.push(patient);
  }
  await ensureCounterAtLeast(`patient_uhid_${year}`, patients.length);

  // 6. Seed Appointments & Consultations if none exist yet
  const todayKey = getDateKey(0);
  const yesterdayKey = getDateKey(-1);

  const existingAppointmentsCount = await Appointment.countDocuments();
  if (existingAppointmentsCount === 0) {
    const apt1 = await Appointment.create({
      appointmentNumber: `APT-${year}-000001`,
      patientId: patients[0]._id,
      doctorId: doctors[0]._id,
      department: doctors[0].department,
      appointmentDate: new Date(`${todayKey}T00:00:00.000Z`),
      appointmentDateKey: todayKey,
      timeSlot: '09:30',
      reason: 'Chest tightness & routine cardiology follow-up',
      status: 'Checked-in',
      isActiveSlot: true,
      createdBy: receptionUser._id,
    });

    const apt2 = await Appointment.create({
      appointmentNumber: `APT-${year}-000002`,
      patientId: patients[1]._id,
      doctorId: doctors[0]._id,
      department: doctors[0].department,
      appointmentDate: new Date(`${todayKey}T00:00:00.000Z`),
      appointmentDateKey: todayKey,
      timeSlot: '10:30',
      reason: 'Palpitations and blood pressure review',
      status: 'Confirmed',
      isActiveSlot: true,
      createdBy: receptionUser._id,
    });

    const apt3 = await Appointment.create({
      appointmentNumber: `APT-${year}-000003`,
      patientId: patients[3]._id,
      doctorId: doctors[1]._id,
      department: doctors[1].department,
      appointmentDate: new Date(`${todayKey}T00:00:00.000Z`),
      appointmentDateKey: todayKey,
      timeSlot: '11:00',
      reason: 'Persistent fever and fatigue for 3 days',
      status: 'Booked',
      isActiveSlot: true,
      createdBy: receptionUser._id,
    });

    const apt4 = await Appointment.create({
      appointmentNumber: `APT-${year}-000004`,
      patientId: patients[2]._id,
      doctorId: doctors[0]._id,
      department: doctors[0].department,
      appointmentDate: new Date(`${yesterdayKey}T00:00:00.000Z`),
      appointmentDateKey: yesterdayKey,
      timeSlot: '14:00',
      reason: 'Post-angioplasty cardiac monitoring',
      status: 'Completed',
      isActiveSlot: false,
      createdBy: receptionUser._id,
    });

    const apt5 = await Appointment.create({
      appointmentNumber: `APT-${year}-000005`,
      patientId: patients[5]._id,
      doctorId: doctors[3]._id,
      department: doctors[3].department,
      appointmentDate: new Date(`${todayKey}T00:00:00.000Z`),
      appointmentDateKey: todayKey,
      timeSlot: '12:00',
      reason: 'Pediatric seasonal allergy checkup',
      status: 'Completed',
      isActiveSlot: false,
      createdBy: receptionUser._id,
    });

    const consult1 = await Consultation.create({
      appointmentId: apt4._id,
      patientId: patients[2]._id,
      doctorId: doctors[0]._id,
      symptoms: 'Mild dyspnea on exertion, ankle edema',
      diagnosis: 'Stable Ischemic Heart Disease — Needs IPD Observation',
      clinicalNotes: 'Recommended 48-hour inpatient cardiac telemetry and troponin panel.',
      advice: 'Bed rest, salt-restricted cardiac diet, vitals every 4 hours.',
      vitals: { bp: '138/86', temperature: '98.4 F', pulse: 84, spo2: 97, weight: 74 },
      prescriptionItems: [
        {
          medicineName: 'Atorvastatin 20mg',
          dosage: '1 tablet',
          frequency: 'Once at bedtime',
          duration: '30 days',
          instructions: 'Take after dinner',
        },
        {
          medicineName: 'Clopidogrel 75mg',
          dosage: '1 tablet',
          frequency: 'Once daily',
          duration: '30 days',
          instructions: 'After breakfast',
        },
      ],
      labTestsRequested: ['Troponin-I Quantitative', 'Lipid Profile'],
      createdBy: doctorUser._id,
    });

    await Consultation.create({
      appointmentId: apt5._id,
      patientId: patients[5]._id,
      doctorId: doctors[3]._id,
      symptoms: 'Allergic rhinitis, mild nocturnal cough',
      diagnosis: 'Pediatric Allergic Rhinitis',
      clinicalNotes: 'Chest clear bilaterally, no wheeze.',
      advice: 'Avoid cold beverages; steam inhalation before sleep.',
      vitals: { temperature: '98.6 F', pulse: 96, spo2: 99, weight: 28 },
      prescriptionItems: [
        {
          medicineName: 'Montelukast 5mg Chewable',
          dosage: '1 tab',
          frequency: 'Nightly',
          duration: '14 days',
          instructions: 'Before sleep',
        },
      ],
      labTestsRequested: [],
      createdBy: adminUser._id,
    });

    await ensureCounterAtLeast(`appointment_num_${year}`, 5);

    // Seed Lab Requests
    await LabRequest.create([
      {
        requestNumber: `LAB-${year}-000001`,
        patientId: patients[2]._id,
        doctorId: doctors[0]._id,
        consultationId: consult1._id,
        testName: 'Troponin-I Quantitative',
        category: 'Biochemistry',
        priority: 'Urgent',
        status: 'Completed',
        resultSummary: '0.02 ng/mL (Within normal reference interval)',
      },
      {
        requestNumber: `LAB-${year}-000002`,
        patientId: patients[2]._id,
        doctorId: doctors[0]._id,
        consultationId: consult1._id,
        testName: 'Lipid Profile',
        category: 'Biochemistry',
        priority: 'Routine',
        status: 'Sample Collected',
        resultSummary: '',
      },
    ]);
    await ensureCounterAtLeast(`lab_req_${year}`, 2);
    void apt1;
    void apt2;
    void apt3;
  }

  // 7. Seed Admissions, Bills, Payments, Discharge if none exist
  const existingAdmissionsCount = await Admission.countDocuments();
  if (existingAdmissionsCount === 0) {
    // Active Admission 1 -> Bed ICU-401 (beds[12])
    const icuBed = beds[12];
    const adm1 = await Admission.create({
      admissionNumber: `ADM-${year}-000001`,
      patientId: patients[2]._id,
      doctorId: doctors[0]._id,
      department: 'Cardiology',
      bedId: icuBed._id,
      admissionAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      admissionReason: 'Cardiac telemetry monitoring & medication stabilization',
      status: 'Admitted',
      nursingNotes: [
        {
          note: 'Patient settled comfortably in ICU-401. Continuous ECG monitoring initiated.',
          vitalsSummary: 'BP 134/84, HR 78 bpm, SpO2 98%',
          recordedBy: nurseUser._id,
          recordedByName: nurseUser.name,
          recordedAt: new Date(Date.now() - 36 * 60 * 60 * 1000),
        },
      ],
      createdBy: receptionUser._id,
    });
    await Bed.findByIdAndUpdate(icuBed._id, {
      status: 'Occupied',
      currentAdmissionId: adm1._id,
      currentPatientId: patients[2]._id,
    });

    // Active Admission 2 -> Bed PVT-301 (beds[8])
    const pvtBed = beds[8];
    const adm2 = await Admission.create({
      admissionNumber: `ADM-${year}-000002`,
      patientId: patients[4]._id,
      doctorId: doctors[2]._id,
      department: 'Orthopedics',
      bedId: pvtBed._id,
      admissionAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
      admissionReason: 'Right knee arthroscopy & post-op physiotherapy',
      status: 'Admitted',
      nursingNotes: [
        {
          note: 'Post-op dressing dry and intact. Analgesic administered as charted.',
          vitalsSummary: 'BP 122/78, HR 74 bpm, Temp 98.4 F',
          recordedBy: nurseUser._id,
          recordedByName: nurseUser.name,
          recordedAt: new Date(Date.now() - 10 * 60 * 60 * 1000),
        },
      ],
      createdBy: receptionUser._id,
    });
    await Bed.findByIdAndUpdate(pvtBed._id, {
      status: 'Occupied',
      currentAdmissionId: adm2._id,
      currentPatientId: patients[4]._id,
    });

    // Completed & Discharged Admission 3 -> Bed GEN-101 (beds[0], released back to Available)
    const genBed = beds[0];
    const adm3 = await Admission.create({
      admissionNumber: `ADM-${year}-000003`,
      patientId: patients[1]._id,
      doctorId: doctors[1]._id,
      department: 'General Medicine',
      bedId: genBed._id,
      admissionAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000),
      admissionReason: 'Acute viral gastroenteritis & IV rehydration',
      status: 'Discharged',
      nursingNotes: [],
      createdBy: receptionUser._id,
    });

    // Bills
    // Bill 1 (Partially Paid) for Adm1
    const bill1 = await Bill.create({
      patientId: patients[2]._id,
      admissionId: adm1._id,
      billNumber: `BILL-${year}-000001`,
      items: [
        {
          description: 'ICU Telemetry Bed Charge (2 days)',
          category: 'Room/Bed',
          quantity: 2,
          unitPrice: 750000,
          total: 1500000,
          addedBy: billingUser._id,
        },
        {
          description: 'Cardiology Specialist Consultation',
          category: 'Consultation',
          quantity: 1,
          unitPrice: 100000,
          total: 100000,
          addedBy: billingUser._id,
        },
        {
          description: 'Troponin-I & Cardiac Panel',
          category: 'Lab',
          quantity: 1,
          unitPrice: 180000,
          total: 180000,
          addedBy: billingUser._id,
        },
      ],
      subtotal: 1780000, // ₹17,800.00
      discount: 80000, // ₹800.00
      tax: 0,
      grandTotal: 1700000, // ₹17,000.00
      totalPaid: 1000000, // ₹10,000.00
      outstandingBalance: 700000, // ₹7,000.00
      paymentStatus: 'Partially Paid',
      createdBy: billingUser._id,
    });

    await Payment.create({
      billId: bill1._id,
      patientId: patients[2]._id,
      amount: 1000000,
      mode: 'UPI',
      paidAt: new Date(Date.now() - 18 * 60 * 60 * 1000),
      reference: `PAY-${year}-000001`,
      notes: 'Advance deposit via UPI',
      receivedBy: billingUser._id,
    });

    // Bill 2 (Unpaid) for Adm2
    await Bill.create({
      patientId: patients[4]._id,
      admissionId: adm2._id,
      billNumber: `BILL-${year}-000002`,
      items: [
        {
          description: 'Private Deluxe Suite Charge (1 day)',
          category: 'Room/Bed',
          quantity: 1,
          unitPrice: 450000,
          total: 450000,
          addedBy: billingUser._id,
        },
        {
          description: 'Knee Arthroscopy Procedure Fee',
          category: 'Procedure',
          quantity: 1,
          unitPrice: 1200000,
          total: 1200000,
          addedBy: billingUser._id,
        },
        {
          description: 'Orthopedic Pharmacy Kit',
          category: 'Pharmacy',
          quantity: 1,
          unitPrice: 150000,
          total: 150000,
          addedBy: billingUser._id,
        },
      ],
      subtotal: 1800000,
      discount: 0,
      tax: 0,
      grandTotal: 1800000,
      totalPaid: 0,
      outstandingBalance: 1800000,
      paymentStatus: 'Unpaid',
      createdBy: billingUser._id,
    });

    // Bill 3 (Paid) + Discharge for Adm3
    const bill3 = await Bill.create({
      patientId: patients[1]._id,
      admissionId: adm3._id,
      billNumber: `BILL-${year}-000003`,
      items: [
        {
          description: 'General Ward A Bed Charge (2 days)',
          category: 'Room/Bed',
          quantity: 2,
          unitPrice: 150000,
          total: 300000,
          addedBy: billingUser._id,
        },
        {
          description: 'IV Fluids & Pharmacy Consumables',
          category: 'Pharmacy',
          quantity: 1,
          unitPrice: 120000,
          total: 120000,
          addedBy: billingUser._id,
        },
      ],
      subtotal: 420000,
      discount: 0,
      tax: 0,
      grandTotal: 420000,
      totalPaid: 420000,
      outstandingBalance: 0,
      paymentStatus: 'Paid',
      createdBy: billingUser._id,
    });

    await Payment.create({
      billId: bill3._id,
      patientId: patients[1]._id,
      amount: 420000,
      mode: 'Card',
      paidAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      reference: `PAY-${year}-000002`,
      notes: 'Final settlement prior to discharge',
      receivedBy: billingUser._id,
    });

    await Discharge.create({
      admissionId: adm3._id,
      patientId: patients[1]._id,
      billId: bill3._id,
      dischargeAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      diagnosis: 'Resolved Acute Gastroenteritis',
      summary: 'Hydration restored; tolerating oral feeds without nausea.',
      advice: 'ORS hydration for 3 days, bland diet, complete oral probiotics.',
      followUp: 'OPD review in 5 days or earlier if fever recurs.',
      finalStatus: 'Completed',
      overrideUsed: false,
      overrideReason: '',
      approvedBy: null,
      outstandingAtDischarge: 0,
      dischargedBy: adminUser._id,
    });

    await ensureCounterAtLeast(`admission_num_${year}`, 3);
    await ensureCounterAtLeast(`bill_num_${year}`, 3);
    await ensureCounterAtLeast(`payment_ref_${year}`, 2);
  }
}

if (require.main === module) {
  (async () => {
    try {
      await connectDatabase(env.MONGODB_URI);
      await seedDatabase();
      console.log('[Seed] HIMS demo database seeded successfully.');
      console.log('[Seed] Demo credentials (password: Demo@1234):');
      console.log('  ADMIN     : admin@hims.demo');
      console.log('  RECEPTION : reception@hims.demo');
      console.log('  DOCTOR    : doctor@hims.demo');
      console.log('  NURSE     : nurse@hims.demo');
      console.log('  BILLING   : billing@hims.demo');
      console.log('  LAB       : lab@hims.demo');
      await disconnectDatabase();
      process.exit(0);
    } catch (error) {
      console.error('[Seed] Failed:', error);
      process.exit(1);
    }
  })();
}

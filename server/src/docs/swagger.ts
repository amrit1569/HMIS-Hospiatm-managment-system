const bearerSecurity = [{ bearerAuth: [] }];

export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'MedCore HIMS — Hospital Information Management System API',
    version: '1.0.0',
    description:
      'REST API for end-to-end hospital workflows: Patient Registration (UHID), Doctor Management, Appointment Booking (conflict-protected), OPD Consultation, IPD Admission, Atomic Bed Allocation, Itemized Billing (integer paise), Payment Ledger, Audited Discharge, Bed Release, Dashboard & Reports.',
  },
  servers: [
    { url: '/api/v1', description: 'API v1 Base Path' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    schemas: {
      ApiError: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          message: { type: 'string', example: 'Validation failed' },
          errors: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                field: { type: 'string' },
                message: { type: 'string' },
              },
            },
          },
        },
      },
      LoginRequest: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email', example: 'admin@hims.demo' },
          password: { type: 'string', example: 'Demo@1234' },
        },
      },
      PatientInput: {
        type: 'object',
        required: ['fullName', 'gender', 'phone', 'address', 'emergencyContact'],
        properties: {
          fullName: { type: 'string', example: 'Aarav Kulkarni' },
          dateOfBirth: { type: 'string', format: 'date', example: '1992-05-14' },
          age: { type: 'integer', example: 34 },
          gender: { type: 'string', enum: ['Male', 'Female', 'Other'] },
          phone: { type: 'string', example: '+91-9876543210' },
          email: { type: 'string', example: 'aarav.k@demo.mail' },
          bloodGroup: { type: 'string', enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'] },
          address: { type: 'string', example: '42 Indiranagar 2nd Stage, Bengaluru' },
          emergencyContact: {
            type: 'object',
            required: ['name', 'relation', 'phone'],
            properties: {
              name: { type: 'string', example: 'Meera Kulkarni' },
              relation: { type: 'string', example: 'Spouse' },
              phone: { type: 'string', example: '+91-9876501122' },
            },
          },
        },
      },
      AppointmentInput: {
        type: 'object',
        required: ['patientId', 'doctorId', 'department', 'appointmentDate', 'timeSlot', 'reason'],
        properties: {
          patientId: { type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d1' },
          doctorId: { type: 'string', example: '65f1a2b3c4d5e6f7a8b9c0d2' },
          department: { type: 'string', example: 'Cardiology' },
          appointmentDate: { type: 'string', example: '2026-12-16' },
          timeSlot: { type: 'string', example: '10:30' },
          reason: { type: 'string', example: 'Chest discomfort & ECG evaluation' },
        },
      },
      ConsultationInput: {
        type: 'object',
        required: ['appointmentId', 'symptoms', 'diagnosis'],
        properties: {
          appointmentId: { type: 'string' },
          symptoms: { type: 'string', example: 'Mild exertional dyspnea, intermittent palpitations' },
          diagnosis: { type: 'string', example: 'Essential Hypertension — Stage 1' },
          clinicalNotes: { type: 'string', example: 'BP 146/92 mmHg. Advised ECG and low-sodium diet.' },
          advice: { type: 'string', example: 'Monitor BP twice daily; limit salt intake.' },
          prescriptionItems: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                medicineName: { type: 'string', example: 'Amlodipine 5mg' },
                dosage: { type: 'string', example: '1 tablet' },
                frequency: { type: 'string', example: 'Once daily' },
                duration: { type: 'string', example: '30 days' },
              },
            },
          },
          markCompleted: { type: 'boolean', default: true },
        },
      },
      AdmissionInput: {
        type: 'object',
        required: ['patientId', 'doctorId', 'department', 'bedId', 'admissionReason'],
        properties: {
          patientId: { type: 'string' },
          doctorId: { type: 'string' },
          department: { type: 'string', example: 'Cardiology' },
          bedId: { type: 'string' },
          admissionReason: { type: 'string', example: 'Inpatient observation & telemetry monitoring' },
        },
      },
      BillInput: {
        type: 'object',
        required: ['admissionId'],
        properties: {
          admissionId: { type: 'string' },
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                description: { type: 'string', example: 'Private Ward Bed Charge (2 days)' },
                category: { type: 'string', enum: ['Consultation', 'Room/Bed', 'Procedure', 'Lab', 'Pharmacy', 'Other'] },
                quantity: { type: 'integer', example: 2 },
                unitPrice: { type: 'integer', description: 'Integer paise (₹1500.00 = 150000)', example: 150000 },
              },
            },
          },
          discount: { type: 'integer', description: 'Integer paise', example: 0 },
          tax: { type: 'integer', description: 'Integer paise', example: 0 },
        },
      },
      PaymentInput: {
        type: 'object',
        required: ['billId', 'amount', 'mode'],
        properties: {
          billId: { type: 'string' },
          amount: { type: 'integer', description: 'Positive integer paise', example: 150000 },
          mode: { type: 'string', enum: ['Cash', 'UPI', 'Card', 'Bank Transfer'] },
          reference: { type: 'string', example: 'UPI-99887766' },
          idempotencyKey: { type: 'string' },
        },
      },
      DischargeInput: {
        type: 'object',
        required: ['admissionId', 'diagnosis', 'summary', 'advice', 'followUp'],
        properties: {
          admissionId: { type: 'string' },
          diagnosis: { type: 'string', example: 'Stabilized Hypertension' },
          summary: { type: 'string', example: 'Patient stabilized on oral antihypertensives; vitals normal.' },
          advice: { type: 'string', example: 'Continue medication and low-salt diet.' },
          followUp: { type: 'string', example: 'OPD follow-up after 7 days.' },
          overrideUsed: { type: 'boolean', default: false },
          overrideReason: { type: 'string', example: 'Approved corporate credit settlement' },
        },
      },
    },
  },
  paths: {
    '/health': {
      get: {
        tags: ['System'],
        summary: 'API & Database Health Check',
        responses: { 200: { description: 'Healthy' }, 503: { description: 'DB disconnected' } },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Authenticate user and issue JWT',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/LoginRequest' } } } },
        responses: { 200: { description: 'JWT & user profile returned' }, 401: { description: 'Invalid credentials' } },
      },
    },
    '/auth/logout': {
      post: { tags: ['Auth'], security: bearerSecurity, summary: 'Logout session', responses: { 200: { description: 'Logged out' } } },
    },
    '/auth/me': {
      get: { tags: ['Auth'], security: bearerSecurity, summary: 'Get authenticated user & permissions', responses: { 200: { description: 'Current user' }, 401: { description: 'Unauthorized' } } },
    },
    '/users': {
      get: { tags: ['Users (ADMIN)'], security: bearerSecurity, summary: 'List system users', responses: { 200: { description: 'Users list' }, 403: { description: 'Forbidden' } } },
      post: { tags: ['Users (ADMIN)'], security: bearerSecurity, summary: 'Create user', responses: { 201: { description: 'User created' }, 409: { description: 'Email exists' } } },
    },
    '/users/{id}': {
      patch: { tags: ['Users (ADMIN)'], security: bearerSecurity, summary: 'Update or activate/deactivate user', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Updated' } } },
    },
    '/patients': {
      get: { tags: ['Patients'], security: bearerSecurity, summary: 'Search/list patients (UHID, name, phone)', responses: { 200: { description: 'Paginated patients' } } },
      post: {
        tags: ['Patients'],
        security: bearerSecurity,
        summary: 'Register new patient (auto-generates unique UHID)',
        description: 'Roles: ADMIN, RECEPTION',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/PatientInput' } } } },
        responses: { 201: { description: 'Patient registered with UHID' }, 400: { description: 'Validation error' } },
      },
    },
    '/patients/{id}': {
      get: { tags: ['Patients'], security: bearerSecurity, summary: 'Get patient profile', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Patient details' } } },
      put: { tags: ['Patients'], security: bearerSecurity, summary: 'Update patient details', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Updated' } } },
    },
    '/patients/{id}/history': {
      get: { tags: ['Patients'], security: bearerSecurity, summary: 'Get full patient clinical, billing & discharge history', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Patient history' } } },
    },
    '/doctors': {
      get: { tags: ['Doctors'], security: bearerSecurity, summary: 'List doctors', responses: { 200: { description: 'Doctors list' } } },
      post: { tags: ['Doctors'], security: bearerSecurity, summary: 'Create doctor profile (ADMIN)', responses: { 201: { description: 'Created' } } },
    },
    '/doctors/{id}': {
      get: { tags: ['Doctors'], security: bearerSecurity, summary: 'Get doctor profile', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Doctor' } } },
      put: { tags: ['Doctors'], security: bearerSecurity, summary: 'Update doctor profile (ADMIN)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Updated' } } },
    },
    '/doctors/{id}/appointments': {
      get: { tags: ['Doctors'], security: bearerSecurity, summary: 'List doctor assigned appointments', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Appointments' } } },
    },
    '/appointments': {
      get: { tags: ['Appointments'], security: bearerSecurity, summary: 'List/filter appointments', responses: { 200: { description: 'Appointments' } } },
      post: {
        tags: ['Appointments'],
        security: bearerSecurity,
        summary: 'Book appointment (conflict-protected per doctor/date/slot)',
        description: 'Roles: ADMIN, RECEPTION',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/AppointmentInput' } } } },
        responses: { 201: { description: 'Booked' }, 409: { description: 'Duplicate doctor/timeSlot conflict' } },
      },
    },
    '/appointments/{id}': {
      get: { tags: ['Appointments'], security: bearerSecurity, summary: 'Get appointment and consultation', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Details' } } },
    },
    '/appointments/{id}/status': {
      patch: { tags: ['Appointments'], security: bearerSecurity, summary: 'Update appointment status', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Status updated' } } },
    },
    '/appointments/{id}/cancel': {
      patch: { tags: ['Appointments'], security: bearerSecurity, summary: 'Cancel appointment and release slot', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Cancelled' } } },
    },
    '/consultations': {
      get: { tags: ['Consultations'], security: bearerSecurity, summary: 'List consultations', responses: { 200: { description: 'Consultations' } } },
      post: {
        tags: ['Consultations'],
        security: bearerSecurity,
        summary: 'Record OPD consultation (diagnosis, notes, prescriptions)',
        description: 'Roles: ADMIN, DOCTOR',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/ConsultationInput' } } } },
        responses: { 201: { description: 'Saved' } },
      },
    },
    '/consultations/{id}': {
      get: { tags: ['Consultations'], security: bearerSecurity, summary: 'Get consultation', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Consultation' } } },
      put: { tags: ['Consultations'], security: bearerSecurity, summary: 'Update consultation', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Updated' } } },
    },
    '/admissions': {
      get: { tags: ['Admissions'], security: bearerSecurity, summary: 'List IPD admissions', responses: { 200: { description: 'Admissions' } } },
      post: {
        tags: ['Admissions'],
        security: bearerSecurity,
        summary: 'Create IPD admission and atomically allocate available bed',
        description: 'Roles: ADMIN, RECEPTION, DOCTOR',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/AdmissionInput' } } } },
        responses: { 201: { description: 'Admitted' }, 409: { description: 'Bed occupied or patient already admitted' } },
      },
    },
    '/admissions/{id}': {
      get: { tags: ['Admissions'], security: bearerSecurity, summary: 'Get admission with bill & discharge status', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Details' } } },
    },
    '/admissions/{id}/nursing-notes': {
      post: { tags: ['Admissions'], security: bearerSecurity, summary: 'Add nursing note (NURSE, ADMIN, RECEPTION, DOCTOR)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 201: { description: 'Note added' } } },
    },
    '/wards': {
      get: { tags: ['Wards & Beds'], security: bearerSecurity, summary: 'List wards with bed occupancy summary', responses: { 200: { description: 'Wards' } } },
      post: { tags: ['Wards & Beds'], security: bearerSecurity, summary: 'Create ward (ADMIN)', responses: { 201: { description: 'Ward created' } } },
    },
    '/beds': {
      get: { tags: ['Wards & Beds'], security: bearerSecurity, summary: 'List beds with ward & occupant details', responses: { 200: { description: 'Beds' } } },
      post: { tags: ['Wards & Beds'], security: bearerSecurity, summary: 'Create bed (ADMIN)', responses: { 201: { description: 'Bed created' } } },
    },
    '/beds/{id}/status': {
      patch: { tags: ['Wards & Beds'], security: bearerSecurity, summary: 'Update unoccupied bed status (Available/Cleaning/Maintenance)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Updated' }, 409: { description: 'Occupied bed protected' } } },
    },
    '/beds/{id}/allocate': {
      post: { tags: ['Wards & Beds'], security: bearerSecurity, summary: 'Atomically allocate/transfer available bed to active admission', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Allocated' }, 409: { description: 'Bed not available' } } },
    },
    '/beds/{id}/release': {
      post: { tags: ['Wards & Beds'], security: bearerSecurity, summary: 'Release unoccupied bed to Available', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Released' }, 409: { description: 'Active admission still attached' } } },
    },
    '/bills': {
      get: { tags: ['Billing'], security: bearerSecurity, summary: 'List bills', responses: { 200: { description: 'Bills' } } },
      post: {
        tags: ['Billing'],
        security: bearerSecurity,
        summary: 'Generate itemized IPD bill (server-side integer paise totals)',
        description: 'Roles: ADMIN, BILLING',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/BillInput' } } } },
        responses: { 201: { description: 'Bill created' } },
      },
    },
    '/bills/{id}': {
      get: { tags: ['Billing'], security: bearerSecurity, summary: 'Get bill with items and payment history', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Bill' } } },
    },
    '/bills/{id}/items': {
      post: { tags: ['Billing'], security: bearerSecurity, summary: 'Add charge item to bill', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 201: { description: 'Item added' } } },
    },
    '/bills/{id}/items/{itemId}': {
      patch: { tags: ['Billing'], security: bearerSecurity, summary: 'Update bill item', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }, { name: 'itemId', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Updated' } } },
      delete: { tags: ['Billing'], security: bearerSecurity, summary: 'Delete bill item', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }, { name: 'itemId', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Removed' } } },
    },
    '/bills/{id}/financials': {
      patch: { tags: ['Billing'], security: bearerSecurity, summary: 'Update discount and tax', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Recalculated' } } },
    },
    '/bills/{id}/payments': {
      get: { tags: ['Payments'], security: bearerSecurity, summary: 'Get payments for a bill', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Payments' } } },
    },
    '/payments': {
      get: { tags: ['Payments'], security: bearerSecurity, summary: 'List all payments', responses: { 200: { description: 'Payments' } } },
      post: {
        tags: ['Payments'],
        security: bearerSecurity,
        summary: 'Record payment (validates amount > 0 & <= outstandingBalance)',
        description: 'Roles: ADMIN, BILLING',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/PaymentInput' } } } },
        responses: { 201: { description: 'Payment recorded' }, 400: { description: 'Invalid amount' }, 409: { description: 'Duplicate submission' } },
      },
    },
    '/discharges': {
      get: { tags: ['Discharge'], security: bearerSecurity, summary: 'List discharge records', responses: { 200: { description: 'Discharges' } } },
      post: {
        tags: ['Discharge'],
        security: bearerSecurity,
        summary: 'Finalize discharge & atomically release bed (blocks unpaid dues unless Admin override)',
        description: 'Roles: ADMIN, DOCTOR, BILLING (override requires ADMIN)',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/DischargeInput' } } } },
        responses: { 201: { description: 'Discharged & bed released' }, 400: { description: 'Blocked by unpaid balance' }, 403: { description: 'Override requires ADMIN' }, 409: { description: 'Already discharged' } },
      },
    },
    '/lab-requests': {
      get: { tags: ['Lab'], security: bearerSecurity, summary: 'List lab requests', responses: { 200: { description: 'Lab requests' } } },
      post: { tags: ['Lab'], security: bearerSecurity, summary: 'Create lab request', responses: { 201: { description: 'Created' } } },
    },
    '/lab-requests/{id}': {
      patch: { tags: ['Lab'], security: bearerSecurity, summary: 'Update lab status/result (LAB, ADMIN)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Updated' } } },
    },
    '/dashboard/stats': { get: { tags: ['Dashboard'], security: bearerSecurity, summary: 'Live DB summary & charts', responses: { 200: { description: 'Stats' } } } },
    '/dashboard/appointments': { get: { tags: ['Dashboard'], security: bearerSecurity, summary: 'Today & upcoming appointments', responses: { 200: { description: 'Appointments' } } } },
    '/dashboard/recent-activities': { get: { tags: ['Dashboard'], security: bearerSecurity, summary: 'Recent registrations, admissions, discharges, payments', responses: { 200: { description: 'Activities' } } } },
    '/reports/patients': { get: { tags: ['Reports'], security: bearerSecurity, summary: 'Patient report', responses: { 200: { description: 'Report' } } } },
    '/reports/appointments': { get: { tags: ['Reports'], security: bearerSecurity, summary: 'Appointment report', responses: { 200: { description: 'Report' } } } },
    '/reports/admissions': { get: { tags: ['Reports'], security: bearerSecurity, summary: 'Admission report', responses: { 200: { description: 'Report' } } } },
    '/reports/bed-occupancy': { get: { tags: ['Reports'], security: bearerSecurity, summary: 'Bed occupancy report', responses: { 200: { description: 'Report' } } } },
    '/reports/revenue': { get: { tags: ['Reports'], security: bearerSecurity, summary: 'Revenue report', responses: { 200: { description: 'Report' } } } },
    '/reports/outstanding-dues': { get: { tags: ['Reports'], security: bearerSecurity, summary: 'Outstanding dues report', responses: { 200: { description: 'Report' } } } },
    '/reports/discharges': { get: { tags: ['Reports'], security: bearerSecurity, summary: 'Discharge report', responses: { 200: { description: 'Report' } } } },
    '/settings': {
      get: { tags: ['Settings'], security: bearerSecurity, summary: 'Get hospital configuration and sample defaults', responses: { 200: { description: 'Settings' } } },
      put: { tags: ['Settings'], security: bearerSecurity, summary: 'Update hospital configuration (ADMIN)', responses: { 200: { description: 'Updated' }, 403: { description: 'Forbidden' } } },
    },
  },
};

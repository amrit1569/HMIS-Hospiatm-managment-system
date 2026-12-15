import { Router } from 'express';
import { PERMISSIONS } from '../config/permissions';
import * as appointmentController from '../controllers/appointment.controller';
import * as consultationController from '../controllers/consultation.controller';
import * as doctorController from '../controllers/doctor.controller';
import * as patientController from '../controllers/patient.controller';
import { requireAuth, requirePermission } from '../middleware/auth.middleware';
import { validateBody, validateObjectIdParam } from '../middleware/validate.middleware';
import {
  cancelAppointmentSchema,
  createAppointmentSchema,
  updateAppointmentStatusSchema,
} from '../validators/appointment.validator';
import {
  createConsultationSchema,
  updateConsultationSchema,
} from '../validators/consultation.validator';
import { createDoctorSchema, updateDoctorSchema } from '../validators/doctor.validator';
import { createPatientSchema, updatePatientSchema } from '../validators/patient.validator';

export const patientsRouter = Router();
patientsRouter.use(requireAuth);
patientsRouter.get('/', requirePermission(PERMISSIONS.PATIENTS_READ), patientController.listPatients);
patientsRouter.post(
  '/',
  requirePermission(PERMISSIONS.PATIENTS_CREATE),
  validateBody(createPatientSchema),
  patientController.createPatient
);
patientsRouter.get(
  '/:id',
  requirePermission(PERMISSIONS.PATIENTS_READ),
  validateObjectIdParam('id'),
  patientController.getPatient
);
patientsRouter.put(
  '/:id',
  requirePermission(PERMISSIONS.PATIENTS_UPDATE),
  validateObjectIdParam('id'),
  validateBody(updatePatientSchema),
  patientController.updatePatient
);
patientsRouter.get(
  '/:id/history',
  requirePermission(PERMISSIONS.PATIENTS_READ),
  validateObjectIdParam('id'),
  patientController.getPatientHistory
);

export const doctorsRouter = Router();
doctorsRouter.use(requireAuth);
doctorsRouter.get('/', requirePermission(PERMISSIONS.DOCTORS_READ), doctorController.listDoctors);
doctorsRouter.post(
  '/',
  requirePermission(PERMISSIONS.DOCTORS_MANAGE),
  validateBody(createDoctorSchema),
  doctorController.createDoctor
);
doctorsRouter.get(
  '/:id',
  requirePermission(PERMISSIONS.DOCTORS_READ),
  validateObjectIdParam('id'),
  doctorController.getDoctor
);
doctorsRouter.put(
  '/:id',
  requirePermission(PERMISSIONS.DOCTORS_MANAGE),
  validateObjectIdParam('id'),
  validateBody(updateDoctorSchema),
  doctorController.updateDoctor
);
doctorsRouter.get(
  '/:id/appointments',
  requirePermission(PERMISSIONS.DOCTORS_READ),
  validateObjectIdParam('id'),
  doctorController.getDoctorAppointments
);

export const appointmentsRouter = Router();
appointmentsRouter.use(requireAuth);
appointmentsRouter.get(
  '/',
  requirePermission(PERMISSIONS.APPOINTMENTS_READ),
  appointmentController.listAppointments
);
appointmentsRouter.post(
  '/',
  requirePermission(PERMISSIONS.APPOINTMENTS_CREATE),
  validateBody(createAppointmentSchema),
  appointmentController.createAppointment
);
appointmentsRouter.get(
  '/:id',
  requirePermission(PERMISSIONS.APPOINTMENTS_READ),
  validateObjectIdParam('id'),
  appointmentController.getAppointment
);
appointmentsRouter.patch(
  '/:id/status',
  requirePermission(PERMISSIONS.APPOINTMENTS_UPDATE),
  validateObjectIdParam('id'),
  validateBody(updateAppointmentStatusSchema),
  appointmentController.updateAppointmentStatus
);
appointmentsRouter.patch(
  '/:id/cancel',
  requirePermission(PERMISSIONS.APPOINTMENTS_UPDATE),
  validateObjectIdParam('id'),
  validateBody(cancelAppointmentSchema),
  appointmentController.cancelAppointment
);

export const consultationsRouter = Router();
consultationsRouter.use(requireAuth);
consultationsRouter.get(
  '/',
  requirePermission(PERMISSIONS.CONSULTATIONS_READ),
  consultationController.listConsultations
);
consultationsRouter.post(
  '/',
  requirePermission(PERMISSIONS.CONSULTATIONS_WRITE),
  validateBody(createConsultationSchema),
  consultationController.createConsultation
);
consultationsRouter.get(
  '/:id',
  requirePermission(PERMISSIONS.CONSULTATIONS_READ),
  validateObjectIdParam('id'),
  consultationController.getConsultation
);
consultationsRouter.put(
  '/:id',
  requirePermission(PERMISSIONS.CONSULTATIONS_WRITE),
  validateObjectIdParam('id'),
  validateBody(updateConsultationSchema),
  consultationController.updateConsultation
);

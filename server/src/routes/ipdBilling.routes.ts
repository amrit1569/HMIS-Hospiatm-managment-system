import { Router } from 'express';
import { PERMISSIONS } from '../config/permissions';
import * as billingDischargeController from '../controllers/billingAndDischarge.controller';
import * as ipdController from '../controllers/ipdAndBed.controller';
import {
  requireAnyPermission,
  requireAuth,
  requirePermission,
} from '../middleware/auth.middleware';
import { validateBody, validateObjectIdParam } from '../middleware/validate.middleware';
import { addNursingNoteSchema, createAdmissionSchema } from '../validators/admission.validator';
import {
  addBillItemSchema,
  createBillSchema,
  createPaymentSchema,
  updateBillFinancialsSchema,
  updateBillItemSchema,
} from '../validators/billing.validator';
import { createDischargeSchema } from '../validators/discharge.validator';
import {
  allocateBedSchema,
  createBedSchema,
  createWardSchema,
  updateBedStatusSchema,
} from '../validators/wardBed.validator';

export const admissionsRouter = Router();
admissionsRouter.use(requireAuth);
admissionsRouter.get('/', requirePermission(PERMISSIONS.ADMISSIONS_READ), ipdController.listAdmissions);
admissionsRouter.post(
  '/',
  requirePermission(PERMISSIONS.ADMISSIONS_CREATE),
  validateBody(createAdmissionSchema),
  ipdController.createAdmission
);
admissionsRouter.get(
  '/:id',
  requirePermission(PERMISSIONS.ADMISSIONS_READ),
  validateObjectIdParam('id'),
  ipdController.getAdmission
);
admissionsRouter.post(
  '/:id/nursing-notes',
  requireAnyPermission(PERMISSIONS.ADMISSIONS_NURSING, PERMISSIONS.ADMISSIONS_CREATE),
  validateObjectIdParam('id'),
  validateBody(addNursingNoteSchema),
  ipdController.addNursingNote
);

export const wardsRouter = Router();
wardsRouter.use(requireAuth);
wardsRouter.get('/', requirePermission(PERMISSIONS.BEDS_READ), ipdController.listWards);
wardsRouter.post(
  '/',
  requirePermission(PERMISSIONS.BEDS_MANAGE),
  validateBody(createWardSchema),
  ipdController.createWard
);

export const bedsRouter = Router();
bedsRouter.use(requireAuth);
bedsRouter.get('/', requirePermission(PERMISSIONS.BEDS_READ), ipdController.listBeds);
bedsRouter.post(
  '/',
  requirePermission(PERMISSIONS.BEDS_MANAGE),
  validateBody(createBedSchema),
  ipdController.createBed
);
bedsRouter.patch(
  '/:id/status',
  requireAnyPermission(PERMISSIONS.BEDS_MANAGE, PERMISSIONS.BEDS_STATUS),
  validateObjectIdParam('id'),
  validateBody(updateBedStatusSchema),
  ipdController.updateBedStatus
);
bedsRouter.post(
  '/:id/allocate',
  requireAnyPermission(PERMISSIONS.BEDS_ALLOCATE, PERMISSIONS.BEDS_MANAGE),
  validateObjectIdParam('id'),
  validateBody(allocateBedSchema),
  ipdController.allocateBed
);
bedsRouter.post(
  '/:id/release',
  requireAnyPermission(PERMISSIONS.BEDS_MANAGE, PERMISSIONS.BEDS_ALLOCATE, PERMISSIONS.BEDS_STATUS),
  validateObjectIdParam('id'),
  ipdController.releaseBed
);

export const billsRouter = Router();
billsRouter.use(requireAuth);
billsRouter.get('/', requirePermission(PERMISSIONS.BILLS_READ), billingDischargeController.listBills);
billsRouter.post(
  '/',
  requirePermission(PERMISSIONS.BILLS_WRITE),
  validateBody(createBillSchema),
  billingDischargeController.createBill
);
billsRouter.get(
  '/:id',
  requirePermission(PERMISSIONS.BILLS_READ),
  validateObjectIdParam('id'),
  billingDischargeController.getBill
);
billsRouter.post(
  '/:id/items',
  requirePermission(PERMISSIONS.BILLS_WRITE),
  validateObjectIdParam('id'),
  validateBody(addBillItemSchema),
  billingDischargeController.addBillItem
);
billsRouter.patch(
  '/:id/items/:itemId',
  requirePermission(PERMISSIONS.BILLS_WRITE),
  validateObjectIdParam('id'),
  validateObjectIdParam('itemId'),
  validateBody(updateBillItemSchema),
  billingDischargeController.updateBillItem
);
billsRouter.delete(
  '/:id/items/:itemId',
  requirePermission(PERMISSIONS.BILLS_WRITE),
  validateObjectIdParam('id'),
  validateObjectIdParam('itemId'),
  billingDischargeController.deleteBillItem
);
billsRouter.patch(
  '/:id/financials',
  requirePermission(PERMISSIONS.BILLS_WRITE),
  validateObjectIdParam('id'),
  validateBody(updateBillFinancialsSchema),
  billingDischargeController.updateBillFinancials
);
billsRouter.get(
  '/:id/payments',
  requirePermission(PERMISSIONS.PAYMENTS_READ),
  validateObjectIdParam('id'),
  billingDischargeController.getBillPayments
);

export const paymentsRouter = Router();
paymentsRouter.use(requireAuth);
paymentsRouter.get(
  '/',
  requirePermission(PERMISSIONS.PAYMENTS_READ),
  billingDischargeController.listPayments
);
paymentsRouter.post(
  '/',
  requirePermission(PERMISSIONS.PAYMENTS_CREATE),
  validateBody(createPaymentSchema),
  billingDischargeController.recordPayment
);

export const dischargesRouter = Router();
dischargesRouter.use(requireAuth);
dischargesRouter.get(
  '/',
  requirePermission(PERMISSIONS.DISCHARGES_READ),
  billingDischargeController.listDischarges
);
dischargesRouter.post(
  '/',
  requirePermission(PERMISSIONS.DISCHARGES_CREATE),
  validateBody(createDischargeSchema),
  billingDischargeController.createDischarge
);

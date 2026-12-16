import { Router } from 'express';
import mongoose from 'mongoose';
import { PERMISSIONS } from '../config/permissions';
import * as controller from '../controllers/dashboardReportsLab.controller';
import { requireAnyPermission, requireAuth, requirePermission } from '../middleware/auth.middleware';
import { validateBody, validateObjectIdParam } from '../middleware/validate.middleware';
import { sendSuccess } from '../utils/apiResponse';
import {
  createLabRequestSchema,
  updateLabRequestSchema,
  updateSettingsSchema,
} from '../validators/labAndSettings.validator';

export const healthRouter = Router();
healthRouter.get('/', (_req, res) => {
  const dbReadyState = mongoose.connection.readyState;
  const dbStatusMap: Record<number, string> = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  return sendSuccess(res, dbReadyState === 1 ? 200 : 503, 'HIMS API health check', {
    status: dbReadyState === 1 ? 'ok' : 'degraded',
    database: dbStatusMap[dbReadyState] ?? 'unknown',
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

export const dashboardRouter = Router();
dashboardRouter.use(requireAuth, requirePermission(PERMISSIONS.DASHBOARD_READ));
dashboardRouter.get('/stats', controller.getDashboardStats);
dashboardRouter.get('/appointments', controller.getDashboardAppointments);
dashboardRouter.get('/recent-activities', controller.getDashboardRecentActivities);

export const reportsRouter = Router();
reportsRouter.use(requireAuth, requirePermission(PERMISSIONS.REPORTS_READ));
reportsRouter.get('/patients', controller.getPatientsReport);
reportsRouter.get('/appointments', controller.getAppointmentsReport);
reportsRouter.get('/admissions', controller.getAdmissionsReport);
reportsRouter.get('/bed-occupancy', controller.getBedOccupancyReport);
reportsRouter.get('/revenue', controller.getRevenueReport);
reportsRouter.get('/outstanding-dues', controller.getOutstandingDuesReport);
reportsRouter.get('/discharges', controller.getDischargesReport);

export const labRouter = Router();
labRouter.use(requireAuth);
labRouter.get('/', requirePermission(PERMISSIONS.LAB_READ), controller.listLabRequests);
labRouter.post(
  '/',
  requireAnyPermission(PERMISSIONS.LAB_UPDATE, PERMISSIONS.CONSULTATIONS_WRITE),
  validateBody(createLabRequestSchema),
  controller.createLabRequest
);
labRouter.patch(
  '/:id',
  requirePermission(PERMISSIONS.LAB_UPDATE),
  validateObjectIdParam('id'),
  validateBody(updateLabRequestSchema),
  controller.updateLabRequest
);

export const settingsRouter = Router();
settingsRouter.use(requireAuth);
settingsRouter.get('/', controller.getSettings);
settingsRouter.put(
  '/',
  requirePermission(PERMISSIONS.SETTINGS_MANAGE),
  validateBody(updateSettingsSchema),
  controller.updateSettings
);

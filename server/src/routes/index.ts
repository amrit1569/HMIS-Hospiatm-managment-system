import { Router } from 'express';
import swaggerUi from 'swagger-ui-express';
import { openApiSpec } from '../docs/swagger';
import { authRouter, usersRouter } from './authAndUsers.routes';
import {
  dashboardRouter,
  healthRouter,
  labRouter,
  reportsRouter,
  settingsRouter,
} from './dashboardReports.routes';
import {
  admissionsRouter,
  bedsRouter,
  billsRouter,
  dischargesRouter,
  paymentsRouter,
  wardsRouter,
} from './ipdBilling.routes';
import {
  appointmentsRouter,
  consultationsRouter,
  doctorsRouter,
  patientsRouter,
} from './opd.routes';

export const apiV1Router = Router();

apiV1Router.use('/health', healthRouter);
apiV1Router.use('/auth', authRouter);
apiV1Router.use('/users', usersRouter);
apiV1Router.use('/patients', patientsRouter);
apiV1Router.use('/doctors', doctorsRouter);
apiV1Router.use('/appointments', appointmentsRouter);
apiV1Router.use('/consultations', consultationsRouter);
apiV1Router.use('/admissions', admissionsRouter);
apiV1Router.use('/wards', wardsRouter);
apiV1Router.use('/beds', bedsRouter);
apiV1Router.use('/bills', billsRouter);
apiV1Router.use('/payments', paymentsRouter);
apiV1Router.use('/discharges', dischargesRouter);
apiV1Router.use('/lab-requests', labRouter);
apiV1Router.use('/settings', settingsRouter);
apiV1Router.use('/dashboard', dashboardRouter);
apiV1Router.use('/reports', reportsRouter);

apiV1Router.get('/docs.json', (_req, res) => {
  res.json(openApiSpec);
});
apiV1Router.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

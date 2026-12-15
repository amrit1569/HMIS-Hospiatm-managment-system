import { Request, Response } from 'express';
import * as dashboardService from '../services/dashboardAndReports.service';
import * as labSettingsService from '../services/labAndSettings.service';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const getDashboardStats = asyncHandler(async (_req: Request, res: Response) => {
  const stats = await dashboardService.getDashboardStats();
  return sendSuccess(res, 200, 'Dashboard statistics retrieved', stats);
});

export const getDashboardAppointments = asyncHandler(async (_req: Request, res: Response) => {
  const data = await dashboardService.getDashboardAppointments();
  return sendSuccess(res, 200, 'Dashboard appointments retrieved', data);
});

export const getDashboardRecentActivities = asyncHandler(async (_req: Request, res: Response) => {
  const data = await dashboardService.getDashboardRecentActivities();
  return sendSuccess(res, 200, 'Recent activities retrieved', data);
});

export const getPatientsReport = asyncHandler(async (req: Request, res: Response) => {
  const data = await dashboardService.getPatientsReport(req.query);
  return sendSuccess(res, 200, 'Patient report generated', data);
});

export const getAppointmentsReport = asyncHandler(async (req: Request, res: Response) => {
  const data = await dashboardService.getAppointmentsReport(req.query);
  return sendSuccess(res, 200, 'Appointment report generated', data);
});

export const getAdmissionsReport = asyncHandler(async (req: Request, res: Response) => {
  const data = await dashboardService.getAdmissionsReport(req.query);
  return sendSuccess(res, 200, 'Admission report generated', data);
});

export const getBedOccupancyReport = asyncHandler(async (_req: Request, res: Response) => {
  const data = await dashboardService.getBedOccupancyReport();
  return sendSuccess(res, 200, 'Bed occupancy report generated', data);
});

export const getRevenueReport = asyncHandler(async (req: Request, res: Response) => {
  const data = await dashboardService.getRevenueReport(req.query);
  return sendSuccess(res, 200, 'Revenue report generated', data);
});

export const getOutstandingDuesReport = asyncHandler(async (req: Request, res: Response) => {
  const data = await dashboardService.getOutstandingDuesReport(req.query);
  return sendSuccess(res, 200, 'Outstanding dues report generated', data);
});

export const getDischargesReport = asyncHandler(async (req: Request, res: Response) => {
  const data = await dashboardService.getDischargesReport(req.query);
  return sendSuccess(res, 200, 'Discharge report generated', data);
});

export const listLabRequests = asyncHandler(async (req: Request, res: Response) => {
  const result = await labSettingsService.listLabRequests(req.query);
  return sendSuccess(res, 200, 'Lab requests retrieved', result.items, result.meta);
});

export const createLabRequest = asyncHandler(async (req: Request, res: Response) => {
  const labReq = await labSettingsService.createLabRequest(req.body);
  return sendSuccess(res, 201, 'Lab request created', { labRequest: labReq });
});

export const updateLabRequest = asyncHandler(async (req: Request, res: Response) => {
  const labReq = await labSettingsService.updateLabRequest(req.params.id, req.body, req.user!.id);
  return sendSuccess(res, 200, 'Lab request updated', { labRequest: labReq });
});

export const getSettings = asyncHandler(async (_req: Request, res: Response) => {
  const settings = await labSettingsService.getHospitalSettings();
  return sendSuccess(res, 200, 'Hospital settings retrieved', { settings });
});

export const updateSettings = asyncHandler(async (req: Request, res: Response) => {
  const settings = await labSettingsService.updateHospitalSettings(req.body);
  return sendSuccess(res, 200, 'Hospital settings updated', { settings });
});

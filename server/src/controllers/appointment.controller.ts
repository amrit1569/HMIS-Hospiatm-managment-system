import { Request, Response } from 'express';
import * as appointmentService from '../services/appointment.service';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const listAppointments = asyncHandler(async (req: Request, res: Response) => {
  const result = await appointmentService.listAppointments(req.query, req.user!);
  return sendSuccess(res, 200, 'Appointments retrieved successfully', result.items, result.meta);
});

export const createAppointment = asyncHandler(async (req: Request, res: Response) => {
  const appointment = await appointmentService.createAppointment(req.body, req.user!.id);
  return sendSuccess(res, 201, 'Appointment booked successfully', { appointment });
});

export const getAppointment = asyncHandler(async (req: Request, res: Response) => {
  const result = await appointmentService.getAppointmentById(req.params.id, req.user!);
  return sendSuccess(res, 200, 'Appointment retrieved successfully', result);
});

export const updateAppointmentStatus = asyncHandler(async (req: Request, res: Response) => {
  const appointment = await appointmentService.updateAppointmentStatus(
    req.params.id,
    req.body.status,
    req.user!,
    req.body.cancellationReason
  );
  return sendSuccess(res, 200, 'Appointment status updated', { appointment });
});

export const cancelAppointment = asyncHandler(async (req: Request, res: Response) => {
  const appointment = await appointmentService.updateAppointmentStatus(
    req.params.id,
    'Cancelled',
    req.user!,
    req.body.cancellationReason
  );
  return sendSuccess(res, 200, 'Appointment cancelled successfully', { appointment });
});

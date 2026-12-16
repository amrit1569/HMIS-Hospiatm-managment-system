import { Request, Response } from 'express';
import * as doctorService from '../services/doctor.service';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const listDoctors = asyncHandler(async (req: Request, res: Response) => {
  const result = await doctorService.listDoctors(req.query);
  return sendSuccess(res, 200, 'Doctors retrieved successfully', result.items, result.meta);
});

export const createDoctor = asyncHandler(async (req: Request, res: Response) => {
  const doctor = await doctorService.createDoctor(req.body);
  return sendSuccess(res, 201, 'Doctor profile created successfully', { doctor });
});

export const getDoctor = asyncHandler(async (req: Request, res: Response) => {
  const doctor = await doctorService.getDoctorById(req.params.id);
  return sendSuccess(res, 200, 'Doctor retrieved successfully', { doctor });
});

export const updateDoctor = asyncHandler(async (req: Request, res: Response) => {
  const doctor = await doctorService.updateDoctor(req.params.id, req.body);
  return sendSuccess(res, 200, 'Doctor profile updated successfully', { doctor });
});

export const getDoctorAppointments = asyncHandler(async (req: Request, res: Response) => {
  const result = await doctorService.getDoctorAppointments(req.params.id, req.query, req.user!);
  return sendSuccess(
    res,
    200,
    'Doctor appointments retrieved successfully',
    result.items,
    result.meta
  );
});

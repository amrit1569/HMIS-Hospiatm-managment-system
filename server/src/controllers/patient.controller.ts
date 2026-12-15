import { Request, Response } from 'express';
import * as patientService from '../services/patient.service';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const listPatients = asyncHandler(async (req: Request, res: Response) => {
  const result = await patientService.listPatients(req.query);
  return sendSuccess(res, 200, 'Patients retrieved successfully', result.items, result.meta);
});

export const createPatient = asyncHandler(async (req: Request, res: Response) => {
  const patient = await patientService.createPatient(req.body, req.user!.id);
  return sendSuccess(res, 201, 'Patient registered successfully', { patient });
});

export const getPatient = asyncHandler(async (req: Request, res: Response) => {
  const patient = await patientService.getPatientById(req.params.id);
  return sendSuccess(res, 200, 'Patient retrieved successfully', { patient });
});

export const updatePatient = asyncHandler(async (req: Request, res: Response) => {
  const patient = await patientService.updatePatient(req.params.id, req.body);
  return sendSuccess(res, 200, 'Patient updated successfully', { patient });
});

export const getPatientHistory = asyncHandler(async (req: Request, res: Response) => {
  const history = await patientService.getPatientHistory(req.params.id);
  return sendSuccess(res, 200, 'Patient clinical history retrieved', history);
});

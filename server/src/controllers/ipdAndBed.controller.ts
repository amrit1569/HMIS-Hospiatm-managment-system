import { Request, Response } from 'express';
import * as admissionService from '../services/admission.service';
import * as wardBedService from '../services/wardBed.service';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const listAdmissions = asyncHandler(async (req: Request, res: Response) => {
  const result = await admissionService.listAdmissions(req.query);
  return sendSuccess(res, 200, 'Admissions retrieved successfully', result.items, result.meta);
});

export const createAdmission = asyncHandler(async (req: Request, res: Response) => {
  const admission = await admissionService.createAdmission(req.body, req.user!.id);
  return sendSuccess(res, 201, 'Patient admitted and bed allocated successfully', { admission });
});

export const getAdmission = asyncHandler(async (req: Request, res: Response) => {
  const result = await admissionService.getAdmissionById(req.params.id);
  return sendSuccess(res, 200, 'Admission details retrieved', result);
});

export const addNursingNote = asyncHandler(async (req: Request, res: Response) => {
  const result = await admissionService.addNursingNote(req.params.id, req.body, req.user!);
  return sendSuccess(res, 201, 'Nursing note recorded successfully', result);
});

export const listWards = asyncHandler(async (_req: Request, res: Response) => {
  const wards = await wardBedService.listWards();
  return sendSuccess(res, 200, 'Wards retrieved successfully', wards);
});

export const createWard = asyncHandler(async (req: Request, res: Response) => {
  const ward = await wardBedService.createWard(req.body);
  return sendSuccess(res, 201, 'Ward created successfully', { ward });
});

export const listBeds = asyncHandler(async (req: Request, res: Response) => {
  const result = await wardBedService.listBeds(req.query);
  return sendSuccess(res, 200, 'Beds retrieved successfully', result.items, result.meta);
});

export const createBed = asyncHandler(async (req: Request, res: Response) => {
  const bed = await wardBedService.createBed(req.body);
  return sendSuccess(res, 201, 'Bed created successfully', { bed });
});

export const updateBedStatus = asyncHandler(async (req: Request, res: Response) => {
  const bed = await wardBedService.updateBedStatus(req.params.id, req.body.status, req.body.notes);
  return sendSuccess(res, 200, 'Bed status updated', { bed });
});

export const allocateBed = asyncHandler(async (req: Request, res: Response) => {
  const bed = await wardBedService.allocateBedToAdmission(req.params.id, req.body.admissionId);
  return sendSuccess(res, 200, 'Bed allocated successfully', { bed });
});

export const releaseBed = asyncHandler(async (req: Request, res: Response) => {
  const bed = await wardBedService.releaseBed(req.params.id);
  return sendSuccess(res, 200, 'Bed released to Available', { bed });
});

import { Request, Response } from 'express';
import * as consultationService from '../services/consultation.service';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const listConsultations = asyncHandler(async (req: Request, res: Response) => {
  const result = await consultationService.listConsultations(req.query, req.user!);
  return sendSuccess(res, 200, 'Consultations retrieved successfully', result.items, result.meta);
});

export const createConsultation = asyncHandler(async (req: Request, res: Response) => {
  const consultation = await consultationService.createConsultation(req.body, req.user!);
  return sendSuccess(res, 201, 'Consultation saved successfully', { consultation });
});

export const getConsultation = asyncHandler(async (req: Request, res: Response) => {
  const consultation = await consultationService.getConsultationById(req.params.id, req.user!);
  return sendSuccess(res, 200, 'Consultation retrieved successfully', { consultation });
});

export const updateConsultation = asyncHandler(async (req: Request, res: Response) => {
  const consultation = await consultationService.updateConsultation(
    req.params.id,
    req.body,
    req.user!
  );
  return sendSuccess(res, 200, 'Consultation updated successfully', { consultation });
});

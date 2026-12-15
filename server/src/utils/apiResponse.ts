import { Response } from 'express';
import { FieldError } from './AppError';

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export function sendSuccess<T>(
  res: Response,
  statusCode: number,
  message: string,
  data: T,
  meta?: PaginationMeta
): Response {
  const payload: {
    success: true;
    message: string;
    data: T;
    meta?: PaginationMeta;
  } = {
    success: true,
    message,
    data,
  };
  if (meta) {
    payload.meta = meta;
  }
  return res.status(statusCode).json(payload);
}

export function sendError(
  res: Response,
  statusCode: number,
  message: string,
  errors: FieldError[] = []
): Response {
  return res.status(statusCode).json({
    success: false,
    message,
    errors,
  });
}

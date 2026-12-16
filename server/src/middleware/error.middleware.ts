import { NextFunction, Request, Response } from 'express';
import { JsonWebTokenError, TokenExpiredError } from 'jsonwebtoken';
import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { env } from '../config/env';
import { AppError } from '../utils/AppError';
import { sendError } from '../utils/apiResponse';

export function notFoundHandler(req: Request, res: Response): Response {
  return sendError(res, 404, `Route not found: ${req.method} ${req.originalUrl}`);
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): Response {
  if (
    typeof err === 'object' &&
    err !== null &&
    'type' in err &&
    (err as { type?: string }).type === 'entity.too.large'
  ) {
    return sendError(res, 413, 'Request payload exceeds the 1MB size limit.');
  }

  if (err instanceof SyntaxError && 'body' in err) {
    return sendError(res, 400, 'Malformed JSON request payload.');
  }

  if (err instanceof AppError) {
    return sendError(res, err.statusCode, err.message, err.errors);
  }

  if (err instanceof ZodError) {
    const fieldErrors = err.errors.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    return sendError(res, 400, 'Validation failed', fieldErrors);
  }

  if (err instanceof mongoose.Error.ValidationError) {
    const fieldErrors = Object.values(err.errors).map((valErr) => ({
      field: valErr.path,
      message: valErr.message,
    }));
    return sendError(res, 400, 'Database validation failed', fieldErrors);
  }

  if (err instanceof mongoose.Error.CastError) {
    return sendError(res, 400, `Invalid identifier for field: ${err.path}`, [
      { field: err.path, message: 'Invalid ID format' },
    ]);
  }

  if (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: number }).code === 11000
  ) {
    const mongoErr = err as { keyPattern?: Record<string, unknown>; keyValue?: Record<string, unknown> };
    const keys = Object.keys(mongoErr.keyPattern ?? mongoErr.keyValue ?? {});
    const fieldLabel = keys.length > 0 ? keys.join(', ') : 'record';
    return sendError(res, 409, `Duplicate entry conflict on ${fieldLabel}`, [
      { field: fieldLabel, message: `A record with this ${fieldLabel} already exists` },
    ]);
  }

  if (err instanceof TokenExpiredError) {
    return sendError(res, 401, 'Authentication token expired. Please log in again.');
  }

  if (err instanceof JsonWebTokenError) {
    return sendError(res, 401, 'Invalid authentication token.');
  }

  if (env.NODE_ENV === 'development') {
    console.error('[UnhandledError]', err);
  } else {
    console.error('[UnhandledError]', err instanceof Error ? err.message : 'Unknown internal error');
  }

  return sendError(res, 500, 'An unexpected server error occurred');
}

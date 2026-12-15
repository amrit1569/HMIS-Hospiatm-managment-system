import { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { AnyZodObject, ZodSchema } from 'zod';
import { AppError } from '../utils/AppError';

export function validateBody(schema: ZodSchema) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return next(result.error);
    }
    req.body = result.data;
    next();
  };
}

export function validateQuery(schema: AnyZodObject) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      return next(result.error);
    }
    req.query = result.data as Request['query'];
    next();
  };
}

export function validateObjectIdParam(paramName = 'id') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const raw = req.params[paramName];
    if (!raw || !mongoose.Types.ObjectId.isValid(raw)) {
      return next(
        new AppError(`Invalid ${paramName} identifier`, 400, [
          { field: paramName, message: 'Must be a valid ObjectId' },
        ])
      );
    }
    next();
  };
}

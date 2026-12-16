import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env';
import { errorHandler, notFoundHandler } from './middleware/error.middleware';
import { apiRateLimiter } from './middleware/rateLimit.middleware';
import { sanitizeMongoOperators } from './middleware/sanitize.middleware';
import { apiV1Router } from './routes';
import { AppError } from './utils/AppError';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  const allowedOrigins = env.CLIENT_URL.split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  app.use(
    helmet({
      contentSecurityPolicy: false,
    })
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        const normalizedOrigin = origin.replace(/\/+$/, '');
        if (allowedOrigins.includes('*') || allowedOrigins.includes(normalizedOrigin)) {
          return callback(null, true);
        }
        return callback(new AppError('Origin not allowed by CORS', 403));
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(sanitizeMongoOperators);

  if (env.NODE_ENV !== 'test') {
    app.use(morgan(':method :url :status :response-time ms'));
  }

  app.get('/', (_req, res) => {
    res.json({
      success: true,
      message: 'MedCore HIMS API is running',
      data: {
        version: 'v1',
        health: '/api/v1/health',
        docs: '/api/v1/docs',
      },
    });
  });

  app.use('/api/v1', apiRateLimiter, apiV1Router);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

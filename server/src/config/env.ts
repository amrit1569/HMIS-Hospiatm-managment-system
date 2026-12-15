import dotenv from 'dotenv';
import path from 'path';
import { z } from 'zod';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters'),
  JWT_EXPIRES_IN: z.string().default('1d'),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  RATE_LIMIT_LOGIN_MAX: z.coerce.number().int().positive().default(50),
  SEED_ON_EMPTY: z.enum(['true', 'false']).optional().default('false'),
});

const parsed = envSchema.safeParse({
  NODE_ENV: process.env.NODE_ENV,
  PORT: process.env.PORT,
  MONGODB_URI:
    process.env.MONGODB_URI ||
    (process.env.NODE_ENV === 'test' ? 'mongodb://127.0.0.1:27017/hims_test_db' : undefined),
  JWT_SECRET:
    process.env.JWT_SECRET ||
    (process.env.NODE_ENV === 'test' ? 'hims_test_jwt_secret_key_for_vitest_only' : undefined),
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN,
  CLIENT_URL: process.env.CLIENT_URL,
  RATE_LIMIT_LOGIN_MAX: process.env.RATE_LIMIT_LOGIN_MAX,
  SEED_ON_EMPTY: process.env.SEED_ON_EMPTY,
});

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;

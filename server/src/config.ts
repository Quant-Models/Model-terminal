import { config as loadEnv } from 'dotenv';
import { z } from 'zod';

loadEnv();

const envSchema = z.object({
  PORT: z.coerce.number().default(8080),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),

  LSE_API_KEY: z.string().min(1, 'LSE API key required'),

  TURSO_DATABASE_URL: z.string().min(1, 'TURSO_DATABASE_URL required'),
  TURSO_AUTH_TOKEN: z.string().optional(),

  JWT_SECRET: z.string().min(8, 'JWT_SECRET must be at least 8 characters').default('dev-jwt-secret-change-in-production'),

  CORS_ORIGIN: z.string().default('http://localhost:5173'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;

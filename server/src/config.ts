import { config as loadEnv } from 'dotenv';
import { z } from 'zod';

loadEnv();

const envSchema = z.object({
  PORT: z.coerce.number().default(3001),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),

  LSE_API_KEY: z.string().optional(),

  // Local file DB fallback mirrors server/src/db.ts so the server boots with zero config.
  TURSO_DATABASE_URL: z.string().min(1).default('file:local.db'),
  TURSO_AUTH_TOKEN: z.string().optional(),

  JWT_SECRET: z.string().min(8, 'JWT_SECRET must be at least 8 characters').optional(),

  CORS_ORIGIN: z.string().default('http://localhost:5173,http://localhost:4173'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

/**
 * Production must never fall back to the committed dev secret — anyone with
 * repo access could forge session tokens. Throws so callers can fail fast.
 */
export function resolveJwtSecret(nodeEnv: string, provided?: string): string {
  if (nodeEnv === 'production' && !provided) {
    throw new Error('JWT_SECRET must be set when NODE_ENV=production');
  }
  return provided ?? 'dev-jwt-secret-change-in-production';
}

let jwtSecret: string;
try {
  jwtSecret = resolveJwtSecret(parsed.data.NODE_ENV, parsed.data.JWT_SECRET);
} catch (err) {
  console.error(`[Config] ${(err as Error).message}`);
  process.exit(1);
}

export const env = { ...parsed.data, JWT_SECRET: jwtSecret };

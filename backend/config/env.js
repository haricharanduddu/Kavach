import fs from 'fs';
import { z } from 'zod';

if (fs.existsSync('.env') && typeof process.loadEnvFile === 'function') {
  try {
    process.loadEnvFile('.env');
  } catch {}
}

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(8080),
  DEMO_MODE: z
    .string()
    .optional()
    .transform((v) => (v === undefined ? true : v.toLowerCase() !== 'false')),
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.string().min(1).default('gemini-2.5-flash'),
  GEMINI_RPM_CAP: z.coerce.number().int().min(1).max(1000).default(30),
  CORS_ORIGINS: z.string().optional().default('http://localhost:8080'),
  FIRESTORE_ENABLED: z
    .string()
    .optional()
    .transform((v) => v?.toLowerCase() === 'true'),
  SUPABASE_URL: z.string().optional().default(''),
  SUPABASE_KEY: z.string().optional().default(''),
  NODE_ENV: z.string().optional().default('development')
});

export function loadConfig(source = process.env) {
  const parsed = envSchema.parse(source);
  return {
    ...parsed,
    corsOrigins: parsed.CORS_ORIGINS.split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  };
}

export const config = loadConfig();

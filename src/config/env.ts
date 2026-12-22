import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  PORT: z.coerce.number().int().positive().default(5000),
  CLIENT_URL: z.url().default('http://localhost:3000'),
  MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//, 'must be a MongoDB connection string'),
  DB_NAME: z.string().min(1).default('caresync'),
  BETTER_AUTH_SECRET: z.string().min(32, 'must be at least 32 characters'),
  // The site users sign in on. Auth runs here but is reached through the client's /api proxy.
  BETTER_AUTH_URL: z.url().default('http://localhost:3000'),
  GOOGLE_CLIENT_ID: z.string().default(''),
  GOOGLE_CLIENT_SECRET: z.string().default(''),
  // SSLCommerz sandbox store. Payments are refused until both are set.
  SSLCZ_STORE_ID: z.string().default(''),
  SSLCZ_STORE_PASSWORD: z.string().default(''),
  // AI assistant (Google Gemini). Without a key the assistant answers 503 and the rest of the API works.
  GEMINI_API_KEY: z.string().default(''),
  GEMINI_MODEL: z.string().default('gemini-2.5-flash'),
  // Comma-separated models to try when the main one is busy.
  GEMINI_FALLBACK_MODELS: z.string().default('gemini-3.5-flash-lite,gemini-3.5-flash'),
  // ImgBB key for profile photo uploads. Without it users can still paste an image URL.
  IMGBB_API_KEY: z.string().default(''),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `  ${issue.path.join('.')}: ${issue.message}`)
    .join('\n');
  throw new Error(`Invalid environment variables. Check your .env file:\n${details}`);
}

export const env = parsed.data;

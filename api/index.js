import { createApp } from '../backend/app.js';

const corsOrigins = process.env.CORS_ORIGINS
  ? process.env.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean)
  : undefined;

const app = createApp({
  ...(corsOrigins ? { corsOrigins } : {})
});

export default app;

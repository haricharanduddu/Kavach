import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { config } from './config/env.js';
import { createApiRouter } from './routes/api.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp(options = {}) {
  const app = express();
  const frontendDir = path.resolve(__dirname, '../frontend');

  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:'],
          connectSrc: ["'self'", 'https://api.open-meteo.com', 'https://*.supabase.co'],
          fontSrc: ["'self'"],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"]
        }
      }
    })
  );

  const allowlist = options.corsOrigins || config.corsOrigins;
  app.use(
    cors((req, callback) => {
      const origin = req.header('Origin');
      if (!origin || allowlist.includes(origin) || allowlist.includes('*')) {
        return callback(null, { origin: true });
      }
      try {
        if (new URL(origin).host === req.get('host')) {
          return callback(null, { origin: true });
        }
      } catch {}
      return callback(new Error('CORS origin not allowed'));
    })
  );

  app.use(
    rateLimit({
      windowMs: 60 * 1000,
      max: 180,
      standardHeaders: true,
      legacyHeaders: false
    })
  );

  app.use(express.json({ limit: '2mb' }));

  app.get('/health', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      service: 'aegisrelief',
      uptimeSec: Math.round(process.uptime()),
      timestamp: new Date().toISOString()
    });
  });

  app.use('/api', createApiRouter(options));
  app.use(express.static(frontendDir));

  app.use((err, _req, res, _next) => {
    if (err.message === 'CORS origin not allowed') {
      return res.status(403).json({ error: 'CORS origin denied' });
    }
    return res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}

import { createApp } from './app.js';
import { config } from './config/env.js';
import { logger } from './utils/logger.js';

const app = createApp();
const server = app.listen(config.PORT, () => {
  logger.info('AegisRelief server listening', {
    port: config.PORT,
    demoMode: config.DEMO_MODE,
    model: config.GEMINI_MODEL
  });
});

function shutdown(signal) {
  logger.info('Graceful shutdown initiated', { signal });
  server.close(() => {
    logger.info('HTTP server closed');
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 8000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

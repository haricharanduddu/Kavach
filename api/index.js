import { createApp } from '../backend/app.js';

const app = createApp({
  corsOrigins: ['*']
});

export default app;

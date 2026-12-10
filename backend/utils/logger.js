/**
 * Structured JSON logger for Cloud Run observability.
 */
export function log(severity, message, meta = {}) {
  const entry = {
    severity: severity.toUpperCase(),
    message,
    timestamp: new Date().toISOString(),
    ...meta
  };
  const line = JSON.stringify(entry);
  if (severity === 'error') {
    console.error(line);
  } else {
    console.log(line);
  }
}

export const logger = {
  info: (msg, meta) => log('INFO', msg, meta),
  warn: (msg, meta) => log('WARNING', msg, meta),
  error: (msg, meta) => log('ERROR', msg, meta)
};

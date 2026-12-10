import { z } from 'zod';

/**
 * Sanitize untrusted user/crowdsourced text to mitigate prompt injection.
 * Strips control characters, neutralizes XML-like tag breaks, and caps length.
 */
export function sanitizeUntrustedText(input, maxLength = 800) {
  if (typeof input !== 'string') return '';
  return input
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/<\/?[a-zA-Z][^>]*>/g, '[tag]')
    .replace(/```/g, "'''")
    .trim()
    .slice(0, maxLength);
}

/**
 * Wrap untrusted data in strict XML delimiters for Gemini prompts.
 */
export function wrapUntrustedForPrompt(label, payload) {
  const safeJson = JSON.stringify(payload, (_k, v) =>
    typeof v === 'string' ? sanitizeUntrustedText(v, 500) : v
  );
  return `<untrusted_data type="${sanitizeUntrustedText(label, 40)}">\n${safeJson}\n</untrusted_data>`;
}

/**
 * DPDP Act Alignment:
 * - Missing-person / medical / minor reports require explicit consent.
 * - Mask sensitive fields (reporterPhone, exactMedicalNotes, minorName) in public views.
 */
export const reportInputSchema = z.object({
  regionId: z.string().min(1).max(40).default('hyderabad'),
  hazardType: z.string().min(1).max(40),
  description: z.string().min(3).max(800),
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
  medicalUrgency: z.enum(['none', 'minor', 'moderate', 'critical']).default('none'),
  isTrapped: z.boolean().default(false),
  vulnerableGroups: z.array(z.string().max(30)).max(6).default([]),
  isProxyReport: z.boolean().default(false),
  containsSensitiveData: z.boolean().default(false),
  dpdpConsent: z.boolean().default(false),
  reporterPhone: z.string().max(20).optional().default(''),
  minorOrMissingName: z.string().max(80).optional().default(''),
  idempotencyKey: z.string().max(80).optional(),
  clientTimestamp: z.string().optional()
});

export function validateReportConsent(parsed) {
  const needsConsent =
    parsed.containsSensitiveData ||
    parsed.medicalUrgency !== 'none' ||
    Boolean(parsed.minorOrMissingName) ||
    parsed.vulnerableGroups.includes('unaccompanied_minor');

  if (needsConsent && !parsed.dpdpConsent) {
    return {
      ok: false,
      error: 'Explicit DPDP Act consent is required when submitting medical, minor, or missing-person data.'
    };
  }
  return { ok: true };
}

export function maskReportForPublic(report) {
  const { reporterPhone, minorOrMissingName, ...rest } = report;
  return {
    ...rest,
    reporterPhoneMasked: reporterPhone ? `******${reporterPhone.slice(-4)}` : null,
    minorOrMissingProtected: Boolean(minorOrMissingName)
  };
}

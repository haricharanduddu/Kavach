import crypto from 'crypto';
import { z } from 'zod';

const TOKEN_SECRET =
  process.env.AUTH_SECRET ||
  (process.env.DEMO_MODE === 'false'
    ? crypto.randomBytes(32).toString('hex')
    : crypto.createHash('sha256').update('kavach-local-auth-secret').digest('hex'));

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required (at least 2 characters)').max(80),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{10,15}$/, 'Valid phone number (10-15 digits) is required'),
  email: z.string().trim().email('Valid email address is required').max(120),
  password: z.string().min(8, 'Password must be at least 8 characters').max(100),
  dpdpConsent: z.literal(true, {
    errorMap: () => ({ message: 'Privacy consent is required to create an account' })
  })
});

export const loginSchema = z.object({
  identifier: z.string().trim().min(3, 'Email or phone number is required').max(120),
  password: z.string().min(1, 'Password is required').max(100)
});

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, storedHash) {
  const [salt, originalHex] = String(storedHash || '').split(':');
  if (!salt || !originalHex) return false;
  const candidate = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (candidate.length !== original.length) return false;
  return crypto.timingSafeEqual(candidate, original);
}

export function signAuthToken(user) {
  const payload = {
    sub: user.id,
    name: user.fullName,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAuthToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', TOKEN_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload.sub || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export function maskEmail(email) {
  const [local, domain] = String(email || '').split('@');
  if (!local || !domain) return '***';
  return `${local.slice(0, 2)}***@${domain}`;
}

export function maskPhone(phone) {
  const digits = String(phone || '').replace(/\s+/g, '');
  return digits.length >= 4 ? `******${digits.slice(-4)}` : '****';
}

export function toPublicUser(user) {
  return {
    id: user.id,
    fullName: user.fullName,
    emailMasked: maskEmail(user.email),
    phoneMasked: maskPhone(user.phone),
    createdAt: user.createdAt
  };
}

import crypto from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { upsertUser } from './db.mjs';

const encoder = new TextEncoder();
const OWNER_EMAIL = (process.env.REELR_ADMIN_EMAIL || 'jidan72025@gmail.com').trim().toLowerCase();
const OWNER_PASSWORD = process.env.REELR_ADMIN_PASSWORD || 'jidan7135';
const OWNER_NAME = 'X iSTUDIO Owner';

function sessionSecret() {
  return encoder.encode(`reelr-owner-session::${process.env.SUPABASE_DB_URL || process.env.DATABASE_URL || 'local'}`);
}

export function ownerEmail() {
  return OWNER_EMAIL;
}

function signToken(payload, maxAgeSeconds) {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setIssuedAt(now)
    .setExpirationTime(`${maxAgeSeconds}s`)
    .sign(sessionSecret());
}

async function verifyToken(token) {
  try {
    const { payload } = await jwtVerify(token, sessionSecret(), { algorithms: ['HS256'] });
    if (payload.kind !== 'reelr-owner') return null;
    return payload;
  } catch {
    return null;
  }
}

export async function loginOwner(email, password) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const correct = cleanEmail === OWNER_EMAIL && String(password || '') === OWNER_PASSWORD;
  if (!correct) return null;
  const token = await signToken({ kind: 'reelr-owner', openId: 'owner', email: OWNER_EMAIL, name: OWNER_NAME }, 60 * 60 * 24 * 7);
  const user = { openId: 'owner', email: OWNER_EMAIL, name: OWNER_NAME };
  await upsertUser(user).catch(() => {});
  return { token, user: { ...user, isOwner: true } };
}

export async function authenticateRequest(req) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const payload = await verifyToken(authHeader.slice(7).trim());
  if (!payload) return null;
  const user = { openId: String(payload.openId || 'owner'), email: String(payload.email || OWNER_EMAIL), name: String(payload.name || OWNER_NAME) };
  await upsertUser(user).catch(() => {});
  return { ...user, isOwner: isOwner(user) };
}

export function isOwner(user) {
  return Boolean(user?.email && user.email.trim().toLowerCase() === OWNER_EMAIL);
}

export function requireAdmin(handler) {
  return async (req, res, next) => {
    try {
      const user = await authenticateRequest(req);
      if (!user) return res.status(401).json({ error: 'login_required' });
      if (!user.isOwner) return res.status(403).json({ error: `owner_only: sign in as ${OWNER_EMAIL}` });
      req.user = user;
      return handler(req, res, next);
    } catch (error) {
      return next(error);
    }
  };
}

export function requireTrustedOrigin(handler) {
  return (req, res, next) => {
    const origin = req.headers.origin;
    if (!origin) return res.status(403).json({ error: 'trusted_origin_required' });
    const host = req.get('host');
    try {
      if (new URL(origin).host !== host) {
        const forwarded = req.headers['x-forwarded-host'];
        const allowed = [process.env.MANUS_ADDON_PREVIEW_PUBLIC_ORIGIN, process.env.MANUS_ADDON_RUNTIME_PUBLIC_ORIGIN, forwarded ? `https://${forwarded}` : null].filter(Boolean);
        if (!allowed.some((candidate) => { try { return new URL(candidate).origin === origin; } catch { return false; } })) {
          return res.status(403).json({ error: 'trusted_origin_required' });
        }
      }
    } catch {
      return res.status(403).json({ error: 'trusted_origin_required' });
    }
    return handler(req, res, next);
  };
}

export function logout() {
  // Tokens are stateless and expire on their own; the client just discards it.
  return { ok: true };
}

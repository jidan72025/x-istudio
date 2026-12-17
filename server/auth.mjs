import crypto from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { upsertUser } from './db.mjs';

const APP_COOKIE = 'webdev_app_session';
const PREVIEW_COOKIE = 'reelr_preview_session';
const encoder = new TextEncoder();
const OWNER_EMAIL = (process.env.REELR_ADMIN_EMAIL || 'jidan72025@gmail.com').trim().toLowerCase();

function supabaseAuthBase() {
  if (!process.env.SUPABASE_URL) return null;
  return process.env.SUPABASE_URL.replace(/\/$/, '');
}

function hasPreviewAuth() {
  return !supabaseAuthBase();
}

function sessionSecret() {
  return encoder.encode(`reelr-preview-session::${process.env.SUPABASE_DB_URL || process.env.DATABASE_URL || 'local'}`);
}

function cookieValue(req, name) {
  const cookies = req.headers.cookie?.split(';').map((part) => part.trim()) || [];
  const entry = cookies.find((part) => part.startsWith(`${name}=`));
  return entry ? decodeURIComponent(entry.slice(name.length + 1)) : null;
}

function setCookie(res, name, value, options = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`, 'Path=/'];
  if (options.maxAge !== undefined) parts.push(`Max-Age=${options.maxAge}`);
  if (options.httpOnly !== false) parts.push('HttpOnly');
  parts.push(`SameSite=${options.sameSite || 'Lax'}`);
  if (options.secure !== false) parts.push('Secure');
  res.append('Set-Cookie', parts.join('; '));
}

function clearCookie(res, name) {
  setCookie(res, name, '', { maxAge: 0 });
}

async function userFromSupabaseToken(token) {
  const base = supabaseAuthBase();
  if (!base) return null;
  const response = await fetch(`${base}/auth/v1/user`, {
    headers: {
      Authorization: `Bearer ${token}`,
      apikey: process.env.SUPABASE_ANON_KEY || '',
    },
  });
  if (!response.ok) return null;
  const payload = await response.json();
  if (!payload.id || !payload.email) return null;
  return {
    openId: payload.id,
    email: payload.email,
    name: payload.user_metadata?.name || payload.user_metadata?.full_name || payload.email,
  };
}

function forwardedOrigin(req) {
  const forwardedHost = req.headers['x-forwarded-host'];
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  return forwardedHost && forwardedProto ? `${forwardedProto}://${forwardedHost.split(',')[0].trim()}` : null;
}

function allowedOrigins(req) {
  const values = [process.env.MANUS_ADDON_PREVIEW_PUBLIC_ORIGIN, process.env.MANUS_ADDON_RUNTIME_PUBLIC_ORIGIN, forwardedOrigin(req)];
  const host = req.get('host');
  if (host && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) values.push(`${req.protocol}://${host}`);
  return new Set(values.filter(Boolean).map((value) => { try { return new URL(value).origin; } catch { return null; } }).filter(Boolean));
}

export function requireTrustedOrigin(handler) {
  return (req, res, next) => {
    const origin = req.headers.origin;
    if (!origin) return res.status(403).json({ error: 'trusted_origin_required' });
    const allowed = allowedOrigins(req);
    if (!allowed.has(origin)) {
      const host = req.get('host');
      try { if (new URL(origin).host !== host) return res.status(403).json({ error: 'trusted_origin_required' }); } catch { return res.status(403).json({ error: 'trusted_origin_required' }); }
    }
    return handler(req, res, next);
  };
}

export function isOwner(user) {
  return Boolean(user?.email && user.email.trim().toLowerCase() === OWNER_EMAIL);
}

export async function createPreviewSessionCookie(res, user) {
  const now = Math.floor(Date.now() / 1000);
  const token = await new SignJWT({
    appId: 'reelr-preview',
    openId: user.openId,
    email: user.email,
    name: user.name,
    sessionKind: 'reelr-preview',
  }).setProtectedHeader({ alg: 'HS256', typ: 'JWT' }).setIssuedAt(now).setExpirationTime('7d').sign(sessionSecret());
  setCookie(res, PREVIEW_COOKIE, token, { maxAge: 60 * 60 * 24 * 7, secure: false });
}

export async function authenticateRequest(req) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    try {
      const user = await userFromSupabaseToken(authHeader.slice(7));
      if (user) {
        await upsertUser(user).catch(() => {});
        return { ...user, isOwner: isOwner(user) };
      }
    } catch {
      return null;
    }
    return null;
  }
  if (!hasPreviewAuth()) return null;
  const token = cookieValue(req, PREVIEW_COOKIE);
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, sessionSecret(), { algorithms: ['HS256'] });
    if (payload.appId !== 'reelr-preview' || payload.sessionKind !== 'reelr-preview') return null;
    const user = { openId: String(payload.openId || ''), email: String(payload.email || ''), name: String(payload.name || '') };
    if (!user.openId) return null;
    await upsertUser(user).catch(() => {});
    return { ...user, isOwner: isOwner(user) };
  } catch {
    return null;
  }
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

export async function beginPreviewSession(req, res) {
  const user = { openId: 'preview-owner', email: OWNER_EMAIL, name: 'Preview Owner' };
  await upsertUser(user).catch(() => {});
  await createPreviewSessionCookie(res, user);
  return user;
}

export function logout(req, res) {
  clearCookie(res, PREVIEW_COOKIE);
  clearCookie(res, APP_COOKIE);
  return res.status(204).end();
}

export function ownerEmail() {
  return OWNER_EMAIL;
}

export function sessionCookieName() {
  return PREVIEW_COOKIE;
}

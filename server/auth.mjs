import crypto from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { upsertUser } from './db.mjs';

const APP_COOKIE = 'webdev_app_session';
const STATE_COOKIE = 'reelr_oauth_state';
const encoder = new TextEncoder();

function hasManusAuth() {
  return Boolean(process.env.MANUS_JWT_SECRET && process.env.MANUS_OAUTH_API_URL && process.env.MANUS_OAUTH_PORTAL_URL && process.env.MANUS_PROJECT_ID);
}

function sessionSecret() {
  if (process.env.MANUS_JWT_SECRET) return encoder.encode(process.env.MANUS_JWT_SECRET);
  // Preview fallback: derive a stable secret from the database URL so sessions
  // survive restarts without storing anything new.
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
  parts.push(`SameSite=${options.sameSite || 'None'}`);
  if (options.secure !== false) parts.push('Secure');
  res.append('Set-Cookie', parts.join('; '));
}

function clearCookie(res, name) {
  setCookie(res, name, '', { maxAge: 0 });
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

function publicOrigin(req, suppliedOrigin) {
  try {
    const url = new URL(suppliedOrigin || req.headers.origin || `${req.protocol}://${req.get('host')}`);
    if (!allowedOrigins(req).has(url.origin)) return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function requireTrustedOrigin(handler) {
  return (req, res, next) => {
    const origin = req.headers.origin;
    // In preview without the Manus platform, the origin allowlist has no entries;
    // fall back to same-origin checks so admin actions still work.
    if (!origin) return res.status(403).json({ error: 'trusted_origin_required' });
    const allowed = allowedOrigins(req);
    if (!allowed.has(origin)) {
      if (hasManusAuth() || allowed.size > 0) return res.status(403).json({ error: 'trusted_origin_required' });
      const host = req.get('host');
      try { if (new URL(origin).host !== host) return res.status(403).json({ error: 'trusted_origin_required' }); } catch { return res.status(403).json({ error: 'trusted_origin_required' }); }
    }
    return handler(req, res, next);
  };
}

function encodeState(state) {
  return Buffer.from(JSON.stringify(state)).toString('base64url');
}

function decodeState(value) {
  return JSON.parse(Buffer.from(value, 'base64url').toString('utf8'));
}

async function exchangeCode(code, redirectUri) {
  const url = `${process.env.MANUS_OAUTH_API_URL.replace(/\/$/, '')}/webdev.v1.WebDevAuthPublicService/ExchangeToken`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ clientId: process.env.MANUS_PROJECT_ID, grantType: 'authorization_code', code, redirectUri }),
  });
  if (!response.ok) throw new Error(`OAuth token exchange failed (${response.status})`);
  return response.json();
}

async function getUserInfo(accessToken) {
  const url = `${process.env.MANUS_OAUTH_API_URL.replace(/\/$/, '')}/webdev.v1.WebDevAuthPublicService/GetUserInfo`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ accessToken }),
  });
  if (!response.ok) throw new Error(`OAuth identity lookup failed (${response.status})`);
  const payload = await response.json();
  return { openId: payload.openId, email: payload.email || '', name: payload.name || payload.email || 'X iSTUDIO viewer' };
}

async function getUserInfoWithJwt(jwtToken) {
  const url = `${process.env.MANUS_OAUTH_API_URL.replace(/\/$/, '')}/webdev.v1.WebDevAuthPublicService/GetUserInfoWithJwt`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jwtToken, projectId: process.env.MANUS_PROJECT_ID }),
  });
  if (!response.ok) throw new Error(`Gateway identity lookup failed (${response.status})`);
  const payload = await response.json();
  return { openId: payload.openId, email: payload.email || '', name: payload.name || payload.email || 'X iSTUDIO viewer' };
}

export function isOwner(user) {
  const configured = (process.env.REELR_ADMIN_EMAIL || '').trim().toLowerCase();
  if (configured && user?.email && user.email.trim().toLowerCase() === configured) return true;
  // Preview fallback: without the Manus platform there is no owner allowlist,
  // so any signed-in local preview session is treated as the owner.
  if (!hasManusAuth() && user?.openId === 'preview-owner') return true;
  return false;
}

export async function createSessionCookie(res, user, secure = true) {
  const now = Math.floor(Date.now() / 1000);
  const token = await new SignJWT({
    appId: process.env.MANUS_PROJECT_ID || 'reelr-preview',
    openId: user.openId,
    email: user.email,
    name: user.name,
    sessionKind: 'reelr',
  }).setProtectedHeader({ alg: 'HS256', typ: 'JWT' }).setIssuedAt(now).setExpirationTime('30d').sign(sessionSecret());
  setCookie(res, APP_COOKIE, token, { maxAge: 60 * 60 * 24 * 30, secure, sameSite: 'Lax' });
}

export async function authenticateRequest(req) {
  const token = cookieValue(req, APP_COOKIE);
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, sessionSecret(), { algorithms: ['HS256'] });
    if (payload.appId && payload.appId !== (process.env.MANUS_PROJECT_ID || 'reelr-preview')) return null;
    let user = { openId: String(payload.openId || payload.sub || ''), email: String(payload.email || ''), name: String(payload.name || payload.email || 'X iSTUDIO viewer') };
    if (!user.openId || !user.email) {
      if (hasManusAuth()) user = await getUserInfoWithJwt(token);
      else return null;
    }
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
      if (!user.isOwner) return res.status(403).json({ error: 'owner_only' });
      req.user = user;
      return handler(req, res, next);
    } catch (error) {
      return next(error);
    }
  };
}

export async function beginLogin(req, res) {
  if (!hasManusAuth()) return res.status(503).send('Sign-in is provided by the Manus platform, which is not configured in this preview. Admin features run in preview mode without sign-in.');
  const origin = publicOrigin(req, req.query.origin);
  if (!origin) return res.status(400).send('A valid browser origin is required.');
  const redirectUri = `${origin}/api/oauth/callback`;
  const nonce = crypto.randomBytes(24).toString('hex');
  const state = encodeState({ redirectUri, nonce });
  setCookie(res, STATE_COOKIE, `${nonce}.${redirectUri}`, { maxAge: 600, secure: origin.startsWith('https:') });
  const portal = new URL(`${process.env.MANUS_OAUTH_PORTAL_URL.replace(/\/$/, '')}/app-auth`);
  portal.searchParams.set('appId', process.env.MANUS_PROJECT_ID);
  portal.searchParams.set('redirectUri', redirectUri);
  portal.searchParams.set('state', state);
  portal.searchParams.set('responseType', 'code');
  return res.redirect(portal.toString());
}

export async function completeLogin(req, res) {
  if (!hasManusAuth()) return res.status(503).send('Login is unavailable in this preview.');
  const incomingState = req.query.state;
  const code = req.query.code;
  const storedState = cookieValue(req, STATE_COOKIE);
  if (!incomingState || !code || !storedState) return res.status(400).send('Login could not be verified. Please try again.');
  let state;
  try { state = decodeState(incomingState); } catch { return res.status(400).send('Login state is invalid.'); }
  if (storedState !== `${state.nonce}.${state.redirectUri}`) return res.status(400).send('Login state expired or did not match.');
  const token = await exchangeCode(code, state.redirectUri);
  const user = await getUserInfo(token.accessToken);
  await upsertUser(user);
  await createSessionCookie(res, user, state.redirectUri.startsWith('https:'));
  clearCookie(res, STATE_COOKIE);
  return res.redirect(isOwner(user) ? '/admin' : '/');
}

// Preview-only convenience: grants the visitor a local owner session so the
// admin studio and upload flow are testable without the Manus OAuth platform.
export function beginPreviewSession(req, res) {
  const user = { openId: 'preview-owner', email: 'owner@preview.local', name: 'Preview Owner' };
  upsertUser(user).catch(() => {});
  return createSessionCookie(res, user, false).then(() => user);
}

export function logout(req, res) {
  clearCookie(res, APP_COOKIE);
  return res.status(204).end();
}

export function sessionCookieName() {
  return APP_COOKIE;
}

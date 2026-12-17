import express from 'express';
import { createServer as createViteServer } from 'vite';
import { createServer as createHttpServer } from 'node:http';
import { Readable } from 'node:stream';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { authenticateRequest, logout, requireAdmin, requireTrustedOrigin, isOwner, beginPreviewSession, ownerEmail, createPreviewSessionCookie } from './auth.mjs';
import { initDatabase, insertVideo, listVideos, readSettings, createUploadIntent as recordUploadIntent, consumeUploadIntent, writeSettings, defaultSettings } from './db.mjs';
import { createUploadIntent, verifyObject, rememberUploadToken, takeUploadToken, storagePublicUrl, storageAvailable } from './storage.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const port = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';
const app = express();
const httpServer = createHttpServer(app);
const supportedVideoTypes = new Set(['video/mp4', 'video/webm', 'video/ogg', 'video/quicktime', 'video/x-msvideo', 'video/x-matroska']);

function fallbackSettingsResponse() {
  return { ...defaultSettings };
}

app.disable('x-powered-by');
app.use(express.json({ limit: '2mb' }));
app.get('/_app/health', (_req, res) => res.status(200).json({ ok: true, service: 'reelr' }));

let dbReady = false;
try {
  await initDatabase();
  dbReady = true;
} catch (error) {
  console.error('[reelr] database unavailable, running in preview mode:', error?.message || error);
}

function requireDb(handler) {
  return async (req, res, next) => {
    if (!dbReady) return res.status(503).json({ error: 'database_not_configured' });
    return handler(req, res, next);
  };
}

app.get('/api/settings', async (_req, res, next) => {
  try { return res.json(dbReady ? await readSettings() : fallbackSettingsResponse()); } catch (error) { return next(error); }
});

app.get('/api/videos', async (_req, res, next) => {
  try { return res.json(dbReady ? await listVideos() : []); } catch (error) { return next(error); }
});

app.get('/api/auth/session', async (req, res, next) => {
  try {
    let user = await authenticateRequest(req);
    if (!user) {
      // Accept Supabase session tokens passed via cookie (set by the client
      // after supabase.auth.signInWithPassword / signInWithOAuth).
      const token = cookieValue(req, 'reelr_sb_session');
      if (token) {
        try {
          const base = process.env.SUPABASE_URL?.replace(/\/$/, '');
          const response = await fetch(`${base}/auth/v1/user`, { headers: { Authorization: `Bearer ${token}`, apikey: process.env.SUPABASE_ANON_KEY || '' } });
          if (response.ok) {
            const payload = await response.json();
            if (payload.id && payload.email) {
              user = { openId: payload.id, email: payload.email, name: payload.user_metadata?.name || payload.user_metadata?.full_name || payload.email, isOwner: isOwner({ email: payload.email }) };
              await upsertUser(user).catch(() => {});
            }
          }
        } catch {}
      }
    }
    return res.json({ user: user ? { openId: user.openId, email: user.email, name: user.name, isOwner: isOwner(user) } : null, ownerEmail: ownerEmail() });
  } catch (error) { return next(error); }
});

// Real owner authentication: Supabase email/password sign-up restricted to the
// owner Gmail, plus Google OAuth handled client-side via supabase-js.
app.post('/api/auth/owner-signup', async (req, res, next) => {
  try {
    const base = process.env.SUPABASE_URL?.replace(/\/$/, '');
    if (!base) return res.status(503).json({ error: 'auth_not_configured' });
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ error: 'email_and_password_required' });
    if (String(email).trim().toLowerCase() !== ownerEmail()) return res.status(403).json({ error: `only_the_owner_account_may_sign_up (${ownerEmail()})` });
    if (String(password).length < 6) return res.status(400).json({ error: 'password_min_6_characters' });
    const response = await fetch(`${base}/auth/v1/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: process.env.SUPABASE_ANON_KEY || '' },
      body: JSON.stringify({ email: String(email).trim(), password }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (payload.msg === 'User already registered' || /already registered/i.test(payload.msg || '')) {
        return res.status(409).json({ error: 'owner_account_exists', message: 'Owner account already exists. Please sign in instead.' });
      }
      return res.status(response.status).json({ error: payload.msg || payload.error_description || payload.error || 'signup_failed' });
    }
    return res.status(201).json({ ok: true, needsEmailConfirmation: !payload.access_token });
  } catch (error) { return next(error); }
});

// Preview-only local owner session used when Supabase Auth is unreachable.
app.get('/api/auth/preview-session', async (req, res, next) => {
  try {
    const user = await beginPreviewSession(req, res);
    return res.json({ user: { ...user, isOwner: isOwner(user) } });
  } catch (error) { return next(error); }
});
// Preview fallback so the owner studio is usable without the Manus platform.
app.get('/api/auth/preview-session', async (req, res, next) => {
  try {
    if (process.env.MANUS_JWT_SECRET && process.env.MANUS_OAUTH_API_URL) return res.status(503).json({ error: 'use_supabase_auth' });
    const user = await beginPreviewSession(req, res);
    return res.json({ user: { ...user, isOwner: isOwner(user) } });
  } catch (error) { return next(error); }
});
app.post('/api/auth/logout', requireTrustedOrigin(logout));

function cookieValue(req, name) {
  const cookies = req.headers.cookie?.split(';').map((part) => part.trim()) || [];
  const entry = cookies.find((part) => part.startsWith(`${name}=`));
  return entry ? decodeURIComponent(entry.slice(name.length + 1)) : null;
}

app.put('/api/settings', requireTrustedOrigin(requireDb(requireAdmin(async (req, res, next) => {
  try {
    const patch = { ...(req.body || {}) };
    const logoIntentId = patch.logoIntentId;
    delete patch.logoIntentId;
    const storageMarker = '/storage/v1/object/public/';
    let logoAssetPath = null;
    if (patch.logoUrl?.startsWith('/manus-storage/public/reelr/logos/')) logoAssetPath = patch.logoUrl.slice('/manus-storage/'.length);
    else if (patch.logoUrl?.includes(storageMarker)) {
      const candidate = patch.logoUrl.slice(patch.logoUrl.indexOf(storageMarker) + storageMarker.length);
      if (candidate.startsWith('reelr-logos/')) logoAssetPath = candidate;
    }
    if (logoAssetPath) {
      if (!logoIntentId) return res.status(400).json({ error: 'logo_upload_intent_required' });
      const intent = await consumeUploadIntent({ id: logoIntentId, ownerOpenId: req.user.openId, kind: 'logo', assetPath: logoAssetPath });
      if (!intent) return res.status(400).json({ error: 'invalid_logo_upload_intent' });
      await verifyObject(logoAssetPath);
    }
    return res.json(await writeSettings(patch));
  } catch (error) { return next(error); }
}))));

app.post('/api/uploads/presign', requireTrustedOrigin(requireDb(requireAdmin(async (req, res, next) => {
  try {
    const { kind, filename, contentType, size } = req.body || {};
    const safeSize = Number(size || 0);
    if (!['video', 'thumbnail', 'logo'].includes(kind)) return res.status(400).json({ error: 'invalid_upload_kind' });
    if (!filename || !contentType || !Number.isFinite(safeSize) || safeSize <= 0) return res.status(400).json({ error: 'invalid_upload_metadata' });
    if (kind === 'video' && (!supportedVideoTypes.has(contentType) || safeSize > 2_000_000_000)) return res.status(400).json({ error: 'video_must_be_mp4_mkv_mov_or_avi_under_2gb' });
    if (kind === 'thumbnail' && (!contentType.startsWith('image/') || safeSize > 8_000_000)) return res.status(400).json({ error: 'thumbnail_must_be_under_8mb' });
    if (kind === 'logo' && (!contentType.startsWith('image/') || safeSize > 8_000_000)) return res.status(400).json({ error: 'logo_must_be_under_8mb' });
    const intent = await createUploadIntent({ ownerOpenId: req.user.openId, kind, filename, contentType, size: safeSize });
    const intentId = await recordUploadIntent({ ownerOpenId: req.user.openId, kind, assetPath: intent.assetPath, contentType, fileSize: safeSize });
    rememberUploadToken(intent.intentId, { assetPath: intent.assetPath, contentType, kind });
    return res.json({ ...intent, intentId });
  } catch (error) { return next(error); }
}))));

app.post('/api/videos', requireTrustedOrigin(requireDb(requireAdmin(async (req, res, next) => {
  try {
    const { title, description = '', category = 'New & Noted', durationSeconds = 0, quality = 'Auto', visibility = 'Public', allowComments = true, videoPath, thumbnailPath, videoIntentId, thumbnailIntentId } = req.body || {};
    if (!title || title.length > 255) return res.status(400).json({ error: 'title_required' });
    if (!videoPath?.startsWith('reelr-videos/public/reelr/videos/') || !thumbnailPath?.startsWith('reelr-thumbnails/public/reelr/thumbnails/') || !videoIntentId || !thumbnailIntentId) return res.status(400).json({ error: 'upload_intents_required' });
    const duration = Number(durationSeconds);
    if (!Number.isFinite(duration) || duration < 0) return res.status(400).json({ error: 'invalid_duration: video duration must be a finite non-negative number' });
    const videoIntent = await consumeUploadIntent({ id: videoIntentId, ownerOpenId: req.user.openId, kind: 'video', assetPath: videoPath });
    const thumbnailIntent = await consumeUploadIntent({ id: thumbnailIntentId, ownerOpenId: req.user.openId, kind: 'thumbnail', assetPath: thumbnailPath });
    if (!videoIntent || !thumbnailIntent) return res.status(400).json({ error: 'invalid_or_expired_upload_intent' });
    if (!supportedVideoTypes.has(videoIntent.content_type)) return res.status(400).json({ error: 'unsupported_video_type' });
    await verifyObject(videoIntent.asset_path);
    await verifyObject(thumbnailIntent.asset_path);
    const video = await insertVideo({ title: title.trim(), description: String(description).slice(0, 5000), category: String(category).slice(0, 80), durationSeconds: duration, videoPath: videoIntent.asset_path, thumbnailPath: thumbnailIntent.asset_path, mimeType: videoIntent.content_type, fileSize: Number(videoIntent.file_size), quality, visibility, allowComments }, req.user.openId);
    return res.status(201).json(video);
  } catch (error) { return next(error); }
}))));

// Direct upload pass-through: the browser PUTs the file here and the server
// streams it into the Supabase Storage bucket (avoids exposing admin keys).
app.put('/api/uploads/put/:token', requireAdmin(async (req, res, next) => {
  try {
    const meta = takeUploadToken(req.params.token);
    if (!meta) return res.status(400).json({ error: 'unknown_or_expired_upload_token' });
    if (!storageAvailable()) return res.status(503).json({ error: 'storage_not_configured' });
    const slash = meta.assetPath.indexOf('/');
    const bucket = meta.assetPath.slice(0, slash);
    const objectPath = meta.assetPath.slice(slash + 1);
    const url = `${process.env.SUPABASE_URL.replace(/\/$/, '')}/storage/v1/object/${bucket}/${objectPath}`;
    const upstream = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY}`,
        'Content-Type': meta.contentType,
        'x-upsert': 'true',
      },
      body: req,
      duplex: 'half',
    });
    const body = await upstream.json().catch(() => ({}));
    if (!upstream.ok) return res.status(upstream.status).json({ error: body.error || body.message || 'storage_upload_failed' });
    return res.status(200).json({ ok: true, assetUrl: storagePublicUrl(meta.assetPath) });
  } catch (error) { return next(error); }
}));

// Fallback media proxy used only when SUPABASE_URL is unavailable.
app.get('/api/media/*splat', async (req, res, next) => {
  try {
    const assetPath = req.path.replace(/^\/api\/media\//, '');
    const upstream = await fetch(storagePublicUrl(assetPath), { headers: { Range: req.headers.range || '' } });
    if (!upstream.ok || !upstream.body) return res.status(upstream.status).json({ error: 'asset_not_found' });
    for (const name of ['content-type', 'content-length', 'content-range', 'accept-ranges', 'etag']) {
      const value = upstream.headers.get(name);
      if (value) res.setHeader(name, value);
    }
    return Readable.fromWeb(upstream.body).pipe(res);
  } catch (error) { return next(error); }
});

app.get('/api/admin/videos', requireDb(requireAdmin(async (_req, res, next) => {
  try { return res.json(await listVideos({ includeUnpublished: true })); } catch (error) { return next(error); }
})));

if (isProduction) {
  app.use(express.static(path.join(rootDir, 'dist')));
  app.use((req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/manus-storage/')) return next();
    return res.sendFile(path.join(rootDir, 'dist', 'index.html'));
  });
} else {
  const vite = await createViteServer({ root: rootDir, server: { middlewareMode: true, host: '0.0.0.0', hmr: { server: httpServer } }, appType: 'spa' });
  app.use(vite.middlewares);
}

app.use((error, _req, res, _next) => {
  console.error('[reelr]', error?.message || error);
  if (res.headersSent) return;
  return res.status(500).json({ error: error?.message || 'server_error' });
});

httpServer.listen(port, '0.0.0.0', () => {
  console.log(`[reelr] server listening on ${port} (${isProduction ? 'production' : 'development'})`);
});

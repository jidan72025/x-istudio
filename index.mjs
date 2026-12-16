import express from 'express';
import { createServer as createViteServer } from 'vite';
import { createServer as createHttpServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { beginLogin, completeLogin, authenticateRequest, logout, requireAdmin, requireTrustedOrigin, isOwner } from './auth.mjs';
import { initDatabase, insertVideo, listVideos, readSettings, createUploadIntent as recordUploadIntent, consumeUploadIntent, writeSettings } from './db.mjs';
import { createUploadIntent, verifyObject } from './storage.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const port = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';
const app = express();
const httpServer = createHttpServer(app);
const supportedVideoTypes = new Set(['video/mp4', 'video/webm', 'video/ogg', 'video/quicktime', 'video/x-msvideo', 'video/x-matroska']);

app.disable('x-powered-by');
app.use(express.json({ limit: '2mb' }));
app.get('/_app/health', (_req, res) => res.status(200).json({ ok: true, service: 'reelr' }));

await initDatabase();

app.get('/api/settings', async (_req, res, next) => {
  try { return res.json(await readSettings()); } catch (error) { return next(error); }
});

app.get('/api/videos', async (_req, res, next) => {
  try { return res.json(await listVideos()); } catch (error) { return next(error); }
});

app.get('/api/auth/session', async (req, res, next) => {
  try {
    const user = await authenticateRequest(req);
    return res.json({ user: user ? { openId: user.openId, email: user.email, name: user.name, isOwner: isOwner(user) } : null });
  } catch (error) { return next(error); }
});

app.get('/api/auth/login', beginLogin);
app.get('/api/oauth/callback', async (req, res, next) => {
  try { return await completeLogin(req, res); } catch (error) { return next(error); }
});
app.post('/api/auth/logout', requireTrustedOrigin(logout));

app.put('/api/settings', requireTrustedOrigin(requireAdmin(async (req, res, next) => {
  try {
    const patch = { ...(req.body || {}) };
    const logoIntentId = patch.logoIntentId;
    delete patch.logoIntentId;
    if (patch.logoUrl?.startsWith('/manus-storage/public/reelr/logos/')) {
      if (!logoIntentId) return res.status(400).json({ error: 'logo_upload_intent_required' });
      const assetPath = patch.logoUrl.slice('/manus-storage/'.length);
      const intent = await consumeUploadIntent({ id: logoIntentId, ownerOpenId: req.user.openId, kind: 'logo', assetPath });
      if (!intent) return res.status(400).json({ error: 'invalid_logo_upload_intent' });
      await verifyObject(assetPath);
    }
    return res.json(await writeSettings(patch));
  } catch (error) { return next(error); }
})));

app.post('/api/uploads/presign', requireTrustedOrigin(requireAdmin(async (req, res, next) => {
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
    return res.json({ ...intent, intentId });
  } catch (error) { return next(error); }
})));

app.post('/api/videos', requireTrustedOrigin(requireAdmin(async (req, res, next) => {
  try {
    const { title, description = '', category = 'New & Noted', durationSeconds = 0, quality = 'Auto', visibility = 'Public', allowComments = true, videoPath, thumbnailPath, videoIntentId, thumbnailIntentId } = req.body || {};
    if (!title || title.length > 255) return res.status(400).json({ error: 'title_required' });
    if (!videoPath?.startsWith('public/reelr/videos/') || !thumbnailPath?.startsWith('public/reelr/thumbnails/') || !videoIntentId || !thumbnailIntentId) return res.status(400).json({ error: 'upload_intents_required' });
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
})));

app.get('/api/admin/videos', requireAdmin(async (_req, res, next) => {
  try { return res.json(await listVideos({ includeUnpublished: true })); } catch (error) { return next(error); }
}));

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

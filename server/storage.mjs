import crypto from 'node:crypto';

const BUCKETS = { video: 'reelr-videos', thumbnail: 'reelr-thumbnails', logo: 'reelr-logos' };

function storageAdminKey() {
  return process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
}

export function storageAvailable() {
  return Boolean(process.env.SUPABASE_URL && storageAdminKey());
}

export async function createUploadIntent({ ownerOpenId, kind, filename, contentType, size }) {
  const bucket = BUCKETS[kind] || BUCKETS.video;
  const safeKind = kind === 'thumbnail' ? 'thumbnails' : kind === 'logo' ? 'logos' : 'videos';
  const cleanName = String(filename || 'asset').toLowerCase().replace(/[^a-z0-9._-]+/g, '-').slice(-80) || 'asset';
  const extension = cleanName.includes('.') ? cleanName.split('.').pop() : kind === 'thumbnail' ? 'jpg' : 'bin';
  const safeOwner = String(ownerOpenId || 'owner').replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 80) || 'owner';
  const random = crypto.randomBytes(16).toString('hex');
  const objectPath = `public/reelr/${safeKind}/${safeOwner}/${random}-${cleanName.replace(/\.[^.]+$/, '')}.${extension}`;
  const assetPath = `${bucket}/${objectPath}`;
  const token = crypto.randomBytes(24).toString('base64url');
  return {
    intentId: token,
    uploadUrl: `/api/uploads/put/${encodeURIComponent(token)}`,
    assetPath,
    assetUrl: storagePublicUrl(assetPath),
    contentType,
    size,
  };
}

export function storagePublicUrl(assetPath) {
  const base = process.env.SUPABASE_URL;
  if (!base) return `/api/media/${assetPath}`;
  return `${base.replace(/\/$/, '')}/storage/v1/object/public/${assetPath}`;
}

// Pending direct-to-bucket uploads are kept in memory only while the browser
// streams the bytes through the dev proxy; the intent row in Postgres is the
// durable record.
const pendingTokens = new Map();

export function rememberUploadToken(token, meta) {
  pendingTokens.set(token, { ...meta, createdAt: Date.now() });
  if (pendingTokens.size > 50) {
    const cutoff = Date.now() - 2 * 60 * 60 * 1000;
    for (const [key, value] of pendingTokens) {
      if (value.createdAt < cutoff) pendingTokens.delete(key);
    }
  }
}

export function takeUploadToken(token) {
  const meta = pendingTokens.get(token) || null;
  pendingTokens.delete(token);
  return meta;
}

export async function verifyObject(assetPath) {
  const url = storagePublicUrl(assetPath);
  const response = await fetch(url, { headers: { Range: 'bytes=0-0' } });
  if (!response.ok && response.status !== 206) throw new Error('Uploaded object could not be verified');
  await response.body?.cancel();
}

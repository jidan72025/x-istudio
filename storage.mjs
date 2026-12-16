import crypto from 'node:crypto';

function runtimeApiUrl(path) {
  return `${process.env.MANUS_API_URL.replace(/\/$/, '')}${path}`;
}

async function requestPresign(path, method) {
  const response = await fetch(runtimeApiUrl(`/v1/storage/presign/${method}?path=${encodeURIComponent(path)}`), {
    headers: { Authorization: `Bearer ${process.env.MANUS_API_KEY}` },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || !body.url) throw new Error(body.error || `Storage presign failed (${response.status})`);
  return body.url;
}

export async function createUploadIntent({ ownerOpenId, kind, filename, contentType, size }) {
  const safeKind = kind === 'thumbnail' ? 'thumbnails' : kind === 'logo' ? 'logos' : 'videos';
  const cleanName = String(filename || 'asset').toLowerCase().replace(/[^a-z0-9._-]+/g, '-').slice(-80) || 'asset';
  const extension = cleanName.includes('.') ? cleanName.split('.').pop() : kind === 'thumbnail' ? 'jpg' : 'bin';
  const safeOwner = String(ownerOpenId || 'owner').replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 80) || 'owner';
  const random = crypto.randomBytes(16).toString('hex');
  const path = `public/reelr/${safeKind}/${safeOwner}/${random}-${cleanName.replace(/\.[^.]+$/, '')}.${extension}`;
  const uploadUrl = await requestPresign(path, 'put');
  return { intentId: crypto.randomUUID(), uploadUrl, assetPath: path, assetUrl: `/manus-storage/${path}`, contentType, size };
}

export async function verifyObject(path) {
  const downloadUrl = await requestPresign(path, 'get');
  const response = await fetch(downloadUrl, { headers: { Range: 'bytes=0-0' } });
  if (!response.ok && response.status !== 206) throw new Error('Uploaded object could not be verified');
  await response.body?.cancel();
}

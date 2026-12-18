import pg from 'pg';
import crypto from 'node:crypto';

const { Pool } = pg;

let pool;

export function getPool() {
  if (!pool) {
    const connectionString = process.env.SUPABASE_DB_URL || process.env.DATABASE_URL;
    if (!connectionString) throw new Error('SUPABASE_DB_URL is not configured');
    pool = new Pool({
      connectionString,
      max: 8,
      idleTimeoutMillis: 240000,
      connectionTimeoutMillis: 10000,
    });
    pool.on('error', (error) => {
      console.error('[reelr] idle database connection error:', error?.message || error);
    });
  }
  return pool;
}
export const defaultSettings = {
  siteName: 'X iSTUDIO',
  topline: 'X iSTUDIO / EDITION 04',
  topNote: 'Made for curious minds',
  heroKicker: 'Featured reel / 08 min',
  heroTitle: 'Take the\\nlong way home.',
  heroDescription: 'Three strangers. One mountain road. A reminder that the best stories rarely take the shortest route.',
  heroPrimaryCta: 'Watch the film',
  heroSecondaryCta: 'My list',
  browseLabel: 'Browse the feeling',
  gridEyebrow: 'A little signal in the noise',
  gridTitle: 'Worth pressing play',
  collectionEyebrow: 'A collection by X iSTUDIO editors',
  collectionTitle: 'Small films.\\nBig afterthoughts.',
  collectionBody: 'Seven short pieces for when you want to feel somewhere else for a while. Press play, make a cup of something warm, and let the algorithm take the evening off.',
  creatorEyebrow: 'Follow the thread',
  creatorTitle: 'Creators worth\\nkeeping up with.',
  newsletterTitle: 'Good things to watch,\\nonce a week.',
  newsletterBody: 'A low-volume letter from the editors. New films, new ideas, and no filler.',
  footerTagline: 'Films for the in-between moments.',
  logoUrl: 'https://i.ibb.co.com/svPt8d3B/Gemini-Generated-Image-f86cyif86cyif86c.jpg',
  categories: JSON.stringify(['Music', 'Gaming', 'Comedy', 'Sports', 'Technology', 'Movie', 'Anime']),
};

export async function initDatabase() {
  const db = getPool();
  // Tables are created by the Supabase migration; seed any missing settings keys.
  const { rows: existing } = await db.query('SELECT setting_key FROM reelr_settings');
  const existingKeys = new Set(existing.map((row) => row.setting_key));
  for (const [key, value] of Object.entries(defaultSettings)) {
    if (!existingKeys.has(key)) {
      await db.query('INSERT INTO reelr_settings (setting_key, setting_value) VALUES ($1, $2) ON CONFLICT (setting_key) DO NOTHING', [key, value]);
    }
  }
}

export async function upsertUser(user) {
  await getPool().query(
    `INSERT INTO reelr_users (open_id, email, name, last_seen_at) VALUES ($1, $2, $3, now())
     ON CONFLICT (open_id) DO UPDATE SET email = EXCLUDED.email, name = EXCLUDED.name, last_seen_at = now()`,
    [user.openId, user.email || '', user.name || user.email || 'X iSTUDIO viewer'],
  );
}

export async function readSettings() {
  const { rows } = await getPool().query('SELECT setting_key, setting_value FROM reelr_settings');
  const settings = { ...defaultSettings };
  for (const row of rows) settings[row.setting_key] = row.setting_value;
  return settings;
}

export async function writeSettings(patch) {
  const allowed = new Set(Object.keys(defaultSettings));
  const entries = Object.entries(patch).filter(([key, value]) => allowed.has(key) && typeof value === 'string');
  for (const [key, value] of entries) {
    await getPool().query(
      `INSERT INTO reelr_settings (setting_key, setting_value, updated_at) VALUES ($1, $2, now())
       ON CONFLICT (setting_key) DO UPDATE SET setting_value = EXCLUDED.setting_value, updated_at = now()`,
      [key, value.slice(0, 20000)],
    );
  }
  return readSettings();
}

export async function createUploadIntent(input) {
  const id = crypto.randomUUID();
  await getPool().query(
    `INSERT INTO reelr_upload_intents (id, owner_open_id, kind, asset_path, content_type, file_size)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [id, input.ownerOpenId, input.kind, input.assetPath, input.contentType, input.fileSize],
  );
  return id;
}

export async function consumeUploadIntent({ id, ownerOpenId, kind, assetPath }) {
  const db = getPool();
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `SELECT * FROM reelr_upload_intents
       WHERE id = $1 AND owner_open_id = $2 AND kind = $3 AND asset_path = $4 AND used_at IS NULL
         AND created_at > now() - INTERVAL '2 hours'
       FOR UPDATE`,
      [id, ownerOpenId, kind, assetPath],
    );
    const row = rows[0];
    if (!row) {
      await client.query('ROLLBACK');
      return null;
    }
    await client.query('UPDATE reelr_upload_intents SET used_at = now() WHERE id = $1', [id]);
    await client.query('COMMIT');
    return row;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

function toVideo(row) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.category,
    duration: formatDuration(Number(row.duration_seconds)),
    durationSeconds: Number(row.duration_seconds),
    videoUrl: publicAssetUrl(row.video_path),
    thumbnailUrl: publicAssetUrl(row.thumbnail_path),
    mimeType: row.mime_type,
    fileSize: Number(row.file_size),
    createdAt: row.created_at,
    isUploaded: true,
    quality: row.quality || 'Auto',
    visibility: row.visibility || 'Public',
    allowComments: Boolean(row.allow_comments),
  };
}

function publicAssetUrl(path) {
  // path is "<bucket>/<object>" e.g. reelr-videos/owner/uuid-name.mp4
  const slash = path.indexOf('/');
  if (slash === -1) return `/api/media/${path}`;
  const bucket = path.slice(0, slash);
  const object = path.slice(slash + 1);
  const base = process.env.SUPABASE_URL;
  if (base) return `${base.replace(/\/$/, '')}/storage/v1/object/public/${bucket}/${object}`;
  return `/api/media/${bucket}/${object}`;
}

function formatDuration(seconds) {
  const safe = Math.max(0, Math.round(seconds));
  const mins = Math.floor(safe / 60).toString().padStart(2, '0');
  const secs = (safe % 60).toString().padStart(2, '0');
  return `${mins}:${secs}`;
}

export async function listVideos({ includeUnpublished = false } = {}) {
  const where = includeUnpublished ? '' : 'WHERE is_published = TRUE';
  const { rows } = await getPool().query(`SELECT * FROM reelr_videos ${where} ORDER BY created_at DESC`);
  return rows.map(toVideo);
}

export async function insertVideo(input, ownerOpenId) {
  const id = crypto.randomUUID();
  await getPool().query(
    `INSERT INTO reelr_videos
      (id, title, description, category, duration_seconds, video_path, thumbnail_path, mime_type, file_size, quality, visibility, allow_comments, owner_open_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
    [id, input.title, input.description, input.category, input.durationSeconds, input.videoPath, input.thumbnailPath, input.mimeType, input.fileSize, input.quality || 'Auto', input.visibility || 'Public', input.allowComments !== false, ownerOpenId],
  );
  const { rows } = await getPool().query('SELECT * FROM reelr_videos WHERE id = $1', [id]);
  return toVideo(rows[0]);
}

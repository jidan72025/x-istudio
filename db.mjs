import mysql from 'mysql2/promise';
import crypto from 'node:crypto';

let pool;

export function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      uri: process.env.DATABASE_URL,
      waitForConnections: true,
      connectionLimit: 8,
      maxIdle: 4,
      idleTimeout: 240000,
      enableKeepAlive: true,
      keepAliveInitialDelay: 0,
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
  newsletterBody: 'A low-volume letter from the editors. New films, overlooked ideas, and no filler.',
  footerTagline: 'Films for the in-between moments.',
  logoUrl: 'https://i.ibb.co.com/svPt8d3B/Gemini-Generated-Image-f86cyif86cyif86c.jpg',
  categories: JSON.stringify(['Music', 'Gaming', 'Comedy', 'Sports', 'Technology', 'Movie', 'Anime']),
};

export async function initDatabase() {
  const db = getPool();
  await db.query(`
    CREATE TABLE IF NOT EXISTS reelr_users (
      open_id VARCHAR(191) PRIMARY KEY,
      email VARCHAR(320) NOT NULL,
      name VARCHAR(255) NOT NULL,
      last_seen_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await db.query(`
    CREATE TABLE IF NOT EXISTS reelr_settings (
      setting_key VARCHAR(64) PRIMARY KEY,
      setting_value LONGTEXT NOT NULL,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await db.query(`
    CREATE TABLE IF NOT EXISTS reelr_videos (
      id CHAR(36) PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      description TEXT NOT NULL,
      category VARCHAR(80) NOT NULL,
      duration_seconds DECIMAL(10,2) NOT NULL DEFAULT 0,
      video_path VARCHAR(512) NOT NULL,
      thumbnail_path VARCHAR(512) NOT NULL,
      mime_type VARCHAR(128) NOT NULL,
      file_size BIGINT UNSIGNED NOT NULL DEFAULT 0,
      quality VARCHAR(32) NOT NULL DEFAULT 'Auto',
      visibility VARCHAR(16) NOT NULL DEFAULT 'Public',
      allow_comments TINYINT(1) NOT NULL DEFAULT 1,
      owner_open_id VARCHAR(191) NOT NULL,
      is_published TINYINT(1) NOT NULL DEFAULT 1,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_reelr_videos_published_created (is_published, created_at),
      CONSTRAINT fk_reelr_video_owner FOREIGN KEY (owner_open_id) REFERENCES reelr_users(open_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  for (const [column, definition] of [['quality', "VARCHAR(32) NOT NULL DEFAULT 'Auto'"], ['visibility', "VARCHAR(16) NOT NULL DEFAULT 'Public'"], ['allow_comments', 'TINYINT(1) NOT NULL DEFAULT 1']]) {
    const [columns] = await db.query('SHOW COLUMNS FROM reelr_videos LIKE ?', [column]);
    if (!columns.length) await db.query(`ALTER TABLE reelr_videos ADD COLUMN ${column} ${definition}`);
  }

  await db.query(`
    CREATE TABLE IF NOT EXISTS reelr_upload_intents (
      id CHAR(36) PRIMARY KEY,
      owner_open_id VARCHAR(191) NOT NULL,
      kind VARCHAR(20) NOT NULL,
      asset_path VARCHAR(512) NOT NULL UNIQUE,
      content_type VARCHAR(128) NOT NULL,
      file_size BIGINT UNSIGNED NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      used_at TIMESTAMP NULL,
      INDEX idx_reelr_upload_intents_owner_created (owner_open_id, created_at),
      CONSTRAINT fk_reelr_intent_owner FOREIGN KEY (owner_open_id) REFERENCES reelr_users(open_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  const [existing] = await db.query('SELECT setting_key FROM reelr_settings');
  const existingKeys = new Set(existing.map((row) => row.setting_key));
  for (const [key, value] of Object.entries(defaultSettings)) {
    if (!existingKeys.has(key)) {
      await db.execute('INSERT INTO reelr_settings (setting_key, setting_value) VALUES (?, ?)', [key, value]);
    }
  }
}

export async function upsertUser(user) {
  await getPool().execute(
    `INSERT INTO reelr_users (open_id, email, name) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE email = VALUES(email), name = VALUES(name), last_seen_at = CURRENT_TIMESTAMP`,
    [user.openId, user.email || '', user.name || user.email || 'X iSTUDIO viewer'],
  );
}

export async function readSettings() {
  const [rows] = await getPool().query('SELECT setting_key, setting_value FROM reelr_settings');
  const settings = { ...defaultSettings };
  for (const row of rows) settings[row.setting_key] = row.setting_value;
  if (settings.siteName === 'X iSTUDIO' || settings.siteName === 'reelr') settings.siteName = defaultSettings.siteName;
  return settings;
}

export async function writeSettings(patch) {
  const allowed = new Set(Object.keys(defaultSettings));
  const entries = Object.entries(patch).filter(([key, value]) => allowed.has(key) && typeof value === 'string');
  for (const [key, value] of entries) {
    await getPool().execute(
      `INSERT INTO reelr_settings (setting_key, setting_value) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_at = CURRENT_TIMESTAMP`,
      [key, value.slice(0, 20000)],
    );
  }
  return readSettings();
}

export async function createUploadIntent(input) {
  const id = crypto.randomUUID();
  await getPool().execute(
    `INSERT INTO reelr_upload_intents (id, owner_open_id, kind, asset_path, content_type, file_size)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [id, input.ownerOpenId, input.kind, input.assetPath, input.contentType, input.fileSize],
  );
  return id;
}

export async function consumeUploadIntent({ id, ownerOpenId, kind, assetPath }) {
  const db = getPool();
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.query(
      `SELECT * FROM reelr_upload_intents
       WHERE id = ? AND owner_open_id = ? AND kind = ? AND asset_path = ? AND used_at IS NULL
         AND created_at > (CURRENT_TIMESTAMP - INTERVAL 2 HOUR)
       FOR UPDATE`,
      [id, ownerOpenId, kind, assetPath],
    );
    const row = rows[0];
    if (!row) {
      await connection.rollback();
      return null;
    }
    await connection.execute('UPDATE reelr_upload_intents SET used_at = CURRENT_TIMESTAMP WHERE id = ?', [id]);
    await connection.commit();
    return row;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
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
    videoUrl: `/manus-storage/${row.video_path}`,
    thumbnailUrl: `/manus-storage/${row.thumbnail_path}`,
    mimeType: row.mime_type,
    fileSize: Number(row.file_size),
    createdAt: row.created_at,
    isUploaded: true,
    quality: row.quality || 'Auto',
    visibility: row.visibility || 'Public',
    allowComments: Boolean(row.allow_comments),
  };
}

function formatDuration(seconds) {
  const safe = Math.max(0, Math.round(seconds));
  const mins = Math.floor(safe / 60).toString().padStart(2, '0');
  const secs = (safe % 60).toString().padStart(2, '0');
  return `${mins}:${secs}`;
}

export async function listVideos({ includeUnpublished = false } = {}) {
  const where = includeUnpublished ? '' : 'WHERE is_published = 1';
  const [rows] = await getPool().query(`SELECT * FROM reelr_videos ${where} ORDER BY created_at DESC`);
  return rows.map(toVideo);
}

export async function insertVideo(input, ownerOpenId) {
  const id = crypto.randomUUID();
  await getPool().execute(
    `INSERT INTO reelr_videos
      (id, title, description, category, duration_seconds, video_path, thumbnail_path, mime_type, file_size, quality, visibility, allow_comments, owner_open_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, input.title, input.description, input.category, input.durationSeconds, input.videoPath, input.thumbnailPath, input.mimeType, input.fileSize, input.quality || 'Auto', input.visibility || 'Public', input.allowComments === false ? 0 : 1, ownerOpenId],
  );
  const [rows] = await getPool().query('SELECT * FROM reelr_videos WHERE id = ?', [id]);
  return toVideo(rows[0]);
}

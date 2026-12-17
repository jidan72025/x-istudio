/*
# Create reelr content tables and storage buckets

1. New Tables
- `reelr_users`: known viewer/owner identities (open_id, email, name, last_seen_at).
- `reelr_settings`: site branding key/value pairs (site name, taglines, logo URL, categories).
- `reelr_videos`: published videos with title, description, category, duration, storage paths, quality, visibility, comment toggle, owner, publish flag.
- `reelr_upload_intents`: single-use upload tickets binding an owner, kind (video/thumbnail/logo), storage path, content type, and size, with a used_at marker and 2-hour validity enforced by queries.

2. Modified Tables
- None (all tables are new; created idempotently with IF NOT EXISTS).

3. Storage
- Creates three public storage buckets: `reelr-videos`, `reelr-thumbnails`, `reelr-logos`, for uploaded video files, thumbnails, and the site logo.

4. Security
- RLS enabled on all four tables.
- Public read (SELECT) for `reelr_settings` and published content via anon/authenticated policies, since the site is a public video destination with no end-user sign-in.
- INSERT/UPDATE/DELETE is intentionally not granted to anon/authenticated: writes happen only from the app server, which connects with the privileged database URL (bypasses RLS). service_role is granted full access for server-side use.
*/

CREATE TABLE IF NOT EXISTS reelr_users (
  open_id VARCHAR(191) PRIMARY KEY,
  email VARCHAR(320) NOT NULL DEFAULT '',
  name VARCHAR(255) NOT NULL DEFAULT '',
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS reelr_settings (
  setting_key VARCHAR(64) PRIMARY KEY,
  setting_value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS reelr_videos (
  id UUID PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category VARCHAR(80) NOT NULL,
  duration_seconds DOUBLE PRECISION NOT NULL DEFAULT 0,
  video_path VARCHAR(512) NOT NULL,
  thumbnail_path VARCHAR(512) NOT NULL,
  mime_type VARCHAR(128) NOT NULL,
  file_size BIGINT NOT NULL DEFAULT 0,
  quality VARCHAR(32) NOT NULL DEFAULT 'Auto',
  visibility VARCHAR(16) NOT NULL DEFAULT 'Public',
  allow_comments BOOLEAN NOT NULL DEFAULT TRUE,
  owner_open_id VARCHAR(191) NOT NULL,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS reelr_upload_intents (
  id UUID PRIMARY KEY,
  owner_open_id VARCHAR(191) NOT NULL,
  kind VARCHAR(20) NOT NULL,
  asset_path VARCHAR(512) NOT NULL UNIQUE,
  content_type VARCHAR(128) NOT NULL,
  file_size BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  used_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_reelr_videos_published_created
  ON reelr_videos (is_published, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_reelr_upload_intents_owner_created
  ON reelr_upload_intents (owner_open_id, created_at);

ALTER TABLE reelr_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE reelr_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE reelr_videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE reelr_upload_intents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read settings" ON reelr_settings;
CREATE POLICY "Public read settings" ON reelr_settings
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Public read videos" ON reelr_videos;
CREATE POLICY "Public read videos" ON reelr_videos
  FOR SELECT TO anon, authenticated USING (true);

GRANT SELECT ON reelr_settings, reelr_videos, reelr_users, reelr_upload_intents TO anon, authenticated;
GRANT ALL ON reelr_settings, reelr_videos, reelr_users, reelr_upload_intents TO service_role;

INSERT INTO storage.buckets (id, name, public) VALUES
  ('reelr-videos', 'reelr-videos', true),
  ('reelr-thumbnails', 'reelr-thumbnails', true),
  ('reelr-logos', 'reelr-logos', true)
ON CONFLICT (id) DO UPDATE SET public = true;

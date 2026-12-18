-- Writes happen only from the app server via the privileged database URL
-- (service_role), so anon/authenticated only need read access to the public
-- settings and published videos.

REVOKE INSERT, UPDATE, DELETE ON reelr_settings, reelr_videos, reelr_users, reelr_upload_intents FROM anon, authenticated;

GRANT SELECT ON reelr_settings, reelr_videos TO anon, authenticated;

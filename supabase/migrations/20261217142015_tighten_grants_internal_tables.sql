/*
# Tighten grants and seed owner settings

1. Security changes
- Revoke broad SELECT on internal tables (`reelr_users`, `reelr_upload_intents`) from anon/authenticated: these hold owner identity and upload-ticket data that end users never read directly.
- Keep public SELECT only on `reelr_settings` and `reelr_videos` (public site content).
- service_role keeps full access for the app server.

2. Notes
- No tables created or dropped; grants only.
- The owner's Supabase Auth user (jidan72025@gmail.com) is created at first sign-up through the app, not in this migration.
*/

REVOKE SELECT ON reelr_users, reelr_upload_intents FROM anon, authenticated;

GRANT SELECT ON reelr_users, reelr_upload_intents TO service_role;

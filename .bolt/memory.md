# Project memory

## Product intent & audience

- "reelr" / X iSTUDIO — video sharing/streaming site with an admin studio (brand settings, logo upload, category manager, video uploader/library) accessed via `/upload-app`.
- Single-owner model: one Gmail account (`jidan72025@gmail.com`) is the sole authorized admin, enforced server-side.
- Stack: Vite + React frontend, Node/Express server, Supabase for auth/database, PWA (`sw.js`, manifests).

## Brand personality & voice

- Not yet established beyond branding "reelr / X iSTUDIO".

## Visual design & UX direction

- Global styles in root-level `styles.css`; sign-in form styles added there.
- Error boundary added: admin screen crashes show a clear error message with reload button instead of a blank white page.
- Sign-in gate renders a real sign-in screen (Google button, email/password, first-time owner-account creation) instead of a placeholder.

## Decisions, constraints & rationale

- Replaced the placeholder "preview owner session" auth with real Supabase email/password auth; Google sign-in button added but depends on the Supabase project's Google provider being enabled in its dashboard (untested end-to-end).
- Server verifies Supabase session tokens before allowing admin actions; sessions persist ~1 week with auto-refresh; Supabase token also read from a cookie.
- Owner email allowlist enforced on server — no other account can edit settings or upload videos.
- `/upload-app` white-screen causes fixed: service worker was serving cached shells for admin pages (now always fetched live), `/upload-app` was missing from `manus-routes.json` (added), and crashes lacked an error boundary (added).
- Tightened DB grants: anon users can no longer read the internal upload-tickets table.
- Historical context: import flattened `server/` and `src/` into the project root; earlier path/script issues were resolved along the way. Auth credentials must live in secure storage/env vars, never in code or memory.

## Open questions & assumptions

- Google OAuth unverified — is the Supabase Google provider enabled for this project?
- Email service reachability blocked live sign-up testing; needs confirmation in a real deployment.
- Any remaining legacy deps on the old Manus storage service / MySQL `db.mjs` — Supabase now covers auth/DB, but storage migration status is unconfirmed.
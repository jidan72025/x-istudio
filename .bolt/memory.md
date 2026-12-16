# Project memory

## Product intent & audience

- Imported project: "reelr" / X iSTUDIO — a video sharing/streaming site.
- Stack: Vite + React frontend with a Node/Express server; PWA support (service worker `sw.js`, manifests).

## Brand personality & voice

- Not yet established beyond branding "reelr / X iSTUDIO".

## Visual design & UX direction

- Global styles live in a root-level `styles.css`; component/style conventions not yet inspected.

## Decisions, constraints & rationale

- Import flattened the original `server/` and `src/` folders into the project root, breaking:
  - `npm run dev` → points to `server/index.mjs` (missing folder; server files `index.mjs`, `auth.mjs`, `db.mjs`, `storage.mjs` are at root).
  - `index.html` → references `/src/main.jsx`, but `main.jsx` is at root.
- Planned fix: restore folder structure (or repoint scripts/config to root files).
- `db.mjs` likely expects MySQL, which is unavailable in this environment; `auth.mjs` and `storage.mjs` appear tied to an external "Manus" storage service — both need review before the app can run.
- Auth and storage integrations exist; any credentials must go in secure storage/env vars, never in code or memory.

## Open questions & assumptions

- Restore `server/` + `src/` folders vs. rewire paths to root — decision pending.
- Is MySQL required, or can `db.mjs` be adapted to a available alternative?
- Does the Manus storage dependency block local preview, or is it optional at runtime?
- Remaining references in `main.jsx` and full dependency install status still need verification.
# X iSTUDIO architecture and design

## Product surface

X iSTUDIO is a dark, neon video discovery and watch experience. The public route supports browsing, search, category filtering, saved videos, creator profiles, and a full Watch Page. The owner-only `/admin` route continues to manage settings, uploads, thumbnails, and published library records.

## Watch Page structure

`PublicApp` owns shared library data, route/history state, saved-video storage, video reaction storage, comment storage, and view-count storage. `WatchPage` is rendered in the public route when a video is selected and owns ephemeral player UI state such as playback, seeking, captions, speed, description expansion, and open menus. `CommentsSection`, `CommentItem`, and `RelatedWatchCard` are presentational interaction components that call `PublicApp` persistence handlers.

Watch navigation uses the existing History API state shape (`{ xistudio: true, view, id }`) so browser back and mobile back behavior return from the Watch Page to the prior discovery state. Related video selection pushes another watch state and remounts the player cleanly for the newly selected item.

## Persistence and data boundaries

- Published video records remain backed by the existing `/api/videos` and `/api/admin/videos` APIs.
- Saved video IDs remain in `localStorage` under `xistudio:saved-videos`.
- Video likes/dislikes and local view increments are stored under `xistudio:video-reactions` and `xistudio:video-stats`.
- Watch comments, replies, and per-comment reactions are stored under `xistudio:watch-comments`.
- Native share is used when available, with clipboard fallback and a visible toast.
- Uploaded video URLs use the real HTML video element and Fullscreen API. Fallback library items use a responsive visual preview with functioning play/pause and timeline simulation until a playable URL exists.

## Design direction

### Design movement

Neon editorial streaming UI: a cinematic black canvas with violet glass panels, electric magenta affordances, and compact mono metadata.

### Core principles

1. Make playback the visual anchor, with the title, channel, metadata, and comments following a clear reading hierarchy.
2. Make every high-value action tactile and visibly stateful: play, seek, captions, speed, fullscreen, like, dislike, save, share, comment, reply, and related-video selection.
3. Keep dense information calm through dark surfaces, restrained borders, and consistent neon focus states rather than large decorative banners.
4. Preserve responsive continuity: desktop uses a player-plus-sidebar composition while mobile reflows into a player, comments, and two-column recommendations.

### Color philosophy

Black and near-black surfaces keep attention on the video. Violet and electric magenta communicate interaction, selection, and active playback. Muted lavender metadata maintains hierarchy without competing with the media.

### Layout paradigm

A media-first split layout: the player and conversation occupy the main rail while a vertically scrolling “Keep watching” rail provides immediate next actions. At mobile widths, the sidebar becomes a two-column recommendation shelf below comments.

### Signature elements

- Violet-glow player frame with an HD badge and custom control bar.
- Compact mono labels for category, view, upload, and interaction metadata.
- Rounded dark-glass cards with neon-purple active states and subtle image lift on hover.
- A header theme toggle that switches neon intensity while keeping the same dark visual language.

### Interaction and animation

Use short opacity, border, image-scale, and lift transitions. Menus open locally beside their trigger. Player controls remain directly actionable, reaction counts update immediately, comment/reply forms post in place, and selecting a related video changes the active route and watch content without leaving the public experience.

### Typography and voice

DM Sans carries titles and controls; DM Mono carries labels, counters, and metadata. Copy is concise and viewer-oriented: “Keep watching,” “Add a comment…,” and “Back to discovery.”

### Brand essence

X iSTUDIO is a focused neon library for finding the next video worth your attention: cinematic, expressive, and immediate.

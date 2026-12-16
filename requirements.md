# X iSTUDIO requirements

## Public discovery experience

- The homepage must not show the removed `2027 VIRAL VIDEO ONLINE` hero/banner, subtitle, imagery, overlay, or hero controls; discovery flows directly from the header/category navigation into the video grid.
- Keep real-time video search and suggestions, category filters, persistent saved videos, mobile back navigation, creator views, and responsive browsing intact.
- Keep a two-column mobile grid and four-column desktop grid without horizontal overflow or unwanted viewport zoom/stretching.
- Keep the owner-only `/admin` dashboard, authentication gate, settings editor, thumbnail capture, storage upload, and published library flow intact.

## Full Watch Page

When a video is selected, render a route-aware full Watch Page rather than a modal. Preserve browser/mobile back navigation and update the route when a related video is selected.

- Use the dark black, violet, and electric-magenta neon visual system with a rounded glowing player frame and dark glass cards.
- Include a functional header theme toggle that switches between the neon and low-glow dark presentation without leaving the watch experience.
- Desktop: show the player, title/channel/actions/description/comments in the main column and a scrollable Up Next sidebar.
- Mobile: show the player, metadata/actions/comments, then a two-column recommended-video grid.
- Use the real HTML video element for uploaded playable videos and provide a functioning fallback visual preview for library items without a video URL.
- Provide working play/pause, seek, timer, mute/volume when playable, captions toggle, playback-speed menu, and Fullscreen API controls.
- Increment and persist a local view count when playback begins.
- Like and dislike are mutually exclusive, visibly active, immediately update counts/state, and persist per video.
- Share uses the native share sheet when available, otherwise copies a route URL to the clipboard and shows feedback. Save and overflow actions remain functional on desktop and mobile.
- Description metadata and text support an interactive `...more` / `Show less` toggle.
- Comments support immediate local posting, persistent storage, Top/Newest sorting, per-comment like/dislike, and inline replies with persistent storage.
- Related video cards are clickable and load the selected video immediately, update the watch route, and refresh the related feed. Related-card overflow actions must produce visible feedback.

## Persistence keys

- `xistudio:saved-videos` stores saved video IDs.
- `xistudio:video-stats` stores local view increments.
- `xistudio:video-reactions` stores per-video like/dislike state and live like counts.
- `xistudio:watch-comments` stores comments, replies, and comment reactions.

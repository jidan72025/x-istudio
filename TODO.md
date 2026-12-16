# Reelr TODO

## Public viewing experience — complete
- [x] Maintain the original safe-for-work cinematic video discovery experience.
- [x] Load editable brand and editorial copy from the server-backed settings record.
- [x] Load owner-uploaded videos from the durable library and show them alongside the editorial starter reels.
- [x] Open uploaded videos in a native browser streaming player with controls and a stored thumbnail poster.
- [x] Keep search, category filtering, save, share, creator, collection, and newsletter interactions available.
- [x] Keep the responsive desktop and mobile layouts intact.

## Owner-only studio — complete
- [x] Use Manus OAuth for sign-in and keep the application session in the required webdev_app_session cookie.
- [x] Restrict all settings mutations, upload presigns, video creation, and admin library reads to the configured owner email.
- [x] Keep regular public visitors in viewer mode with no upload controls or mutation access.
- [x] Provide an owner dashboard at /admin with a clear signed-out gate and owner-only denial state.
- [x] Allow the owner to replace the logo with an uploaded image or hosted image URL.
- [x] Allow the owner to edit the site name, topline, hero copy, section titles, collection copy, newsletter copy, and footer text.

## Upload and media pipeline — complete
- [x] Let the owner select a video from the device gallery with browser file input.
- [x] Let the owner add a custom title, description, and category during upload.
- [x] Let the owner scrub across any point in the local video preview and capture the current frame as a JPEG thumbnail.
- [x] Upload video and thumbnail bytes directly to durable public object storage through server-minted presigned URLs.
- [x] Store video metadata, object paths, title, duration, MIME type, size, and owner identity in the managed database.
- [x] Validate file type, size, object path prefixes, and owner authorization on the server.

## Platform and delivery — complete
- [x] Enable managed server and database capabilities.
- [x] Serve the route manifest for / and /admin.
- [x] Serve the managed health endpoint at /_app/health.
- [x] Declare the Express/Vite runtime, container deployment contract, and API/static route split.
- [x] Verify the full-stack server, public API, settings API, route manifest, health endpoint, and unauthenticated 401 admin guard.
- [x] Run the production client build and server syntax checks.
- [x] Save the full-stack implementation as the next canonical checkpoint.

Arina gift site, built as a React multi-page application with Vite.

Development commands:

- `npm install`
- `npm run dev`
- `npm run check` validates album content and creates the production build.
- `npm run preview` serves the production build locally.

Architecture:

- `src/entries/` contains one React entry per public page.
- `src/templates/` preserves the existing DOM contract while animations are progressively migrated into React components and hooks.
- `src/app/PageRuntime.jsx` owns page lifecycle, styles, and compatibility initialization.
- Photos, audio, video, and album data are copied into `dist/` during builds.
- The Cloudflare Worker remains an independently deployed backend.
- GitHub Actions deploys only `dist/` to Pages, using the `/Arina/` base path.

Useful local maintenance commands:

- `node tools/serve-local.js`
- `node tools/validate-album-data.js`
- `node tools/maintain-album-data.js`

Notes:

- `album-data.json` is the source of truth for book/album content.
- `album.html` and `book.html` now require `http/https` to load data, so use a local server for development.
- For normal production use over `http/https`, pages load `album-data.json`.
- For a local preview server with production-like loading, run `node tools/serve-local.js` and open `http://localhost:8000`.
node tools/serve-local.js

Autumn gift:

- Open `/autumn.html` on the development server, or `/Arina/autumn.html` in production.
- The invitation starts `audio/song.mp3` with a user gesture; the navigation button pauses/resumes it.
- Touch the crystal heart to reveal the letter. Three memories come from `album-data.json`.
- The page respects reduced motion and pauses the heart animation when it leaves the viewport.

Particle love gift:

- Open `/sparks.html` in development or `/Arina/sparks.html` in production.
- The invitation starts `audio/solamente-tu.mp3`; the music button pauses/resumes it.
- The portrait outline in `assets/kiss-portrait-contours.png` guides the gathering particles. Replay restarts the animation; the letter opens separately.
- Reduced motion shows the completed line drawing and promise immediately.

Museum gallery:

- Open `/museum.html` in development or `/Arina/museum.html` in production, or follow The Gallery on the home page.
- Click Enter the gallery. WASD / arrow keys walk at 1.45 m/s; mouse looks around; Esc pauses. If pointer lock is unavailable, drag to look.
- Touch screens use a thumb joystick to walk and a second finger to look. Dragging outside the joystick stays speed-limited. Touch cancellation releases movement.
- Every book chapter appears in chronological order, six stories per room. Room arrows and the passages at either end move between rooms; Collection searches all chapters and opens the full text or jumps to its frames. Video chapters play in the reader. Only the current room's artwork is loaded, with textures released when leaving. New album chapters appear automatically.
- The moonlit palace has a transparent vaulted roof, stars, candle chandeliers, and a walkable rose garden beyond the end arch. The garden button jumps directly to the path; the next-room passage is at its far end. All visitor-facing text is Russian.
- Floor reflections can be disabled in Collection for lighter rendering. Mobile defaults to lower pixel density, fewer stars and roses, and no shadow maps or floor reflection pass. Decorative movement respects reduced-motion preferences.
- Run `npm run test:museum` to verify complete story coverage, room layout, movement speed, joystick input, garden access, and collision handling.

Museum visit emails:

- The museum sends one museum-open event per page load, including visits to the password screen, to https://arina.sendemail.workers.dev. The email identifies the museum in its subject and body.
- Deploy the updated _worker.js separately with npx wrangler deploy. It uses the existing BREVO_API_KEY, FROM_EMAIL, and TO_EMAIL settings. Frontend publication remains the normal GitHub Pages build.
- Notification tests mock delivery; they never send real email.

- Configure this Worker's secrets with npx wrangler secret put BREVO_API_KEY and npx wrangler secret put FROM_EMAIL. FROM_EMAIL must be a verified Brevo sender. TO_EMAIL is optional and otherwise uses the owner's existing default address. All site notification pages use https://arina.sendemail.workers.dev.

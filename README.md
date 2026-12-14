# Farewell / Howdy

## Test deployment
- `test.farewellcafe.com` serves `public/` from Cloudflare Workers static assets plus the Worker APIs in `src/` (`wrangler.jsonc`, project `farewell-test`).
- `admin.farewellcafe.com` runs the same Worker and is protected end-to-end by Cloudflare Access; `test.farewellcafe.com/admin/` is protected by a second Access app so the dashboard can be tested before the admin host is cut over.
- Deploy with `npx wrangler deploy`. Local preview is `npx wrangler dev` (see below).

Static-first public site for Farewell Cafe & Howdy (Kansas City, MO), with a planned Cloudflare Worker (D1 + KV) CMS/admin layer. The InfinityFree/PHP plan is retired; `cms/` stays as reference only. See `docs/PLAN_V4.md`.

## What this is
- `public/` — dark-mode static public site (no DB/Worker required to view)
- `public/data/` — canonical published JSON (`events.json`, `guestbook.json`, `site.json`)
- `public/community.html` — community wall for short notes and small drawings (live D1-backed)
- `public/admin/` — admin dashboard for events, menus, calendars, and community moderation
- `src/index.js` / `src/admin.js` — Worker entrypoint, community API, ROM proxy, and Access-gated admin API
- `docs/` — plan, style guide, build log

## Local preview
```bash
python3 scripts/dev-server.py
# open http://127.0.0.1:8080 (includes /api/rom proxy for Retro Arcade ROMs)

# or run the Worker (community + admin APIs):
npx wrangler d1 migrations apply farewell-db --local
npx wrangler dev
# open http://127.0.0.1:8787/admin/
```
`.dev.vars` sets `ADMIN_DEV_EMAIL` so local admin requests skip Access; the bypass only exists when that secret is present and the request has no Cloudflare edge headers, and it is never deployed.

## Flyer importer (local)
`scripts/flyer-eater/` is a read-only Slack history/reply scanner. It writes review drafts (no publishing, no DB):
```bash
export SLACK_BOT_TOKEN="xoxb-..."
export FLYERS_CHANNEL_ID="C0123ABC"
node scripts/flyer-eater/import-slack-flyers.mjs --oldest 2025-01-01 --dry-run
node --test scripts/flyer-eater/test/*.test.mjs
```
See `scripts/flyer-eater/README.md` for flags, local-model support, and the review workflow.

## Live flyer bot (`flyer_eater/`)
`flyer_eater/` is the Slack Worker that keeps the shows list and flyer images
current. It no longer uses R2: flyer images are content-addressed in
`public/img/flyers/` and published with `public/data/*.json` via GitHub commits
(Workers Builds deploys them). It writes events to the shared D1 `farewell-db`
and can scan `#flyers` history on demand (`scan` in the channel or
`/flyer-scan`) to add missing shows and recover old flyer images. Extraction is
caption-first with at most one budgeted vision call per flyer. See
`flyer_eater/README.md` for the migration, Slack scopes, `SITE_REPO`,
`GITHUB_TOKEN`, and scan commands.

## Community wall
`public/community.html` is a separate page with the same top bar. The wall is live: notes are stored in D1 and read/written through `GET` and `POST /api/community` (configurable via `site.community_endpoint`). There is no local fallback — if the API is down, the page says so instead of pretending a note was saved. Posts are rate-limited per hashed IP (`IP_SALT` secret) and drawn images are capped at 100 KB on the server.

- A note is a short line of text, a small drawing, or both. Text caps at 32 characters; names are optional.
- Drawings use a transparent 480×360 canvas, cropped to the ink and saved as a WebP data URL (usually 5–20 KB). Notes without text get an alt label like "Drawing from jojo".
- The pad supports finger, mouse, and pen, with three brush sizes, undo, and clear. The selected note color is baked into each stroke, so changing color later only affects new strokes.
- Typefaces are listed by their real names: Dirk Black, Dirk Stencil, Helvetica Neue Bold, Kabel Black, and Manicotti are self-hosted; Bebas Neue, Caveat, Permanent Marker, and Special Elite load from Bunny Fonts (`fonts.bunny.net`, no cookies). Each face sets its own size/line-height so short notes stay legible on a narrow card.
- Keep the page copy and the form in sync with `public/js/community.js` if the rules or limits change.
- Drawings are stored as small data URLs in the `community_notes.drawing` column (server cap 100 KB); they are too small for a separate image pipeline and too big for KV values. D1 rows are capped by the wall limit of 30 notes per view.

## Admin dashboard
- `https://admin.farewellcafe.com/` redirects to `/admin/`. `https://test.farewellcafe.com/admin/` is the staging copy. Both sit behind Cloudflare Access (one-time PIN login for the owner address); the Worker also verifies the Access JWT on every `/admin/api` request.
- The dashboard edits D1 directly: events, menus/menu items, calendar month images, and community moderation (hide/show/delete). It reads counts for an overview page.
- API routes (all Access-gated): `GET /admin/api/session`, `GET /admin/api/overview`, `GET|POST /admin/api/events`, `PATCH|DELETE /admin/api/events/:id`, `GET /admin/api/menus`, `POST /admin/api/menu-items`, `PATCH|DELETE /admin/api/menu-items/:id`, `GET /admin/api/community`, `PATCH|DELETE /admin/api/community/:id`, `GET /admin/api/calendars`, `PUT|DELETE /admin/api/calendars/:month/:scope`.
- Migrations: `0000_base_editorial.sql` (safe no-op on the existing DB), `0001_community_notes.sql`, `0002_admin.sql` (menu kinds, calendars, site documents, publish log), `0003_menu_defaults.sql` (both rooms get Drinks and Food menus), `0004_event_date_fix.sql` (normalizes one legacy date).
- Calendar images are still repo files under `public/img/calendars/`; the admin stores their paths, not the bytes.
- Publishing the KV snapshot is a separate step and not wired to the dashboard yet. D1 edits are immediate for the admin and the community API; the public static pages still read `public/data/*.json` until a publish runs.
- Access wiring: `ACCESS_TEAM_DOMAIN` and a comma-separated `ACCESS_AUD` live in `wrangler.jsonc`; `IP_SALT` stays a Worker secret for community rate limiting.

## Monthly calendars
The Shows section opens on the Calendar view. Month images live in `public/img/calendars/` and are listed in `public/data/site.json`:

```json
"calendars": [
  {
    "month": "2026-12",
    "label": "December 2026",
    "alt": "Farewell and Howdy December 2026 calendar",
    "images": { "all": "/img/calendars/december-2026-calendar.png" }
  },
  {
    "month": "2027-01",
    "label": "January 2027",
    "alt": "Farewell and Howdy January 2027 calendar",
    "images": {
      "farewell": "/img/calendars/january-2027-farewell.png",
      "howdy": "/img/calendars/january-2027-howdy.png"
    }
  }
]
```

- `images.all` — one poster for both rooms (most months).
- `images.farewell` / `images.howdy` — separate posters for months when each venue makes its own.
- With a venue selected, that venue's image is used; if only `all` exists, the shared poster is shown with a note.
- With All selected and no shared poster, both room posters appear side by side.
- The view opens on the current Kansas City month, or the next posted month if this one is missing. Prev/next arrows move through posted months only.

## Formatting prefs
- Colors: `#rrggbbaa` hex format
- Comments: top comment block in code files, or documented in `docs/STYLE_GUIDE.md`
- Keep code simple, portable, and easy for staff to maintain

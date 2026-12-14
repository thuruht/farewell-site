# Assessment — 2026-12-10

Review of the `farewell-site/` A+C scaffold against the v3.1 plan and the existing Farewell/Howdy site archive.

## Snapshot checked
- Repo/path: `/home/jojo/Documents/Default Project/farewell-site/` (not a git repo)
- Public scaffold: `public/index.html`, `public/css/site.css`, `public/js/site.js`, `public/data/*.json`
- CMS scaffold: `cms/sql/schema.sql`, `cms/includes/*`, `cms/public/index.php|logout.php`
- Scripts: `scripts/export-d1-events.mjs`, `scripts/validate-site-data.mjs`
- Archive reference: `/home/jojo/farwhy_uni/public/site_archive/`
- Validator result: `events: 0, archive: 330, guestbook: 3, menus: drinks, food` (OK)

## What is in good shape
- **A+C direction is visible in code**: static-first public site reads local JSON (`public/data/`) and has no framework/build step; CMS is a separate PHP/MySQL scaffold.
- **Data pipeline exists**: D1 export/normalization script produces `events.json` (upcoming), `archive.json` (past), `events.all.json`; data validator passes.
- **Design prefs are mostly applied**: body `kb`, section headings `ds`, `#rrggbbaa` colors, plain/conversational class names, mascot/venue identity preserved (Farewell lilac/db, Howdy pink/mrt).
- **Core public features are present**: combined Shows section with shared venue filter + List/Flyers/Calendar views; flyer wall (poster-first) with native `<dialog>` lightbox; event ICS download + ticket links; guestbook ticker with slow default, speed/pause/prev/next, hover/focus pause, reduced-motion handling, `localStorage` prefs; note form with local pending fallback when no endpoint is configured.
- **Recent JS bug fixed**: hover/focus pause is wired to `#notes-window` (no `wrap` reference).

## Gaps / risks

### Static-snapshot readiness (high)
- `public/img/flyers/` is empty; event/archive records reference remote image URLs.
- Known image risks from handoff: `https://farewellcafe.com/images/flyers/*` currently 500, 41 expired `https://g5.kcmo.xyz/temp-uploads/*` (2025) with no local/Wayback copy found, 6 missing image URLs.
- This conflicts with the A+C rule that the public snapshot should work without Worker/R2 dependence.

### Public content/UX gaps (medium)
- `events.json` has 0 upcoming events (data reality); list handles it, but the site needs a reliable monthly-update path.
- No compact Hours/Booking/About/DIY Thrift info section yet (nav covers Shows/Menu/Guestbook only). Footer is minimal.
- Menu content is placeholder/minimal (especially Food); menu lives in `public/data/site.json` instead of separate canonical menu JSON files named in the plan (contract should be settled).

### Backend/CMS gaps (high)
- CMS is scaffold-only (schema/config/auth/db stubs, no CRUD/dashboard/moderation/publish flow).
- Guestbook submit is only local/optional-POST on the public side; no real moderation/approve/publish endpoint.
- `php` is not installed locally, so CMS cannot be run/tested here.

### Flyer-ingest gaps (high)
- No Slack history/replies importer exists in `farewell-site/scripts/`.
- Flyer-eater source exists at `/home/jojo/Documents/flyer_eater` (parser-first; tests pass there) but has pre-existing uncommitted local changes; treat as read-only reference unless requested.
- Slack import will require `SLACK_BOT_TOKEN` + channel ID in env (no secrets in chat).

### Ops/security gaps (medium)
- `~/farwhy_uni` calendar holding-page fix is committed/pushed (`a36e413`) but not deployed.
- `gh` and `php` are missing locally; Wrangler is authenticated.
- Old-home secrets/credential rotation remains pending (do not reuse blindly).

## Archive content worth reintroducing

High value, fits calm/static v2:
- **Booking/contact** (`site_archive/booking.htm`): keep `booking@farewellcafe.com` primary; reuse local-artist form fields (artist, email, music link, social, genre, notes) as a static mailto/simple section now, optional CMS endpoint later. Avoid old Worker-only `/api/booking` dependency for public view.
- **Hours + practical info** (`site_archive/more.htm`): Farewell hours with a safe static fallback; Howdy “open for shows and events only”; Howdy DIY Thrift hours caveat + `@howdydiythrift` link.
- **DIY Thrift presence** (`site_archive/more.htm`, `thrift.html`, `howdy.htm`): compact link/block to `https://howdythrift.farewellcafe.com/` and Instagram; do not import the full old thrift microsite.
- **About/origin copy** (`site_archive/about.htm`): keep the human “Farewell is…” story, but edit into a short readable info block (remove stale year-specific lines like “In 2025…” as-is).
- **Address clarity**: both venue addresses are already in intro cards; keep them easy to find in info/footer too.

Maybe later:
- **Shows search** (`site_archive/shows.html`) if archive/list grows hard to scan.
- Small visual cues from the old splash (`site_archive/index.html`), not the whole busy splash.

Do not reintroduce as-is:
- Old admin/batch upload/Worker-coupled flows (`batch.htm`, `upload_tutorial.html`, `admin*.html`, iframe modal plumbing).
- Legacy JS/CSS sprawl and backup/patched files (`jss/*`, duplicated modal scripts).
- Stale embeds/copy without update (FullCalendar CDN `fcl/`, 2025-specific about line).

## Recommended next moves (smallest high-value)
1. Make the public snapshot self-contained: download/copy flyer images into `public/img/flyers/` and rewrite event image paths when image/R2 access is available; recover the 41 expired `g5` flyers from Slack/backup if possible.
2. Add a compact Info section (hours, booking, DIY Thrift link, addresses/socials) using archive copy, in the existing calm style.
3. Build `scripts/import-slack-flyers.mjs` (parser-first, dedupe/provenance, draft JSON for human review; optional LM Studio hook) using `flyer_eater` as reference.
4. Implement CMS publish/moderation endpoints on `cms/` scaffold, then connect guestbook submit + JSON/image publish.
5. Deploy `~/farwhy_uni` holding-page update when ready.

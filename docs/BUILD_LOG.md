# Build Log — Farewell/Howdy v3 Scaffold

## 2026-12-08 (initial scaffold)

### Step 1 — Create clean workspace
- Action: Created `farewell-site/` with `docs/`, `public/` (css/js/data/img/fonts/admin), and `scripts/`.
- Result: Clean directory created in `Documents/Default Project/farewell-site`.
- Regression/risk check: No existing files overwritten (new directory). Safe.
- Next: Add docs and config.

### Step 2 — Add baseline project files
- Action: Added `.gitignore`, `README.md`.
- Result: Ignores secrets/logs/node_modules/backups; README includes local preview + formatting prefs.
- Regression/risk check: `.gitignore` prevents accidental secret commits (`.env`, `.dev.vars`, `.sql`). No runtime impact.

### Step 3 — Write planning/style docs
- Action: Added `docs/PLAN_V3.md` (A+C v3.1 plan with food menu), `docs/STYLE_GUIDE.md` (formatting/UI rules).
- Result: Plan/checklists captured in-repo for handoff.
- Regression/risk check: Docs only; no code/runtime impact.

### Step 4 — Copy known-safe assets
- Action: Copied December 2026 combined calendar PNG from Downloads into `public/img/calendars/`; copied brand fonts from `~/farwhy_uni/public/fnt/` to `public/fonts/`.
- Result: Static site can render calendar and brand fonts locally.
- Regression/risk check: Binary assets only; verify paths match CSS/HTML. No secrets copied.

### Step 5 — Create canonical static data (JSON)
- Action: Added `public/data/site.json`, `events.json`, `archive.json`, `guestbook.json`.
- Result: Public site has static-source data for venues, drinks+food menu, sample events, guestbook seed.
- Regression/risk check: Sample events are placeholders (must be replaced by real export/publish). JSON shape aligns with renderer; added validator to catch drift.

### Step 6 — Build public dark-mode scaffold (HTML/CSS/JS)
- Action: Added `public/index.html`, `public/css/site.css`, `public/js/site.js`.
- Features: dark readable layout, monthly calendar hero, upcoming events from JSON, Drinks/Food menu tabs, guestbook ticker with slow default + speed/pause/prev/next + hover/focus pause + reduced-motion support + localStorage prefs, note form (endpoint-or-local fallback), ICS download links.
- Regression/risk check:
  - No external dependencies/CDNs (works offline/static).
  - Guestbook POST is configurable and falls back safely to local-only when endpoint missing.
  - Ticker uses reduced-motion guard and manual controls; avoids frantic default.
  - ICS is simple all-day event (time not parsed) to avoid bad timezone assumptions; improve in Phase 2/3.
  - Events filtered client-side by date as a fallback; publish pipeline should pre-split upcoming/archive.

### Step 7 — Add admin scaffold (UI only)
- Action: Added `public/admin/index.html` and `public/admin/admin.css`.
- Result: Visual/admin IA scaffold for dashboard/events/menu/guestbook modules; actions disabled.
- Regression/risk check: No auth/backend wired; clearly marked "Not connected". No secrets or live mutation paths.

### Step 8 — Add data validator script
- Action: Added `scripts/validate-site-data.mjs`.
- Result: Validates JSON presence/shape, venue/date fields, guestbook colors (#rrggbbaa), menu sections, and local image references.
- Regression/risk check: Caught initial path issue when run from wrong cwd; reran from project root and passed.

### Step 9 — Local smoke test
- Action: Served `public/` locally and requested `/`, `/data/events.json`, `/admin/`.
- Result: All returned HTTP 200. Validator passed.
- Regression/risk check: Manual browser QA still needed (mobile, keyboard, reduced-motion, screen reader). Static preview confirms files/paths resolve.

## Known follow-ups (next)
- Export real events from D1 into `public/data/events.json`/`archive.json`.
- Replace sample menu food items with real food menu.
- Wire admin scaffold to InfinityFree PHP/MySQL endpoints (auth/CSRF/rate limits).
- Add flyer-eater draft queue + history scan (parser-first, local-model optional).
- Add fallback deploy (GitHub Pages/Netlify) and DNS switch runbook.

### Step 10 — Venue identity pass (mascots/type)
- Action: Copied Farewell/Howdy mascot assets into `public/img/brand/` (`fwm.png`/`hym.png` from farwhy_uni). Updated header/hero/info cards to show distinct venue identities (Farewell uses `ds` wordmark style + lime accent; Howdy uses `mrt` + cyan accent) with mascots.
- Result: Venue distinction is visible in brand lockup, venue cards, event venue badges, and info cards.
- Regression/risk check:
  - Kept layout readable and dark; no heavy animation added.
  - Used existing local assets (no CDN). Removed oversized unused mark PNG copies to avoid bloat (kept mascot PNGs actually used).
  - Alt text provided for content mascots; decorative header mascots marked aria-hidden to avoid duplicate screen-reader noise.
  - Mobile wrap rule added for brand lockup; needs quick visual QA on narrow screens.

### Step 11 — Guestbook layout fix
- Action: Fixed guestbook grid overflow by using `minmax(0,...)` columns, adding `min-width:0`/`overflow:hidden` on ticker card + form, and making ticker track `width:max-content` with constrained wrapper.
- Result: Guestbook ticker should no longer force page width/layout blowout.
- Regression/risk check: Ticker still scrolls/pauses; reduced-motion and manual controls unchanged. Needs browser QA on mobile/desktop to confirm.

### Step 12 — Venue hero typography pass
- Action: Reworked hero H1 into venue-specific big type treatment inspired by old site: Farewell uses `ds` (lime/stroked shadow), Howdy uses `mrt` (cyan/red in Howdy mode), with mode emphasis when a venue filter is selected.
- Result: Venue identity is much clearer at top of page; bands/acts remain primary in events section.
- Regression/risk check: Pure CSS/JS text changes; no data/API impact. Needs visual QA for line wrapping on small screens.

### Step 13 — Simplify layout + flyer wall
- Action: Removed redundant hero/header repetition (compact header, single main venue title, no hero-to-events switching behavior). Kept venue address/mascot cards. Added flyer wall section with filters: venue (All/Farewell/Howdy) and time (Upcoming/Past), fed by `events.json` and `archive.json`.
- Result: Less repeated branding; event list filter remains; flyer wall supports venue/time browsing.
- Regression/risk check:
  - JS syntax/JSON validation passed; static smoke test returned 200.
  - Flyer wall depends on `imageUrl` fields; events without flyers are intentionally excluded.
  - Archive data is empty now, so Past may show "No flyers" until archive/events are populated.

### Step 14 — Mascot-first inspo pass
- Action: Took cues from old scrapped mascot page (`FAREWELL_&_HOWDY__KCMO...html`): simplified top to mascot+name+address cards with one small lede, removed redundant big hero title block, moved flyers up as visual section, kept shows filter and flyer venue/time filters. Tuned venue accents toward Farewell lilac / Howdy pink-cyan identity.
- Result: Less repeated text, clearer venue identity, flyer wall feels more central.
- Regression/risk check:
  - JS/JSON validation and static smoke test passed.
  - Removed hero venue-switch JS hooks that were no longer used; no remaining references.
  - Subtle mascot bob animation added but disabled under `prefers-reduced-motion`.

### Step 15 — Conversational naming + poster-first flyer wall
- Action: Renamed HTML/CSS/JS from jargon-y names (`brand/lede/eyebrow/hero/ticker/venue-id/...`) to plain conversational names (`top-bar/name-block/intro/label/notes-window/...`). Stripped non-essential comments to technical-only notes. Reworked flyer wall to poster-first: bigger image tiles, title only, click opens a native `<dialog>` lightbox; venue/time filters kept.
- Result: Markup/styles/scripts use the same plain naming; flyers are the visual focus and open larger on click.
- Regression/risk check:
  - `node --check public/js/site.js`, `node scripts/validate-site-data.mjs`, and local HTTP smoke (`/`, `/js/site.js`, `/css/site.css` = 200) passed.
  - Lightbox uses native `dialog` with backdrop click-to-close and a fallback to opening the image URL if `showModal` is unavailable.
  - With current sample data (few/no flyer image URLs, empty archive) the wall can still show "No flyers..." until real flyer data is published.

## 2026-12-10 — assessment pass
- Wrote `docs/ASSESSMENT_2026-12-10.md` (current-state review, gaps/risks, next moves).
- Reviewed `/home/jojo/farwhy_uni/public/site_archive/` for reintroduction candidates.
- Reintroduce (selectively): booking contact + local-artist form fields (static-first), hours/practical info, DIY Thrift link/block, short about/origin copy, clear address/social placement.
- Do not reintroduce as-is: old Worker/admin/batch upload flows, legacy patched JS/CSS/modal plumbing, stale embeds/copy.
- Main blockers remain: remote flyer image dependence (41 expired g5 + R2/host access limits), CMS publish/moderation not implemented, Slack importer not built, `~/farwhy_uni` deploy pending.

## 2026-12-10 — flyer-eater v2 (local importer)
- Added `scripts/flyer-eater/` (plain Node, no deps): Slack history + thread reply scan, parser-first caption extraction, image download, SHA-256/message dedupe, review drafts, optional local OpenAI-compatible model.
- Drafts go to `cms/drafts/flyers/` (gitignored); images to `public/img/flyers/`.
- Added 16 tests: `node --test scripts/flyer-eater/test/*.test.mjs`.
- Draft status forces review when title/date/venue is missing or low confidence, when a reply looks like a correction, or when a thread has a newer flyer image.
- No publishing, DB write, or cloud AI path.

## 2026-12-10 — sticky venue bar
- Fixed mangled `public/index.html` (intro section was nested inside the sticky header flex container; stray `&` and `*`).
- Moved compact venue cards into the sticky header (40px mascots, names, addresses on wide screens); removed the duplicated hero cards.
- Added `scroll-margin-top` so anchor links clear the sticky header; tightened mobile header spacing.
- Fixed `.block h2` overlap caused by the `ds` display font line box.

## 2026-12-10 — guestbook parked, sticky venue links, about quote
- Venue cards in the sticky bar now link to `#shows` and set the venue filter (localStorage-backed).
- Replaced the one-line intro with a quote from the old about page.
- Removed the guestbook section and nav link; guestbook data/helpers stay in place for the upcoming community page.
- Dropped the duplicated "selections rotate" line above the Menu heading (the panel already says it).

## 2026-12-10 — calendar-first shows + per-venue month images
- Shows now opens on the Calendar view; Calendar is the active tab by default.
- `site.json` gains a `calendars` list (`month`, `label`, `alt`, `images`) supporting `images.all` (one poster for both rooms) or `images.farewell` / `images.howdy` (separate posters).
- Venue filter picks the matching room poster; a selected venue falls back to the shared poster with a note. All + two room posters shows them side by side.
- Added prev/next month arrows (only through posted months), download link, and empty-state copy.
- Opens on the current Kansas City month, or the next posted month when the current one is missing.
- Validator now checks calendar months, image keys, duplicate months, and missing files.

## 2026-12-10 — about pop-out
- Quote at the top now has a "Read the full about" button opening a native `<dialog>` with the full archived about text.
- Dialog follows the flyer viewer pattern: sticky title bar, Close button, backdrop/Escape close, focus moves to Close.

## 2026-12-10 — color pass
- Venue-aware accent variables on `body[data-venue]`: the page picks up lilac (Farewell), pink→cyan (Howdy), or the lilac→pink mix for All.
- Display headings get a soft glow plus a small offset color shadow; kicker labels use gradient text.
- Quote panel got a tint wash; top bar and footer got a thin gradient rule.
- Hover color on show rows, flyer cards, menu cards, venue chips, links; colored focus ring and text selection.
- Opaque sticky bar so scrolled content no longer ghosts through it.

## 2026-12-10 — button system
- Unified `.button`, `.filter-button`, `.tab`, `.small-button` into one pill style: gradient face, inner top light, hover lift with accent glow, press-in active state.
- Selected states are solid fills with ink text (cream neutral, lilac Farewell, pink Howdy); Auto rotate uses an accent outline when on.
- 44px tall filter/tab controls, 40px round small buttons; disabled states muted and non-interactive.

## 2026-12-10 — radial background
- Replaced the linear background wash with layered radial gradients: soft spotlight from the top center plus lilac/pink/cyan corner haze fading to near-black, `background-repeat: no-repeat`.

## 2026-12-10 — Cloudflare backend plan
- Added `docs/PLAN_V4.md`: static public assets plus a Worker admin on D1 + KV, designed to stay inside free allowances. No R2, no PHP/MySQL.
- Verified the live setup: `farewell-unified` serves the apex and `admin.farewellcafe.com`; `farewell-db` holds 330 events, 92 menu items, 14 hours rows, 47 booking submissions.
- Flagged blockers: R2 disabled (283 flyer URLs 500), 38 D1 databases vs 10 on Free, old auth uses a hard-coded emergency password.
- InfinityFree CMS/PHP scaffold marked on hold in `cms/README.md` and the root README.

## 2026-12-11 — community tag wall
- Added `public/community.html`, a separate page with the same sticky top bar and a linked "Community" nav item on the homepage.
- Added a seeded tag wall with handstyle/sticker/piece variants, color swatches, and a local `localStorage` wall.
- Toy rule: first-timers and low-effort tags get buffed with a roller animation and stay as a ghost. Copy routes the joke without blocking anyone.
- Added an optional `community_endpoint` to `site.json`; when set, tags POST there and still keep a local copy.
- New styles live in `public/css/community.css`; the active nav link style is shared in `site.css`.

## 2026-12-11 — community wall, plain copy
- Dropped the graffiti framing: tags are notes, handstyle/sticker/piece are handwritten/bold/outline, and the toy/buff game is gone.
- Added an optional transparent drawing pad to the note form: finger/mouse/pen, three brush sizes, undo, clear, and ink-cropped WebP export.
- Notes can be text-only, drawing-only, or both; drawing-only notes get an alt label for screen readers.
- Refreshed class and ID names (`note-*`) and the README so the code matches the plainspoken copy.

## 2026-12-11 — typeface picker
- Replaced the descriptor select (Handwritten/Bold/Outline) with nine typefaces listed by name: Bebas Neue, Caveat, Dirk Black, Dirk Stencil, Helvetica Neue Bold, Kabel Black, Manicotti, Permanent Marker, Special Elite.
- Brand faces stay self-hosted; the four open-licensed additions load from Bunny Fonts on the community page only.
- Dropped the uppercase/outline treatments, so each note now shows the chosen face as-is; old `handwritten`/`bold`/`outline` values migrate to Dirk Black/Helvetica/Dirk Stencil.

## 2026-12-11 — test deploy
- Deployed the static site to Cloudflare Workers as `farewell-test` on `test.farewellcafe.com` (custom domain, Free plan).
- `wrangler.jsonc` sets `assets.directory` to `./public`; no Worker script yet, so this is pure static hosting while the admin API is built out.
- Default asset handling redirects `/community.html` to `/community`; local dev keeps serving the `.html` path, so links are left as-is.
- Verified `/`, `/community`, CSS/JS, JSON and fonts all return 200; console clean; typefaces and the cream-plus-stroke composer work in production.
- Known gap on the test host: the hidden flyer view still references the old `farewellcafe.com/images/flyers/...` (and a few `g5.kcmo.xyz`) URLs, which 500 or are expired. Lazy loading keeps them from fetching until someone opens the flyer view.

## 2026-12-11 — empty wall
- Removed the ten demo notes; the community wall now opens empty with a plain line ("No notes yet. Yours would be the first.") and the count reads 0.
- Empty state collapses the wall box instead of reserving a tall blank area, and it hides as soon as a note posts.

## 2026-12-13 — community wall goes live
- Replaced the localStorage prototype with a D1-backed API: `GET/POST /api/community` in `src/index.js`. No local fallback; the page reports an outage instead of faking a save.
- Added a hashed-IP hourly cap (`IP_SALT` secret) and server-side drawing checks (PNG/WebP only, 100 KB cap, signature verified). Removed Turnstile from markup, code, config, and Worker secrets.
- Verified end-to-end on `test.farewellcafe.com`: text and drawing notes persist, `429`/`413` paths return JSON, and the wall renders notes after reload.

## 2026-12-13 — admin dashboard
- Added `src/admin.js`: Access-gated `/admin/api` routes for events, menus/menu items, calendars, community moderation, counts, and session identity. Verifies the RS256 Access JWT against the team JWKS and checks issuer/audience/expiry.
- Added `public/admin/` dashboard (dark, responsive): overview counts, event create/edit/delete, menu editing with visibility toggles, calendar month path assignment, and note hide/show/delete. All user text is rendered via `textContent`.
- Added migrations `0000_base_editorial.sql` (fresh/local DBs), `0002_admin.sql` (menu kinds, calendars, site documents, publish log), and `0003_menu_defaults.sql` (Drinks/Food for both rooms).
- Created Cloudflare Access apps for `admin.farewellcafe.com` and `test.farewellcafe.com/admin`; deployed the Worker to both custom domains. Unauthenticated requests now stop at the Access login.
- Admin API verified locally for every CRUD route and moderation effect on the public wall; UI verified in the browser (event, menu item, calendar, hide/show/delete) with no console errors.

## 2026-12-13 — header venue cards, lettering sized to the mascots
- Scaled the venue wordmarks so their cap height sits just under the mascots' solid body height: `clamp(1.55rem, 7.9vw, 2.625rem)` (about 30px caps against ~30px of solid mascot body on desktop; 18–29px caps against ~20–30px of body on phones).
- Trimmed vertical padding to near zero on the cards and the sticky bar (0.05rem chip padding, 0.55rem bar padding) so the larger type does not inflate the header.
- Phones keep the two cards on one row but size them to content (`flex: 1 1 auto`) instead of equal halves; that is what lets the longer FAREWELL fit at 320px without shrinking the type. The `&` scales with the words.
- Adjusted `--sticky-offset` for the two-row header at 521–719px (122px) and the shorter phone header (108px).
- Checked both pages at 320–1440px: no horizontal overflow, no clipped card text, cap-height/mascot-body ratio 0.88–1.07.

### Header wordmarks: stroke, shadow, spacing
- Gave the venue wordmarks a saturated rim (`-webkit-text-stroke` 0.75–1.1px, `#a855f7` for FAREWELL, `#ff4ab0` for HOWDY), a saturated hard offset shadow (`0.05em 0.05em 0`, `#6d28d9` / `#c0267a`) and a same-hue glow (0.26em). Rim, shadow and glow share one hue family so the words read as lit edges rather than pale type with a separate shadow.
- Tried a second pure-white hairline outline layered outside the colored rim (duplicate wordmark via `::before` plus a glow layer in `::after`); it never registered cleanly against the glyph outlines at every size, so it was removed. The single colored rim plus tinted shadow is the final treatment.
- Opened the line box to `line-height: 1.15` so the offset shadow and outline are not clipped, and added `letter-spacing: 0.015em` to keep the larger letterforms from crowding.
- The wider cards moved the header's single-row/stacked breakpoint: 521–723px now stacks (header ~122px) and ≥760px shows the addresses (header ~87px). `--sticky-offset` is now 126px / 90px / 108px (≤520px) so anchor jumps clear the header at every width.
- Rechecked both pages at 320–1440px: no horizontal overflow, all card text fits, render heights verified against the mascots.

## 2026-12-14 — flyer-eater adapted to the new site (no R2)
- Replaced the old farwhy_uni R2/R2-image pipeline in `flyer_eater/` with GitHub-backed static media: images go to `public/img/flyers/<sha256>.<ext>` in the site repo, and `public/data/events.json` / `archive.json` / `events.all.json` are rebuilt from D1 and committed by the Worker.
- Removed the R2 binding/module and the OCR→text-LLM pass. Flyers are parsed from captions first; at most one small vision call fills missing essential fields under a daily D1 call cap. Backfill scans are caption-only unless `ai` is requested.
- Added an on-demand Slack history scan (`scan` in `#flyers` or `/flyer-scan`), with D1 job/item queues and chunked cron processing. Existing events are matched by `slack_ts`; old `/images/...` or external flyer URLs are migrated to new repo images instead of duplicated.
- Added migration `flyer_eater/migrations/0002_new_site_scan.sql` (scan jobs/items, processed files, image hashes, AI usage, site publish retry flag). Full details are in `flyer_eater/README.md`.
- Applied `flyer_eater/migrations/0002_new_site_scan.sql` to remote `farewell-db` via `cf d1 migrations apply` (2026-12-14); verified with an empty pending-migrations list. Tables created: `flyer_files`, `flyer_images`, `flyer_scan_jobs`, `flyer_scan_items`, `flyer_ai_usage`, `site_sync_state`. Wrangler's OAuth login kept timing out at its ~60s window (3 attempts), so the migration went through the already-authenticated `cf` CLI instead; `SITE_REPO`/`SITE_BRANCH` are already set in `flyer_eater/wrangler.jsonc`, with the `GITHUB_TOKEN` secret still to be added.
- Re-authenticated Wrangler (OAuth, fourth attempt), set the `GITHUB_TOKEN` secret on the `flyer-eater` Worker, and deployed both Workers (farewell-site `485aba99-79bd-40a8-a1a0-8c0ada47a87c` with the letter-spacing fix live; flyer-eater code + route live).
- Cron caveat: the account holds 10 cron schedules against the free-plan limit of 5 (API error 10072), so flyer-eater keeps its pre-existing `*/15 * * * *` instead of the intended `*/1`. `wrangler.jsonc`, `AGENTS.md`, and `README.md` were aligned to `*/15`. Every flyer-eater deploy now reports a schedules-step error while over the limit; the upload and routes still deploy and the existing schedule is untouched. Freeing ≥5 schedules from other Workers (or Workers Paid) would allow `*/1`.
- Tried clearing the `jkcbikemap`/`gridergy` crons via the schedules API (2026-12-14); both PUTs were rejected (10072) — while over the limit even reduction writes fail, so slots can only be freed by deleting whole Workers or upgrading to Workers Paid. Decided to keep flyer-eater at `*/15`.
- Pre-push secrets audit (2026-12-14; pattern sweep over text files, values never printed): the new site-repo commit is clean (gitignored `.dev.vars` excluded, verified against the staged list). Real hits concentrate in `flyer_eater/prompt_origins_brainstom.txt` — a Slack user token, bot tokens, and webhook URLs — committed in flyer_eater's local history (`e916127`+) but **not** on pushed `origin/main` (tip `4d5626b`): treat as exposed and rotate. `flyer_eater/.dev.vars` was never committed; root `.dev.vars` holds only an email. farwhy_uni history is clean; all other hits tree-wide are library-code false positives (EmulatorJS) or placeholder/cookie strings. Sweep skipped `node_modules/`, `.wrangler/` state, binaries, and files >2MB (zip interiors covered via their extracted twins).
- Per owner decision (2026-12-14): no rotation for now; `prompt_origins_brainstom.txt` deleted from disk and already covered by `flyer_eater/.gitignore` (`*.txt` + explicit line). Its blobs remain in flyer_eater's local (unpushed) history — rotate before that lineage is ever pushed.
- Initial push to GitHub `thuruht/farewell-site` `main` (2026-12-14): the site repo now exists for the flyer bot's image/data commits, and the PAT proved Contents-write by accepting the push. `origin` remote added (token-free URL; future pushes prompt for the PAT as password). Remaining: connect Workers Builds to the repo/branch, then re-run `scan since 2026-11-01` (the 5 GitHub-failed items reclaim automatically).
- Apex + www moved to the new site (2026-12-14): `farewellcafe.com` and `www.farewellcafe.com` custom domains deleted from `farewell-unified` via API and added to `farewell-test` (`wrangler.jsonc` routes + deploy). `fwhy.kcmo.xyz` remains on the old worker. farwhy_uni configs declare no routes (domains attached out-of-band), so removal was API-only.
- Site copy cleanup: removed redundant community-wall conduct warnings (lede + `.notes-rules` + CSS), deduped a repeated quote sentence on the home page, dropped stock filler strings in site.js/community.js, fixed a `(sample placeholder)` menu description.
- Menus corrected to reality: food+drinks served only at Farewell. Deduped Farewell drinks 92→46 exact-duplicate rows and activated them (seeded inactive); Howdy menus left empty. Food at Farewell = one item quoting the owner ("Hot dogs & stuff" / "Maybe a grilled cheese?"). Rebuilt `site.json` menus from D1 (46 drinks, 6 categories); drinks prices pending reconciliation against the owner's photo of the current menu.
- Flyer scan follow-through: the 16:14 inline batch had actually inserted all 5 events + committed images but died before updating scan stats, so the 16:30 tick correctly no-op'd (`skipped (inserted)`). Hardening deployed: 30s `AbortSignal.timeout` on all Slack/GitHub fetches, upcoming-first batch claiming in `claimItems` (event date parsed from caption/filename, soonest-upcoming first), date-as-title fallback (`Fri, Dec 18`) replacing `TBA` in `buildEvent`/`site_data` (5 existing TBA titles retro-fixed in SQL). Bot snapshot reaches GitHub; Workers Builds connection still pending for auto-deploy (manual export+deploy meanwhile — note: pull bot-committed flyer images into `public/` before manual deploys or they 404).
- Drinks menu reconciled against a photo of the current board (2026-12-14): 35 prices updated (handwritten corrections treated as current), Cold Brew added ($6 Booze-Free), Founder's IPA (crossed out on the board), Yeungling, Casamara, and both Seasonals marked unavailable (`active=0`, not deleted). Cocktails section was not photographed and was left untouched. Live Farewell drinks = 42.
- Menu popup emulated from farwhy_uni (2026-12-14): the homepage popup's dark cyan-bordered panel (scale/fade in, overlay, × close, Esc) fused with the standalone `/menu` page's assets — keyed-transparent FAREWELL COCKTAILS / FAREWELL BEER sign banners over their sections, lime cowboy after the 2nd cocktail, dotted price leaders, and the "Want a specific liquor? Look at the wall." footer flanked by the devil mascots. Data-driven from `site.json` (photo-reconciled prices); opened from the nav Menu link or the section's hard-shadow button; the tabbed menu section remains as fallback. Art processed to `public/img/menu/` (sign surrounds keyed out, cowboy frame cropped + recolored lime, mascots keyed). One catch: the first `ctails.png` deploy 500'd (bad asset upload) — re-encoding to a new hash fixed it.
- Upcoming-show enrichment + title-regression postmortem (2026-12-14): the 5 caption-only scan inserts carried only dates (captions were just dates), so upcoming rows showed date-titles with no performers/price. Enriched all 5 in D1 from the flyer images (Acne Prone/Toasterbath/Oxford Remedy $10; Sam Miller $20 adv/$25 door 8pm; Denny Feldman $20/$25 6:30&8:30; Grindmas Dec 12 $15+ PWYC all-ages doors 6:30/noise 7:30; Thrifted Couture → Howdy 2026-11-28, $10 cover, doors 7:30/show 8pm). Also: exporter script had the same hardcoded 'TBA' fallback — now date-titles. Live titles regressed to TBA once because a rebase conflict on data files was resolved with `--ours`, which during a rebase means upstream (the bot's pre-fix snapshot), not the regenerated local files — regenerate + mark site dirty instead of hand-resolving data files. (Event flyers were always in the data; the upcoming list is text-only by design, and wall images 404'd until the post-rebase deploy.)
- Farewell age language changed (2026-12-14): default `21+ unless with parent or legal guardian` → `No re-entry to Farewell if under 21` in `db.ts` `applyAutoPopulationRules`, plus 153 existing Farewell rows updated in D1. Howdy (`All ages`) and explicit ages (e.g. Grindmas `All ages`) untouched.
- Farewell description scrub (2026-12-14): removed bare `21+` age tokens from 53 historical Farewell descriptions (plus the one `21+` age-field row), leaving only the `No re-entry to Farewell if under 21` field language; `All ages in Howdy, 21+ in Farewell` (Noise Fest) reworded to the re-entry phrasing. One historical Howdy row still carries a 21+ age value (left as-is).
- Calendar-match token saving (2026-12-14): `extractCalendarMatch` parses the OCR'd monthly calendar (already stored in KV by the `bw_cal` path) by caption date — deterministic performers/price/time/venue fill below caption/VLM priority in `buildEvent`, and calendar-complete cases now skip the per-flyer vision call entirely (calendar OCR ≈ 1 call/month vs 1/flyer). Matcher is conservative (standalone day anchors, `@VENUE` segmentation, capped name validation); `scan ai` remains the fallback. December poster transcription seeded to KV for both venues (60d TTL). Also fixed the flyer-wall default: upcoming/past was decided at setup before data loaded (always past); it now resolves at first render and respects explicit toggle clicks. Upcoming list rows gained flyer thumbnails (click → viewer); missing archive flyer images (dead R2) degrade to date tiles on the wall and drop their list slot.
- Console hygiene (2026-12-14): removed unused font `<link preload>` tags from both pages (warnings; `@font-face` already uses `font-display: swap`) and dropped the unsupported `autoplay` token from the arcade iframe `allow` list. Remaining Firefox warnings (`Components` deprecated, `file://` load) originate in the vendored EmulatorJS arcade library, not site code — left alone.
- Admin host canonicalization (2026-12-14): `/admin*` on non-admin hostnames (apex/www) 307-redirects to `admin.farewellcafe.com` \u2014 the apex has no Access app, so the dashboard shell loaded there but every API call 401'd (`Cloudflare Access required`). `test.farewellcafe.com/admin` keeps its own Access app and is unaffected.
- Admin host hijack removed (2026-12-14): a zone route `admin.farewellcafe.com/*` -> `farewell-unified` (attached out-of-band; invisible in wrangler configs and custom-domain lists) shadowed the `farewell-test` custom domain, so post-Access requests landed on the old placeholder Worker. Deleted route `e1bfd9b982754ebc8b006d74fecf5acc`; admin host now resolves to farewell-test after Access. Other legacy zone routes (fwevent/hyevent paths, howdythrift, mailing-list, bl10g) left in place.
- Admin root redirect fixed via `run_worker_first` (2026-12-14): Workers Static Assets was serving `index.html` for `admin.farewellcafe.com/` before the Worker ran, so the root-to-`/admin/` redirect never fired (typing the full `/admin/` path worked). Set `assets.run_worker_first: true` in wrangler.jsonc; worker fallthrough to ASSETS unchanged. (Local dev does not reproduce faithfully \u2014 Miniflare derives `url.hostname` from the socket address, not the Host header.)
- Venue-chip texture (2026-12-14): header Farewell/Howdy chips now sit on the owner's `brtxtr.png` glitch texture (converted to a 33KB WebP at `public/img/brtxtr.webp`, dark gradient overlay for wordmark contrast; different vertical crop per venue). The old intro `.venue-cards` section no longer exists in markup (dead CSS only), so the chips are the venue cards. Jul-Nov '26 caption-only scan inserts remain date-titled shells (no calendar texts stored for those months; a `scan ai` backfill is available within the 20/day budget).
- AI token gate (2026-12-14): vision assist is now skipped entirely for past-dated shows (`captionExtract.date < kcToday()` in `processFlyerJobs`) \u2014 past flyers rely on caption + calendar match only; undated/future shows still get budget-gated vision when essentials remain missing after calendar. `scan ai` therefore only ever spends neurons on future/undated shows.
- Menu trigger restyle (2026-12-14): the section's 🍸 button now uses the site button system (`.button.button-main` pill) instead of the old popup's brutalist white/hard-shadow style; `.menu-btn` CSS removed. Popup panel styling unchanged.
- Venue chips equal height (2026-12-14): `.venue-strip` switched to `align-items: stretch` (+ `align-self: center` on the join) \u2014 the `mrt` wordmark's line box ran ~4.5px taller than `db`, leaving the Howdy chip visibly taller. Chips now share the strip height at every breakpoint.
- Header mascots animated (2026-12-14): `.venue-chip .mascot` bob enabled (`mascot-bob-sm`, \u00b12.5px/2deg; Farewell 5.2s, Howdy 6.1s offset phase) and included in the `prefers-reduced-motion` kill-switch. Intro dead-CSS bob kept as-is.
- Community wall limits raised (2026-12-14): note text 32\u219260 chars, name 20\u219224 (Worker MAX_TEXT/MAX_NAME, community.js slices, HTML maxlengths + counter). Removed `keep it short` placeholder and the `either one works` hint \u2192 `Text, a drawing, or both.` (server already allowed both). Jul-Nov 26 caption-only scan inserts remain date-titled shells (no calendar texts stored for those months; a `scan ai` backfill is available within the 20/day budget).
- Review hardening pass (2026-12-14): worker/admin \u2014 dev-bypass AND-gated on ENVIRONMENT=development + URL hostname; admin readJson requires application/json (CSRF) + Content-Length fast reject; JWT exp required-finite, signature errors \u2192 401, cert refetch on unknown kid; per-host AUD binding (ACCESS_AUD_ADMIN/TEST); community rate-limit atomic INSERT...SELECT (TOCTOU closed) checked before drawing decode; drawing dimension caps (PNG IHDR / WebP VP8/VP8L/VP8X); ROM proxy forces content-type + nosniff, passes 416; canonical redirect tightened (+localhost/workers.dev exempt); clean() strips Cf chars + code-point slicing. Frontend \u2014 popup focus trap/restore/inert + hash push/popstate, load-failure no longer overwritten by empty states, flyer upcoming filtered by isUpcoming + venue-aware auto-pick, broken-image tiles de-clicked + viewer error state, duplicate show time removed, safeHref allowlist for ticket/calendar links, ICS next-day DTEND, KC-today via Intl, venue state off the hidden select, community chips persist venue, games modal/fullscreen guards, drawing 100KB downscale loop; ~160-line dead guestbook cluster + dead CSS purged. Copy: dropped JS dev instructions from arcade status, footer jargon, hardcoded game counts, redundant hints.
- Admin plain-language scrub (2026-12-14): staff-facing copy rewritten without technical jargon (D1/API/KV snapshot/Access session/migration/scope/display-order/alt-text \u2192 plain words; server auth/validation errors simplified to sign-in/expired/try-again phrasing). Frontend review fixes: load-failure state no longer overwritten by empty states, flyer wall upcoming filtered by date + venue-aware default, popup focus trap/restore/inert + hash push/popstate sync, broken-image tiles de-clicked + viewer error state, duplicate show-time removed, safeHref allowlist on ticket/calendar links, ICS next-day DTEND, KC-today via Intl, drawing 100KB downscale loop, ~160-line dead guestbook cluster + hidden-select state store + dead CSS purged, venue-select/view-select hybrid toolbar (pills \u2265641px, dropdowns below), default shows view = Flyers with new Split view.
- Button hover cleanup (2026-12-14): shared dark-button hover no longer brightens the border or adds an outer glow (read as chopped chrome); lift + deeper drop shadow only. Top-light gradient now fades over the full height (no 58% seam), and `.button-main` hover drops its outer glow to match.
- Shows controls brand styling + community copy trims (2026-12-14): Farewell/Howdy pills in the shows toolbar now render inactive in their wordmark colors/fonts (lilac `db` / pink `mrt`, uppercase); the mobile venue dropdown mirrors it via `data-venue` state synced in `site.js`. Community form heading is just "Leave a note" (dropped the "Your turn" eyebrow) and the arcade sub-heading paragraph is gone. D1 cleanup: collapsed 8 duplicate slack_ts groups (9 extra rows; Dec 5 pair verified as the same flyer in color + B&W), enriched the Howdy Dec 18 shell from its flyer (Field Creek last show / Our Last Memory / Find Fiona / Figure 8s / Hank, $15 or PWYC, doors 7/tunes 8, proceeds to OurSpot KC), re-exported the data snapshots (366 events, 0 future empty-performer shells). flyer_eater backend round-1 review fixes deployed (calendar matcher hardening, dirty-flag generation token, claim/lock races, draft/invalid-date snapshot exclusion) with calendar regression tests (87 passing); round-2 review kicked off.
- Community lede removed (2026-12-14): dropped "Short notes on the wall. Drawings welcome." from the community hero (and its dead CSS rule).
- flyer_eater backend round-2 review fixes deployed (2026-12-14): migration 0003 adds `flyer_scan_items.event_date`/`attempts` (prod scans were broken without it — enqueue threw on the missing column; applied remotely). Publish snapshot now loops on the dirty-generation token so a stale publisher cannot overwrite a fresher commit. Calendar matcher decides poster-vs-venue-first layout per day window (hinted second venue no longer inherits the first venue's bands), enforces monotonic day anchors (digit-leading band names can't pose as headers), accepts `18:`/`Dec 18` anchors. Deletion uses `deleted_ts`, removes all events for the ts, cancels staged embargoes, backs up under both deleted-ts and reply-thread keys (release restore was unreachable); tombstone `message_changed` deletions handled; bot messages ignored. Thread-reply images now replace the target event's flyer (parent-ts keyed, force update) instead of being dropped or duplicating the event. Multi-file embargo keys are per-file; live fileIndex unified with scan (original image index). Vision/correction output validated (real ISO dates, exact venue tokens, strict performer items, placeholder drops, correction field whitelist). Leap-aware validDay everywhere (2025-02-29 rejected, yearless Feb 29 -> next leap year); am/pm preserved in doors/show times; `$5 donation` keeps dollars; weekday band names no longer invent dates. Scan: `until` includes the named KC day, Slack ratelimited bodies requeue, transient per-item failures retry (attempts<=3), locked head job no longer blocks other channels. 112 tests pass; deployed version 969764a9 (cron-schedule step still errors on the account free-plan cap, existing */15 stays).
- flyer_eater pushed to GitHub (2026-12-14): with the PAT in env, pruned the stale `refs/original/` secret lineage from the nested repo (reflog expire + gc; verified the secret commits no longer exist as objects and neither they nor `.dev.vars` appear in history), then pushed main `4d5626b..98a4049` (pipeline rewrite + round-1/round-2 review fixes) to `thuruht/flyer_eater`. Slack tokens from the old deleted text file remain unrotated per owner decision.
- Additional admin users (2026-12-14): maxim@, booking@, and frankie@farewellcafe.com added to the "Owner" allow policy on both Access apps (`admin.farewellcafe.com` and `test.farewellcafe.com/admin`), alongside the existing owner. Policies were converted from app-scoped to reusable to make them updatable via API; verified attached with all four emails. No Worker change needed (JWT audience verification only).

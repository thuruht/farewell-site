# Farewell / Howdy v3.1 Plan (A + C Hybrid)

> **Superseded in part (2026-12-10):** the backend moved from InfinityFree/PHP/MySQL
> to a Cloudflare Worker + D1 + KV on free allowances. See `PLAN_V4.md`.
> The public-site phases and UX decisions below still stand.

## Decision
Use **A + C**:
- **A (static-first public site):** public site is static HTML/CSS/JS reading published JSON + images. No D1/KV/R2/Workers AI required for visitors. Can be hosted on Cloudflare Pages/static and mirrored to GitHub Pages/Netlify.
- **C (InfinityFree CMS + MySQL):** InfinityFree hosts admin/CMS, MySQL, guestbook submission/moderation endpoint, draft queue, and publish/export tools.
- **Glue:** InfinityFree CMS publishes versioned static bundle (`data/*.json` + optimized images/assets) to Git. Git = public source-of-truth snapshot; MySQL = editorial working DB.

## Core rules
- Public site never needs MySQL/Workers AI to render.
- Admin/CMS can be down without taking down public site (latest published snapshot still serves).
- AI is optional: parser/caption/rules first, local model second, cloud model never required.
- Human review before publish. No silent public overwrites.
- Every published change is versioned (Git commit/export + DB publish log).
- KC timezone for events: `America/Chicago`.

## What to keep / change / drop
| Feature | Decision | Notes |
|---|---|---|
| Monthly calendar image (combined) | Keep | Hero/fallback; fastest monthly update path. |
| Upcoming events list/cards | Keep + improve | Primary show view from JSON. |
| Month/calendar view | Keep | Secondary view; list must work on mobile. |
| Flyer slideshow/gallery | Keep | Manual controls, optional slow autoplay. |
| Event detail modal | Keep | Flyer/details/ICS/ticket/source. |
| ICS save-to-calendar | Keep | Client-side per-event ICS. |
| Guestbook ticker + leave note | Keep + fix | Slow default, speed controls, pause, reduced-motion. |
| Venue info/hours/socials/booking | Keep | Clear static content. |
| Drinks menu | Keep | Structured JSON; readable text. |
| Food menu | Keep (new) | Complements drinks; same structured model. |
| Archive/past shows | Keep | Needed for history/backfill. |
| Admin event CRUD | Keep | Simple, safe, mobile-friendly. |
| Flyer-eater auto-draft | Keep + improve | History/replies scan, parser-first, optional local model. |
| Blog/news | Optional/defer | Replace with small Updates block unless actively used. |
| Featured videos | Optional | Hide unless maintained. |
| About page | Merge | Fold into Info/footer. |
| Comical/overloaded layout | Drop | Calm dark layout, keep fonts/brand accents. |
| Public dependency on D1/KV/R2/Workers AI | Drop | Static JSON/assets for public view. |

## Phase 0 — Stabilize, secure, decide
- [ ] Deploy current `~/farwhy_uni` calendar update (`npx wrangler login`, `npx wrangler whoami`, `npx wrangler deploy`) — code pushed as `a36e413`, deploy still pending.
- [ ] Smoke-test live holding page (calendar image, labels/addresses, guestbook, mobile).
- [ ] Confirm canonical repo/branch and clean workspace for `flyer_eater`.
- [ ] Rotate exposed secrets (Slack bot/signing, PayPal MCP secret, old Wrangler tokens, reused creds).
- [ ] Replace plaintext git credential storage with SSH key or `gh auth login`.
- [ ] Set canonical git identity and document it.
- [ ] Copy only safe config from old home; do not copy tokens/auth DBs.
- [ ] Confirm: InfinityFree=admin/DB only, custom PHP CMS, CF static primary + GH Pages fallback.
- [ ] Pick admin subdomain (`admin.farewellcafe.com`) and fallback URL.
- [ ] Define publish contract: MySQL -> JSON + optimized images -> Git/static bundle.

## Assessment (2026-12-10)
- See `docs/ASSESSMENT_2026-12-10.md` for the reviewed current state, gaps, and archive-reuse decisions.
- Key gaps to resolve next: make flyer images self-contained in the static snapshot, add compact Hours/Booking/About/DIY Thrift info, build Slack history/replies importer (parser-first, human review), implement CMS publish/moderation flow, deploy pending `~/farwhy_uni` update.

## Phase 1 — Static public snapshot
- [ ] Create canonical data files: `public/data/events.json`, `public/data/archive.json`, `public/data/guestbook.json`, `public/data/site.json`.
- [ ] Define JSON schemas/field names (reuse normalized event shape).
- [ ] Export current D1 events into JSON (upcoming + archive split by KC date).
- [ ] Copy/optimize flyer/calendar images into `public/img/` with stable filenames.
- [ ] Add image manifest/paths in JSON.
- [ ] Public JS reads local JSON first; no hard API dependency for normal viewing.
- [ ] Add `last_published` metadata and validation script.
- [ ] Set up GitHub Pages/Netlify fallback deploy for same `public/` snapshot.
- [ ] Document emergency fallback/DNS switch.
- [ ] Acceptance: static host shows calendar/events/menu/guestbook with no Worker/DB.

## Phase 2 — Dark mode v2 UI/UX (public)
- [ ] Create dark design tokens (#rrggbbaa) and spacing/type scale.
- [ ] Keep fonts/brand feel (`db/mrt/ds/hnb2/kb`), reduce clutter.
- [ ] Layout: nav, calendar hero, upcoming events, flyer gallery/slideshow, guestbook, menu/info/socials/booking, footer.
- [ ] Events UX: venue filter, list+month view, readable cards, modal/detail, ICS download.
- [ ] Slideshow UX: manual controls, optional slow autoplay, pause on interaction.
- [ ] Guestbook UX: slow default, speed control, pause/play, hover/focus pause, prev/next, leave-note form.
- [ ] Guestbook motion: duration based on content width; reduced-motion => static/manual.
- [ ] Persist guestbook prefs in localStorage.
- [ ] Menu UX: Drinks/Food tabs, venue toggle if needed, category lists, tags/status.
- [ ] Accessibility pass: contrast AA, focus, keyboard, semantics, alt text, 44px targets.
- [ ] Performance pass: optimized images, lazy-load, minimal JS.
- [ ] Acceptance: mobile user can find this month’s shows and leave a note in <10s.

## Phase 3 — InfinityFree CMS + MySQL
- [ ] Provision InfinityFree PHP/MySQL + admin subdomain + SSL.
- [ ] MySQL schema: users,sessions,venues,events,event_media,event_sources,guestbook_notes,menu_items,site_settings,draft_events,publish_log,scan_cursors.
- [ ] Indexes/constraints for dedupe (venue+date+normalized title, image hash, Slack IDs).
- [ ] Admin auth: password_hash/verify, CSRF, secure sessions, login throttling.
- [ ] Dashboard: drafts needing review, pending notes, last publish/scan/backup warnings.
- [ ] Events CRUD with venue defaults, duplicate warning, preview, draft/publish.
- [ ] Archive view/search/filter by venue/year/month.
- [ ] Calendar/month upload flow.
- [ ] Guestbook moderation queue (approve/hide/delete).
- [ ] Menu editor: Drinks/Food tabs, categories/items, sort, status, tags, preview.
- [ ] Publish action: validate -> export JSON + optimized images -> Git commit/PR or ZIP.
- [ ] Backup jobs: MySQL dump + media export; restore test.
- [ ] Acceptance: staff can update show/menu/calendar/guestbook and publish without code.

## Phase 4 — Flyer-eater v2 (history scan, replies, low-token, local-model optional)
- [ ] Inventory Slack channels/history scope and configure minimal read scopes.
- [ ] Incremental scan cursor + manual backfill; fetch thread replies.
- [ ] Capture provenance (channel, ts, permalink, author, caption, replies, file IDs, image hash).
- [ ] Dedupe/classify: new draft, possible duplicate, possible update, archive candidate, ignore.
- [ ] Detect update signals in replies (date/time/venue/lineup/price/cancelled/new flyer).
- [ ] Parser-first extraction (0 tokens default) using existing caption/normalization rules.
- [ ] Field-level confidence/source metadata.
- [ ] Optional local model (Ollama/LM Studio on old laptop) only for missing/uncertain fields.
- [ ] Image preprocess before model (resize/compress/crop); strict JSON schema; low max tokens.
- [ ] Cache by image_hash+caption_hash+prompt_version.
- [ ] Admin review queue with evidence + diff; human approve before publish.
- [ ] Archive backfill mode for old flyers.
- [ ] Track accuracy/tokens/latency/correction rate.

### Phase 4 status (2026-12-10)
- [x] Local, parser-first history/reply importer in `scripts/flyer-eater/` (drafts only, no publish).
- [x] Provenance (channel, ts, permalink, author, caption, replies), image SHA-256, message/file dedupe.
- [x] Reply correction signals + newer-flyer-image warnings force human review.
- [x] Optional local OpenAI-compatible model for missing fields (LM Studio/Ollama), no cloud fallback.
- [ ] Retry/report tuning, OCR for image-only flyers, CMS review queue integration, archive backfill run.

## Phase 5 — Guestbook v2 + public submission (on hold)

The guestbook UI was removed from the homepage on 2026-12-10 while a separate
community page is designed. `public/data/guestbook.json`, the ticker/form helpers
in `public/js/site.js`, and the `guestbook_endpoint` config remain unused but
intact for that build.

- [ ] Public ticker controls: Slow/Med/Fast, pause/play, prev/next, open notes.
- [ ] Default slow; duration based on content width; pause on hover/focus.
- [ ] Reduced-motion = static/manual.
- [ ] Persist prefs in localStorage.
- [ ] Submission endpoint: honeypot, rate limit, length/content checks, pending state.
- [ ] Admin moderation and publish approved notes to `guestbook.json`.
- [ ] Acceptance: calm/readable ticker; anyone can slow/pause immediately.

## Phase 6 — Handoff, reliability, cleanup
- [ ] Runbooks: calendar post, show post/edit/cancel, menu update, guestbook moderation, flyer scan/backfill, publish, rollback.
- [ ] Emergency runbook: host down, DNS switch, restore DB/static snapshot.
- [ ] Train 2+ staff/admins with real publish drill.
- [ ] Checks: last publish/scan/backup age, broken image/link check.
- [ ] Remove/disable unused public runtime endpoints.
- [ ] Final acceptance: fallback static site works; admin can publish; scan creates drafts; guestbook controllable.

## Public UI/UX quality bar
- [ ] Dark mode readable (AA contrast), restrained accents, consistent spacing.
- [ ] Fonts/brand recognizable.
- [ ] Upcoming shows visible without hunting.
- [ ] Mobile one-handed; no horizontal scroll.
- [ ] Guestbook can be slowed/paused immediately; reduced-motion supported.
- [ ] Flyers load fast and open clearly; missing-flyer fallback.
- [ ] Actions give feedback (loading/saved/submitted/failed).

## Admin UI/UX quality bar
- [ ] Dashboard shows what needs attention.
- [ ] Event form simple with defaults and duplicate warnings.
- [ ] Review queue shows evidence/confidence/diff.
- [ ] No silent destructive actions; confirm + log.
- [ ] Undo/rollback path exists.
- [ ] Works on mobile for quick fixes.
- [ ] Non-technical staff can operate with runbooks.

# Plan V4 — Cloudflare-only backend on free allowances

**Status:** proposed 2026-12-10. Supersedes the InfinityFree/PHP/MySQL half of V3.
The public-site design work in `PLAN_V3.md` still applies.

## Decision

Keep the A+B shape, but B is Cloudflare instead of InfinityFree:

- **Public (A):** static HTML/CSS/JS, JSON, and images served as Worker static assets.
- **Admin (B):** one Worker + **D1** for editorial data + **KV** for sessions and published snapshots.
- **No R2.** No PHP, no MySQL, no second host.
- **Git keeps code and images; published data lives in KV.** A publish writes one snapshot to KV and points `snapshot/current` at it. No commit, no rebuild, no deploy.
- **Designed to run entirely inside free allowances**, so an unpaid/expired bill cannot break the public site.

The public site never reads D1. It renders from static JSON and then, once per page load, checks the cached `/api/snapshot` endpoint so a publish can appear without a deploy. A cache hit costs no Worker invocation.

## What already exists (verified 2026-12-10)

| Resource | State |
|---|---|
| Worker `farewell-unified` | Live, serves `farewellcafe.com` and `admin.farewellcafe.com` (both proxied, custom domains). |
| D1 `farewell-db` | 330 events (172 Farewell / 158 Howdy), 92 menu items, 14 business-hour rows, 47 booking submissions, 2 users. 327 KB. |
| D1 `fw-hy-archDB` | Empty scaffold (events/artists/lineups/media/tags/venues, 1 event, 0 artists). Not needed. |
| KV `SESSIONS_KV`, `GUESTBOOK`, `BLOG_KV` | Present. `SESSIONS_KV` is wired into the Worker. |
| KV `EVENTS_KV`, `GALLERY_KV` | Present, from older projects. |
| R2 | **Disabled** (`403 / 10042`). All 283 `/images/flyers/...` URLs return 500. |
| Zone plan | Cloudflare Free Website. DNS + SSL active. |
| Worker auth | Old SHA-256 + static salt + hard-coded emergency password. **Do not reuse.** |

Two facts drive the plan:

1. The Worker, domains, D1, and KV are already in place. There is no new hosting to buy.
2. Flyer images only exist in R2, and R2 cannot be enabled right now. Images must move into git (or be recovered from Slack).

## Free budget

These are the ceilings the design must respect. All are daily unless noted.

| Service | Free allowance | What it means here |
|---|---|---|
| Worker requests | 100,000/day | Only admin, API, and cron invocations count. Static assets are free and unlimited. |
| Worker CPU | **10 ms/invocation** | Rules out PBKDF2/bcrypt and big JSON assembly on the hot path. |
| Worker subrequests | 50/request | Enough for an image commit (1–2 files). Data publishes need none. |
| Static assets | Free, unlimited requests; 20,000 files; 25 MiB/file | The entire public site + 330 flyers fit easily. |
| D1 | 5M rows read/day, 100k rows written/day, 5 GB total, 500 MB/database, **10 databases** | Public pages must not read D1. Admin traffic is negligible. |
| KV | 100k reads/day, **1k writes/day**, 1 GB | One write per login/publish/guestbook note. Never write per page view. |
| Cron | 5 triggers/account | One nightly job is plenty. |
| Workers AI | 10,000 neurons/day | Optional flyer OCR only; local model first. |
| Workers Builds | 3,000 min/month, 1 concurrent build | Image commits only; text publishes never trigger a build. |
| Durable Objects | 100k req/day, 13,000 GB-s/day, SQLite backend | Available, but not needed for v1. |
| Queues | 10,000 ops/day | Available, but the flyer importer is local; do not add queues. |

### Cost of one visitor, by design

- Homepage: HTML + CSS + JS + JSON + images = **0 Worker invocations, 0 D1 reads**.
- `/api/snapshot` check: 0 invocations on a cache hit; 1 invocation + 1 KV read on a miss. `s-maxage` keeps misses rare.
- Admin page: 1 invocation, a handful of D1 reads, 1 KV session read.
- Publish: 1 invocation, ~10 D1 reads, 2 KV writes, 0 subrequests.
- Image upload: 1 invocation, 1–2 subrequests, 1 build.
- Nightly cron: 1 invocation.

That leaves the free budget almost entirely for actual admin use.

## Architecture

```
visitor
  └─ farewellcafe.com ── static assets (free)
        index.html, css, js, data/*.json, img/*

staff
  └─ admin.farewellcafe.com
        └─ Cloudflare Access (free ≤ 50 users)
              └─ Worker (Hono)
                    ├─ D1 farewell-db      editorial working data
                    └─ KV SESSIONS_KV      sessions
                       KV SNAPSHOTS        last published bundles

publish
  Worker ── build snapshot from D1 ── KV snapshot/<id>
                                   └─ KV snapshot/current   (2 writes, no deploy)

serve
  Browser ── static HTML/CSS/JS + /data/*.json (no Worker, no D1)
          └─ GET /api/snapshot   (edge-cached; KV read only on a miss)
                 └─ newer than static? render it

images only
  Admin ── commit /img/... ── Workers Builds ── new asset version
```

### Why static assets plus a Worker, not a live API

- A static page cannot time out because D1 is busy, a cron is running, or a bill is late.
- Static requests do not consume the 100k/day request allowance.
- The data is tiny and changes a few times a week, so a publish step is cheaper and safer than per-request queries.
- The Worker still exists for admin, publish, guestbook, and cron.

## Data model (D1)

Reuse `farewell-db`; do not start a new database. It already holds the real history.

Keep:
- `events` — 330 rows. Use `date` as the canonical show date, `venue` (`farewell`/`howdy`), `event_time`, `flyer_image_url`, `ticket_url`, `description`, `price`, `performers`, `tags`, `status`, `is_featured`, `slack_ts`.

Fix:
- **Dates are mixed format.** Two legacy values use `MM.DD.YY` (`08.29.26`); the rest are ISO. Normalize everything to `YYYY-MM-DD` before the next publish.
- `users` contains a hard-coded emergency password path and plain SHA-256 hashes. Replace auth (see below) and rotate.
- `menus` currently has one row, Farewell drinks only, and `menu_items` has no category table. The new site has Drinks + Food for both venues. Add `menus.kind` (`drinks`/`food`), allow `venue = 'both'`, and add `menu_categories` for ordering/visibility.

Add (small, typed):
- `site_documents(key TEXT PRIMARY KEY, json TEXT, updated_at)` — venue copy, hours, links, meta, calendars.
- `calendars(month TEXT, venue_scope TEXT, image_path TEXT, alt TEXT, PRIMARY KEY(month, venue_scope))` — one row per posted month; `venue_scope` is `all`, `farewell`, or `howdy`.
- `community_notes` — name, text, color, style, status, ip_hash, created_at, and an optional `drawing` BLOB. Drawings are small transparent WebP crops (~5–20 KB); cap uploads at 100 KB and keep them out of KV values.
- `draft_events`, `publish_log`, `scan_cursors` — same shape as `CMS_SCHEMA_NOTES.md`, translated to SQLite.

Do not dump menus or site copy into one giant JSON blob in D1. Admin form fields should map to columns; JSON documents are only for prose and calendar metadata.

## Publish contract

The public snapshot is a set of files served from KV, never a live query.

Bundle:
- `data/events.json` — upcoming, active only.
- `data/archive.json` — past events, newest first.
- `data/guestbook.json` — approved notes only (when enabled).
- `data/site.json` — venues, menus, links, meta, `calendars[]`.
- `data/manifest.json` — `last_published`, counts, content hash, snapshot id.

Steps:
1. Admin presses **Publish**.
2. Worker reads D1, normalizes dates, sorts, and validates the same rules as `scripts/validate-site-data.mjs` (no duplicate ids, valid venue, ISO dates, referenced images exist).
3. Worker writes the bundle to KV under `snapshot/<id>` and updates `snapshot/current` (2 writes).
4. Worker appends a `publish_log` row with actor, snapshot id, counts, and duration.
5. Nothing deploys. The next visitor gets the new bundle from `/api/snapshot`.
6. On failure, `snapshot/current` is untouched and the previous bundle keeps serving.

Serving:
- `GET /api/snapshot` returns `snapshot/current` with an ETag and `Cache-Control: public, max-age=60, s-maxage=300, stale-while-revalidate=86400`.
- The page renders static `/data/*.json` immediately, then swaps in the snapshot if its `last_published` is newer. If the API fails, the static copy stays. No blank states.
- Edge cache is the whole trick: visitors rarely reach KV, and a stale bundle is fine for a few minutes.

Rollback:
- Point `snapshot/current` at an earlier `snapshot/<id>` (1 write) and purge the edge cache. No deploy, no git surgery.

Images are the exception. Text and images cannot both be instant without R2, so an image upload commits to git and deploys as a static asset; the admin keeps **Publish** disabled while an image build is pending so a snapshot never points at a 404.

## Media without R2

No object storage. Images live in the repo:

```
public/img/flyers/<sha256>.webp
public/img/calendars/<month>[-venue].webp
public/img/brand/...
```

Rules:
- Compress in the browser before upload: max 1600 px on the long edge, WebP quality ~0.8. Target < 250 KB, hard ceiling 500 KB.
- Name by content hash so duplicates collapse and cache headers can be immutable.
- Store the path in D1 (`flyer_image_url` becomes `/img/flyers/<hash>.webp`).
- Upload through the GitHub Contents API with a fine-grained token scoped to **contents: write** on the site repo only. Base64 adds ~33%, so keep files small.
- 330 flyers at ~120 KB ≈ 40 MB. Well inside the 20,000-file / 25 MiB-per-file asset limits and the 64 MiB Worker size limit (assets are stored separately).
- Do not store image BLOBs in D1 except as a temporary last resort; 2 MB per row and 50 MB per query make it a poor image host.

Recovering the existing images:
- 283 flyers were only in R2; the public URLs 500 while R2 is disabled.
- Re-download the originals from the Slack flyer channel using `scripts/flyer-eater/`, match by `slack_ts`, compress, hash, and commit. This is the same importer already built.
- 41 `g5.kcmo.xyz` URLs expired in 2025; recover from Slack attachments or a local backup. Anything unrecoverable gets a designed fallback card, not a broken image.
- Calendar posters are already local (`public/img/calendars/`), so that path is safe.

## Auth and admin security

Preferred: **Cloudflare Access** in front of `admin.farewellcafe.com`.
- Free plan covers up to 50 users.
- One-time PIN or Google login; no password code in the Worker.
- The Worker additionally checks the `Cf-Access-Jwt-Assertion` header against Access JWKS (cache keys in KV), so a request that bypasses Access is rejected.
- This removes password hashing entirely, which matters on a 10 ms CPU budget.

Fallback if Access is not set up:
- One admin passphrase stored as a Worker secret; verify with `HMAC-SHA-256(secret, password + email)` and a constant-time compare. Fast enough for 10 ms.
- Turnstile on the login form; rate-limit by IP hash in D1; sessions in KV with `HttpOnly`, `Secure`, `SameSite=Strict`, 12-hour TTL.
- No PBKDF2/bcrypt on the free plan; no hard-coded passwords; no SHA-256 with a static salt.

Either way:
- Rotate `JWT_SECRET`, `PASSWORD_SALT`, Slack tokens, and any old Wrangler/git credentials.
- Check `Origin`/`Sec-Fetch-Site` on state-changing requests, and require a per-session CSRF token.
- Log every destructive action to `publish_log` with actor and before/after summary.

## Guestbook (community page, still deferred)

- Public form: Turnstile + honeypot + length limit; write to D1 as `pending`; 1 write per submission.
- Moderation in admin; approve/hide/delete.
- Publish approved notes into `guestbook.json`; the public page reads the static file.
- No Durable Object needed. Add one only if live presence or chat appears later.

## Cron

One nightly trigger (`0 8 * * *` UTC, ~3am KC):
- Move past events out of the upcoming set (the archive is derived by date, so this is mostly a snapshot refresh).
- Check for missing image files and write a report row.
- Warm the published snapshot cache.
- Optionally refresh Slack drafts if a token is configured (still drafts only).

Five triggers are available; start with one.

## Workers AI (optional)

- 10,000 neurons/day is enough for a handful of flyer OCR/parse calls, not for public requests.
- Keep the parser-first pipeline and local model. Use Workers AI only when a local model is unavailable and a human will review the draft.
- Never put AI on the public render path.

## What we are not using

- **R2** — disabled; enabling it is the one thing most likely to add a bill.
- **Containers** — paid.
- **Workers for Platforms** — paid.
- **Logpush / Tail Workers** — paid or unnecessary; use the built-in observability logs.
- **Hyperdrive** — no external SQL database.
- **Queues** — the importer is local; 10k ops/day is a trap for a job that does not need to be realtime.
- **D1 as an image host** — wrong tool.
- **Per-request D1/KV reads on the public site** — burns quota and couples uptime to the database.

## Free-plan hygiene (do this before a downgrade, not after)

The account currently exceeds at least one free limit:

- **38 D1 databases vs 10 on Free.** Keep `farewell-db` and up to nine others that are actually used. Export and delete the rest, including the empty `fw-hy-archDB` scaffold and obvious duplicates (`fhp-db`/`fhpdb`, `r3l`/`r3l-db`, `spade-db`/`spade-no-9-db`). Do not delete without an export.
- **~50 Workers vs 100.** Fine, but prune dead demo workers so the list stays legible.
- **20 KV namespaces vs 1,000.** Fine; prune unused ones to avoid accidental writes.
- **4 Queues.** Leave them or delete the unused ones; each has a 10k ops/day shared allowance.
- Set a Workers spending limit and usage alerts for D1 rows and KV writes. Even on Free, alerts catch a runaway loop.

## Phases

### Phase 0 — Guardrails and inventory
- [ ] Export all D1 databases and KV namespaces that will be kept or deleted.
- [ ] Consolidate D1 to ≤10 databases (keep `farewell-db`).
- [ ] Rotate secrets; confirm the emergency password is gone.
- [ ] Set spending limit + usage alerts.
- [ ] Decide repo: extend `thuruht/farwhy_uni` or create `farewell-site`.
- Acceptance: `wrangler whoami`, D1 list, KV list, and a read-only query all succeed without a paid resource.

### Phase 1 — Snapshot builder (no admin UI yet)
- [ ] Normalize event dates and export `events.json` / `archive.json` / `site.json` from `farewell-db`.
- [ ] Add `data/manifest.json` with counts, hash, `last_published`.
- [ ] Extend `scripts/validate-site-data.mjs` to validate the manifest and image references.
- [ ] Deploy the new public site as static assets; verify the old site can be restored from the previous Worker version.
- Acceptance: public pages load with D1/KV unbound and with the network throttled; validator passes.

### Phase 2 — Admin read-only behind Access
- [x] Add Access policy on `admin.farewellcafe.com` (plus `test.farewellcafe.com/admin` for staging).
- [x] Build admin shell: dashboard counts, events list, menu list, last publish.
- [x] Replace old auth; verify no hard-coded password path remains.
- Acceptance: unauthenticated request is blocked at the edge; signed-in staff can read data on mobile.

### Phase 3 — Event and menu editing
- [x] Event create/edit/cancel with venue defaults (duplicate warning still open).
- [x] Menu editor for Drinks/Food, both venues, category order, item visibility.
- [x] Calendar month assignment (`all` vs per-venue) by image path; upload comes in Phase 4.
- [ ] Draft/publish states; no silent overwrites.
- Acceptance: a staff member can add a show and change a menu item without touching code.

### Phase 4 — Media upload
- [ ] Browser-side WebP compression + hash naming.
- [ ] GitHub Contents API upload with a fine-grained token.
- [ ] Image recovery run from Slack; broken-image fallback card.
- [ ] Repo size and asset-count check in the publish validator.
- Acceptance: a new flyer appears on the public site once its image build finishes, with no R2 binding.

### Phase 5 — Publish and rollback
- [ ] Publish endpoint: validate → bundle → KV snapshot → `snapshot/current` → log.
- [ ] `GET /api/snapshot` with ETag + edge cache; public JS reconciles against `last_published`.
- [ ] Rollback by repointing `snapshot/current`.
- [ ] Publish status surfaced in admin (last success, snapshot id, counts).
- Acceptance: publish twice in a row is idempotent; a failed publish leaves the public site untouched; rollback takes one write.

### Phase 6 — Filters, search, archive
- [ ] Venue/date filters in admin; archive search by title/year.
- [ ] Bulk archive import from the old site data if any rows are missing.
- Acceptance: 330 events searchable; no duplicate ids.

### Phase 7 — Community wall
- [x] D1 table, moderation, live API. Turnstile was dropped by decision; posts are limited per hashed IP with `IP_SALT`.
- [x] Public page separate from the homepage; notes support text, a drawing, or both.
- [x] Validate the drawing data URL server-side (PNG/WebP, ≤100 KB) and strip anything else.
- [ ] Optional freeze/publish of the wall into static data (notes are live by design, so not required).
- Acceptance: submissions land live, moderation can hide/delete them, and the rate limit holds.

### Phase 8 — Flyer-eater integration
- [ ] Importer writes `draft_events` instead of local markdown (or both).
- [ ] Admin review queue shows caption, replies, image, confidence, diff.
- [ ] Approve → D1 event → publish.
- Acceptance: one real flyer goes from Slack to published show with human approval.

## Open questions

1. **InfinityFree:** retire it fully, or keep a cold ZIP as disaster fallback? Recommend retire; the Worker version history is the rollback.
2. **Access vs passphrase:** Access is safer and cheaper on CPU, but requires Zero Trust setup. Recommend Access.
3. **Publish target:** decided — KV snapshot only, with `/api/snapshot` behind edge cache. Git remains the home for code and images.
4. **Repo:** keep `thuruht/farwhy_uni` (history + domains already wired) or move the new scaffold into a clean repo. Recommend new repo for the redesign, deploy under the same Worker name when ready.
5. **Image recovery:** confirm the Slack channel and token so the 283 R2-only flyers can be re-fetched.

## Success test

A visitor on a phone can load the site and see this month's shows with D1 unavailable and the snapshot API cold. Staff can add a show and publish it from a phone without a deploy, and a new flyer lands once its image build finishes. Nothing in the path requires R2, PHP, MySQL, or a paid add-on.

# Plan Outlines (A/B/C) — Farewell/Howdy

## Chosen: A + C Hybrid (recommended)
- **A:** Static-first public site (JSON + images, works on any static host; no runtime deps for visitors).
- **C:** InfinityFree PHP/MySQL CMS/admin for drafts, moderation, menu/events CRUD, publish/export.
- **Glue:** CMS publishes versioned static snapshot to Git (`public/data/*.json` + images). GitHub Pages/Netlify fallback.
- **Flyer-eater:** parser-first (0 tokens default), optional local model on old laptop (Ollama/LM Studio) for uncertain fields only; history/replies scan creates drafts for human review.

### A+C checklist (condensed)
- [ ] Phase 0: deploy current calendar, rotate secrets, clean auth, confirm hosting/DNS decisions.
- [ ] Phase 1: static JSON snapshot (`events/archive/guestbook/site/menu`), validator, fallback host.
- [ ] Phase 2: dark calm UI, events+ICS, drinks/food menu, guestbook speed controls/reduced-motion.
- [ ] Phase 3: InfinityFree CMS/MySQL, auth/CSRF/rate limits, publish-to-git/export, backups.
- [ ] Phase 4: flyer-eater history+reply scan, dedupe/update drafts, parser-first/local-model optional, human review.
- [ ] Phase 5: guestbook submission/moderation/publish.
- [ ] Phase 6: runbooks, drills, monitoring, remove public runtime deps.

## Alternative A (original) — Static + InfinityFree CMS + local-first flyer-eater
- Same as chosen; less emphasis on history/archive backfill and static export safety net details.
- Risk: if export/publish flow not built early, CMS can become bottleneck.

## Alternative B — Static/Git-first (maximum resilience, minimum hosting)
- Public site and content edited as JSON/assets in Git.
- No CMS server required; admin via local scripts/GitHub web edits/forms-to-issues.
- Flyer-eater runs local CLI, outputs draft JSON patches.
- Pros: cheapest/most resilient. Cons: higher staff technical burden.

### B checklist (condensed)
- [ ] Stabilize/secure + clean auth.
- [ ] Build JSON data + scripts + validator.
- [ ] Dark static v2 UI.
- [ ] Local flyer-eater parser/model helper (no cloud).
- [ ] GitHub Pages deploy + moderated note intake via issues/forms.
- [ ] Docs/training/backups.

## Alternative C — InfinityFree-centered CMS (easy admin, static export safety net)
- InfinityFree hosts CMS/DB and possibly dynamic JSON endpoints; static export published as fallback.
- Easier for non-technical staff day-to-day, but CMS uptime matters more unless export is disciplined.
- Pros: familiar admin UX. Cons: InfinityFree limits/perf; must keep static fallback fresh.

### C checklist (condensed)
- [ ] Stabilize/secure + subdomain/SSL.
- [ ] InfinityFree PHP/MySQL CMS + auth + CRUD + uploads.
- [ ] Dark v2 public UI reading CMS JSON with static fallback.
- [ ] Flyer-eater drafts into MySQL; local model optional; parser-first.
- [ ] Auto static export/publish + backups/restore test.
- [ ] Ops/handoff/emergency fallback verification.

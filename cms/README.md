# Farewell CMS (InfinityFree / PHP / MySQL)

> **Retired (2026-12-11):** the backend moved to a Cloudflare Worker + D1 + KV
> on free allowances. See `docs/PLAN_V4.md`. This PHP scaffold is kept for reference
> and as a cold fallback; do not build new features here.

This folder is the admin/CMS side of the A+C hybrid.

- `public/` = upload this to the admin subdomain document root on InfinityFree.
- `includes/` = PHP helpers/config (keep `config.local.php` outside webroot in production; local sample lives here).
- `sql/schema.sql` = MySQL schema for the editorial DB.

## Local run (for dev)
```bash
php -S 127.0.0.1:8081 -t cms/public
```

Then open `http://127.0.0.1:8081/`.

## Production notes
- Put real credentials in a `config.local.php` **outside** the public webroot.
- Admin auth uses PHP sessions + `password_hash`/`password_verify` + CSRF.
- Public site stays static (`public/`); this CMS publishes JSON/images that the static site reads.

# CMS Schema Notes (Phase 3 planning)

## MySQL tables (minimum)
- `users` (id, email, name, password_hash, role, created_at, last_login_at, disabled_at)
- `sessions` (id, user_id, token_hash, expires_at, ip_hash, ua_hash)
- `venues` (id, slug, name, address, age_policy, default_event_time, socials_json)
- `events` (id, venue_id, title, event_date, event_time, description, price, age_restriction, ticket_link, status, is_featured, source, created_at, updated_at)
- `event_media` (id, event_id, kind, path, alt_text, width, height, sha256, created_at)
- `event_sources` (id, event_id, source_type, source_ref, permalink, caption, raw_json, confidence, created_at)
- `guestbook_notes` (id, name, message, color, status, ip_hash, user_agent_hash, created_at, reviewed_at, reviewed_by)
- `menu_categories` (id, venue_scope, menu_type, name, sort_order, visible)
- `menu_items` (id, category_id, name, description, price, price_note, tags_json, status, sort_order, updated_at)
- `site_settings` (key, value_json, updated_at)
- `draft_events` (id, source_type, source_ref, image_hash, extracted_json, confidence_json, status, created_at, reviewed_at)
- `publish_log` (id, actor_user_id, kind, status, summary, git_ref, created_at)
- `scan_cursors` (id, source_type, source_key, cursor_value, updated_at)

## Dedupe/update rules
- Canonical fingerprint: `venue_slug + event_date + normalized_title`.
- Secondary: image hash, Slack file ID, Slack message permalink/ts.
- Replies create `draft_events` update suggestions; never auto-overwrite published events.

## Publish contract (MySQL -> static snapshot)
- `events.json`: upcoming published/active events.
- `archive.json`: past published events.
- `guestbook.json`: approved notes only.
- `site.json`: venues/menu/settings/calendar metadata.
- Optimized images copied into `public/img/...` with stable names.

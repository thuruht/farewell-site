# Flyer-eater v2 (local importer)

Read-only Slack flyer scanner for Farewell / Howdy. It walks a channel's history
and thread replies, parses captions without any model, downloads flyer images,
and writes **review drafts**. Nothing is published and no database is touched.

This replaces the old webhook-first bot for backfill and monthly catch-up work.
The webhook bot can stay for live posts; this tool is for history, replies, and
recovery.

## What it does

1. Reads channel history (`conversations.history`) and thread replies
   (`conversations.replies`).
2. Finds messages with image files, including flyers posted inside replies.
3. Parses the caption with deterministic rules:
   - dates (ISO, US numeric, named months, reverse, relative days, weekdays)
   - price (PWYC, ranges, dollars, free, donation)
   - time (doors/show, standalone)
   - performers/title
   - venue (`farewell` / `howdy` / addresses)
   - embargo phrases (`hold until`, `do not announce until`)
4. Flags reply corrections like “date is actually Jan 16” for review.
5. Downloads images (optional) and writes drafts grouped by month.
6. Dedupes by Slack message/file key and image SHA-256.
7. Optionally asks a **local** OpenAI-compatible model for fields the caption
   could not fill. There is no cloud fallback.

## Setup

Requirements: Node 18+ and a Slack bot token. No npm install.

Slack bot scopes (minimum):

- `channels:history` (public channels) or `groups:history` (private)
- `files:read`
- `users:read` (only if you later add name lookups)

Get the channel ID from the channel URL (`.../archives/C0123ABC`).

```bash
export SLACK_BOT_TOKEN="xoxb-..."
export FLYERS_CHANNEL_ID="C0123ABC"
```

Do not commit the token or paste it into chat. `.env` files are not read
automatically; export variables in your shell.

## Run

```bash
# Full history scan, drafts + images
node scripts/flyer-eater/import-slack-flyers.mjs --oldest 2025-01-01

# Only recent months, skip replies
node scripts/flyer-eater/import-slack-flyers.mjs --oldest 2026-06-01 --no-replies

# Parse only, print drafts, write nothing
node scripts/flyer-eater/import-slack-flyers.mjs --oldest 2025-01-01 --dry-run

# Offline: use a saved Slack JSON export
node scripts/flyer-eater/import-slack-flyers.mjs \
  --from-json fixtures/flyers.json --channel C0123 --no-download

# Import only events that are still upcoming
node scripts/flyer-eater/import-slack-flyers.mjs --oldest 2025-01-01 --upcoming-only
```

Useful flags:

| Flag | Meaning |
| --- | --- |
| `--channel <id>` | Channel ID (defaults to `FLYERS_CHANNEL_ID`) |
| `--oldest` / `--latest` | Date or Slack timestamp window |
| `--limit` / `--max-pages` | API pagination controls |
| `--out <dir>` | Draft directory (default `cms/drafts/flyers`) |
| `--images <dir>` | Image directory (default `public/img/flyers`) |
| `--state <file>` | Dedupe state (default `scripts/flyer-eater/.state.json`) |
| `--from-json <file>` | Offline message array or `{ messages: [...] }` |
| `--dry-run` | Print drafts, write nothing |
| `--no-download` | Parse without fetching images |
| `--no-replies` | Skip thread replies |
| `--rescan` | Ignore dedupe state |
| `--upcoming-only` | Skip drafts dated before today (KC) |
| `--default-venue <v>` | `farewell` or `howdy` when the caption is silent |
| `--llm <url\|lmstudio\|ollama>` | Local model endpoint |
| `--llm-model <name>` | Local model name |
| `--domain <subdomain>` | Slack subdomain for permalinks |
| `--public-prefix <path>` | Image URL prefix (default `/img/flyers`) |

## Output

```text
cms/drafts/flyers/
├── index.md
└── 2027-01/
    └── 2027-01-15-dry-rot-gag-91909-f1.json
```

Each draft contains:

- `event` in the static-site field shape (`date`, `venue`, `time`,
  `suggestedPrice`, `imageUrl`, `performers`, …)
- `source` (channel, message ts, permalink, author, caption, replies)
- `confidence` per field
- `warnings` and `status` (`ready` / `needs_review`)
- `image` (SHA-256, local path, public path)
- `evidence` (caption, cleaned caption, reply signals)
- `model_assist` (only when a local model was tried; includes filled fields and warnings)

A draft is `needs_review` when a title, date, or venue is missing or low
confidence, when a thread reply looks like a correction, or when the thread
contains a newer flyer image.

`--no-download` still records seen messages, so a later download run will skip
them. Use `--rescan` if you want to fetch images for drafts created offline.
`--dry-run` is the safest preview because it writes nothing.

Slack only keeps the history your workspace retains. If an old flyer is gone
from Slack, this tool cannot recover it; check backups or the old site archive.

## Local model (optional)

Only missing fields are sent, with a strict JSON-only prompt and a small token
budget. Set up LM Studio or Ollama, load a model, then:

```bash
# LM Studio (OpenAI-compatible server)
node scripts/flyer-eater/import-slack-flyers.mjs \
  --oldest 2026-01-01 \
  --llm lmstudio --llm-model "your-model-id"

# Ollama
ollama serve
ollama pull llama3.1:8b
node scripts/flyer-eater/import-slack-flyers.mjs \
  --oldest 2026-01-01 \
  --llm ollama --llm-model llama3.1:8b
```

If the model is down or returns bad JSON, the importer keeps the rule-based
fields and records a warning. It does not block the scan.

## Review workflow

1. Run a scan (start with `--dry-run`).
2. Open `cms/drafts/flyers/index.md`.
3. Check each `needs_review` draft against the flyer image and thread replies.
4. Fix fields in the draft JSON.
5. Publish approved drafts through the CMS publish step (not built yet) or merge
   them into `public/data/events.json` by hand.
6. Do not delete the state file casually; it prevents duplicate imports. Use
   `--rescan` when you intentionally want to rebuild drafts.

## Tests

```bash
node --test scripts/flyer-eater/test/*.test.mjs
```

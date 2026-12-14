/*
  Draft building + on-disk state for the flyer importer.
  Drafts are review artifacts only; nothing here touches the published site data.
*/

import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";

const AGE_BY_VENUE = {
  farewell: "21+ unless with parent or legal guardian",
  howdy: "All ages"
};

export function sha256(bytes) {
  return createHash("sha256").update(Buffer.from(bytes)).digest("hex");
}

export function slugify(value, fallback = "flyer") {
  const slug = String(value || "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return slug || fallback;
}

export function extensionFor(file) {
  const name = String(file?.name || "");
  const match = name.match(/\.([a-z0-9]{2,5})$/i);
  if (match) return match[1].toLowerCase();
  const subtype = String(file?.mimetype || "").split("/")[1];
  return subtype === "jpeg" ? "jpg" : subtype || "jpg";
}

export function imageFileName({ sha, title, date, file }) {
  const stamp = date || new Date().toISOString().slice(0, 10);
  return `${stamp}-${slugify(title || file?.name || "flyer")}-${sha.slice(0, 10)}.${extensionFor(file)}`;
}

export function messageKey(channel, message, file) {
  return `${channel}:${message?.ts || "no-ts"}:${file?.id || file?.name || "file"}`;
}

export function emptyState() {
  return { schema_version: 1, updated_at: null, seen: {}, hashes: {} };
}

export async function loadState(statePath) {
  try {
    const raw = await readFile(statePath, "utf8");
    const parsed = JSON.parse(raw);
    return {
      schema_version: 1,
      updated_at: parsed.updated_at ?? null,
      seen: parsed.seen && typeof parsed.seen === "object" ? parsed.seen : {},
      hashes: parsed.hashes && typeof parsed.hashes === "object" ? parsed.hashes : {}
    };
  } catch (error) {
    if (error.code === "ENOENT") return emptyState();
    throw error;
  }
}

export async function saveState(statePath, state) {
  await mkdir(path.dirname(statePath), { recursive: true });
  const next = { ...state, updated_at: new Date().toISOString() };
  await writeFile(statePath, `${JSON.stringify(next, null, 2)}\n`);
}

export function isDuplicate(state, { key, imageHash, rescan = false }) {
  if (rescan) return false;
  if (state.seen[key]) return true;
  if (imageHash && state.hashes[imageHash]) return true;
  return false;
}

export function rememberDraft(state, { key, imageHash, draftId }) {
  if (key) state.seen[key] = { draft_id: draftId, seen_at: new Date().toISOString() };
  if (imageHash) state.hashes[imageHash] = draftId;
}

export function buildDraft({
  message,
  file,
  parsed,
  channel,
  domain,
  permalink,
  image,
  replies = [],
  defaultVenue = null,
  authorName = null
}) {
  const fields = parsed?.fields || {};
  const warnings = [...(parsed?.warnings || [])];
  if ((replies || []).some((reply) => reply.kind === "correction")) {
    warnings.push("thread reply suggests a correction; verify before publishing");
  }
  const venue = fields.venue || defaultVenue || null;
  const title = fields.title || null;
  const date = fields.date || null;

  dropWarning(warnings, "no performer/title found in caption");
  dropWarning(warnings, "date not found in caption");
  dropWarning(warnings, "venue not found in caption");
  if (!fields.venue && defaultVenue) warnings.push(`venue defaulted to ${defaultVenue}`);
  if (!title) warnings.push("title missing; add a lineup or title");
  if (!date) warnings.push("date missing; set it before publishing");
  if (!venue) warnings.push("venue missing; set it before publishing");

  const confidence = { ...(parsed?.confidence || {}) };
  if (!fields.venue && venue) confidence.venue = "low";
  if (!title) confidence.title = "low";
  if (!date) confidence.date = "low";

  const event = {
    title,
    date,
    venue,
    time: fields.time || null,
    suggestedPrice: fields.suggestedPrice || null,
    ticketLink: null,
    description: null,
    ageRestriction: venue ? AGE_BY_VENUE[venue] || null : null,
    imageUrl: image?.publicPath || null,
    performers: fields.performers || [],
    tags: [],
    status: "active",
    is_featured: false,
    source: "flyer-eater",
    slack_ts: message?.ts || null
  };

  const status = needsReview({ event, confidence, warnings }) ? "needs_review" : "ready";
  const draftId = `slack-${slugify(message?.ts || "no-ts", "x")}-${slugify(file?.id || file?.name || "file", "f")}`;

  return {
    schema_version: 1,
    draft_id: draftId,
    status,
    created_at: new Date().toISOString(),
    source: {
      type: "slack",
      channel: channel || null,
      ts: message?.ts || null,
      thread_ts: message?.thread_ts || null,
      permalink: permalink || null,
      author: message?.user || message?.bot_id || null,
      author_name: authorName || null,
      posted_at: message?.ts ? new Date(Number(message.ts) * 1000).toISOString() : null,
      caption: message?.text || "",
      replies
    },
    event,
    confidence,
    warnings,
    evidence: {
      caption: message?.text || "",
      clean_caption: parsed?.cleanCaption || "",
      replies
    },
    image: image
      ? {
          sha256: image.sha256,
          bytes: image.bytes,
          mimetype: file?.mimetype || null,
          original_name: file?.name || null,
          local_path: image.localPath,
          public_path: image.publicPath,
          source_url: file?.url_private_download || file?.url_private || null
        }
      : null
  };
}

function needsReview({ event, confidence, warnings }) {
  if (!event.title || !event.date || !event.venue) return true;
  if (confidence.title === "low" || confidence.date === "low" || confidence.venue === "low") return true;
  if (warnings.length > 0) return true;
  return false;
}

function dropWarning(warnings, message) {
  const index = warnings.indexOf(message);
  if (index >= 0) warnings.splice(index, 1);
}

export function refreshStatus(draft) {
  const filled = new Set();
  if (draft.event.title) filled.add("title missing; add a lineup or title");
  if (draft.event.date) filled.add("date missing; set it before publishing");
  if (draft.event.venue) filled.add("venue missing; set it before publishing");
  draft.warnings = (draft.warnings || []).filter((warning) => !filled.has(warning));
  draft.status = needsReview(draft) ? "needs_review" : "ready";
  return draft.status;
}

export function draftFileName(draft) {
  const stamp = draft.event.date || draft.created_at.slice(0, 10);
  return path.join(stamp.slice(0, 7), `${stamp}-${slugify(draft.event.title || "flyer")}-${slugify(draft.draft_id.slice(-8), "draft")}.json`);
}

export async function writeDraft(outDir, draft) {
  const relative = draftFileName(draft);
  const full = path.join(outDir, relative);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, `${JSON.stringify(draft, null, 2)}\n`);
  return { relative, full };
}

export async function readDrafts(dir) {
  const drafts = [];

  async function walk(current) {
    let entries;
    try {
      entries = await readdir(current, { withFileTypes: true });
    } catch (error) {
      if (error.code === "ENOENT") return;
      throw error;
    }

    for (const entry of entries) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        await walk(full);
        continue;
      }
      if (!entry.name.endsWith(".json")) continue;
      try {
        const draft = JSON.parse(await readFile(full, "utf8"));
        draft._path = path.relative(dir, full);
        drafts.push(draft);
      } catch {
        // Skip half-written or hand-edited files; the next scan can regenerate them.
      }
    }
  }

  await walk(dir);
  return drafts;
}

export function renderIndex(drafts, { generatedAt = new Date().toISOString() } = {}) {
  const rows = drafts
    .slice()
    .sort((a, b) => String(a.event.date || "").localeCompare(String(b.event.date || "")))
    .map((draft) => {
      const date = draft.event.date || "—";
      const venue = draft.event.venue || "?";
      const title = (draft.event.title || "Untitled").replace(/\|/g, "\\|");
      const status = draft.status === "ready" ? "ready" : "review";
      return `| ${date} | ${venue} | ${title} | ${status} | \`${draft._path || ""}\` |`;
    });

  return [
    "# Flyer drafts",
    "",
    `Generated ${generatedAt}. These are drafts; review before publishing.`,
    "",
    "| Date | Venue | Title | Status | File |",
    "| --- | --- | --- | --- | --- |",
    ...rows,
    ""
  ].join("\n");
}

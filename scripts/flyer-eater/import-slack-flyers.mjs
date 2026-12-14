#!/usr/bin/env node
/*
  Flyer-eater v2 (local, parser-first)
  Reads Slack flyer history + thread replies, parses captions, downloads images,
  and writes review drafts. It never writes to the public site or a database.

  Examples:
    SLACK_BOT_TOKEN=xoxb-... FLYERS_CHANNEL_ID=C0123 node scripts/flyer-eater/import-slack-flyers.mjs --oldest 2025-01-01
    node scripts/flyer-eater/import-slack-flyers.mjs --from-json fixtures/slack-export.json --no-download
    node scripts/flyer-eater/import-slack-flyers.mjs --channel C0123 --llm http://127.0.0.1:1234/v1/chat/completions --llm-model local-model
*/

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { parseCaption, replySignals, kcDateFromTs, kcToday } from "./lib/caption.mjs";
import { createSlackClient, imageFiles, permalinkFor } from "./lib/slack.mjs";
import {
  buildDraft,
  emptyState,
  imageFileName,
  isDuplicate,
  loadState,
  messageKey,
  rememberDraft,
  readDrafts,
  refreshStatus,
  renderIndex,
  saveState,
  sha256,
  writeDraft
} from "./lib/drafts.mjs";
import { fillMissingWithLocalModel, DEFAULT_ENDPOINTS } from "./lib/llm.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, "../..");

const args = parseArgs(process.argv.slice(2));
if (args.help) {
  printHelp();
  process.exit(0);
}

const channel = args.channel || process.env.FLYERS_CHANNEL_ID || "";
const token = process.env.SLACK_BOT_TOKEN || "";
const domain = args.domain || process.env.SLACK_DOMAIN || "";
const outDir = path.resolve(REPO_ROOT, args.out || "cms/drafts/flyers");
const imagesDir = path.resolve(REPO_ROOT, args.images || "public/img/flyers");
const statePath = path.resolve(REPO_ROOT, args.state || "scripts/flyer-eater/.state.json");
const publicPrefix = args["public-prefix"] || "/img/flyers";
const includeReplies = args["no-replies"] !== true;
const dryRun = args["dry-run"] === true;
const rescan = args.rescan === true;
const upcomingOnly = args["upcoming-only"] === true;
const noDownload = args["no-download"] === true || dryRun;
const defaultVenue = args["default-venue"] || null;

if (!["farewell", "howdy"].includes(defaultVenue) && defaultVenue !== null) {
  fail(`--default-venue must be "farewell" or "howdy"`);
}

const llmEndpoint = args.llm === "lmstudio" ? DEFAULT_ENDPOINTS.lmstudio
  : args.llm === "ollama" ? DEFAULT_ENDPOINTS.ollama
  : args.llm || "";
const llmModel = args["llm-model"] || "";

let slack = null;
if (args["from-json"]) {
  if (!channel) fail("--channel (or FLYERS_CHANNEL_ID) is required with --from-json");
} else {
  if (!token) fail("SLACK_BOT_TOKEN is required (or use --from-json)");
  if (!channel) fail("--channel or FLYERS_CHANNEL_ID is required");
  slack = createSlackClient({ token });
}

const state = await loadState(statePath);
const today = kcToday();
const summary = { scanned: 0, candidates: 0, drafts: 0, duplicates: 0, errors: 0, skippedNoImages: 0, replyFlyers: 0 };
const written = [];

let messages;
if (args["from-json"]) {
  messages = await readMessagesFromJson(path.resolve(REPO_ROOT, args["from-json"]));
} else {
  messages = await slack.historyAll({
    channel,
    oldest: toSlackTs(args.oldest),
    latest: toSlackTs(args.latest),
    limit: Number(args.limit || 200),
    maxPages: Number(args["max-pages"] || 20)
  });
}

summary.scanned = messages.length;

// Top-level flyer posts plus flyer images posted inside thread replies.
const jobs = [];
for (const message of messages) {
  const files = imageFiles(message);
  const isThreadRoot = message.thread_ts === undefined || message.thread_ts === message.ts;
  const wantsReplies = includeReplies && isThreadRoot && slack && (message.reply_count || message.latest_reply);

  const inlineReplies = Array.isArray(message.replies) ? message.replies : [];
  const replies = inlineReplies.length
    ? inlineReplies
    : wantsReplies ? await safeReplies(slack, channel, message.ts) : [];

  const updateFlyers = [];
  if (files.length > 0) jobs.push({ message, replies, updateFlyers });
  else summary.skippedNoImages += 1;

  for (const reply of replies) {
    const replyFiles = imageFiles(reply);
    if (replyFiles.length === 0) continue;

    const text = String(reply.text || "").trim();
    if (!text || /^(updated?|new|revised|repost|re-up|redo|fresh)?\s*(flyer|poster|art|graphic)?\s*[.!]*$/i.test(text)) {
      updateFlyers.push({ ts: reply.ts ?? null, text, author: reply.user ?? null, files: replyFiles.map((file) => file.name || file.id) });
      continue;
    }

    jobs.push({
      message: reply,
      replies: replies.filter((item) => Number(item.ts) > Number(reply.ts)),
      updateFlyers: []
    });
    summary.replyFlyers += 1;
  }
}

for (const job of jobs) {
  const { message, replies, updateFlyers = [] } = job;
  const files = imageFiles(message);
  const postedToday = (message.ts && kcDateFromTs(message.ts)) || today;
  const parsed = parseCaption(message.text || "", { today: postedToday });
  const signals = replySignals(replies);

  for (const file of files) {
    summary.candidates += 1;
    const key = messageKey(channel, message, file);
    let image = null;

    try {
      if (noDownload) {
        if (isDuplicate(state, { key, imageHash: null, rescan })) {
          summary.duplicates += 1;
          continue;
        }
      } else {
        const bytes = await slack.downloadFile(file);
        const hash = sha256(bytes);
        if (isDuplicate(state, { key, imageHash: hash, rescan })) {
          summary.duplicates += 1;
          continue;
        }
        const fileName = imageFileName({
          sha: hash,
          title: parsed.fields.title,
          date: parsed.fields.date,
          file
        });
        await mkdir(imagesDir, { recursive: true });
        await writeFile(path.join(imagesDir, fileName), bytes);
        image = {
          sha256: hash,
          bytes: bytes.byteLength,
          localPath: path.join(imagesDir, fileName),
          publicPath: `${publicPrefix}/${fileName}`
        };
      }
    } catch (error) {
      summary.errors += 1;
      console.error(`download failed for ${file.name || file.id}: ${error.message}`);
      continue;
    }

    const draft = buildDraft({
      message,
      file,
      parsed,
      channel,
      domain,
      permalink: permalinkFor(message, channel, domain),
      image,
      replies: signals,
      defaultVenue
    });

    if (updateFlyers.length > 0) {
      draft.source.update_flyers = updateFlyers;
      draft.warnings.push(`thread has ${updateFlyers.length} newer flyer image(s); check for a reprint or updated lineup`);
      refreshStatus(draft);
    }

    if (llmEndpoint && llmModel) {
      const missing = ["title", "date", "venue", "time", "suggestedPrice", "performers"].filter(
        (field) => field === "performers"
          ? draft.event.performers.length === 0
          : !draft.event[field]
      );
      const assist = await fillMissingWithLocalModel({
        endpoint: llmEndpoint,
        model: llmModel,
        caption: parsed.cleanCaption || message.text || "",
        missing
      });
      if (Object.keys(assist.fields).length) applyLocalFields(draft, assist.fields);
      draft.model_assist = {
        endpoint: llmEndpoint,
        model: llmModel,
        filled: Object.keys(assist.fields),
        warnings: assist.warnings
      };
      refreshStatus(draft);
    }

    if (upcomingOnly && draft.event.date && draft.event.date < today) {
      summary.skippedPast = (summary.skippedPast || 0) + 1;
      continue;
    }

    if (dryRun) {
      console.log(JSON.stringify({ draft_id: draft.draft_id, status: draft.status, event: draft.event }, null, 2));
      continue;
    }

    const saved = await writeDraft(outDir, draft);
    draft._path = path.relative(outDir, saved.full);
    written.push(draft);
    rememberDraft(state, {
      key,
      imageHash: image?.sha256 || null,
      draftId: draft.draft_id
    });
    summary.drafts += 1;
    console.log(`draft ${draft.status}: ${draft.event.date || "no-date"} ${draft.event.venue || "?"} ${draft.event.title || "(untitled)"} -> ${draft._path}`);
  }
}

if (!dryRun) {
  await saveState(statePath, state);
  const allDrafts = await readDrafts(outDir);
  await mkdir(outDir, { recursive: true });
  await writeFile(path.join(outDir, "index.md"), renderIndex(allDrafts));
}

console.log(JSON.stringify(summary, null, 2));

function applyLocalFields(draft, fields) {
  if (fields.title && !draft.event.title) {
    draft.event.title = String(fields.title);
    draft.confidence.title = "local-model";
  }
  if (fields.date && !draft.event.date) {
    draft.event.date = String(fields.date).slice(0, 10);
    draft.confidence.date = "local-model";
  }
  if (fields.venue && !draft.event.venue) {
    const venue = String(fields.venue).toLowerCase();
    if (venue === "farewell" || venue === "howdy") {
      draft.event.venue = venue;
      draft.confidence.venue = "local-model";
    }
  }
  if (fields.time && !draft.event.time) draft.event.time = String(fields.time);
  if (fields.suggestedPrice && !draft.event.suggestedPrice) draft.event.suggestedPrice = String(fields.suggestedPrice);
  if (Array.isArray(fields.performers) && draft.event.performers.length === 0) {
    draft.event.performers = fields.performers.map(String);
  }
}

async function safeReplies(client, channelId, ts) {
  try {
    return await client.repliesAll({ channel: channelId, ts });
  } catch (error) {
    console.error(`replies failed for ${ts}: ${error.message}`);
    return [];
  }
}

async function readMessagesFromJson(filePath) {
  const raw = await readFile(filePath, "utf8");
  const parsed = JSON.parse(raw);
  if (Array.isArray(parsed)) return parsed;
  if (Array.isArray(parsed.messages)) return parsed.messages;
  if (Array.isArray(parsed.history?.messages)) return parsed.history.messages;
  throw new Error("JSON input must be an array of messages or {messages:[...]}");
}

function toSlackTs(value) {
  if (!value) return undefined;
  if (/^\d{10}(\.\d+)?$/.test(String(value))) return String(value);
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  return String(Math.floor(date.getTime() / 1000));
}

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith("--")) continue;
    const key = arg.slice(2);
    if (["help", "dry-run", "rescan", "no-replies", "no-download", "upcoming-only"].includes(key)) {
      out[key] = true;
      continue;
    }
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) {
      out[key] = true;
      continue;
    }
    out[key] = next;
    i += 1;
  }
  return out;
}

function printHelp() {
  console.log(`Usage: node scripts/flyer-eater/import-slack-flyers.mjs [options]

  --channel <id>          Slack channel ID (or FLYERS_CHANNEL_ID)
  --oldest <date|ts>      start of history window (e.g. 2025-01-01)
  --latest <date|ts>      end of history window
  --limit <n>             messages per API page (default 200)
  --max-pages <n>         history page cap (default 20)
  --out <dir>             draft output (default cms/drafts/flyers)
  --images <dir>          image output (default public/img/flyers)
  --state <file>          dedupe state (default scripts/flyer-eater/.state.json)
  --from-json <file>      offline input: message array or {messages:[...]}
  --dry-run               parse and print, write nothing
  --no-download           skip image downloads (offline review)
  --no-replies            skip thread replies
  --rescan                ignore dedupe state
  --upcoming-only         skip drafts dated before today (KC)
  --default-venue <v>     farewell or howdy when the caption is silent
  --llm <url|lmstudio|ollama>   optional local model endpoint
  --llm-model <name>      model name for the local endpoint
  --domain <subdomain>    Slack workspace subdomain for permalinks
  --public-prefix <path>  URL prefix for images (default /img/flyers)

Env: SLACK_BOT_TOKEN, FLYERS_CHANNEL_ID, SLACK_DOMAIN`);
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

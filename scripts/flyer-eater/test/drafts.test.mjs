import test from "node:test";
import assert from "node:assert/strict";

import {
  buildDraft,
  emptyState,
  imageFileName,
  isDuplicate,
  messageKey,
  rememberDraft,
  renderIndex,
  sha256,
  slugify
} from "../lib/drafts.mjs";
import { parseCaption } from "../lib/caption.mjs";

const TODAY = "2026-12-10";

function message(overrides = {}) {
  return {
    ts: "1786381491.991909",
    user: "U123",
    text: "Dry Rot (KC) + Gag (PDX), Jan 15 at Farewell, PWYC/$5",
    files: [{ id: "F1", name: "flyer.png", mimetype: "image/png" }],
    ...overrides
  };
}

const file = { id: "F1", name: "flyer.png", mimetype: "image/png" };

test("slugify and image names are deterministic", () => {
  assert.equal(slugify("Dry Rot (KC) / Gag"), "dry-rot-kc-gag");
  assert.equal(slugify("***"), "flyer");
  const name = imageFileName({ sha: "abcdef1234567890", title: "Dry Rot", date: "2027-01-15", file });
  assert.equal(name, "2027-01-15-dry-rot-abcdef1234.png");
});

test("complete caption becomes a ready draft", () => {
  const parsed = parseCaption(message().text, { today: TODAY });
  const draft = buildDraft({
    message: message(),
    file,
    parsed,
    channel: "C1",
    image: { sha256: "abc", bytes: 10, localPath: "/tmp/a.png", publicPath: "/img/flyers/a.png" }
  });
  assert.equal(draft.status, "ready");
  assert.equal(draft.event.date, "2027-01-15");
  assert.equal(draft.event.venue, "farewell");
  assert.equal(draft.event.imageUrl, "/img/flyers/a.png");
  assert.equal(draft.event.ageRestriction, "21+ unless with parent or legal guardian");
  assert.equal(draft.event.performers.length, 2);
});

test("missing title or venue needs review", () => {
  const parsed = parseCaption("$8 at some place", { today: TODAY });
  const draft = buildDraft({ message: message({ text: "$8 at some place" }), file, parsed, channel: "C1" });
  assert.equal(draft.status, "needs_review");
  assert.ok(draft.warnings.length > 0);
  assert.equal(draft.event.venue, null);
});

test("default venue is flagged as low confidence", () => {
  const parsed = parseCaption("Dry Rot, Jan 15, $8", { today: TODAY });
  const draft = buildDraft({ message: message(), file, parsed, channel: "C1", defaultVenue: "howdy" });
  assert.equal(draft.event.venue, "howdy");
  assert.equal(draft.confidence.venue, "low");
  assert.equal(draft.status, "needs_review");
});

test("dedupe recognises message keys and image hashes", () => {
  const state = emptyState();
  const key = messageKey("C1", message(), file);
  assert.equal(isDuplicate(state, { key, imageHash: "h" }), false);
  rememberDraft(state, { key, imageHash: "h", draftId: "d1" });
  assert.equal(isDuplicate(state, { key, imageHash: "h" }), true);
  assert.equal(isDuplicate(state, { key: "other", imageHash: "h" }), true);
  assert.equal(isDuplicate(state, { key, imageHash: "h", rescan: true }), false);
});

test("sha256 is stable", () => {
  assert.equal(sha256(Buffer.from("x")), sha256(Buffer.from("x")));
  assert.notEqual(sha256(Buffer.from("x")), sha256(Buffer.from("y")));
});

test("index renders a review table", () => {
  const md = renderIndex([
    { event: { date: "2027-01-15", venue: "farewell", title: "Dry Rot" }, status: "ready", _path: "x.json" },
    { event: { date: null, venue: null, title: null }, status: "needs_review", _path: "y.json" }
  ]);
  assert.match(md, /\| Date \| Venue \| Title \| Status \| File \|/);
  assert.match(md, /Dry Rot/);
  assert.match(md, /review/);
});

import test from "node:test";
import assert from "node:assert/strict";

import {
  detectEmbargo,
  detectVenue,
  extractDate,
  extractPerformers,
  extractPrice,
  extractTime,
  parseCaption,
  replySignals
} from "../lib/caption.mjs";

const TODAY = "2026-12-10";

test("dates: ISO, US, named, reverse", () => {
  assert.equal(extractDate("2026-06-14", { today: TODAY }).value, "2026-06-14");
  assert.equal(extractDate("6/14", { today: TODAY }).value, "2027-06-14");
  assert.equal(extractDate("06.18.", { today: TODAY }).value, "2027-06-18");
  assert.equal(extractDate("Jan 15", { today: TODAY }).value, "2027-01-15");
  assert.equal(extractDate("15 Jan", { today: TODAY }).value, "2027-01-15");
  assert.equal(extractDate("January 15, 2027", { today: TODAY }).value, "2027-01-15");
});

test("dates: relative and weekday", () => {
  assert.equal(extractDate("show tomorrow", { today: TODAY }).value, "2026-12-11");
  assert.equal(extractDate("tonight", { today: TODAY }).value, "2026-12-10");
  const friday = extractDate("this friday", { today: TODAY });
  assert.equal(new Date(`${friday.value}T12:00:00Z`).getUTCDay(), 5);
});

test("price: PWYC, ranges, dollars", () => {
  assert.equal(extractPrice("$10 pwyc").value, "PWYC / $10 minimum");
  assert.equal(extractPrice("PWYC ($10)").value, "PWYC / $10 minimum");
  assert.equal(extractPrice("$10-15 sliding scale").value, "PWYC ($10-15)");
  assert.equal(extractPrice("$8").value, "$8");
  assert.equal(extractPrice("free show").value, "Free");
  assert.equal(extractPrice("donation").value, "Donation");
});

test("time: doors/show and standalone", () => {
  assert.equal(extractTime("doors 7 / show 8").value, "Doors at 7pm / Music at 8pm");
  assert.equal(extractTime("music at 8:30 pm").value, "8:30pm");
});

test("venue: howdy wins, farewell/addresses", () => {
  assert.equal(detectVenue("Farewell & Howdy").value, "howdy");
  assert.equal(detectVenue("at Farewell 6515").value, "farewell");
  assert.equal(detectVenue("6523 Stadium").value, "howdy");
  assert.equal(detectVenue("no venue here"), null);
});

test("embargo: detected and stripped", () => {
  const embargo = detectEmbargo("hold until Jan 15, 2027", { today: TODAY });
  assert.equal(embargo.date, "2027-01-15");
  const parsed = parseCaption("hold until Jan 15, 2027\nDry Rot + Gag, Jan 20 at Farewell", { today: TODAY });
  assert.equal(parsed.fields.date, "2027-01-20");
  assert.deepEqual(parsed.fields.performers, ["Dry Rot", "Gag"]);
});

test("caption: performers, price, venue together", () => {
  const parsed = parseCaption("Dry Rot (KC) + Gag (PDX), Jan 15 at Farewell, PWYC/$5", { today: TODAY });
  assert.equal(parsed.fields.date, "2027-01-15");
  assert.equal(parsed.fields.venue, "farewell");
  assert.equal(parsed.fields.suggestedPrice, "PWYC / $5 minimum");
  assert.deepEqual(parsed.fields.performers, ["Dry Rot (KC)", "Gag (PDX)"]);
  assert.equal(parsed.fields.title, "Dry Rot (KC) / Gag (PDX)");
});

test("caption: empty yields warnings, not garbage", () => {
  const parsed = parseCaption("", { today: TODAY });
  assert.equal(parsed.fields.title, undefined);
  assert.ok(parsed.warnings.length >= 2);
});

test("reply signals: corrections are flagged", () => {
  const signals = replySignals([
    { ts: "1.1", text: "date is actually Jan 16" },
    { ts: "1.2", text: "it's at howdy now" },
    { ts: "1.3", text: "looks good!" }
  ]);
  assert.equal(signals.length, 3);
  assert.ok(signals[0].possible_fields.includes("date"));
  assert.ok(signals[1].possible_fields.includes("venue"));
  assert.equal(signals[2].kind, "note");
});

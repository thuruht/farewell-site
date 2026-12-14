/*
  validate-site-data.mjs
  - Basic validation for Farewell/Howdy static JSON data.
  - Usage: node scripts/validate-site-data.mjs
  - Exit code 1 on errors, 0 on success.
*/
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const files = {
  site: "public/data/site.json",
  events: "public/data/events.json",
  archive: "public/data/archive.json",
  guestbook: "public/data/guestbook.json",
};

function readJson(rel) {
  const full = path.join(root, rel);
  return JSON.parse(fs.readFileSync(full, "utf8"));
}

function isHexColor(v) {
  return typeof v === "string" && /^#[0-9a-fA-F]{8}$/.test(v);
}

const errors = [];
const warnings = [];

try {
  const site = readJson(files.site);
  const events = readJson(files.events);
  const archive = readJson(files.archive);
  const guestbook = readJson(files.guestbook);

  if (!Array.isArray(events.events)) errors.push("events.json: `events` must be an array");
  if (!Array.isArray(archive.events)) errors.push("archive.json: `events` must be an array");
  if (!Array.isArray(guestbook.entries)) errors.push("guestbook.json: `entries` must be an array");

  for (const [name, list] of [["events", events.events || []], ["archive", archive.events || []]]) {
    list.forEach((e, i) => {
      const where = `${name}[${i}](${e.id || "no-id"})`;
      if (!e.title) errors.push(`${where}: missing title`);
      if (!e.date || !/^\d{4}-\d{2}-\d{2}$/.test(e.date)) errors.push(`${where}: invalid/missing date (YYYY-MM-DD)`);
      if (!["farewell", "howdy"].includes((e.venue || "").toLowerCase())) errors.push(`${where}: venue must be farewell|howdy`);
      if (e.imageUrl && typeof e.imageUrl !== "string") errors.push(`${where}: imageUrl must be string`);
    });
  }

  (guestbook.entries || []).forEach((g, i) => {
    const where = `guestbook[${i}]`;
    if (!g.text || String(g.text).trim().length === 0) errors.push(`${where}: missing text`);
    if (g.color && !isHexColor(g.color)) warnings.push(`${where}: color should be #rrggbbaa`);
  });

  const menus = site.menus || {};
  for (const key of ["drinks", "food"]) {
    if (!menus[key]) errors.push(`site.json: missing menus.${key}`);
    else if (!Array.isArray(menus[key].categories)) errors.push(`site.json: menus.${key}.categories must be array`);
  }

  const calendars = Array.isArray(site.calendars) ? site.calendars : [];
  if (site.calendars && !Array.isArray(site.calendars)) errors.push("site.json: `calendars` must be an array");
  const seenMonths = new Set();
  calendars.forEach((entry, i) => {
    const where = `site.json calendars[${i}]`;
    if (!entry.month || !/^\d{4}-\d{2}$/.test(entry.month)) errors.push(`${where}: month must be YYYY-MM`);
    if (seenMonths.has(entry.month)) errors.push(`${where}: duplicate month ${entry.month}`);
    seenMonths.add(entry.month);
    const images = entry.images || {};
    const keys = Object.keys(images);
    if (keys.length === 0) errors.push(`${where}: needs at least one of images.all|farewell|howdy`);
    for (const key of keys) {
      if (!["all", "farewell", "howdy"].includes(key)) errors.push(`${where}: unknown image key "${key}"`);
      if (typeof images[key] !== "string" || !images[key].startsWith("/")) errors.push(`${where}: images.${key} must be a root-relative path`);
    }
  });

  // Check referenced local images exist.
  for (const e of [...(events.events || []), ...(archive.events || [])]) {
    if (typeof e.imageUrl === "string" && e.imageUrl.startsWith("/")) {
      const rel = e.imageUrl.replace(/^\//, "public/");
      const full = path.join(root, rel);
      if (!fs.existsSync(full)) warnings.push(`missing local image: ${e.imageUrl} (${e.id || e.title})`);
    }
  }

  for (const entry of calendars) {
    for (const [key, src] of Object.entries(entry.images || {})) {
      if (typeof src !== "string" || !src.startsWith("/")) continue;
      if (!fs.existsSync(path.join(root, src.replace(/^\//, "public/")))) {
        warnings.push(`missing calendar image: ${src} (${entry.month} ${key})`);
      }
    }
  }

  console.log("Farewell/Howdy data validation");
  console.log(`- events: ${(events.events || []).length}`);
  console.log(`- archive: ${(archive.events || []).length}`);
  console.log(`- guestbook: ${(guestbook.entries || []).length}`);
  console.log(`- menus: ${Object.keys(menus).join(", ") || "(none)"}`);
  console.log(`- calendars: ${calendars.length}${calendars.length ? ` (${calendars.map((c) => c.month).join(", ")})` : ""}`);
  if (warnings.length) {
    console.log("\nWarnings:");
    for (const w of warnings) console.log(`- ${w}`);
  }
  if (errors.length) {
    console.error("\nErrors:");
    for (const e of errors) console.error(`- ${e}`);
    process.exit(1);
  }
  console.log("\nOK");
} catch (err) {
  console.error("Validation failed:", err.message);
  process.exit(1);
}

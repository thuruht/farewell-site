/*
  Caption parser for Slack flyer posts. Deterministic, no model calls.
  Everything it returns is a best guess; the draft is always reviewed by a human.
*/

const MONTHS = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3,
  apr: 4, april: 4, may: 5, jun: 6, june: 6, jul: 7, july: 7,
  aug: 8, august: 8, sep: 9, sept: 9, september: 9, oct: 10, october: 10,
  nov: 11, november: 11, dec: 12, december: 12
};

const MONTH_RE = Object.keys(MONTHS).join("|");
const DAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

const NOT_A_BAND = new Set([
  "at", "the", "a", "and", "with", "w", "vs", "presents", "present",
  "farewell", "howdy", "pwyc", "free", "donation", "sliding", "scale",
  "doors", "show", "music", "pm", "am", "tonight", "tomorrow", "today",
  "this", "next", "monday", "tuesday", "wednesday", "thursday", "friday",
  "saturday", "sunday", "jan", "feb", "mar", "apr", "may", "jun",
  "jul", "aug", "sep", "oct", "nov", "dec", "january", "february",
  "march", "april", "june", "july", "august", "september", "october",
  "november", "december", "all", "ages", "21+", "18+", "all-ages"
]);

export function kcToday(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Chicago",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(now);
}

export function kcDateFromTs(ts) {
  const seconds = Number(ts);
  if (!Number.isFinite(seconds)) return null;
  return kcToday(new Date(seconds * 1000));
}

function isoFromParts(year, month, day) {
  const dt = new Date(Date.UTC(year, month - 1, day));
  return dt.toISOString().slice(0, 10);
}

function addDays(isoDate, days) {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

function validDay(month, day) {
  if (day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(2024, month - 1, day));
  return dt.getUTCMonth() === month - 1;
}

function resolveNearestDate(month, day, todayIso) {
  let candidate = isoFromParts(Number(todayIso.slice(0, 4)), month, day);
  const year = Number(todayIso.slice(0, 4));
  if (candidate < todayIso) candidate = isoFromParts(year + 1, month, day);
  return candidate;
}

export function extractDate(text, { today = kcToday() } = {}) {
  const iso = text.match(/\b(20\d{2})[/.-](0?[1-9]|1[0-2])[/.-](0?[1-9]|[12]\d|3[01])\b/);
  if (iso && validDay(Number(iso[2]), Number(iso[3]))) {
    return { value: `${iso[1]}-${iso[2].padStart(2, "0")}-${iso[3].padStart(2, "0")}`, confidence: "high" };
  }

  const us = text.match(/\b(0?[1-9]|1[0-2])[/.-](0?[1-9]|[12]\d|3[01])(?:[/.-](20\d{2}|\d{2}))?\.?\b/);
  if (us && validDay(Number(us[1]), Number(us[2]))) {
    const month = Number(us[1]);
    const day = Number(us[2]);
    if (us[3]) {
      let year = Number(us[3]);
      if (year < 100) year += 2000;
      return { value: isoFromParts(year, month, day), confidence: "high" };
    }
    return { value: resolveNearestDate(month, day, today), confidence: "medium" };
  }

  const named = text.match(new RegExp(`\\b(${MONTH_RE})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:[,\\s]+(20\\d{2}))?\\b`, "i"));
  if (named) {
    const month = MONTHS[named[1].toLowerCase()];
    const day = Number(named[2]);
    if (validDay(month, day)) {
      return {
        value: named[3] ? isoFromParts(Number(named[3]), month, day) : resolveNearestDate(month, day, today),
        confidence: named[3] ? "high" : "medium"
      };
    }
  }

  const reverse = text.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTH_RE})\\.?(?:[,\\s]+(20\\d{2}))?\\b`, "i"));
  if (reverse) {
    const day = Number(reverse[1]);
    const month = MONTHS[reverse[2].toLowerCase()];
    if (validDay(month, day)) {
      return {
        value: reverse[3] ? isoFromParts(Number(reverse[3]), month, day) : resolveNearestDate(month, day, today),
        confidence: reverse[3] ? "high" : "medium"
      };
    }
  }

  if (/\btomorrow\b/i.test(text)) return { value: addDays(today, 1), confidence: "high" };
  if (/\b(tonight|today)\b/i.test(text)) return { value: today, confidence: "high" };

  const weekday = text.match(new RegExp(`\\b(?:this\\s+|next\\s+)?(${DAY_NAMES.join("|")})\\b`, "i"));
  if (weekday) {
    const target = DAY_NAMES.indexOf(weekday[1].toLowerCase());
    const current = new Date(`${today}T12:00:00Z`).getUTCDay();
    let daysAhead = (target - current + 7) % 7;
    if (daysAhead === 0 && /^next\b/i.test(weekday[0])) daysAhead = 7;
    return { value: addDays(today, daysAhead), confidence: "low" };
  }

  return null;
}

export function extractPrice(text) {
  const pwyc = /\b(?:p\.?w\.?y\.?c\.?|pay what you can|sliding scale)\b/i.test(text);
  const range = text.match(/\$\s*(\d+)\s*-\s*(\d+)/);
  const dollar = text.match(/\$\s*(\d+)/);

  if (range) {
    const value = `$${range[1]}-${range[2]}`;
    return { value: pwyc ? `PWYC (${value})` : value, confidence: "high" };
  }
  if (pwyc && dollar) return { value: `PWYC / $${dollar[1]} minimum`, confidence: "high" };
  if (pwyc) return { value: "PWYC", confidence: "high" };
  if (/\bfree\b/i.test(text) && !dollar) return { value: "Free", confidence: "high" };
  if (/\bdonation\b/i.test(text)) return { value: "Donation", confidence: "high" };
  if (dollar) return { value: `$${dollar[1]}`, confidence: "high" };
  return null;
}

export function extractTime(text) {
  const doorsShow = text.match(
    /doors\s*(?:at\s*)?(\d{1,2})\s*(?:pm|am)?\s*[/,&]\s*(?:show|music)\s*(?:at\s*)?(\d{1,2})\s*(?:pm|am)?/i
  );
  if (doorsShow) {
    return { value: `Doors at ${doorsShow[1]}pm / Music at ${doorsShow[2]}pm`, confidence: "high" };
  }

  const single = text.match(/\b(\d{1,2})(?::(\d{2}))?\s*(pm|am)\b/i);
  if (single) {
    const minutes = single[2] ? `:${single[2]}` : "";
    return { value: `${single[1]}${minutes}${single[3].toLowerCase()}`, confidence: "high" };
  }
  return null;
}

function stripCaptionNoise(text) {
  return text
    .replace(/do not announce until\s*[^.\n]*/gi, "")
    .replace(/hold until\s*[^.\n]*/gi, "")
    .replace(/embargo\s*:?\s*[^.\n]*/gi, "")
    .replace(/\b(20\d{2})[/.-](0?[1-9]|1[0-2])[/.-](0?[1-9]|[12]\d|3[01])\b/g, "")
    .replace(/\b(0?[1-9]|1[0-2])[/.-](0?[1-9]|[12]\d|3[01])(?:[/.-](20\d{2}|\d{2}))?\.?\b/g, "")
    .replace(new RegExp(`\\b(?:${MONTH_RE})\\w*\\s+\\d{1,2}(?:st|nd|rd|th)?(?:\\s*,?\\s*\\d{4})?\\b`, "gi"), "")
    .replace(new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?(?:${MONTH_RE})\\w*(?:\\s*,?\\s*\\d{4})?\\b`, "gi"), "")
    .replace(/\b(?:tonight|tomorrow|today|this\s+\w+day|next\s+\w+day)\b/gi, "")
    .replace(/\$\s*\d+\s*-\s*\d+/g, "")
    .replace(/\$\s*\d+/g, "")
    .replace(/\b(?:p\.?w\.?y\.?c\.?|pay what you can|sliding scale|free|donation)\b/gi, "")
    .replace(/\bdoors?\s*(?:at\s*)?\d{1,2}\s*(?:pm|am)?\s*[/,&]\s*(?:show|music)\s*(?:at\s*)?\d{1,2}\s*(?:pm|am)?\b/gi, "")
    .replace(/\b\d{1,2}(?::\d{2})?\s*(?:pm|am)\b/gi, "")
    .replace(/\b(?:at\s+)?(?:farewell|howdy)\b/gi, "")
    .replace(/\b6515\b|\b6523\b/g, "")
    .replace(/\b(?:repost|reup|re-up|revised|updated?|redo)\b:?\s*/gi, "");
}

export function extractPerformers(text) {
  const cleaned = stripCaptionNoise(text)
    .replace(/[-–—@]\s*/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (cleaned.length < 2) return null;

  const parts = cleaned
    .split(/\s*(?:\+|\/|,)\s*|\s+(?:w\/|with)\s+/i)
    .map((part) => part.trim().replace(/^[\s.:;-]+|[\s.:;-]+$/g, ""))
    .filter((part) => {
      if (part.length < 2) return false;
      const words = part.toLowerCase().split(/\s+/);
      if (words.length === 1 && NOT_A_BAND.has(words[0])) return false;
      if (words.every((word) => NOT_A_BAND.has(word))) return false;
      return true;
    });

  return parts.length ? parts : null;
}

export function detectVenue(text) {
  const lower = String(text || "").toLowerCase();
  if (lower.includes("howdy") || lower.includes("6523")) return { value: "howdy", confidence: "high" };
  if (lower.includes("farewell") || lower.includes("6515")) return { value: "farewell", confidence: "high" };
  return null;
}

export function stripEmbargo(text) {
  return String(text || "")
    .replace(/do not announce until\s+[^.\n]+\.?/gi, "")
    .replace(/embargo\s*:\s*[^.\n]+\.?/gi, "")
    .replace(/hold until\s+[^.\n]+\.?/gi, "")
    .trim();
}

export function detectEmbargo(text, { today = kcToday() } = {}) {
  const match = String(text || "").match(/(?:do not announce until|embargo\s*:|hold until)\s+([^.\n]+)/i);
  if (!match) return null;
  const parsed = extractDate(match[1], { today });
  return { date: parsed?.value ?? null, raw: match[0].trim(), confidence: parsed?.confidence ?? "low" };
}

export function parseCaption(caption, { today = kcToday() } = {}) {
  const clean = stripEmbargo(caption);
  const fields = {};
  const confidence = {};
  const warnings = [];

  const date = extractDate(clean, { today });
  if (date) {
    fields.date = date.value;
    confidence.date = date.confidence;
  } else {
    warnings.push("date not found in caption");
  }

  const price = extractPrice(clean);
  if (price) {
    fields.suggestedPrice = price.value;
    confidence.suggestedPrice = price.confidence;
  }

  const time = extractTime(clean);
  if (time) {
    fields.time = time.value;
    confidence.time = time.confidence;
  }

  const performers = extractPerformers(clean);
  if (performers) {
    fields.performers = performers;
    fields.title = performers.join(" / ");
    confidence.title = "medium";
    confidence.performers = "medium";
  } else {
    warnings.push("no performer/title found in caption");
  }

  const venue = detectVenue(caption);
  if (venue) {
    fields.venue = venue.value;
    confidence.venue = venue.confidence;
  } else {
    warnings.push("venue not found in caption");
  }

  const embargo = detectEmbargo(caption, { today });
  if (embargo) {
    fields.embargo = embargo;
    warnings.push(`embargoed until ${embargo.date ?? "unknown date"}`);
  }

  return { fields, confidence, warnings, cleanCaption: clean };
}

export function replySignals(replies = []) {
  const signals = [];
  const fields = [
    ["date", /\b(?:date|day)\b.*\b(?:actually|change|move|wrong|should|is)\b|\b(?:moved|rescheduled)\b/i],
    ["venue", /\b(?:venue|room)\b.*\b(?:actually|change|wrong|should|is)\b|\b(?:it'?s at|now at)\s+(?:farewell|howdy)\b/i],
    ["time", /\b(?:time|doors|show)\b.*\b(?:actually|change|wrong|should|is)\b/i],
    ["suggestedPrice", /\b(?:price|cover|cost|door)\b.*\b(?:actually|change|wrong|should|is)\b|\$\s*\d+/i],
    ["title", /\b(?:title|lineup|bands?|performers?)\b.*\b(?:actually|change|wrong|should|is)\b/i],
    ["status", /\b(?:cancelled|canceled|postponed|moved)\b/i]
  ];

  for (const reply of replies) {
    const text = String(reply.text || "").trim();
    if (!text || text.toLowerCase() === "release" || text.toLowerCase() === "delete") continue;
    const matched = fields.filter(([, re]) => re.test(text)).map(([field]) => field);
    signals.push({
      ts: reply.ts ?? null,
      author: reply.user ?? null,
      text,
      possible_fields: matched,
      kind: matched.length ? "correction" : "note"
    });
  }

  return signals;
}

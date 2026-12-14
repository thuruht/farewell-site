import fs from 'fs';
import path from 'path';

const rawPath = process.argv[2] || '/tmp/farewell_events_raw.json';
const outDir = process.argv[3] || path.resolve('public/data');
const rows = JSON.parse(fs.readFileSync(rawPath, 'utf8'));

function normalizeDate(value) {
  const s = String(value || '').trim();
  if (!s) return null;
  // YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  // MM.DD.YY or MM.DD.YYYY
  let m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{2,4})$/);
  if (m) {
    const mm = m[1].padStart(2, '0');
    const dd = m[2].padStart(2, '0');
    let yy = m[3];
    if (yy.length === 2) yy = (Number(yy) > 70 ? '19' : '20') + yy;
    return `${yy}-${mm}-${dd}`;
  }
  // MM/DD/YY or MM/DD/YYYY
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (m) {
    const mm = m[1].padStart(2, '0');
    const dd = m[2].padStart(2, '0');
    let yy = m[3];
    if (yy.length === 2) yy = (Number(yy) > 70 ? '19' : '20') + yy;
    return `${yy}-${mm}-${dd}`;
  }
  // Fallback: Date parse
  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  return null;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function dateTitle(isoDate) {
  const d = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return `${WEEKDAYS[d.getUTCDay()]}, ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

function parseJsonArray(value) {
  if (Array.isArray(value)) return value.map(String).filter(Boolean);
  if (typeof value !== 'string' || !value.trim()) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(String).filter(Boolean) : [];
  } catch {
    return [];
  }
}

function cleanText(value) {
  if (value == null) return null;
  const s = String(value).trim();
  return s ? s : null;
}

function normalizeImageUrl(url) {
  const s = cleanText(url);
  if (!s) return null;
  if (/^https?:\/\//i.test(s)) return s;
  // Worker-served R2 images: keep as absolute to live domain so static site can display them now.
  if (s.startsWith('/images/')) return `https://farewellcafe.com${s}`;
  if (s.startsWith('/')) return s;
  return s;
}

function normalizeStatus(value) {
  const s = String(value || 'active').toLowerCase();
  if (s === 'cancelled' || s === 'canceled') return 'cancelled';
  if (s === 'draft') return 'draft';
  return 'active';
}

function normalizeVenue(value) {
  const s = String(value || '').toLowerCase().trim();
  return s === 'howdy' ? 'howdy' : 'farewell';
}

const seen = new Set();
const normalized = [];
const bad = [];

for (const row of rows) {
  const date = normalizeDate(row.date);
  if (!date) { bad.push({ id: row.id, date: row.date, reason: 'bad date' }); continue; }
  const venue = normalizeVenue(row.venue);
  const id = cleanText(row.id) || `event-${date}-${venue}-${Math.random().toString(36).slice(2, 8)}`;
  if (seen.has(id)) continue;
  seen.add(id);

  const performers = parseJsonArray(row.performers);
  const title = cleanText(row.title) || (performers.length ? performers.join(' / ') : dateTitle(date));

  normalized.push({
    id,
    title,
    date,
    time: cleanText(row.event_time),
    venue,
    imageUrl: normalizeImageUrl(row.flyer_image_url),
    description: cleanText(row.description),
    suggestedPrice: cleanText(row.price),
    ticketLink: cleanText(row.ticket_url),
    ageRestriction: cleanText(row.age_restriction),
    performers,
    tags: parseJsonArray(row.tags),
    status: normalizeStatus(row.status),
    is_featured: Boolean(row.is_featured),
    source: cleanText(row.source) || (cleanText(row.slack_ts) ? 'flyer-eater' : 'manual'),
    slack_ts: cleanText(row.slack_ts) || null,
  });
}

normalized.sort((a, b) => (a.date + a.title).localeCompare(b.date + b.title));

// KC "today" split (static export time) - keep simple.
const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
const upcoming = normalized.filter((e) => e.date >= today && e.status !== 'cancelled');
const past = normalized.filter((e) => e.date < today || e.status === 'cancelled');

// For archive, keep only events with images or recent-ish? keep all past (it's static JSON, small).
const metaBase = {
  schema_version: 1,
  timezone: 'America/Chicago',
  last_published: new Date().toISOString(),
  source: 'exported-from-farwhy_uni-d1'
};

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'events.json'), JSON.stringify({ meta: { ...metaBase, kind: 'upcoming' }, events: upcoming }, null, 2) + '\n');
fs.writeFileSync(path.join(outDir, 'archive.json'), JSON.stringify({ meta: { ...metaBase, kind: 'archive' }, events: past.reverse() }, null, 2) + '\n');
fs.writeFileSync(path.join(outDir, 'events.all.json'), JSON.stringify({ meta: { ...metaBase, kind: 'all' }, events: normalized }, null, 2) + '\n');

console.log(JSON.stringify({
  total: normalized.length,
  upcoming: upcoming.length,
  past: past.length,
  bad: bad.length,
  withImages: normalized.filter(e => e.imageUrl).length,
  today
}, null, 2));
if (bad.length) {
  console.log('BAD:', bad.slice(0, 10));
}

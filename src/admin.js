/*
  Admin API for the Farewell / Howdy Worker.
  - Every route is gated by a Cloudflare Access JWT (or a local-only dev email).
  - Editorial data lives in D1: events, menus/menu_items, calendars, community_notes.
  - No secrets are returned to the browser; the Access assertion stays server-side.
*/

const PREFIX = "/admin/api";
const MAX_BODY = 64 * 1024;

const VENUES = new Set(["farewell", "howdy"]);
const KINDS = new Set(["drinks", "food"]);
const SCOPES = new Set(["all", "farewell", "howdy"]);
const EVENT_STATUS = new Set(["active", "cancelled", "postponed"]);
const NOTE_STATUS = new Set(["visible", "hidden"]);

let certCache = { team: "", keys: [], expires: 0 };

export async function handleAdmin(request, env, url) {
  const auth = await requireAccess(request, env, url);
  if (!auth.ok) return json({ error: auth.error }, auth.status);

  const parts = url.pathname.slice(PREFIX.length).split("/").filter(Boolean);
  const [resource, id, extra] = parts;
  const method = request.method;

  if (!resource) return json({ error: "Admin API" }, 200);

  if (resource === "session" && method === "GET") {
    return json({ email: auth.email });
  }

  if (resource === "overview" && method === "GET") {
    return getOverview(env);
  }

  if (resource === "events") {
    if (!id && method === "GET") return listEvents(request, env, url);
    if (!id && method === "POST") return createEvent(request, env);
    if (id && method === "PATCH") return updateEvent(request, env, id);
    if (id && method === "DELETE") return deleteEvent(env, id);
    return methodNotAllowed("GET, POST, PATCH, DELETE");
  }

  if (resource === "menus" && !id && method === "GET") {
    return listMenus(env);
  }

  if (resource === "menu-items") {
    if (!id && method === "POST") return createMenuItem(request, env);
    if (id && method === "PATCH") return updateMenuItem(request, env, id);
    if (id && method === "DELETE") return deleteMenuItem(env, id);
    return methodNotAllowed("POST, PATCH, DELETE");
  }

  if (resource === "community") {
    if (!id && method === "GET") return listCommunity(request, env, url);
    if (id && method === "PATCH") return updateCommunityNote(request, env, id);
    if (id && method === "DELETE") return deleteCommunityNote(env, id);
    return methodNotAllowed("GET, PATCH, DELETE");
  }

  if (resource === "calendars") {
    if (!id && method === "GET") return listCalendars(env);
    if (id && extra && method === "PUT") return upsertCalendar(request, env, id, extra);
    if (id && extra && method === "DELETE") return deleteCalendar(env, id, extra);
    return methodNotAllowed("GET, PUT, DELETE");
  }

  return json({ error: "Not found" }, 404);
}

/* auth */

function isLocalHost(hostname) {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]" || hostname.endsWith(".localhost");
}

async function requireAccess(request, env, url) {
  const devEmail = env.ADMIN_DEV_EMAIL;
  const hasEdge = Boolean(request.headers.get("cf-ray"));
  if (devEmail && env.ENVIRONMENT === "development" && !hasEdge && isLocalHost(url.hostname)) {
    return { ok: true, email: devEmail };
  }

  if (!env.ACCESS_TEAM_DOMAIN || (!env.ACCESS_AUD && !env.ACCESS_AUD_ADMIN && !env.ACCESS_AUD_TEST)) {
    return { ok: false, status: 503, error: "Sign-in isn't set up yet" };
  }

  const token = request.headers.get("cf-access-jwt-assertion");
  if (!token) return { ok: false, status: 401, error: "Sign-in required" };

  const claims = await verifyAccessJwt(token, env, url);
  if (!claims.ok) {
    const expired = claims.error.includes("expired");
    return { ok: false, status: 401, error: expired ? "Sign-in expired. Reload to sign in again." : "Sign-in failed. Reload to sign in again." };
  }
  return { ok: true, email: claims.email };
}

async function verifyAccessJwt(token, env, url) {
  const parts = token.split(".");
  if (parts.length !== 3) return { ok: false, error: "Malformed Access token" };

  let header;
  let payload;
  try {
    header = JSON.parse(b64urlText(parts[0]));
    payload = JSON.parse(b64urlText(parts[1]));
  } catch {
    return { ok: false, error: "Malformed Access token" };
  }

  if (header.alg !== "RS256" || !header.kid) {
    return { ok: false, error: "Unsupported Access token" };
  }

  const team = env.ACCESS_TEAM_DOMAIN.replace(/^https?:\/\//, "").replace(/\/$/, "");
  let keys;
  try {
    keys = await getAccessKeys(team);
  } catch {
    return { ok: false, error: "Access keys unavailable" };
  }
  let jwk = keys.find((key) => key.kid === header.kid);
  if (!jwk) {
    certCache.expires = 0;
    try {
      keys = await getAccessKeys(team);
    } catch {
      return { ok: false, error: "Access keys unavailable" };
    }
    jwk = keys.find((key) => key.kid === header.kid);
  }
  if (!jwk) return { ok: false, error: "Unknown Access key" };

  let key;
  try {
    key = await crypto.subtle.importKey(
      "jwk",
      jwk,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"]
    );
  } catch {
    return { ok: false, error: "Bad Access key" };
  }

  let valid = false;
  try {
    const signature = b64urlBytes(parts[2]);
    const data = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, signature, data);
  } catch {
    return { ok: false, error: "Bad Access signature" };
  }
  if (!valid) return { ok: false, error: "Bad Access signature" };

  const now = Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== "number" || !Number.isFinite(payload.exp) || payload.exp <= now) {
    return { ok: false, error: "Access token expired" };
  }
  if (payload.nbf !== undefined && (typeof payload.nbf !== "number" || payload.nbf > now + 60)) {
    return { ok: false, error: "Access token not active" };
  }

  const expectedIssuer = `https://${team}`;
  if (payload.iss !== expectedIssuer) {
    return { ok: false, error: "Access issuer mismatch" };
  }

  const audience = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  const allAllowed = String(env.ACCESS_AUD || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  // Each admin host accepts only its own app's audience (fallback: combined list).
  const hostAud =
    url.hostname === "admin.farewellcafe.com" ? env.ACCESS_AUD_ADMIN :
    url.hostname === "test.farewellcafe.com" ? env.ACCESS_AUD_TEST : "";
  const allowed = hostAud ? [hostAud] : allAllowed;
  if (!audience.some((aud) => allowed.includes(aud))) {
    return { ok: false, error: "Access audience mismatch" };
  }

  const email = payload.email || payload.common_name;
  if (!email) return { ok: false, error: "Access token has no identity" };
  return { ok: true, email: String(email) };
}

async function getAccessKeys(team) {
  const now = Date.now();
  if (certCache.team === team && certCache.expires > now && certCache.keys.length > 0) {
    return certCache.keys;
  }

  const res = await fetch(`https://${team}/cdn-cgi/access/certs`);
  if (!res.ok) throw new Error(`Access certs ${res.status}`);
  const data = await res.json();
  const keys = Array.isArray(data.keys) ? data.keys : [];
  certCache = { team, keys, expires: now + 60 * 60 * 1000 };
  return keys;
}

function b64urlText(value) {
  return new TextDecoder().decode(b64urlBytes(value));
}

function b64urlBytes(value) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (value.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/* overview */

async function getOverview(env) {
  const [upcoming, past, visible, hidden, menuItems, calendars, published] = await Promise.all([
    count(env, "SELECT COUNT(*) AS n FROM events WHERE date >= date('now') AND status != 'cancelled'"),
    count(env, "SELECT COUNT(*) AS n FROM events WHERE date < date('now')"),
    count(env, "SELECT COUNT(*) AS n FROM community_notes WHERE status = 'visible'"),
    count(env, "SELECT COUNT(*) AS n FROM community_notes WHERE status != 'visible'"),
    count(env, "SELECT COUNT(*) AS n FROM menu_items WHERE active = 1"),
    count(env, "SELECT COUNT(*) AS n FROM calendars"),
    env.DB.prepare("SELECT * FROM publish_log ORDER BY created_at DESC LIMIT 1").first()
  ]);

  return json({
    events: { upcoming, past, total: upcoming + past },
    notes: { visible, hidden, total: visible + hidden },
    menu_items: menuItems,
    calendars,
    last_publish: published || null
  });
}

async function count(env, sql) {
  const row = await env.DB.prepare(sql).first();
  return Number(row?.n || 0);
}

/* events */

async function listEvents(request, env, url) {
  const scope = url.searchParams.get("scope") || "all";
  const venue = url.searchParams.get("venue") || "";
  const q = clean(url.searchParams.get("q") || "", 80);
  const limit = clamp(Number(url.searchParams.get("limit")) || 100, 1, 200);

  const where = [];
  const params = [];

  if (scope === "upcoming") where.push("date >= date('now')");
  else if (scope === "past") where.push("date < date('now')");

  if (VENUES.has(venue)) {
    where.push("venue = ?");
    params.push(venue);
  }

  if (q) {
    where.push("(title LIKE ? ESCAPE '\\' OR performers LIKE ? ESCAPE '\\' OR description LIKE ? ESCAPE '\\')");
    const esc = q.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_");
    const like = `%${esc}%`;
    params.push(like, like, like);
  }

  const sql = `SELECT * FROM events
    ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
    ORDER BY ${scope === "past" ? "date DESC" : "date ASC"}
    LIMIT ?`;
  params.push(limit);

  const { results } = await env.DB.prepare(sql).bind(...params).all();
  return json({ events: (results || []).map(toEvent) });
}

async function createEvent(request, env) {
  const body = await readJson(request);
  if (!body.ok) return json({ error: body.error }, body.status);

  const input = body.value;
  const event = {
    id: `event_${crypto.randomUUID()}`,
    title: clean(input.title, 180),
    date: clean(input.date, 10),
    venue: clean(input.venue, 20),
    event_time: clean(input.event_time, 80),
    flyer_image_url: safePath(input.flyer_image_url),
    ticket_url: safeUrl(input.ticket_url),
    description: clean(input.description, 2000),
    price: clean(input.price, 30),
    status: EVENT_STATUS.has(input.status) ? input.status : "active",
    is_featured: input.is_featured ? 1 : 0,
    performers: clean(input.performers, 300),
    tags: clean(input.tags, 200),
    age_restriction: clean(input.age_restriction, 80)
  };

  const problem = validateEvent(event);
  if (problem) return json({ error: problem }, 400);

  await env.DB.prepare(
    `INSERT INTO events
      (id, title, date, venue, event_time, flyer_image_url, ticket_url, description,
       price, status, is_featured, performers, tags, age_restriction)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      event.id, event.title, event.date, event.venue, event.event_time || null,
      event.flyer_image_url || null, event.ticket_url || null, event.description || null,
      event.price || null, event.status, event.is_featured, event.performers || null,
      event.tags || null, event.age_restriction || null
    )
    .run();

  return json({ event: await getEvent(env, event.id) }, 201);
}

async function updateEvent(request, env, id) {
  const existing = await env.DB.prepare("SELECT * FROM events WHERE id = ?").bind(id).first();
  if (!existing) return json({ error: "Event not found" }, 404);

  const body = await readJson(request);
  if (!body.ok) return json({ error: body.error }, body.status);
  const input = body.value;

  const event = {
    ...existing,
    title: pick(input, "title", existing.title, clean, 180),
    date: pick(input, "date", existing.date, clean, 10),
    venue: pick(input, "venue", existing.venue, clean, 20),
    event_time: pick(input, "event_time", existing.event_time, clean, 80),
    flyer_image_url: pick(input, "flyer_image_url", existing.flyer_image_url, safePath),
    ticket_url: pick(input, "ticket_url", existing.ticket_url, safeUrl),
    description: pick(input, "description", existing.description, clean, 2000),
    price: pick(input, "price", existing.price, clean, 30),
    status: EVENT_STATUS.has(input.status) ? input.status : existing.status,
    is_featured: input.is_featured === undefined ? existing.is_featured : input.is_featured ? 1 : 0,
    performers: pick(input, "performers", existing.performers, clean, 300),
    tags: pick(input, "tags", existing.tags, clean, 200),
    age_restriction: pick(input, "age_restriction", existing.age_restriction, clean, 80)
  };

  const problem = validateEvent(event);
  if (problem) return json({ error: problem }, 400);

  await env.DB.prepare(
    `UPDATE events SET
       title = ?, date = ?, venue = ?, event_time = ?, flyer_image_url = ?,
       ticket_url = ?, description = ?, price = ?, status = ?, is_featured = ?,
       performers = ?, tags = ?, age_restriction = ?, updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`
  )
    .bind(
      event.title, event.date, event.venue, event.event_time || null,
      event.flyer_image_url || null, event.ticket_url || null, event.description || null,
      event.price || null, event.status, event.is_featured ? 1 : 0,
      event.performers || null, event.tags || null, event.age_restriction || null, id
    )
    .run();

  return json({ event: await getEvent(env, id) });
}

async function deleteEvent(env, id) {
  const res = await env.DB.prepare("DELETE FROM events WHERE id = ?").bind(id).run();
  if (!res.meta?.changes) return json({ error: "Event not found" }, 404);
  return json({ ok: true });
}

async function getEvent(env, id) {
  const row = await env.DB.prepare("SELECT * FROM events WHERE id = ?").bind(id).first();
  return row ? toEvent(row) : null;
}

function validateEvent(event) {
  if (!event.title) return "Title is required";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(event.date)) return "Enter the date like 2026-12-25";
  {
    const [yy, mm, dd] = event.date.split("-").map(Number);
    const dt = new Date(Date.UTC(yy, mm - 1, dd));
    if (dt.getUTCFullYear() !== yy || dt.getUTCMonth() !== mm - 1 || dt.getUTCDate() !== dd) {
      return "That date doesn't exist. Check the month and day.";
    }
  }
  if (!VENUES.has(event.venue)) return "Venue has to be Farewell or Howdy";
  if (!EVENT_STATUS.has(event.status)) return "That status isn't one of the choices";
  return "";
}

function toEvent(row) {
  return {
    id: row.id,
    title: row.title,
    date: row.date,
    venue: row.venue,
    event_time: row.event_time || "",
    flyer_image_url: row.flyer_image_url || "",
    ticket_url: row.ticket_url || "",
    description: row.description || "",
    price: row.price || "",
    status: row.status || "active",
    is_featured: Boolean(row.is_featured),
    performers: row.performers || "",
    tags: row.tags || "",
    age_restriction: row.age_restriction || "",
    created_at: row.created_at,
    updated_at: row.updated_at
  };
}

/* menus */

async function listMenus(env) {
  const [menus, items] = await Promise.all([
    env.DB.prepare("SELECT * FROM menus ORDER BY venue ASC, kind ASC, display_order ASC, id ASC").all(),
    env.DB.prepare("SELECT * FROM menu_items ORDER BY menu_id ASC, category ASC, display_order ASC, id ASC").all()
  ]);

  const byMenu = new Map();
  for (const item of items.results || []) {
    if (!byMenu.has(item.menu_id)) byMenu.set(item.menu_id, []);
    byMenu.get(item.menu_id).push(toMenuItem(item));
  }

  return json({
    menus: (menus.results || []).map((menu) => ({
      id: menu.id,
      venue: menu.venue,
      name: menu.name,
      kind: menu.kind || "drinks",
      display_order: menu.display_order,
      active: Boolean(menu.active),
      items: byMenu.get(menu.id) || []
    }))
  });
}

async function createMenuItem(request, env) {
  const body = await readJson(request);
  if (!body.ok) return json({ error: body.error }, body.status);
  const input = body.value;

  const menuId = Number(input.menu_id);
  if (!Number.isInteger(menuId) || menuId <= 0) return json({ error: "Choose a menu first" }, 400);
  const menu = await env.DB.prepare("SELECT id FROM menus WHERE id = ?").bind(menuId).first();
  if (!menu) return json({ error: "Menu not found" }, 404);

  const item = {
    name: clean(input.name, 120),
    description: clean(input.description, 500),
    price: clean(input.price, 30),
    category: clean(input.category, 80) || "Uncategorized",
    display_order: clamp(Number(input.display_order) || 0, -9999, 9999),
    active: input.active === false ? 0 : 1
  };
  if (!item.name) return json({ error: "Name is required" }, 400);

  const res = await env.DB.prepare(
    `INSERT INTO menu_items (menu_id, name, description, price, category, display_order, active)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(menuId, item.name, item.description || null, item.price || null, item.category, item.display_order, item.active)
    .run();

  const row = await env.DB.prepare("SELECT * FROM menu_items WHERE id = ?").bind(res.meta.last_row_id).first();
  return json({ item: toMenuItem(row) }, 201);
}

async function updateMenuItem(request, env, id) {
  const existing = await env.DB.prepare("SELECT * FROM menu_items WHERE id = ?").bind(id).first();
  if (!existing) return json({ error: "Menu item not found" }, 404);

  const body = await readJson(request);
  if (!body.ok) return json({ error: body.error }, body.status);
  const input = body.value;

  const item = {
    ...existing,
    name: pick(input, "name", existing.name, clean, 120),
    description: pick(input, "description", existing.description, clean, 500),
    price: pick(input, "price", existing.price, clean, 30),
    category: pick(input, "category", existing.category, clean, 80) || "Uncategorized",
    display_order: input.display_order === undefined ? existing.display_order : clamp(Number(input.display_order) || 0, -9999, 9999),
    active: input.active === undefined ? existing.active : input.active ? 1 : 0
  };
  if (!item.name) return json({ error: "Name is required" }, 400);

  await env.DB.prepare(
    `UPDATE menu_items SET name = ?, description = ?, price = ?, category = ?,
       display_order = ?, active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`
  )
    .bind(item.name, item.description || null, item.price || null, item.category, item.display_order, item.active ? 1 : 0, id)
    .run();

  const row = await env.DB.prepare("SELECT * FROM menu_items WHERE id = ?").bind(id).first();
  return json({ item: toMenuItem(row) });
}

async function deleteMenuItem(env, id) {
  const res = await env.DB.prepare("DELETE FROM menu_items WHERE id = ?").bind(id).run();
  if (!res.meta?.changes) return json({ error: "Menu item not found" }, 404);
  return json({ ok: true });
}

function toMenuItem(row) {
  return {
    id: row.id,
    menu_id: row.menu_id,
    name: row.name,
    description: row.description || "",
    price: row.price == null ? "" : String(row.price),
    category: row.category || "Uncategorized",
    display_order: row.display_order,
    active: Boolean(row.active)
  };
}

/* community */

async function listCommunity(request, env, url) {
  const status = url.searchParams.get("status") || "all";
  const limit = clamp(Number(url.searchParams.get("limit")) || 100, 1, 200);
  const where = NOTE_STATUS.has(status) ? "WHERE status = ?" : "";
  const params = where ? [status, limit] : [limit];

  const { results } = await env.DB.prepare(
    `SELECT id, name, body, color, typeface, drawing, status, created_at
       FROM community_notes ${where}
      ORDER BY created_at DESC LIMIT ?`
  )
    .bind(...params)
    .all();

  return json({ notes: (results || []).map(toAdminNote) });
}

async function updateCommunityNote(request, env, id) {
  const body = await readJson(request);
  if (!body.ok) return json({ error: body.error }, body.status);
  const status = body.value.status;
  if (!NOTE_STATUS.has(status)) return json({ error: "Status must be visible or hidden" }, 400);

  const res = await env.DB.prepare("UPDATE community_notes SET status = ? WHERE id = ?").bind(status, id).run();
  if (!res.meta?.changes) return json({ error: "Note not found" }, 404);

  const row = await env.DB.prepare(
    "SELECT id, name, body, color, typeface, drawing, status, created_at FROM community_notes WHERE id = ?"
  )
    .bind(id)
    .first();
  return json({ note: toAdminNote(row) });
}

async function deleteCommunityNote(env, id) {
  const res = await env.DB.prepare("DELETE FROM community_notes WHERE id = ?").bind(id).run();
  if (!res.meta?.changes) return json({ error: "Note not found" }, 404);
  return json({ ok: true });
}

function toAdminNote(row) {
  return {
    id: row.id,
    name: row.name,
    text: row.body || "",
    color: row.color,
    typeface: row.typeface,
    drawing: row.drawing || null,
    status: row.status,
    created_at: row.created_at
  };
}

/* calendars */

async function listCalendars(env) {
  const { results } = await env.DB.prepare(
    "SELECT month, venue_scope, image_path, alt, updated_at FROM calendars ORDER BY month DESC, venue_scope ASC"
  ).all();
  return json({ calendars: results || [] });
}

async function upsertCalendar(request, env, month, scope) {
  if (!/^\d{4}-\d{2}$/.test(month)) return json({ error: "Enter the month like 2026-12" }, 400);
  const monthNum = Number(month.slice(5, 7));
  if (monthNum < 1 || monthNum > 12) return json({ error: "Month has to be 01 to 12" }, 400);
  if (!SCOPES.has(scope)) return json({ error: "Rooms has to be Both, Farewell, or Howdy" }, 400);

  const body = await readJson(request);
  if (!body.ok) return json({ error: body.error }, body.status);

  const imagePath = safePath(body.value.image_path);
  if (!imagePath) return json({ error: "Image path is required" }, 400);
  const alt = clean(body.value.alt, 200) || `Farewell and Howdy ${month} calendar`;

  await env.DB.prepare(
    `INSERT INTO calendars (month, venue_scope, image_path, alt, updated_at)
     VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
     ON CONFLICT(month, venue_scope) DO UPDATE SET
       image_path = excluded.image_path,
       alt = excluded.alt,
       updated_at = CURRENT_TIMESTAMP`
  )
    .bind(month, scope, imagePath, alt)
    .run();

  const row = await env.DB.prepare("SELECT * FROM calendars WHERE month = ? AND venue_scope = ?").bind(month, scope).first();
  return json({ calendar: row });
}

async function deleteCalendar(env, month, scope) {
  const res = await env.DB.prepare("DELETE FROM calendars WHERE month = ? AND venue_scope = ?").bind(month, scope).run();
  if (!res.meta?.changes) return json({ error: "Calendar not found" }, 404);
  return json({ ok: true });
}

/* helpers */

async function readJson(request) {
  const ct = request.headers.get("content-type") || "";
  if (!ct.toLowerCase().includes("application/json")) {
    return { ok: false, status: 415, error: "Couldn't read that save. Try again." };
  }
  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > MAX_BODY) return { ok: false, status: 413, error: "Too big — try again with less text." };
  const raw = await request.text();
  if (raw.length > MAX_BODY) return { ok: false, status: 413, error: "Too big — try again with less text." };
  try {
    const value = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return { ok: false, status: 400, error: "Expected a JSON object" };
    }
    return { ok: true, value };
  } catch {
    return { ok: false, status: 400, error: "Bad JSON" };
  }
}

function clean(value, max) {
  if (value == null) return "";
  return [...String(value)
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\p{Cf}/gu, "")
    .replace(/\s+/g, " ")
    .trim()]
    .slice(0, max)
    .join("");
}

function pick(input, key, fallback, transform, max) {
  if (!Object.prototype.hasOwnProperty.call(input, key)) return fallback;
  return transform ? transform(input[key], max) : input[key];
}

function safePath(value) {
  const path = clean(value, 300);
  if (!path) return "";
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("..") || path.includes("\u005c") || /[\s"'<>]/.test(path) || /%2f|%5c|%00/i.test(path)) return "";
  return path;
}

function safeUrl(value) {
  const url = clean(value, 500);
  if (!url) return "";
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : "";
  } catch {
    return "";
  }
}

function clamp(value, min, max) {
  return Math.floor(Math.min(max, Math.max(min, value)));
}

function methodNotAllowed(allow) {
  return json({ error: "Method not allowed" }, 405, { allow });
}

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...headers
    }
  });
}

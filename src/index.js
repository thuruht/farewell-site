/*
  Farewell / Howdy worker
  - Serves the static site from the `public` assets binding.
  - Exposes /api/community for the wall: GET recent visible notes, POST a note.
  - Exposes /api/rom/* to proxy external R2 ROM archives same-origin for the arcade.
  - POSTs are gated by a per-IP hourly cap (hashed, never stored raw); drawings are capped at 100 KB.
*/

import { handleAdmin } from "./admin.js";

const ROM_UPSTREAM = "https://pub-304d0da766344768a8baa89052ba773e.r2.dev/roms/";const ROM_PATH_RE = /^[a-zA-Z0-9][a-zA-Z0-9._/-]*\.(zip|jsdos|7z|iso)$/i;

const WALL_LIMIT = 30;
const MAX_TEXT = 60;
const MAX_NAME = 24;
const MAX_DRAWING_BYTES = 100 * 1024;
const MAX_BODY_CHARS = 400_000;
const RATE_LIMIT = 6;
const RATE_WINDOW_MS = 60 * 60 * 1000;

const COLORS = new Set(["#cda8ffff", "#fc86cfff", "#00e2ffff", "#f5f1e8ff", "#ffd24aff", "#ff8f7aff"]);
const FACES = new Set(["bebas", "caveat", "dirk", "stencil", "helvetica", "kabel", "manicotti", "marker", "elite"]);

const PNG_SIG = [0x89, 0x50, 0x4e, 0x47];
const WEBP_SIG = [0x52, 0x49, 0x46, 0x46];

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Admin is only protected (Access JWT) on its canonical hosts; bounce the
    // apex/www copies to admin.farewellcafe.com instead of half-loading there.
    const isLocalDevHost =
      url.hostname === "localhost" ||
      url.hostname === "127.0.0.1" ||
      url.hostname.endsWith(".localhost") ||
      url.hostname.endsWith(".workers.dev");
    if (
      (url.pathname === "/admin" || url.pathname.startsWith("/admin/")) &&
      !isLocalDevHost &&
      url.hostname !== "admin.farewellcafe.com" &&
      url.hostname !== "test.farewellcafe.com"
    ) {
      return Response.redirect(new URL(url.pathname + url.search, "https://admin.farewellcafe.com"), 307);
    }

    if (url.hostname === "admin.farewellcafe.com" && url.pathname === "/") {
      return Response.redirect(new URL("/admin/", url), 302);
    }

    if (url.pathname === "/admin") {
      return Response.redirect(new URL("/admin/", url), 302);
    }

    if (url.pathname === "/admin/api" || url.pathname.startsWith("/admin/api/")) {
      return handleAdmin(request, env, url);
    }

    if (url.pathname === "/api/community" || url.pathname === "/api/community/") {
      if (request.method === "GET") return listNotes(request, env);
      if (request.method === "POST") return createNote(request, env);
      return json({ error: "Method not allowed" }, 405, { allow: "GET, POST" });
    }

    if (url.pathname === "/api/rom") {
      return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
    }

    if (url.pathname.startsWith("/api/rom/")) {
      if (request.method === "GET" || request.method === "HEAD") {
        return proxyRom(request, url.pathname.slice("/api/rom/".length));
      }
      return json({ error: "Method not allowed" }, 405, { allow: "GET, HEAD" });
    }

    return env.ASSETS.fetch(request);
  }
};

async function proxyRom(request, relPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(relPath);
  } catch {
    return json({ error: "Invalid ROM path" }, 400);
  }

  if (!ROM_PATH_RE.test(decoded) || decoded.includes("..") || decoded.startsWith("/")) {
    return json({ error: "Invalid ROM path" }, 400);
  }

  const upstreamHeaders = new Headers();
  const range = request.headers.get("range");
  if (range) upstreamHeaders.set("range", range);

  let upstream;
  try {
    upstream = await fetch(`${ROM_UPSTREAM}${decoded}`, {
      method: request.method,
      headers: upstreamHeaders
    });
  } catch {
    return json({ error: "Upstream ROM unavailable" }, 502);
  }

  if (!upstream.ok && upstream.status !== 206 && upstream.status !== 416) {
    return json({ error: "ROM not found" }, upstream.status === 404 ? 404 : 502);
  }

  const headers = new Headers();
  for (const name of ["content-length", "content-range", "accept-ranges", "etag"]) {
    const val = upstream.headers.get(name);
    if (val) headers.set(name, val);
  }
  const ext = decoded.split(".").pop().toLowerCase();
  headers.set(
    "content-type",
    ext === "zip" || ext === "jsdos" ? "application/zip"
      : ext === "7z" ? "application/x-7z-compressed"
      : ext === "iso" ? "application/x-iso9660-image"
      : "application/octet-stream"
  );
  headers.set("x-content-type-options", "nosniff");
  headers.set("cache-control", "public, max-age=86400");

  return new Response(request.method === "HEAD" ? null : upstream.body, {
    status: upstream.status,
    headers
  });
}

async function listNotes(request, env) {
  const { results } = await env.DB.prepare(
    `SELECT id, name, body, color, typeface, drawing, created_at
       FROM community_notes
      WHERE status = 'visible'
      ORDER BY created_at DESC
      LIMIT ?1`
  )
    .bind(WALL_LIMIT)
    .all();

  return json(
    { notes: (results || []).map(toNote) },
    200,
    { "cache-control": "public, max-age=30" }
  );
}

async function createNote(request, env) {
  const type = request.headers.get("content-type") || "";
  if (!type.includes("application/json")) return json({ error: "Expected JSON" }, 415);

  const declaredLen = Number(request.headers.get("content-length") || 0);
  if (declaredLen > MAX_BODY_CHARS) return json({ error: "Note too large" }, 413);

  const raw = await request.text();
  if (raw.length > MAX_BODY_CHARS) return json({ error: "Note too large" }, 413);

  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    return json({ error: "Bad JSON" }, 400);
  }
  if (!input || typeof input !== "object") return json({ error: "Bad JSON" }, 400);

  const ip = request.headers.get("cf-connecting-ip") || "0.0.0.0";

  const text = clean(input.text, MAX_TEXT);
  const name = clean(input.name, MAX_NAME).replace(/^@+/, "") || "anon";
  const color = COLORS.has(input.color) ? input.color : "#cda8ffff";
  const typeface = FACES.has(input.typeface) ? input.typeface : "dirk";

  const hasDrawing = input.drawing != null && input.drawing !== "";
  if (!text && !hasDrawing) return json({ error: "Nothing to post" }, 400);

  const ipHash = await hashIp(ip, env.IP_SALT);
  const since = new Date(Date.now() - RATE_WINDOW_MS).toISOString();
  const recent = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM community_notes WHERE ip_hash = ?1 AND created_at > ?2"
  )
    .bind(ipHash, since)
    .first();

  if ((recent?.n ?? 0) >= RATE_LIMIT) {
    return json({ error: "Slow down", reason: "rate_limited" }, 429, { "retry-after": "600" });
  }

  let drawing = null;
  if (hasDrawing) {
    const checked = checkDrawing(input.drawing);
    if (!checked.ok) return json({ error: "Drawing rejected", reason: checked.reason }, 400);
    drawing = checked.value;
  }

  const note = {
    id: crypto.randomUUID(),
    name,
    body: text,
    color,
    typeface,
    drawing,
    created_at: new Date().toISOString()
  };

  const inserted = await env.DB.prepare(
    `INSERT INTO community_notes (id, name, body, color, typeface, drawing, status, ip_hash, created_at)
     SELECT ?1, ?2, ?3, ?4, ?5, ?6, 'visible', ?7, ?8
     WHERE (SELECT COUNT(*) FROM community_notes WHERE ip_hash = ?7 AND created_at > ?9) < ?10`
  )
    .bind(note.id, note.name, note.body, note.color, note.typeface, note.drawing, ipHash, note.created_at, since, RATE_LIMIT)
    .run();

  if (!inserted.meta?.changes) {
    return json({ error: "Slow down", reason: "rate_limited" }, 429, { "retry-after": "600" });
  }

  return json({ note: toNote(note) }, 201);
}

function checkDrawing(value) {
  if (typeof value !== "string") return { ok: false, reason: "not_a_string" };

  const match = value.match(/^data:image\/(png|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return { ok: false, reason: "bad_data_url" };

  const declared = match[1];
  if (match[2].length > Math.ceil((MAX_DRAWING_BYTES * 4) / 3) + 4) {
    return { ok: false, reason: "too_large" };
  }

  let bytes;
  try {
    const binary = atob(match[2]);
    bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  } catch {
    return { ok: false, reason: "bad_base64" };
  }

  if (bytes.length === 0 || bytes.length > MAX_DRAWING_BYTES) {
    return { ok: false, reason: "too_large" };
  }

  const isPng = PNG_SIG.every((byte, index) => bytes[index] === byte);
  const isWebp =
    WEBP_SIG.every((byte, index) => bytes[index] === byte) &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";

  if (declared === "png" && !isPng) return { ok: false, reason: "not_png" };
  if (declared === "webp" && !isWebp) return { ok: false, reason: "not_webp" };

  // Dimension caps (decompression-bomb guard).
  let width = 0;
  let height = 0;
  if (isPng) {
    if (bytes.length < 24) return { ok: false, reason: "bad_png" };
    width = (bytes[16] << 24) | (bytes[17] << 16) | (bytes[18] << 8) | bytes[19];
    height = (bytes[20] << 24) | (bytes[21] << 16) | (bytes[22] << 8) | bytes[23];
  } else if (isWebp) {
    const chunk = String.fromCharCode(...bytes.slice(12, 16));
    if (chunk === "VP8X") {
      if (bytes.length < 30) return { ok: false, reason: "bad_webp" };
      width = 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16));
      height = 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16));
    } else if (chunk === "VP8L") {
      if (bytes.length < 25) return { ok: false, reason: "bad_webp" };
      const bits = bytes[21] | (bytes[22] << 8) | (bytes[23] << 16) | (bytes[24] << 24);
      width = (bits & 0x3fff) + 1;
      height = ((bits >> 14) & 0x3fff) + 1;
    } else if (chunk === "VP8 ") {
      if (bytes.length < 30 || bytes[23] !== 0x9d || bytes[24] !== 0x01 || bytes[25] !== 0x2a) {
        return { ok: false, reason: "bad_webp" };
      }
      width = (bytes[26] | (bytes[27] << 8)) & 0x3fff;
      height = (bytes[28] | (bytes[29] << 8)) & 0x3fff;
    } else {
      return { ok: false, reason: "bad_webp" };
    }
  }
  if (!width || !height || width > 4096 || height > 4096 || width * height > 16777216) {
    return { ok: false, reason: "bad_dimensions" };
  }

  return { ok: true, value };
}

function clean(value, max) {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

async function hashIp(ip, salt) {
  const data = new TextEncoder().encode(`${salt || "farewell"}:${ip}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function toNote(row) {
  return {
    id: row.id,
    name: row.name,
    text: row.body,
    color: row.color,
    typeface: row.typeface,
    drawing: row.drawing || null,
    created_at: row.created_at
  };
}

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      ...headers
    }
  });
}

/*
  Community wall
  - Notes live in D1 and are read/written through /api/community.
    There is no local wall: if the API is down, posting fails visibly.
  - Notes can carry a short drawing: freehand on a transparent canvas,
    cropped to the ink and saved as a WebP data URL (server caps it at 100 KB).
*/

const DEFAULT_ENDPOINT = "/api/community";
const MAX_NOTES = 30;
const MAX_TEXT = 60;
const MAX_DRAWING_BYTES = 100 * 1024;
const MAX_DRAWING_CHARS = Math.ceil((MAX_DRAWING_BYTES * 4) / 3) + 4;

const FACE_ALIASES = {
  handwritten: "dirk",
  bold: "helvetica",
  outline: "stencil",
  handstyle: "dirk",
  sticker: "helvetica",
  piece: "stencil"
};

const FACES = ["bebas", "caveat", "dirk", "stencil", "helvetica", "kabel", "manicotti", "marker", "elite"];

const state = {
  site: null,
  endpoint: DEFAULT_ENDPOINT,
  notes: [],
  posting: false
};

const pad = {
  canvas: null,
  ctx: null,
  strokes: [],
  current: null,
  size: 5
};

function qs(id) {
  return document.getElementById(id);
}

function makeId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function safeColor(value) {
  return /^#[0-9a-f]{8}$/i.test(String(value || "")) ? String(value).toLowerCase() : "#cda8ffff";
}

function safeFace(value) {
  const face = FACE_ALIASES[value] || value;
  return FACES.includes(face) ? face : "dirk";
}

function safeDrawing(value) {
  const drawing = String(value || "");
  if (drawing.length > MAX_DRAWING_CHARS) return "";
  return /^data:image\/(png|webp);base64,[A-Za-z0-9+/=]+$/.test(drawing) ? drawing : "";
}

function tiltFor(id) {
  let hash = 0;
  for (const char of String(id)) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return (hash % 7) - 3;
}

function nameOf(note) {
  return note.name ? `@${note.name}` : "@anon";
}

function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function normalizeNote(note) {
  const id = String(note.id || makeId());
  return {
    id,
    name: String(note.name || "anon").slice(0, 24),
    text: String(note.text || "").slice(0, MAX_TEXT),
    color: safeColor(note.color),
    typeface: safeFace(note.typeface || note.style),
    drawing: safeDrawing(note.drawing),
    tilt: tiltFor(id),
    createdAt: note.created_at ? Date.parse(note.created_at) || Date.now() : Date.now()
  };
}

function renderNote(note) {
  const item = document.createElement("li");
  item.className = `note face-${note.typeface}${note.drawing ? " has-drawing" : ""}`;
  item.dataset.id = note.id;
  item.style.setProperty("--note-color", note.color);
  item.style.setProperty("--note-tilt", `${note.tilt ?? tiltFor(note.id)}deg`);

  const body = document.createElement("div");
  body.className = "note-body";

  const name = document.createElement("p");
  name.className = "note-name";
  name.textContent = nameOf(note);
  body.append(name);

  if (note.drawing) {
    const img = document.createElement("img");
    img.className = "note-drawing";
    img.src = note.drawing;
    img.alt = note.text ? "" : `Drawing from ${note.name || "anon"}`;
    img.decoding = "async";
    body.append(img);
  }

  if (note.text) {
    const text = document.createElement("p");
    text.className = "note-text";
    text.textContent = note.text;
    body.append(text);
  }

  item.append(body);
  return item;
}

function updateCount() {
  const count = qs("notes-count");
  if (!count) return;
  const total = state.notes.length;
  count.textContent = total === 0 ? "No notes yet" : `${total} note${total === 1 ? "" : "s"}`;
}

function renderWall() {
  const wall = qs("note-wall");
  if (!wall) return;
  wall.replaceChildren();
  for (const note of state.notes) wall.append(renderNote(note));
  const empty = qs("wall-empty");
  if (empty) empty.hidden = state.notes.length > 0;
  updateCount();
}

function setStatus(message, kind = "") {
  const status = qs("note-status");
  if (!status) return;
  status.textContent = message;
  status.classList.toggle("error", kind === "error");
}

function updateCharCount() {
  const input = qs("note-text");
  const count = qs("note-count");
  if (!input || !count) return;
  count.textContent = `${input.value.length} / ${MAX_TEXT}`;
}

function syncComposer() {
  const input = qs("note-text");
  if (!input) return;
  const face = safeFace(qs("note-typeface")?.value);
  input.className = `note-text-input face-${face}`;
  input.style.setProperty("--note-color", currentColor());
}

/* drawing pad */

function currentColor() {
  const checked = document.querySelector('input[name="color"]:checked');
  return safeColor(checked?.value);
}

function pointFrom(event) {
  const rect = pad.canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (pad.canvas.width / rect.width),
    y: (event.clientY - rect.top) * (pad.canvas.height / rect.height)
  };
}

function paintDot(stroke, point) {
  pad.ctx.fillStyle = stroke.color;
  pad.ctx.beginPath();
  pad.ctx.arc(point.x, point.y, stroke.size / 2, 0, Math.PI * 2);
  pad.ctx.fill();
}

function paintSegment(stroke, from, to) {
  pad.ctx.strokeStyle = stroke.color;
  pad.ctx.lineWidth = stroke.size;
  pad.ctx.lineCap = "round";
  pad.ctx.lineJoin = "round";
  pad.ctx.beginPath();
  pad.ctx.moveTo(from.x, from.y);
  pad.ctx.lineTo(to.x, to.y);
  pad.ctx.stroke();
}

function redrawPad() {
  if (!pad.ctx) return;
  pad.ctx.clearRect(0, 0, pad.canvas.width, pad.canvas.height);
  for (const stroke of pad.strokes) {
    if (stroke.points.length === 1) paintDot(stroke, stroke.points[0]);
    for (let i = 1; i < stroke.points.length; i += 1) {
      paintSegment(stroke, stroke.points[i - 1], stroke.points[i]);
    }
  }
}

function startStroke(event) {
  if (event.pointerType === "mouse" && event.button !== 0) return;
  event.preventDefault();
  try {
    pad.canvas.setPointerCapture?.(event.pointerId);
  } catch {
    // Synthetic or already-released pointer; drawing still works.
  }
  pad.current = { color: currentColor(), size: pad.size, points: [pointFrom(event)] };
  pad.strokes.push(pad.current);
  paintDot(pad.current, pad.current.points[0]);
}

function moveStroke(event) {
  if (!pad.current) return;
  event.preventDefault();
  const last = pad.current.points[pad.current.points.length - 1];
  const next = pointFrom(event);
  if (Math.hypot(next.x - last.x, next.y - last.y) < 0.6) return;
  pad.current.points.push(next);
  paintSegment(pad.current, last, next);
}

function endStroke() {
  pad.current = null;
}

function setupPad() {
  const canvas = qs("draw-pad");
  if (!canvas) return;
  pad.canvas = canvas;
  pad.ctx = canvas.getContext("2d");

  canvas.addEventListener("pointerdown", startStroke);
  canvas.addEventListener("pointermove", moveStroke);
  canvas.addEventListener("pointerup", endStroke);
  canvas.addEventListener("pointercancel", endStroke);
  canvas.addEventListener("pointerleave", (event) => {
    if (!pad.current) return;
    const rect = canvas.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) endStroke();
  });

  document.querySelectorAll(".brush-button").forEach((button) => {
    button.addEventListener("click", () => {
      pad.size = Number(button.dataset.size) || 5;
      document.querySelectorAll(".brush-button").forEach((other) => {
        const active = other === button;
        other.classList.toggle("is-active", active);
        other.setAttribute("aria-pressed", String(active));
      });
    });
    button.classList.toggle("is-active", Number(button.dataset.size) === pad.size);
  });

  qs("draw-undo")?.addEventListener("click", () => {
    pad.strokes.pop();
    redrawPad();
  });

  qs("draw-clear")?.addEventListener("click", () => {
    pad.strokes = [];
    redrawPad();
  });
}

function exportDrawing() {
  if (!pad.canvas || pad.strokes.length === 0) return "";
  const { width, height } = pad.canvas;
  const data = pad.ctx.getImageData(0, 0, width, height).data;
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (data[(y * width + x) * 4 + 3] > 8) {
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
    }
  }

  if (right < 0) return "";

  const padPx = 6;
  left = Math.max(0, left - padPx);
  top = Math.max(0, top - padPx);
  right = Math.min(width - 1, right + padPx);
  bottom = Math.min(height - 1, bottom + padPx);

  const trimmed = document.createElement("canvas");
  trimmed.width = right - left + 1;
  trimmed.height = bottom - top + 1;
  trimmed.getContext("2d").drawImage(pad.canvas, left, top, trimmed.width, trimmed.height, 0, 0, trimmed.width, trimmed.height);

  const encode = (c) => {
    const url = c.toDataURL("image/webp", 0.82);
    return url.startsWith("data:image/webp") ? url : c.toDataURL("image/png");
  };
  let out = encode(trimmed);
  const MAX_URL_CHARS = Math.ceil((100 * 1024 * 4) / 3) + 30;
  let scale = 0.75;
  while (out.length > MAX_URL_CHARS && trimmed.width * scale >= 40) {
    const smaller = document.createElement("canvas");
    smaller.width = Math.max(1, Math.round(trimmed.width * scale));
    smaller.height = Math.max(1, Math.round(trimmed.height * scale));
    smaller.getContext("2d").drawImage(trimmed, 0, 0, smaller.width, smaller.height);
    out = encode(smaller);
    scale *= 0.75;
  }
  return out;
}

function resetPad() {
  pad.strokes = [];
  pad.current = null;
  redrawPad();
}

/* typeface picker */

function setupFacePicker() {
  const picker = qs("face-picker");
  const button = qs("face-button");
  const menu = qs("face-menu");
  const label = qs("face-value");
  const input = qs("note-typeface");
  if (!picker || !button || !menu || !label || !input) return;

  const options = [...menu.querySelectorAll('[role="option"]')];
  let activeIndex = Math.max(0, options.findIndex((option) => option.dataset.value === input.value));

  function focusOption(index) {
    options[activeIndex].tabIndex = -1;
    activeIndex = index;
    options[activeIndex].tabIndex = 0;
    options[activeIndex].focus();
    options[activeIndex].scrollIntoView({ block: "nearest" });
  }

  function setOpen(open) {
    button.setAttribute("aria-expanded", String(open));
    menu.classList.toggle("is-open", open);
    menu.classList.remove("is-up");
    if (!open) return;
    const rect = button.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const wanted = Math.min(menu.scrollHeight, window.innerHeight * 0.6);
    if (spaceBelow < wanted && rect.top > spaceBelow) menu.classList.add("is-up");
    focusOption(activeIndex);
  }

  function choose(index, returnFocus = true) {
    activeIndex = Math.max(0, Math.min(options.length - 1, index));
    const option = options[activeIndex];
    input.value = option.dataset.value;
    label.textContent = option.dataset.label;
    label.className = `face-button-label face-${option.dataset.value}`;
    options.forEach((item) => item.setAttribute("aria-selected", String(item === option)));
    setOpen(false);
    syncComposer();
    if (returnFocus) button.focus();
  }

  button.addEventListener("click", () => setOpen(button.getAttribute("aria-expanded") !== "true"));
  button.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
    }
  });

  menu.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      focusOption((activeIndex + 1) % options.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      focusOption((activeIndex - 1 + options.length) % options.length);
    } else if (event.key === "Home") {
      event.preventDefault();
      focusOption(0);
    } else if (event.key === "End") {
      event.preventDefault();
      focusOption(options.length - 1);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      choose(activeIndex);
    } else if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      button.focus();
    } else if (event.key === "Tab") {
      setOpen(false);
    }
  });

  options.forEach((option, index) => {
    option.addEventListener("click", () => choose(index));
    option.addEventListener("pointermove", () => {
      if (activeIndex !== index && menu.classList.contains("is-open")) focusOption(index);
    });
  });

  document.addEventListener("pointerdown", (event) => {
    if (menu.classList.contains("is-open") && !picker.contains(event.target)) setOpen(false);
  });

  choose(activeIndex, false);
}

/* network */

async function loadSite() {
  try {
    const res = await fetch("/data/site.json", { headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error(`site.json ${res.status}`);
    state.site = await res.json();
    const endpoint = state.site?.site?.community_endpoint || state.site?.community_endpoint;
    if (typeof endpoint === "string" && endpoint.startsWith("/") && !endpoint.startsWith("//")) state.endpoint = endpoint;
    const booking = qs("booking-link");
    if (booking && state.site?.site?.booking_email) {
      booking.href = `mailto:${state.site.site.booking_email}`;
      booking.textContent = state.site.site.booking_email;
    }
    const published = qs("last-published");
    if (published && state.site?.meta?.last_published) published.textContent = state.site.meta.last_published;
  } catch (error) {
    console.warn("Could not load site metadata; using default community endpoint.", error);
  }
}

async function loadWall() {
  try {
    const res = await fetch(state.endpoint, { headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error(`community ${res.status}`);
    const data = await res.json();
    const notes = Array.isArray(data.notes) ? data.notes : [];
    state.notes = notes.map(normalizeNote).filter((note) => note.text || note.drawing).slice(0, MAX_NOTES);
    renderWall();
  } catch (error) {
    console.warn("Could not load the community wall.", error);
    setStatus("Wall's down. Reload in a bit.", "error");
    const empty = qs("wall-empty");
    if (empty) {
      empty.textContent = "The wall is unavailable right now.";
      empty.hidden = false;
    }
  }
}

async function postNote(payload) {
  const res = await fetch(state.endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(payload)
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    // Non-JSON error body; status code is still meaningful.
  }

  if (!res.ok) {
    const error = new Error(data?.reason || data?.error || `HTTP ${res.status}`);
    error.status = res.status;
    throw error;
  }

  return data?.note ? normalizeNote(data.note) : null;
}

async function handleSubmit(event) {
  event.preventDefault();
  if (state.posting) return;

  const form = qs("note-form");
  const textInput = qs("note-text");
  const nameInput = qs("note-name");
  const typefaceInput = qs("note-typeface");
  const submit = form?.querySelector('button[type="submit"]');
  if (!form || !textInput || !nameInput || !typefaceInput) return;

  const text = textInput.value.replace(/\s+/g, " ").trim();
  const drawing = exportDrawing();
  if (!text && !drawing) {
    setStatus("Add a few words or a drawing.", "error");
    textInput.focus();
    return;
  }

  const payload = {
    name: nameInput.value.replace(/^@+/, "").replace(/\s+/g, "").slice(0, 24) || "anon",
    text,
    color: safeColor(new FormData(form).get("color")),
    typeface: safeFace(typefaceInput.value),
    drawing: drawing || null
  };

  state.posting = true;
  if (submit) submit.disabled = true;
  setStatus("Posting…");

  try {
    const saved = await postNote(payload);
    if (saved) {
      state.notes.unshift(saved);
      state.notes = state.notes.slice(0, MAX_NOTES);
      renderWall();
      const item = qs("note-wall")?.querySelector(`[data-id="${CSS.escape(saved.id)}"]`);
      if (item) {
        item.classList.add("is-new");
        window.setTimeout(() => item.classList.remove("is-new"), 300);
        if (window.matchMedia("(max-width: 860px)").matches) {
          item.scrollIntoView({ block: "nearest", behavior: reducedMotion() ? "auto" : "smooth" });
        }
      }
    } else {
      await loadWall();
    }

    textInput.value = "";
    updateCharCount();
    resetPad();
    setStatus("Posted.");
  } catch (error) {
    if (error.status === 429) {
      setStatus("Slow down — try again in a few minutes.", "error");
    } else if (error.status === 413) {
      setStatus("That drawing is too large. Try a smaller one.", "error");
    } else if (error.message === "Nothing to post") {
      setStatus("Add a few words or a drawing.", "error");
    } else {
      setStatus("Could not post that. Try again.", "error");
    }
    console.warn("Community post failed:", error);
  } finally {
    state.posting = false;
    if (submit) submit.disabled = false;
  }
}

async function init() {
  const year = qs("footer-year");
  if (year) year.textContent = String(new Date().getFullYear());

  setupPad();
  setupFacePicker();

  const form = qs("note-form");
  const textInput = qs("note-text");
  form?.addEventListener("submit", handleSubmit);
  textInput?.addEventListener("input", updateCharCount);
  updateCharCount();
  syncComposer();
  document.querySelectorAll('input[name="color"]').forEach((radio) => {
    radio.addEventListener("change", syncComposer);
  });
  document.querySelectorAll("[data-venue-jump]").forEach((link) => {
    link.addEventListener("click", () => {
      try { localStorage.setItem("fwhy_venue_filter_v1", link.getAttribute("data-venue-jump") || "all"); } catch {}
    });
  });

  await loadSite();
  await loadWall();
}

init();

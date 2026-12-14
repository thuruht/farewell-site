/*
  Farewell / Howdy public site JS (static-first v3 scaffold)
  - Loads /data/site.json, /data/events.json, /data/archive.json.
  - Guestbook UI is off while the community page is rebuilt; the helpers stay here for reuse.
  - Renders events and drinks/food menu.
  - Guestbook ticker: slow default, speed control, pause/hover pause, prev/next,
    reduced-motion support, localStorage prefs.
  - Note form: posts to configured endpoint if present; otherwise stores locally
    as a pending note preview and shows a friendly message.
  - No framework; no build step required.
*/

const DATA = {
  site: "/data/site.json",
  events: "/data/events.json",
  archive: "/data/archive.json",
  guestbook: "/data/guestbook.json"
};

const PREF_KEY = "fwhy_guestbook_prefs_v1";
const LOCAL_NOTES_KEY = "fwhy_guestbook_pending_local_v1";
const SPEEDS = {
  slow: 35,    // px/sec
  medium: 60,
  fast: 95
};

const state = {
  site: null,
  events: [],
  archive: [],
  guestbook: [],
  menuTab: "drinks",
  showView: "calendar",
  calendarMonth: "",
  rotateViews: true,
  rotateTimer: null,
  flyerTime: "upcoming",
  flyerTimeChosen: false,
  notes: {
    paused: false,
    speed: "slow",
    offset: 0
  }
};

function qs(id) {
  return document.getElementById(id);
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatDate(isoDate) {
  if (!isoDate) return "Date TBA";
  const parts = String(isoDate).split("-");
  if (parts.length !== 3) return isoDate;
  const [y, m, d] = parts.map(Number);
  const dt = new Date(y, m - 1, d);
  if (Number.isNaN(dt.getTime())) return isoDate;
  return dt.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });
}

function todayInKC() {
  // Use local browser date as a simple static fallback; CMS publish will pre-split.
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function isUpcoming(event) {
  if (!event || !event.date) return true;
  const parts = String(event.date).split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return true;
  const eventDate = new Date(parts[0], parts[1] - 1, parts[2]);
  return eventDate >= todayInKC();
}

async function loadJson(url) {
  const res = await fetch(url, { headers: { "Accept": "application/json" } });
  if (!res.ok) throw new Error(`Failed to load ${url} (${res.status})`);
  return res.json();
}

function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREF_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      if (["slow", "medium", "fast"].includes(parsed.speed)) state.notes.speed = parsed.speed;
      if (typeof parsed.paused === "boolean") state.notes.paused = parsed.paused;
    }
  } catch {
    // Ignore bad local prefs; defaults are safe.
  }
}

function savePrefs() {
  try {
    localStorage.setItem(PREF_KEY, JSON.stringify({ speed: state.notes.speed, paused: state.notes.paused }));
  } catch {
    // Ignore storage errors (private mode/quota).
  }
}

function setStatus(id, message, kind = "") {
  const el = qs(id);
  if (!el) return;
  el.textContent = message;
  el.className = `status ${kind}`.trim();
}

function openFlyer(src, title, caption) {
  const viewer = qs("flyer-viewer");
  const img = qs("flyer-viewer-image");
  const cap = qs("flyer-viewer-caption");
  const titleEl = qs("flyer-viewer-title");
  if (!viewer || !img) return;
  img.src = src || "";
  img.alt = title ? `${title} flyer` : "Flyer";
  if (cap) cap.textContent = caption || "";
  if (titleEl) titleEl.textContent = title || "Flyer";
  if (typeof viewer.showModal === "function") viewer.showModal();
  else window.open(src, "_blank", "noopener");
}

function normalizeEvent(raw) {
  const venue = (raw.venue || "").toLowerCase();
  return {
    id: raw.id || "",
    title: raw.title || "Untitled Event",
    date: raw.date || "",
    time: raw.time || raw.event_time || "Doors at 7pm / Music at 8pm",
    venue: venue === "howdy" ? "howdy" : "farewell",
    imageUrl: raw.imageUrl || raw.flyer_image_url || "",
    description: raw.description || "",
    suggestedPrice: raw.suggestedPrice || raw.price || "",
    ticketLink: raw.ticketLink || raw.ticket_url || "",
    ageRestriction: raw.ageRestriction || raw.age_restriction || "",
    performers: Array.isArray(raw.performers) ? raw.performers : [],
    status: raw.status || "active"
  };
}

function getSelectedVenue() {
  const filter = qs("venue-filter");
  return filter?.value || "all";
}

function kcMonthNow() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Chicago",
    year: "numeric",
    month: "2-digit"
  }).format(new Date());
}

function formatMonthLabel(month) {
  const [year, mm] = String(month || "").split("-");
  if (!year || !mm) return month || "Calendar";
  return new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(Date.UTC(Number(year), Number(mm) - 1, 1)));
}

function getCalendarMonths() {
  const list = Array.isArray(state.site?.calendars) ? state.site.calendars : [];
  return list
    .filter((entry) => entry && entry.month && entry.images)
    .sort((a, b) => String(a.month).localeCompare(String(b.month)));
}

// One image can cover both rooms, or each room can post its own.
function pickCalendarImages(entry, venue) {
  const images = entry.images || {};
  if (venue !== "all") {
    if (images[venue]) return { list: [images[venue]], venue, shared: false };
    if (images.all) return { list: [images.all], venue: "all", shared: true };
    return { list: [], venue, shared: false };
  }
  if (images.all) return { list: [images.all], venue: "all", shared: false };
  const perVenue = ["farewell", "howdy"].filter((key) => images[key]).map((key) => ({ src: images[key], venue: key }));
  return { list: perVenue, venue: "all", shared: false };
}

function renderCalendar() {
  const box = qs("calendar-images");
  if (!box) return;

  const heading = qs("calendar-heading");
  const note = qs("calendar-note");
  const download = qs("calendar-download");
  const prev = qs("calendar-prev");
  const next = qs("calendar-next");
  const months = getCalendarMonths();

  if (months.length === 0) {
    box.classList.remove("two-up");
    box.innerHTML = '<p class="calendar-empty">No calendar image posted yet.</p>';
    if (heading) heading.textContent = "Calendar";
    if (note) { note.textContent = ""; note.hidden = true; }
    if (download) download.hidden = true;
    if (prev) prev.disabled = true;
    if (next) next.disabled = true;
    return;
  }

  const nowMonth = kcMonthNow();
  if (!months.some((entry) => entry.month === state.calendarMonth)) {
    const upcoming = months.find((entry) => entry.month >= nowMonth);
    state.calendarMonth = (upcoming || months[months.length - 1]).month;
  }

  const index = months.findIndex((entry) => entry.month === state.calendarMonth);
  const entry = months[index];
  const venue = getSelectedVenue();
  const pick = pickCalendarImages(entry, venue);
  const label = entry.label || formatMonthLabel(entry.month);

  if (heading) heading.textContent = label;

  if (pick.list.length === 0) {
    box.classList.remove("two-up");
    box.innerHTML = `<p class="calendar-empty">No calendar image for ${escapeHtml(label)}${venue === "all" ? "" : ` (${venue === "howdy" ? "Howdy" : "Farewell"})`}.</p>`;
  } else {
    box.classList.toggle("two-up", pick.list.length > 1);
    box.innerHTML = pick.list.map((item) => {
      const src = typeof item === "string" ? item : item.src;
      const name = typeof item === "string" ? "" : (item.venue === "howdy" ? "Howdy" : "Farewell");
      const alt = name
        ? `${label} ${name} calendar`
        : entry.alt || `${label} calendar`;
      return `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" loading="lazy" decoding="async" />`;
    }).join("");
  }

  if (note) {
    const text = venue !== "all" && pick.shared
      ? "One poster covers both rooms this month."
      : venue === "all" && pick.list.length > 1
        ? "Each room has its own calendar this month."
        : "";
    note.textContent = text;
    note.hidden = !text;
  }

  if (download) {
    const first = pick.list[0];
    const src = first ? (typeof first === "string" ? first : first.src) : "";
    if (src) {
      download.hidden = false;
      download.href = src;
      download.setAttribute("download", src.split("/").pop() || "calendar");
    } else {
      download.hidden = true;
    }
  }

  if (prev) prev.disabled = index <= 0;
  if (next) next.disabled = index >= months.length - 1;
}

function shiftCalendar(direction) {
  const months = getCalendarMonths();
  if (months.length === 0) return;
  const index = months.findIndex((entry) => entry.month === state.calendarMonth);
  const target = months[index + direction];
  if (!target) return;
  state.calendarMonth = target.month;
  renderCalendar();
}

function setupAbout() {
  const dialog = qs("about-dialog");
  const openBtn = qs("about-open");
  if (!dialog || !openBtn) return;

  openBtn.addEventListener("click", () => {
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
  });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
}

function setupCalendar() {
  qs("calendar-prev")?.addEventListener("click", () => shiftCalendar(-1));
  qs("calendar-next")?.addEventListener("click", () => shiftCalendar(1));
}

function applyVenueTheme(venue) {
  document.body.dataset.venue = venue;
  document.querySelectorAll("[data-venue].filter-button").forEach((btn) => {
    const active = btn.getAttribute("data-venue") === venue;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
}

function setupVenueSwitch() {
  const filter = qs("venue-filter");
  const buttons = Array.from(document.querySelectorAll("[data-venue].filter-button"));
  const saved = localStorage.getItem("fwhy_venue_filter_v1");
  const initial = ["all", "farewell", "howdy"].includes(saved) ? saved : "all";
  if (filter) filter.value = initial;
  applyVenueTheme(initial);

  function setVenue(venue) {
    const v = ["all", "farewell", "howdy"].includes(venue) ? venue : "all";
    if (filter) filter.value = v;
    try { localStorage.setItem("fwhy_venue_filter_v1", v); } catch {}
    applyVenueTheme(v);
    renderEvents();
    renderFlyerWall();
    renderCalendar();
  }

  buttons.forEach((btn) => btn.addEventListener("click", () => setVenue(btn.getAttribute("data-venue") || "all")));
  filter?.addEventListener("change", () => setVenue(getSelectedVenue()));

  document.querySelectorAll("[data-venue-jump]").forEach((link) => {
    link.addEventListener("click", () => {
      setVenue(link.getAttribute("data-venue-jump") || "all");
      showView("calendar");
    });
  });
}

function getFlyerItems() {
  const venue = getSelectedVenue();
  const upcoming = state.events.filter((e) => e.status !== "cancelled");
  const past = [...state.archive, ...state.events.filter((e) => !isUpcoming(e))];
  const source = state.flyerTime === "past" ? past : upcoming;
  const filtered = source
    .filter((e) => (venue === "all" ? true : e.venue === venue))
    .filter((e) => e.imageUrl);
  filtered.sort((a, b) => {
    const ad = String(a.date || "");
    const bd = String(b.date || "");
    return state.flyerTime === "past" ? bd.localeCompare(ad) : ad.localeCompare(bd);
  });
  return filtered;
}

function renderFlyerWall() {
  const wall = qs("flyer-wall");
  if (!wall) return;
  if (!state.flyerTimeChosen) {
    const hasUpcomingFlyers = state.events.some((e) => e.imageUrl && e.status !== "cancelled");
    const wanted = hasUpcomingFlyers ? "upcoming" : "past";
    if (wanted !== state.flyerTime) {
      state.flyerTime = wanted;
      document.querySelectorAll("[data-flyer-time]").forEach((btn) => {
        const active = btn.getAttribute("data-flyer-time") === wanted;
        btn.classList.toggle("active", active);
        btn.setAttribute("aria-pressed", String(active));
      });
    }
  }
  const items = getFlyerItems();
  if (!items.length) {
    wall.innerHTML = `<p class="flyer-empty">No flyers for this filter yet.</p>`;
    setStatus("flyer-status", "No flyers to show.", "");
    return;
  }
  wall.innerHTML = items.map((event) => {
    const venueLabel = event.venue === "howdy" ? "Howdy" : "Farewell";
    const title = event.performers.length ? event.performers.join(", ") : event.title;
    const detail = [formatDate(event.date), venueLabel].filter(Boolean).join(" · ");
    return `
      <button type="button" class="flyer-card" data-flyer-src="${escapeHtml(event.imageUrl)}" data-flyer-title="${escapeHtml(title)}" data-flyer-caption="${escapeHtml(detail)}" aria-label="Open flyer: ${escapeHtml(title)}">
        <img src="${escapeHtml(event.imageUrl)}" alt="${escapeHtml(title)} flyer" loading="lazy" decoding="async" />
        <span class="flyer-card-name">${escapeHtml(title)}</span>
      </button>`;
  }).join("");
  setStatus("flyer-status", `${items.length} flyer${items.length === 1 ? "" : "s"}.`, "");
}

function setupFlyerControls() {
  const timeBtns = Array.from(document.querySelectorAll("[data-flyer-time]"));
  function sync() {
    timeBtns.forEach((btn) => {
      const active = btn.getAttribute("data-flyer-time") === state.flyerTime;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
  }
  timeBtns.forEach((btn) => btn.addEventListener("click", () => {
    state.flyerTime = btn.getAttribute("data-flyer-time") || "upcoming";
    state.flyerTimeChosen = true;
    sync(); renderFlyerWall();
  }));
  const wall = qs("flyer-wall");
  wall?.addEventListener("click", (e) => {
    const card = e.target.closest("[data-flyer-src]");
    if (!card) return;
    openFlyer(card.getAttribute("data-flyer-src"), card.getAttribute("data-flyer-title"), card.getAttribute("data-flyer-caption"));
  });
  const list = qs("events-list");
  list?.addEventListener("click", (e) => {
    const card = e.target.closest("[data-flyer-src]");
    if (!card) return;
    openFlyer(card.getAttribute("data-flyer-src"), card.getAttribute("data-flyer-title"), card.getAttribute("data-flyer-caption"));
  });
  // Flyer images that no longer exist (old R2 archive) degrade to a date tile
  // on the wall, or drop their thumbnail slot in the list.
  document.addEventListener("error", (e) => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement) || img.dataset.fallbackDone) return;
    const card = img.closest(".flyer-card, .show-flyer");
    if (!card) return;
    img.dataset.fallbackDone = "1";
    if (card.classList.contains("show-flyer")) {
      card.closest(".show-card")?.classList.remove("has-flyer");
      card.remove();
      return;
    }
    const span = document.createElement("span");
    span.className = "flyer-fallback";
    span.textContent = card.getAttribute("data-flyer-caption") || "";
    img.replaceWith(span);
  }, true);
  const viewer = qs("flyer-viewer");
  viewer?.addEventListener("click", (e) => { if (e.target === viewer) viewer.close(); });
  sync();
}

function showView(view) {
  const order = ["list", "flyers", "calendar"];
  state.showView = order.includes(view) ? view : "list";
  document.querySelectorAll("[data-view]").forEach((btn) => {
    const active = btn.getAttribute("data-view") === state.showView;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
  document.querySelectorAll("[data-view-panel]").forEach((panel) => {
    panel.hidden = panel.getAttribute("data-view-panel") !== state.showView;
  });
}

function setupShowViews() {
  const viewBtns = Array.from(document.querySelectorAll("[data-view]"));
  const rotateBtn = qs("shows-rotate");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

  function setRotate(on) {
    state.rotateViews = Boolean(on) && !reduced.matches;
    if (rotateBtn) {
      rotateBtn.textContent = state.rotateViews ? "Auto: on" : "Auto: off";
      rotateBtn.setAttribute("aria-pressed", String(state.rotateViews));
    }
    if (state.rotateTimer) { clearInterval(state.rotateTimer); state.rotateTimer = null; }
    if (state.rotateViews) {
      state.rotateTimer = setInterval(() => {
        const order = ["list", "flyers", "calendar"];
        const idx = order.indexOf(state.showView);
        showView(order[(idx + 1) % order.length]);
      }, 8000);
    }
  }

  viewBtns.forEach((btn) => btn.addEventListener("click", () => {
    showView(btn.getAttribute("data-view") || "calendar");
    setRotate(false);
  }));

  rotateBtn?.addEventListener("click", () => setRotate(!state.rotateViews));
  reduced.addEventListener?.("change", () => { if (reduced.matches) setRotate(false); });

  showView("calendar");
  setRotate(false);
}

function renderEvents() {
  const list = qs("events-list");
  const filter = qs("venue-filter");
  if (!list || !filter) return;

  const venue = getSelectedVenue();
  const events = state.events
    .filter((e) => e.status !== "cancelled")
    .filter((e) => isUpcoming(e))
    .filter((e) => (venue === "all" ? true : e.venue === venue))
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));

  if (events.length === 0) {
    list.innerHTML = `<div class="empty-note"><p class="show-title" style="margin:0 0 .25rem;">No shows listed for this view yet.</p><p class="quiet" style="margin:0;">Check the monthly calendar or switch venue.</p></div>`;
    setStatus("events-status", "No upcoming shows found for this filter.", "");
    return;
  }

  list.innerHTML = events.map((event) => {
    const venueLabel = event.venue === "howdy" ? "Howdy" : "Farewell";
    const title = event.performers.length ? event.performers.join(", ") : event.title;
    const detail = [event.time, event.suggestedPrice, event.ageRestriction].filter(Boolean).join(" · ");
    const ticket = event.ticketLink
      ? `<a class="tag" href="${escapeHtml(event.ticketLink)}" target="_blank" rel="noopener noreferrer">Tickets / info</a>`
      : "";
    const ics = buildIcsDataUrl(event);
    const flyer = event.imageUrl
      ? `<button type="button" class="show-flyer" data-flyer-src="${escapeHtml(event.imageUrl)}" data-flyer-title="${escapeHtml(title)}" data-flyer-caption="${escapeHtml([formatDate(event.date), venueLabel].filter(Boolean).join(" · "))}" aria-label="Open flyer: ${escapeHtml(title)}"><img src="${escapeHtml(event.imageUrl)}" alt="" loading="lazy" decoding="async" /></button>`
      : "";
    return `
      <article class="show-card${event.imageUrl ? " has-flyer" : ""}">
        ${flyer}
        <div class="show-date">
          <p class="show-date-main">${escapeHtml(formatDate(event.date))}</p>
          <p class="show-date-time">${escapeHtml(event.time || "")}</p>
        </div>
        <div class="show-main">
          <p class="show-title">
            ${escapeHtml(title)}
            <span class="show-venue ${escapeHtml(event.venue)}">${venueLabel}</span>
          </p>
          ${event.performers.length ? `<p class="show-acts">${escapeHtml(event.title)}</p>` : ""}
          ${detail ? `<p class="show-note">${escapeHtml(detail)}</p>` : ""}
          ${event.description ? `<p class="show-note">${escapeHtml(event.description)}</p>` : ""}
          <div class="show-tags">
            <a class="tag" href="${ics}" download="${escapeHtml(slug(event.title))}-${escapeHtml(event.date || "event")}.ics">Save to calendar</a>
            ${ticket}
          </div>
        </div>
      </article>`;
  }).join("");

  setStatus("events-status", `${events.length} upcoming show${events.length === 1 ? "" : "s"} shown.`, "");
}

function slug(value) {
  return String(value || "event").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50) || "event";
}

function icsDate(dateStr) {
  return String(dateStr || "").replaceAll("-", "");
}

function buildIcsDataUrl(event) {
  const dt = icsDate(event.date);
  const venueName = event.venue === "howdy" ? "Howdy" : "Farewell";
  const location = event.venue === "howdy" ? "Howdy, 6523 Stadium Dr, Kansas City, MO 64129" : "Farewell, 6515 Stadium Dr, Kansas City, MO 64129";
  const summary = `${event.title} (${venueName})`;
  const desc = [event.performers.join(", "), event.time, event.suggestedPrice, event.ageRestriction, event.description].filter(Boolean).join(" | ");
  const uid = `${event.id || slug(event.title)}@farewellcafe.com`;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Farewell Howdy//Site//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${escapeIcs(uid)}`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z")}`,
    `DTSTART;VALUE=DATE:${dt || "19700101"}`,
    `DTEND;VALUE=DATE:${dt || "19700101"}`,
    `SUMMARY:${escapeIcs(summary)}`,
    `LOCATION:${escapeIcs(location)}`,
    `DESCRIPTION:${escapeIcs(desc)}`,
    "END:VEVENT",
    "END:VCALENDAR"
  ];
  return "data:text/calendar;charset=utf-8," + encodeURIComponent(lines.join("\r\n"));
}

function escapeIcs(value) {
  return String(value || "")
    .replaceAll("\\", "\\\\")
    .replaceAll(";", "\\;")
    .replaceAll(",", "\\,")
    .replaceAll(/\r?\n/g, "\\n");
}




function renderMenuPopup() {
  const grid = qs("menu-popup-grid");
  if (!grid || !state.site || !state.site.menus) return;
  const drinks = state.site.menus.drinks || { categories: [] };
  const food = state.site.menus.food || { categories: [] };
  const byName = new Map((drinks.categories || []).map((c) => [c.name, c]));
  const order = ["Cocktails", "Domestics", "Boulevard", "Craft/Import", "Booze-Free", "Seasonal"];
  const itemHtml = (item) => `
          <div class="menu-item">
            <div class="menu-item-row"><span class="menu-item-name">${escapeHtml(item.name)}</span><span class="menu-item-price">${escapeHtml(item.price || "")}</span></div>
            ${item.description ? `<div class="menu-item-desc">${escapeHtml(item.description)}</div>` : ""}
          </div>`;
  const catHtml = (cat, banner) => {
    const items = (cat.items || []).map((item, i) => {
      let html = itemHtml(item);
      if (banner === "/img/menu/ctails.png" && i === 1) {
        html += `<div class="cowboy"><img src="/img/menu/ohel.png" alt="" loading="lazy" /></div>`;
      }
      return html;
    }).join("");
    const head = banner
      ? `<div class="menu-banner"><img src="${banner}" alt="" loading="lazy" /></div>`
      : `<h3 class="menu-cat-title">${escapeHtml(cat.name)}</h3>`;
    return `<section class="menu-cat" aria-label="${escapeHtml(cat.name)}">${head}${items}</section>`;
  };
  const sections = [];
  const seen = new Set();
  for (const name of order) {
    if (name === "Boulevard") {
      const b = byName.get("Boulevard");
      const s = byName.get("Seasonal");
      if (b && s) {
        sections.push(catHtml({ name: "Boulevard & Seasonal", items: [...(b.items || []), ...(s.items || [])] }, null));
        seen.add("Boulevard");
        seen.add("Seasonal");
        continue;
      }
    }
    if (byName.has(name)) {
      const banner = name === "Cocktails" ? "/img/menu/ctails.png" : name === "Domestics" ? "/img/menu/beerse.png" : null;
      sections.push(catHtml(byName.get(name), banner));
      seen.add(name);
    }
  }
  for (const c of drinks.categories || []) {
    if (!seen.has(c.name)) sections.push(catHtml(c, null));
  }
  for (const c of food.categories || []) sections.push(catHtml(c, null));
  grid.innerHTML = sections.join("") + `<div class="menu-popup-footer"><img src="/img/menu/beerd.png" alt="" loading="lazy" /><span>Want a specific liquor? Look at the wall.</span><img src="/img/menu/beere.png" alt="" loading="lazy" /></div>`;
}

function setupMenuPopup() {
  const openBtn = qs("menu-open");
  const panel = qs("menu-popup-panel");
  const overlay = qs("menu-overlay");
  const closeBtn = qs("menu-close");
  if (!panel || !overlay) return;
  const open = () => {
    renderMenuPopup();
    overlay.classList.add("open");
    panel.classList.add("open");
    panel.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    if (closeBtn) closeBtn.focus();
  };
  const close = () => {
    overlay.classList.remove("open");
    panel.classList.remove("open");
    panel.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  };
  if (openBtn) openBtn.addEventListener("click", open);
  if (closeBtn) closeBtn.addEventListener("click", close);
  overlay.addEventListener("click", close);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && panel.classList.contains("open")) close();
  });
  document.querySelectorAll('a[href="#menu"]').forEach((a) => {
    a.addEventListener("click", (e) => { e.preventDefault(); open(); });
  });
}

function readLocalNotes() {
  try {
    const raw = localStorage.getItem(LOCAL_NOTES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalNote(note) {
  const notes = readLocalNotes();
  notes.unshift(note);
  localStorage.setItem(LOCAL_NOTES_KEY, JSON.stringify(notes.slice(0, 30)));
}

function renderNotes() {
  const track = qs("notes-track");
  if (!track) return;

  const items = state.guestbook.length ? state.guestbook : [{ name: "farewell/howdy", text: "leave a note...", color: "#b0ee00ff" }];
  const renderItems = (prefix) => items.map((entry, i) => {
    const color = /^#[0-9a-fA-F]{6,8}$/.test(entry.color || "") ? entry.color : "#00e2ffff";
    return `<span class="note" data-idx="${prefix}-${i}">
      <span class="note-name" style="color:${escapeHtml(color)}">${escapeHtml(entry.name || "anon")}</span>
      <span class="note-text">${escapeHtml(entry.text || "")}</span>
      <span class="note-mark" aria-hidden="true">✦</span>
    </span>`;
  }).join("");

  // Duplicate content for seamless loop.
  track.innerHTML = renderItems("a") + renderItems("b");
  applyNotesSettings();
}

function applyNotesSettings() {
  const track = qs("notes-track");
  const pauseBtn = qs("notes-pause");
  const speedSel = qs("notes-speed");
  if (!track) return;

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pxPerSec = SPEEDS[state.notes.speed] || SPEEDS.slow;
  // Half width because content is duplicated for looping.
  const oneSetWidth = Math.max(track.scrollWidth / 2, 300);
  const duration = Math.max(20, Math.round(oneSetWidth / pxPerSec));
  track.style.setProperty("--notes-duration", `${duration}s`);

  const paused = state.notes.paused || reduced;
  track.classList.toggle("paused", paused);
  track.style.transform = paused ? `translateX(${-state.notes.offset}px)` : "";

  if (pauseBtn) {
    pauseBtn.textContent = paused ? "Play" : "Pause";
    pauseBtn.setAttribute("aria-pressed", String(paused));
  }
  if (speedSel) speedSel.value = state.notes.speed;
}

function nudgeNotes(direction) {
  const track = qs("notes-track");
  if (!track) return;
  const step = 220;
  const oneSetWidth = Math.max(track.scrollWidth / 2, 1);
  state.notes.offset = (state.notes.offset + (direction * step) + oneSetWidth) % oneSetWidth;
  state.notes.paused = true;
  savePrefs();
  applyNotesSettings();
}

function setupNotesControls() {
  const track = qs("notes-track");
  const windowEl = qs("notes-window");
  const pauseBtn = qs("notes-pause");
  const prevBtn = qs("notes-prev");
  const nextBtn = qs("notes-next");
  const speedSel = qs("notes-speed");

  pauseBtn?.addEventListener("click", () => {
    state.notes.paused = !state.notes.paused;
    savePrefs();
    applyNotesSettings();
  });
  prevBtn?.addEventListener("click", () => nudgeNotes(-1));
  nextBtn?.addEventListener("click", () => nudgeNotes(1));
  speedSel?.addEventListener("change", () => {
    state.notes.speed = speedSel.value;
    savePrefs();
    applyNotesSettings();
  });

  // pause for readability; don't override a saved manual pause
  const pauseOn = () => track?.classList.add("paused");
  const pauseOff = () => { if (!state.notes.paused && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) track?.classList.remove("paused"); };
  windowEl?.addEventListener("mouseenter", pauseOn);
  windowEl?.addEventListener("mouseleave", pauseOff);
  windowEl?.addEventListener("focusin", pauseOn);
  windowEl?.addEventListener("focusout", pauseOff);

  window.addEventListener("resize", () => applyNotesSettings());
  window.matchMedia("(prefers-reduced-motion: reduce)").addEventListener?.("change", () => applyNotesSettings());
}

async function submitNote(event) {
  event.preventDefault();
  const nameEl = qs("note-name");
  const textEl = qs("note-text");
  const statusEl = qs("note-status");
  const name = (nameEl?.value || "").trim().slice(0, 40);
  const text = (textEl?.value || "").trim().slice(0, 240);

  if (!text) {
    if (statusEl) { statusEl.textContent = "Write a note first."; statusEl.className = "status error"; }
    return;
  }

  const payload = { name: name || "anon", text, color: "#b0ee00ff", created_at: new Date().toISOString() };
  const endpoint = state.site?.site?.guestbook_endpoint || "";

  if (endpoint) {
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      if (statusEl) { statusEl.textContent = "Thanks — your note was sent for review."; statusEl.className = "status ok"; }
      if (textEl) textEl.value = "";
      updateNoteCount();
      return;
    } catch {
      if (statusEl) { statusEl.textContent = "Could not send note right now. Saved locally on this device."; statusEl.className = "status error"; }
    }
  } else {
    if (statusEl) { statusEl.textContent = "Note saved locally (publishing endpoint not connected yet)."; statusEl.className = "status ok"; }
  }

  writeLocalNote(payload);
  state.guestbook.unshift({ name: payload.name, text: payload.text, color: payload.color });
  renderNotes();
  if (textEl) textEl.value = "";
  updateNoteCount();
}

function updateNoteCount() {
  const textEl = qs("note-text");
  const countEl = qs("note-count");
  if (!textEl || !countEl) return;
  countEl.textContent = `${textEl.value.length} / 240`;
}

function setupNoteForm() {
  const form = qs("note-form");
  const textEl = qs("note-text");
  form?.addEventListener("submit", submitNote);
  textEl?.addEventListener("input", updateNoteCount);
  updateNoteCount();
}

function hydrateSiteMeta() {
  const site = state.site?.site || {};
  const title = site.name || "Farewell / Howdy";
  const booking = qs("booking-link");
  if (booking && site.booking_email) {
    booking.href = `mailto:${site.booking_email}`;
    booking.textContent = site.booking_email;
  }
  const published = state.site?.meta?.last_published || state.eventsMeta?.last_published || "—";
  const lp = qs("last-published");
  if (lp) lp.textContent = published;
  const year = qs("footer-year");
  if (year) year.textContent = String(new Date().getFullYear());
  document.title = `${title} — Kansas City, MO`;
}

async function init() {
  loadPrefs();
  setupMenuPopup();
  setupAbout();
  setupCalendar();
  setupVenueSwitch();
  setupShowViews();
  setupFlyerControls();

  try {
    const [site, eventsData, archiveData] = await Promise.all([
      loadJson(DATA.site),
      loadJson(DATA.events),
      loadJson(DATA.archive).catch(() => ({ events: [] }))
    ]);
    state.site = site;
    state.eventsMeta = eventsData.meta || {};
    state.events = Array.isArray(eventsData.events) ? eventsData.events.map(normalizeEvent) : [];
    state.archive = Array.isArray(archiveData.events) ? archiveData.events.map(normalizeEvent) : [];
  } catch (err) {
    console.error(err);
    setStatus("events-status", "Could not load site data. Try refreshing.", "error");
    setStatus("menu-status", "Could not load menu data.", "error");
    state.site = { site: { name: "Farewell / Howdy", tagline: "Live music, drinks, food, and community." }, meta: {} };
    state.events = [];
    state.archive = [];
  }

  hydrateSiteMeta();
  renderEvents();
  renderFlyerWall();
  renderMenuPopup();
  if (location.hash === "#menu") document.getElementById("menu-open")?.click();
  renderCalendar();
}

init();

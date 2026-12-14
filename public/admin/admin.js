/*
  Farewell / Howdy admin UI.
  - Talks only to /admin/api, which is gated by Cloudflare Access.
  - All user content is rendered with textContent (no HTML injection).
*/

const state = {
  view: "overview",
  menuVenue: "farewell",
  menuKind: "drinks",
  menus: [],
  menusLoaded: false,
  events: [],
  notes: [],
  calendars: []
};

const views = ["overview", "events", "menus", "calendar", "community"];
const titles = {
  overview: "Overview",
  events: "Events",
  menus: "Menus",
  calendar: "Calendar",
  community: "Community"
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function api(path, options = {}) {
  const init = { ...options, headers: { ...(options.headers || {}) } };
  if (init.body !== undefined && !init.headers["content-type"]) {
    init.headers["content-type"] = "application/json";
  }

  let res;
  try {
    res = await fetch(`/admin/api${path}`, init);
  } catch {
    throw new ApiError("Could not reach the admin API. Your Access session may have expired — reload to sign in again.", 0);
  }

  if (res.status === 401 || res.status === 403) {
    throw new ApiError("Your Access session expired. Reload the page to sign in again.", res.status);
  }

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error) message = data.reason ? `${data.error}: ${data.reason}` : data.error;
    } catch {
      /* keep the status message */
    }
    throw new ApiError(message, res.status);
  }

  if (res.status === 204) return null;
  return res.json();
}

/* dom helpers */

function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = value;
    else if (key === "dataset") Object.assign(node.dataset, value);
    else if (key.startsWith("on") && typeof value === "function") {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (key in node) node[key] = value;
    else node.setAttribute(key, value);
  }
  for (const child of [].concat(children)) {
    if (child == null || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

function pill(text, data = {}) {
  return el("span", { class: "admin-pill", text, dataset: data });
}

function clear(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
}

/* labels */

function titleCase(value) {
  return String(value || "").replace(/(^|\s|-)([a-z])/g, (_, lead, letter) => lead + letter.toUpperCase());
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric"
  }).format(date);
}

function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(String(value).replace(" ", "T") + (String(value).includes("Z") ? "" : "Z"));
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(date);
}

function formatMonth(value) {
  if (!/^\d{4}-\d{2}$/.test(value || "")) return value || "—";
  const date = new Date(`${value}-01T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" }).format(date);
}

/* chrome */

let alertTimer = 0;

function showAlert(message, tone = "error") {
  const box = $("#admin-alert");
  box.textContent = message;
  box.dataset.tone = tone;
  box.hidden = false;
  window.clearTimeout(alertTimer);
  if (tone === "ok") {
    alertTimer = window.setTimeout(() => {
      box.hidden = true;
    }, 3200);
  }
}

function hideAlert() {
  $("#admin-alert").hidden = true;
}

function setBusy(button, busy, label) {
  if (!button) return;
  if (busy) {
    button.dataset.label = button.textContent;
    button.disabled = true;
    if (label) button.textContent = label;
  } else {
    button.disabled = false;
    if (button.dataset.label) button.textContent = button.dataset.label;
    delete button.dataset.label;
  }
}

function emptyState(text) {
  return el("p", { class: "admin-empty", text });
}

function loadingState() {
  return el("p", { class: "admin-empty", text: "Loading…" });
}

/* routing */

function showView(view, { updateHash = true } = {}) {
  if (!views.includes(view)) view = "overview";
  state.view = view;

  for (const panel of $$("[data-panel]")) {
    panel.hidden = panel.dataset.panel !== view;
  }
  for (const button of $$(".admin-nav-btn")) {
    if (button.dataset.view === view) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  }

  document.title = `${titles[view]} — Farewell / Howdy Admin`;
  if (updateHash && window.location.hash !== `#${view}`) {
    history.replaceState(null, "", `#${view}`);
  }
  window.scrollTo({ top: 0, behavior: "auto" });

  loadView(view);
}

function loadView(view) {
  if (view === "overview") return loadOverview();
  if (view === "events") return loadEvents();
  if (view === "menus") return loadMenus();
  if (view === "calendar") return loadCalendars();
  if (view === "community") return loadCommunity();
  return null;
}

/* overview */

async function loadOverview() {
  const stats = $("#overview-stats");
  const publish = $("#overview-publish");
  try {
    const data = await api("/overview");
    const values = [
      data?.events?.upcoming,
      data?.events?.past,
      data?.notes?.visible,
      data?.notes?.hidden,
      data?.menu_items,
      data?.calendars
    ];
    $$(".admin-stat-value", stats).forEach((node, index) => {
      node.textContent = Number.isFinite(values[index]) ? String(values[index]) : "0";
    });

    if (data?.last_publish) {
      const row = data.last_publish;
      publish.textContent = `${formatDateTime(row.created_at)} · ${row.actor || "unknown"} · ${row.snapshot_id || "no snapshot"}`;
    } else {
      publish.textContent = "No publish recorded yet.";
    }
  } catch (error) {
    showAlert(error.message);
  }
}

/* events */

function eventsQuery() {
  const params = new URLSearchParams();
  const scope = $("#events-scope").value;
  const venue = $("#events-venue").value;
  const q = $("#events-search").value.trim();
  if (scope) params.set("scope", scope);
  if (venue) params.set("venue", venue);
  if (q) params.set("q", q);
  params.set("limit", "200");
  return params.toString();
}

async function loadEvents() {
  const wrap = $("#events-list");
  clear(wrap);
  wrap.append(loadingState());

  try {
    const data = await api(`/events?${eventsQuery()}`);
    state.events = data.events || [];
    renderEvents();
  } catch (error) {
    clear(wrap);
    wrap.append(emptyState(error.message));
  }
}

function renderEvents() {
  const wrap = $("#events-list");
  clear(wrap);

  if (!state.events.length) {
    wrap.append(emptyState("No events match this filter."));
    return;
  }

  const tbody = el("tbody");
  for (const event of state.events) {
    const title = el("div", { class: "admin-row-title", text: event.title });
    const subBits = [event.performers, event.event_time, event.price].filter(Boolean).join(" · ");
    const sub = subBits ? el("div", { class: "admin-row-sub", text: subBits }) : null;

    const row = el("tr", {}, [
      el("td", { text: formatDate(event.date) }),
      el("td", {}, [title, sub]),
      el("td", {}, [pill(titleCase(event.venue), { venue: event.venue })]),
      el("td", {}, [pill(titleCase(event.status), { status: event.status })]),
      el("td", {}, [
        el("div", { class: "admin-row-actions" }, [
          el("button", {
            type: "button",
            class: "admin-btn admin-btn-small",
            text: "Edit",
            onclick: () => openEventDialog(event)
          }),
          el("button", {
            type: "button",
            class: "admin-btn admin-btn-small admin-btn-danger",
            text: "Delete",
            onclick: (clickEvent) => deleteEvent(event, clickEvent.currentTarget)
          })
        ])
      ])
    ]);
    tbody.append(row);
  }

  const table = el("table", { class: "admin-table" }, [
    el("thead", {}, [
      el("tr", {}, [
        el("th", { text: "Date" }),
        el("th", { text: "Show" }),
        el("th", { text: "Venue" }),
        el("th", { text: "Status" }),
        el("th", { text: "" })
      ])
    ]),
    tbody
  ]);

  wrap.append(table);
}

function openEventDialog(event) {
  const dialog = $("#event-dialog");
  const form = $("#event-form");
  form.reset();

  const isEdit = Boolean(event);
  $("#event-dialog-title").textContent = isEdit ? "Edit event" : "New event";
  form.elements.namedItem("id").value = isEdit ? event.id : "";
  form.elements.namedItem("title").value = isEdit ? event.title : "";
  form.elements.namedItem("date").value = isEdit ? normalizeDate(event.date) : today();
  form.elements.namedItem("venue").value = isEdit ? event.venue : "farewell";
  form.elements.namedItem("event_time").value = isEdit ? event.event_time : "";
  form.elements.namedItem("price").value = isEdit ? event.price : "";
  form.elements.namedItem("performers").value = isEdit ? event.performers : "";
  form.elements.namedItem("status").value = isEdit ? event.status : "active";
  form.elements.namedItem("age_restriction").value = isEdit ? event.age_restriction : "";
  form.elements.namedItem("flyer_image_url").value = isEdit ? event.flyer_image_url : "";
  form.elements.namedItem("ticket_url").value = isEdit ? event.ticket_url : "";
  form.elements.namedItem("description").value = isEdit ? event.description : "";
  form.elements.namedItem("tags").value = isEdit ? event.tags : "";
  form.elements.namedItem("is_featured").checked = Boolean(isEdit && event.is_featured);

  dialog.showModal();
  form.elements.namedItem("title").focus();
}

function normalizeDate(value) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return value;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

function today() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

async function saveEvent(formEvent) {
  formEvent.preventDefault();
  const form = formEvent.currentTarget;
  if (!form.reportValidity()) return;

  const fields = form.elements;
  const id = fields.namedItem("id").value;
  const payload = {
    title: fields.namedItem("title").value,
    date: fields.namedItem("date").value,
    venue: fields.namedItem("venue").value,
    event_time: fields.namedItem("event_time").value,
    price: fields.namedItem("price").value,
    performers: fields.namedItem("performers").value,
    status: fields.namedItem("status").value,
    age_restriction: fields.namedItem("age_restriction").value,
    flyer_image_url: fields.namedItem("flyer_image_url").value,
    ticket_url: fields.namedItem("ticket_url").value,
    description: fields.namedItem("description").value,
    tags: fields.namedItem("tags").value,
    is_featured: fields.namedItem("is_featured").checked
  };

  const submit = form.querySelector('button[type="submit"]');
  setBusy(submit, true, "Saving…");
  try {
    if (id) await api(`/events/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(payload) });
    else await api("/events", { method: "POST", body: JSON.stringify(payload) });
    $("#event-dialog").close();
    showAlert(id ? "Event updated." : "Event created.", "ok");
    await loadEvents();
  } catch (error) {
    showAlert(error.message);
  } finally {
    setBusy(submit, false);
  }
}

async function deleteEvent(event, button) {
  if (!window.confirm(`Delete "${event.title}"? This cannot be undone.`)) return;
  setBusy(button, true, "Deleting…");
  try {
    await api(`/events/${encodeURIComponent(event.id)}`, { method: "DELETE" });
    showAlert("Event deleted.", "ok");
    await loadEvents();
  } catch (error) {
    showAlert(error.message);
    setBusy(button, false);
  }
}

/* menus */

function applyMenuFilters() {
  for (const button of $$("[data-menu-venue]")) {
    button.setAttribute("aria-pressed", String(button.dataset.menuVenue === state.menuVenue));
  }
  for (const button of $$("[data-menu-kind]")) {
    button.setAttribute("aria-pressed", String(button.dataset.menuKind === state.menuKind));
  }
}

async function loadMenus() {
  applyMenuFilters();
  const wrap = $("#menus-list");
  clear(wrap);
  wrap.append(loadingState());

  try {
    const data = await api("/menus");
    state.menus = data.menus || [];
    state.menusLoaded = true;
    renderMenus();
  } catch (error) {
    clear(wrap);
    wrap.append(emptyState(error.message));
  }
}

function currentMenu() {
  return state.menus.find(
    (menu) => menu.venue === state.menuVenue && menu.kind === state.menuKind
  );
}

function renderMenus() {
  const wrap = $("#menus-list");
  clear(wrap);
  const menu = currentMenu();

  if (!menu) {
    wrap.append(
      emptyState(`No ${state.menuKind} menu is set up for ${titleCase(state.menuVenue)} yet. Run the 0002 migration, or add items after the menu exists.`)
    );
    return;
  }

  const live = menu.items.filter((item) => item.active).length;
  const header = el("div", { class: "admin-panel-head" }, [
    el("div", {}, [
      el("h2", { class: "admin-h2", text: `${titleCase(menu.venue)} — ${menu.name}` }),
      el("p", { class: "admin-muted", text: `${menu.items.length} items · ${live} visible on the public menu` })
    ]),
    el("button", {
      type: "button",
      class: "admin-btn admin-btn-primary",
      text: "Add item",
      onclick: () => openMenuItemDialog(null, menu)
    })
  ]);

  if (!menu.items.length) {
    wrap.append(header, emptyState("This menu is empty. Add the first item."));
    return;
  }

  const tbody = el("tbody");
  for (const item of menu.items) {
    const title = el("div", { class: "admin-row-title", text: item.name });
    const sub = item.description ? el("div", { class: "admin-row-sub", text: item.description }) : null;

    const toggle = el("input", {
      type: "checkbox",
      checked: item.active,
      "aria-label": `Show ${item.name} on the public menu`,
      onchange: (changeEvent) => toggleMenuItem(item, changeEvent.currentTarget)
    });

    tbody.append(
      el("tr", {}, [
        el("td", {}, [title, sub]),
        el("td", { text: item.category }),
        el("td", { text: item.price || "—" }),
        el("td", { text: String(item.display_order) }),
        el("td", {}, [toggle]),
        el("td", {}, [
          el("div", { class: "admin-row-actions" }, [
            el("button", {
              type: "button",
              class: "admin-btn admin-btn-small",
              text: "Edit",
              onclick: () => openMenuItemDialog(item, menu)
            }),
            el("button", {
              type: "button",
              class: "admin-btn admin-btn-small admin-btn-danger",
              text: "Delete",
              onclick: (clickEvent) => deleteMenuItem(item, clickEvent.currentTarget)
            })
          ])
        ])
      ])
    );
  }

  const table = el("table", { class: "admin-table" }, [
    el("thead", {}, [
      el("tr", {}, [
        el("th", { text: "Item" }),
        el("th", { text: "Category" }),
        el("th", { text: "Price" }),
        el("th", { text: "Order" }),
        el("th", { text: "Live" }),
        el("th", { text: "" })
      ])
    ]),
    tbody
  ]);

  wrap.append(header, el("div", { class: "admin-table-wrap" }, [table]));
}

function openMenuItemDialog(item, menu) {
  const dialog = $("#menu-item-dialog");
  const form = $("#menu-item-form");
  form.reset();

  const isEdit = Boolean(item);
  $("#menu-item-dialog-title").textContent = isEdit
    ? `Edit ${item.name}`
    : `Add item — ${titleCase(menu.venue)} ${menu.name}`;
  form.elements.namedItem("id").value = isEdit ? item.id : "";
  form.elements.namedItem("menu_id").value = menu.id;
  form.elements.namedItem("name").value = isEdit ? item.name : "";
  form.elements.namedItem("category").value = isEdit ? item.category : "";
  form.elements.namedItem("price").value = isEdit ? item.price : "";
  form.elements.namedItem("description").value = isEdit ? item.description : "";
  form.elements.namedItem("display_order").value = isEdit ? item.display_order : nextDisplayOrder(menu);
  form.elements.namedItem("active").checked = isEdit ? item.active : true;

  dialog.showModal();
  form.elements.namedItem("name").focus();
}

function nextDisplayOrder(menu) {
  const max = menu.items.reduce((value, item) => Math.max(value, Number(item.display_order) || 0), 0);
  return max + 1;
}

async function saveMenuItem(formEvent) {
  formEvent.preventDefault();
  const form = formEvent.currentTarget;
  if (!form.reportValidity()) return;

  const fields = form.elements;
  const id = fields.namedItem("id").value;
  const payload = {
    menu_id: Number(fields.namedItem("menu_id").value),
    name: fields.namedItem("name").value,
    category: fields.namedItem("category").value,
    price: fields.namedItem("price").value,
    description: fields.namedItem("description").value,
    display_order: Number(fields.namedItem("display_order").value) || 0,
    active: fields.namedItem("active").checked
  };

  const submit = form.querySelector('button[type="submit"]');
  setBusy(submit, true, "Saving…");
  try {
    if (id) await api(`/menu-items/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(payload) });
    else await api("/menu-items", { method: "POST", body: JSON.stringify(payload) });
    $("#menu-item-dialog").close();
    showAlert(id ? "Menu item updated." : "Menu item added.", "ok");
    await loadMenus();
  } catch (error) {
    showAlert(error.message);
  } finally {
    setBusy(submit, false);
  }
}

async function toggleMenuItem(item, checkbox) {
  const next = checkbox.checked;
  checkbox.disabled = true;
  try {
    await api(`/menu-items/${encodeURIComponent(item.id)}`, {
      method: "PATCH",
      body: JSON.stringify({ active: next })
    });
    item.active = next;
    showAlert(`${item.name} is now ${next ? "visible" : "hidden"}.`, "ok");
    await loadMenus();
  } catch (error) {
    checkbox.checked = !next;
    showAlert(error.message);
  } finally {
    checkbox.disabled = false;
  }
}

async function deleteMenuItem(item, button) {
  if (!window.confirm(`Delete "${item.name}" from the menu?`)) return;
  setBusy(button, true, "Deleting…");
  try {
    await api(`/menu-items/${encodeURIComponent(item.id)}`, { method: "DELETE" });
    showAlert("Menu item deleted.", "ok");
    await loadMenus();
  } catch (error) {
    showAlert(error.message);
    setBusy(button, false);
  }
}

/* calendar */

async function loadCalendars() {
  const wrap = $("#calendar-list");
  clear(wrap);
  wrap.append(loadingState());

  try {
    const data = await api("/calendars");
    state.calendars = data.calendars || [];
    renderCalendars();
  } catch (error) {
    clear(wrap);
    wrap.append(emptyState(error.message));
  }
}

function renderCalendars() {
  const wrap = $("#calendar-list");
  clear(wrap);

  if (!state.calendars.length) {
    wrap.append(emptyState("No calendar months yet. Add one and point it at an image path."));
    return;
  }

  for (const calendar of state.calendars) {
    const preview = calendar.image_path
      ? el("div", { class: "admin-tile-media" }, [
          el("img", {
            src: calendar.image_path,
            alt: calendar.alt || "",
            loading: "lazy",
            onerror: (imageEvent) => {
              imageEvent.currentTarget.closest(".admin-tile-media")?.remove();
            }
          })
        ])
      : null;

    wrap.append(
      el("article", { class: "admin-tile" }, [
        el("div", { class: "admin-tile-head" }, [
          el("div", {}, [
            el("h2", { class: "admin-tile-title", text: formatMonth(calendar.month) }),
            el("p", {
              class: "admin-tile-sub",
              text: `${calendar.venue_scope === "all" ? "Both rooms" : titleCase(calendar.venue_scope)} · updated ${formatDateTime(calendar.updated_at)}`
            })
          ]),
          pill(calendar.month)
        ]),
        preview,
        el("code", { class: "admin-code", text: calendar.image_path }),
        calendar.alt ? el("p", { class: "admin-muted", text: calendar.alt }) : null,
        el("div", { class: "admin-tile-actions" }, [
          el("button", {
            type: "button",
            class: "admin-btn admin-btn-small",
            text: "Edit",
            onclick: () => openCalendarDialog(calendar)
          }),
          el("button", {
            type: "button",
            class: "admin-btn admin-btn-small admin-btn-danger",
            text: "Delete",
            onclick: (clickEvent) => deleteCalendar(calendar, clickEvent.currentTarget)
          })
        ])
      ])
    );
  }
}

function openCalendarDialog(calendar) {
  const dialog = $("#calendar-dialog");
  const form = $("#calendar-form");
  form.reset();

  const isEdit = Boolean(calendar);
  $("#calendar-dialog-title").textContent = isEdit ? "Edit calendar month" : "Add calendar month";
  form.elements.namedItem("editing").value = isEdit ? "1" : "0";
  form.elements.namedItem("month").value = isEdit ? calendar.month : today().slice(0, 7);
  form.elements.namedItem("month").disabled = isEdit;
  form.elements.namedItem("venue_scope").value = isEdit ? calendar.venue_scope : "all";
  form.elements.namedItem("venue_scope").disabled = isEdit;
  form.elements.namedItem("image_path").value = isEdit ? calendar.image_path : "";
  form.elements.namedItem("alt").value = isEdit ? calendar.alt : "";

  dialog.showModal();
  form.elements.namedItem("image_path").focus();
}

async function saveCalendar(formEvent) {
  formEvent.preventDefault();
  const form = formEvent.currentTarget;
  if (!form.reportValidity()) return;

  const fields = form.elements;
  const isEdit = fields.namedItem("editing").value === "1";
  const month = fields.namedItem("month").value;
  const scope = fields.namedItem("venue_scope").value;
  const payload = {
    image_path: fields.namedItem("image_path").value,
    alt: fields.namedItem("alt").value
  };

  const submit = form.querySelector('button[type="submit"]');
  setBusy(submit, true, "Saving…");
  try {
    await api(`/calendars/${encodeURIComponent(month)}/${encodeURIComponent(scope)}`, {
      method: "PUT",
      body: JSON.stringify(payload)
    });
    $("#calendar-dialog").close();
    showAlert(isEdit ? "Calendar updated." : "Calendar added.", "ok");
    await loadCalendars();
  } catch (error) {
    showAlert(error.message);
  } finally {
    setBusy(submit, false);
  }
}

async function deleteCalendar(calendar, button) {
  const label = `${formatMonth(calendar.month)} (${calendar.venue_scope === "all" ? "both rooms" : calendar.venue_scope})`;
  if (!window.confirm(`Remove ${label} from the calendar list?`)) return;
  setBusy(button, true, "Deleting…");
  try {
    await api(
      `/calendars/${encodeURIComponent(calendar.month)}/${encodeURIComponent(calendar.venue_scope)}`,
      { method: "DELETE" }
    );
    showAlert("Calendar removed.", "ok");
    await loadCalendars();
  } catch (error) {
    showAlert(error.message);
    setBusy(button, false);
  }
}

/* community */

async function loadCommunity() {
  const wrap = $("#community-list");
  clear(wrap);
  wrap.append(loadingState());

  const status = $("#community-status").value;
  try {
    const data = await api(`/community?status=${encodeURIComponent(status)}&limit=200`);
    state.notes = data.notes || [];
    renderCommunity();
  } catch (error) {
    clear(wrap);
    wrap.append(emptyState(error.message));
  }
}

function renderCommunity() {
  const wrap = $("#community-list");
  clear(wrap);

  $("#community-count").textContent = `${state.notes.length} note${state.notes.length === 1 ? "" : "s"}`;

  if (!state.notes.length) {
    wrap.append(emptyState("The wall is empty for this filter."));
    return;
  }

  for (const note of state.notes) {
    const meta = el("div", { class: "admin-note-meta" }, [
      pill(note.status, { status: note.status }),
      el("span", { class: "admin-muted", text: note.created_at ? formatDateTime(note.created_at) : "" }),
      el("span", { class: "admin-muted", text: note.typeface || "" }),
      el("span", {
        class: "admin-muted",
        text: note.color || "",
        style: `color:${note.color || "#f5f1e8"}`
      })
    ]);

    const drawing = note.drawing
      ? el("div", { class: "admin-note-drawing" }, [
          el("img", { src: note.drawing, alt: `Drawing from ${note.name || "anon"}`, loading: "lazy" })
        ])
      : null;

    wrap.append(
      el("article", { class: "admin-tile" }, [
        el("div", { class: "admin-tile-head" }, [
          el("div", {}, [
            el("h2", { class: "admin-tile-title", text: note.name || "anon" }),
            el("p", { class: "admin-tile-sub", text: note.status === "visible" ? "On the public wall" : "Hidden from the wall" })
          ]),
          el("span", { class: "admin-muted", text: `#${String(note.id).slice(0, 8)}` })
        ]),
        note.text ? el("p", { class: "admin-note-body", text: note.text }) : null,
        drawing,
        meta,
        el("div", { class: "admin-tile-actions" }, [
          el("button", {
            type: "button",
            class: "admin-btn admin-btn-small",
            text: note.status === "visible" ? "Hide" : "Show",
            onclick: (clickEvent) => setNoteStatus(note, clickEvent.currentTarget)
          }),
          el("button", {
            type: "button",
            class: "admin-btn admin-btn-small admin-btn-danger",
            text: "Delete",
            onclick: (clickEvent) => deleteNote(note, clickEvent.currentTarget)
          })
        ])
      ])
    );
  }
}

async function setNoteStatus(note, button) {
  const next = note.status === "visible" ? "hidden" : "visible";
  setBusy(button, true, "Saving…");
  try {
    const data = await api(`/community/${encodeURIComponent(note.id)}`, {
      method: "PATCH",
      body: JSON.stringify({ status: next })
    });
    note.status = data.note?.status || next;
    showAlert(next === "visible" ? "Note is back on the wall." : "Note hidden.", "ok");
    await loadCommunity();
  } catch (error) {
    showAlert(error.message);
    setBusy(button, false);
  }
}

async function deleteNote(note, button) {
  if (!window.confirm(`Delete the note from ${note.name || "anon"}? This cannot be undone.`)) return;
  setBusy(button, true, "Deleting…");
  try {
    await api(`/community/${encodeURIComponent(note.id)}`, { method: "DELETE" });
    showAlert("Note deleted.", "ok");
    await loadCommunity();
  } catch (error) {
    showAlert(error.message);
    setBusy(button, false);
  }
}

/* wiring */

function wire() {
  for (const button of $$(".admin-nav-btn, [data-view]")) {
    const view = button.dataset.view;
    if (!views.includes(view)) continue;
    button.addEventListener("click", () => showView(view));
  }

  for (const button of $$("[data-refresh]")) {
    button.addEventListener("click", () => loadView(button.dataset.refresh));
  }

  $("#events-scope").addEventListener("change", loadEvents);
  $("#events-venue").addEventListener("change", loadEvents);
  let searchTimer = 0;
  $("#events-search").addEventListener("input", () => {
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(loadEvents, 250);
  });
  $("[data-new-event]").addEventListener("click", () => openEventDialog(null));

  $$("[data-menu-venue]").forEach((button) => {
    button.addEventListener("click", () => {
      state.menuVenue = button.dataset.menuVenue;
      applyMenuFilters();
      if (state.menusLoaded) renderMenus();
      else loadMenus();
    });
  });
  $$("[data-menu-kind]").forEach((button) => {
    button.addEventListener("click", () => {
      state.menuKind = button.dataset.menuKind;
      applyMenuFilters();
      if (state.menusLoaded) renderMenus();
      else loadMenus();
    });
  });
  $("[data-new-menu-item]").addEventListener("click", () => {
    const menu = currentMenu();
    if (!menu) {
      showAlert("Choose an existing menu first, or run the 0002 migration to create one.");
      return;
    }
    openMenuItemDialog(null, menu);
  });
  $("[data-new-calendar]").addEventListener("click", () => openCalendarDialog(null));

  $("#community-status").addEventListener("change", loadCommunity);

  $("#event-form").addEventListener("submit", saveEvent);
  $("#menu-item-form").addEventListener("submit", saveMenuItem);
  $("#calendar-form").addEventListener("submit", saveCalendar);

  for (const button of $$("[data-close-dialog]")) {
    button.addEventListener("click", () => button.closest("dialog")?.close());
  }
  for (const dialog of $$("dialog.admin-dialog")) {
    dialog.addEventListener("click", (dialogEvent) => {
      if (dialogEvent.target === dialog) dialog.close();
    });
    dialog.addEventListener("close", () => {
      $("#calendar-form").elements.namedItem("month").disabled = false;
      $("#calendar-form").elements.namedItem("venue_scope").disabled = false;
    });
  }

  window.addEventListener("hashchange", () => {
    const view = window.location.hash.slice(1);
    if (views.includes(view) && view !== state.view) showView(view, { updateHash: false });
  });
}

async function loadSession() {
  const badge = $("#session-badge");
  const email = $("#session-email");
  try {
    const data = await api("/session");
    badge.textContent = "Access verified";
    email.textContent = data.email || "signed in";
    email.title = data.email || "";
  } catch (error) {
    badge.textContent = "signed out";
    badge.dataset.tone = "error";
    showAlert(error.message);
  }
}

async function boot() {
  wire();
  const initial = window.location.hash.slice(1);
  showView(views.includes(initial) ? initial : "overview", { updateHash: false });
  await loadSession();
}

boot();

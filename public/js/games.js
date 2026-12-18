/*
  Fun & Games section for /community.html
  - Renders the 12 instant-play HTML5 Canvas classics from /games/browser/.
  - Lazy-loads the 180-title EmulatorJS / js-dos arcade catalog from /games/arcade/.
  - Launches games inside an aspect-aware <dialog> cabinet with keyboard hints and fullscreen.
*/

const BROWSER_GAMES = [
  {
    slug: "pac-man",
    name: "Pac-Man",
    year: 1980,
    desc: "Maze chase with scatter/chase ghosts, power pellets, and bonus fruit.",
    ratio: 7 / 9,
    accent: "#ffd24aff",
    keysSummary: "Arrows / WASD · Enter",
    controls: [["Move", "Arrows / WASD"], ["Start", "Enter"]]
  },
  {
    slug: "space-invaders",
    name: "Space Invaders",
    year: 1978,
    desc: "Defend the shields from descending alien waves and mystery UFOs.",
    ratio: 7 / 8,
    accent: "#00e2ffff",
    keysSummary: "Arrows / A·D · Space",
    controls: [["Move", "← → / A D"], ["Fire", "Space"], ["Start", "Enter"]]
  },
  {
    slug: "asteroids",
    name: "Asteroids",
    year: 1979,
    desc: "Inertial space shooter with splitting rocks, UFOs, and hyperspace.",
    ratio: 4 / 3,
    accent: "#cda8ffff",
    keysSummary: "Arrows · Space · Shift",
    controls: [["Rotate / Thrust", "Arrows"], ["Fire", "Space"], ["Hyperspace", "Shift"], ["Start", "Enter"]]
  },
  {
    slug: "galaxian",
    name: "Galaxian",
    year: 1979,
    desc: "Dive-bombing alien convoys, flagship escorts, and starfield action.",
    ratio: 7 / 8,
    accent: "#fc86cfff",
    keysSummary: "Arrows / A·D · Space",
    controls: [["Move", "← → / A D"], ["Fire", "Space"], ["Start", "Enter"]]
  },
  {
    slug: "centipede",
    name: "Centipede",
    year: 1980,
    desc: "Blast the winding centipede through mushrooms, spiders, and fleas.",
    ratio: 15 / 16,
    accent: "#b0ee00ff",
    keysSummary: "Arrows / WASD · Space",
    controls: [["Move", "Arrows / WASD"], ["Fire", "Space"], ["Start", "Enter"]]
  },
  {
    slug: "missile-command",
    name: "Missile Command",
    year: 1980,
    desc: "Protect six cities with mouse-aimed interceptors from three silos.",
    ratio: 256 / 231,
    accent: "#ff8f7aff",
    keysSummary: "Mouse · 1 / 2 / 3",
    controls: [["Aim", "Mouse"], ["Silos", "1 / 2 / 3"], ["Start", "Enter"]]
  },
  {
    slug: "defender",
    name: "Defender",
    year: 1981,
    desc: "Horizontal scrolling shooter with radar scanner, smart bombs, and rescue.",
    ratio: 73 / 60,
    accent: "#00e2ffff",
    keysSummary: "Arrows · A · D · Space · Z · H",
    controls: [["Move", "Arrows"], ["Fire", "Space"], ["Bomb", "D / Z"], ["Hyperspace", "H"], ["Reverse", "A"], ["Start", "Enter"]]
  },
  {
    slug: "breakout",
    name: "Breakout",
    year: 1976,
    desc: "Smash through eight rows of bricks with escalating ball speed.",
    ratio: 876 / 600,
    accent: "#ff8f7aff",
    keysSummary: "Arrows / A·D · Space",
    controls: [["Paddle", "← → / A D"], ["Launch", "Space"], ["Start", "Enter"]]
  },
  {
    slug: "lunar-lander",
    name: "Lunar Lander",
    year: 1979,
    desc: "Manage fuel and gravity across four missions to touch down safely.",
    ratio: 4 / 3,
    accent: "#f5f1e8ff",
    keysSummary: "Arrows / A·W·D · Space",
    controls: [["Rotate", "← → / A D"], ["Thrust", "↑ / W"], ["Abort", "Space"], ["Select / Start", "Enter"]]
  },  {
    slug: "farewell-howdy",
    name: "Farewell/Howdy",
    year: 2026,
    desc: "DIY survival sim based on real KC reassessment. Keep shows going, pay the $400 tax bite, and survive to Week 6.",
    ratio: 3 / 2,
    accent: "#f2c14e",
    keysSummary: "Arrows / WASD · Space / Enter",
    controls: [["Move", "Arrows / WASD"], ["Action", "Space / Enter"]]
  },
  {
    slug: "gun-fight",
    name: "Gun Fight",
    year: 1975,
    desc: "Two-cowboy western duel with ricochets, stagecoach cover, and 1P/2P mode.",
    ratio: 8 / 7,
    accent: "#ffd24aff",
    keysSummary: "WASD · Q/E · F · M (1P/2P)",
    controls: [["P1 Move", "WASD"], ["P1 Aim", "Q / E"], ["P1 Fire", "F"], ["1P/2P", "M"], ["Start", "Enter"]]
  },
  {
    slug: "pong",
    name: "Pong",
    year: 1972,
    desc: "Original 8-segment paddle deflection and square-wave CRT audio.",
    ratio: 8 / 5,
    accent: "#f5f1e8ff",
    keysSummary: "W/S or ↑/↓ · Enter",
    controls: [["Paddle", "W / S or ↑ / ↓"], ["Start", "Enter"]]
  },
  {
    slug: "computer-space",
    name: "Computer Space",
    year: 1971,
    desc: "The first coin-op video game: Newtonian thrust and guided missiles.",
    ratio: 4 / 3,
    accent: "#cda8ffff",
    keysSummary: "Arrows / A·W·D · Space",
    controls: [["Rotate", "← → / A D"], ["Thrust", "↑ / W"], ["Missile", "Space"], ["Start", "Enter"]]
  }
];

const ARCADE_BASE = "/games/arcade";
const ROM_UPSTREAM_PREFIX = "https://pub-304d0da766344768a8baa89052ba773e.r2.dev/roms/";
const PAGE_SIZE = 24;

const state = {
  activeTab: "browser",
  arcadeLoaded: false,
  arcadeLoading: false,
  romProxyAvailable: null,
  arcadeGames: [],
  keymaps: null,
  filter: "popular",
  query: "",
  limit: PAGE_SIZE,
  lastTrigger: null
};

function qs(id) {
  return document.getElementById(id);
}

function makeThumbPlaceholder(title, accent) {
  const box = document.createElement("div");
  box.className = "game-thumb-placeholder";
  if (accent) box.style.setProperty("--card-accent", accent);
  const label = document.createElement("span");
  label.className = "game-thumb-title";
  label.textContent = title;
  box.append(label);
  return box;
}

function buildGameCard({ title, year, desc, thumbSrc, accent, keysSummary, badge, onPlay }) {
  const card = document.createElement("button");
  card.type = "button";
  card.className = "game-card";
  if (accent) card.style.setProperty("--card-accent", accent);

  const thumb = document.createElement("div");
  thumb.className = "game-thumb";

  if (thumbSrc) {
    const img = document.createElement("img");
    img.src = thumbSrc;
    img.alt = "";
    img.loading = "lazy";
    img.decoding = "async";
    img.addEventListener("error", () => {
      img.replaceWith(makeThumbPlaceholder(title, accent));
    });
    thumb.append(img);
  } else {
    thumb.append(makeThumbPlaceholder(title, accent));
  }

  if (year) {
    const yearBadge = document.createElement("span");
    yearBadge.className = "game-year";
    yearBadge.textContent = String(year);
    thumb.append(yearBadge);
  }

  const body = document.createElement("div");
  body.className = "game-card-body";

  const head = document.createElement("div");
  head.className = "game-card-head";

  const heading = document.createElement("h3");
  heading.className = "game-card-title";
  heading.textContent = title;
  head.append(heading);

  if (badge) {
    const tag = document.createElement("span");
    tag.className = "tag";
    tag.textContent = badge;
    head.append(tag);
  }

  body.append(head);

  if (desc) {
    const copy = document.createElement("p");
    copy.className = "game-card-desc";
    copy.textContent = desc;
    body.append(copy);
  }

  const foot = document.createElement("div");
  foot.className = "game-card-foot";

  const keys = document.createElement("span");
  keys.className = "game-card-keys";
  keys.textContent = keysSummary || "";

  const playCue = document.createElement("span");
  playCue.className = "game-play-cue";
  playCue.textContent = "Play →";

  foot.append(keys, playCue);
  body.append(foot);

  card.append(thumb, body);
  card.addEventListener("click", () => onPlay(card));
  return card;
}

function renderBrowserGames() {
  const grid = qs("browser-games-grid");
  if (!grid) return;
  grid.replaceChildren();

  for (const game of BROWSER_GAMES) {
    const card = buildGameCard({
      title: game.name,
      year: game.year,
      desc: game.desc,
      thumbSrc: `/games/browser/${game.slug}/screenshots/gameplay.png`,
      accent: game.accent,
      keysSummary: game.keysSummary,
      onPlay: (trigger) => openGameModal({
        title: game.name,
        meta: `${game.year} · Browser Classic`,
        src: `/games/browser/${game.slug}/index.html`,
        ratio: game.ratio,
        controls: game.controls,
        trigger
      })
    });
    grid.append(card);
  }
}

function formatArcadeControls(game) {
  const isDos = game.platform?.toLowerCase() === "windows" || game.romFile?.toLowerCase().endsWith(".jsdos") || game.romFile?.toLowerCase().endsWith(".iso");
  if (isDos) {
    return [["Controls", "Keyboard & Mouse"], ["Menu", "DOS sidebar"]];
  }
  return [
    ["Move", "Arrow Keys"],
    ["Action", "A / S / D / F / Z / X"],
    ["Coin / Select", "1"],
    ["Start", "Enter"]
  ];
}

function resolveRomUrl(romFile) {
  const url = String(romFile || "");
  if (state.romProxyAvailable && url.startsWith(ROM_UPSTREAM_PREFIX)) {
    return `${window.location.origin}/api/rom/${url.slice(ROM_UPSTREAM_PREFIX.length)}`;
  }
  return url;
}

function arcadeIframeUrl(game) {
  const romUrl = resolveRomUrl(game.romFile);
  const isDos =
    game.platform?.toLowerCase() === "windows" ||
    romUrl.toLowerCase().endsWith(".jsdos") ||
    romUrl.toLowerCase().endsWith(".iso");

  if (isDos) {
    const params = new URLSearchParams({
      jsDosFile: romUrl,
      gameName: game.name,
      baseURL: ARCADE_BASE
    });
    return `${ARCADE_BASE}/dos-emulator.html?${params.toString()}`;
  }

  const platformKey = String(game.platform || "").toLowerCase().replace(/\s+/g, "-");
  const keymap = state.keymaps?.[platformKey] || null;
  const params = new URLSearchParams({
    romFile: romUrl,
    core: game.core,
    gameName: game.name,
    color: game.color || "#cda8ffff",
    baseURL: ARCADE_BASE,
    emulatorJSPath: "libraries/emulatorjs/4.2.3"
  });
  if (keymap) params.append("keymap", JSON.stringify(keymap));
  return `${ARCADE_BASE}/emulator.html?${params.toString()}`;
}

function getFilteredArcadeGames() {
  const query = state.query.trim().toLowerCase();
  let list = state.arcadeGames;

  if (query) {
    list = list.filter((game) => {
      const name = String(game.name || "").toLowerCase();
      const platform = String(game.platform || "").toLowerCase();
      const genres = Array.isArray(game.genre) ? game.genre.join(" ").toLowerCase() : "";
      return name.includes(query) || platform.includes(query) || genres.includes(query);
    });
    if (state.filter === "popular") {
      list = list.filter((game) => game.popular);
    } else if (state.filter !== "all") {
      list = list.filter((game) => game.platform === state.filter);
    }
    return list;
  }

  if (state.filter === "popular") {
    return list.filter((game) => game.popular);
  }
  if (state.filter !== "all") {
    return list.filter((game) => game.platform === state.filter);
  }
  return list;
}

function renderArcadeFilters() {
  const container = qs("arcade-filters");
  if (!container) return;

  const platforms = [...new Set(state.arcadeGames.map((g) => g.platform).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b)
  );
  const options = [
    { id: "popular", label: `Popular (${state.arcadeGames.filter((g) => g.popular).length})` },
    { id: "all", label: `All (${state.arcadeGames.length})` },
    ...platforms.map((platform) => ({
      id: platform,
      label: `${platform} (${state.arcadeGames.filter((g) => g.platform === platform).length})`
    }))
  ];

  container.replaceChildren();
  for (const option of options) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `filter-button${state.filter === option.id ? " active" : ""}`;
    button.textContent = option.label;
    button.setAttribute("aria-pressed", String(state.filter === option.id));
    button.addEventListener("click", () => {
      state.filter = option.id;
      state.limit = PAGE_SIZE;
      renderArcadeFilters();
      renderArcadeGrid();
    });
    container.append(button);
  }
}

function renderArcadeGrid() {
  const grid = qs("arcade-games-grid");
  const countEl = qs("arcade-count");
  const moreWrap = qs("arcade-more-wrap");
  const statusEl = qs("arcade-status");
  if (!grid) return;

  const matches = getFilteredArcadeGames();
  const visible = matches.slice(0, state.limit);

  if (countEl) {
    countEl.textContent = `${matches.length} game${matches.length === 1 ? "" : "s"}`;
  }

  if (statusEl) {
    if (matches.length === 0) {
      statusEl.textContent = "No arcade games matched your search.";
      statusEl.classList.remove("error");
    } else if (state.romProxyAvailable === false) {
      statusEl.textContent =
        "Retro Arcade games need the full site — the browser classics still work.";
      statusEl.classList.add("error");
    } else {
      statusEl.textContent = "";
      statusEl.classList.remove("error");
    }
  }

  grid.replaceChildren();
  for (const game of visible) {
    const genres = Array.isArray(game.genre) ? game.genre.join(" · ") : "";
    const card = buildGameCard({
      title: game.name,
      year: game.year,
      desc: genres || game.platform,
      thumbSrc: game.screenshot || "",
      accent: game.color ? `${game.color}ff` : "",
      keysSummary: game.platform,
      onPlay: (trigger) => openGameModal({
        title: game.name,
        meta: [game.platform, game.year].filter(Boolean).join(" · "),
        src: arcadeIframeUrl(game),
        ratio: 4 / 3,
        controls: formatArcadeControls(game),
        trigger
      })
    });
    grid.append(card);
  }

  if (moreWrap) {
    moreWrap.hidden = matches.length <= visible.length;
  }
}

async function ensureArcadeLoaded() {
  if (state.arcadeLoaded || state.arcadeLoading) return;
  state.arcadeLoading = true;
  const statusEl = qs("arcade-status");
  if (statusEl) statusEl.textContent = "Loading arcade library…";

  try {
    const [gamesRes, keymapsRes, proxyRes] = await Promise.all([
      fetch(`${ARCADE_BASE}/data/games.json`, { headers: { Accept: "application/json" } }),
      fetch(`${ARCADE_BASE}/data/keymaps.json`, { headers: { Accept: "application/json" } }),
      fetch("/api/rom", { method: "HEAD" }).catch(() => null)
    ]);
    if (!gamesRes.ok) throw new Error(`games.json ${gamesRes.status}`);

    const games = await gamesRes.json();
    state.arcadeGames = Array.isArray(games) ? games : [];
    state.keymaps = keymapsRes.ok ? await keymapsRes.json() : null;
    state.romProxyAvailable = Boolean(proxyRes && (proxyRes.status === 204 || proxyRes.ok));
    state.arcadeLoaded = true;

    if (statusEl) {
      statusEl.textContent = "";
      statusEl.classList.remove("error");
    }
    renderArcadeFilters();
    renderArcadeGrid();
  } catch (error) {
    console.warn("Could not load arcade library:", error);
    if (statusEl) {
      statusEl.textContent = "Could not load the retro arcade library.";
      statusEl.classList.add("error");
    }
  } finally {
    state.arcadeLoading = false;
  }
}

function setActiveTab(tabName) {
  state.activeTab = tabName;
  const tabs = document.querySelectorAll("[data-games-tab]");
  tabs.forEach((tab) => {
    const active = tab.getAttribute("data-games-tab") === tabName;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  });

  const browserPanel = qs("games-panel-browser");
  const arcadePanel = qs("games-panel-arcade");
  if (browserPanel) browserPanel.hidden = tabName !== "browser";
  if (arcadePanel) arcadePanel.hidden = tabName !== "arcade";

  if (tabName === "arcade") {
    ensureArcadeLoaded();
  }
}

function openGameModal({ title, meta, src, ratio, controls, trigger }) {
  const dialog = qs("arcade-dialog");
  const frame = qs("arcade-frame");
  const titleEl = qs("arcade-dialog-title");
  const metaEl = qs("arcade-dialog-meta");
  const controlsEl = qs("arcade-dialog-controls");
  if (!dialog || !frame) return;

  state.lastTrigger = trigger || document.activeElement;
  if (titleEl) titleEl.textContent = title;
  if (metaEl) {
    metaEl.textContent = meta || "";
    metaEl.hidden = !meta;
  }

  frame.style.setProperty("--game-ratio", String(ratio || 4 / 3));
  frame.title = title || "Game cabinet";

  if (controlsEl) {
    controlsEl.replaceChildren();
    for (const [label, key] of controls || []) {
      const chip = document.createElement("span");
      chip.className = "arcade-control-chip";
      const kbd = document.createElement("kbd");
      kbd.textContent = key;
      chip.append(`${label}: `, kbd);
      controlsEl.append(chip);
    }
  }

  const focusFrame = () => {
    try {
      frame.focus();
      frame.contentWindow?.focus();
    } catch {
      // Ignore cross-origin or unloaded focus errors.
    }
  };
  frame.addEventListener("load", focusFrame, { once: true });
  frame.src = src;
  if (typeof dialog.showModal === "function") {
    if (!dialog.open) dialog.showModal();
  } else {
    dialog.setAttribute("open", "");
  }
}

function closeGameModal() {
  const dialog = qs("arcade-dialog");
  const frame = qs("arcade-frame");
  if (frame) frame.src = "about:blank";
  if (dialog?.open) dialog.close();
  if (state.lastTrigger && typeof state.lastTrigger.focus === "function") {
    state.lastTrigger.focus();
    state.lastTrigger = null;
  }
}

function setupModal() {
  const dialog = qs("arcade-dialog");
  const frame = qs("arcade-frame");
  const stage = qs("arcade-stage");
  const closeBtn = qs("arcade-close");
  const fsBtn = qs("arcade-fullscreen");

  closeBtn?.addEventListener("click", closeGameModal);

  dialog?.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeGameModal();
  });

  dialog?.addEventListener("click", (event) => {
    if (event.target === dialog) closeGameModal();
  });

  stage?.addEventListener("click", () => {
    try {
      frame?.focus();
      frame?.contentWindow?.focus();
    } catch {
      // Ignore focus errors.
    }
  });

  fsBtn?.addEventListener("click", () => {
    const target = frame || stage;
    if (!target) return;
    if (document.fullscreenElement) {
      document.exitFullscreen?.();
    } else {
      Promise.resolve(target.requestFullscreen?.()).catch(() => {});
    }
  });
}

function initGames() {
  renderBrowserGames();
  setupModal();

  document.querySelectorAll("[data-games-tab]").forEach((tab) => {
    tab.addEventListener("click", () => {
      setActiveTab(tab.getAttribute("data-games-tab") || "browser");
    });
  });

  qs("arcade-search")?.addEventListener("input", (event) => {
    state.query = event.target.value || "";
    state.limit = PAGE_SIZE;
    renderArcadeGrid();
  });

  qs("arcade-show-more")?.addEventListener("click", () => {
    state.limit += PAGE_SIZE;
    renderArcadeGrid();
  });
}

initGames();

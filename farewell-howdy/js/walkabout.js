/* ============================================================
   WALKABOUT — optional free-roam Leeds / Stadium Drive
   + a regional map of Kansas City.
   Additive layer: it never advances the weekly loop on its own.
   ============================================================ */
(function () {
  'use strict';
  const FH = (window.FH = window.FH || {});
  const W = {};
  const $ = (sel, root) => (root || document).querySelector(sel);
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const TAU = Math.PI * 2;

  const WORLD = { w: 1600, h: 1000 };
  const VIEW_MAX = { w: 960, h: 600 };
  const ROAD = { y: 610, h: 92, cy: 656 };
  const ROAD2 = { y: 396, h: 64, cy: 428 };
  const PLAYER_SPEED = 188;
  const SUCCESS_FLAGS = {
    flower: 'rose',
    pole: 'poleDone',
    cemetery: 'cemeteryShow',
    rollerdog: 'rollerdogDone',
    ruins: 'ruinsShow',
  };

  const SPOTS = [
    { id: 'base', name: 'Farewell / Howdy', tag: 'HOME BASE', x: 330, y: 742, r: 64 },
    { id: 'flower', name: 'Renick’s Flower Room', tag: 'THE ROSE', x: 345, y: 352, r: 58 },
    { id: 'pole', name: '37th St. Telegraph Pole', tag: 'THE POLE', x: 830, y: 478, r: 54 },
    { id: 'cemetery', name: 'Leeds Cemetery', tag: 'THE GROUNDSKEEPER', x: 1126, y: 692, r: 58 },
    { id: 'rollerdog', name: 'Rollerdog Old Site', tag: 'THE GHOST OF 2018', x: 1345, y: 366, r: 56 },
    { id: 'ruins', name: 'Old TB Hospital Ruins', tag: 'THE UNFINISHED TOILET', x: 1416, y: 596, r: 56 },
  ];

  const SCRAPS = [
    {
      id: 'flyer',
      x: 560,
      y: 566,
      title: 'SHOW FLYER, 2019',
      text: '“FAREWELL: ALL AGES, NO JERKS.” Somebody circled NO JERKS twice, then taped it to a pole that no longer exists.',
    },
    {
      id: 'setlist',
      x: 1178,
      y: 858,
      title: 'SETLIST SCRAP',
      text: 'The Howdy Doody theme, arranged for three chords and a drummer who has somewhere else to be. BPM: wherever the drummer lands.',
    },
    {
      id: 'notice',
      x: 1518,
      y: 764,
      title: 'REASSESSMENT NOTICE, DRAFT',
      text: '“...full market value in a single reassessment cycle...” In the margin, in pencil: “$56,000 → $700,000.”',
    },
  ];

  const BUILDINGS = [
    { x: 120, y: 760, w: 310, h: 200 },
    { x: 220, y: 150, w: 250, h: 170 },
    { x: 1240, y: 190, w: 210, h: 140 },
    { x: 1440, y: 520, w: 140, h: 160 },
  ];

  let open = false;
  let rootEl = null;
  let canvas = null;
  let ctx = null;
  let bgCanvas = null;
  const BG_SCALE = 2;
  let raf = 0;
  let lastT = 0;
  let lastFocus = null;
  let view = { w: VIEW_MAX.w, h: VIEW_MAX.h };
  let player = null;
  let cam = { x: 0, y: 0 };
  let keys = new Set();
  let patrol = { x: -240, speed: 76, cool: 0 };
  let alert = null;
  let regionOpen = false;
  let nearest = null;
  let promptKey = '';
  let msgTimer = 0;
  let baseTick = 0;
  let onResize = null;

  const refs = {};

  /* ------------------------------------------------------------
     Small helpers
     ------------------------------------------------------------ */
  function state() {
    return FH.Game && FH.Game.getState ? FH.Game.getState() : null;
  }
  function locById(id) {
    return (FH.MAP_LOCATIONS || []).find((l) => l.id === id) || null;
  }
  function locLocked(loc) {
    const s = state();
    if (!s || !loc) return null;
    if (loc.requiresRep && s.rep < loc.requiresRep) {
      return `Needs ${loc.requiresRep}★ Community Reputation (you have ${s.rep}★).`;
    }
    if (loc.requiresWeek && s.week < loc.requiresWeek) {
      return `Opens in Week ${loc.requiresWeek} (it’s Week ${s.week}).`;
    }
    return null;
  }
  function money(n) { return (n < 0 ? '−$' : '$') + Math.abs(n); }

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const rng = mulberry32(1838);
  const DOTS = [];
  for (let i = 0; i < 300; i++) {
    DOTS.push({ x: rng() * WORLD.w, y: rng() * WORLD.h, r: 0.6 + rng() * 1.6, a: 0.04 + rng() * 0.11 });
  }
  const TUFTS = [];
  for (let i = 0; i < 120; i++) {
    TUFTS.push({ x: rng() * WORLD.w, y: rng() * WORLD.h, s: 2 + rng() * 4, a: 0.18 + rng() * 0.3 });
  }
  const GRAVES = [];
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 7; col++) {
      GRAVES.push({
        x: 1030 + col * 31 + (rng() * 5 - 2.5),
        y: 758 + row * 36 + (rng() * 5 - 2.5),
        t: rng() * 0.16 - 0.08,
        s: 0.82 + rng() * 0.3,
      });
    }
  }

  function rr(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + r, y);
    g.lineTo(x + w - r, y);
    g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r);
    g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r);
    g.quadraticCurveTo(x, y, x + r, y);
    g.closePath();
  }

  function text(g, str, x, y, opts) {
    opts = opts || {};
    g.save();
    g.font = `${opts.weight || 700} ${opts.size || 10}px ${opts.font || '"IBM Plex Mono", monospace'}`;
    g.fillStyle = opts.color || '#4f463c';
    g.textAlign = opts.align || 'left';
    g.textBaseline = opts.baseline || 'alphabetic';
    if (opts.rotate) { g.translate(x, y); g.rotate(opts.rotate); x = 0; y = 0; }
    if (opts.alpha != null) g.globalAlpha = opts.alpha;
    g.fillText(str, x, y);
    g.restore();
  }

  function label(g, str, x, y, opts) {
    opts = opts || {};
    const size = opts.size || 9;
    g.save();
    g.font = `700 ${size}px "IBM Plex Mono", monospace`;
    const w = g.measureText(str).width;
    g.fillStyle = opts.bg || 'rgba(231, 220, 196, .9)';
    g.fillRect(x - w / 2 - 5, y - size - 1, w + 10, size + 6);
    g.fillStyle = opts.color || '#5d5145';
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillText(str, x, y + 1);
    g.restore();
  }

  /* ------------------------------------------------------------
     Open / close
     ------------------------------------------------------------ */
  W.open = function () {
    if (open) return;
    const s = state();
    if (!s || s.phase === 'ended') return;
    if (FH.Overlays && FH.Overlays.isOpen && FH.Overlays.isOpen()) FH.Overlays.close();

    lastFocus = document.activeElement;
    open = true;
    regionOpen = false;
    alert = null;
    keys = new Set();
    nearest = null;
    promptKey = '';
    msgTimer = 0;
    baseTick = 0;
    player = { x: 360, y: 716, vx: 0, vy: 0, moving: false, anim: 0, face: 1 };
    cam = { x: 0, y: 400 };
    patrol = { x: -260, speed: 76 + Math.random() * 18, cool: 0 };

    const r = document.getElementById('walk-root');
    if (!r) return;
    r.hidden = false;
    r.innerHTML = buildHTML();
    rootEl = $('.walk', r);
    canvas = $('[data-walk-canvas]', r);
    ctx = canvas ? canvas.getContext('2d') : null;
    refs.stats = $('[data-walk-stats]', r);
    refs.prompt = $('[data-walk-prompt]', r);
    refs.patrol = $('[data-walk-patrol]', r);
    refs.patrolBar = $('[data-walk-patrol-bar]', r);
    refs.msg = $('[data-walk-msg]', r);
    refs.region = $('[data-walk-region]', r);
    refs.zine = $('[data-walk-zine]', r);
    refs.stage = $('[data-walk-stage]', r);

    document.body.classList.add('modal-open');
    bind();
    resizeCanvas();
    buildBackground();
    updateStats();
    updateZine();
    const closeBtn = $('[data-walk-close]', r);
    if (closeBtn) {
      try { closeBtn.focus({ preventScroll: true }); } catch (e) {}
    }
    lastT = performance.now();
    raf = requestAnimationFrame(loop);
    FH.Audio.sfx('select');
  };

  W.close = function () {
    if (!open) return;
    open = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    keys.clear();
    if (onResize) window.removeEventListener('resize', onResize);
    document.removeEventListener('keydown', onKeyDown);
    document.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', clearKeys);
    const r = document.getElementById('walk-root');
    if (r) { r.hidden = true; r.innerHTML = ''; }
    if (!(FH.Overlays && FH.Overlays.isOpen && FH.Overlays.isOpen())) {
      document.body.classList.remove('modal-open');
    }
    if (lastFocus && document.contains(lastFocus)) {
      try { lastFocus.focus({ preventScroll: true }); } catch (e) {}
    }
    lastFocus = null;
    rootEl = null;
    canvas = null;
    ctx = null;
    bgCanvas = null;
  };

  W.isOpen = function () { return open; };

  /* ------------------------------------------------------------
     HTML
     ------------------------------------------------------------ */
  function buildHTML() {
    const s = state();
    return `
      <div class="walk" data-walk-modal>
      <div class="walk__scrim" data-walk-scrim></div>
      <div class="walk__panel" role="dialog" aria-modal="true" aria-labelledby="walk-title">
        <header class="walk__bar">
          <div class="walk__brand">
            <span class="walk__kicker">Optional · no errand cost</span>
            <h2 id="walk-title">Walk Leeds <span>Week ${s.week} of ${FH.CONFIG.MAX_WEEKS}</span></h2>
          </div>
          <div class="walk__stats" data-walk-stats></div>
          <div class="walk__actions">
            <button class="walk__btn" type="button" data-walk-region-open aria-label="Open the regional map">
              <span>Regional map</span><kbd>M</kbd>
            </button>
            <button class="walk__close" type="button" data-walk-close aria-label="Leave the walkabout">×</button>
          </div>
        </header>
        <div class="walk__stage" data-walk-stage>
          <canvas class="walk__canvas" data-walk-canvas aria-label="Top-down view of Leeds around Stadium Drive. Walk with WASD or the arrow keys, press E to approach a landmark, M for the regional map."></canvas>
          <div class="walk__badge">LEEDS INDUSTRIAL DISTRICT · 6515 STADIUM DR · <b>YOU ARE HERE</b></div>
          <div class="walk__patrol" data-walk-patrol aria-live="assertive">
            <span class="walk__patrol-kicker">Patrol on Stadium Dr</span>
            <b>Stand still. Bow.</b>
            <span class="walk__patrol-help">Press <kbd>X</kbd> to be a normal teenager.</span>
            <div class="walk__patrol-bar"><i data-walk-patrol-bar></i></div>
          </div>
          <div class="walk__msg" data-walk-msg role="status" aria-live="polite"></div>
          <div class="walk__prompt" data-walk-prompt></div>
          <div class="walk__touch" data-walk-touch>
            <div class="walk__dpad" aria-label="Touch controls">
              <button class="u" type="button" data-move="up" aria-label="Walk up">↑</button>
              <button class="l" type="button" data-move="left" aria-label="Walk left">←</button>
              <button class="d" type="button" data-move="down" aria-label="Walk down">↓</button>
              <button class="r" type="button" data-move="right" aria-label="Walk right">→</button>
            </div>
            <button class="walk__touch-act" type="button" data-walk-act aria-label="Approach landmark">KNOCK</button>
          </div>
        </div>
        <footer class="walk__foot">
          <span class="walk__keys">Move <kbd>WASD</kbd>/<kbd>←↑↓→</kbd> · Approach <kbd>E</kbd> · Regional map <kbd>M</kbd> · Leave <kbd>Esc</kbd></span>
          <span>Free-roam · the weekly loop waits</span>
          <span class="walk__zine" data-walk-zine>FLYER SCRAPS 0/3</span>
        </footer>
      </div>
      ${regionHTML()}
      </div>`;
  }

  function regionHTML() {
    return `
      <div class="walk__region" data-walk-region>
        <div class="walk-region" role="dialog" aria-modal="true" aria-labelledby="region-title">
          <header class="walk-region__head">
            <div>
              <span class="walk-region__kicker">The map the assessor uses (badly)</span>
              <h2 id="region-title">Kansas City Region</h2>
            </div>
            <button class="walk-region__close" type="button" data-walk-region-close aria-label="Close the regional map">×</button>
          </header>
          <div class="walk-region__scroll">
            <svg viewBox="0 0 960 540" role="img" aria-label="Stylized regional map of Kansas City showing Leeds east of downtown">
              <defs>
                <pattern id="regionGrid" width="40" height="40" patternUnits="userSpaceOnUse">
                  <path d="M40 0H0V40" fill="none" stroke="#c7b795" stroke-width="1"/>
                </pattern>
              </defs>
              <rect class="region-paper" width="960" height="540"/>
              <rect width="960" height="540" fill="url(#regionGrid)" opacity=".5"/>

              <!-- river -->
              <path class="region-river" d="M-20 118 C 150 52 300 162 470 126 S 770 58 980 140"/>
              <path class="region-river-line" d="M-20 118 C 150 52 300 162 470 126 S 770 58 980 140"/>
              <text class="region-label" x="52" y="82" transform="rotate(-8 52 82)">MISSOURI RIVER</text>

              <!-- state line -->
              <line class="region-state" x1="212" y1="-20" x2="212" y2="560"/>
              <text class="region-label" x="222" y="26">MISSOURI</text>
              <text class="region-label" x="150" y="26" text-anchor="end">KANSAS</text>

              <!-- highways -->
              <path class="region-road-edge" d="M-20 330 C 210 316 410 300 600 286 S 850 316 980 338"/>
              <path class="region-road" d="M-20 330 C 210 316 410 300 600 286 S 850 316 980 338"/>
              <text class="region-label" x="96" y="318" transform="rotate(-2 96 318)">I-70</text>
              <path class="region-road-edge" d="M-20 470 C 230 432 430 380 610 320 S 820 210 980 170"/>
              <path class="region-road" d="M-20 470 C 230 432 430 380 610 320 S 820 210 980 170"/>
              <text class="region-label" x="104" y="452" transform="rotate(-11 104 452)">I-35</text>
              <path class="region-loop" d="M250 120 C 390 40 700 40 820 150 S 880 400 720 470 S 300 500 235 350 S 170 190 250 120z"/>
              <text class="region-label--small" x="668" y="96">I-435</text>

              <!-- downtown grid -->
              <g class="region-grid-street">
                <path d="M480 190 L640 190 M470 220 L650 220 M466 250 L656 250 M470 280 L650 280 M480 310 L640 310 M492 340 L628 340"/>
                <path d="M500 180 L500 350 M525 176 L525 352 M550 174 L550 354 M575 174 L575 354 M600 176 L600 352 M625 180 L625 350"/>
              </g>
              <text class="region-label--big" x="560" y="208" text-anchor="middle">KANSAS CITY</text>
              <text class="region-label--small" x="560" y="222" text-anchor="middle">DOWNTOWN · RIVER MARKET · CROSSROADS</text>

              <!-- neighborhood labels -->
              <text class="region-label" x="548" y="142" text-anchor="middle">RIVER MARKET</text>
              <text class="region-label" x="548" y="300" text-anchor="middle">CROSSROADS</text>
              <text class="region-label" x="548" y="370" text-anchor="middle">18TH &amp; VINE</text>
              <text class="region-label" x="480" y="408" text-anchor="middle">PLAZA</text>
              <text class="region-label" x="470" y="360" text-anchor="middle">WESTPORT</text>
              <text class="region-label" x="655" y="178" text-anchor="middle">NORTHEAST</text>

              <!-- Leeds marker -->
              <line x1="640" y1="272" x2="700" y2="292" stroke="#b02c1e" stroke-width="3" stroke-dasharray="4 5"/>
              <circle class="region-leeds-ring" cx="710" cy="294" r="38">
                <animate attributeName="r" values="34;42;34" dur="2.8s" repeatCount="indefinite"/>
                <animate attributeName="opacity" values=".55;.2;.55" dur="2.8s" repeatCount="indefinite"/>
              </circle>
              <circle class="region-leeds" cx="710" cy="294" r="17"/>
              <path class="region-pin" d="M710 254 c -11 0 -19 8 -19 18 c 0 13 19 30 19 30 s 19 -17 19 -30 c 0 -10 -8 -18 -19 -18z"/>
              <circle cx="710" cy="272" r="5" fill="#f4eee0"/>
              <text class="region-you" x="710" y="244" text-anchor="middle">YOU ARE HERE</text>
              <text class="region-label--big" x="710" y="330" text-anchor="middle" fill="#b02c1e">LEEDS</text>
              <text class="region-label--small" x="710" y="344" text-anchor="middle">INDUSTRIAL DISTRICT · 6515 STADIUM DR</text>
              <text class="region-label" x="710" y="398" text-anchor="middle">RAIL SPUR · CEMETERY · TB RUINS</text>

              <text class="region-label" x="856" y="438" text-anchor="middle">INDEPENDENCE</text>
              <text class="region-label" x="828" y="368" text-anchor="middle">RAYTOWN</text>
              <text class="region-label" x="304" y="382" text-anchor="middle">KANSAS CITY, KS</text>
              <text class="region-label" x="330" y="470" text-anchor="middle">OLATHE</text>

              <!-- compass -->
              <g transform="translate(892 70)">
                <circle r="24" fill="#efe5d1" stroke="#1b1714" stroke-width="2"/>
                <path d="M0 -16 L7 4 L0 -1 L-7 4z" fill="#e0472f"/>
                <text y="19" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="9" font-weight="700" fill="#1b1714">N</text>
              </g>

              <!-- scale + legend -->
              <g transform="translate(40 488)">
                <line x1="0" y1="0" x2="120" y2="0" stroke="#1b1714" stroke-width="4"/>
                <line x1="0" y1="-6" x2="0" y2="6" stroke="#1b1714" stroke-width="3"/>
                <line x1="60" y1="-4" x2="60" y2="4" stroke="#1b1714" stroke-width="2"/>
                <line x1="120" y1="-6" x2="120" y2="6" stroke="#1b1714" stroke-width="3"/>
                <text class="region-label--small" x="0" y="20">0</text>
                <text class="region-label--small" x="54" y="20">2 MI</text>
                <text class="region-label--small" x="108" y="20">4 MI</text>
              </g>
              <text class="region-label--small" x="40" y="526">NOT TO SCALE (LIKE THE RENT)</text>
              <g transform="translate(760 480)">
                <circle cx="0" cy="0" r="7" fill="#e0472f" stroke="#1b1714" stroke-width="2"/>
                <text class="region-label--small" x="13" y="3">YOU</text>
                <rect x="54" y="-6" width="12" height="12" fill="#d3c4a8" stroke="#8b7a63" stroke-width="1.5"/>
                <text class="region-label--small" x="72" y="3">VENUE</text>
                <line x1="122" y1="0" x2="140" y2="0" stroke="#b02c1e" stroke-width="2" stroke-dasharray="5 4"/>
                <text class="region-label--small" x="146" y="3">STATE LINE</text>
              </g>
            </svg>
          </div>
          <div class="walk-region__note">
            <p><b>Leeds is in east Kansas City,</b> around Stadium Drive. The real venues are at <b>6515 Stadium Dr (Farewell)</b> and <b>6523 Stadium Dr (Howdy)</b>. <br><br>Per KC Star/KCUR reporting: the 2023 reassessment spiked values (Farewell $56k→~$700k, Howdy $106k→$450k+), an appeal cut the combined value to $301,460 but taxes still roughly doubled, and Missouri’s State Tax Commission ordered a 15% cap for 2023; Jackson County sued and lost. In Nov. 2026 the county/state settlement provided credits on 2026–2028 tax bills and set the assessor to become elected in 2028.</p>
            <div class="walk-region__stamp">YOU CAN LEAVE<br>THE STATE<br>BUT NOT THE<br>NEIGHBORHOOD</div>
          </div>
        </div>
      </div>`;
  }

  function statsHTML() {
    const s = state();
    return `
      <span class="walk__stat"><b>${money(s.cash)}</b> cash</span>
      <span class="walk__stat"><b>${s.coffee}</b> cups</span>
      <span class="walk__stat"><b>${s.rep}★</b> rep</span>
      <span class="walk__stat walk__stat--attn"><b>${s.attention}/${FH.CONFIG.ATTENTION_MAX}</b> attention</span>
      <span class="walk__stat"><b>${s.stamina}</b> stamina</span>`;
  }

  function updateStats() {
    if (!refs.stats) return;
    const s = state();
    if (!s) return;
    refs.stats.innerHTML = statsHTML();
  }

  function updateZine() {
    if (!refs.zine) return;
    const s = state();
    const got = s && s.walkScraps ? Object.keys(s.walkScraps).length : 0;
    refs.zine.textContent = `FLYER SCRAPS ${got}/${SCRAPS.length}`;
    refs.zine.classList.toggle('is-complete', got >= SCRAPS.length);
  }

  /* ------------------------------------------------------------
     Input
     ------------------------------------------------------------ */
  function bind() {
    rootEl.addEventListener('click', onClick);
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearKeys);
    onResize = () => resizeCanvas();
    window.addEventListener('resize', onResize);

    rootEl.querySelectorAll('[data-move]').forEach((btn) => {
      const dir = btn.dataset.move;
      const down = (e) => {
        e.preventDefault();
        keys.add(dir);
        btn.classList.add('is-down');
      };
      const up = () => {
        keys.delete(dir);
        btn.classList.remove('is-down');
      };
      btn.addEventListener('pointerdown', down);
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointercancel', up);
      btn.addEventListener('pointerleave', up);
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
    });
  }

  function clearKeys() {
    keys.clear();
    if (rootEl) rootEl.querySelectorAll('[data-move].is-down').forEach((b) => b.classList.remove('is-down'));
  }

  function onClick(e) {
    const t = e.target;
    if (t.closest('[data-walk-close]') || t.closest('[data-walk-scrim]')) {
      W.close();
      return;
    }
    if (t.closest('[data-walk-region-open]')) {
      setRegion(true);
      return;
    }
    if (t.closest('[data-walk-region-close]')) {
      setRegion(false);
      return;
    }
    if (t.closest('[data-walk-act]')) {
      interact();
      return;
    }
  }

  function onKeyDown(e) {
    if (!open) return;
    const k = e.key;
    if (regionOpen) {
      if (k === 'Escape' || k === 'm' || k === 'M') {
        e.preventDefault();
        setRegion(false);
      }
      return;
    }
    if (k === 'Escape') {
      e.preventDefault();
      W.close();
      return;
    }
    if (k === 'm' || k === 'M') {
      e.preventDefault();
      setRegion(true);
      return;
    }
    const active = document.activeElement;
    const onButton = active && active.tagName === 'BUTTON';
    if (k === 'e' || k === 'E' || ((k === 'Enter' || k === ' ') && !onButton)) {
      e.preventDefault();
      interact();
      return;
    }
    if (k === 'x' || k === 'X') {
      if (alert) {
        e.preventDefault();
        resolveAlert(true);
      }
      return;
    }
    const dir = {
      ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
      w: 'up', a: 'left', s: 'down', d: 'right',
      W: 'up', A: 'left', S: 'down', D: 'right',
    }[k];
    if (dir) {
      e.preventDefault();
      keys.add(dir);
    }
  }

  function onKeyUp(e) {
    if (!open) return;
    const dir = {
      ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
      w: 'up', a: 'left', s: 'down', d: 'right',
      W: 'up', A: 'left', S: 'down', D: 'right',
    }[e.key];
    if (dir) keys.delete(dir);
  }

  function setRegion(on) {
    if (!refs.region) return;
    regionOpen = !!on;
    refs.region.classList.toggle('is-open', regionOpen);
    keys.clear();
    if (regionOpen) {
      FH.Audio.sfx('click');
      const btn = $('[data-walk-region-close]', refs.region);
      if (btn) { try { btn.focus({ preventScroll: true }); } catch (e) {} }
    } else {
      const btn = $('[data-walk-region-open]', rootEl);
      if (btn) { try { btn.focus({ preventScroll: true }); } catch (e) {} }
    }
  }

  /* ------------------------------------------------------------
     Simulation
     ------------------------------------------------------------ */
  function movePlayer(dx, dy) {
    const nx = clamp(player.x + dx, 20, WORLD.w - 20);
    if (!collides(nx, player.y)) player.x = nx;
    const ny = clamp(player.y + dy, 20, WORLD.h - 20);
    if (!collides(player.x, ny)) player.y = ny;
  }

  function collides(x, y) {
    const r = 9;
    for (const b of BUILDINGS) {
      if (circleRect(x, y, r, b)) return true;
    }
    // Cemetery fence: top (with gate), sides, bottom.
    const gateOpen = cemeteryGateOpen();
    const fences = [
      [1000, 720, 92, 8], [1160, 720, 100, 8],
      [1000, 728, 8, 212], [1252, 728, 8, 212],
      [1000, 932, 260, 8],
    ];
    if (!gateOpen) fences.push([1092, 720, 68, 8]);
    for (const f of fences) {
      if (circleRect(x, y, r, { x: f[0], y: f[1], w: f[2], h: f[3] })) return true;
    }
    return false;
  }

  function circleRect(cx, cy, r, b) {
    const nx = clamp(cx, b.x, b.x + b.w);
    const ny = clamp(cy, b.y, b.y + b.h);
    const dx = cx - nx, dy = cy - ny;
    return dx * dx + dy * dy < r * r;
  }

  function cemeteryGateOpen() {
    const s = state();
    if (!s) return false;
    return !!(s.flags.cemeteryShow || s.rep >= 15);
  }

  function update(dt) {
    if (regionOpen) return;
    if (alert) {
      alert.t -= dt;
      if (refs.patrolBar) refs.patrolBar.style.width = clamp(alert.t / alert.max, 0, 1) * 100 + '%';
      if (alert.t <= 0) resolveAlert(false);
      return;
    }

    let dx = 0, dy = 0;
    if (keys.has('left')) dx -= 1;
    if (keys.has('right')) dx += 1;
    if (keys.has('up')) dy -= 1;
    if (keys.has('down')) dy += 1;
    if (dx || dy) {
      const len = Math.hypot(dx, dy) || 1;
      dx = (dx / len) * PLAYER_SPEED * dt;
      dy = (dy / len) * PLAYER_SPEED * dt;
      player.moving = true;
      player.anim += dt * 1.25;
      if (Math.abs(dx) > 0.01) player.face = dx < 0 ? -1 : 1;
      movePlayer(dx, dy);
    } else {
      player.moving = false;
    }

    // Camera
    const tx = clamp(player.x - view.w / 2, 0, Math.max(0, WORLD.w - view.w));
    const ty = clamp(player.y - view.h / 2, 0, Math.max(0, WORLD.h - view.h));
    const follow = Math.min(1, dt * 7);
    cam.x += (tx - cam.x) * follow;
    cam.y += (ty - cam.y) * follow;

    // Patrol
    patrol.cool = Math.max(0, patrol.cool - dt);
    patrol.x += patrol.speed * dt;
    if (patrol.x > WORLD.w + 260) {
      patrol.x = -260;
      patrol.speed = 72 + Math.random() * 26;
    }
    if (patrol.cool <= 0 && onRoad() && Math.abs(player.x - patrol.x) < 94) startAlert();

    // Flyer scraps
    const s = state();
    if (s) {
      for (const sc of SCRAPS) {
        if (s.walkScraps && s.walkScraps[sc.id]) continue;
        if (Math.hypot(player.x - sc.x, player.y - sc.y) < 25) collectScrap(sc);
      }
    }

    nearest = findNearest();
    updatePrompt(nearest);

    if (msgTimer > 0) {
      msgTimer -= dt;
      if (msgTimer <= 0 && refs.msg) refs.msg.classList.remove('is-open');
    }
  }

  function onRoad() {
    return player.y > ROAD.y - 6 && player.y < ROAD.y + ROAD.h + 8;
  }

  function findNearest() {
    let best = null;
    let bd = Infinity;
    for (const sp of SPOTS) {
      const d = Math.hypot(player.x - sp.x, player.y - sp.y);
      if (d < sp.r && d < bd) { bd = d; best = sp; }
    }
    return best;
  }

  function spotStatus(sp) {
    const s = state();
    if (sp.id === 'base') {
      return { ready: true, note: 'The urn ticks. The roof drips in 4/4. Howdy is somewhere in the back.', action: 'CHECK IN', kind: 'base' };
    }
    const loc = locById(sp.id);
    if (!loc) return { ready: false, note: 'Nothing here but weeds.', action: 'LOOK', kind: 'locked' };
    const locked = locLocked(loc);
    if (locked) return { ready: false, note: locked, action: 'TRY IT', kind: 'locked' };
    if (s.flags[SUCCESS_FLAGS[sp.id]]) {
      return { ready: false, note: `Already sorted: ${loc.reward}`, action: 'VISIT', kind: 'done' };
    }
    if (s.errandLog && s.errandLog[sp.id] === s.week) {
      return { ready: false, note: 'You already stopped here this week.', action: 'VISIT', kind: 'done' };
    }
    if (s.errandUsed) {
      return { ready: false, note: 'This week’s errand is used. Come back next week.', action: 'VISIT', kind: 'done' };
    }
    return { ready: true, note: `Errand available · ${loc.reward}`, action: 'KNOCK', kind: 'ready' };
  }

  function updatePrompt(sp) {
    if (!refs.prompt) return;
    if (!sp) {
      if (promptKey) {
        promptKey = '';
        refs.prompt.classList.remove('is-open');
        refs.prompt.innerHTML = '';
      }
      return;
    }
    const st = spotStatus(sp);
    const key = [sp.id, st.ready, st.kind, st.note].join('|');
    if (key === promptKey) return;
    promptKey = key;
    refs.prompt.innerHTML = `
      <div class="walk__prompt-main">
        <span class="walk__prompt-tag">${sp.tag}</span>
        <b>${sp.name}</b>
        <span class="walk__prompt-note">${st.note}</span>
      </div>
      <button class="walk__act ${st.kind === 'locked' ? 'is-locked' : st.kind === 'done' ? 'is-done' : ''}" type="button" data-walk-act>
        <kbd>E</kbd> ${st.action}
      </button>`;
    refs.prompt.classList.add('is-open');
  }

  function interact() {
    if (!open || regionOpen) return;
    if (alert) return;
    const sp = nearest || findNearest();
    if (!sp) return;
    const st = spotStatus(sp);
    if (!st.ready) {
      showMsg(`<b>${sp.name}</b><p>${st.note}</p>`, 3.4);
      FH.Audio.sfx(sp.id === 'base' ? 'click' : 'fail');
      return;
    }
    if (sp.id === 'base') {
      showMsg(`<b>Farewell / Howdy · 6515 Stadium Dr</b><p>${baseLine()}</p>`, 4.4);
      FH.Audio.sfx('howdy');
      return;
    }
    FH.Audio.sfx('select');
    W.close();
    if (FH.Overlays) FH.Overlays.openMap(sp.id);
  }

  function baseLine() {
    const s = state();
    const lines = [
      'The urn is warm. The toilet is not. The show must go on.',
      `Howdy is ${s.flags.rose ? 'holding his rose like a diploma' : 'asking, politely, for his rose'}. There are ${s.coffee} cups left.`,
      `Cash ${money(s.cash)}. Tax bill $400. The math has a sense of humor.`,
      `Heat ${s.attention}/${FH.CONFIG.ATTENTION_MAX}. The assessor’s portrait is crooked. Leave it crooked.`,
      `Week ${s.week}. The roof has a rhythm section. The breaker has opinions.`,
    ];
    const out = lines[baseTick % lines.length];
    baseTick++;
    return out;
  }

  function showMsg(html, seconds) {
    if (!refs.msg) return;
    refs.msg.innerHTML = html;
    refs.msg.classList.add('is-open');
    msgTimer = seconds || 3.5;
  }

  function collectScrap(sc) {
    const s = state();
    if (!s) return;
    s.walkScraps = s.walkScraps || {};
    if (s.walkScraps[sc.id]) return;
    s.walkScraps[sc.id] = true;
    FH.Audio.sfx('tear');
    showMsg(`<b>${sc.title}</b><p>${sc.text}</p>`, 4.8);
    updateZine();
    if (Object.keys(s.walkScraps).length >= SCRAPS.length && !s.walkRep) {
      s.walkRep = true;
      FH.Game.addRep(1);
      FH.Game.toast('Leeds zine complete — +1★ Community Reputation.', 'good', '📎');
      FH.Audio.sfx('success');
      showMsg('<b>The Leeds zine is complete</b><p>Three scraps, one staple, +1★ Community Reputation. You tape it to the wall where the health inspector can’t miss it.</p>', 5.5);
    }
    if (FH.Game.save) FH.Game.save();
    if (FH.Game.updateHUD) FH.Game.updateHUD();
    updateStats();
  }

  function startAlert() {
    if (alert) return;
    alert = { t: 2.8, max: 2.8 };
    keys.clear();
    if (refs.patrol) refs.patrol.classList.add('is-open');
    if (refs.patrolBar) refs.patrolBar.style.width = '100%';
    if (refs.prompt) {
      promptKey = '';
      refs.prompt.classList.remove('is-open');
    }
    FH.Audio.sfx('gavel');
  }

  function resolveAlert(ok) {
    if (!alert) return;
    alert = null;
    patrol.cool = 6;
    patrol.x += 230;
    if (refs.patrol) refs.patrol.classList.remove('is-open');
    if (ok) {
      FH.Audio.sfx('success');
      showMsg('<b>Normal teenager</b><p>You bow. The patrol sees a kid with a tote bag and a haircut. It drives on. No names, no paperwork, no problem.</p>', 3.6);
    } else {
      FH.Audio.sfx('gavel');
      showMsg('<b>The patrol slows</b><p>They write down the address. They do not get out of the car. The paperwork is a threat, not a plan.</p>', 4);
    }
    nearest = findNearest();
    updatePrompt(nearest);
  }

  /* ------------------------------------------------------------
     Canvas sizing + loop
     ------------------------------------------------------------ */
  function resizeCanvas() {
    if (!canvas || !open) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const aspect = rect.width / rect.height;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    if (rect.width < 620) {
      view.w = 620;
      view.h = view.w / aspect;
      if (view.h > WORLD.h) { view.h = WORLD.h; view.w = view.h * aspect; }
    } else {
      view.w = VIEW_MAX.w;
      view.h = view.w / aspect;
      if (view.h > WORLD.h) { view.h = WORLD.h; view.w = view.h * aspect; }
    }
    if (player) {
      cam.x = clamp(player.x - view.w / 2, 0, Math.max(0, WORLD.w - view.w));
      cam.y = clamp(player.y - view.h / 2, 0, Math.max(0, WORLD.h - view.h));
    }
  }

  function loop(ts) {
    if (!open) return;
    const dt = clamp((ts - lastT) / 1000, 0, 0.1);
    lastT = ts;
    update(dt);
    draw(ts / 1000);
    raf = requestAnimationFrame(loop);
  }

  function buildBackground() {
    bgCanvas = document.createElement('canvas');
    bgCanvas.width = WORLD.w * BG_SCALE;
    bgCanvas.height = WORLD.h * BG_SCALE;
    const g = bgCanvas.getContext('2d');
    if (!g) { bgCanvas = null; return; }
    g.setTransform(BG_SCALE, 0, 0, BG_SCALE, 0, 0);
    drawWorld(g, 0);
  }

  function draw(t) {
    if (!ctx || !canvas) return;
    const sx = canvas.width / view.w;
    const sy = canvas.height / view.h;
    ctx.setTransform(sx, 0, 0, sy, 0, 0);
    ctx.clearRect(0, 0, view.w, view.h);
    if (bgCanvas) {
      ctx.drawImage(
        bgCanvas,
        cam.x * BG_SCALE, cam.y * BG_SCALE, view.w * BG_SCALE, view.h * BG_SCALE,
        0, 0, view.w, view.h
      );
    } else {
      ctx.fillStyle = '#e7dcc4';
      ctx.fillRect(0, 0, view.w, view.h);
    }
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    drawSpotRings(ctx, t);
    drawScraps(ctx, t);
    drawPatrol(ctx, t);
    drawPlayer(ctx, t);
    ctx.restore();

    const grd = ctx.createRadialGradient(view.w / 2, view.h / 2, Math.min(view.w, view.h) * 0.32, view.w / 2, view.h / 2, Math.max(view.w, view.h) * 0.74);
    grd.addColorStop(0, 'rgba(0,0,0,0)');
    grd.addColorStop(1, 'rgba(19,17,15,.3)');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, view.w, view.h);
  }

  /* ------------------------------------------------------------
     World painting
     ------------------------------------------------------------ */
  function drawWorld(g, t) {
    g.fillStyle = '#e7dcc4';
    g.fillRect(0, 0, WORLD.w, WORLD.h);

    // Survey grid
    g.strokeStyle = 'rgba(150, 130, 100, .13)';
    g.lineWidth = 1;
    g.beginPath();
    for (let x = 0; x <= WORLD.w; x += 40) { g.moveTo(x, 0); g.lineTo(x, WORLD.h); }
    for (let y = 0; y <= WORLD.h; y += 40) { g.moveTo(0, y); g.lineTo(WORLD.w, y); }
    g.stroke();

    // Dirt wash
    g.fillStyle = '#ddcfb1';
    g.beginPath(); g.ellipse(780, 850, 320, 150, 0, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(1180, 520, 240, 120, 0, 0, TAU); g.fill();

    // Fields
    g.fillStyle = '#d6d0a6';
    g.fillRect(58, 62, 606, 306);
    g.strokeStyle = '#b6a583';
    g.lineWidth = 1.5;
    g.strokeRect(58, 62, 606, 306);
    g.strokeStyle = 'rgba(142, 157, 131, .55)';
    for (let y = 84; y < 360; y += 26) {
      g.beginPath();
      for (let x = 70; x < 654; x += 34) {
        g.moveTo(x, y);
        g.lineTo(x + 18, y - 12);
        g.lineTo(x + 18, y + 12);
        g.closePath();
      }
      g.stroke();
    }
    label(g, 'OLD FLOWER FIELDS', 576, 388, { size: 8 });

    // Creek on the far east
    g.strokeStyle = '#8fb5b0';
    g.lineWidth = 12;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(1600, 990);
    g.bezierCurveTo(1540, 900, 1600, 800, 1566, 700);
    g.bezierCurveTo(1536, 610, 1588, 540, 1580, 470);
    g.stroke();
    g.strokeStyle = 'rgba(255, 250, 240, .5)';
    g.lineWidth = 2;
    g.setLineDash([8, 18]);
    g.stroke();
    g.setLineDash([]);

    // Grass tufts
    g.lineWidth = 1.4;
    for (const q of TUFTS) {
      g.strokeStyle = `rgba(93, 122, 75, ${q.a})`;
      g.beginPath();
      g.moveTo(q.x, q.y);
      g.lineTo(q.x - 2, q.y - q.s);
      g.moveTo(q.x, q.y);
      g.lineTo(q.x + 1.5, q.y - q.s * 0.8);
      g.stroke();
    }

    // Rail spur
    drawRail(g);

    // Roads
    drawRoad(g, ROAD2, '37TH ST (OLD ROUTE 56)', 420);
    drawRoad(g, ROAD, 'STADIUM DR · 6515', 770);

    // Buildings + set dressing
    drawWaterTower(g, 690, 156);
    drawBase(g, t);
    drawFlower(g, t);
    drawCemetery(g, t);
    drawRollerdog(g, t);
    drawRuins(g, t);

    // Trees
    const trees = [
      [78, 420, 1.1], [82, 690, 1], [470, 94, .9], [588, 700, 1.05],
      [930, 320, .9], [950, 760, 1.1], [1288, 108, 1], [1468, 108, .9],
      [1300, 980, 1], [1540, 900, 1.05], [96, 980, .95], [420, 986, .9],
      [1010, 220, .85], [1200, 640, .8],
    ];
    for (const tr of trees) drawTree(g, tr[0], tr[1], tr[2]);

    // Telephone poles along 37th
    drawPoles(g);
    label(g, '37TH ST. POLE', 830, 518, { size: 8, color: '#77694f' });

    // Landmark labels
    label(g, 'LEEDS CEMETERY · 1910–1934', 1126, 974, { size: 8 });
    label(g, 'ROLLERDOG OLD SITE', 1345, 350, { size: 8 });
    label(g, 'OLD TB HOSPITAL RUINS', 1510, 706, { size: 8, color: '#6e5d48' });

    // Graffiti + set dressing
    text(g, 'NO JERKS', 210, 950, { size: 15, font: '"League Gothic", Impact, sans-serif', color: 'rgba(224, 71, 47, .72)', rotate: -0.06 });
    text(g, 'ALL AGES', 400, 895, { size: 9, color: 'rgba(244, 238, 224, .55)', rotate: Math.PI / 2, align: 'center' });

    // Loose paper texture
    for (const d of DOTS) {
      g.fillStyle = `rgba(90, 75, 55, ${d.a})`;
      g.beginPath();
      g.arc(d.x, d.y, d.r, 0, TAU);
      g.fill();
    }
  }

  function drawRoad(g, road, name, labelX) {
    g.fillStyle = '#bfae8c';
    g.fillRect(0, road.y - 3, WORLD.w, road.h + 6);
    g.fillStyle = '#c9b896';
    g.fillRect(0, road.y, WORLD.w, road.h);
    g.strokeStyle = 'rgba(247, 239, 221, .95)';
    g.lineWidth = 4;
    g.setLineDash([22, 20]);
    g.beginPath();
    g.moveTo(0, road.y + road.h / 2);
    g.lineTo(WORLD.w, road.y + road.h / 2);
    g.stroke();
    g.setLineDash([]);
    g.strokeStyle = 'rgba(94, 80, 65, .35)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(0, road.y + 2); g.lineTo(WORLD.w, road.y + 2);
    g.moveTo(0, road.y + road.h - 2); g.lineTo(WORLD.w, road.y + road.h - 2);
    g.stroke();
    text(g, name, labelX, road.y + road.h / 2 + 4, { size: 10, color: '#5e5041', align: 'center' });
  }

  function drawRail(g) {
    const a = { x: -60, y: 1000 };
    const b = { x: 1660, y: 108 };
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    const ux = dx / len, uy = dy / len;
    const nx = -uy, ny = ux;
    // ties
    g.fillStyle = 'rgba(60, 44, 34, .65)';
    for (let d = 0; d < len; d += 26) {
      const x = a.x + ux * d, y = a.y + uy * d;
      g.save();
      g.translate(x, y);
      g.rotate(Math.atan2(dy, dx));
      g.fillRect(-2, -17, 4, 34);
      g.restore();
    }
    // rails
    g.strokeStyle = '#5d5145';
    g.lineWidth = 3;
    for (const side of [-10, 10]) {
      g.beginPath();
      g.moveTo(a.x + nx * side, a.y + ny * side);
      g.lineTo(b.x + nx * side, b.y + ny * side);
      g.stroke();
    }
    g.strokeStyle = 'rgba(231, 220, 196, .75)';
    g.lineWidth = 1;
    g.setLineDash([2, 10]);
    for (const side of [-10, 10]) {
      g.beginPath();
      g.moveTo(a.x + nx * side, a.y + ny * side);
      g.lineTo(b.x + nx * side, b.y + ny * side);
      g.stroke();
    }
    g.setLineDash([]);
  }

  function drawBase(g, t) {
    const b = BUILDINGS[0];
    g.fillStyle = 'rgba(27, 23, 20, .25)';
    g.fillRect(b.x + 12, b.y + 14, b.w, b.h);
    g.fillStyle = '#2a2420';
    g.fillRect(b.x, b.y, b.w, b.h);
    g.fillStyle = '#3a302a';
    g.fillRect(b.x + 8, b.y + 8, b.w - 16, b.h - 16);
    g.strokeStyle = 'rgba(244, 238, 224, .13)';
    g.lineWidth = 2;
    for (let x = b.x + 18; x < b.x + b.w; x += 28) {
      g.beginPath(); g.moveTo(x, b.y + 12); g.lineTo(x, b.y + b.h - 12); g.stroke();
    }
    // Sign
    g.fillStyle = '#f4eee0';
    g.fillRect(b.x + 18, b.y + 48, 240, 52);
    g.strokeStyle = '#1b1714';
    g.lineWidth = 3;
    g.strokeRect(b.x + 18, b.y + 48, 240, 52);
    text(g, 'FAREWELL', b.x + 28, b.y + 76, { size: 25, font: '"League Gothic", Impact, sans-serif', color: '#1b1714', weight: 400 });
    text(g, '/ HOWDY', b.x + 148, b.y + 76, { size: 25, font: '"League Gothic", Impact, sans-serif', color: '#b02c1e', weight: 400 });
    text(g, '6515 STADIUM DR · ALL AGES · DIY', b.x + 28, b.y + 92, { size: 7.5, color: '#5d5145' });

    // Windows with warm light
    const wy = b.y + 120;
    for (const wx of [b.x + 38, b.x + 92, b.x + 250]) {
      g.fillStyle = t % 7 > 6.6 ? '#6b4c2a' : '#e8b45a';
      g.fillRect(wx, wy, 30, 38);
      g.strokeStyle = '#1b1714';
      g.lineWidth = 2;
      g.strokeRect(wx, wy, 30, 38);
      g.beginPath();
      g.moveTo(wx + 15, wy); g.lineTo(wx + 15, wy + 38);
      g.stroke();
    }
    // Howdy silhouette in the middle window
    g.fillStyle = 'rgba(27, 23, 20, .82)';
    g.beginPath(); g.arc(b.x + 107, wy + 18, 8, 0, TAU); g.fill();
    g.fillRect(b.x + 100, wy + 26, 14, 12);
    g.fillStyle = 'rgba(224, 71, 47, .75)';
    g.beginPath(); g.arc(b.x + 107, wy + 17, 4, 0, TAU); g.fill();

    // Door + awning
    g.fillStyle = '#e0472f';
    g.fillRect(300, b.y - 12, 66, 14);
    g.fillStyle = '#b02c1e';
    for (let x = 300; x < 366; x += 11) g.fillRect(x, b.y - 12, 6, 14);
    g.fillStyle = '#171315';
    g.fillRect(315, b.y, 36, 44);
    g.fillStyle = '#f2c14e';
    g.fillRect(345, b.y + 20, 3, 3);
    // Sandwich board on the sidewalk
    g.save();
    g.translate(268, 735);
    g.rotate(-0.06);
    g.fillStyle = '#f4eee0';
    g.fillRect(-18, -14, 36, 30);
    g.strokeStyle = '#1b1714';
    g.lineWidth = 2;
    g.strokeRect(-18, -14, 36, 30);
    text(g, 'SHOW', 0, -3, { size: 8, align: 'center', color: '#b02c1e' });
    text(g, 'TONITE', 0, 8, { size: 7, align: 'center' });
    g.restore();
    // Dumpster
    g.fillStyle = '#2f4a3a';
    g.fillRect(464, 846, 48, 30);
    g.strokeStyle = '#1b1714';
    g.lineWidth = 2;
    g.strokeRect(464, 846, 48, 30);
    g.fillStyle = '#171315';
    g.fillRect(464, 843, 48, 5);
    text(g, 'TRASH', 488, 866, { size: 6, align: 'center', color: '#c9d3bd' });
  }

  function drawFlower(g, t) {
    const b = BUILDINGS[1];
    g.fillStyle = 'rgba(27, 23, 20, .16)';
    g.fillRect(b.x + 8, b.y + 10, b.w, b.h);
    // Glasshouse blocks
    g.fillStyle = 'rgba(150, 180, 145, .38)';
    g.fillRect(b.x, b.y, b.w, b.h);
    g.strokeStyle = '#7d8f72';
    g.lineWidth = 2;
    g.strokeRect(b.x, b.y, b.w, b.h);
    for (let x = b.x + 25; x < b.x + b.w; x += 25) {
      g.beginPath(); g.moveTo(x, b.y); g.lineTo(x, b.y + b.h); g.stroke();
    }
    for (let y = b.y + 24; y < b.y + b.h; y += 24) {
      g.beginPath(); g.moveTo(b.x, y); g.lineTo(b.x + b.w, y); g.stroke();
    }
    g.strokeStyle = 'rgba(255, 250, 240, .65)';
    g.lineWidth = 1;
    for (let x = b.x + 12; x < b.x + b.w; x += 25) {
      g.beginPath(); g.moveTo(x, b.y + 4); g.lineTo(x + 20, b.y + b.h - 4); g.stroke();
    }
    // Fog
    g.fillStyle = 'rgba(244, 238, 224, .18)';
    g.beginPath(); g.ellipse(b.x + 90, b.y + 90, 74, 42, .3, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(b.x + 190, b.y + 120, 58, 30, -.2, 0, TAU); g.fill();
    // Feral roses
    for (let i = 0; i < 18; i++) {
      const rx = b.x + 18 + ((i * 37) % (b.w - 36));
      const ry = b.y + 20 + ((i * 53) % (b.h - 40));
      g.fillStyle = i % 3 ? 'rgba(176, 44, 30, .7)' : 'rgba(233, 124, 157, .72)';
      g.beginPath(); g.arc(rx, ry, 3.2, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(57, 112, 67, .6)';
      g.lineWidth = 1;
      g.beginPath(); g.moveTo(rx, ry); g.lineTo(rx + 2, ry + 7); g.stroke();
    }
    // Florist ghost
    g.save();
    g.globalAlpha = .28 + Math.sin(t * 1.4) * .08;
    g.fillStyle = '#f7f2e7';
    g.beginPath(); g.arc(b.x + 92, b.y + 100, 10, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(b.x + 76, b.y + 138); g.quadraticCurveTo(b.x + 92, b.y + 106, b.x + 108, b.y + 138); g.fill();
    g.restore();
    // Drummer outside
    g.save();
    g.translate(402, 352);
    g.fillStyle = 'rgba(27, 23, 20, .35)';
    g.beginPath(); g.ellipse(0, 15, 14, 5, 0, 0, TAU); g.fill();
    g.fillStyle = '#1b1714';
    g.beginPath(); g.arc(0, -6, 7, 0, TAU); g.fill();
    g.fillRect(-7, 1, 14, 15);
    g.strokeStyle = '#6b5a3f';
    g.lineWidth = 2;
    g.beginPath(); g.arc(-13, 6, 7, 0, TAU); g.stroke();
    g.beginPath(); g.arc(13, 6, 7, 0, TAU); g.stroke();
    g.restore();
    label(g, 'RENICK’S', b.x + 90, b.y + 54, { size: 9, bg: 'rgba(244, 238, 224, .82)' });
    label(g, 'FLOWER ROOM', b.x + 90, b.y + 67, { size: 7, bg: 'rgba(244, 238, 224, .82)' });
  }

  function drawCemetery(g) {
    g.fillStyle = '#cfd5b5';
    g.fillRect(1000, 720, 260, 220);
    g.strokeStyle = 'rgba(125, 138, 104, .6)';
    g.lineWidth = 1;
    for (let x = 1010; x < 1260; x += 14) {
      g.beginPath(); g.moveTo(x, 722); g.lineTo(x, 938); g.stroke();
    }
    // Fence
    g.strokeStyle = '#6f675f';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(1000, 724); g.lineTo(1092, 724);
    g.moveTo(1160, 724); g.lineTo(1260, 724);
    g.moveTo(1004, 724); g.lineTo(1004, 940);
    g.moveTo(1256, 724); g.lineTo(1256, 940);
    g.moveTo(1000, 936); g.lineTo(1260, 936);
    g.stroke();
    for (let x = 1000; x <= 1260; x += 20) {
      g.beginPath(); g.moveTo(x, 722); g.lineTo(x, 728); g.stroke();
      g.beginPath(); g.moveTo(x, 932); g.lineTo(x, 940); g.stroke();
    }
    // Gate posts + sign
    g.fillStyle = '#5d5145';
    g.fillRect(1088, 714, 6, 24);
    g.fillRect(1162, 714, 6, 24);
    g.fillStyle = '#f4eee0';
    g.fillRect(1082, 700, 92, 16);
    g.strokeStyle = '#1b1714';
    g.lineWidth = 1.5;
    g.strokeRect(1082, 700, 92, 16);
    text(g, 'LEEDS CEMETERY', 1128, 711, { size: 6.5, align: 'center', color: '#1b1714' });
    // Chain if locked
    if (!cemeteryGateOpen()) {
      g.strokeStyle = 'rgba(80, 66, 50, .92)';
      g.lineWidth = 3;
      g.setLineDash([5, 3]);
      g.beginPath(); g.moveTo(1093, 730); g.lineTo(1163, 730); g.stroke();
      g.setLineDash([]);
      g.fillStyle = '#f2c14e';
      g.fillRect(1122, 724, 12, 11);
      g.strokeStyle = '#1b1714';
      g.lineWidth = 1.4;
      g.strokeRect(1122, 724, 12, 11);
      label(g, 'CHAINED · NEEDS 15★', 1128, 754, { size: 7, bg: 'rgba(244, 238, 224, .92)', color: '#b02c1e' });
    }
    // Headstones
    for (const gr of GRAVES) {
      g.save();
      g.translate(gr.x, gr.y);
      g.rotate(gr.t);
      g.fillStyle = 'rgba(60, 70, 55, .16)';
      g.beginPath(); g.ellipse(2, 5, 7 * gr.s, 2.5 * gr.s, 0, 0, TAU); g.fill();
      g.fillStyle = '#8d9a7d';
      rr(g, -5 * gr.s, -8 * gr.s, 10 * gr.s, 13 * gr.s, 4 * gr.s);
      g.fill();
      g.fillStyle = 'rgba(244, 238, 224, .35)';
      g.fillRect(-2.5 * gr.s, -6 * gr.s, 5 * gr.s, 1.5);
      g.restore();
    }
    // Bench + tree
    g.fillStyle = '#6b5a3f';
    g.fillRect(1016, 906, 30, 5);
    g.fillRect(1020, 911, 4, 9);
    g.fillRect(1038, 911, 4, 9);
    drawTree(g, 1236, 742, .7);
  }

  function drawRollerdog(g, t) {
    const b = BUILDINGS[2];
    g.fillStyle = 'rgba(27, 23, 20, .14)';
    g.fillRect(b.x + 8, b.y + 9, b.w, b.h);
    g.fillStyle = '#c9b99e';
    rr(g, b.x, b.y, b.w, b.h, 18);
    g.fill();
    g.strokeStyle = '#85755e';
    g.lineWidth = 2;
    rr(g, b.x, b.y, b.w, b.h, 18);
    g.stroke();
    // Roof arcs
    g.strokeStyle = 'rgba(133, 117, 94, .5)';
    g.lineWidth = 1.5;
    for (let i = 1; i < 4; i++) {
      g.beginPath();
      g.ellipse(b.x + b.w / 2, b.y + 20 + i * 20, b.w / 2 - 14, 14, 0, 0, Math.PI);
      g.stroke();
    }
    // Faded mural skate
    g.strokeStyle = 'rgba(133, 117, 94, .7)';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(b.x + b.w / 2, b.y + b.h / 2, 24, 0.3, Math.PI + 0.6);
    g.stroke();
    g.fillStyle = 'rgba(133, 117, 94, .55)';
    g.fillRect(b.x + b.w / 2 - 16, b.y + b.h / 2 + 20, 32, 8);
    for (const wx of [b.x + b.w / 2 - 12, b.x + b.w / 2 + 6]) {
      g.beginPath(); g.arc(wx, b.y + b.h / 2 + 32, 4, 0, TAU); g.fill();
    }
    label(g, 'ROLLERDOG', b.x + b.w / 2, b.y + 28, { size: 11, bg: 'rgba(201, 185, 158, .9)', color: '#6e5d48' });
    text(g, '2018 — FLOOR GAVE OUT', b.x + b.w / 2, b.y + 40, { size: 6, align: 'center', color: '#85755e' });
    // Ghost promoter (week 2+)
    const s = state();
    if (s && s.week >= 2) {
      g.save();
      g.globalAlpha = .24 + Math.sin(t * 1.8) * .07;
      g.fillStyle = '#f7f2e7';
      g.beginPath(); g.arc(1300, 342, 9, 0, TAU); g.fill();
      g.beginPath(); g.moveTo(1287, 374); g.quadraticCurveTo(1300, 346, 1313, 374); g.fill();
      g.fillStyle = 'rgba(27, 23, 20, .5)';
      g.fillRect(1292, 354, 16, 11);
      g.restore();
      text(g, '“DOOR SPLIT?”', 1300, 394, { size: 7, align: 'center', color: 'rgba(110, 93, 72, .8)' });
    }
  }

  function drawRuins(g, t) {
    const b = BUILDINGS[3];
    // Foundation shadow + courtyard
    g.fillStyle = 'rgba(27, 23, 20, .14)';
    g.fillRect(b.x + 8, b.y + 10, b.w, b.h);
    g.fillStyle = '#ded2bc';
    g.fillRect(b.x, b.y, b.w, b.h);
    g.fillStyle = '#e7dcc4';
    g.fillRect(b.x + 14, b.y + 14, b.w - 28, b.h - 28);

    // Broken wall stubs
    const walls = [
      [b.x, b.y, 54, 14], [b.x + 68, b.y, 34, 14], [b.x + 112, b.y, 28, 14],
      [b.x, b.y + 18, 14, 40], [b.x, b.y + 70, 14, 30], [b.x, b.y + 112, 14, 34],
      [b.x + b.w - 14, b.y + 20, 14, 36], [b.x + b.w - 14, b.y + 70, 14, 24], [b.x + b.w - 14, b.y + 104, 14, 42],
      [b.x + 10, b.y + b.h - 14, 44, 14], [b.x + 64, b.y + b.h - 14, 30, 14], [b.x + 104, b.y + b.h - 14, 26, 14],
      [b.x + 54, b.y + 48, 10, 40], [b.x + 88, b.y + 82, 34, 10],
    ];
    for (const w of walls) {
      g.fillStyle = '#c2b39c';
      g.fillRect(w[0], w[1], w[2], w[3]);
      g.strokeStyle = 'rgba(139, 122, 99, .6)';
      g.lineWidth = 1;
      g.strokeRect(w[0], w[1], w[2], w[3]);
      // Brick courses
      g.strokeStyle = 'rgba(110, 93, 72, .25)';
      if (w[2] > w[3]) {
        for (let x = w[0] + 8; x < w[0] + w[2]; x += 12) {
          g.beginPath(); g.moveTo(x, w[1] + 2); g.lineTo(x, w[1] + w[3] - 2); g.stroke();
        }
      } else {
        for (let y = w[1] + 8; y < w[1] + w[3]; y += 12) {
          g.beginPath(); g.moveTo(w[0] + 2, y); g.lineTo(w[0] + w[2] - 2, y); g.stroke();
        }
      }
    }

    // Collapsed roof beams
    g.strokeStyle = 'rgba(80, 66, 50, .55)';
    g.lineWidth = 3;
    g.beginPath(); g.moveTo(b.x + 22, b.y + 32); g.lineTo(b.x + 74, b.y + 118); g.stroke();
    g.beginPath(); g.moveTo(b.x + 96, b.y + 26); g.lineTo(b.x + 58, b.y + 96); g.stroke();

    // Rubble
    for (let i = 0; i < 26; i++) {
      const rx = b.x + 10 + ((i * 41) % (b.w - 20));
      const ry = b.y + 10 + ((i * 67) % (b.h - 20));
      g.fillStyle = i % 2 ? 'rgba(110, 93, 72, .55)' : 'rgba(139, 122, 99, .5)';
      g.fillRect(rx, ry, 3 + (i % 3), 2 + (i % 2));
    }

    // Dashed survey outline
    g.strokeStyle = '#8b7a63';
    g.lineWidth = 2;
    g.setLineDash([6, 4]);
    g.strokeRect(b.x, b.y, b.w, b.h);
    g.setLineDash([]);

    // The unfinished toilet
    g.save();
    g.translate(1458, 644);
    g.fillStyle = 'rgba(244, 238, 224, .95)';
    rr(g, -9, -14, 18, 12, 3); g.fill();
    g.beginPath(); g.ellipse(0, 4, 11, 8, 0, 0, TAU); g.fill();
    g.strokeStyle = '#8b7a63';
    g.lineWidth = 1.5;
    rr(g, -9, -14, 18, 12, 3); g.stroke();
    g.beginPath(); g.ellipse(0, 4, 11, 8, 0, 0, TAU); g.stroke();
    g.restore();
    label(g, 'UNFINISHED TOILET', 1458, 672, { size: 6.5, bg: 'rgba(244, 238, 224, .9)' });
    // Night nurse shimmer
    g.save();
    g.globalAlpha = .2 + Math.sin(t * 1.1 + 2) * .06;
    g.fillStyle = '#d9e4d8';
    g.beginPath(); g.arc(1530, 540, 8, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(1518, 568); g.quadraticCurveTo(1530, 544, 1542, 568); g.fill();
    g.restore();
  }

  function drawWaterTower(g, x, y) {
    g.strokeStyle = '#5b5148';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(x - 18, y + 66); g.lineTo(x - 5, y + 6);
    g.moveTo(x + 18, y + 66); g.lineTo(x + 5, y + 6);
    g.moveTo(x - 13, y + 42); g.lineTo(x + 13, y + 42);
    g.stroke();
    g.fillStyle = '#c9b99e';
    rr(g, x - 24, y - 18, 48, 30, 12); g.fill();
    g.strokeStyle = '#6e5d48';
    g.lineWidth = 2;
    rr(g, x - 24, y - 18, 48, 30, 12); g.stroke();
    text(g, 'LEEDS', x, y + 2, { size: 8, align: 'center', color: '#4f463c' });
  }

  function drawTree(g, x, y, s) {
    g.fillStyle = 'rgba(27, 23, 20, .14)';
    g.beginPath(); g.ellipse(x + 5 * s, y + 9 * s, 16 * s, 6 * s, 0, 0, TAU); g.fill();
    g.fillStyle = '#6b5a3f';
    g.fillRect(x - 2.5 * s, y - 4 * s, 5 * s, 16 * s);
    g.fillStyle = '#5d7a4b';
    g.beginPath(); g.arc(x - 7 * s, y - 8 * s, 11 * s, 0, TAU); g.fill();
    g.beginPath(); g.arc(x + 7 * s, y - 9 * s, 12 * s, 0, TAU); g.fill();
    g.beginPath(); g.arc(x, y - 16 * s, 13 * s, 0, TAU); g.fill();
    g.fillStyle = 'rgba(125, 160, 105, .45)';
    g.beginPath(); g.arc(x - 4 * s, y - 19 * s, 6 * s, 0, TAU); g.fill();
    g.beginPath(); g.arc(x + 9 * s, y - 12 * s, 5 * s, 0, TAU); g.fill();
  }

  function drawPoles(g) {
    const xs = [600, 830, 1060];
    g.strokeStyle = 'rgba(80, 70, 60, .55)';
    g.lineWidth = 1.2;
    for (let i = 0; i < xs.length - 1; i++) {
      g.beginPath();
      g.moveTo(xs[i], 432);
      g.quadraticCurveTo((xs[i] + xs[i + 1]) / 2, 444, xs[i + 1], 432);
      g.stroke();
    }
    for (const x of xs) {
      g.fillStyle = 'rgba(27, 23, 20, .2)';
      g.fillRect(x + 3, 438, 4, 30);
      g.fillStyle = '#6f675f';
      g.fillRect(x - 2, 428, 4, 34);
      g.fillRect(x - 8, 430, 16, 3);
      g.fillStyle = '#c9b99e';
      g.fillRect(x + 4, 440, 7, 11);
    }
    // Transformer on the interactive pole
    g.fillStyle = '#4a4440';
    g.fillRect(836, 438, 9, 14);
  }

  function drawScraps(g, t) {
    const s = state();
    if (!s) return;
    SCRAPS.forEach((sc, i) => {
      if (s.walkScraps && s.walkScraps[sc.id]) return;
      const bob = Math.sin(t * 2.6 + i * 1.7) * 2;
      g.save();
      g.translate(sc.x, sc.y + bob);
      g.rotate(-0.12 + i * 0.05);
      g.fillStyle = 'rgba(93, 157, 100, .16)';
      g.beginPath(); g.arc(0, 0, 16 + Math.sin(t * 2.6 + i) * 3, 0, TAU); g.fill();
      g.fillStyle = '#fffaf0';
      g.fillRect(-8, -10, 16, 20);
      g.strokeStyle = '#1b1714';
      g.lineWidth = 1.5;
      g.strokeRect(-8, -10, 16, 20);
      g.strokeStyle = 'rgba(27, 23, 20, .55)';
      g.lineWidth = 1;
      for (let y = -6; y <= 6; y += 3) {
        g.beginPath(); g.moveTo(-5, y); g.lineTo(5, y); g.stroke();
      }
      g.fillStyle = '#b02c1e';
      g.fillRect(-5, -7, 10, 3);
      g.restore();
    });
  }

  function drawSpotRings(g, t) {
    for (const sp of SPOTS) {
      const st = spotStatus(sp);
      const isNear = nearest && nearest.id === sp.id;
      const pulse = 1 + Math.sin(t * 2.4 + sp.x * 0.01) * 0.08;
      const color = st.kind === 'ready' ? 'rgba(52, 162, 151, ' : st.kind === 'locked' ? 'rgba(176, 44, 30, ' : 'rgba(57, 112, 67, ';
      g.save();
      g.translate(sp.x, sp.y);
      g.strokeStyle = color + (isNear ? 0.8 : 0.35) + ')';
      g.lineWidth = isNear ? 3 : 2;
      g.setLineDash([7, 5]);
      g.beginPath();
      g.ellipse(0, 6, 22 * pulse, 10 * pulse, 0, 0, TAU);
      g.stroke();
      g.setLineDash([]);
      if (st.kind === 'ready') {
        g.fillStyle = color + (isNear ? 0.2 : 0.08) + ')';
        g.beginPath(); g.ellipse(0, 6, 18 * pulse, 8 * pulse, 0, 0, TAU); g.fill();
      }
      g.restore();
    }
  }

  function drawPatrol(g, t) {
    const x = patrol.x;
    const y = ROAD.cy + 6;
    // Headlight beam
    g.save();
    g.globalAlpha = .12;
    const grd = g.createLinearGradient(x + 34, y, x + 180, y);
    grd.addColorStop(0, '#fff4c7');
    grd.addColorStop(1, 'rgba(255, 244, 199, 0)');
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(x + 28, y - 8);
    g.lineTo(x + 190, y - 38);
    g.lineTo(x + 190, y + 38);
    g.lineTo(x + 28, y + 8);
    g.closePath();
    g.fill();
    g.restore();

    g.save();
    g.translate(x, y);
    g.fillStyle = 'rgba(27, 23, 20, .3)';
    g.beginPath(); g.ellipse(0, 16, 36, 8, 0, 0, TAU); g.fill();
    g.fillStyle = '#171315';
    rr(g, -34, -14, 68, 28, 5); g.fill();
    g.fillStyle = '#2a2420';
    rr(g, -30, -10, 60, 20, 3); g.fill();
    g.fillStyle = '#9ec9d4';
    g.fillRect(-20, -8, 16, 9);
    g.fillRect(4, -8, 16, 9);
    g.fillStyle = '#f4eee0';
    g.fillRect(-16, -4, 30, 3);
    // Wheels
    g.fillStyle = '#0b0908';
    for (const wx of [-22, 22]) {
      g.beginPath(); g.arc(wx, 14, 5, 0, TAU); g.fill();
      g.beginPath(); g.arc(wx, -14, 5, 0, TAU); g.fill();
    }
    // Light bar
    const on = Math.sin(t * 14) > 0;
    g.fillStyle = on ? '#e0472f' : '#3b6fb5';
    g.fillRect(-8, -19, 7, 4);
    g.fillStyle = on ? '#3b6fb5' : '#e0472f';
    g.fillRect(2, -19, 7, 4);
    g.fillStyle = 'rgba(244, 238, 224, .7)';
    g.fillRect(-8, -19, 17, 1);
    g.restore();

    if (onRoad()) {
      g.strokeStyle = 'rgba(224, 71, 47, .35)';
      g.lineWidth = 1.5;
      g.setLineDash([4, 6]);
      g.beginPath(); g.ellipse(x, y, 96, 22, 0, 0, TAU); g.stroke();
      g.setLineDash([]);
    }
  }

  function drawPlayer(g, t) {
    const x = player.x;
    const y = player.y;
    const bob = player.moving ? Math.sin(player.anim * 12) * 1.2 : Math.sin(t * 2.1) * 0.5;
    const step = player.moving ? Math.sin(player.anim * 12) * 2.5 : 0;
    g.save();
    g.translate(x, y);
    // Shadow
    g.fillStyle = 'rgba(20, 15, 10, .28)';
    g.beginPath(); g.ellipse(0, 8, 12, 5, 0, 0, TAU); g.fill();
    // Legs
    g.fillStyle = '#2f3a46';
    g.fillRect(-6, 0 + bob, 5, 12);
    g.fillRect(1, 0 + bob, 5, 12);
    g.fillStyle = '#171315';
    g.fillRect(-7, 10 + bob + step * 0.2, 6, 4);
    g.fillRect(1, 10 + bob - step * 0.2, 6, 4);
    // Torso / denim jacket
    g.fillStyle = '#4d90b5';
    rr(g, -9, -15 + bob, 18, 18, 4); g.fill();
    g.fillStyle = '#b02c1e';
    g.fillRect(-3, -15 + bob, 6, 18);
    // Arms
    g.fillStyle = '#4d90b5';
    g.fillRect(-12, -13 + bob + step * 0.3, 4, 12);
    g.fillRect(8, -13 + bob - step * 0.3, 4, 12);
    g.fillStyle = '#d8a273';
    g.fillRect(-12, -2 + bob + step * 0.3, 4, 4);
    g.fillRect(8, -2 + bob - step * 0.3, 4, 4);
    // Head
    g.fillStyle = '#d8a273';
    g.beginPath(); g.arc(0, -22 + bob, 7, 0, TAU); g.fill();
    // Bandana
    g.fillStyle = '#e0472f';
    g.fillRect(-6, -18 + bob, 12, 3);
    // Cowboy hat
    g.fillStyle = '#c9a25e';
    g.beginPath(); g.ellipse(0, -28 + bob, 13, 4, 0, 0, TAU); g.fill();
    g.fillStyle = '#b08a4a';
    rr(g, -6, -34 + bob, 12, 8, 2); g.fill();
    g.fillStyle = '#8a6b39';
    g.fillRect(-6, -29 + bob, 12, 2);
    // Face
    g.fillStyle = '#1b1714';
    g.beginPath(); g.arc(-2.5 * player.face, -22 + bob, 1, 0, TAU); g.fill();
    g.beginPath(); g.arc(2.5 * player.face, -22 + bob, 1, 0, TAU); g.fill();
    // Tote bag
    g.fillStyle = '#f4eee0';
    g.fillRect(9, -8 + bob, 7, 10);
    g.strokeStyle = '#1b1714';
    g.lineWidth = 1;
    g.strokeRect(9, -8 + bob, 7, 10);
    g.fillStyle = '#b02c1e';
    g.fillRect(10, -5 + bob, 5, 2);
    g.restore();
  }

  FH.Walkabout = W;
  W._debug = {
    getPlayer: () => (player ? { x: player.x, y: player.y } : null),
    getAlert: () => (alert ? { t: alert.t } : null),
    getNearest: () => (nearest ? nearest.id : null),
    teleport: (x, y) => { if (player) { player.x = x; player.y = y; } },
    spots: () => SPOTS.map((s) => ({ id: s.id, x: s.x, y: s.y })),
    scraps: () => SCRAPS.map((s) => ({ id: s.id, x: s.x, y: s.y })),
  };
})();

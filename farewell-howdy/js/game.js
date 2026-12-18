/* ============================================================
   FAREWELL/HOWDY: THE EVICTION ORDER — game loop, state, rendering
   ============================================================ */
(function () {
  'use strict';
  const FH = (window.FH = window.FH || {});
  const C = FH.CONFIG;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const icon = (n, c) => FH.Art.icon(n, c);
  const howdy = (c) => FH.Art.howdy(c);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const TASK_INFO = {
    toilet: { title: 'Unclog the toilet', short: 'the toilet', hint: 'Five pumps before the water settles. −1⚡', ico: '🚽' },
    ancientToilet: { title: 'Flush the 1931 toilet', short: 'the ancient toilet', hint: 'An artifact of plumbing. Five pumps. −1⚡', ico: '🚽' },
    breaker: { title: 'Reset the breaker', short: 'the breaker', hint: 'Three phases, one swinging needle. Zaps hurt.', ico: icon('bolt') },
    roof: { title: 'Catch the roof leak', short: 'the roof leak', hint: 'Drag the bucket. Every drop that hits the desk costs $8.', ico: '💧' },
    guard: { title: 'Cool down the argument', short: 'the door argument', hint: 'Coffee costs 3 cups. Ignoring costs 2★.', ico: icon('people') },
    echo: { title: 'Echo of 1838', short: 'the cemetery echo', hint: 'Tune or riff. The dead stay for the encore: +2★.', ico: icon('ghost') },
  };

  const HOWDY_SHOW_LINES = {
    toilet: '“That toilet’s had it in for you since load-in. Show it who owns the plunger.”',
    ancientToilet: '“A 1931 toilet? Kid, that’s not plumbing, that’s history. Flush it.”',
    breaker: '“Green means go. Red means ouch. I believe in you, and also in rubber gloves.”',
    roof: '“The roof’s crying on the mixing desk. Be a pal. Bring a bucket.”',
    guard: '“Two angry people and one coffee urn. I know what I’d do, and it involves caffeine.”',
    echo: '“They just want somebody to play them something. Tune it, or let it rip.”',
  };

  const ACHIEVEMENTS = [
    { key: 'plumber', label: 'Cross-Century Plumber', test: (st) => !!(st.flags.plumber || (st.achievements && st.achievements.plumber)) },
    { key: 'history', label: 'History Is Hasty', test: (st) => !!st.flags.historyFlashback },
    { key: 'rose', label: 'Howdy’s Rose + Earplugs', test: (st) => !!(st.flags.rose && st.flags.earplugs) },
    { key: 'pole', label: 'Telegraph Pole Confidant', test: (st) => !!st.flags.poleDone },
    { key: 'rollerdog', label: 'Rollerdog’s Blessing', test: (st) => !!st.flags.rollerdogDone },
    { key: 'echo', label: 'Echo of 1838', test: (st) => !!(st.achievements && st.achievements.echo) },
  ];

  const STEPS = [
    ['book', 'Book'],
    ['show', 'Show night'],
    ['settle', 'Settle'],
    ['order', 'Order'],
  ];

  let s = null;
  let taskBusy = false;

  /* ------------------------------------------------------------
     Small formatting helpers
     ------------------------------------------------------------ */
  function money(n) {
    const v = Math.round(Number(n) || 0);
    return v < 0 ? '−$' + Math.abs(v).toLocaleString('en-US') : '$' + v.toLocaleString('en-US');
  }
  function signedMoney(n) {
    const v = Math.round(Number(n) || 0);
    if (v === 0) return '$0';
    return (v > 0 ? '+$' : '−$') + Math.abs(v).toLocaleString('en-US');
  }
  function esc(str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }
  function firstSentence(text) {
    const str = String(text || '');
    const m = str.match(/^.*?[.!?](?:\s|$)/);
    return m ? m[0].trim() : str;
  }
  function pct(n) { return Math.round(n * 100) + '%'; }

  function toast(msg, kind, ico) {
    const root = $('#toast-root');
    if (!root) return;
    while (root.children.length >= 4) root.removeChild(root.firstElementChild);
    const el = document.createElement('div');
    el.className = 'toast toast--' + (kind || 'info');
    el.innerHTML = `<span class="toast__ico">${ico || '•'}</span><span>${msg}</span>`;
    root.appendChild(el);
    setTimeout(() => {
      el.classList.add('is-leaving');
      setTimeout(() => el.remove(), 280);
    }, 3800);
  }

  /* ------------------------------------------------------------
     State creation and storage
     ------------------------------------------------------------ */
  function newState() {
    return {
      v: 2,
      week: 1,
      phase: 'book',
      cash: C.START_CASH,
      coffee: C.START_COFFEE,
      stamina: C.START_STAMINA,
      staminaCap: C.START_STAMINA,
      rep: C.START_REP,
      attention: C.START_ATTENTION,
      licenses: { wine: false, fire: false, catering: false },
      orders: [{ uid: 'ord-44-w1', id: '44', weeksLeft: 2, dWeek: null }],
      pendingOrder: null,
      offers: [],
      bill: [],
      showProgress: {},
      showResults: {},
      currentShow: 0,
      errandUsed: false,
      errandLog: {},
      errandResults: {},
      walkScraps: {},
      walkRep: false,
      flags: {
        rose: false, earplugs: false, poleDone: false, cemeteryShow: false, badge: false,
        rollerdogDone: false, ruinsShow: false, historyFlashback: false, plumber: false,
      },
      achievements: { plumber: false, echo: false },
      doorBuff: false,
      protestUntil: 0,
      tip: 0,
      showsRun: 0,
      howdyJoy: 0,
      totals: {
        raised: 0, toBands: 0, rentPaid: 0, doorGross: 0, coffeeRevenue: 0, coffeeCups: 0,
        aclu: 0, tips: 0, leakDamage: 0, helperFees: 0,
      },
      ending: null,
      endingMeta: null,
      startedAt: Date.now(),
    };
  }

  function hydrate(raw) {
    if (!raw || typeof raw !== 'object') return null;
    if (typeof raw.week !== 'number' || typeof raw.cash !== 'number' || !raw.totals) return null;
    const base = newState();
    const st = Object.assign(base, raw);
    st.licenses = Object.assign({ wine: false, fire: false, catering: false }, raw.licenses || {});
    st.flags = Object.assign(base.flags, raw.flags || {});
    st.achievements = Object.assign(base.achievements, raw.achievements || {});
    st.totals = Object.assign(base.totals, raw.totals || {});
    st.orders = Array.isArray(raw.orders) ? raw.orders : base.orders;
    st.offers = Array.isArray(raw.offers) ? raw.offers : [];
    st.bill = Array.isArray(raw.bill) ? raw.bill : [];
    st.showProgress = raw.showProgress || {};
    st.showResults = raw.showResults || {};
    st.errandLog = raw.errandLog || {};
    st.errandResults = raw.errandResults || {};
    st.walkScraps = raw.walkScraps || {};
    st.walkRep = !!raw.walkRep;
    if (st.phase === 'ended' || st.ending) return null;
    if (st.week < 1 || st.week > C.MAX_WEEKS) return null;
    return st;
  }

  function save() {
    if (!s || s.phase === 'ended') return;
    try { localStorage.setItem(C.SAVE_KEY, JSON.stringify(s)); } catch (e) {}
  }

  function loadSave() {
    try {
      const raw = localStorage.getItem(C.SAVE_KEY);
      if (!raw) return null;
      return hydrate(JSON.parse(raw));
    } catch (e) { return null; }
  }

  function clearSave() {
    try { localStorage.removeItem(C.SAVE_KEY); } catch (e) {}
  }

  function getState() { return s; }

  function addRep(n) {
    if (!s) return 0;
    const before = s.rep;
    s.rep = clamp(s.rep + n, 0, 99);
    checkDiscoveries();
    return s.rep - before;
  }

  function addAttention(n, msg) {
    if (!s) return 0;
    const before = s.attention;
    s.attention = clamp(s.attention + n, 0, C.ATTENTION_MAX);
    const delta = s.attention - before;
    if (msg) toast(msg, n > 0 ? 'bad' : 'good', '👁️');
    return delta;
  }

  /* Discovery toasts — a map gate just opened; give the player a reason to walk. */
  function checkDiscoveries() {
    if (!s) return;
    s.flags = s.flags || {};
    (FH.MAP_LOCATIONS || []).forEach((loc) => {
      if (!loc.requiresRep && !loc.requiresWeek) return;
      if (loc.requiresRep && s.rep < loc.requiresRep) return;
      if (loc.requiresWeek && s.week < loc.requiresWeek) return;
      if (s.flags['disco_' + loc.id]) return;
      s.flags['disco_' + loc.id] = true;
      toast(`New on the map: ${loc.name}. Worth the walk.`, 'good', '📍');
    });
  }

  /* ------------------------------------------------------------
     Offers and weekly reset
     ------------------------------------------------------------ */
  const BASE_OFFER_TYPES = ['hardcore', 'metal', 'hiphop', 'allages', 'community', 'protest', 'reservoir', 'slabs'];

  function offerTypes(st) {
    const types = BASE_OFFER_TYPES.slice();
    if (st.flags.cemeteryShow) types.push('cemetery');
    if (st.flags.ruinsShow) types.push('ruins');
    return types;
  }

  function makeOffer(st, type, index) {
    const acts = FH.ACTS[type] || [];
    const show = FH.SHOWS[type] || {};
    const count = Math.min(acts.length, type === 'community' || type === 'protest' || type === 'cemetery' || type === 'ruins' ? 1 : 3);
    let names = [];
    for (let i = 0; i < count; i++) names.push(acts[(st.week - 1 + index + i) % acts.length].name);
    if (!names.length) names = [show.label || type];
    return { uid: type + '-w' + st.week, type: type, act: names.join(' · '), from: acts[0] ? (acts[0].from || '') : '' };
  }

  function makeOffers(st) {
    return offerTypes(st).map((type, i) => makeOffer(st, type, i));
  }

  function ensureOffers(st) {
    if (!Array.isArray(st.offers)) st.offers = [];
    const have = new Set(st.offers.map((o) => o.type));
    offerTypes(st).forEach((type, i) => {
      if (!have.has(type)) st.offers.push(makeOffer(st, type, i));
    });
  }

  function getOffer(uid) {
    if (!s) return null;
    return (s.offers || []).find((o) => o.uid === uid) || null;
  }

  function findOfferByType(type) {
    return (s.offers || []).find((o) => o.type === type) || null;
  }

  /* ------------------------------------------------------------
     Orders and their live effects
     ------------------------------------------------------------ */
  function hasOrder(st, id) {
    return (st.orders || []).some((o) => o.id === id);
  }
  function orderByType(st, id) {
    return (st.orders || []).find((o) => o.id === id) || null;
  }
  function isProtestActiveNow(st) {
    if (!st) return false;
    if (st.week <= (st.protestUntil || 0)) return true;
    return (st.bill || []).some((uid) => {
      const o = (st.offers || []).find((x) => x.uid === uid);
      return o && o.type === 'protest';
    });
  }
  function dOrderThisWeek(st) {
    return (st.orders || []).find((o) => o.id === 'D' && o.dWeek === st.week) || null;
  }
  function dPenaltyNow(st) {
    return !!dOrderThisWeek(st) && !isProtestActiveNow(st);
  }
  function staminaCapNow(st) {
    return 3 - (dPenaltyNow(st) ? 1 : 0);
  }
  function syncStaminaCap() {
    if (!s || s.phase === 'ended') return;
    if (s.phase === 'order') return; // next week is computed fresh in beginWeek
    const oldCap = s.staminaCap || 3;
    const newCap = staminaCapNow(s);
    if (newCap > oldCap) {
      s.stamina = Math.min(newCap, s.stamina + (newCap - oldCap));
      s.staminaCap = newCap;
    } else if (newCap < oldCap) {
      s.stamina = Math.min(s.stamina, newCap);
      s.staminaCap = newCap;
    } else if (s.stamina > newCap) {
      s.stamina = newCap;
    }
  }

  function doorMultiplier(st) {
    let m = 1;
    if (hasOrder(st, '44')) m *= isProtestActiveNow(st) ? 0.9 : 0.8;
    if (st.doorBuff) m *= 1.15;
    return m;
  }
  function guardFee(st) {
    if (!hasOrder(st, 'A')) return 0;
    return isProtestActiveNow(st) ? 75 : 150;
  }
  function crowdLimit(st) {
    if (!hasOrder(st, 'C')) return Infinity;
    return isProtestActiveNow(st) ? 100 : 50;
  }
  function coffeeUnitPrice(st) {
    let unit = C.COFFEE_PRICE;
    // 44-B only bites without a catering license; under a protest its bite is halved ($0 → $1.50).
    if (hasOrder(st, 'B') && !st.licenses.catering) {
      unit = isProtestActiveNow(st) ? unit * 0.5 : 0;
    }
    return unit;
  }
  function projectedCrowd(type, rep) {
    const show = FH.SHOWS[type];
    return Math.max(0, show.baseCrowd + Math.floor(Math.max(0, rep || 0) / 2));
  }
  function showCrowd(st, show) {
    return projectedCrowd(show.key, st.rep);
  }
  function orderEffectShort(st, order) {
    const def = FH.ORDERS[order.id];
    if (order.id === 'D' && order.dWeek === st.week && !isProtestActiveNow(st)) return '−1 max energy this week';
    return def.effectShort;
  }
  function orderTone(order) {
    return FH.ORDERS[order.id].tone || 'red';
  }

  /* ------------------------------------------------------------
     Ledger — one source of truth for projections and settlement
     ------------------------------------------------------------ */
  function offerBlockedByOrder(st, offer) {
    const show = FH.SHOWS[offer.type];
    if (show.key === 'protest') return false; // sidewalk protest, not a warehouse assembly
    const limit = crowdLimit(st);
    if (limit === Infinity) return false;
    return showCrowd(st, show) > limit;
  }

  function offerNeedsLicense(st, offer) {
    const show = FH.SHOWS[offer.type];
    return !!(show.requires && !st.licenses[show.requires]);
  }

  function reconcileBill() {
    if (!s) return;
    const valid = [];
    (s.bill || []).forEach((uid) => {
      const offer = getOffer(uid);
      if (!offer) return;
      if (offerNeedsLicense(s, offer) || offerBlockedByOrder(s, offer)) {
        const show = FH.SHOWS[offer.type];
        toast(`${offer.act} dropped from the bill — ${offerNeedsLicense(s, offer) ? show.requiresLabel + ' needed' : 'Notice 44-C limit'}.`, 'bad', '✗');
        return;
      }
      valid.push(uid);
    });
    s.bill = valid.slice(0, 2);
  }

  function estimateOffer(st, offer) {
    const show = FH.SHOWS[offer.type];
    const crowd = showCrowd(st, show);
    const baseDoor = crowd * show.ticket;
    const gross = Math.round(baseDoor * doorMultiplier(st));
    let bandCut = 0;
    let venue = 0;
    if (show.special === 'protest') {
      venue = 0;
    } else {
      bandCut = Math.round(gross * (show.bandShare || 0));
      venue = Math.max(0, gross - bandCut);
    }
    if (show.key === 'community') venue += show.donation || 0;
    const guard = show.sideKey === 'howdy' ? guardFee(st) : 0;
    return { crowd, baseDoor, gross, bandCut, venue, guard, netDoor: venue - guard, aclu: show.special === 'protest' ? gross : 0 };
  }

  function buildLedger(st, opts) {
    opts = opts || {};
    const bill = (st.bill || []).map((uid) => (st.offers || []).find((o) => o.uid === uid)).filter(Boolean);
    const halved = isProtestActiveNow(st);
    const dMult = doorMultiplier(st);
    const unit = coffeeUnitPrice(st);
    const lines = [];
    let stock = Math.max(0, st.coffee || 0);
    const sum = { doorGross: 0, bandCut: 0, venueDoor: 0, donations: 0, coffeeRevenue: 0, coffeeCups: 0, guards: 0, aclu: 0, baseDoor: 0 };
    bill.forEach((offer) => {
      const show = FH.SHOWS[offer.type];
      const crowd = showCrowd(st, show);
      const baseDoor = crowd * show.ticket;
      const doorGross = Math.round(baseDoor * dMult);
      let bandCut = 0;
      let venueDoor = 0;
      let aclu = 0;
      if (show.special === 'protest') {
        aclu = doorGross;
      } else if (show.key !== 'community') {
        bandCut = Math.round(doorGross * (show.bandShare || 0));
        venueDoor = Math.max(0, doorGross - bandCut);
      }
      const donation = show.key === 'community' ? (show.donation || 0) : 0;
      const guard = show.sideKey === 'howdy' && hasOrder(st, 'A') ? guardFee(st) : 0;
      const potential = Math.round(crowd * (show.coffeeRate || 0));
      const sold = Math.min(stock, Math.max(0, potential));
      stock = Math.max(0, stock - sold);
      const coffeeRev = Math.round(sold * unit);
      lines.push({
        uid: offer.uid, offer, show, crowd, baseDoor, doorGross, bandCut, venueDoor, donation, aclu, guard,
        coffeeSold: sold, coffeePotential: potential, coffeeRev, coffeeUnit: unit, ticket: show.ticket,
      });
      sum.doorGross += doorGross;
      sum.bandCut += bandCut;
      sum.venueDoor += venueDoor;
      sum.donations += donation;
      sum.coffeeRevenue += coffeeRev;
      sum.coffeeCups += sold;
      sum.guards += guard;
      sum.aclu += aclu;
      sum.baseDoor += baseDoor;
    });
    const revenue = sum.venueDoor + sum.donations + sum.coffeeRevenue;
    const fees = sum.guards;
    const repair = C.REPAIR;
    const ioU = Math.max(0, Number(st.bailout) || 0);
    const rent = C.RENT + ioU;
    const tip = Math.max(0, Number(opts.tip != null ? opts.tip : st.tip) || 0);
    const cashBeforeRent = st.cash + revenue - fees - repair - tip;
    const rentShort = cashBeforeRent < rent;
    const rentShortBy = rentShort ? rent - cashBeforeRent : 0;
    const cashAfter = cashBeforeRent - rent;
    return {
      lines, bill, halved, doorMult: dMult, unitPrice: unit, revenue, fees, repair, rent, ioU, tip,
      cashBeforeRent, rentShort, rentShortBy, cashAfter, stockAfter: stock, sum,
    };
  }

  function price(n) {
    const v = Number(n) || 0;
    return '$' + (v % 1 === 0 ? v.toFixed(0) : v.toFixed(2));
  }

  function orderIcon(id) {
    return { '44': 'stamp', A: 'handcuff', B: 'cup', C: 'people', D: 'stamp' }[id] || 'stamp';
  }

  function licenseCost(key) {
    const item = FH.UPKEEP.find((i) => i.key === key);
    return item ? item.cost : 0;
  }

  function howdyTipLine() {
    if (s.flags.rose) return '“You found my rose! I feel twenty years younger. Not young — twenty years younger than 1947, anyway.”';
    if (s.attention >= 7) return '“Assessor’s office called twice today. I told them we’re a flower shop.”';
    if (s.week === 1) return FH.HOWDY_LINES.positive[0];
    if (!(s.bill || []).length) return '“A venue with no shows is just a very drafty living room. Pick a request, kid.”';
    const pool = (s.howdyJoy || 0) % 2 === 0 ? FH.HOWDY_LINES.positive : FH.HOWDY_LINES.neutral;
    return pool[(s.week + (s.howdyJoy || 0)) % pool.length];
  }

  function howdyTipHTML() {
    return `
      <div class="howdy-tip">
        <div class="howdy-tip__pic">${howdy('')}</div>
        <div class="howdy-tip__body">
          <div class="howdy-tip__name">Howdy says · ${s.flags.rose ? 'holding his rose' : 'cowboy hat, one opinion'}</div>
          <p>${howdyTipLine()}</p>
        </div>
      </div>`;
  }

  /* ------------------------------------------------------------
     HUD + orders bar
     ------------------------------------------------------------ */
  function updateHUD() {
    const hud = $('#hud');
    if (!hud || !s) return;
    if (typeof hud.offsetHeight === 'number' && hud.offsetHeight > 0) {
      document.documentElement.style.setProperty('--hud-h', hud.offsetHeight + 'px');
    }
    const attention = clamp(s.attention || 0, 0, C.ATTENTION_MAX);
    const pips = Array.from({ length: C.ATTENTION_MAX }, (_, i) => `<i class="${i < attention ? 'is-on' : ''}"></i>`).join('');
    const stepIdx = STEPS.findIndex(([k]) => k === s.phase);
    const steps = STEPS.map(([, label], i) => {
      const cls = i === stepIdx ? 'is-now' : i < stepIdx ? 'is-done' : '';
      return `${i ? '<li class="hud__step-sep" aria-hidden="true">›</li>' : ''}<li class="hud__step ${cls}">${label}</li>`;
    }).join('');
    const cap = s.staminaCap || 3;
    const sound = FH.Audio && FH.Audio.enabled;
    hud.innerHTML = `
      <div class="hud__left">
        <div class="hud__brand">
          <span class="hud__logo" aria-label="Farewell/Howdy">F<i>/</i>H</span>
          <span class="hud__brand-sub">Leeds Industrial<br>District · KCMO</span>
        </div>
        <div class="hud__week">
          <span class="hud__week-label">Week</span>
          <span class="hud__week-num">${s.week}</span>
          <span class="hud__week-of">/ ${C.MAX_WEEKS}</span>
          <span class="hud__week-note">${s.week >= C.MAX_WEEKS ? 'LAST CALL' : 'TAX BILL FRI $400'}</span>
        </div>
        <ol class="hud__steps" aria-label="Weekly phases">${steps}</ol>
      </div>
      <div class="hud__resources">
        <div class="res res--cash ${s.cash < 0 ? 'is-short' : ''}" title="Cash on hand. $400 property-tax bite due every Friday.">
          <span class="res__ico">${icon('cash')}</span>
          <span class="res__text"><span class="res__label">Cash</span><span class="res__value">${money(s.cash)}</span></span>
        </div>
        <div class="res res--coffee ${s.coffee <= 0 ? 'is-empty' : ''}" title="Coffee cups in stock. Sell at shows for $${C.COFFEE_PRICE} a cup.">
          <span class="res__ico">${icon('cup')}</span>
          <span class="res__text"><span class="res__label">Coffee</span><span class="res__value">${s.coffee}<small> cups</small></span></span>
        </div>
        <div class="res res--stamina" title="Volunteer energy. Problems cost energy; helpers cost $15.">
          <span class="res__ico">${icon('bolt')}</span>
          <span class="res__text"><span class="res__label">Energy</span><span class="res__value">${s.stamina}<small>/${cap}</small></span></span>
        </div>
        <div class="res res--rep" title="Community Reputation. Tip bands, run shows, and help in Leeds. Lobby orders for 5★.">
          <span class="res__ico">${icon('star')}</span>
          <span class="res__text"><span class="res__label">Reputation</span><span class="res__value">${s.rep}<small>★</small></span></span>
        </div>
        <div class="res res--attention ${attention >= 8 ? 'is-high' : attention >= 5 ? 'is-mid' : ''}" title="Order attention. At 10 the county forces a shutdown.">
          <span class="res__ico">${icon('eye')}</span>
          <span class="res__text"><span class="res__label">Order Attention</span><span class="res__value">${attention}<small>/${C.ATTENTION_MAX}</small><span class="res__pips" aria-hidden="true">${pips}</span></span></span>
        </div>
      </div>
      <div class="hud__tools">
        <button class="tool-btn tool-btn--always" type="button" data-open-map title="Leeds map — one weekly errand">${icon('map')}<span class="tool-btn__label">${s.errandUsed ? 'Map · used' : 'Map · errand'}</span></button>
        <button class="tool-btn tool-btn--always" type="button" data-open-upkeep title="Upkeep, coffee restock & licenses">${icon('wrench')}<span class="tool-btn__label">Upkeep</span></button>
        <button class="tool-btn tool-btn--icon tool-btn--always" type="button" data-toggle-sound aria-label="${sound ? 'Mute sound' : 'Unmute sound'}" title="${sound ? 'Sound on' : 'Sound off'}">${sound ? icon('sound') : icon('mute')}</button>
        <button class="tool-btn tool-btn--icon tool-btn--always" type="button" data-open-help aria-label="How to play" title="How to play">${icon('info')}</button>
      </div>`;
  }

  function renderOrdersBar() {
    const bar = $('#orders-bar');
    if (!bar || !s) return;
    const active = s.orders || [];
    let chips = '';
    if (!active.length) {
      chips = '<span class="orders-bar__none">No active notices. The assessor is catching up on paperwork.</span>';
    } else {
      const halved = isProtestActiveNow(s);
      chips = active.map((o) => {
        const def = FH.ORDERS[o.id];
        if (!def) return '';
        const tone = orderTone(o);
        const canLobby = s.rep >= 5;
        const showHalf = halved && ['44', 'A', 'B', 'C', 'D'].includes(o.id);
        return `
          <span class="order-chip order-chip--${tone}" title="${esc(def.number + ' — ' + def.effect)}">
            <span class="order-chip__num">${icon(orderIcon(o.id))} ${esc(def.short)}</span>
            <span class="order-chip__eff">${esc(orderEffectShort(s, o))}</span>
            ${showHalf ? '<span class="order-chip__half" title="Protest halving active">Protest −50%</span>' : ''}
            <span class="order-chip__weeks">${o.weeksLeft} wk${o.weeksLeft === 1 ? '' : 's'} left</span>
            <button class="order-chip__lobby" type="button" data-lobby="${esc(o.uid)}" ${canLobby ? '' : 'disabled'} title="${canLobby ? 'Spend 5★ to lobby this order away' : 'Needs 5★ Reputation to lobby'}">Lobby 5★</button>
          </span>`;
      }).join('');
    }
    bar.innerHTML = `
      <div class="orders-bar__inner">
        <span class="orders-bar__label">${icon('stamp')} In force</span>
        <div class="orders-bar__list">${chips}</div>
      </div>`;
  }

  /* ------------------------------------------------------------
     PHASE 1 — BOOKING
     ------------------------------------------------------------ */
  function offerCardHTML(offer, idx) {
    const show = FH.SHOWS[offer.type];
    const est = estimateOffer(s, offer);
    const selected = s.bill.includes(offer.uid);
    const missing = offerNeedsLicense(s, offer);
    const blocked = offerBlockedByOrder(s, offer);
    const full = s.bill.length >= 2 && !selected;
    const unit = coffeeUnitPrice(s);
    const cupsPotential = Math.round(est.crowd * (show.coffeeRate || 0));
    const coffeeCups = Math.min(Math.max(0, s.coffee), Math.max(0, cupsPotential));
    const coffeeEst = Math.round(coffeeCups * unit);
    const estTotal = est.netDoor + coffeeEst;
    const tone = show.accent || 'red';
    const sealed = missing || blocked;
    const cls = `req req__band--${tone} ${selected ? 'is-selected' : ''} ${sealed ? 'is-locked req--locked' : ''} ${blocked ? 'req--closed' : ''}`;

    const notes = [];
    if (show.requires) {
      notes.push(`<span class="req__note ${s.licenses[show.requires] ? 'req__note--good' : 'req__note--warn'}">${show.requiresLabel}: ${s.licenses[show.requires] ? 'OK' : 'missing'}</span>`);
    }
    if (hasOrder(s, '44')) {
      notes.push(`<span class="req__note req__note--warn">Notice 44: door −${isProtestActiveNow(s) ? '10' : '20'}%</span>`);
    }
    if (est.guard > 0) {
      notes.push(`<span class="req__note req__note--warn">44-A door staff −${money(est.guard)}</span>`);
    }
    if (hasOrder(s, 'B') && unit < C.COFFEE_PRICE && show.special !== 'protest') {
      notes.push(`<span class="req__note ${unit === 0 ? 'req__note--warn' : 'req__note--info'}">44-B: coffee ${unit === 0 ? 'pays $0' : 'halved to ' + price(unit)}</span>`);
    }
    if (show.special === 'protest') {
      notes.push('<span class="req__note req__note--info">Halves order effects</span>');
    }
    if (hasOrder(s, 'C') && show.key !== 'protest' && !blocked) {
      notes.push(`<span class="req__note req__note--good">Under 44-C cap (${crowdLimit(s)})</span>`);
    }
    if (s.doorBuff) notes.push('<span class="req__note req__note--good">Rollerdog: +15% door</span>');
    if (show.major) notes.push('<span class="req__note req__note--info">Major bill · +2 heat</span>');

    let stamp = '';
    if (blocked) stamp = `<div class="req__stamp">CANCELLED · 44-C</div>`;
    else if (missing) stamp = `<div class="req__stamp">LICENSE NEEDED</div>`;

    let button;
    if (missing) {
      button = `<button class="btn req__req-btn" type="button" data-request-license="${show.requires}">GET ${esc(show.requiresLabel.toUpperCase())} · ${money(licenseCost(show.requires))}</button>`;
    } else if (blocked) {
      button = `<button class="btn req__btn" type="button" disabled>CAPPED BY 44-C</button>`;
    } else if (selected) {
      button = `<button class="btn req__btn" type="button" data-pick-offer="${esc(offer.uid)}">TAKE OFF BILL</button>`;
    } else if (full) {
      button = `<button class="btn req__btn" type="button" disabled>BILL FULL</button>`;
    } else {
      button = `<button class="btn req__btn" type="button" data-pick-offer="${esc(offer.uid)}">ADD TO BILL ${icon('arrow')}</button>`;
    }

    const blockNote = blocked
      ? `<span class="req__blocked-note">Projected crowd ${est.crowd} exceeds Notice 44-C cap of ${crowdLimit(s)}.</span>`
      : full
        ? '<span class="req__blocked-note">Two shows is the whole bill.</span>'
        : '';

    const heat = show.attention > 0 ? `+${show.attention}` : `${show.attention}`;
    return `
      <article class="${cls}" data-offer-card="${esc(offer.uid)}">
        ${stamp}
        <div class="req__band req__band--${tone}">
          <span class="req__band-left"><span class="req__band-num">REQ ${String(idx + 1).padStart(2, '0')}</span>${esc(show.side)}</span>
          <span class="req__band-crowd">${est.crowd} projected</span>
        </div>
        <div class="req__body">
          <p class="req__type">${esc(show.label)}</p>
          <h2 class="req__act">${esc(offer.act)}</h2>
          <p class="req__from">${esc(offer.from || 'Kansas City, MO')}</p>
          <p class="req__blurb">${esc(show.blurb)}</p>
          <div class="req__stats">
            ${show.special === 'protest'
              ? `<div class="req-stat"><span class="req-stat__label">Door to ACLU</span><span class="req-stat__value">${money(est.aclu)} <small>100% of door</small></span></div>`
              : `<div class="req-stat"><span class="req-stat__label">Your door take</span><span class="req-stat__value">${money(est.venue)} <small>${show.key === 'community' ? 'donation' : 'after split'}</small></span></div>`}
            <div class="req-stat"><span class="req-stat__label">Coffee estimate</span><span class="req-stat__value">${money(coffeeEst)} <small>${coffeeCups} cup${coffeeCups === 1 ? '' : 's'}</small></span></div>
            <div class="req-stat"><span class="req-stat__label">Reputation</span><span class="req-stat__value">+${show.rep}★</span></div>
            <div class="req-stat"><span class="req-stat__label">Order attention</span><span class="req-stat__value">${heat} heat</span></div>
          </div>
          <div class="req__rule">${esc(show.doorRule)}. ${esc(show.coffeeNote)}</div>
          <div class="req__notes">${notes.join('')}</div>
          <div class="req__foot">
            <div class="req__est">
              <small>Est. venue take</small>
              <b class="${estTotal < 60 ? 'is-low' : ''}">≈ ${money(estTotal)}</b>
              <span>door ${money(est.netDoor)} + coffee ${money(coffeeEst)}</span>
            </div>
            <div class="req__actions">
              ${button}
              ${blockNote}
            </div>
          </div>
        </div>
      </article>`;
  }

  function billSlotHTML(uid, slotIdx) {
    if (!uid) {
      return `
        <div class="bill-slot">
          <span class="bill-slot__empty">${slotIdx === 0 ? 'Slot 1 open — one show helps with the tax bill.' : 'Slot 2 open — two shows usually cover it.'}</span>
        </div>`;
    }
    const offer = getOffer(uid);
    if (!offer) return '<div class="bill-slot"></div>';
    const show = FH.SHOWS[offer.type];
    return `
      <div class="bill-slot is-filled">
        <div class="bill-slot__info">
          <span class="bill-slot__act">${esc(offer.act)}</span>
          <span class="bill-slot__type">${esc(show.label)}</span>
        </div>
        <button class="bill-slot__remove" type="button" data-pick-offer="${esc(uid)}" aria-label="Remove ${esc(offer.act)} from the bill">${icon('x')}</button>
      </div>`;
  }

  function renderBookingPhase() {
    const root = $('#phase-root');
    ensureOffers(s);
    reconcileBill();
    const ledger = buildLedger(s, { tip: 0 });
    const hasShows = s.bill.length > 0;
    const cards = s.offers.map((o, i) => offerCardHTML(o, i)).join('');
    const slots = [0, 1].map((i) => billSlotHTML(s.bill[i], i)).join('');
    const rows = [
      `<div class="bill__row"><span>Cash on hand</span><b>${money(s.cash)}</b></div>`,
      ledger.lines.length
        ? ledger.lines.map((l) => {
            const parts = [];
            if (l.show.special === 'protest') {
              parts.push(`<div class="bill__row"><span>ACLU door (${esc(l.offer.act)})</span><b>${money(l.aclu)}</b></div>`);
            } else if (l.show.key === 'community') {
              parts.push(`<div class="bill__row"><span>Donation jar (${esc(l.offer.act)})</span><b>+${money(l.donation)}</b></div>`);
            } else {
              parts.push(`<div class="bill__row"><span>Venue door · ${esc(FH.SHOWS[l.offer.type].label)}</span><b>+${money(l.venueDoor)}</b></div>`);
            }
            if (l.coffeeSold > 0 || l.coffeePotential > 0) {
              parts.push(`<div class="bill__row"><span>Coffee · ${l.coffeeSold} cup${l.coffeeSold === 1 ? '' : 's'}${l.coffeeUnit === 0 ? ' (44-B: $0)' : ''}</span><b>+${money(l.coffeeRev)}</b></div>`);
            }
            return parts.join('');
          }).join('')
        : '',
      ledger.fees > 0 ? `<div class="bill__row bill__row--neg"><span>Door staffing (44-A)</span><b>−${money(ledger.fees)}</b></div>` : '',
      `<div class="bill__row bill__row--neg"><span>Repair jar</span><b>−${money(C.REPAIR)}</b></div>`,
      ledger.ioU > 0 ? `<div class="bill__row bill__row--neg"><span>Community IOU</span><b>−${money(ledger.ioU)}</b></div>` : '',
      `<div class="bill__row bill__row--neg"><span>Property tax bill</span><b>−${money(C.RENT)}</b></div>`,
      `<div class="bill__row bill__row--big ${ledger.cashAfter >= 0 ? 'bill__row--pos' : 'bill__row--neg'}"><span>After taxes</span><b>${signedMoney(ledger.cashAfter)}</b></div>`,
    ].join('');

    let warn;
    if (!hasShows) {
      warn = `<div class="bill__warn">${icon('info')}<span>No shows booked. No door, no coffee, and the ${money(ledger.rent)} tax bill is still due Friday.</span></div>`;
    } else if (ledger.cashAfter < 0) {
      warn = `<div class="bill__warn">${icon('eye')}<span>Projected short <b>${money(-ledger.cashAfter)}</b> on the tax bill${ledger.stockAfter <= 0 ? ' — and the urn will be empty' : ''}.</span></div>`;
    } else {
      warn = `<div class="bill__warn bill__warn--ok">${icon('check')}<span>Tax bill covered${ledger.halved ? ' (protest halving active)' : ''}. About <b>${money(ledger.cashAfter)}</b> left over before tips.</span></div>`;
    }

    root.innerHTML = `
      <div class="phase-head">
        <div>
          <div class="phase-head__kicker">WEEK ${s.week} OF ${C.MAX_WEEKS} · PHASE 1 OF 4</div>
          <h1>Book the week</h1>
          <p>Pick one or two shows from the week’s requests. Every show brings door money, coffee sales, and attention from the county. One show helps with the tax bill; two shows carry the week — if the room holds.</p>
        </div>
        <span class="phase-head__stamp">${s.week >= C.MAX_WEEKS ? 'LAST WEEK · MAKE IT COUNT' : 'TAX BILL ' + money(ledger.rent) + ' DUE FRIDAY'}</span>
      </div>
      <div class="booking-layout">
        <div class="request-grid">${cards}</div>
        <aside class="booking-side" aria-label="Tonight's bill">
          <button class="booking-side__toggle" type="button" data-toggle-bill>
            <span>THE BILL · ${s.bill.length}/2 SHOWS</span>
            <span class="booking-side__total">≈ ${money(ledger.cashAfter)}</span>
          </button>
          <section class="bill">
            <div class="bill__head">
              <h2>The Bill</h2>
              <span>${s.bill.length}/2 SHOWS${s.doorBuff ? ' · +15% DOOR' : ''}</span>
            </div>
            <div class="bill__slots">${slots}</div>
            <div class="bill__totals">${rows}</div>
            ${warn}
            ${hasShows
              ? `<button class="btn btn--primary bill__cta" type="button" data-start-show>START SHOW NIGHT ${icon('arrow')}</button>`
              : `<button class="btn btn--primary bill__cta" type="button" disabled>ADD A SHOW TO START</button>
                 <div class="bill__rest"><button class="link-btn" type="button" data-skip-week>Run no shows this week →</button></div>`}
            <div class="bill__rest" style="display:flex;gap:6px;justify-content:center;flex-wrap:wrap">
              <button class="btn btn--sm btn--dark" type="button" data-open-upkeep>${icon('wrench')} UPKEEP &amp; LICENSES</button>
              <button class="btn btn--sm btn--dark" type="button" data-open-map>${icon('map')} ${s.errandUsed ? 'MAP · ERRAND USED' : 'RUN AN ERRAND'}</button>
            </div>
            <p class="bill__hint">Errands are free, one per week. Lobby active orders for 5★ from the bar above.</p>
          </section>
          ${howdyTipHTML()}
        </aside>
      </div>`;

    // Keep an obvious exit when the bill is empty.
    if (!hasShows) {
      // The skip link is rendered inside the bill above.
    }
  }

  /* ------------------------------------------------------------
     PHASE 2 — SHOW NIGHT
     ------------------------------------------------------------ */
  const STAGE_LABEL = {
    toilet: 'TOILET',
    ancientToilet: '1931 TOILET',
    breaker: 'BREAKER',
    roof: 'ROOF LEAK',
    guard: 'ARGUMENT',
    echo: 'THE ECHO',
  };

  function currentOffer() {
    const uid = (s.bill || [])[s.currentShow];
    return uid ? getOffer(uid) : null;
  }

  function ensureShowProgress() {
    if (!s.showProgress || typeof s.showProgress !== 'object') s.showProgress = {};
    (s.bill || []).forEach((uid) => {
      if (!s.showProgress[uid]) s.showProgress[uid] = { done: [] };
      if (!Array.isArray(s.showProgress[uid].done)) s.showProgress[uid].done = [];
    });
  }

  function payHelper(points) {
    let n = Math.max(0, points || 1);
    while (n > 0) {
      s.cash -= 15;
      s.totals.helperFees = (s.totals.helperFees || 0) + 15;
      n -= 1;
    }
  }

  function spendEnergy(n, why) {
    let left = Math.max(0, n || 0);
    let paid = 0;
    while (left > 0) {
      if (s.stamina > 0) s.stamina -= 1;
      else { s.cash -= 15; s.totals.helperFees = (s.totals.helperFees || 0) + 15; paid += 1; }
      left -= 1;
    }
    if (paid > 0) toast(`Running on fumes${why ? ' (' + why + ')' : ''}: a friend lends a hand for ${money(paid * 15)}.`, 'bad', '💸');
  }

  function openTask(task) {
    if (taskBusy) return;
    const offer = currentOffer();
    if (!offer) return;
    const prog = s.showProgress[offer.uid];
    if (!prog || prog.done.includes(task.type)) return;

    taskBusy = true;
    FH.Audio.sfx('click');
    const handlers = {
      wear(n, msg) {
        spendEnergy(typeof n === 'number' ? n : 1, task.type);
        if (msg) toast(msg, 'bad', '⚡');
        updateHUD();
      },
      zap() {
        FH.Audio.sfx('zap');
        spendEnergy(1, 'zapped');
        toast('Zapped! The breaker bites. −1 energy.', 'bad', '⚡');
        updateHUD();
      },
      fee(n) {
        payHelper(n || 1);
        toast(`A helper was called in: −${money((n || 1) * 15)}.`, 'bad', '💸');
        updateHUD();
      },
    };

    FH.Minigames.open({ type: task.type, title: TASK_INFO[task.type].title }, handlers)
      .then((res) => {
        taskBusy = false;
        finishTask(offer, task, res || { meta: {} });
      })
      .catch((err) => {
        taskBusy = false;
        console.error('Minigame failed:', err);
        renderPhase();
      });
  }

  function finishTask(offer, task, res) {
    if (!s || s.phase !== 'show') return;
    const prog = s.showProgress[offer.uid];
    if (!prog) return;
    const meta = (res && res.meta) || {};
    if (!prog.done.includes(task.type)) prog.done.push(task.type);

    switch (task.type) {
      case 'toilet': {
        spendEnergy(1, 'toilet');
        FH.Audio.sfx('success');
        toast('Toilet plunged. −1 energy.', 'good', '🚽');
        break;
      }
      case 'ancientToilet': {
        spendEnergy(1, 'ancient toilet');
        s.flags.plumber = true;
        s.achievements.plumber = true;
        s.howdyJoy = (s.howdyJoy || 0) + 1;
        FH.Audio.sfx('howdy');
        toast('The 1931 toilet flushes! “Cross-Century Plumber” unlocked.', 'good', '🏆');
        break;
      }
      case 'breaker': {
        spendEnergy(1, 'breaker');
        FH.Audio.sfx('success');
        toast(`Breaker reset${meta.zaps ? ` after ${meta.zaps} zap${meta.zaps === 1 ? '' : 's'}` : ''}. −1 energy.`, 'good', '⚡');
        break;
      }
      case 'roof': {
        const dmg = Math.max(0, Number(meta.damage) || 0);
        if (dmg > 0) {
          s.cash -= dmg;
          s.totals.leakDamage = (s.totals.leakDamage || 0) + dmg;
          FH.Audio.sfx(dmg > 24 ? 'tear' : 'splash');
          toast(`Roof drips hit the mixing desk: −${money(dmg)} damage.`, dmg > 24 ? 'bad' : 'info', '💧');
        } else {
          FH.Audio.sfx('success');
          toast('Every bucket caught. The desk stayed dry.', 'good', '🪣');
        }
        break;
      }
      case 'guard': {
        if (meta.choice === 'coffee') {
          s.coffee = Math.max(0, s.coffee - 3);
          FH.Audio.sfx('success');
          toast('Handed over a cup: −3 coffee, no reputation hit.', 'good', '☕');
        } else {
          addRep(-2);
          FH.Audio.sfx('fail');
          toast('Argument still going at load-out. −2★.', 'bad', '★');
        }
        break;
      }
      case 'echo': {
        addRep(2);
        s.achievements.echo = true;
        s.howdyJoy = (s.howdyJoy || 0) + 1;
        FH.Audio.sfx('ghost');
        toast('The dead stay for the encore. +2 Reputation.', 'good', '👻');
        break;
      }
      default:
        break;
    }

    const show = FH.SHOWS[offer.type];
    const allDone = show.taskSet.every((t) => prog.done.includes(t));
    if (allDone) {
      s.showsRun = (s.showsRun || 0) + 1;
      const gainedRep = addRep(show.rep || 0);
      addAttention(show.attention || 0);
      s.howdyJoy = (s.howdyJoy || 0) + 1;
      if (show.special === 'protest') {
        s.protestUntil = Math.max(s.protestUntil || 0, s.week + 1);
      }
      s.gigDone = offer.uid;
      s.currentShow = (s.currentShow || 0) + 1;
      save();
      updateHUD();
      renderPhase();
      return;
    }

    save();
    updateHUD();
    renderPhase();
  }

  function renderGigDone() {
    const root = $('#phase-root');
    const offer = getOffer(s.gigDone);
    if (!offer) { s.gigDone = null; s.phase = 'settle'; save(); renderPhase(); return; }
    const show = FH.SHOWS[offer.type];
    const nextUid = (s.bill || [])[s.currentShow];
    const nextOffer = nextUid ? getOffer(nextUid) : null;
    root.innerHTML = `
      <div class="gig-done">
        <div class="tag gig-done__stamp">${s.bill.length > 1 ? `SHOW ${s.currentShow} OF ${s.bill.length} DONE` : 'SHOW COMPLETE'}</div>
        <div class="gig-done__kicker">WEEK ${s.week} · ${esc(show.side)} · PROBLEMS SOLVED</div>
        <h2>THAT’S A WRAP.</h2>
        <div class="gig-done__act">${esc(offer.act)} — ${esc(show.label)}</div>
        <p>${show.special === 'protest'
          ? 'No permit. The show goes on anyway. 100% of door goes to the ACLU of Missouri — next week’s notices land at half strength.'
          : show.special === 'cemetery'
            ? 'The dead settle back into the headstones. The groundskeeper tips his cap. You pack the generator before the mist notices.'
            : show.special === 'ruins'
              ? 'The old ward holds its breath, then cheers. Somewhere in the east wing, a 1931 toilet gurgles in triumph.'
              : show.special === 'reservoir'
                ? 'The last song carries over the water. You coil the cables and count the door money by flashlight.'
                : show.special === 'slabs'
                  ? 'The amps cool off on the concrete. You pack up the cables and count the door money.'
                  : 'The last chord rings out, the crowd files past the coffee urn, and the toilet does not overflow on anyone important. The door money is counted at the front table.'}
        </p>
        <p style="margin-bottom:18px"><b>+${show.rep}★ Reputation</b> · <b>${show.attention > 0 ? '+' : ''}${show.attention} Order Attention</b></p>
        <button class="btn btn--primary btn--lg" type="button" data-gig-next>${nextOffer ? `NEXT SHOW: ${esc(nextOffer.act)} ${icon('arrow')}` : `COUNT THE MONEY ${icon('arrow')}`}</button>
      </div>`;
  }

  function renderShowPhase() {
    const root = $('#phase-root');
    if (!(s.bill || []).length) {
      s.phase = 'settle';
      save();
      renderPhase();
      return;
    }
    if (s.gigDone) { renderGigDone(); return; }
    if (s.currentShow >= s.bill.length) {
      s.phase = 'settle';
      s.gigDone = null;
      save();
      renderPhase();
      return;
    }
    ensureShowProgress();
    const offer = currentOffer();
    if (!offer) { s.phase = 'settle'; save(); renderPhase(); return; }
    const show = FH.SHOWS[offer.type];
    const prog = s.showProgress[offer.uid];
    const tasks = show.taskSet;
    const doneCount = tasks.filter((t) => prog.done.includes(t)).length;
    const nextTaskType = tasks.find((t) => !prog.done.includes(t));
    const howdyLine = nextTaskType ? HOWDY_SHOW_LINES[nextTaskType] : '“That’s the last problem! Count the money, kid.”';

    let venueCls = '';
    let signA = 'FAREWELL';
    let signB = 'HOWDY';
    if (show.sideKey === 'howdy') venueCls = 'venue--howdy';
    else if (show.sideKey === 'cemetery') { venueCls = 'venue--cemetery'; signA = 'TOMB'; signB = 'PUNK'; }
    else if (show.sideKey === 'ruins') { venueCls = 'venue--ruins'; signA = 'RUINS'; signB = 'BENEFIT'; }
    else if (show.sideKey === 'reservoir') { venueCls = 'venue--ruins'; signA = 'RESERVOIR'; signB = 'SHOW'; }
    else if (show.sideKey === 'slabs') { venueCls = 'venue--street'; signA = 'THE'; signB = 'SLABS'; }
    else if (show.sideKey === 'street') { venueCls = 'venue--street'; signA = 'ACLU'; signB = 'BENEFIT'; }

    const hotspots = tasks.filter((t) => !prog.done.includes(t)).map((t) => `
      <button class="hotspot hotspot--${t}" type="button" data-hotspot="${t}" aria-label="${esc(TASK_INFO[t].title)}">
        <span class="hotspot__ring"><span class="hotspot__icon">${TASK_INFO[t].ico}</span></span>
        <span class="hotspot__label">${STAGE_LABEL[t] || TASK_INFO[t].short}</span>
      </button>`).join('');

    const listItems = tasks.map((t) => {
      const done = prog.done.includes(t);
      const info = TASK_INFO[t];
      return `
        <li>
          <button class="setlist-item ${done ? 'is-done' : ''}" type="button" ${done ? 'disabled' : ''} data-hotspot="${t}">
            <span class="setlist-item__ico">${info.ico}</span>
            <span class="setlist-item__txt"><b>${esc(info.title)}</b><small>${esc(info.hint)}</small></span>
            <span class="setlist-item__go">${done ? 'DONE ✓' : 'FIX →'}</span>
          </button>
        </li>`;
    }).join('');

    root.innerHTML = `
      <div class="phase-head">
        <div>
          <div class="phase-head__kicker">WEEK ${s.week} OF ${C.MAX_WEEKS} · PHASE 2 OF 4 · SHOW ${s.currentShow + 1} OF ${s.bill.length}</div>
          <h1>Work the night</h1>
          <p>${esc(show.taskFlavor)}</p>
        </div>
        <span class="phase-head__stamp">${esc(show.side)} · ${doneCount}/${tasks.length} FIXED</span>
      </div>
      <div class="show-layout">
        <div class="show-main">
          <div class="show-marquee">
            <span class="show-marquee__act">${esc(offer.act)} · ${esc(show.label)}</span>
            <span class="show-marquee__slot">TAP THE FLASHING PROBLEMS · ${esc(show.doorRule)}</span>
          </div>
          <div class="venue ${venueCls}">
            <div class="venue__sky"></div>
            <div class="venue__roof"></div>
            <div class="venue__wall"></div>
            <div class="venue__floor"></div>
            <div class="venue__sign"><span>${signA}</span><i>/</i><span>${signB}</span></div>
            <div class="venue__wire"></div>
            <div class="venue__stain"></div>
            <div class="venue__rain"></div>
            <div class="venue__moon"></div>
            <div class="venue__scenery"></div>
            <div class="venue__stage">${FH.Art.band()}</div>
            <div class="venue__crowd">${FH.Art.crowd()}</div>
            <div class="venue__door"></div>
            <div class="venue__bar"></div>
            <div class="venue__fuse"></div>
            <div class="venue__howdy">
              ${howdy('')}
              <div class="venue__howdy-bubble">${nextTaskType ? '“Tap the flashing problem, kid.”' : '“One more and we’re golden!”'}</div>
            </div>
            <span class="venue__plaque">6515 STADIUM DR · LEEDS</span>
            ${hotspots}
          </div>
        </div>
        <aside class="show-side" aria-label="Problems to fix">
          <section class="setlist">
            <div class="setlist__head">
              <h2>Setlist</h2>
              <span class="setlist__count">${doneCount} / ${tasks.length} FIXED</span>
            </div>
            <p class="setlist__hint">Fix every problem before the last band finishes. Energy pays for the work; helpers cost $15 when you’re running on fumes.</p>
            <ul class="setlist__list">${listItems}</ul>
            <div class="setlist__howdy">
              ${howdy('')}
              <p>${howdyLine}</p>
            </div>
          </section>
          ${howdyTipHTML()}
        </aside>
      </div>`;

    if (nextTaskType) {
      // Bring the first problem into view once, without stealing scroll after hot interactions.
      const card = root.querySelector(`.hotspot--${nextTaskType}`);
      if (card && typeof card.scrollIntoView === 'function' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        // no-op: venue is already visible at top of phase
      }
    }
  }

  function startShowNight() {
    reconcileBill();
    if (!s.bill.length) { goPhase('settle'); return; }
    s.phase = 'show';
    s.currentShow = 0;
    s.gigDone = null;
    ensureShowProgress();
    const hasProtest = s.bill.some((uid) => {
      const o = getOffer(uid);
      return o && o.type === 'protest';
    });
    if (hasProtest) s.protestUntil = Math.max(s.protestUntil || 0, s.week + 1);
    FH.Audio.sfx('click');
    save();
    updateHUD();
    renderOrdersBar();
    renderPhase();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function skipWeek() {
    if (!s) return;
    s.bill = [];
    s.currentShow = 0;
    s.gigDone = null;
    s.tip = 0;
    toast('No shows. No door, no coffee. Bill still due Friday.', 'bad', '🕸️');
    goPhase('settle');
  }

  function gigNext() {
    if (!s || s.phase !== 'show') return;
    s.gigDone = null;
    FH.Audio.sfx('click');
    if (s.currentShow >= (s.bill || []).length) {
      goPhase('settle');
      return;
    }
    save();
    updateHUD();
    renderPhase();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ------------------------------------------------------------
     PHASE 3 — SETTLEMENT
     ------------------------------------------------------------ */
  function tipRep(amount) {
    return { 0: 0, 10: 1, 25: 2, 50: 3 }[amount] || 0;
  }

  function renderSettlementPhase() {
    const root = $('#phase-root');
    let ledger = buildLedger(s, { tip: s.tip });
    if (s.tip > 0 && (!ledger.lines.length || ledger.cashAfter < 0)) {
      s.tip = 0;
      ledger = buildLedger(s, { tip: 0 });
    }
    const short = ledger.cashAfter < 0;
    const canBail = short && s.week < C.MAX_WEEKS;

    const rline = (label, amt, cls, sub) => `
      <div class="rline ${cls || ''}">
        <span class="rline__label">${label}${sub ? `<small>${sub}</small>` : ''}</span>
        <span class="rline__amt">${amt}</span>
      </div>`;

    let doorRows = '';
    if (!ledger.lines.length) {
      doorRows = '<div class="receipt__empty">No shows. No door. Just the hum of the coffee urn and the county’s calendar.</div>';
    } else {
      ledger.lines.forEach((l) => {
        doorRows += rline(`<b>${esc(l.offer.act)}</b>`, '', 'rline--show', `${esc(l.show.label)} · ${l.crowd} people · ${price(l.ticket)} suggested`);
        if (l.show.special === 'protest') {
          doorRows += rline('Door to ACLU of Missouri', `−${money(l.aclu)}`, 'rline--minus', '100% of door · not venue income');
        } else if (l.show.key === 'community') {
          doorRows += rline('Donation jar', `+${money(l.donation)}`, 'rline--plus', 'after the mutual-aid cut');
        } else {
          doorRows += rline('Door gross', money(l.doorGross), '', `${l.crowd} × ${price(l.ticket)}${ledger.doorMult !== 1 ? ` · ${Math.round(ledger.doorMult * 100)}% multiplier` : ''}`);
          doorRows += rline('Band cut', `−${money(l.bandCut)}`, 'rline--minus', `${Math.round((l.show.bandShare || 0) * 100)}% to the band`);
          doorRows += rline('Venue door', `+${money(l.venueDoor)}`, 'rline--plus');
        }
        if (l.guard > 0) {
          doorRows += rline('Door staffing (44-A)', `−${money(l.guard)}`, 'rline--minus', 'extra hands at the door');
        }
      });
    }

    let coffeeRows = '';
    if (!ledger.lines.length) {
      coffeeRows = rline('Coffee', money(0), '', 'nobody played, nobody drank');
    } else if (ledger.sum.coffeeCups === 0) {
      coffeeRows = rline('Coffee', money(0), '', ledger.stockAfter <= 0 ? 'The urn was empty before load-in.' : 'Nobody bought a cup. It happens.');
    } else {
      coffeeRows = rline(`Coffee · ${ledger.sum.coffeeCups} cup${ledger.sum.coffeeCups === 1 ? '' : 's'}`, `+${money(ledger.sum.coffeeRevenue)}`, 'rline--plus', `@ ${price(ledger.unitPrice)} a cup${ledger.unitPrice === 0 ? ' · Notice 44-B: no catering license' : ''}`);
    }

    let feeRows = '';
    if (ledger.fees > 0) feeRows += rline('Door-staff fees', `−${money(ledger.fees)}`, 'rline--minus');
    feeRows += rline('Repair reserve', `−${money(ledger.repair)}`, 'rline--minus', 'roof, toilet, breaker — the holy trinity');
    if (ledger.tip > 0) feeRows += rline('Band tip', `−${money(ledger.tip)}`, 'rline--minus', `+${tipRep(ledger.tip)}★ Reputation`);
    if (ledger.ioU > 0) feeRows += rline('Community IOU', `−${money(ledger.ioU)}`, 'rline--minus', 'last week’s bailout, settled tonight');
    feeRows += rline('Property tax bill', `−${money(C.RENT)}`, 'rline--minus', 'the county does not take coffee');

    const tipDefs = [
      { amount: 0, label: 'Keep every dollar', desc: 'The band gets their split and a handshake. No extra Reputation.' },
      { amount: 10, label: 'Tip $10', desc: 'Gas money for the van. +1★.' },
      { amount: 25, label: 'Tip $25', desc: 'Strings and tacos. +2★.' },
      { amount: 50, label: 'Tip $50', desc: 'A legend’s tip. +3★. The tax bill is still due.' },
    ];
    const tipButtons = tipDefs.map((t) => {
      const test = buildLedger(s, { tip: t.amount });
      const disabled = t.amount > 0 && (!test.lines.length || test.cashAfter < 0);
      const picked = s.tip === t.amount;
      return `
        <button class="tip-option ${picked ? 'is-picked' : ''}" type="button" data-tip="${t.amount}" ${disabled ? 'disabled' : ''}>
          <span class="tip-option__main"><b>${t.label}</b><small>${t.desc}</small></span>
          <span class="tip-option__gain">${t.amount === 0 ? 'NO ★' : `+${tipRep(t.amount)}★`}</span>
        </button>`;
    }).join('');

    const alerts = [];
    if (short) {
      alerts.push(`<div class="settle-alert settle-alert--bad">${icon('x')}<span><b>Tax bill short by ${money(ledger.rentShortBy)}.</b> ${canBail ? 'Somebody in the room has a pen.' : 'The county posts locks tonight.'}</span></div>`);
    } else {
      alerts.push(`<div class="settle-alert settle-alert--good">${icon('check')}<span>Tax bill covered. <b>${money(ledger.cashAfter)}</b> stays in the coffee-can bank.</span></div>`);
    }
    if (s.attention >= 8) {
      alerts.push(`<div class="settle-alert settle-alert--bad">${icon('eye')}<span>Order attention <b>${s.attention}/${C.ATTENTION_MAX}</b> — ${C.ATTENTION_MAX - s.attention} from a forced shutdown.</span></div>`);
    }
    if (ledger.stockAfter <= 0) {
      alerts.push(`<div class="settle-alert">${icon('cup')}<span>The urn will be dry next week. Restock 50 cups for $50 in Upkeep.</span></div>`);
    }
    if (ledger.halved) {
      alerts.push(`<div class="settle-alert settle-alert--good">${icon('people')}<span>Protest halving is active: the county’s notices land at half strength.</span></div>`);
    }

    root.innerHTML = `
      <div class="phase-head">
        <div>
          <div class="phase-head__kicker">WEEK ${s.week} OF ${C.MAX_WEEKS} · PHASE 3 OF 4 · FRIDAY SETTLEMENT</div>
          <h1>Count the money</h1>
          <p>Door, coffee, fees, the repair jar, and the $400 property-tax bite. Decide how much the band earned beyond their split.</p>
        </div>
        <span class="phase-head__stamp">${s.bill.length ? `${s.bill.length} SHOW${s.bill.length === 1 ? '' : 'S'} SETTLED` : 'NO SHOWS · TAX BILL STILL DUE'}</span>
      </div>
      <div class="settle-layout">
        <div class="receipt-wrap">
          <article class="receipt">
            <div class="receipt__head">
              <div class="receipt__brand">FAREWELL<i>/</i>HOWDY</div>
              <div class="receipt__meta">Week ${s.week} · Friday<br>6515 / 6523 Stadium Dr<br>Leeds, Kansas City, MO</div>
            </div>
            ${short ? `<div class="receipt__stamp-short">SHORT<br>${money(ledger.rentShortBy)}</div>` : ''}
            <div class="receipt__section">
              <div class="receipt__section-title">Door &amp; donations</div>
              ${doorRows}
            </div>
            <div class="receipt__section">
              <div class="receipt__section-title">The coffee urn</div>
              ${coffeeRows}
            </div>
            <div class="receipt__section">
              <div class="receipt__section-title">Withholding</div>
              ${feeRows}
            </div>
            <div class="receipt__section">
              ${rline('Cash before taxes', money(ledger.cashBeforeRent), 'rline--total')}
              ${rline('CASH AFTER TAXES', `<span data-roll="after">${money(ledger.cashAfter)}</span>`, 'rline--grand ' + (short ? 'rline--minus' : 'rline--plus'))}
            </div>
            <p class="receipt__foot">NO REFUNDS · NO HOT WATER · THANK YOU FOR SUPPORTING DIY</p>
          </article>
        </div>
        <aside class="settle-side">
          <section class="settle-card settle-card--dark">
            <h3 class="settle-card__title">Friday night math</h3>
            <div class="settle-cash">
              <div class="settle-cash__big"><small>Venue revenue</small><span data-roll="rev" data-roll-sign="1">${signedMoney(ledger.revenue)}</span></div>
              <div class="settle-cash__split">
                <span>Cash before taxes <b data-roll="before">${money(ledger.cashBeforeRent)}</b></span>
                <span>Tax bill <b class="is-bad">−${money(ledger.rent)}</b></span>
                <span>After taxes <b class="${short ? 'is-bad' : 'is-good'}" data-roll="after">${money(ledger.cashAfter)}</b></span>
              </div>
            </div>
            <div class="settle-alerts">${alerts.join('')}</div>
          </section>
          <section class="settle-card">
            <h3 class="settle-card__title">Tip the band · buy reputation</h3>
            <div class="tip-options">${tipButtons}</div>
            <p class="tip-note">Tips come out before the tax bill. Reputation opens the cemetery at 15★ and the Ruins at 30★. You have ${s.rep}★.</p>
          </section>
          ${canBail ? `
          <section class="bailout">
            <div class="bailout__head"><span>Community IOU</span><span>Week ${s.week} → ${s.week + 1}</span></div>
            <p>The room covers <b>${money(ledger.rentShortBy)}</b> tonight. Sign here: next Friday the tax bill reads <b>${money(ledger.rent + ledger.rentShortBy)}</b>, Order attention +1, Reputation −2★.</p>
            <button class="btn btn--primary" type="button" data-take-bailout>SIGN THE IOU · KEEP THE WEEK ${icon('arrow')}</button>
            <button class="link-btn" type="button" data-settle>Refuse. The county posts locks →</button>
          </section>`
          : `<button class="btn btn--primary btn--lg settle-cta" type="button" data-settle>${short ? 'SETTLE — TAX BILL SHORT' : 'SIGN OFF &amp; PAY THE TAX BILL'} ${icon('arrow')}</button>`}
          <p class="settle-back">Settlement is final. Tips and the tax bill are withheld automatically.</p>
          <p class="sr-only" id="settle-live" aria-live="polite"></p>
        </aside>
      </div>`;
    runCashRush(root, { rev: ledger.revenue, before: ledger.cashBeforeRent, after: ledger.cashAfter }, short);
  }

  /* Cash Rush — totals count up in money-green, then the Sign button wakes. */
  let rushPrev = { rev: 0, before: 0, after: 0 };
  let rushId = 0;
  function runCashRush(root, to, short) {
    const id = ++rushId;
    const cta = root.querySelector('.settle-cta');
    const live = root.querySelector('#settle-live');
    const marks = Array.from(root.querySelectorAll('[data-roll]'));
    const DUR = 1400;
    let finished = false;
    let guard = 0;
    const paint = (valueFor) => marks.forEach((el) => {
      const n = Math.round(valueFor(el.dataset.roll));
      el.textContent = el.dataset.rollSign ? signedMoney(n) : money(n);
    });
    const done = () => {
      if (finished || id !== rushId) return;
      finished = true;
      if (guard) clearTimeout(guard);
      paint((k) => to[k]); // guarantee final numbers even if frames stalled
      if (cta) {
        cta.disabled = false;
        if (!short) cta.classList.add('is-ready');
      }
      marks.forEach((el) => el.classList.remove('is-rolling'));
      if (live) live.textContent = short
        ? `Cash after taxes ${money(to.after)}. Tax bill short.`
        : `Cash after taxes ${money(to.after)}.`;
      rushPrev = to;
    };
    guard = setTimeout(done, DUR + 400);
    if (!marks.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      done();
      return;
    }
    if (cta) { cta.disabled = true; cta.classList.remove('is-ready'); }
    marks.forEach((el) => el.classList.add('is-rolling'));
    const from = rushPrev;
    const t0 = performance.now();
    const tick = (now) => {
      if (finished || id !== rushId) return;
      const p = Math.min(1, (now - t0) / DUR);
      const e = p >= 1 ? 1 : 1 - Math.pow(2, -10 * p); // easeOutExpo
      paint((k) => from[k] + (to[k] - from[k]) * e);
      if (p < 1) requestAnimationFrame(tick);
      else done();
    };
    requestAnimationFrame(tick);
  }

  function chooseTip(amount) {
    if (!s) return;
    const n = Number(amount) || 0;
    const test = buildLedger(s, { tip: n });
    if (n > 0 && (!test.lines.length || test.cashAfter < 0)) {
      toast(`That tip leaves you ${money(-test.cashAfter)} short on Friday.`, 'bad', '✕');
      return;
    }
    s.tip = n;
    FH.Audio.sfx(n > 0 ? 'cash' : 'deselect');
    save();
    updateHUD();
    renderPhase();
  }

  function doSettle(opts) {
    if (!s || s.phase !== 'settle') return;
    const ledger = buildLedger(s, { tip: s.tip });
    const repGain = tipRep(ledger.tip);
    const prevWeek = s.week;
    const takingIOU = ledger.cashAfter < 0 && !!(opts && opts.bailout) && s.week < C.MAX_WEEKS;

    s.cash = takingIOU ? 0 : ledger.cashAfter;
    s.coffee = ledger.stockAfter;
    s.totals.raised = (s.totals.raised || 0) + ledger.revenue;
    s.totals.toBands = (s.totals.toBands || 0) + ledger.sum.bandCut;
    s.totals.rentPaid = (s.totals.rentPaid || 0) + Math.min(C.RENT, Math.max(0, ledger.cashBeforeRent)); // key kept for save compat
    s.totals.doorGross = (s.totals.doorGross || 0) + ledger.sum.doorGross;
    s.totals.coffeeRevenue = (s.totals.coffeeRevenue || 0) + ledger.sum.coffeeRevenue;
    s.totals.coffeeCups = (s.totals.coffeeCups || 0) + ledger.sum.coffeeCups;
    s.totals.aclu = (s.totals.aclu || 0) + ledger.sum.aclu;
    s.totals.tips = (s.totals.tips || 0) + ledger.tip;
    if (repGain > 0) addRep(repGain);
    FH.Audio.sfx('cash');
    if (repGain > 0) toast(`Tipped ${money(ledger.tip)}: +${repGain}★ Reputation.`, 'good', '★');

    // Ending checks happen after settlement, before another order takes effect.
    if (s.attention >= C.ATTENTION_MAX) {
      endGame('deported');
      return;
    }
    if (ledger.cashAfter < 0) {
      if (!takingIOU) {
        // At the Week 6 finale, a zero-show run gets the wall-audience ending.
        endGame((s.showsRun || 0) === 0 && prevWeek >= C.MAX_WEEKS ? 'finale_c' : 'locked_out');
        return;
      }
      s.bailout = (s.bailout || 0) + ledger.rentShortBy;
      addAttention(1);
      addRep(-2);
      toast(`Community IOU signed: ${money(s.bailout)} extra on next Friday’s bill. +1 Order attention, −2★.`, 'info', '✍️');
    } else {
      s.bailout = 0;
    }
    if (prevWeek >= C.MAX_WEEKS) {
      const key = s.showsRun >= 7 ? 'finale_b' : s.showsRun >= 3 ? 'finale_a' : 'finale_c';
      endGame(key);
      return;
    }

    finalizeOrders(s);
    s.doorBuff = false;
    s.tip = 0;
    s.pendingOrder = drawOrder(s);
    s.phase = 'order';
    s.gigDone = null;
    if (s.pendingOrder) FH.Audio.sfx('gavel');
    save();
    updateHUD();
    renderOrdersBar();
    transitionTo(() => {
      renderPhase();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  /* ------------------------------------------------------------
     PHASE 4 — EXECUTIVE ORDER
     ------------------------------------------------------------ */
  function finalizeOrders(st) {
    st.orders = (st.orders || [])
      .map((o) => Object.assign({}, o, { weeksLeft: (Number(o.weeksLeft) || 1) - 1 }))
      .filter((o) => o.weeksLeft > 0);
  }

  function drawOrder(st) {
    const active = new Set((st.orders || []).map((o) => o.id));
    const pool = ['A', 'B', 'C', 'D'].filter((id) => !active.has(id));
    if (!active.has('44') && Math.random() < 0.3) pool.push('44');
    if (!pool.length) return null;
    const id = pool[Math.floor(Math.random() * pool.length)];
    return {
      uid: 'ord-' + id + '-w' + (st.week + 1),
      id,
      weeksLeft: 2,
      dWeek: id === 'D' ? st.week + 1 : null,
    };
  }

  function renderOrderPhase() {
    const root = $('#phase-root');
    const pending = s.pendingOrder;
    const def = pending ? FH.ORDERS[pending.id] : null;
    const nextWeek = Math.min(C.MAX_WEEKS, s.week + 1);
    const quote = FH.GOVERNOR_QUOTES[(s.week - 1) % FH.GOVERNOR_QUOTES.length];
    const active = s.orders || [];
    const activeLine = active.length
      ? active.map((o) => `<span class="tag tag--outline">${esc(FH.ORDERS[o.id].short)} · ${esc(orderEffectShort(s, o))}</span>`).join(' ')
      : '<span class="tag tag--outline">No active orders</span>';

    root.innerHTML = `
      <div class="phase-head">
        <div>
          <div class="phase-head__kicker">WEEK ${s.week} OF ${C.MAX_WEEKS} · PHASE 4 OF 4 · THE GOVERNOR SIGNS</div>
          <h1>Executive order</h1>
          <p>Jackson County mails one notice a week, straight from the assessor’s office. The new notice takes effect next week and sticks around for two rounds. Appeal it away later for 5★, or run a protest show to halve it.</p>
        </div>
        <span class="phase-head__stamp">NEXT: WEEK ${nextWeek} OF ${C.MAX_WEEKS}</span>
      </div>
      <div class="order-layout">
        <div class="zoom">
          <div class="zoom__bar">
            <span class="zoom__rec">REC</span>
            <span class="zoom__title">Zoom · Jackson County Assessor’s Office — notice hearing</span>
            <span>${String(s.week).padStart(2, '0')}:44</span>
          </div>
          <div class="zoom__stage">
            ${FH.Art.governor(false)}
            <span class="zoom__name"><i></i>Gov. L.W. Boggs II (he/him)</span>
          </div>
          <div class="zoom__controls">
            <span class="zoom__ctl">Mute</span>
            <span class="zoom__ctl">Stop video</span>
            <span class="zoom__ctl">Participants 1</span>
            <span class="zoom__ctl zoom__ctl--leave">Leave</span>
          </div>
          <div class="zoom__caption"><b>GOV. L.W. BOGGS II:</b> ${esc(quote)}</div>
        </div>
        <article class="decree ${def ? '' : 'decree--final'}">
          <div class="decree__top">
            <div class="decree__seal">${def ? esc(def.short) : '—'}</div>
            <div class="decree__number">${def ? esc(def.number) : 'NO NEW ORDER THIS WEEK'}</div>
          </div>
          <h2>${def ? esc(def.title) : 'A Quiet Tuesday, For Once'}</h2>
          <blockquote class="decree__quote">${def ? esc(def.quote) : '“I have decided to take a week off from signing. Do not make me regret it.”'}</blockquote>
          <div class="decree__effect">
            <small>Effect from next week · lasts 2 rounds</small>
            <b>${def ? esc(def.effectShort) : 'None. Enjoy it while it lasts.'}</b>
            <span>${def ? esc(def.effect) : 'No new paperwork. Every existing order still applies.'}</span>
          </div>
          <p class="decree__flavor">${def ? esc(def.flavor) : 'His Zoom background is a photo of a commercial overlay. He has not noticed.'}</p>
          <div class="decree__foot">
            <span class="decree__sign">Gov. L.W. Boggs II</span>
            <button class="btn btn--primary btn--big" type="button" data-begin-next>CLOCK IN FOR WEEK ${nextWeek} ${icon('arrow')}</button>
          </div>
        </article>
      </div>
      <div style="margin-top:18px;display:flex;gap:8px;flex-wrap:wrap;align-items:center">
        <span class="mono" style="font-size:.64rem;letter-spacing:.1em;text-transform:uppercase;color:var(--muted)">Still in force:</span>
        ${activeLine}
      </div>`;
  }

  function beginNextWeek() {
    if (!s || s.phase !== 'order') return;
    const nextWeek = s.week + 1;
    if (nextWeek > C.MAX_WEEKS) {
      const key = s.showsRun >= 7 ? 'finale_b' : s.showsRun >= 3 ? 'finale_a' : 'finale_c';
      endGame(key);
      return;
    }
    s.week = nextWeek;
    checkDiscoveries();
    if (s.pendingOrder) {
      s.orders.push(Object.assign({}, s.pendingOrder, {
        weeksLeft: 2,
        dWeek: s.pendingOrder.id === 'D' ? nextWeek : null,
      }));
      s.pendingOrder = null;
    }
    s.phase = 'book';
    s.offers = [];
    s.bill = [];
    s.showProgress = {};
    s.showResults = {};
    s.currentShow = 0;
    s.gigDone = null;
    s.tip = 0;
    s.errandUsed = false;
    s.staminaCap = staminaCapNow(s);
    s.stamina = s.staminaCap;
    ensureOffers(s);
    reconcileBill();
    FH.Audio.sfx('stamp');
    save();
    updateHUD();
    renderOrdersBar();
    transitionTo(() => {
      renderPhase();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    toast(`Week ${s.week} of ${C.MAX_WEEKS}.${s.staminaCap < 3 ? ' One volunteer is missing.' : ''}`, 'info', '📅');
  }

  /* ------------------------------------------------------------
     PHASE ROUTER + SCREENS
     ------------------------------------------------------------ */
  function transitionTo(callback) {
    const overlay = document.getElementById('transition-overlay');
    if (!overlay) { callback(); return; }
    overlay.classList.add('is-active');
    setTimeout(() => {
      callback();
      setTimeout(() => overlay.classList.remove('is-active'), 100);
    }, 320);
  }

  function goPhase(phase) {
    if (!s) return;
    s.phase = phase;
    save();
    transitionTo(() => {
      renderPhase();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  function renderPhase() {
    if (!s) return;
    syncStaminaCap();
    updateHUD();
    renderOrdersBar();
    if (s.phase === 'ended') return;
    switch (s.phase) {
      case 'book': renderBookingPhase(); break;
      case 'show': renderShowPhase(); break;
      case 'settle': renderSettlementPhase(); break;
      case 'order': renderOrderPhase(); break;
      default:
        s.phase = 'book';
        renderBookingPhase();
        break;
    }
  }

  function showScreen(name) {
    const screens = { title: '#screen-title', game: '#screen-game', ending: '#screen-ending' };
    Object.keys(screens).forEach((key) => {
      const el = $(screens[key]);
      if (el) el.classList.toggle('hidden', key !== name);
    });
    document.body.classList.remove('modal-open');
  }

  function refreshTitle() {
    const cont = $('#btn-continue');
    if (!cont) return;
    const saved = loadSave();
    cont.classList.toggle('hidden', !saved);
    if (saved) cont.textContent = `CONTINUE · WEEK ${saved.week}`;
    else cont.textContent = 'CONTINUE';
  }

  /* ------------------------------------------------------------
     ENDINGS
     ------------------------------------------------------------ */
  function renderEnding() {
    const root = $('#ending-root');
    if (!root || !s) return;
    const key = s.ending;
    const e = FH.ENDINGS[key] || FH.ENDINGS.finale_c;
    const t = s.totals || {};
    const stat = (label, value) => `<div class="end-stat"><small>${label}</small><b>${value}</b></div>`;
    const stats = [
      stat('Shows run', `${s.showsRun || 0}`),
      stat('Venue revenue', money(t.raised || 0)),
      stat('Paid to bands', money(t.toBands || 0)),
      stat('Taxes paid', money(t.rentPaid || 0)),
      stat('Coffee sold', `${t.coffeeCups || 0} cups`),
      stat('To the ACLU', money(t.aclu || 0)),
    ].join('');
    const achievements = ACHIEVEMENTS.map((a) => {
      const got = !!a.test(s);
      return `<span class="ach-chip ${got ? '' : 'ach-chip--ghost'}" title="${got ? 'Unlocked' : 'Not unlocked this run'}">${got ? '✓' : '○'} ${a.label}</span>`;
    }).join('');
    const note = `Ending: ${esc(e.key)} · Week ${s.week} of ${C.MAX_WEEKS} · Reputation ${s.rep}★ · Order attention ${s.attention}/${C.ATTENTION_MAX} · Howdy joy ${s.howdyJoy || 0} · (Scene is game fiction.)`;

    root.innerHTML = `
      <div class="ending ending--${esc(key)}">
        <div class="ending__bg" aria-hidden="true"></div>
        <div class="ending__inner">
          <div class="ending__topline">
            <span>FAREWELL/HOWDY · THE EVICTION ORDER · A GUIDE TO DIY SURVIVAL</span>
            <span>6515 STADIUM DR · LEEDS INDUSTRIAL DISTRICT · KCMO</span>
          </div>
          <div class="ending__stamprow">
            <span class="ending__stamp">${esc(e.stamp)}</span>
            <span class="ending__kicker">${esc(e.kicker)}</span>
          </div>
          <div class="ending__hero">
            <div>
              <h1 class="ending__title">${e.title}</h1>
              <p class="ending__subtitle">${esc(e.subtitle)}</p>
            </div>
            <div class="ending__art">${FH.Art.endingArt(e.art)}</div>
          </div>
          <div class="ending__story">${e.paragraphs.map((p) => `<p>${p}</p>`).join('')}</div>
          <p class="ending__closing">${esc(e.closing)}</p>
          <div class="ending__stats">${stats}</div>
          <div class="ending__achievements"><span>Achievements</span>${achievements}</div>
          <div class="ending__actions">
            <button class="btn btn--primary" type="button" data-ending-restart>TRY AGAIN ${icon('arrow')}</button>
            <button class="btn btn--ghost" type="button" data-ending-title>BACK TO TITLE</button>
            <span class="ending__note">${note}</span>
          </div>
        </div>
      </div>`;
  }

  function endGame(key) {
    if (!s) return;
    s.ending = key;
    s.phase = 'ended';
    s.endingMeta = { endedAt: Date.now() };
    clearSave();
    if (FH.Overlays && FH.Overlays.isOpen()) FH.Overlays.close();
    const layer = $('#minigame-layer');
    if (layer) { layer.innerHTML = ''; layer.classList.remove('is-open'); }
    const toastRoot = $('#toast-root');
    if (toastRoot) toastRoot.innerHTML = '';
    document.body.classList.remove('modal-open');
    if (FH.Audio) {
      FH.Audio.sfx(key === 'deported' || key === 'locked_out' ? 'gavel' : 'howdy');
      if (key === 'deported' || key === 'locked_out') FH.Audio.stopMusic();
    }
    renderEnding();
    showScreen('ending');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function startFromIntro() {
    s = newState();
    ensureOffers(s);
    taskBusy = false;
    if (FH.Audio) {
      FH.Audio.init();
      FH.Audio.resume();
      FH.Audio.startMusic();
    }
    showScreen('game');
    updateHUD();
    renderOrdersBar();
    renderPhase();
    save();
    toast('Week 1. Notice 44 is in force.', 'info', '📜');
  }

  function resumeSaved() {
    const loaded = loadSave();
    if (!loaded) {
      toast('No saved week found on the coffee can.', 'bad', '✕');
      refreshTitle();
      return;
    }
    s = loaded;
    taskBusy = false;
    if (s.phase === 'book') ensureOffers(s);
    if (FH.Audio) {
      FH.Audio.init();
      FH.Audio.resume();
      FH.Audio.startMusic();
    }
    showScreen('game');
    updateHUD();
    renderOrdersBar();
    renderPhase();
    toast(`Back on the clock: Week ${s.week} of ${C.MAX_WEEKS}.`, 'info', '📅');
  }

  function restart() {
    if (FH.Overlays && FH.Overlays.isOpen()) FH.Overlays.close();
    s = newState();
    ensureOffers(s);
    taskBusy = false;
    if (FH.Audio) {
      FH.Audio.init();
      FH.Audio.resume();
      FH.Audio.startMusic();
    }
    showScreen('game');
    updateHUD();
    renderOrdersBar();
    renderPhase();
    save();
    toast('Fresh six weeks. Notice 44 is already waiting.', 'info', '📜');
  }

  function goTitle() {
    s = null;
    taskBusy = false;
    if (FH.Overlays && FH.Overlays.isOpen()) FH.Overlays.close();
    showScreen('title');
    refreshTitle();
  }

  function toggleSound() {
    if (!FH.Audio) return;
    const on = FH.Audio.toggle();
    toast(on ? 'Sound on. The band is warming up.' : 'Sound off. The neighbors can relax.', 'info', on ? '🔊' : '🔇');
    updateHUD();
  }

  /* ------------------------------------------------------------
     ACTIONS
     ------------------------------------------------------------ */
  function toggleOffer(uid) {
    if (!s) return;
    const offer = getOffer(uid);
    if (!offer) return;
    if (offerNeedsLicense(s, offer)) {
      const show = FH.SHOWS[offer.type];
      toast(`${show.requiresLabel} needed first. It’s in Upkeep.`, 'bad', '📄');
      FH.Overlays.openUpkeep();
      return;
    }
    if (offerBlockedByOrder(s, offer)) {
      toast('Notice 44-C caps this show at the current crowd limit. Protest it, appeal it, or book something smaller.', 'bad', '⛔');
      return;
    }
    const idx = s.bill.indexOf(uid);
    if (idx >= 0) {
      s.bill.splice(idx, 1);
    } else if (s.bill.length >= 2) {
      toast('The bill holds two shows. Take one off first.', 'bad', '✕');
      return;
    } else {
      s.bill.push(uid);
    }
    FH.Audio.sfx(idx >= 0 ? 'deselect' : 'select');
    save();
    renderPhase();
  }

  function handleEnter() {
    if (FH.Audio) {
      FH.Audio.init();
      FH.Audio.resume();
      FH.Audio.startMusic();
    }
    const saved = loadSave();
    if (saved) {
      FH.Overlays.openConfirm({
        kicker: 'THERE’S A SAVE ON THE COFFEE CAN',
        title: 'Start a new six weeks?',
        text: `You have a Week ${saved.week} save. Starting over replaces it. Use CONTINUE on the title screen to pick that week back up.`,
        confirmLabel: 'Start over',
        cancelLabel: 'Keep my save',
        onConfirm() {
          FH.Overlays.openIntro();
        },
      });
      return;
    }
    FH.Overlays.openIntro();
    FH.Audio.sfx('howdy');
  }

  /* ------------------------------------------------------------
     EVENTS
     ------------------------------------------------------------ */
  document.addEventListener('click', (e) => {
    const target = e.target instanceof Element ? e.target : null;
    if (!target) return;

    // Title screen
    if (target.closest('#btn-enter')) { handleEnter(); return; }
    if (target.closest('#btn-continue')) { resumeSaved(); return; }
    if (target.closest('#btn-title-help')) { FH.Overlays.openHelp(); return; }
    const chip = target.closest('.pwyc-chip');
    if (chip) {
      $$('.pwyc-chip').forEach((c) => c.classList.toggle('is-on', c === chip));
      if (FH.Audio) FH.Audio.sfx('click');
      return;
    }

    // Global help (footer, HUD)
    if (target.closest('[data-open-help]')) { FH.Overlays.openHelp(); return; }

    // HUD tools
    if (target.closest('[data-open-map]')) { FH.Overlays.openMap('base'); return; }
    if (target.closest('[data-walkabout]')) { if (FH.Walkabout) FH.Walkabout.open(); return; }
    if (target.closest('[data-open-upkeep]')) { FH.Overlays.openUpkeep(); return; }
    if (target.closest('[data-toggle-sound]')) { toggleSound(); return; }
    const lobby = target.closest('[data-lobby]');
    if (lobby) { FH.Overlays.confirmLobby(lobby.dataset.lobby); return; }

    // Booking
    const pick = target.closest('[data-pick-offer]');
    if (pick) { toggleOffer(pick.dataset.pickOffer); return; }
    const toggleBill = target.closest('[data-toggle-bill]');
    if (toggleBill) { 
      const side = document.querySelector('.booking-side');
      if (side) side.classList.toggle('is-expanded');
      return; 
    }
    const licenseBtn = target.closest('[data-request-license]');
    if (licenseBtn) {
      toast('Licenses and coffee restocks live in Upkeep.', 'info', '📄');
      FH.Overlays.openUpkeep();
      return;
    }
    if (target.closest('[data-start-show]')) { startShowNight(); return; }
    if (target.closest('[data-skip-week]')) { skipWeek(); return; }

    // Show night
    const hotspot = target.closest('[data-hotspot]');
    if (hotspot) { openTask({ type: hotspot.dataset.hotspot }); return; }
    if (target.closest('[data-gig-next]')) { gigNext(); return; }

    // Settlement
    const tip = target.closest('[data-tip]');
    if (tip) { chooseTip(tip.dataset.tip); return; }
    if (target.closest('[data-settle]')) { doSettle(); return; }
    if (target.closest('[data-take-bailout]')) { doSettle({ bailout: true }); return; }

    // Order phase / ending
    if (target.closest('[data-begin-next]')) { beginNextWeek(); return; }
    if (target.closest('[data-ending-restart]')) { restart(); return; }
    if (target.closest('[data-ending-title]')) { goTitle(); return; }
  });

  // Persist on exit and keep the title screen honest about saves.
  window.addEventListener('beforeunload', () => { if (s && s.phase !== 'ended') save(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && s && s.phase !== 'ended') save();
  });

  function init() {
    showScreen('title');
    refreshTitle();
    const hud = $('#hud');
    if (hud && typeof ResizeObserver === 'function') {
      const syncHud = () => document.documentElement.style.setProperty('--hud-h', hud.offsetHeight + 'px');
      try { new ResizeObserver(syncHud).observe(hud); } catch (e) {}
      window.addEventListener('resize', syncHud);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  FH.Game = {
    getState,
    toast,
    save,
    updateHUD,
    refreshPhase: renderPhase,
    startFromIntro,
    addRep,
    addAttention,
    newGame: startFromIntro,
    endGame,
    goTitle,
    _debug: { newState, buildLedger, drawOrder, renderPhase },
  };
})();

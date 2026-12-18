/* ============================================================
   OVERLAYS — intro, help, upkeep, Leeds map, flashback, confirms
   ============================================================ */
(function () {
  'use strict';
  const FH = (window.FH = window.FH || {});
  const O = {};
  const $ = (sel, root) => (root || document).querySelector(sel);
  const root = () => document.getElementById('overlay-root');

  let overlayType = null;
  let dismissible = true;
  let mapSelected = 'base';
  let flashReopenMap = false;
  let confirmCb = null;
  let lastFocused = null;

  function G() { return FH.Game; }
  function state() { return FH.Game.getState(); }
  function icon(n, c) { return FH.Art.icon(n, c); }

  function show(html, opts) {
    opts = opts || {};
    const r = root();
    if (!r.querySelector('.overlay')) lastFocused = document.activeElement;
    r.innerHTML = `<div class="overlay" data-overlay>${html}</div>`;
    overlayType = opts.type || 'generic';
    dismissible = opts.dismissible !== false;
    document.body.classList.add('modal-open');
    const panel = r.querySelector('.overlay__panel');
    if (panel) {
      panel.setAttribute('role', panel.getAttribute('role') || 'dialog');
      panel.setAttribute('aria-modal', 'true');
    }
    const focusEl = r.querySelector('[data-autofocus]') || r.querySelector('.overlay__close') || r.querySelector('button');
    if (focusEl) setTimeout(() => { try { focusEl.focus({ preventScroll: true }); } catch (e) {} }, 40);
  }

  function close() {
    const r = root();
    r.innerHTML = '';
    overlayType = null;
    confirmCb = null;
    document.body.classList.remove('modal-open');
    if (lastFocused && document.contains(lastFocused)) {
      try { lastFocused.focus({ preventScroll: true }); } catch (e) {}
    }
    lastFocused = null;
  }

  O.close = close;
  O.isOpen = () => !!root().querySelector('.overlay');

  /* ------------------------------------------------------------
     INTRO
     ------------------------------------------------------------ */
  O.openIntro = function () {
    show(`
      <div class="overlay__panel intro" role="dialog" aria-modal="true" aria-label="Briefing">
        <aside class="intro__side">
          <div class="intro__doc">
            <div class="intro__doc-seal">44</div>
            <small>Jackson County · 2023 reassessment</small>
            <p><b>6515 Stadium Dr</b> (Farewell): $56,000 → nearly $700,000.</p>
            <p><b>6523 Stadium Dr</b> (Howdy): $106,000 → $450,000+. Combined taxes: under $5,000 → $30,000/year.</p>
            <p>Appeal cut value to $301,460; taxes still roughly doubled. <span class="intro__doc-src">— KC Star / KCUR</span></p>
          </div>
          <div class="intro__side-howdy">
            ${FH.Art.mascot('hank', 'intro__mascot')}
            <p>“Six weeks. Let’s make it loud.”<small>HOWDY HANK &amp; MR. SAD COOKIE</small></p>
          </div>
        </aside>
        <div class="intro__main">
          <div class="overlay__kicker">WELCOME TO THE LOAD-IN</div>
          <h2>Six weeks.<br>Tax bite due every Friday.</h2>
          <p class="intro__lead">You volunteer at <b>Farewell/Howdy</b>, two DIY venues in Leeds, Kansas City (6515 &amp; 6523 Stadium Dr). After the 2023 reassessment, a $400 weekly tax bite is due. Book shows, keep the rooms running, keep the doors open.</p>
          <ol class="intro__steps">
            <li class="intro__step"><span class="intro__step-num">1</span><div><b>Book 1–2 shows.</b> <span>Door money pays bands and the $400 tax bite. Every show adds county heat.</span></div></li>
            <li class="intro__step"><span class="intro__step-num">2</span><div><b>Work the night.</b> <span>Fix the flashing problems: breaker, door, and whatever shows up.</span></div></li>
            <li class="intro__step"><span class="intro__step-num">3</span><div><b>Settle up.</b> <span>Pay the tax bite and repairs, tip bands for ★, then read the next notice.</span></div></li>
          </ol>
          <div class="intro__warn">${icon('eye')}<span>Keep <b>County Heat</b> under 10. Survive to Week 6 for the farewell show.</span></div>
          <p class="intro__fineprint">Real: the 2023 reassessment figures. Fiction: this story, its events, characters, errands, notices, and map/geography.</p>
          <div class="intro__actions">
            <button class="btn btn--primary" type="button" data-intro-go data-autofocus>CLOCK IN FOR WEEK 1 ${icon('arrow')}</button>
            <span class="intro__note">One errand per week. Spend ★ to appeal notices.</span>
          </div>
        </div>
      </div>`, { type: 'intro', dismissible: false });
  };

  /* ------------------------------------------------------------
     HELP
     ------------------------------------------------------------ */
  O.openHelp = function () {
    show(`
      <div class="overlay__panel overlay__panel--help">
        <button class="overlay__close" type="button" data-close-overlay aria-label="Close help">${icon('x')}</button>
        <div class="overlay__head">
          <div>
            <div class="overlay__kicker">THE VOLUNTEER HANDBOOK</div>
            <h2>How to Survive the Reassessment</h2>
            <p>Real reassessment facts; fictional game events, characters, and map.</p>
          </div>
        </div>
        <div class="overlay__body">
          <div class="help-grid">
            <div class="help-block">
              <h3>${icon('clock')} The week</h3>
              <p>Each round is one week, in four phases:</p>
              <ul>
                <li><b>Book</b> 1–2 shows from the requests. Two shows cover the tax bite; every show adds heat.</li>
                <li><b>Show night</b> — tap each flashing hotspot in the venue and finish its minigame. Problems cost energy or coffee; zaps and missed drips cost extra.</li>
                <li><b>Settlement</b> — the door and coffee money come in, $400 goes to the tax bite, $50 goes to the repair jar, and you choose how much extra to tip the band (that’s how you earn Reputation).</li>
                <li><b>Assessment notice</b> — the county mails a new decree. It takes effect next week and sticks around for 2 rounds.</li>
              </ul>
            </div>
            <div class="help-block">
              <h3>${icon('cash')} The money</h3>
              <ul>
                <li><b>Cash:</b> starts at $200. The property-tax bite is $400 every Friday. If you’re short, the doors get locked.</li>
                <li><b>Door split:</b> bands take their listed share at the door. The rest is yours. Touring hardcore costs you money but earns Reputation.</li>
                <li><b>Coffee:</b> 50 cups cost $50; they sell at $3. Crowds drink at different rates. Out of cups = no coffee income.</li>
                <li><b>Licenses:</b> Wine license ($70) unlocks Hip-Hop; Fire inspection ($100) unlocks all-ages shows on the Howdy side; Catering license ($50) protects coffee income under Notice 44-B. Buy them in Upkeep before show night.</li>
              </ul>
            </div>
            <div class="help-block">
              <h3>${icon('eye')} Heat &amp; notices</h3>
              <ul>
                <li>Each ticketed show adds <b>+1 Attention</b> (+2 for big off-site shows). Community benefits <b>−1</b>. Reach <b>10</b> and you’re shut down.</li>
                <li><b>No. 44:</b> door money −20% for 2 rounds.</li>
                <li><b>44-A:</b> all-ages shows pay +$150 for door staffing. <b>44-B:</b> no catering license = $0 coffee income. <b>44-C:</b> shows projected over 50 people are cancelled. <b>44-D:</b> one volunteer disappears next week (−1 max energy).</li>
                <li><b>Appeal:</b> spend 5★ on a notice to repeal it. <b>Protest show:</b> all door money goes to the ACLU, and every active notice is halved this week and next.</li>
              </ul>
            </div>
            <div class="help-block">
              <h3>${icon('map')} Leeds &amp; Howdy</h3>
              <ul>
                <li>One daytime <b>errand</b> per week. Pick a pin on the Leeds map, then greet whoever you meet with <span class="help-key">H</span> Howdy, <span class="help-key">F</span> Farewell, or <span class="help-key">X</span> a silent bow. Different folks want different manners.</li>
                <li><b>Renick’s Flower Room</b> gives Howdy his rose. <b>Leeds Cemetery</b> (15★) unlocks a tomb show. <b>Rollerdog Old Site</b> (Week 2+) blesses your door +15%. <b>Old TB Hospital Ruins</b> (30★) unlocks the biggest benefit — and a toilet from 1931.</li>
                <li>Survive six weeks: run 7+ shows for the big finale, 3–6 for a quiet one, 2 or fewer and Howdy performs to the wall.</li>
              </ul>
            </div>
          </div>
          <div class="help-note">HOUSE RULES · Energy (⚡) refills to 3 each week. Each manual fix costs 1. If you’re empty, a $15 helper is hired automatically. Zapped by the fuse box? You lose 1⚡ (or $15 for a helper). Each drip that hits the mixing desk costs $8. Ignoring a door argument costs 2★. Handing over coffee costs 3 cups. The cemetery gate keypad takes the year <b>1838</b> (Leeds history). · Music and sound effects are synthesized live in your browser.</div>
        </div>
        <div class="overlay__foot">
          <span class="mono" style="font-size:.66rem;color:var(--muted)">NO HOT WATER · NO PROBLEM</span>
          <button class="btn btn--primary" type="button" data-close-overlay>GOT IT ${icon('arrow')}</button>
        </div>
      </div>`, { type: 'help' });
  };

  /* ------------------------------------------------------------
     UPKEEP
     ------------------------------------------------------------ */
  function upkeepHTML() {
    const s = state();
    const cards = FH.UPKEEP.map((item) => {
      const owned = item.action === 'license' && s.licenses[item.key];
      const canAfford = s.cash >= item.cost;
      const stockLine = item.id === 'coffee' ? `<span class="upkeep-card__price">$${item.cost} <small style="font-weight:400;color:var(--muted)">· have ${s.coffee} cups</small></span>` : `<span class="upkeep-card__price">$${item.cost}</span>`;
      let action;
      if (owned) action = `<span class="upkeep-card__owned">${icon('check')} Licensed</span>`;
      else action = `<button class="btn btn--sm ${canAfford ? 'btn--primary' : ''}" type="button" data-buy="${item.id}" ${canAfford ? '' : 'disabled'}>${canAfford ? 'Buy' : 'Not enough cash'}</button>`;
      return `
        <article class="upkeep-card ${owned ? 'is-owned' : ''}">
          <div class="upkeep-card__top">
            <span class="upkeep-card__ico">${icon(item.icon)}</span>
            <h3>${item.name}</h3>
          </div>
          <p>${item.detail}</p>
          <div class="upkeep-card__foot">${stockLine}${action}</div>
        </article>`;
    }).join('');
    return `
      <button class="overlay__close" type="button" data-close-overlay aria-label="Close upkeep">${icon('x')}</button>
      <div class="overlay__head">
        <div>
          <div class="overlay__kicker">BEFORE LOAD-IN</div>
          <h2>Upkeep &amp; Licenses</h2>
          <p>Paperwork, permits, and the stuff that keeps the urn warm. Purchases come out of this week’s cash.</p>
        </div>
        <span class="cash-pill">${icon('cash')} CASH ${s.cash < 0 ? '−' : ''}$${Math.abs(s.cash)}</span>
      </div>
      <div class="overlay__body">
        <div class="upkeep-grid">${cards}</div>
        <p class="upkeep-note">Fire inspection unlocks All-Age Punk Matinees on the Howdy side. Wine license unlocks Hip-Hop Specials. Catering license only matters while Notice 44-B is active (or if you like being legal).</p>
      </div>
      <div class="overlay__foot">
        <span class="mono" style="font-size:.64rem;color:var(--muted)">All licenses are one-time purchases. Coffee restocks can be bought any week.</span>
        <button class="btn btn--primary" type="button" data-close-overlay>BACK TO BOOKING ${icon('arrow')}</button>
      </div>`;
  }

  O.openUpkeep = function () {
    show(`<div class="overlay__panel">${upkeepHTML()}</div>`, { type: 'upkeep' });
  };

  function buyUpkeep(itemId) {
    const s = state();
    const item = FH.UPKEEP.find((x) => x.id === itemId);
    if (!item) return;
    if (item.action === 'license' && s.licenses[item.key]) return;
    if (s.cash < item.cost) { G().toast('Not enough cash for that.', 'bad', '✗'); return; }
    s.cash -= item.cost;
    if (item.id === 'coffee') {
      s.coffee += 50;
      G().toast('Coffee restocked: +50 cups.', 'good', '☕');
    } else {
      s.licenses[item.key] = true;
      G().toast(`${item.name} sorted. The paperwork is yours.`, 'good', '✓');
    }
    FH.Audio.sfx('cash');
    G().save();
    G().updateHUD();
    G().refreshPhase();
    const panel = root().querySelector('.overlay__panel');
    if (panel && overlayType === 'upkeep') {
      panel.innerHTML = upkeepHTML();
      const closeBtn = panel.querySelector('.overlay__close');
      if (closeBtn) closeBtn.focus({ preventScroll: true });
    }
  }

  /* ------------------------------------------------------------
     LEEDS MAP
     ------------------------------------------------------------ */
  const SUCCESS_FLAGS = {
    flower: 'rose',
    pole: 'poleDone',
    cemetery: 'cemeteryShow',
    rollerdog: 'rollerdogDone',
    ruins: 'ruinsShow',
  };

  function locLocked(loc) {
    const s = state();
    if (loc.requiresRep && s.rep < loc.requiresRep) return `Needs ${loc.requiresRep}★ Community Reputation (you have ${s.rep}★).`;
    if (loc.requiresWeek && s.week < loc.requiresWeek) return `Opens in Week ${loc.requiresWeek} (it’s Week ${s.week}).`;
    return null;
  }

  function pinStates() {
    const s = state();
    const out = {};
    FH.MAP_LOCATIONS.forEach((loc) => {
      if (loc.id === 'base') { out[loc.id] = 'is-now'; return; }
      if (locLocked(loc)) { out[loc.id] = 'is-locked'; return; }
      if (s.errandLog && s.errandLog[loc.id] === s.week) { out[loc.id] = 'is-done'; return; }
      out[loc.id] = 'is-avail';
    });
    return out;
  }

  function mapDetailHTML(loc) {
    const s = state();
    const locked = locLocked(loc);
    const successFlag = SUCCESS_FLAGS[loc.id];
    const done = successFlag && s.flags[successFlag];
    const visitThisWeek = s.errandLog && s.errandLog[loc.id] === s.week;
    const result = s.errandResults && s.errandResults[loc.id] && s.errandResults[loc.id].week === s.week ? s.errandResults[loc.id] : null;
    let body = '';

    if (loc.id === 'base') {
      body = `
        <p class="loc-detail__desc">${loc.desc}</p>
        <div class="loc-reward">${icon('wrench')}<span><b>Current condition:</b> toilet blocked · roof leaking · electricity at half-mast · coffee urn: ${s.coffee} cups · Howdy: ${s.flags.rose ? 'holding his rose' : 'waiting for his rose'}.</span></div>
        <p class="greet-done">Head out to another pin to run this week’s errand${s.errandUsed ? ' (already used this week)' : ''}. Errands are free — you get one per week.</p>`;
    } else if (locked) {
      body = `
        <p class="loc-detail__desc">${loc.desc}</p>
        <div class="loc-locked">${icon('eye')}<span><b>Not yet.</b> ${locked}</span></div>
        <p class="greet-done">Earn Reputation by tipping the band at settlement, running hardcore/all-ages/community shows, or helping out around Leeds.</p>`;
    } else if (visitThisWeek) {
      if (result) {
        body = `
          <div class="greet-outcome ${result.success ? '' : 'is-fail'}">
            <div class="greet-outcome__who">${result.who || 'OUTCOME'}</div>
            <p>${result.short || ''}</p>
            <div class="greet-outcome__reward">${icon(result.success ? 'check' : 'x')}<span>${result.reward || ''}</span></div>
          </div>
          <p class="greet-done">Errand done for this week. Come back next week to try something else.</p>${loc.id === 'cemetery' ? keypadHTML() : ''}`;
      } else {
        body = `
          <p class="loc-detail__desc">${loc.desc}</p>
          <div class="loc-locked">${icon('check')}<span><b>Errand done.</b> You already stopped here this week. One daytime trip per week — the rest of the week belongs to load-in.</span></div>`;
      }
    } else if (s.errandUsed) {
      body = `
        <p class="loc-detail__desc">${loc.desc}</p>
        <div class="loc-reward">${icon('star')}<span>${loc.reward}</span></div>
        <div class="loc-locked">${icon('clock')}<span><b>Errand already used this week.</b> You’ve already been out once. Come back next week — pins stay open.</span></div>
        ${done && loc.id === 'cemetery' ? keypadHTML() : ''}`;
    } else if (done) {
      body = `
        <p class="loc-detail__desc">${loc.desc}</p>
        <div class="loc-reward">${icon('check')}<span><b>Already sorted:</b> ${loc.reward}</span></div>
        <p class="greet-done">There’s nothing more to collect here — but you can still spend this week’s errand somewhere else.</p>
        ${loc.id === 'cemetery' ? keypadHTML() : ''}
        <div style="margin-top:12px"><button class="btn btn--primary btn--block" type="button" data-close-map>BACK TO BOOKING ${icon('arrow')}</button></div>`;
    } else {
      const g = FH.GREETINGS[loc.id];
      const buttons = ['H', 'F', 'X'].map((k) => `
        <button class="greet-btn" type="button" data-greet="${k}">
          <kbd>${k}</kbd>
          <span><b>${g.buttons[k].label}</b><small>${g.buttons[k].hint}</small></span>
        </button>`).join('');
      body = `
        <p class="loc-detail__desc">${loc.desc}</p>
        <div class="loc-reward">${icon('star')}<span><b>Possible reward:</b> ${loc.reward} · costs your errand this week</span></div>
        <div class="greet-scene">${g.scene}</div>
        <p class="greet-prompt">How do you say hello? <span style="font-family:var(--mono);font-weight:400;letter-spacing:0;text-transform:none;color:var(--muted)">(click or press H / F / X)</span></p>
        <div class="greet-buttons">${buttons}</div>
        <p class="greet-done">Wrong guess? No harm done — you just spend the errand and can try again next week.</p>
        ${loc.id === 'cemetery' ? keypadHTML() : ''}`;
    }

    return `
      <div class="loc-tag"><span class="tag tag--dark">${loc.tag}</span>${done ? '<span class="tag tag--green">UNLOCKED ✓</span>' : ''}</div>
      <h3>${loc.name}</h3>
      <div class="loc-detail__addr">${loc.address}</div>
      ${body}`;
  }

  function keypadHTML() {
    const s = state();
    return `
      <div class="keypad">
        <label for="map-keypad">There’s a rusted keypad by the cemetery gate. Four digits. The groundskeeper says history is hasty.</label>
        <input id="map-keypad" type="text" inputmode="numeric" maxlength="4" placeholder="____" autocomplete="off" aria-label="Four digit gate code">
        <button class="btn btn--dark" type="button" data-code-submit>ENTER</button>
        <p class="keypad__msg" data-keypad-msg>${s.flags.historyFlashback ? 'You already know how hasty history is.' : 'Some years are worth remembering.'}</p>
      </div>`;
  }

  function mapHTML(selectedId) {
    const s = state();
    const loc = FH.MAP_LOCATIONS.find((l) => l.id === selectedId) || FH.MAP_LOCATIONS[0];
    return `
      <div class="overlay__panel overlay__panel--map">
        <button class="overlay__close" type="button" data-close-overlay aria-label="Close map">${icon('x')}</button>
        <div class="overlay__head">
          <div>
            <div class="overlay__kicker">ONE DAYTIME ERRAND PER WEEK</div>
            <h2>Leeds game map</h2>
            <p>Fictional errands and geography around the real venues. Pick a pin.</p>
          </div>
          <span class="tag ${s.errandUsed ? 'tag--dark' : 'tag--green'}" style="transform:rotate(1deg)">${s.errandUsed ? 'ERRAND USED THIS WEEK' : 'ERRAND AVAILABLE'}</span>
        </div>
        <div class="map-layout">
          <div class="map-left">
            <div class="map-canvas">${FH.Art.map(pinStates(), selectedId)}</div>
            <div class="map-legend">
              <span><i class="is-now"></i> Home</span>
              <span><i class="is-avail"></i> Errand available</span>
              <span><i class="is-done"></i> Visited this week</span>
              <span><i class="is-locked"></i> Locked</span>
            </div>
            <p class="map-note">A train still runs the old rail spur. Sometimes it stops the audience. Click a pin (or use Tab + Enter), then choose how to say hello. Map visits don’t cost energy.</p>
            <button class="map-walk" type="button" data-walkabout>${icon('map')}<span><b>Walk the district</b><small>Free-roam · no errand cost · WASD + E</small></span></button>
          </div>
          <div class="map-detail loc-detail">${mapDetailHTML(loc)}</div>
        </div>
      </div>`;
  }

  function renderMap(selectedId) {
    mapSelected = selectedId;
    const r = root();
    const wrap = r.querySelector('.overlay');
    if (!wrap) return;
    wrap.innerHTML = mapHTML(selectedId);
    const panel = wrap.querySelector('.overlay__panel');
    if (panel) { panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true'); }
    // Keep focus inside the map after selection.
    const pin = wrap.querySelector(`.map-pin[data-loc="${selectedId}"]`);
    if (pin && overlayType === 'map') {
      try { pin.focus({ preventScroll: true }); } catch (e) {}
    }
  }

  O.openMap = function (selectedId) {
    show(mapHTML(selectedId || 'base'), { type: 'map' });
  };

  function applyGreeting(locId, choice) {
    const s = state();
    const loc = FH.MAP_LOCATIONS.find((l) => l.id === locId);
    const g = FH.GREETINGS[locId];
    if (!loc || !g) return;
    if (s.errandUsed) return;
    if (locLocked(loc)) return;
    if (SUCCESS_FLAGS[locId] && s.flags[SUCCESS_FLAGS[locId]]) return;
    const outcome = g.outcomes[choice];
    if (!outcome) return;
    s.errandUsed = true;
    s.errandLog[locId] = s.week;
    if (outcome.success) {
      FH.Audio.sfx('success');
      if (locId === 'flower') {
        s.flags.rose = true;
        s.flags.earplugs = true;
        s.howdyJoy += 2;
        G().addRep(1);
      } else if (locId === 'pole') {
        s.flags.poleDone = true;
        s.howdyJoy += 1;
        G().addRep(1);
      } else if (locId === 'cemetery') {
        s.flags.cemeteryShow = true;
        s.flags.badge = true;
        G().addRep(1);
        s.attention = Math.max(0, s.attention - 1);
      } else if (locId === 'rollerdog') {
        s.flags.rollerdogDone = true;
        s.doorBuff = true;
        s.howdyJoy += 1;
      } else if (locId === 'ruins') {
        s.flags.ruinsShow = true;
        s.howdyJoy += 1;
        G().addRep(1);
      }
    } else {
      FH.Audio.sfx(locId === 'flower' || locId === 'cemetery' ? 'fail' : 'ghost');
      if (outcome.penalty === 'attention') {
        G().addAttention(1, 'The patrol remembers your face.');
      }
    }
    s.errandResults[locId] = {
      week: s.week,
      choice,
      success: !!outcome.success,
      who: outcome.who,
      short: outcome.text.length > 210 ? outcome.text.slice(0, 204).trim() + ' …' : outcome.text,
      reward: outcome.reward || 'No reward this time. Try a different greeting next week.',
    };
    G().save();
    G().updateHUD();
    G().refreshPhase();
    renderMap(locId);
  }

  function submitCode() {
    const s = state();
    const input = root().querySelector('#map-keypad');
    const msg = root().querySelector('[data-keypad-msg]');
    if (!input) return;
    const val = input.value.trim();
    if (val === '1838') {
      if (s.flags.historyFlashback) {
        if (msg) msg.textContent = 'The gate clicks, but you’ve already seen this reel. History is still hasty.';
        return;
      }
      s.flags.historyFlashback = true;
      G().addRep(1);
      G().save();
      G().updateHUD();
      flashReopenMap = true;
      O.openFlashback(true);
    } else {
      if (msg) msg.textContent = val.length === 0 ? 'Four digits. Think of a year that refuses to stay in the past.' : `“${val}” doesn’t open anything. The gate stays shut.`;
      FH.Audio.sfx('fail');
      input.select();
    }
  }

  O.openFlashback = function (reopenMap) {
    flashReopenMap = !!reopenMap;
    const fb = FH.HISTORY_FLASHBACK;
    FH.Audio.sfx('ghost');
    show(`
      <div class="overlay__panel overlay__panel--flash">
        <button class="overlay__close" type="button" data-flash-done aria-label="Close flashback">${icon('x')}</button>
        <div class="flashback">
          <div class="flashback__bar"><span><i></i> ARCHIVE REEL · 1838</span><span>LEEDS CEMETERY · GATE KEYPAD ACCEPTED</span></div>
          <div class="flashback__strip">
            <div class="coffee-ring"></div>
            <h3>${fb.title}</h3>
            ${fb.paragraphs.map((p) => `<p>${p}</p>`).join('')}
            <div class="flashback__ink">${fb.reward}</div>
          </div>
          <div class="flashback__foot">
            <span class="mono" style="font-size:.64rem;color:#5a4e42">+1★ Reputation · Hidden history found: “History Is Hasty”</span>
            <button class="btn btn--primary" type="button" data-flash-done>BACK TO 2026 ${icon('arrow')}</button>
          </div>
        </div>
      </div>`, { type: 'flashback' });
  };

  /* ------------------------------------------------------------
     CONFIRM (lobbying, resting)
     ------------------------------------------------------------ */
  O.openConfirm = function (opts) {
    confirmCb = opts.onConfirm || null;
    dismissible = true;
    show(`
      <div class="overlay__panel confirm">
        <button class="overlay__close" type="button" data-close-overlay aria-label="Cancel">${icon('x')}</button>
        <div class="overlay__kicker">${opts.kicker || 'ARE YOU SURE?'}</div>
        <h2>${opts.title || ''}</h2>
        <p>${opts.text || ''}</p>
        <div class="confirm__actions">
          <button class="btn" type="button" data-close-overlay>${opts.cancelLabel || 'Never mind'}</button>
          <button class="btn btn--primary" type="button" data-confirm-yes data-autofocus>${opts.confirmLabel || 'Do it'}</button>
        </div>
      </div>`, { type: 'confirm' });
  };

  O.confirmLobby = function (orderId) {
    const s = state();
    const order = s.orders.find((o) => o.uid === orderId || o.id === orderId);
    if (!order) return;
    const def = FH.ORDERS[order.id];
    if (s.rep < 5) {
      G().toast('Lobbying costs 5★. You don’t have enough Community Reputation yet.', 'bad', '★');
      return;
    }
    O.openConfirm({
      kicker: 'CITY COUNCIL · BACK ROOM',
      title: `Appeal Notice ${def.short}?`,
      text: `Spend <b>5★ Community Reputation</b> to get <b>${def.number}</b> quietly withdrawn. Effect: ${def.effectShort}. You have ${s.rep}★.`,
      confirmLabel: 'Spend 5★ &amp; lobby',
      cancelLabel: 'Keep the notice',
      onConfirm() {
        const st = state();
        const idx = st.orders.findIndex((o) => o.uid === orderId || o.id === orderId);
        if (idx === -1) return;
        if (st.rep < 5) { G().toast('Not enough Reputation.', 'bad', '★'); return; }
        const removed = st.orders.splice(idx, 1)[0];
        G().addRep(-5);
        FH.Audio.sfx('stamp');
        G().toast(`Notice ${FH.ORDERS[removed.id].short} withdrawn. A council aide owes you a coffee.`, 'good', '✓');
        G().save();
        G().updateHUD();
        G().refreshPhase();
      },
    });
  };

  /* ------------------------------------------------------------
     EVENT DELEGATION
     ------------------------------------------------------------ */
  document.addEventListener('click', (e) => {
    const target = e.target;
    if (!(target instanceof Element)) return;
    const r = root();
    if (!r.contains(target)) return;
    if (target.closest('[data-intro-go]')) {
      close();
      G().startFromIntro();
      return;
    }
    if (target.closest('[data-buy]')) {
      buyUpkeep(target.closest('[data-buy]').dataset.buy);
      return;
    }
    if (target.closest('[data-confirm-yes]')) {
      const cb = confirmCb;
      confirmCb = null;
      if (cb) cb();
      if (root().querySelector('.overlay') && overlayType === 'confirm') close();
      return;
    }
    if (target.closest('[data-flash-done]')) {
      close();
      if (flashReopenMap) { flashReopenMap = false; O.openMap('cemetery'); }
      return;
    }
    if (target.closest('[data-code-submit]')) {
      submitCode();
      return;
    }
    if (target.closest('[data-greet]')) {
      if (overlayType !== 'map') return;
      const btn = target.closest('[data-greet]');
      applyGreeting(mapSelected, btn.dataset.greet);
      return;
    }
    if (target.closest('[data-walkabout]')) {
      const loc = mapSelected;
      close();
      if (FH.Walkabout) FH.Walkabout.open(loc);
      return;
    }
    if (target.closest('[data-close-map]') || target.closest('[data-close-overlay]')) {
      close();
      return;
    }
    // Map pins
    const pin = target.closest('[data-loc]');
    if (pin && overlayType === 'map') {
      renderMap(pin.dataset.loc);
      FH.Audio.sfx('click');
      return;
    }
    // clicking dim backdrop closes if dismissible
    if (target.matches('[data-overlay]') && dismissible) close();
  });

  // Allow Enter/Space on focused SVG pins
  document.addEventListener('keydown', (e) => {
    const r = root();
    if (!r.querySelector('.overlay')) return;
    if (e.key === 'Escape' && dismissible) {
      e.preventDefault();
      if (overlayType === 'flashback') {
        close();
        if (flashReopenMap) { flashReopenMap = false; O.openMap('cemetery'); }
      } else close();
      return;
    }
    if (overlayType === 'map') {
      const active = document.activeElement;
      if (active && active.matches && active.matches('.map-pin') && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        renderMap(active.dataset.loc);
        return;
      }
      // H / F / X greetings when buttons are present
      const tag = active && active.tagName ? active.tagName.toLowerCase() : '';
      if (tag !== 'input' && tag !== 'textarea' && /^[hfx]$/i.test(e.key)) {
        const btn = r.querySelector(`[data-greet="${e.key.toUpperCase()}"]`);
        if (btn) { e.preventDefault(); btn.click(); }
      }
    }
    if (e.key === 'Enter' && overlayType === 'map' && document.activeElement && document.activeElement.id === 'map-keypad') {
      e.preventDefault();
      submitCode();
    }
  });

  FH.Overlays = O;
})();

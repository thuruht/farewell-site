/* ============================================================
   SHOW NIGHT MINIGAMES
   Each returns a Promise that resolves with { ok, meta }
   after the player finishes the task.
   ============================================================ */
(function () {
  'use strict';
  const FH = (window.FH = window.FH || {});
  const A = () => FH.Audio;

  function layer() {
    return document.getElementById('minigame-layer');
  }

  function closeLayer() {
    const l = layer();
    if (l) {
      l.innerHTML = '';
      l.classList.remove('is-open');
      document.body.classList.remove('modal-open');
    }
  }

  function mount(html) {
    const l = layer();
    l.innerHTML = html;
    l.classList.add('is-open');
    document.body.classList.add('modal-open');
    return l.querySelector('.mg');
  }

  function finishPanel(mg, { tone = 'good', kicker = 'PROBLEM SOLVED', title, text, btn = 'Back to the show floor', extra = '' }) {
    const foot = mg.querySelector('.mg-body');
    const result = document.createElement('div');
    result.className = 'mg-result mg-result--' + tone;
    result.innerHTML = `
      <div class="mg-result__stamp">${kicker}</div>
      <h3>${title}</h3>
      <p>${text}</p>
      ${extra}
      <button class="btn btn--primary btn--lg" type="button" data-mg-done>${btn} <span aria-hidden="true">→</span></button>
    `;
    foot.innerHTML = '';
    foot.appendChild(result);
    const btnEl = result.querySelector('[data-mg-done]');
    if (btnEl) btnEl.focus({ preventScroll: true });
  }

  /* ---------------- TOILET ---------------- */
  function toilet(task, handlers) {
    return new Promise((resolve) => {
      const ancient = task.type === 'ancientToilet';
      const title = ancient ? 'The Unfinished Toilet, est. 1931' : 'The Toilet Is Blocked Again';
      const kicker = ancient ? 'CROSS-CENTURY PLUMBING' : 'PLUMBING EMERGENCY';
      const intro = ancient
        ? 'It has waited ninety-five years for a flush. No pressure, but the ghost of the night nurse is watching.'
        : 'Five good pumps and the plumbing forgets its grudge. Miss the window and it settles, and so do your ribs.';
      const mg = mount(`
        <div class="mg mg--toilet" role="dialog" aria-modal="true" aria-label="${title}">
          <header class="mg__head">
            <div>
              <div class="mg__kicker">${kicker}</div>
              <h2>${title}</h2>
              <p>${intro}</p>
            </div>
            <div class="mg__badge">−1 <span>energy</span></div>
          </header>
          <div class="mg-body">
            <div class="plunge-stage" data-stage>
              <div class="plunge-tiles"></div>
              <svg class="plunge-art" viewBox="0 0 460 250" aria-hidden="true">
                <defs>
                  <linearGradient id="tankGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stop-color="#f4efe1"/><stop offset="1" stop-color="#c9c1aa"/>
                  </linearGradient>
                  <clipPath id="bowlClip"><path d="M116 152 h190 c0 50 -25 79 -58 86 h-74 c-33 -7 -58 -36 -58 -86z"/></clipPath>
                </defs>
                <rect x="330" y="18" width="16" height="180" rx="5" fill="#6c6558"/>
                <rect x="320" y="72" width="36" height="16" rx="4" fill="#9a3b2e"/>
                <rect x="346" y="18" width="88" height="14" rx="5" fill="#575145"/>
                <rect x="142" y="22" width="156" height="96" rx="10" fill="url(#tankGrad)" stroke="#1d1a17" stroke-width="4"/>
                <rect x="156" y="8" width="128" height="20" rx="6" fill="#e8e1cf" stroke="#1d1a17" stroke-width="4"/>
                <circle cx="272" cy="20" r="7" fill="#c7c0ad" stroke="#1d1a17" stroke-width="3"/>
                <rect x="160" y="46" width="42" height="8" rx="4" fill="#a69d88"/>
                <rect x="226" y="118" width="26" height="36" fill="#d8d0bc" stroke="#1d1a17" stroke-width="4"/>
                <path d="M112 150 h198 v16 c0 50 -28 82 -64 90 h-70 c-36 -8 -64 -40 -64 -90z" fill="#f4efe1" stroke="#1d1a17" stroke-width="4"/>
                <g clip-path="url(#bowlClip)">
                  <rect class="plunge-water" x="100" y="176" width="230" height="90" fill="#3f8fa8"/>
                  <path class="plunge-wave" d="M96 180 q18 -10 36 0 t36 0 t36 0 t36 0 t36 0 t36 0 v20 h-216z" fill="#6ec3d8" opacity=".85"/>
                  <circle class="plunge-bubble b1" cx="170" cy="206" r="6" fill="#d8f3fa" opacity=".8"/>
                  <circle class="plunge-bubble b2" cx="226" cy="192" r="4" fill="#d8f3fa" opacity=".7"/>
                  <circle class="plunge-bubble b3" cx="264" cy="212" r="5" fill="#d8f3fa" opacity=".7"/>
                </g>
                <ellipse class="plunge-seat" cx="212" cy="156" rx="104" ry="14" fill="none" stroke="#1d1a17" stroke-width="5" stroke-dasharray="2 0"/>
                <rect x="180" y="238" width="64" height="10" rx="3" fill="#b9b09a" stroke="#1d1a17" stroke-width="3"/>
                <g class="plunge-stink" fill="none" stroke="#7e8a61" stroke-width="4" stroke-linecap="round">
                  <path d="M120 120 q-10 -14 0 -26 q8 -10 0 -20"/>
                  <path d="M300 128 q10 -14 0 -26 q-8 -10 0 -20"/>
                </g>
              </svg>
              <div class="plunge-plunger" data-plunger aria-hidden="true">
                <svg viewBox="0 0 90 180">
                  <rect x="38" y="0" width="14" height="116" rx="7" fill="#b87542" stroke="#1d1a17" stroke-width="4"/>
                  <rect x="32" y="0" width="26" height="18" rx="8" fill="#b87542" stroke="#1d1a17" stroke-width="4"/>
                  <path d="M10 128 q35 -34 70 0 q6 8 -4 12 h-62 q-10 -4 -4 -12z" fill="#b3352e" stroke="#1d1a17" stroke-width="4"/>
                  <rect x="31" y="136" width="28" height="12" rx="3" fill="#7f221e" stroke="#1d1a17" stroke-width="4"/>
                </svg>
              </div>
              <div class="plunge-quip" data-quip>Give it five good pumps.</div>
            </div>
            <div class="plunge-panel">
              <div class="plunge-pips" data-pips aria-label="Pumps completed">
                ${[1, 2, 3, 4, 5].map((n) => `<span class="pump-pip" data-pip="${n}">${n}</span>`).join('')}
              </div>
              <div class="mg-meter" aria-label="Time left">
                <div class="mg-meter__fill" data-timer></div>
              </div>
              <button class="btn btn--plunger" type="button" data-pump>
                <span class="plunger-ico" aria-hidden="true">🪠</span>
                <span><strong>PLUNGE!</strong><small>Click, tap, or hit SPACE</small></span>
              </button>
              <p class="mg-hint">Five pumps before the water settles. Each pump buys you a little more time.</p>
            </div>
          </div>
        </div>
      `);

      let pumps = 0;
      let totalPumps = 0;
      let timeLeft = 12;
      let lastPump = 0;
      let running = true;
      let lastTs = performance.now();
      const totalTime = 12;
      const stage = mg.querySelector('[data-stage]');
      const plunger = mg.querySelector('[data-plunger]');
      const quip = mg.querySelector('[data-quip]');
      const timerEl = mg.querySelector('[data-timer]');
      const pumpBtn = mg.querySelector('[data-pump]');
      const pips = Array.from(mg.querySelectorAll('.pump-pip'));

      function paint() {
        pips.forEach((p, i) => p.classList.toggle('is-on', i < pumps));
        timerEl.style.width = Math.max(0, Math.min(100, (timeLeft / totalTime) * 100)) + '%';
        timerEl.classList.toggle('is-low', timeLeft < 3.5);
        stage.style.setProperty('--pressure', pumps);
      }

      function doPump() {
        if (!running) return;
        const now = performance.now();
        if (now - lastPump < 230) return;
        lastPump = now;
        pumps++;
        totalPumps++;
        timeLeft = Math.min(totalTime, timeLeft + 0.85);
        plunger.classList.remove('is-pumping');
        void plunger.offsetWidth;
        plunger.classList.add('is-pumping');
        stage.classList.toggle('is-sloshing', pumps % 2 === 1);
        if (A()) A().sfx('plunger');
        const quips = [
          'Give it five good pumps.',
          'Something gurgles back. Rude.',
          'A bubble the size of a fist. Progress.',
          'The pipe is thinking about it.',
          'Almost. Don’t let it settle now.',
          'That’s the sound of victory (probably).',
        ];
        quip.textContent = quips[Math.min(pumps, quips.length - 1)];
        paint();
        if (pumps >= 5) {
          running = false;
          stage.classList.add('is-flushed');
          if (A()) A().sfx('success');
          setTimeout(() => {
            finishPanel(mg, {
              title: ancient ? 'It Flushes.' : 'Flushed. Gloriously Flushed.',
              text: ancient
                ? 'Ninety-five years of waiting, one glorious swirl. The night nurse nods, once. You are now, officially, a Cross-Century Plumber.'
                : 'The water vanishes with a sound like a punk band ending a song. Somewhere, a pipe sighs in relief.',
              extra: `<div class="mg-stat-row"><span><b>${totalPumps}</b> pumps</span><span><b>${pumps}</b> in the final run</span></div>`,
            });
            const done = mg.querySelector('[data-mg-done]');
            done.addEventListener('click', () => {
              closeLayer();
              resolve({ ok: true, meta: { pumps: totalPumps, ancient } });
            });
          }, 520);
        }
      }

      function frame(ts) {
        if (!running) return;
        const dt = Math.min(0.5, Math.max(0, (ts - lastTs) / 1000));
        lastTs = ts;
        timeLeft -= dt;
        if (timeLeft <= 0) {
          // The water settles. Cost: one unit of energy, then retry.
          pumps = 0;
          timeLeft = 10;
          stage.classList.remove('is-sloshing');
          stage.classList.add('is-settled');
          setTimeout(() => stage.classList.remove('is-settled'), 500);
          quip.textContent = 'It settled. You’re soaked. Again.';
          pips.forEach((p) => p.classList.remove('is-on'));
          paint();
          if (handlers && handlers.wear) handlers.wear(1, 'The water settled. You lost a lung and some dignity.');
          if (A()) A().sfx('fail');
        }
        timerEl.style.width = Math.max(0, Math.min(100, (timeLeft / totalTime) * 100)) + '%';
        timerEl.classList.toggle('is-low', timeLeft < 3.5);
        requestAnimationFrame(frame);
      }

      function onKey(e) {
        if (e.code === 'Space' || e.code === 'Enter') {
          if (document.activeElement === pumpBtn) return;
          e.preventDefault();
          doPump();
        }
      }

      pumpBtn.addEventListener('click', doPump);
      window.addEventListener('keydown', onKey);
      // Clean up listeners when the result button finishes the task.
      const observer = new MutationObserver(() => {
        if (!mg.isConnected) {
          running = false;
          window.removeEventListener('keydown', onKey);
          observer.disconnect();
        }
      });
      observer.observe(layer(), { childList: true });
      paint();
      requestAnimationFrame((ts) => {
        lastTs = ts;
        requestAnimationFrame(frame);
      });
      pumpBtn.focus({ preventScroll: true });
      // Keep the key handler from lingering after resolve
      const stopKey = setInterval(() => {
        if (!running) {
          // result panel is showing; no-op
        }
        if (!layer().querySelector('.mg--toilet')) {
          window.removeEventListener('keydown', onKey);
          clearInterval(stopKey);
        }
      }, 400);
    });
  }

  /* ---------------- BREAKER ---------------- */
  function breaker(task, handlers) {
    return new Promise((resolve) => {
      const mg = mount(`
        <div class="mg mg--breaker" role="dialog" aria-modal="true" aria-label="The electricity jumped again">
          <header class="mg__head">
            <div>
              <div class="mg__kicker">BASEMENT · FUSE BOX</div>
              <h2>The Electricity Jumped Again</h2>
              <p>Three phases, three pushes. Hit the green when the needle swings into it. A miss means the box nips your knuckles.</p>
            </div>
            <div class="mg__badge">−1 <span>energy</span></div>
          </header>
          <div class="mg-body">
            <div class="breaker-box">
              <div class="breaker-top">
                <div class="breaker-label">DANGER <span>440 VOLTS &amp; A BAD ATTITUDE</span></div>
                <div class="breaker-phases">
                  ${[1, 2, 3].map((n) => `<span class="phase-dot" data-dot="${n}">${n}</span>`).join('')}
                </div>
              </div>
              <div class="breaker-gauge" data-gauge>
                <div class="breaker-safe" data-safe></div>
                <div class="breaker-needle" data-needle></div>
                <div class="breaker-scale"><span>0</span><span>20</span><span>40</span><span>60</span><span>80</span><span>100</span></div>
              </div>
              <div class="breaker-readout">
                <span class="breaker-lamp" data-lamp></span>
                <span data-status>Phase 1 · center the needle</span>
              </div>
            </div>
            <button class="btn btn--push" type="button" data-push>
              <span class="push-ico" aria-hidden="true">⚡</span>
              <span><strong>PUSH THE BREAKER</strong><small>Click, tap, or press SPACE</small></span>
            </button>
            <p class="mg-hint" data-quip>It’s all in the wrist. And the timing. Mostly the timing.</p>
          </div>
        </div>
      `);

      const phases = [
        { center: 0.5, width: 0.38, period: 1750 },
        { center: 0.29, width: 0.31, period: 1550 },
        { center: 0.71, width: 0.25, period: 1350 },
      ];
      let phase = 0;
      let needlePos = 0;
      let phaseStart = performance.now();
      let running = true;
      let locked = false;
      let zaps = 0;
      const gauge = mg.querySelector('[data-gauge]');
      const safe = mg.querySelector('[data-safe]');
      const needle = mg.querySelector('[data-needle]');
      const dots = Array.from(mg.querySelectorAll('.phase-dot'));
      const status = mg.querySelector('[data-status]');
      const quip = mg.querySelector('[data-quip]');
      const lamp = mg.querySelector('[data-lamp]');
      const pushBtn = mg.querySelector('[data-push]');

      function setPhase(n) {
        phase = n;
        const p = phases[phase];
        safe.style.left = (p.center - p.width / 2) * 100 + '%';
        safe.style.width = p.width * 100 + '%';
        dots.forEach((d, i) => {
          d.classList.toggle('is-done', i < phase);
          d.classList.toggle('is-now', i === phase);
        });
        status.textContent = `Phase ${phase + 1} of 3 · center the needle`;
        phaseStart = performance.now();
      }

      function frame(now) {
        if (!running) return;
        const p = phases[phase];
        if (p && !locked) {
          let t = ((now - phaseStart) / p.period) % 1;
          if (t < 0) t += 1;
          needlePos = t < 0.5 ? t * 2 : 2 - t * 2;
          needle.style.left = needlePos * 100 + '%';
        }
        requestAnimationFrame(frame);
      }

      function attempt() {
        if (!running || locked) return;
        const p = phases[phase];
        const hit = Math.abs(needlePos - p.center) <= p.width / 2;
        if (hit) {
          if (A()) A().sfx('select');
          dots[phase].classList.add('is-done');
          phase++;
          locked = true;
          lamp.className = 'breaker-lamp is-good';
          status.textContent = phase < 3 ? 'CLUNK. One phase back online.' : 'CLUNK. All three phases live.';
          quip.textContent = ['Nice. One down.', 'The lights flicker, then commit to existing.', 'That’s it. The room is yours.'][Math.min(phase - 1, 2)];
          setTimeout(() => {
            locked = false;
            lamp.className = 'breaker-lamp';
            if (phase >= 3) {
              running = false;
              if (A()) A().sfx('success');
              finishPanel(mg, {
                title: 'Power Restored. Half-Bright, Fully Glorious.',
                text: 'The basement settles. Upstairs, the PA coughs to life and a small amp fan whirs like a satisfied cat. Only half the venue has electricity, which is technically an improvement.',
                extra: `<div class="mg-stat-row"><span><b>${zaps}</b> zaps</span><span><b>3 / 3</b> phases live</span></div>`,
              });
              mg.querySelector('[data-mg-done]').addEventListener('click', () => {
                closeLayer();
                window.removeEventListener('keydown', onKey);
                resolve({ ok: true, meta: { zaps } });
              });
            } else {
              setPhase(phase);
            }
          }, 360);
        } else {
          zaps++;
          locked = true;
          lamp.className = 'breaker-lamp is-bad';
          gauge.classList.remove('is-zapped');
          void gauge.offsetWidth;
          gauge.classList.add('is-zapped');
          status.textContent = 'ZAP! The box nipped you. Shake it off.';
          quip.textContent = ['“Ow.” — you, out loud, in the basement.', 'The fuse box would like you to try again.', 'Your knuckles are now 4% more experienced.'][Math.min(zaps - 1, 2)];
          if (A()) A().sfx('zap');
          if (handlers && handlers.zap) handlers.zap();
          setTimeout(() => {
            locked = false;
            lamp.className = 'breaker-lamp';
            phaseStart = performance.now();
          }, 300);
        }
      }

      function onKey(e) {
        if (e.code === 'Space' || e.code === 'Enter') {
          if (e.repeat) return;
          e.preventDefault();
          attempt();
        }
      }

      pushBtn.addEventListener('click', attempt);
      window.addEventListener('keydown', onKey);
      const cleanup = setInterval(() => {
        if (!layer().querySelector('.mg--breaker')) {
          running = false;
          window.removeEventListener('keydown', onKey);
          clearInterval(cleanup);
        }
      }, 400);
      setPhase(0);
      requestAnimationFrame((ts) => {
        phaseStart = ts;
        requestAnimationFrame(frame);
      });
      pushBtn.focus({ preventScroll: true });
    });
  }

  /* ---------------- ROOF ---------------- */
  function roof(task, handlers) {
    return new Promise((resolve) => {
      const duration = 12; // seconds of song the desk has to survive
      const hitCost = 8;
      const mg = mount(`
        <div class="mg mg--roof" role="dialog" aria-modal="true" aria-label="The roof is leaking on the console">
          <header class="mg__head">
            <div>
              <div class="mg__kicker">ROOF LEAK · MIXING DESK</div>
              <h2>Rain on the Console</h2>
              <p>Drag the bucket under the drips. Every drop that lands on the board costs $8 in towels and prayers. Keep the music alive until the song ends.</p>
            </div>
            <div class="mg__badge mg__badge--soft">$8 <span>per hit</span></div>
          </header>
          <div class="mg-body">
            <div class="roof-stage" data-stage tabindex="0" aria-label="Move the bucket with the mouse, touch, or arrow keys">
              <div class="roof-ceiling">
                <span class="roof-stain s1"></span><span class="roof-stain s2"></span><span class="roof-stain s3"></span>
              </div>
              <div class="roof-desk">
                <div class="desk-label">MIXING DESK · DO NOT GET WET</div>
                <div class="desk-sliders">${'<i></i>'.repeat(14)}</div>
                <div class="desk-power" data-power></div>
              </div>
              <div class="roof-bucket" data-bucket>
                <svg viewBox="0 0 120 120" aria-hidden="true">
                  <path d="M18 38 q42 -42 84 0" fill="none" stroke="#1d1a17" stroke-width="5" stroke-linecap="round"/>
                  <path d="M14 42 h92 l-11 66 q-35 10 -70 0z" fill="#d8d0bc" stroke="#1d1a17" stroke-width="5" stroke-linejoin="round"/>
                  <path d="M21 58 h78 l-3 18 q-36 8 -72 0z" fill="#3f8fa8"/>
                  <path d="M27 44 v56 M60 44 v68 M93 44 v56" stroke="#b9b09a" stroke-width="3" opacity=".7"/>
                </svg>
                <span class="bucket-tag">BUCKET</span>
              </div>
              <div class="roof-hud">
                <span class="roof-chip"><b data-caught>0</b> caught</span>
                <span class="roof-chip roof-chip--bad"><b data-hits>0</b> hits · <b data-dmg>$0</b></span>
              </div>
              <div class="roof-timer"><div class="mg-meter"><div class="mg-meter__fill mg-meter__fill--blue" data-timer></div></div></div>
              <div class="roof-floaters" data-floaters></div>
            </div>
            <p class="mg-hint">Move the mouse over the stage, drag with your finger, or use ← → arrow keys. Line the bucket up with each glowing landing mark.</p>
          </div>
        </div>
      `);

      const stage = mg.querySelector('[data-stage]');
      const bucket = mg.querySelector('[data-bucket]');
      const timerEl = mg.querySelector('[data-timer]');
      const caughtEl = mg.querySelector('[data-caught]');
      const hitsEl = mg.querySelector('[data-hits]');
      const dmgEl = mg.querySelector('[data-dmg]');
      const powerEl = mg.querySelector('[data-power]');
      const floaters = mg.querySelector('[data-floaters]');
      const sources = [0.22, 0.48, 0.76];
      const drops = [];
      let bucketX = 0.5;
      let targetX = 0.5;
      let caught = 0;
      let hits = 0;
      let elapsed = 0;
      let spawnTimer = 0.9;
      let nextSource = 0;
      let running = true;
      let dragging = false;
      let lastTs = performance.now();
      let dropId = 0;
      let catchY = 0.68;
      let catchHalf = 0.1;

      function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

      // Match the catch line to the bucket mouth on the current stage aspect ratio.
      function measureCatch() {
        const sr = stage.getBoundingClientRect();
        const br = bucket.getBoundingClientRect();
        if (!sr.width || !sr.height || !br.height) return;
        catchY = clamp(((br.top + br.height * 0.16) - sr.top) / sr.height, 0.35, 0.88);
        catchHalf = clamp(((br.width * 0.5) / sr.width) * 1.35, 0.08, 0.18);
      }

      function updateBucket() {
        bucket.style.left = bucketX * 100 + '%';
      }

      function pointerToTarget(e) {
        const r = stage.getBoundingClientRect();
        targetX = clamp((e.clientX - r.left) / r.width, 0.11, 0.89);
      }

      function spawnDrop() {
        measureCatch();
        const src = sources[nextSource % sources.length];
        nextSource++;
        const x = clamp(src + (Math.random() * 0.1 - 0.05), 0.08, 0.92);
        const warn = document.createElement('div');
        warn.className = 'roof-warn';
        warn.style.left = x * 100 + '%';
        stage.appendChild(warn);
        const el = document.createElement('div');
        el.className = 'roof-drop';
        el.style.left = x * 100 + '%';
        el.style.top = '0%';
        stage.appendChild(el);
        drops.push({ id: ++dropId, x, y: 0.04, speed: 0.23 + Math.random() * 0.05, el, warn });
        if (dropId % 3 === 0 && A()) A().sfx('drip');
      }

      function floater(text, xPct, cls) {
        const f = document.createElement('div');
        f.className = 'roof-floater ' + (cls || '');
        f.textContent = text;
        f.style.left = clamp(xPct, 0.12, 0.88) * 100 + '%';
        floaters.appendChild(f);
        setTimeout(() => f.remove(), 820);
      }

      function tick(ts) {
        if (!running) return;
        const rawDt = Math.max(0, (ts - lastTs) / 1000);
        const dt = Math.min(0.2, rawDt);
        lastTs = ts;
        // The song clock runs on real time; drop physics clamps long frames.
        elapsed += Math.min(0.5, rawDt);
        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          spawnDrop();
          spawnTimer = 0.95 + Math.random() * 0.3;
        }
        // Bucket follows the target with a little weight.
        bucketX += (targetX - bucketX) * Math.min(1, dt * 26);
        updateBucket();

        for (let i = drops.length - 1; i >= 0; i--) {
          const d = drops[i];
          d.y += d.speed * dt;
          d.el.style.top = d.y * 100 + '%';
          // A soft puddle marker shows where this drip will land.
          const prog = clamp(d.y / catchY, 0, 1);
          d.warn.style.opacity = String(clamp((prog - 0.12) * 1.15, 0, 0.8));
          if (d.y >= catchY) {
            // Catch test: the bucket mouth measured from the rendered bucket.
            if (Math.abs(d.x - bucketX) <= catchHalf) {
              caught++;
              caughtEl.textContent = caught;
              floater('+1', d.x, 'is-catch');
              d.el.classList.add('is-caught');
              if (A()) A().sfx('drip');
            } else {
              hits++;
              hitsEl.textContent = hits;
              dmgEl.textContent = '$' + hits * hitCost;
              floater('−$8', d.x, 'is-hit');
              powerEl.classList.remove('is-shorted');
              void powerEl.offsetWidth;
              powerEl.classList.add('is-shorted');
              if (A()) A().sfx('splash');
            }
            d.warn.remove();
            const dead = d.el;
            setTimeout(() => dead.remove(), 180);
            drops.splice(i, 1);
          }
        }

        const remain = Math.max(0, 1 - elapsed / duration);
        timerEl.style.width = remain * 100 + '%';
        if (elapsed >= duration) {
          finish();
          return;
        }
        requestAnimationFrame(tick);
      }

      function finish() {
        running = false;
        drops.forEach((d) => { d.el.remove(); if (d.warn) d.warn.remove(); });
        drops.length = 0;
        const damage = hits * hitCost;
        if (A()) A().sfx(hits <= 2 ? 'success' : 'tear');
        const title = hits === 0
          ? 'Not a Drop on the Board.'
          : hits <= 3
            ? 'The Desk Survives. Mostly.'
            : 'The Desk Has Seen Things.';
        const text = hits === 0
          ? 'You caught every single drip. The mixing desk stays dry, the power strip stays boring, and somewhere a sound engineer feels a strange disturbance in the force.'
          : `You caught ${caught} drips and missed ${hits}. The board took ${'$' + damage} worth of damage and made a noise like a cat being unplugged. The show goes on.`;
        finishPanel(mg, {
          title,
          text,
          tone: hits <= 3 ? 'good' : 'warn',
          extra: `<div class="mg-stat-row"><span><b>${caught}</b> caught</span><span><b>${hits}</b> missed</span><span><b>$${damage}</b> damage</span></div>`,
        });
        mg.querySelector('[data-mg-done]').addEventListener('click', () => {
          closeLayer();
          window.removeEventListener('keydown', onKey);
          resolve({ ok: true, meta: { caught, hits, damage } });
        });
      }

      function onKey(e) {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          e.preventDefault();
          targetX = clamp(targetX - 0.055, 0.11, 0.89);
        } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          e.preventDefault();
          targetX = clamp(targetX + 0.055, 0.11, 0.89);
        }
      }

      stage.addEventListener('pointerdown', (e) => {
        dragging = true;
        try { stage.setPointerCapture(e.pointerId); } catch (err) {}
        pointerToTarget(e);
        stage.focus({ preventScroll: true });
      });
      stage.addEventListener('pointermove', (e) => {
        if (dragging || e.pointerType === 'mouse' || e.pointerType === 'pen') pointerToTarget(e);
      });
      const endDrag = () => { dragging = false; };
      stage.addEventListener('pointerup', endDrag);
      stage.addEventListener('pointercancel', endDrag);
      window.addEventListener('keydown', onKey);
      const cleanup = setInterval(() => {
        if (!layer().querySelector('.mg--roof')) {
          running = false;
          window.removeEventListener('keydown', onKey);
          clearInterval(cleanup);
        }
      }, 400);

      updateBucket();
      requestAnimationFrame((ts) => {
        lastTs = ts;
        requestAnimationFrame(tick);
      });
    });
  }

  /* ---------------- GUARD ---------------- */
  function guard(task, handlers) {
    return new Promise((resolve) => {
      const coffee = FH.Game ? FH.Game.getState().coffee : 0;
      const canCoffee = coffee >= 3;
      const mg = mount(`
        <div class="mg mg--choice" role="dialog" aria-modal="true" aria-label="A door person and a regular are arguing">
          <header class="mg__head">
            <div>
              <div class="mg__kicker">FRONT OF HOUSE · DISPUTE</div>
              <h2>A Door Person and a Regular Are Squaring Up</h2>
              <p>The door person and a very tired regular are nose to nose by the coffee urn. The band is mid-song. Everyone is looking at you, the volunteer.</p>
            </div>
            <div class="mg__badge mg__badge--soft">${coffee} <span>cups left</span></div>
          </header>
          <div class="mg-body">
            <div class="standoff-art" aria-hidden="true">
              <div class="standoff-person left"><span class="head"></span><span class="body"></span><em>GUARD</em></div>
              <div class="standoff-bolt">⚡</div>
              <div class="standoff-person right"><span class="head"></span><span class="body"></span><em>REGULAR</em></div>
            </div>
            <p class="mg-hint">Two ways out. One costs coffee. The other costs what people say about you afterward.</p>
            <div class="choice-grid">
              <button class="choice-card choice-card--coffee" type="button" data-choice="coffee" ${canCoffee ? '' : 'disabled'}>
                <span class="choice-card__tag">OPTION A</span>
                <strong>Hand over a cup of coffee</strong>
                <span>Costs 3 cups. Nobody can stay furious while holding a warm mug. Probably.</span>
                <em>${canCoffee ? '−3 cups · no reputation hit' : 'Needs 3 cups — the urn is empty'}</em>
              </button>
              <button class="choice-card choice-card--ignore" type="button" data-choice="ignore">
                <span class="choice-card__tag">OPTION B</span>
                <strong>Pretend not to see</strong>
                <span>You suddenly become fascinated by the ceiling. The argument gets loud, then personal, then posted online.</span>
                <em>−2 Community Reputation</em>
              </button>
            </div>
          </div>
        </div>
      `);
      mg.querySelectorAll('[data-choice]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (btn.disabled) return;
          const choice = btn.dataset.choice;
          if (A()) A().sfx(choice === 'coffee' ? 'cash' : 'fail');
          const result = document.createElement('div');
          result.className = 'mg-result ' + (choice === 'coffee' ? 'mg-result--good' : 'mg-result--warn');
          result.innerHTML = choice === 'coffee'
            ? `<div class="mg-result__stamp">SITUATION DEFUSED</div>
               <h3>One Coffee, Zero Casualties.</h3>
               <p>You press a warm cup into the door person’s hand. They blink at it. The regular blinks at it. Somehow, everyone is now discussing whether the beans are fair trade. The band plays on.</p>
               <button class="btn btn--primary btn--lg" type="button" data-mg-done>Back to the show floor <span aria-hidden="true">→</span></button>`
            : `<div class="mg-result__stamp">SITUATION IGNORED</div>
               <h3>You Study the Ceiling.</h3>
               <p>The door person storms off. The regular tells the whole room. By the time the last band starts, everyone has heard that Farewell/Howdy “doesn’t do anything about fights.” That’s going to leave a mark on your reputation.</p>
               <button class="btn btn--primary btn--lg" type="button" data-mg-done>Back to the show floor <span aria-hidden="true">→</span></button>`;
          mg.querySelector('.mg-body').innerHTML = '';
          mg.querySelector('.mg-body').appendChild(result);
          result.querySelector('[data-mg-done]').addEventListener('click', () => {
            closeLayer();
            resolve({ ok: true, meta: { choice } });
          });
        });
      });
      const first = mg.querySelector('[data-choice]:not([disabled])');
      if (first) first.focus({ preventScroll: true });
    });
  }

  /* ---------------- CEMETERY ECHO ---------------- */
  function echo(task, handlers) {
    return new Promise((resolve) => {
      const mg = mount(`
        <div class="mg mg--choice mg--echo" role="dialog" aria-modal="true" aria-label="Echo of Leeds">
          <header class="mg__head">
            <div>
              <div class="mg__kicker">LEEDS CEMETERY · SOMETHING IS LISTENING</div>
              <h2>Echo of Leeds</h2>
              <p>The candles gutter. Between the headstones, a line of figures rises out of the mist — county clerks in 2023 windbreakers, clipboards up, faces hard. They think you’ve come to dispute a commercial overlay. Then one of them notices the guitar in your hands.</p>
            </div>
          </header>
          <div class="mg-body">
            <div class="echo-art" aria-hidden="true">
              <span class="echo-moon"></span>
              <span class="echo-tomb t1"></span><span class="echo-tomb t2"></span><span class="echo-tomb t3"></span>
              <span class="echo-ghosts">${'<i></i>'.repeat(5)}</span>
              <span class="echo-tuner">E · A · D · G · B · E</span>
            </div>
            <div class="echo-box">
              <p><em>“You there,”</em> says the lead appraiser, in a voice like a rusty hinge. <em>“Do you have a comparable sale?”</em></p>
              <p>You hold up the guitar. You play one flat, wobbling low E. The appraiser lowers her clipboard. <em>“Oh,”</em> she says. <em>“You’re tuning.”</em> One by one, the clerks sit down on the headstones, clipboards across their knees, and wait for the song.</p>
            </div>
            <div class="choice-grid">
              <button class="choice-card choice-card--coffee" type="button" data-choice="tune">
                <span class="choice-card__tag">OPTION A</span>
                <strong>Tune the low E, very carefully</strong>
                <span>Give them the oldest, truest note in punk: the one that says “we’re about to start.”</span>
                <em>+2 Reputation · Howdy is proud</em>
              </button>
              <button class="choice-card choice-card--ignore" type="button" data-choice="riff">
                <span class="choice-card__tag">OPTION B</span>
                <strong>Play them the loudest riff you know</strong>
                <span>They came for a fight and got a show. The captain taps his boot. The dead have missed this.</span>
                <em>+2 Reputation · Howdy is proud</em>
              </button>
            </div>
          </div>
        </div>
      `);
      mg.querySelectorAll('[data-choice]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const choice = btn.dataset.choice;
          if (A()) A().sfx('ghost');
          const result = document.createElement('div');
          result.className = 'mg-result mg-result--ghost';
          result.innerHTML = `
            <div class="mg-result__stamp">THE DEAD STAY FOR THE ENCORE</div>
            <h3>${choice === 'tune' ? 'Perfect Pitch, Perfect Silence.' : 'A Riff for the Forgotten.'}</h3>
            <p>${choice === 'tune'
              ? 'You turn the peg a quarter hair. The note settles clean and round over the headstones. For one second, nobody in Leeds is an enemy of anybody. The militia ghosts listen to the whole set, then fade with the candles.'
              : 'You hit the riff. The captain’s boot starts tapping. By the second bar the whole company is nodding along, muskets forgotten across their knees. When the song ends, they stand, salute with the wrong hands, and dissolve into the mist.'}</p>
            <p class="echo-footnote">The groundskeeper watches from the gate. “They do that,” he says. “Nobody ever plays them anything.”</p>
            <button class="btn btn--primary btn--lg" type="button" data-mg-done>Back to the graveyard set <span aria-hidden="true">→</span></button>
          `;
          mg.querySelector('.mg-body').innerHTML = '';
          mg.querySelector('.mg-body').appendChild(result);
          result.querySelector('[data-mg-done]').addEventListener('click', () => {
            closeLayer();
            resolve({ ok: true, meta: { choice } });
          });
        });
      });
      const first = mg.querySelector('[data-choice]');
      if (first) first.focus({ preventScroll: true });
    });
  }

  FH.Minigames = {
    open(task, handlers) {
      switch (task.type) {
        case 'toilet':
        case 'ancientToilet':
          return toilet(task, handlers);
        case 'breaker':
          return breaker(task, handlers);
        case 'roof':
          return roof(task, handlers);
        case 'guard':
          return guard(task, handlers);
        case 'echo':
          return echo(task, handlers);
      case 'generator':
          return breaker(task, handlers);
        default:
          return Promise.resolve({ ok: true, meta: {} });
      }
    },
  };
})();

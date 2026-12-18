/* ============================================================
   Tiny WebAudio punk band in a browser tab.
   No audio files: the shower-sprinkler hi-hat is synthesized noise.
   ============================================================ */
(function () {
  'use strict';
  const FH = (window.FH = window.FH || {});

  const Audio = {
    ctx: null,
    master: null,
    musicGain: null,
    sfxGain: null,
    noiseBuffer: null,
    enabled: true,
    musicOn: false,
    timer: null,
    nextBarTime: 0,
    barIndex: 0,
    bpm: 176,

    init() {
      if (this.ctx) return true;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.8;
        this.master.connect(this.ctx.destination);
        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = 0;
        this.musicGain.connect(this.master);
        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = 0.55;
        this.sfxGain.connect(this.master);
        this.noiseBuffer = this.makeNoise(1.2);
        try {
          const saved = localStorage.getItem('fh-sound');
          if (saved === 'off') this.enabled = false;
        } catch (e) {}
      } catch (e) {
        this.ctx = null;
        return false;
      }
      return true;
    },

    resume() {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    },

    makeNoise(seconds) {
      const len = Math.floor(this.ctx.sampleRate * seconds);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.04 * white) / 1.04; // slightly brown, less harsh
        d[i] = white * 0.65 + last * 2.4;
      }
      return buf;
    },

    makeDistortion(amount) {
      const n = 256;
      const curve = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const x = (i * 2) / n - 1;
        curve[i] = ((3 + amount) * x * 20 * Math.PI / 180) / (Math.PI + amount * Math.abs(x));
      }
      const ws = this.ctx.createWaveShaper();
      ws.curve = curve;
      ws.oversample = '2x';
      return ws;
    },

    setEnabled(on, persist = true) {
      this.enabled = on;
      if (persist) {
        try { localStorage.setItem('fh-sound', on ? 'on' : 'off'); } catch (e) {}
      }
      if (this.musicGain && this.ctx) {
        const t = this.ctx.currentTime;
        this.musicGain.gain.cancelScheduledValues(t);
        this.musicGain.gain.linearRampToValueAtTime(on && this.musicOn ? 0.24 : 0, t + 0.12);
      }
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(on ? 0.8 : 0, this.ctx.currentTime, 0.03);
      }
    },

    toggle() {
      this.init();
      this.setEnabled(!this.enabled);
      if (this.enabled && this.musicOn) this.resume();
      return this.enabled;
    },

    startMusic() {
      if (!this.init()) return;
      this.resume();
      if (this.musicOn) return;
      this.musicOn = true;
      this.barIndex = 0;
      this.nextBarTime = this.ctx.currentTime + 0.08;
      if (this.musicGain) {
        this.musicGain.gain.cancelScheduledValues(this.ctx.currentTime);
        this.musicGain.gain.setValueAtTime(this.enabled ? 0.24 : 0, this.ctx.currentTime);
      }
      const tick = () => {
        if (!this.musicOn || !this.ctx) return;
        if (this.ctx.state === 'running') {
          while (this.nextBarTime < this.ctx.currentTime + 0.55) {
            this.scheduleBar(this.nextBarTime, this.barIndex++);
            this.nextBarTime += (60 / this.bpm) * 4;
          }
        }
      };
      tick();
      this.timer = setInterval(tick, 140);
    },

    stopMusic() {
      this.musicOn = false;
      if (this.timer) clearInterval(this.timer);
      this.timer = null;
    },

    scheduleBar(t, bar) {
      const beat = 60 / this.bpm;
      const step = beat / 2;
      const chords = [82.41, 98.0, 110.0, 73.42]; // E2 G2 A2 D2
      const root = chords[bar % 4];
      const accents = [1, 0.55, 0.85, 0.6, 1, 0.55, 0.85, 1];
      // Distorted guitar power chords on eighth notes
      for (let i = 0; i < 8; i++) {
        const when = t + i * step;
        // tiny gap in the last bar of each 4-bar phrase
        if (bar % 8 === 7 && i === 7) continue;
        this.guitar(when, root, step * 0.9, 0.055 * accents[i]);
      }
      // Bass in quarter notes
      for (let i = 0; i < 4; i++) {
        this.bass(t + i * beat, root / 2, beat * 0.86, 0.11);
      }
      // Drums: kick 1 & 3, snare 2 & 4, sprinkler hats on eighths
      const kickSteps = [0, 4, 7];
      kickSteps.forEach((s) => this.kick(t + s * step, s === 7 ? 0.22 : 0.34));
      [2, 6].forEach((s) => this.snare(t + s * step, 0.2));
      for (let i = 0; i < 8; i++) {
        const sprinkle = (i === 3 || i === 7 || Math.random() < 0.18) ? 1.6 : 1;
        this.hat(t + i * step, 0.07 * accents[i] * sprinkle, sprinkle > 1);
      }
      // A little water-drip percussion to keep it "shower sprinkler"
      if (bar % 2 === 0) this.tone(t + 6.5 * step, 620, 0.07, 'sine', 0.028, 1300);
      if (bar % 4 === 2) this.tone(t + 3.5 * step, 880, 0.05, 'sine', 0.022, 1600);
    },

    guitar(when, root, dur, vol) {
      const c = this.ctx;
      const g = c.createGain();
      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1500 + Math.random() * 250, when);
      filter.Q.value = 1.2;
      const dist = this.makeDistortion(35);
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(vol, when + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      [1, 1.4983, 2.0].forEach((mult, idx) => {
        const o = c.createOscillator();
        o.type = idx === 2 ? 'triangle' : 'sawtooth';
        o.frequency.setValueAtTime(root * mult * (idx === 1 ? 1.003 : 1), when);
        o.connect(dist);
        o.start(when);
        o.stop(when + dur + 0.02);
      });
      dist.connect(filter);
      filter.connect(g);
      g.connect(this.musicGain);
    },

    bass(when, freq, dur, vol) {
      const c = this.ctx;
      const o = c.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(freq, when);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(vol, when + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 300;
      o.connect(f); f.connect(g); g.connect(this.musicGain);
      o.start(when); o.stop(when + dur + 0.02);
    },

    kick(when, vol) {
      const c = this.ctx;
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(150, when);
      o.frequency.exponentialRampToValueAtTime(44, when + 0.11);
      g.gain.setValueAtTime(vol, when);
      g.gain.exponentialRampToValueAtTime(0.0001, when + 0.14);
      o.connect(g); g.connect(this.musicGain);
      o.start(when); o.stop(when + 0.16);
    },

    noiseBurst(when, dur, vol, freq, type, dest) {
      if (!this.noiseBuffer) return;
      const c = this.ctx;
      const src = c.createBufferSource();
      src.buffer = this.noiseBuffer;
      const f = c.createBiquadFilter();
      f.type = type || 'highpass';
      f.frequency.value = freq;
      const g = c.createGain();
      g.gain.setValueAtTime(vol, when);
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      src.connect(f); f.connect(g); g.connect(dest || this.musicGain);
      const offset = Math.random() * 0.8;
      src.start(when, offset, dur + 0.02);
    },

    snare(when, vol) {
      this.noiseBurst(when, 0.13, vol, 1400, 'bandpass');
      const c = this.ctx;
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(190, when);
      g.gain.setValueAtTime(vol * 0.5, when);
      g.gain.exponentialRampToValueAtTime(0.0001, when + 0.08);
      o.connect(g); g.connect(this.musicGain);
      o.start(when); o.stop(when + 0.1);
    },

    hat(when, vol, splash) {
      // "Shower sprinkler" hi-hat: bright, a little wet, randomly splashing.
      this.noiseBurst(when, splash ? 0.075 : 0.035, vol, splash ? 5200 : 6800, 'highpass');
      if (splash) this.noiseBurst(when + 0.012, 0.05, vol * 0.6, 2600, 'bandpass');
    },

    tone(when, freq, dur, type, vol, glideTo) {
      if (!this.ctx) return;
      const c = this.ctx;
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, when);
      if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, when + dur);
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(vol, when + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      o.connect(g); g.connect(this.sfxGain);
      o.start(when); o.stop(when + dur + 0.02);
    },

    sfx(name) {
      if (!this.enabled) return;
      if (!this.init()) return;
      this.resume();
      const t = this.ctx.currentTime + 0.005;
      const noise = (offset, dur, vol, freq, type) => {
        if (!this.noiseBuffer) return;
        const c = this.ctx;
        const src = c.createBufferSource();
        src.buffer = this.noiseBuffer;
        const f = c.createBiquadFilter();
        f.type = type || 'bandpass';
        f.frequency.value = freq || 1000;
        const g = c.createGain();
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        src.connect(f); f.connect(g); g.connect(this.sfxGain);
        src.start(t, offset || 0, dur + 0.02);
      };
      switch (name) {
        case 'click':
          this.tone(t, 340, 0.05, 'square', 0.06, 220);
          break;
        case 'select':
          this.tone(t, 520, 0.07, 'triangle', 0.1, 760);
          this.tone(t + 0.06, 760, 0.09, 'triangle', 0.08, 1040);
          break;
        case 'deselect':
          this.tone(t, 520, 0.09, 'triangle', 0.08, 300);
          break;
        case 'cash':
          this.tone(t, 1046, 0.12, 'triangle', 0.13, 1568);
          this.tone(t + 0.09, 1568, 0.22, 'triangle', 0.12, 2093);
          noise(0.1, 0.12, 0.06, 3200, 'highpass');
          break;
        case 'success':
          [523, 659, 784, 1046].forEach((f, i) => this.tone(t + i * 0.07, f, 0.16, 'triangle', 0.11));
          break;
        case 'fail':
          this.tone(t, 180, 0.18, 'sawtooth', 0.1, 90);
          this.tone(t + 0.08, 140, 0.2, 'sawtooth', 0.08, 70);
          break;
        case 'zap':
          noise(0.02, 0.16, 0.2, 2400, 'highpass');
          this.tone(t, 110, 0.2, 'sawtooth', 0.12, 55);
          break;
        case 'plunger':
          this.tone(t, 170, 0.16, 'sine', 0.2, 70);
          noise(0.2, 0.12, 0.11, 320, 'lowpass');
          break;
        case 'drip':
          this.tone(t, 880, 0.06, 'sine', 0.07, 1400);
          break;
        case 'splash':
          noise(0.08, 0.16, 0.13, 1700, 'bandpass');
          break;
        case 'gavel':
          noise(0.3, 0.09, 0.25, 260, 'lowpass');
          this.tone(t, 120, 0.16, 'sine', 0.22, 60);
          break;
        case 'stamp':
          noise(0.25, 0.08, 0.2, 240, 'lowpass');
          this.tone(t, 140, 0.1, 'sine', 0.14, 70);
          break;
        case 'howdy':
          this.tone(t, 392, 0.12, 'triangle', 0.11, 523);
          this.tone(t + 0.11, 659, 0.22, 'triangle', 0.11, 784);
          break;
        case 'ghost':
          this.tone(t, 440, 0.5, 'sine', 0.06, 330);
          this.tone(t + 0.15, 554, 0.6, 'sine', 0.045, 415);
          break;
        case 'tear':
          noise(0.05, 0.2, 0.13, 1900, 'bandpass');
          break;
        default:
          this.tone(t, 440, 0.08, 'triangle', 0.07);
      }
    },
  };

  FH.Audio = Audio;
})();

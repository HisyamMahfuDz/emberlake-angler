// Emberlake Angler — every sound is synthesized with WebAudio: no audio
// files, no network. Cast whoosh, plop, nibble plips, bite alarm, reel
// clicks, catch chime, coin arpeggio. Ambience belongs to the place
// (v1.2): frogs and reed-wind in the shallows, fire crackle and a low
// hum in the deep, crickets and a pier bell under the moon — cross-faded
// when you arrive somewhere new. Audio starts only after the first user
// interaction; mute is remembered.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.ambientOn = false;
    this.ambientGain = null;
    this.ambientFilter = null;
    this.place = 'shallows';
    this.muted = false;
    try { this.muted = localStorage.getItem('emberlake-muted') === '1'; } catch { /* private mode */ }
  }

  // Remember where we are; if ambience is already running, retune the
  // water wash for the new place (voices check this.place each loop).
  setPlace(placeId) {
    this.place = placeId;
    if (this.ambientFilter && this.ctx) {
      const freq = { shallows: 620, deep: 260, pier: 420 }[placeId] || 420;
      this.ambientFilter.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.8);
    }
    if (this.ambientGain && this.ctx && !this.muted) {
      const g = this.ambientGain.gain;
      const level = { shallows: 0.042, deep: 0.06, pier: 0.05 }[placeId] || 0.05;
      g.cancelScheduledValues(this.ctx.currentTime);
      g.setTargetAtTime(0.012, this.ctx.currentTime, 0.25);
      g.setTargetAtTime(level, this.ctx.currentTime + 0.9, 0.7);
    }
  }

  setMuted(m) {
    this.muted = !!m;
    try { localStorage.setItem('emberlake-muted', m ? '1' : '0'); } catch { /* ignore */ }
    if (this.ambientGain) this.ambientGain.gain.value = this.muted ? 0 : 0.05;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
    } catch { return false; }
    return true;
  }

  tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
    if (this.muted || !this.ensure()) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, gain = 0.1, freq = 900, delay = 0) {
    if (this.muted || !this.ensure()) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(this.ctx.destination);
    src.start(t0);
  }

  cast() { this.noise(0.32, 0.06, 1600); }
  plop() { this.tone(420, 0.16, 'sine', 0.12, 130); this.noise(0.14, 0.08, 600); }
  splash(big = false) {
    this.noise(big ? 0.4 : 0.24, big ? 0.16 : 0.1, 700);
    this.tone(320, 0.18, 'sine', 0.05, 140);
  }
  nibble() { this.tone(880, 0.07, 'sine', 0.05, 620); }
  bite() {
    this.tone(1180, 0.12, 'triangle', 0.14, 1560);
    this.tone(1560, 0.16, 'triangle', 0.12, null, 0.09);
  }
  hook() { this.noise(0.16, 0.12, 1100); this.tone(520, 0.14, 'triangle', 0.1, 780); }
  reelTick() { this.tone(1900 + Math.random() * 500, 0.03, 'square', 0.018); }
  snap() { this.noise(0.12, 0.2, 2600); this.tone(220, 0.3, 'sawtooth', 0.07, 70); }
  caught(stars = 1) {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.11, null, i * 0.09));
    if (stars >= 4) [1319, 1568].forEach((f, i) => this.tone(f, 0.3, 'sine', 0.1, null, 0.38 + i * 0.12));
  }
  coin() { this.tone(1320, 0.09, 'square', 0.05); this.tone(1760, 0.16, 'square', 0.05, null, 0.07); }
  click() { this.tone(660, 0.05, 'triangle', 0.06); }
  quest() { [784, 988, 1175].forEach((f, i) => this.tone(f, 0.2, 'triangle', 0.1, null, i * 0.1)); }

  // Place voices: each loop only sounds in its own place, so walking
  // somewhere new cross-fades the soundscape by itself.
  frog() { // two soft croaks, pitch wandering a little
    const base = 190 + Math.random() * 70;
    this.tone(base, 0.16, 'triangle', 0.05, base * 0.72);
    this.tone(base * 0.94, 0.2, 'triangle', 0.045, base * 0.68, 0.24);
  }
  reedWind() { // filtered noise swell through the reeds
    this.noise(1.4, 0.035, 1100 + Math.random() * 500);
  }
  fireCrackle() { // short dry pops over the brazier
    const n = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) this.noise(0.03, 0.05 + Math.random() * 0.05, 2400 + Math.random() * 1600, i * 0.07);
  }
  deepHum() { // the old channel, felt more than heard
    this.tone(58, 2.6, 'sine', 0.035, 54);
    this.tone(116, 2.6, 'sine', 0.012, 109);
  }
  cricket() {
    for (let i = 0; i < 3; i++) this.tone(4300, 0.05, 'sine', 0.012, null, i * 0.09);
  }
  pierBell() { // one soft bell on the pier, long decay
    this.tone(1244, 1.6, 'sine', 0.028);
    this.tone(1866, 1.1, 'sine', 0.012);
  }
  chirp() {
    this.tone(2100 + Math.random() * 900, 0.14, 'sine', 0.016, 2600 + Math.random() * 700);
  }

  startAmbience() {
    if (this.ambientOn || !this.ensure()) return;
    this.ambientOn = true;
    // Looping low-passed noise = soft water; its brightness follows
    // the place (bright shallows, muffled deep, calm pier).
    try {
      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        last = last * 0.98 + (Math.random() * 2 - 1) * 0.02;
        data[i] = last * 3;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = { shallows: 620, deep: 260, pier: 420 }[this.place] || 420;
      const g = this.ctx.createGain();
      g.gain.value = this.muted ? 0 : 0.05;
      src.connect(filter).connect(g).connect(this.ctx.destination);
      src.start();
      this.ambientGain = g;
      this.ambientFilter = filter;
    } catch { /* ambience is optional */ }
    const loop = (fn, place, minMs, spanMs) => {
      const tick = () => {
        if (!this.muted && this.place === place) fn.call(this);
        setTimeout(tick, minMs + Math.random() * spanMs);
      };
      setTimeout(tick, 400 + Math.random() * minMs);
    };
    loop(this.frog, 'shallows', 2400, 4200);
    loop(this.reedWind, 'shallows', 3600, 5200);
    loop(this.chirp, 'shallows', 3000, 5200);
    loop(this.fireCrackle, 'deep', 700, 1500);
    loop(this.deepHum, 'deep', 5200, 4200);
    loop(this.cricket, 'pier', 1800, 3600);
    loop(this.pierBell, 'pier', 9000, 11000);
  }
}

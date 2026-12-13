// Emberlake Angler — every sound is synthesized with WebAudio: no audio
// files, no network. Cast whoosh, plop, nibble plips, bite alarm, reel
// clicks, catch chime, coin arpeggio, water wash + crickets ambience.
// Audio starts only after the first user interaction; mute is remembered.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.ambientOn = false;
    this.ambientGain = null;
    this.muted = false;
    try { this.muted = localStorage.getItem('emberlake-muted') === '1'; } catch { /* private mode */ }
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

  startAmbience() {
    if (this.ambientOn || !this.ensure()) return;
    this.ambientOn = true;
    // Looping low-passed noise = soft water against the dock.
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
      filter.frequency.value = 420;
      const g = this.ctx.createGain();
      g.gain.value = this.muted ? 0 : 0.05;
      src.connect(filter).connect(g).connect(this.ctx.destination);
      src.start();
      this.ambientGain = g;
    } catch { /* ambience is optional */ }
    const chirp = () => {
      if (!this.muted) this.tone(2100 + Math.random() * 900, 0.14, 'sine', 0.016, 2600 + Math.random() * 700);
      setTimeout(chirp, 2600 + Math.random() * 5200);
    };
    chirp();
    const cricket = () => {
      if (!this.muted) for (let i = 0; i < 3; i++) this.tone(4300, 0.05, 'sine', 0.012, null, i * 0.09);
      setTimeout(cricket, 1800 + Math.random() * 3600);
    };
    cricket();
  }
}

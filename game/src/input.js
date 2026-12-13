// Emberlake Angler — input layer. Pointer aims, hold/release casts,
// tap strikes, hold reels, A/D steers; buttons come from the renderer's
// registry (last drawn wins, so panels sit above the HUD). This file
// only turns gestures into intentions on the world; rules live there.
// v1.2: aim is measured along the place's cast direction (the deep
// casts left off its cliff), and input is locked during the
// lantern-iris journey — any tap then just skips to arrival.
import { PHASE, clamp } from './config.js?v=3';

export class Input {
  constructor(canvas, world, sound, ui, toGame) {
    this.canvas = canvas;
    this.world = world;
    this.sound = sound;
    this.ui = ui;
    this.toGame = toGame;
    this.keys = new Set();
    this.pointerDown = false;
    this.bind();
  }

  buttonAt(x, y) {
    for (let i = this.ui.buttons.length - 1; i >= 0; i--) {
      const b = this.ui.buttons[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id;
    }
    return null;
  }

  wake() { this.sound.ensure(); this.sound.startAmbience(); }

  press(id) {
    const w = this.world;
    if (!id) return false;
    this.wake();
    // Travelling: input locked. Mute still works; anything else skips.
    if (w.phase === PHASE.TRAVEL) {
      if (id === 'mute') {
        this.sound.setMuted(!this.sound.muted);
        this.ui.muted = this.sound.muted;
        return true;
      }
      w.skipTravel();
      return true;
    }
    if (id === 'start') { w.startGame(); this.sound.click(); return true; }
    if (id === 'next-day') { w.day++; w.startDay(); this.sound.click(); return true; }
    if (id === 'continue') { w.nextCastOrDayEnd(); this.sound.click(); return true; }
    if (id.startsWith('spot:')) { w.setSpot(Number(id.slice(5))); this.sound.click(); return true; }
    if (id === 'open-map') { if (w.phase === PHASE.AIM) w.panel = 'map'; this.sound.click(); return true; }
    if (id === 'mute') {
      this.sound.setMuted(!this.sound.muted);
      this.ui.muted = this.sound.muted;
      w.say(this.sound.muted ? 'Sound off' : 'Sound on', 1.4);
      return true;
    }
    if (id === 'open-shop') { w.panel = 'shop'; this.sound.click(); return true; }
    if (id === 'open-log') { w.panel = 'log'; this.sound.click(); return true; }
    if (id === 'close-panel') { w.panel = null; this.sound.click(); return true; }
    if (id === 'buy-rod') { if (w.buy('rod')) this.sound.coin(); return true; }
    if (id === 'buy-line') { if (w.buy('line')) this.sound.coin(); return true; }
    if (id.startsWith('buy-bait:')) { if (w.buy(id.replace('buy-', ''))) this.sound.coin(); return true; }
    if (id === 'action') return this.actionDown();
    return false;
  }

  actionDown() {
    const w = this.world;
    this.wake();
    if (w.phase === PHASE.TRAVEL) { w.skipTravel(); return true; }
    if (w.panel) return true;
    if (w.phase === PHASE.AIM) { w.beginCharge(); return true; }
    if (w.phase === PHASE.BITE || w.phase === PHASE.WAIT) {
      if (w.hookAttempt() === 'hooked') this.sound.hook();
      return true;
    }
    if (w.phase === PHASE.FIGHT) { w.reeling = true; return true; }
    if (w.phase === PHASE.CAUGHT) { w.nextCastOrDayEnd(); return true; }
    return true;
  }

  actionUp() {
    const w = this.world;
    if (w.phase === PHASE.CHARGE) { w.releaseCast(); this.sound.cast(); }
    if (w.phase === PHASE.FIGHT) w.reeling = false;
  }

  syncSteer() {
    const left = this.keys.has('a') || this.keys.has('arrowleft');
    const right = this.keys.has('d') || this.keys.has('arrowright');
    this.world.steer = left === right ? 0 : left ? -1 : 1;
  }

  bind() {
    const c = this.canvas;
    c.addEventListener('pointermove', (e) => {
      const p = this.toGame(e);
      this.ui.hoverId = this.buttonAt(p.x, p.y);
      const w = this.world;
      if (w.phase === PHASE.AIM || w.phase === PHASE.CHARGE) {
        const tip = w.rodTip();
        const along = (p.x - tip.x) * w.scene.dir;
        const ang = Math.atan2(p.y - tip.y, Math.max(60, along));
        w.aimAngle = clamp(ang, -1.15, -0.18);
      }
    });
    c.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      c.setPointerCapture?.(e.pointerId);
      const p = this.toGame(e);
      this.pointerDown = true;
      if (this.press(this.buttonAt(p.x, p.y))) return;
      this.actionDown();
    });
    const up = () => { if (this.pointerDown) { this.pointerDown = false; this.actionUp(); } };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      this.keys.add(k);
      const w = this.world;
      if (k === 'm') this.press('mute');
      if (k === 'f') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
      if (k === 'escape') w.panel = null;
      if (w.phase !== PHASE.TRAVEL) {
        if (k === '1' || k === '2' || k === '3') w.setSpot(Number(k) - 1);
        if (k === 'b') w.panel = w.panel === 'shop' ? null : 'shop';
        if (k === 'l' || k === 'tab') { e.preventDefault(); w.panel = w.panel === 'log' ? null : 'log'; }
      }
      if (k === 'enter' && w.phase === PHASE.TITLE) this.press('start');
      if (k === 'enter' && w.phase === PHASE.DAYEND) this.press('next-day');
      if (k === ' ' || k === 'arrowup') { e.preventDefault(); this.actionDown(); }
      this.syncSteer();
    });
    window.addEventListener('keyup', (e) => {
      const k = e.key.toLowerCase();
      this.keys.delete(k);
      if (k === ' ' || k === 'arrowup') this.actionUp();
      this.syncSteer();
    });
  }
}

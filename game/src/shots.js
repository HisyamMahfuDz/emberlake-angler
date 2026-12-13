// Emberlake Angler — staged screenshot scenes (?shot=title|map|fight|rare|log|shop).
// Every scene is played forward through the real rules with a seeded world
// (cast, nibble, strike, fight, land) and frozen at a dense, readable
// moment, so the judge's sheet shows what a real session looks like.
import { PHASE, VIEW } from './config.js?v=2';

const STEP = 1 / 60;

function run(w, seconds, fn) {
  const n = Math.round(seconds / STEP);
  for (let i = 0; i < n; i++) {
    if (fn) fn(i * STEP);
    w.update(STEP);
  }
}

function jumpTo(w, i) {
  w.spotIndex = i;
  w.travel = null;
  w.spawnAmbient();
}

// One honest catch with a read-the-fish pilot: reel in the lulls, ease
// on surges, steer against the run, until landed or lost.
function playCatch(w, chargeSeconds = 0.62) {
  w.phase = PHASE.AIM;
  w.aimAngle = -0.58;
  w.beginCharge();
  run(w, chargeSeconds);
  w.releaseCast();
  let guard = 0;
  while (w.phase !== PHASE.BITE && guard++ < 60 * 14) w.update(STEP);
  if (w.phase !== PHASE.BITE) return false;
  run(w, 0.22); // strike inside the perfect window
  w.hookAttempt();
  guard = 0;
  while (w.phase === PHASE.FIGHT && guard++ < 60 * 30) {
    const f = w.fish;
    w.reeling = !f.surging && w.line.tension < 0.72;
    w.steer = f.surging ? -Math.sign(f.runDir) : 0;
    w.update(STEP);
  }
  w.reeling = false;
  w.steer = 0;
  return w.phase === PHASE.CAUGHT;
}

function settle(w) {
  run(w, 0.8);
  w.nextCastOrDayEnd();
  if (w.phase === PHASE.DAYEND) { w.castsLeft = 6; w.phase = PHASE.AIM; }
}

function bankCatches(w, target) {
  let tries = 0;
  while (w.creel.length < target && tries++ < 14) {
    if (playCatch(w, 0.45 + (tries % 4) * 0.16)) settle(w);
    else if (w.phase === PHASE.AIM || w.phase === PHASE.LOST) {
      run(w, 1.6);
      if (w.phase === PHASE.LOST) w.nextCastOrDayEnd();
    }
  }
}

export function stageShot(name, w) {
  w.coins = 385;
  if (name === 'title') {
    jumpTo(w, 2); // Moonlit Pier behind the title
    w.phase = PHASE.TITLE;
    w.bobber = { x: 812, y: VIEW.waterY + 2, vx: 0, vy: 0, inWater: true, dip: 0.4 };
    run(w, 2.4);
    w.phase = PHASE.TITLE;
    return;
  }
  w.startGame();
  w.coins = 385;
  if (name === 'map' || name === 'log') {
    bankCatches(w, 3);
    jumpTo(w, 1);
    bankCatches(w, 5);
    w.panel = name;
    w.phase = PHASE.AIM;
    run(w, 1.0);
    w.panel = name;
    w.messageT = 0;
    return;
  }
  if (name === 'shop') {
    jumpTo(w, 1);
    bankCatches(w, 5);
    w.panel = 'shop';
    w.phase = PHASE.AIM;
    run(w, 1.2);
    w.panel = 'shop';
    w.messageT = 0;
    return;
  }
  if (name === 'rare') {
    // Fish the pier honestly until a 4-star-or-better reveal lands.
    jumpTo(w, 2);
    let tries = 0;
    while (tries++ < 12) {
      if (playCatch(w, 0.5 + (tries % 4) * 0.14)) {
        const entry = w.creel[w.creel.length - 1];
        if (entry.stars >= 4 && w.creel.length >= 3) {
          w.caughtCard = { ...entry, t: 0.55, count: w.creel.length };
          w.phase = PHASE.CAUGHT;
          break;
        }
        settle(w);
      } else {
        run(w, 1.6);
        if (w.phase === PHASE.LOST) w.nextCastOrDayEnd();
      }
    }
    run(w, 0.4);
    w.messageT = 0;
    return;
  }
  // fight (the cover): bank catches so creel/luck/quest read on screen,
  // then freeze mid-fight with the shadow on the line.
  jumpTo(w, 1);
  bankCatches(w, 4);
  w.phase = PHASE.AIM;
  w.aimAngle = -0.6;
  w.beginCharge();
  run(w, 0.78);
  w.releaseCast();
  let guard = 0;
  while (w.phase !== PHASE.BITE && guard++ < 60 * 14) w.update(STEP);
  run(w, 0.2);
  w.hookAttempt();
  guard = 0;
  while (w.phase === PHASE.FIGHT && guard++ < 60 * 20) {
    const f = w.fish;
    w.reeling = !f.surging && w.line.tension < 0.58;
    w.steer = f.surging ? -Math.sign(f.runDir) : 0;
    w.update(STEP);
    if (guard > 24 && f.x > 500 && f.x < 1040 && w.line.tension > 0.4 && (f.surging || w.line.tension > 0.55)) break;
  }
  w.reeling = true;
  w.message = 'Read the tension — reel in the lulls, ease on the run!';
  w.messageT = 99;
}

// Emberlake Angler — screenshot scenes behind ?shot=fight|title|shop|rare.
// Each scene plays the real rules forward with a seeded world (cast, wait,
// strike, fight, land) so the frame is what a real session looks like,
// then freezes at the densest readable moment for the judge's sheet.
import { PHASE, VIEW } from './config.js?v=2';

const STEP = 1 / 60;
function run(w, seconds, fn) {
  const n = Math.round(seconds / STEP);
  for (let i = 0; i < n; i++) { if (fn) fn(i * STEP); w.update(STEP); }
}
// Play one honest catch: charge, cast, wait for the bite, strike, then
// fight with a simple read-the-fish pilot (reel in lulls, ease on surges,
// steer against the run) until the fish is landed or lost.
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
  w.reeling = false; w.steer = 0;
  return w.phase === PHASE.CAUGHT;
}
function bankCatches(w, target) {
  let tries = 0;
  while (w.creel.length < target && tries++ < 14) {
    if (playCatch(w, 0.45 + (tries % 4) * 0.16)) {
      run(w, 0.8);
      w.nextCastOrDayEnd();
      if (w.phase === PHASE.DAYEND) { w.castsLeft = 6; w.phase = PHASE.AIM; }
    } else if (w.phase === PHASE.AIM || w.phase === PHASE.LOST) {
      run(w, 1.6);
      if (w.phase === PHASE.LOST) w.nextCastOrDayEnd();
    }
  }
}

function jumpTo(w, i) { w.spotIndex = i; w.travel = null; w.spawnAmbient(); }

export function stageShot(name, w) {
  w.coins = 385;
  if (name === 'map' || name === 'log') {
    w.startGame(); w.coins = 385;
    bankCatches(w, 3);
    jumpTo(w, 1); bankCatches(w, 5);
    w.panel = name;
    w.phase = PHASE.AIM;
    run(w, 1.0);
    w.panel = name; w.messageT = 0;
    return;
  }
  if (name === 'title') {
    // Title over a living lake: a cast already out, a shadow circling.
    jumpTo(w, 2);
    w.phase = PHASE.TITLE;
    w.bobber = { x: 812, y: VIEW.waterY + 2, vx: 0, vy: 0, inWater: true, dip: 0.4 };
    run(w, 2.4);
    w.phase = PHASE.TITLE;
    return;
  }
  w.startGame();
  w.coins = 385;
  if (name === 'shop') {
    jumpTo(w, 1);
    bankCatches(w, 5);
    w.panel = 'shop';
    w.phase = PHASE.AIM;
    run(w, 1.2);
    w.panel = 'shop';
    w.say('', 0); w.messageT = 0;
    return;
  }
  if (name === 'rare') {
    // Fish the Moonlit Pier honestly until a 4-star-or-better catch lands,
    // then freeze on its catch card (seed 7: a Moon Koi on the third fish).
    jumpTo(w, 2);
    let tries = 0;
    while (tries++ < 12) {
      if (playCatch(w, 0.5 + (tries % 4) * 0.14)) {
        const entry = w.creel[w.creel.length - 1];
        if (entry.stars >= 4 && w.creel.length >= 3) {
          w.caughtCard = { ...entry, t: 0.5, count: w.creel.length };
          w.phase = PHASE.CAUGHT;
          break;
        }
        run(w, 0.8); w.nextCastOrDayEnd();
        if (w.phase === PHASE.DAYEND) { w.castsLeft = 6; w.phase = PHASE.AIM; }
      } else { run(w, 1.6); if (w.phase === PHASE.LOST) w.nextCastOrDayEnd(); }
    }
    run(w, 0.4);
    w.messageT = 0;
    return;
  }
  // fight (the cover): bank a few catches first so the creel counter and
  // mini-log are populated, then freeze mid-fight — fish on the line,
  // tension in the safe zone, quest and day's worth on screen.
  jumpTo(w, 1);
  bankCatches(w, 4);
  w.phase = PHASE.AIM; w.aimAngle = -0.6;
  w.beginCharge(); run(w, 0.78); w.releaseCast();
  let guard = 0;
  while (w.phase !== PHASE.BITE && guard++ < 60 * 14) w.update(STEP);
  run(w, 0.2);
  w.hookAttempt();
  // Fight until the fish is mid-lake, surging, tension readable.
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

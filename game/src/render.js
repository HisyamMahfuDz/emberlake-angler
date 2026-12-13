// Emberlake Angler v1.2 — HUD, panels and frame composition.
// The places themselves live in scene.js (one composition frame per
// place, cached static layers); this file draws the interface over
// them and choreographs the lantern-iris journey between places:
// walk out right with parallax, iris closes on the lantern, the scene
// swaps in the dark, iris opens on the new place and its name card.
// One persistent canvas; fades run only on screen change, never per
// action, so clicks never flicker.
import { BAITS, LINES, PHASE, RODS, SPECIES, SPOTS, VERSION, VIEW, clamp, easeInOut, easeOutBack, easeOutCubic, lerp } from './config.js?v=3';
import { collectionLine, dayJournal, journalLine, luckWord, placeNote, speciesNote, weatherNote } from './journal.js?v=3';
import { drawFish, drawIris, drawPlace, drawSilhouette, drawWalker } from './scene.js?v=3';

const INK = '#fff7e8';
const PANEL = 'rgba(13,28,40,0.94)';
const GOLD = '#ffc95c';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function panel(ctx, x, y, w, h, r = 14) {
  ctx.fillStyle = PANEL; rr(ctx, x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = 'rgba(255,201,92,0.45)'; ctx.lineWidth = 1.5; rr(ctx, x, y, w, h, r); ctx.stroke();
}
function text(ctx, s, x, y, size = 17, color = INK, align = 'left', weight = 600) {
  ctx.font = `${weight} ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(8,18,28,0.55)';
  ctx.fillText(s, x + 1.5, y + 1.5);
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}
function button(ctx, ui, id, x, y, w, h, label, opts = {}) {
  const hot = ui.hoverId === id;
  ctx.fillStyle = opts.primary ? (hot ? '#ffb13c' : '#f59a23') : (hot ? 'rgba(52,86,110,0.95)' : 'rgba(28,52,72,0.92)');
  rr(ctx, x, y, w, h, 11); ctx.fill();
  ctx.strokeStyle = opts.primary ? '#ffe1a1' : 'rgba(255,201,92,0.55)'; ctx.lineWidth = 1.6;
  rr(ctx, x, y, w, h, 11); ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, opts.size || 17, opts.primary ? '#2a1a05' : INK, 'center', 800);
  ui.buttons.push({ id, x, y, w, h });
}
function stars(ctx, n, x, y, size = 15, align = 'left') {
  text(ctx, '★'.repeat(n) + '☆'.repeat(5 - n), x, y, size, GOLD, align, 800);
}

// Line, bobber and aim arc — all geometry from the place's scene
// frame, so casting left off the cliff works exactly like casting
// right off the mud bank.
function drawBobber(ctx, x, y, dip, waterY) {
  ctx.fillStyle = '#e4572e'; ctx.beginPath(); ctx.arc(x, y, 8, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#fff7e8'; ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI); ctx.fill();
  ctx.strokeStyle = '#7a3a20'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x, y - 17); ctx.stroke();
  ctx.fillStyle = '#ffc95c'; ctx.beginPath(); ctx.arc(x, y - 18, 3, 0, 7); ctx.fill();
  if (dip > 0.1) {
    ctx.strokeStyle = 'rgba(255,240,210,0.8)';
    ctx.beginPath(); ctx.ellipse(x, waterY + 3, 14 + dip * 12, 4.5, 0, 0, 7); ctx.stroke();
  }
}

function drawLineAndBobber(ctx, w, tip) {
  const t = w.time, sc = w.scene, wy = sc.horizon;
  const target = w.phase === PHASE.FIGHT && w.fish
    ? { x: w.fish.x + w.fish.dir * 34 * w.fish.scale, y: w.fish.y - 3 }
    : (w.phase === PHASE.FLY || w.phase === PHASE.WAIT || w.phase === PHASE.BITE)
      ? { x: w.bobber.x, y: w.bobber.y + w.bobber.dip * 9 }
      : null;
  if (w.phase === PHASE.AIM || w.phase === PHASE.CHARGE || w.phase === PHASE.TITLE) {
    if (w.phase !== PHASE.TITLE) {
      // dotted trajectory preview to the splash point
      const power = (0.35 + (w.phase === PHASE.CHARGE ? w.charge : 0.42) * 0.85) * w.rod.power;
      let x = tip.x, y = tip.y;
      let vx = sc.dir * Math.cos(w.aimAngle) * 620 * power, vy = Math.sin(w.aimAngle) * 620 * power;
      ctx.fillStyle = 'rgba(255,240,210,0.75)';
      for (let i = 0; i < 46; i++) {
        vy += 760 * 0.045; x += vx * 0.045; y += vy * 0.045;
        if (y > wy) break;
        if (i % 2 === 0) { ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 7); ctx.fill(); }
      }
      x = clamp(x, sc.fish[0], sc.fish[1]);
      ctx.strokeStyle = 'rgba(255,201,92,0.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(x, wy + 3, 17, 5, 0, 0, 7); ctx.stroke();
      text(ctx, `${Math.round(Math.abs(x - sc.anglerX) / 9)} m`, x, wy - 16, 15, GOLD, 'center', 800);
    }
    // resting line to a bobber floating by the standing spot
    const restY = wy + 2 + Math.sin(t * 2) * 2;
    ctx.strokeStyle = 'rgba(255,248,230,0.65)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo(tip.x + sc.dir * 40, tip.y + 66, sc.restX, restY); ctx.stroke();
    drawBobber(ctx, sc.restX, restY, 0, wy);
    return;
  }
  if (!target) return;
  const tension = w.phase === PHASE.FIGHT ? w.line.tension : 0.12;
  const sag = lerp(56, 4, clamp(tension, 0, 1));
  ctx.strokeStyle = tension > 0.82 ? 'rgba(255,110,90,0.95)' : 'rgba(255,248,230,0.9)';
  ctx.lineWidth = tension > 0.6 ? 2.4 : 1.7;
  ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo((tip.x + target.x) / 2, Math.max(tip.y, target.y) + sag * 0.4, target.x, target.y);
  ctx.stroke();
  if (w.phase !== PHASE.FIGHT) drawBobber(ctx, target.x, target.y, w.bobber.dip, wy);
  if (w.phase === PHASE.BITE) {
    const pop = 1 + Math.sin(t * 16) * 0.14;
    ctx.save(); ctx.translate(target.x, target.y - 52); ctx.scale(pop, pop);
    ctx.fillStyle = '#e4572e'; ctx.beginPath(); ctx.arc(0, 0, 21, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, '!', 0, 2, 30, '#fff', 'center', 900);
    ctx.restore();
    text(ctx, 'STRIKE!', target.x, target.y - 92, 21, '#ffd98c', 'center', 900);
  }
}

function drawHud(ctx, w, ui) {
  panel(ctx, 12, 10, 1256, 52, 13);
  text(ctx, 'EMBERLAKE ANGLER', 28, 37, 19, GOLD, 'left', 900);
  text(ctx, `◉ ${w.coins} coins`, 292, 37, 19, INK, 'left', 800);
  text(ctx, `🧺 Creel ${w.creel.length} · ${w.dayValue}c`, 452, 37, 19, INK, 'left', 800);
  text(ctx, `Day ${w.day} · ${w.castsLeft} casts`, 686, 37, 18, INK, 'left', 700);
  text(ctx, `${w.weather.icon} ${w.weather.name}`, 872, 37, 18, '#bfe3f2', 'left', 700);
  const q = w.quest;
  text(ctx, w.questDone ? '✓ Quest done' : `🎯 Quest ${w.questProgress()}/${q.target} · +${q.reward}c`,
    1252, 37, 16.5, w.questDone ? '#9fe8b0' : '#ffe1a1', 'right', 700);
  // current place chip + path map button (places are walked to, not tabs)
  panel(ctx, 322, 70, 300, 48, 11);
  text(ctx, `📍 ${w.displaySpot.name}`, 338, 86, 17, GOLD, 'left', 900);
  text(ctx, w.displaySpot.mood, 338, 105, 13, '#bcd6e4', 'left', 600);
  button(ctx, ui, 'open-map', 634, 70, 150, 48, '🗺 Places', { size: 16 });
  button(ctx, ui, 'mute', 796, 70, 52, 48, ui.muted ? '🔇' : '🔊', { size: 18 });
  // luck (pity) meter: fills on ordinary catches, rare chance rises
  panel(ctx, 860, 70, 146, 48, 11);
  text(ctx, '🍀 Luck', 874, 85, 13, '#bcd6e4', 'left', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.16)'; rr(ctx, 874, 97, 118, 10, 5); ctx.fill();
  const luckGrad = ctx.createLinearGradient(874, 0, 992, 0);
  luckGrad.addColorStop(0, '#7fd08c'); luckGrad.addColorStop(1, '#ffe98a');
  ctx.fillStyle = luckGrad;
  if (w.luck > 0.01) { rr(ctx, 874, 97, Math.max(8, 118 * w.luck), 10, 5); ctx.fill(); }
  if (w.luck >= 0.99) text(ctx, 'MAX!', 992, 85, 13, '#ffe98a', 'right', 900);
  else text(ctx, `${Math.round(w.luck * 100)}%`, 992, 85, 12, '#8fb4c9', 'right', 700);
  // gear strip bottom-left, over the quiet deep corner
  panel(ctx, 14, 598, 218, 108, 11);
  text(ctx, 'GEAR', 28, 618, 13, GOLD, 'left', 900);
  text(ctx, `Rod: ${w.rod.name}`, 28, 642, 14.5, INK, 'left', 700);
  text(ctx, `Line: ${w.lineGear.name}`, 28, 664, 14.5, INK, 'left', 700);
  text(ctx, `Bait: ${w.bait.name}`, 28, 686, 14.5, INK, 'left', 700);
  // Today's creel mini-log: counted catches + what the day is worth.
  // It sits opposite the angler — in Ember Deep he stands on the right
  // cliff, so the log moves left instead of covering him and his fire.
  const cx = w.displaySpot.id === 'deep' ? 14 : 1018;
  panel(ctx, cx, 74, 248, 234, 13);
  text(ctx, `TODAY'S CREEL · ${w.creel.length} fish`, cx + 16, 96, 16, GOLD, 'left', 900);
  const rows = w.creel.slice(-5);
  if (!rows.length) text(ctx, 'No catch yet — cast out!', cx + 16, 126, 15, '#bcd6e4');
  rows.forEach((c, i) => {
    const y = 126 + i * 31;
    drawFish(ctx, c.species, cx + 40, y, 0.34, 1, w.time * 4 + i);
    text(ctx, c.name, cx + 68, y - 6, 14.5, INK, 'left', 700);
    text(ctx, `${c.kg.toFixed(2)} kg · ${c.value}c`, cx + 68, y + 10, 13, '#bcd6e4');
    stars(ctx, c.stars, cx + 232, y, 12, 'right');
  });
  ctx.strokeStyle = 'rgba(255,201,92,0.4)';
  ctx.beginPath(); ctx.moveTo(cx + 16, 266); ctx.lineTo(cx + 232, 266); ctx.stroke();
  text(ctx, `Day's worth: ${w.dayValue} coins`, cx + 16, 288, 16.5, '#ffe1a1', 'left', 800);
  button(ctx, ui, 'open-shop', cx, 316, 118, 44, '🛒 Shop', { size: 16 });
  button(ctx, ui, 'open-log', cx + 130, 316, 118, 44, '📖 Log', { size: 16 });
  // message banner
  if (w.messageT > 0 && w.message) {
    ctx.font = '700 19px "Trebuchet MS", Verdana, sans-serif';
    const tw = ctx.measureText(w.message).width + 44;
    panel(ctx, 640 - tw / 2, 128, tw, 42, 12);
    text(ctx, w.message, 640, 150, 19, INK, 'center', 700);
  }
}

function drawMeters(ctx, w, ui) {
  if (w.phase === PHASE.CHARGE || w.phase === PHASE.AIM) {
    panel(ctx, 452, 596, 376, 44, 12);
    text(ctx, w.phase === PHASE.CHARGE ? 'CAST POWER' : 'Hold mouse / SPACE to charge · aim with mouse', 640, 610, 14.5, '#ffe1a1', 'center', 800);
    ctx.fillStyle = 'rgba(255,255,255,0.16)'; rr(ctx, 476, 622, 328, 12, 6); ctx.fill();
    const p = w.phase === PHASE.CHARGE ? w.charge : 0;
    const grad = ctx.createLinearGradient(476, 0, 804, 0);
    grad.addColorStop(0, '#7fd08c'); grad.addColorStop(0.65, '#ffc95c'); grad.addColorStop(1, '#e4572e');
    ctx.fillStyle = grad; if (p > 0.01) { rr(ctx, 476, 622, 328 * p, 12, 6); ctx.fill(); }
  }
  if (w.phase === PHASE.FIGHT && w.fish) {
    const f = w.fish;
    panel(ctx, 396, 578, 488, 86, 13);
    // hidden fish: only a shadow hint, never name/weight/stars pre-reveal
    text(ctx, `🌑 ${w.shadowHint()}`, 640, 596, 16.5, INK, 'center', 800);
    text(ctx, 'What is it? Land it to find out…', 640, 618, 13.5, '#bcd6e4', 'center', 600);
    // tension bar with safe zone
    ctx.fillStyle = 'rgba(255,255,255,0.16)'; rr(ctx, 436, 630, 408, 15, 7); ctx.fill();
    ctx.fillStyle = 'rgba(127,208,140,0.5)'; ctx.fillRect(436 + 408 * 0.18, 630, 408 * 0.55, 15);
    ctx.fillStyle = 'rgba(228,87,46,0.65)'; ctx.fillRect(436 + 408 * 0.86, 630, 408 * 0.14, 15);
    const tn = clamp(w.line.tension, 0, 1);
    const dangerBlink = tn > 0.82 && Math.sin(w.time * 18) > 0;
    ctx.fillStyle = dangerBlink ? '#ffffff' : tn > 0.82 ? '#ff5a3c' : tn > 0.6 ? '#ffc95c' : '#7fd08c';
    rr(ctx, 436, 630, Math.max(10, 408 * tn), 15, 7); ctx.fill();
    if (tn > 0.82) text(ctx, '⚠ LINE ABOUT TO SNAP!', 640, 560, 19, dangerBlink ? '#ffffff' : '#ff8a70', 'center', 900);
    text(ctx, 'LINE TENSION', 436, 656, 13, '#bcd6e4', 'left', 800);
    text(ctx, f.surging ? '⚠ IT RUNS — ease off, steer A/D against it!' : 'Hold to reel · release to ease', 844, 656, 14, f.surging ? '#ffb09a' : '#ffe1a1', 'right', 800);
    // fish stamina
    ctx.fillStyle = 'rgba(255,255,255,0.16)'; rr(ctx, 756, 592, 108, 9, 4); ctx.fill();
    ctx.fillStyle = '#6fc3df'; rr(ctx, 756, 592, 108 * clamp(f.stamina, 0, 1), 9, 4); ctx.fill();
    text(ctx, 'stamina', 810, 610, 11.5, '#bcd6e4', 'center', 700);
  }
  if (w.phase === PHASE.WAIT) {
    panel(ctx, 502, 606, 276, 38, 12);
    text(ctx, 'Watch the bobber… nibbles first', 640, 626, 16, INK, 'center', 700);
  }
  // big touch action button (also clickable)
  const label = { aim: 'CAST', charge: 'CAST!', wait: '…', bite: 'STRIKE!', fight: 'REEL' }[w.phase];
  if (label && !w.panel) {
    button(ctx, ui, 'action', 1096, 612, 168, 76, label, { primary: true, size: 24 });
  }
}

function drawTitle(ctx, w, ui) {
  const pop = easeOutCubic(clamp((w.time % 1000), 0, 1));
  panel(ctx, 330, 108, 620, 430, 20);
  text(ctx, 'EMBERLAKE', 640, 176, 64, GOLD, 'center', 900);
  text(ctx, 'A N G L E R', 640, 228, 34, INK, 'center', 900);
  text(ctx, 'One lake, three places to walk to, fourteen casts a day.', 640, 272, 19, '#d8ecf6', 'center', 600);
  const lines = [
    '🎯 Hold & release to cast · strike on the !',
    '🌑 A shadow bites — what it is stays secret until it lands',
    '🧵 Reel in the lulls, ease off when it runs, steer with A/D',
    '🗺 Walk the path: shallows, deep channel, moonlit pier',
    '🍀 Luck builds with every ordinary catch',
  ];
  lines.forEach((s, i) => text(ctx, s, 640, 312 + i * 30, 17.5, INK, 'center', 600));
  button(ctx, ui, 'start', 520, 462, 240, 56, w.stats.landed ? '▶  Keep fishing' : '▶  Start fishing', { primary: true, size: 21 });
  if (w.collection.size) {
    text(ctx, `Collection ${w.collection.size}/${SPECIES.length} species · ${w.coins} coins saved`, 640, 502, 15, '#ffe1a1', 'center', 700);
  }
  text(ctx, VERSION, 1246, 696, 16, '#ffe1a1', 'right', 900);
  void pop;
}

function drawCaught(ctx, w, ui) {
  const c = w.caughtCard; if (!c) return;
  // Reveal leap: the fish bursts out of the water by the dock first…
  const leapT = clamp(c.t / 0.65, 0, 1);
  if (leapT < 1) {
    const lx = w.scene.landX + w.scene.dir * leapT * 60;
    const ly = w.scene.horizon - Math.sin(leapT * Math.PI) * 150;
    ctx.save(); ctx.translate(lx, ly); ctx.rotate((leapT - 0.5) * 1.5);
    drawFish(ctx, c.species, 0, 0, 1.15, 1, w.time * 16);
    ctx.restore();
  }
  // …then the card pops with the name and weight (the secret, revealed).
  const t = clamp((c.t - 0.3) / 0.45, 0, 1), pop = easeOutBack(t);
  if (t <= 0) return;
  ctx.save(); ctx.translate(640, 330); ctx.scale(pop, pop);
  if (c.stars >= 4) {
    ctx.save(); ctx.rotate(w.time * 0.5);
    ctx.fillStyle = 'rgba(255,220,130,0.16)';
    for (let i = 0; i < 12; i++) {
      ctx.rotate(Math.PI / 6);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(330, -26); ctx.lineTo(330, 26); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  panel(ctx, -250, -168, 500, 336, 20);
  text(ctx, c.stars >= 4 ? '✦ RARE CATCH! ✦' : 'Caught!', 0, -140, 30, GOLD, 'center', 900);
  if (c.isNew) text(ctx, '★ NEW SPECIES for your collection! ★', 0, -112, 16, '#9fe8b0', 'center', 900);
  // water disc behind the fish
  const disc = ctx.createRadialGradient(0, -22, 8, 0, -22, 104);
  disc.addColorStop(0, '#3d7d96'); disc.addColorStop(1, '#173d52');
  ctx.fillStyle = disc; ctx.beginPath(); ctx.arc(0, -22, 92, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,201,92,0.6)'; ctx.lineWidth = 2.5; ctx.stroke();
  drawFish(ctx, c.species, 0, -22, 1.45, 1, w.time * 7);
  text(ctx, c.name, 0, 96, 30, INK, 'center', 900);
  stars(ctx, c.stars, 0, 124, 19, 'center');
  text(ctx, `${c.kg.toFixed(2)} kg · worth ${c.value} coins · catch #${c.count} today`, 0, 144, 17.5, '#ffe1a1', 'center', 700);
  text(ctx, `📓 ${speciesNote(c.speciesId)}`, 0, 160, 14.5, '#bcd6e4', 'center', 600);
  ctx.restore();
  button(ctx, ui, 'continue', 530, 540, 220, 52, w.castsLeft > 1 ? 'Cast again →' : 'See the day →', { primary: true, size: 19 });
}

function drawShopLog(ctx, w, ui) {
  panel(ctx, 190, 84, 900, 552, 20);
  text(ctx, w.panel === 'shop' ? '🛒 Tackle Shop' : '📖 Catch Log', 640, 124, 32, GOLD, 'center', 900);
  text(ctx, `◉ ${w.coins} coins · Day ${w.day} · creel ${w.creel.length} fish · day's worth ${w.dayValue}c`, 640, 158, 17.5, INK, 'center', 700);
  if (w.panel === 'shop') {
    const col = (x, title, rows) => {
      text(ctx, title, x, 196, 18, '#ffe1a1', 'left', 900);
      rows.forEach((r, i) => {
        const y = 222 + i * 84;
        ctx.fillStyle = r.active ? 'rgba(245,154,35,0.2)' : 'rgba(255,255,255,0.06)';
        rr(ctx, x, y, 262, 74, 12); ctx.fill();
        ctx.strokeStyle = r.active ? GOLD : 'rgba(255,201,92,0.3)'; rr(ctx, x, y, 262, 74, 12); ctx.stroke();
        text(ctx, r.name, x + 14, y + 20, 16.5, INK, 'left', 800);
        text(ctx, r.note, x + 14, y + 44, 13.5, '#bcd6e4');
        if (r.button) button(ctx, ui, r.button.id, x + 158, y + 34, 92, 32, r.button.label, { size: 14.5, primary: r.button.primary });
        else text(ctx, r.tag, x + 248, y + 52, 14, '#9fe8b0', 'right', 800);
      });
    };
    col(222, '🎣 RODS · cast farther', RODS.map((r, i) => ({
      name: r.name, note: `power ×${r.power} · control ×${r.control}`,
      active: i === w.rodTier,
      tag: i === w.rodTier ? 'EQUIPPED' : i < w.rodTier ? 'owned' : '',
      button: i === w.rodTier + 1 ? { id: 'buy-rod', label: `${r.price}c`, primary: w.coins >= r.price } : null,
    })));
    col(510, '🧵 LINE · hold heavier', LINES.map((r, i) => ({
      name: r.name, note: `strength ×${r.strength} — snap limit up`,
      active: i === w.lineTier,
      tag: i === w.lineTier ? 'SPOOLED' : i < w.lineTier ? 'owned' : '',
      button: i === w.lineTier + 1 ? { id: 'buy-line', label: `${r.price}c`, primary: w.coins >= r.price } : null,
    })));
    col(798, '🪱 BAIT · what bites', BAITS.map((b) => ({
      name: b.name, note: b.blurb,
      active: b.id === w.baitId,
      tag: b.id === w.baitId ? 'ON HOOK' : '',
      button: b.id !== w.baitId ? { id: `buy-bait:${b.id}`, label: w.ownedBaits.has(b.id) ? 'Use' : `${b.price}c`, primary: true } : null,
    })).concat([{
      name: 'Quest of the day', note: `${w.questProgress()}/${w.quest.target} · reward +${w.quest.reward}c`,
      active: w.questDone, tag: w.questDone ? '✓ DONE' : '', button: null,
    }]));
  } else {
    // Collection: landed species in colour, the rest silhouettes + ???
    const pct = Math.round(w.collection.size / SPECIES.length * 100);
    text(ctx, `Collection ${w.collection.size}/${SPECIES.length} · ${pct}% — ${collectionLine(w.collection.size, SPECIES.length)}`, 640, 186, 16, '#ffe1a1', 'center', 800);
    SPECIES.forEach((sp, i) => {
      const col = Math.floor(i / 6), row = i % 6;
      const x = 232 + col * 288, y = 214 + row * 56;
      const known = w.collection.has(sp.id);
      ctx.fillStyle = known ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.04)';
      rr(ctx, x, y - 24, 272, 48, 10); ctx.fill();
      if (known) {
        drawFish(ctx, sp, x + 44, y, 0.4, 1, w.time * 4 + i);
        text(ctx, sp.name, x + 88, y - 8, 15.5, INK, 'left', 800);
        stars(ctx, sp.stars, x + 88, y + 12, 12, 'left');
      } else {
        drawSilhouette(ctx, x + 44, y, 0.4, 1, w.time * 4 + i, 0.75);
        text(ctx, '???', x + 88, y - 8, 16, '#8fb4c9', 'left', 900);
        text(ctx, `${SPOTS.find((s) => s.id === sp.place).name} · ${sp.tier}`, x + 88, y + 12, 12.5, '#8fb4c9', 'left', 600);
      }
    });
    const total = w.log.reduce((s, c) => s + c.value, 0);
    const last = w.log[w.log.length - 1];
    text(ctx, `All-time: ${w.log.length} landed · ${total} coins earned · best ${w.bestKg.toFixed(2)} kg`,
      640, 548, 16.5, '#ffe1a1', 'center', 800);
    text(ctx, `📓 ${journalLine(last)}`, 640, 572, 15, '#bcd6e4', 'center', 600);
  }
  button(ctx, ui, 'close-panel', 560, 578, 160, 46, 'Back to lake', { primary: true, size: 17 });
}

function drawDayEnd(ctx, w, ui) {
  const s = w.summary();
  panel(ctx, 340, 96, 600, 500, 20);
  text(ctx, `🌅 Day ${s.day} — what it was worth`, 640, 148, 31, GOLD, 'center', 900);
  const rows = [
    ['Fish landed (counted)', `${s.landed} of ${s.casts} casts`],
    ['Species in the creel', `${s.species}`],
    ['Heaviest catch', `${s.bestKg.toFixed(2)} kg`],
    ['Day\'s worth', `${s.value} coins`],
    ['Quest', `${s.quest} — ${s.questDone ? '✓ done' : 'not finished'}`],
    ['Coins in pocket', `${s.coins}`],
  ];
  rows.forEach(([k, v], i) => {
    const y = 206 + i * 44;
    text(ctx, k, 410, y, 18.5, '#bcd6e4', 'left', 600);
    text(ctx, v, 870, y, 18.5, INK, 'right', 800);
  });
  // the creel, drawn
  w.creel.slice(0, 8).forEach((c, i) => {
    drawFish(ctx, c.species, 452 + (i % 4) * 126, 492 + Math.floor(i / 4) * 44, 0.62, i % 2 ? -1 : 1, w.time * 5 + i * 2);
  });
  text(ctx, `📓 ${dayJournal(s, s.questDone)[0]}`, 640, 532, 14.5, '#bcd6e4', 'center', 600);
  button(ctx, ui, 'next-day', 520, 556, 240, 52, `▶  Day ${s.day + 1}`, { primary: true, size: 20 });
}

// Path map: three places along the shore path, chosen by mood.
function drawMap(ctx, w, ui) {
  panel(ctx, 140, 84, 1000, 552, 20);
  text(ctx, '🗺 The lake path — where to fish?', 640, 128, 30, GOLD, 'center', 900);
  text(ctx, 'Every place holds common, mid and rare fish in the same fair split. Luck decides what bites.', 640, 158, 16.5, '#d8ecf6', 'center', 600);
  text(ctx, `📓 ${placeNote(w.spot.id, w.day)} ${weatherNote(w.weather.id)}`, 640, 184, 14.5, '#ffe1a1', 'center', 600);
  // winding shore path
  ctx.strokeStyle = 'rgba(255,225,161,0.75)'; ctx.lineWidth = 5; ctx.setLineDash([14, 12]); ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(SPOTS[0].mapX, SPOTS[0].mapY + 40);
  ctx.quadraticCurveTo(470, 250, SPOTS[1].mapX, SPOTS[1].mapY + 40);
  ctx.quadraticCurveTo(810, 250, SPOTS[2].mapX, SPOTS[2].mapY + 40);
  ctx.stroke(); ctx.setLineDash([]);
  drawPathFootprints(ctx, w);
  SPOTS.forEach((s, i) => {
    const here = i === w.spotIndex;
    // Mini composition card: the same big shapes as the real place —
    // flat wide shallows, tall cliff deep, diagonal pier — so the map
    // already teaches what each place looks like.
    const x0 = s.mapX - 140, y0 = s.mapY - 110, cw = 280, ch = 170;
    const hzFrac = s.scene.horizon / VIEW.height;
    const hzY = y0 + ch * hzFrac;
    ctx.save();
    rr(ctx, x0, y0, cw, ch, 16); ctx.clip();
    const g = ctx.createLinearGradient(0, y0, 0, y0 + ch);
    g.addColorStop(0, s.palette.sky[0]); g.addColorStop(hzFrac, s.palette.sky[3]);
    g.addColorStop(hzFrac + 0.01, s.palette.water[1]); g.addColorStop(1, s.palette.water[3]);
    ctx.fillStyle = g; ctx.fillRect(x0, y0, cw, ch);
    // celestial body at its real relative spot
    ctx.fillStyle = s.palette.sun;
    ctx.beginPath();
    ctx.arc(x0 + cw * (s.scene.sun.x / VIEW.width), y0 + ch * (s.scene.sun.y / VIEW.height),
      s.id === 'shallows' ? 26 : s.id === 'pier' ? 16 : 12, 0, 7);
    ctx.fill();
    const miniPine = (px, py, ph) => {
      ctx.fillStyle = s.palette.pine;
      ctx.beginPath();
      ctx.moveTo(px - ph * 0.24, py); ctx.lineTo(px, py - ph); ctx.lineTo(px + ph * 0.24, py);
      ctx.closePath(); ctx.fill();
    };
    if (s.id === 'shallows') {
      for (let p = 0; p < 7; p++) miniPine(x0 + 90 + p * 30, hzY, 20 + (p % 3) * 7);
      ctx.fillStyle = '#5d6e42';
      ctx.beginPath(); ctx.moveTo(x0, hzY); ctx.lineTo(x0 + 84, hzY + 4); ctx.lineTo(x0 + 60, y0 + ch); ctx.lineTo(x0, y0 + ch); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(44,104,60,0.95)'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
      for (let p = 0; p < 9; p++) {
        const rx = x0 + 16 + p * 32, sway = Math.sin(w.time * 1.4 + p) * 3;
        ctx.beginPath(); ctx.moveTo(rx, y0 + ch); ctx.quadraticCurveTo(rx + sway, y0 + ch - 34, rx + sway * 1.6, y0 + ch - 56 - (p % 3) * 12); ctx.stroke();
      }
    } else if (s.id === 'deep') {
      for (let p = 0; p < 4; p++) miniPine(x0 + 16 + p * 24, hzY, 74 + (p % 3) * 18);
      ctx.fillStyle = '#22334a';
      ctx.beginPath();
      ctx.moveTo(x0 + 196, hzY + 4); ctx.lineTo(x0 + 232, y0 + 34); ctx.lineTo(x0 + cw, y0 + 22);
      ctx.lineTo(x0 + cw, y0 + ch); ctx.lineTo(x0 + 238, y0 + ch); ctx.lineTo(x0 + 210, hzY + 62);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffb45e';
      ctx.beginPath(); ctx.arc(x0 + 222, hzY - 8, 5, 0, 7); ctx.fill();
    } else {
      ctx.fillStyle = '#2c2a58';
      ctx.beginPath(); ctx.moveTo(x0, hzY);
      for (let px = 0; px <= cw; px += 40) ctx.lineTo(x0 + px, hzY - 10 - Math.abs(Math.sin(px * 0.03)) * 14);
      ctx.lineTo(x0 + cw, hzY); ctx.closePath(); ctx.fill();
      // diagonal deck to mid-card, posts into the water
      ctx.fillStyle = '#4a3628';
      ctx.beginPath();
      ctx.moveTo(x0 + 8, y0 + ch - 26); ctx.lineTo(x0 + 150, hzY + 2); ctx.lineTo(x0 + 196, hzY - 2);
      ctx.lineTo(x0 + 196, hzY + 8); ctx.lineTo(x0 + 30, y0 + ch - 12);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#38281e';
      for (const px of [52, 104, 152, 188]) ctx.fillRect(x0 + px, hzY + 6, 6, 44);
      ctx.fillStyle = '#ffe98a';
      for (let p = 0; p < 7; p++) {
        ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(w.time * 1.7 + p * 1.9));
        ctx.beginPath(); ctx.arc(x0 + 30 + p * 38, hzY - 34 + (p % 3) * 13, 2.2, 0, 7); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    // angler dot at the real standing spot
    ctx.fillStyle = '#ffd98c';
    ctx.beginPath();
    ctx.arc(x0 + cw * (s.scene.anglerX / VIEW.width), y0 + ch * (s.scene.groundY / VIEW.height) - 12, 5, 0, 7);
    ctx.fill();
    drawSilhouette(ctx, s.mapX - 30, hzY + 34, 0.55, 1, w.time * 5 + i, 0.85, s.scene.silhouette);
    ctx.restore();
    ctx.strokeStyle = here ? GOLD : 'rgba(255,201,92,0.45)'; ctx.lineWidth = here ? 3.5 : 1.6;
    rr(ctx, x0, y0, cw, ch, 16); ctx.stroke();
    text(ctx, s.name, s.mapX, s.mapY + 88, 21, here ? GOLD : INK, 'center', 900);
    text(ctx, s.mood, s.mapX, s.mapY + 114, 14.5, '#bcd6e4', 'center', 700);
    const knownHere = SPECIES.filter((sp) => sp.place === s.id && w.collection.has(sp.id)).length;
    text(ctx, `collection here ${knownHere}/6`, s.mapX, s.mapY + 136, 13.5, '#9fe8b0', 'center', 700);
    if (here) text(ctx, '📍 you are here', s.mapX, s.mapY - 88, 16, '#2a1a05', 'center', 900);
    else button(ctx, ui, `spot:${i}`, s.mapX - 80, s.mapY + 148, 160, 42, `Walk there →`, { size: 15, primary: true });
  });
  button(ctx, ui, 'close-panel', 560, 578, 160, 46, 'Stay here', { size: 17 });
}


// The lantern-iris journey, choreographed from world.travel.t:
//   0.0–0.7s  walk out to the right, background parallaxing left
//   0.7–1.1s  iris closes on the lantern (scene swaps in the dark)
//   1.1–2.0s  iris opens on the new place, walk in from the left
// Returns true when the travel scene was drawn (no line/bobber then).
function drawTravel(ctx, w) {
  const tr = w.travel, t = tr.t;
  const from = SPOTS[tr.from], to = SPOTS[tr.to];
  if (t < 0.7) {
    const p = easeInOut(clamp(t / 0.7, 0, 1));
    const wx = lerp(from.scene.anglerX, 1146, p);
    drawPlace(ctx, w, from, {
      bgShift: -170 * p,
      walker: { x: wx, groundY: from.scene.groundY, dir: 1 },
    });
    return true;
  }
  if (t < 1.1) {
    const p = clamp((t - 0.7) / 0.4, 0, 1);
    drawPlace(ctx, w, from, {
      bgShift: -170,
      walker: { x: 1146, groundY: from.scene.groundY, dir: 1 },
      swimmers: false,
    });
    drawIris(ctx, 1146 + 34, from.scene.groundY - 56, lerp(1080, 0, p * p));
    return true;
  }
  const p = clamp((t - 1.1) / 0.9, 0, 1);
  const walkP = easeOutCubic(clamp(p * 1.18, 0, 1));
  const wx = lerp(-70, to.scene.anglerX, walkP);
  if (p < 0.86) {
    drawPlace(ctx, w, to, { walker: { x: wx, groundY: to.scene.groundY, dir: 1 } });
  } else {
    drawPlace(ctx, w, to, {});
  }
  drawIris(ctx, wx + 34, to.scene.groundY - 56, lerp(0, 1150, easeOutCubic(p)));
  return true;
}

// Name card on arrival: the place introduces itself, then fades.
function drawPlaceCard(ctx, w) {
  const card = w.placeCard;
  if (!card) return;
  const fadeIn = clamp(card.t / 0.35, 0, 1);
  const fadeOut = clamp((3.2 - card.t) / 0.7, 0, 1);
  const a = Math.min(fadeIn, fadeOut);
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.font = '900 44px "Trebuchet MS", Verdana, sans-serif';
  const tw = Math.max(ctx.measureText(card.name).width, 340) + 72;
  panel(ctx, 640 - tw / 2, 178, tw, 96, 16);
  placeEmblem(ctx, w.spot.id, 640 - tw / 2 + 42, 226, w.time);
  placeEmblem(ctx, w.spot.id, 640 + tw / 2 - 42, 226, w.time);
  text(ctx, card.name, 640, 214, 40, GOLD, 'center', 900);
  text(ctx, card.sub, 640, 250, 16, '#d8ecf6', 'center', 600);
  ctx.restore();
}

export function drawGame(ctx, w, ui) {
  ui.buttons = [];
  // juice shake moves the world, never the HUD (anti-flicker: one canvas)
  ctx.save();
  if (w.shake > 0.01) {
    const amp = w.shake * 9;
    ctx.translate(Math.sin(w.time * 70) * amp, Math.cos(w.time * 83) * amp * 0.7);
  }
  let tip = null;
  if (w.phase === PHASE.TRAVEL && w.travel) {
    drawTravel(ctx, w);
  } else {
    tip = drawPlace(ctx, w, w.displaySpot, {});
    if (tip) drawLineAndBobber(ctx, w, tip);
    if (w.phase === PHASE.FIGHT && w.fish) {
      const f = w.fish;
      const thrash = Math.sin(f.ph * 1.7) * 0.16;
      ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(thrash * f.dir); ctx.translate(-f.x, -f.y);
      drawSilhouette(ctx, f.x, f.y, f.scale, f.dir, f.ph, 0.95, w.scene.silhouette);
      ctx.restore();
      if (f.surging) text(ctx, '💨', f.x + f.dir * 66 * f.scale, f.y - 30, 24, INK, 'center');
    }
  }
  // rings + particles
  for (const r of w.rings) {
    ctx.strokeStyle = `rgba(255,240,215,${r.a})`; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.26, 0, 0, 7); ctx.stroke();
  }
  for (const p of w.particles) {
    const a = 1 - p.t / p.life;
    ctx.fillStyle = p.kind === 'spark' ? `rgba(255,205,92,${a})` : `rgba(215,242,255,${a})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size * a + 0.6, 0, 7); ctx.fill();
  }
  ctx.restore(); // end shake
  if (w.phase !== PHASE.TITLE) drawHud(ctx, w, ui);
  if (w.phase === PHASE.TITLE) drawTitle(ctx, w, ui);
  if (!w.panel && w.phase !== PHASE.TITLE && w.phase !== PHASE.DAYEND) drawMeters(ctx, w, ui);
  if (w.phase === PHASE.CAUGHT) drawCaught(ctx, w, ui);
  if (w.panel === 'map') drawMap(ctx, w, ui);
  else if (w.panel) drawShopLog(ctx, w, ui);
  if (w.phase === PHASE.TRAVEL && w.travel) {
    const t = clamp(w.travel.t / w.travel.dur, 0, 1);
    panel(ctx, 420, 600, 440, 54, 13);
    text(ctx, `🚶 Walking the shore path… ${SPOTS[w.travel.to].name} · tap to skip`, 640, 620, 15.5, INK, 'center', 800);
    ctx.fillStyle = 'rgba(255,255,255,0.16)'; rr(ctx, 450, 638, 380, 9, 4); ctx.fill();
    ctx.fillStyle = GOLD; rr(ctx, 450, 638, Math.max(8, 380 * t), 9, 4); ctx.fill();
  }
  drawPlaceCard(ctx, w);
  const hint = !w.panel && w.phase !== PHASE.TITLE ? w.hint() : '';
  if (hint) {
    ctx.font = '700 17px "Trebuchet MS", Verdana, sans-serif';
    const tw = ctx.measureText(hint).width + 40;
    panel(ctx, 640 - tw / 2, 128, tw, 40, 12);
    text(ctx, `💡 ${hint}`, 640, 149, 17, '#ffe1a1', 'center', 700);
  }
  if (w.phase === PHASE.DAYEND) drawDayEnd(ctx, w, ui);
  if (w.phase === PHASE.LOST) {
    panel(ctx, 470, 300, 340, 74, 16);
    text(ctx, '💔 It got away…', 640, 338, 27, '#ffb09a', 'center', 900);
  }
  // screen-change fade only (never per action): a soft dusk veil
  if (w.screenFade > 0.01) {
    ctx.fillStyle = `rgba(20,26,48,${w.screenFade * 0.55})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
}

// ---------- shore-path ornaments ----------
// The map path is walked, not teleported: little footprints fade in
// along the dashed route toward the place you are heading for, and
// the arrival card carries a small emblem of the place itself.

function footprint(ctx, x, y, angle, alpha, left) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = `rgba(255,225,161,${alpha})`;
  const side = left ? -4.5 : 4.5;
  ctx.beginPath();
  ctx.ellipse(side, 0, 3.4, 6.2, 0, 0, 7);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(side, 7.5, 2.6, 3.2, 0, 0, 7);
  ctx.fill();
  ctx.restore();
}

function drawPathFootprints(ctx, w) {
  // Sample the same two quadratic curves the dashed path uses, and
  // light footprints in sequence from the current place outward.
  const pts = [];
  const seg = (a, c, b) => {
    for (let i = 0; i <= 14; i++) {
      const t = i / 14, u = 1 - t;
      pts.push({
        x: u * u * a.x + 2 * u * t * c.x + t * t * b.x,
        y: u * u * a.y + 2 * u * t * c.y + t * t * b.y,
      });
    }
  };
  seg(
    { x: SPOTS[0].mapX, y: SPOTS[0].mapY + 40 }, { x: 470, y: 250 },
    { x: SPOTS[1].mapX, y: SPOTS[1].mapY + 40 },
  );
  seg(
    { x: SPOTS[1].mapX, y: SPOTS[1].mapY + 40 }, { x: 810, y: 250 },
    { x: SPOTS[2].mapX, y: SPOTS[2].mapY + 40 },
  );
  const here = w.spotIndex * 14;
  pts.forEach((p, i) => {
    if (i % 2 === 1) return;
    const dist = Math.abs(i - here);
    const pulse = 0.5 + 0.5 * Math.sin(w.time * 2.6 - dist * 0.85);
    const alpha = 0.14 + pulse * Math.max(0, 0.62 - dist * 0.045);
    const next = pts[Math.min(pts.length - 1, i + 1)];
    const angle = Math.atan2(next.y - p.y, next.x - p.x) + Math.PI / 2;
    footprint(ctx, p.x, p.y, angle, alpha, (i / 2) % 2 === 0);
  });
  // a soft lantern glow travelling the path, showing the way onward
  const travel = (w.time * 0.07) % 1;
  const idx = Math.min(pts.length - 2, Math.floor(travel * (pts.length - 1)));
  const p = pts[idx];
  const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 34);
  g.addColorStop(0, 'rgba(255,205,110,0.5)');
  g.addColorStop(1, 'rgba(255,205,110,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(p.x, p.y, 34, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffe1a1';
  ctx.beginPath(); ctx.arc(p.x, p.y, 3.4, 0, 7); ctx.fill();
}

function placeEmblem(ctx, placeId, x, y, t) {
  ctx.save();
  ctx.translate(x, y);
  if (placeId === 'shallows') {
    // big low sun over three reed blades
    ctx.fillStyle = '#ffb45e';
    ctx.beginPath(); ctx.arc(0, 2, 13, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#7fd08c';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      const sway = Math.sin(t * 1.6 + i * 1.8) * 2.4;
      ctx.beginPath();
      ctx.moveTo(i * 13, 14);
      ctx.quadraticCurveTo(i * 13 + sway, 0, i * 13 + sway * 1.7, -14 - Math.abs(i) * -3);
      ctx.stroke();
    }
  } else if (placeId === 'deep') {
    // cliff notch with one ember flame
    ctx.fillStyle = '#3a4a63';
    ctx.beginPath();
    ctx.moveTo(-18, 14); ctx.lineTo(2, -14); ctx.lineTo(18, -10); ctx.lineTo(18, 14);
    ctx.closePath(); ctx.fill();
    const flick = 1 + Math.sin(t * 7.3) * 0.16;
    ctx.fillStyle = '#ff9a3c';
    ctx.beginPath();
    ctx.ellipse(9, 2, 4.6, 8.5 * flick, 0.12, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#ffe1a1';
    ctx.beginPath();
    ctx.ellipse(9, 5, 2.3, 4.6 * flick, 0.1, 0, 7);
    ctx.fill();
  } else {
    // round moon over the diagonal deck
    ctx.fillStyle = '#f2ecd8';
    ctx.beginPath(); ctx.arc(8, -8, 10, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(180,186,214,0.8)';
    ctx.beginPath(); ctx.arc(5, -11, 2.4, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(12, -5, 1.8, 0, 7); ctx.fill();
    ctx.strokeStyle = '#c9a86a';
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-19, 13); ctx.lineTo(15, 3);
    ctx.stroke();
    ctx.lineWidth = 2.6;
    for (const px of [-12, 0, 12]) {
      ctx.beginPath();
      ctx.moveTo(px, 11 - (px + 12) * 0.29);
      ctx.lineTo(px, 17);
      ctx.stroke();
    }
  }
  ctx.restore();
}

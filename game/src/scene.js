// Emberlake Angler v1.2 — place scenes.
// One lake, three hours. Each place is recognised by its big shapes
// before its colours: Reed Shallows is wide and flat under a big low
// sun (no dock, no cabin — mud, planks and reeds), Ember Deep is tall
// and closed-in (a cliff on the right, the angler up on its ledge
// casting left, one brazier for warmth), Moonlit Pier is a long
// diagonal deck under one round moon (the dock lives here and only
// here). Static layers are painted once per place into an offscreen
// canvas and cached; only water light, weather, shore life and the
// angler are drawn per frame. No blur filters anywhere — every glow
// is a radial gradient, so mid phones stay smooth.
import { VIEW, clamp, lerp } from './config.js?v=3';

const W = VIEW.width;
const H = VIEW.height;

// ---------- small shared helpers ----------
export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function pine(ctx, x, y, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x - 2.5, y - h * 0.16, 5, h * 0.16);
  for (let i = 0; i < 3; i++) {
    const w = h * (0.44 - i * 0.1), top = y - h * (0.3 + i * 0.3);
    ctx.beginPath();
    ctx.moveTo(x - w / 2, top + h * 0.36); ctx.lineTo(x, top); ctx.lineTo(x + w / 2, top + h * 0.36);
    ctx.closePath(); ctx.fill();
  }
}

function glowDisc(ctx, x, y, r, inner, outer) {
  const g = ctx.createRadialGradient(x, y, 2, x, y, r);
  g.addColorStop(0, inner); g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

// ---------- fish: hidden silhouette vs revealed species ----------
// The hidden fish is one generic shape, only scaled by size, so its
// outline never leaks the species. Its colour belongs to the place:
// dark against bright shallows water, pale against the near-black
// deep, silvery under the moon — the duel must stay readable.
export function drawSilhouette(ctx, x, y, scale, dir, ph, alpha = 0.82, style = null) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(dir * scale, scale);
  ctx.globalAlpha = alpha * (style ? style.alpha / 0.82 : 1);
  const wag = Math.sin(ph) * 0.34, L = 54, Hh = 21;
  ctx.fillStyle = style ? style.fill : '#0d2233';
  ctx.beginPath();
  ctx.moveTo(-L * 0.72, 0);
  ctx.lineTo(-L * 1.18, -Hh * 0.95 + wag * 16);
  ctx.lineTo(-L * 1.05, wag * 10);
  ctx.lineTo(-L * 1.18, Hh * 0.95 + wag * 16);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(L * 0.85, 0);
  ctx.quadraticCurveTo(L * 0.35, -Hh * 1.05, -L * 0.35, -Hh * 0.72);
  ctx.quadraticCurveTo(-L * 0.85, -Hh * 0.25, -L * 0.8, 0);
  ctx.quadraticCurveTo(-L * 0.85, Hh * 0.25, -L * 0.35, Hh * 0.72);
  ctx.quadraticCurveTo(L * 0.35, Hh * 1.05, L * 0.85, 0);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-6, -Hh * 0.8); ctx.quadraticCurveTo(8, -Hh * 1.55, 20, -Hh * 0.78);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = style ? style.eye : 'rgba(190,225,245,0.5)';
  ctx.beginPath(); ctx.arc(L * 0.6, -4, 2.6, 0, 7); ctx.fill();
  ctx.restore();
}

// A landed fish looks like its species: body, wagging tail, fin, eye,
// pattern. Only ever drawn after the reveal (card, creel, collection).
export function drawFish(ctx, sp, x, y, scale, dir, ph, alpha = 1) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(dir * scale, scale);
  ctx.globalAlpha = alpha;
  const wag = Math.sin(ph) * 0.32;
  const L = 54, Hh = 21;
  ctx.fillStyle = sp.fin;
  ctx.beginPath();
  ctx.moveTo(-L * 0.72, 0);
  ctx.lineTo(-L * 1.18, -Hh * 0.95 + wag * 16);
  ctx.lineTo(-L * 1.05, wag * 10);
  ctx.lineTo(-L * 1.18, Hh * 0.95 + wag * 16);
  ctx.closePath(); ctx.fill();
  const grad = ctx.createLinearGradient(0, -Hh, 0, Hh);
  grad.addColorStop(0, sp.body); grad.addColorStop(0.62, sp.body); grad.addColorStop(1, sp.belly);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(L * 0.85, 0);
  ctx.quadraticCurveTo(L * 0.35, -Hh * 1.05, -L * 0.35, -Hh * 0.72);
  ctx.quadraticCurveTo(-L * 0.85, -Hh * 0.25, -L * 0.8, 0);
  ctx.quadraticCurveTo(-L * 0.85, Hh * 0.25, -L * 0.35, Hh * 0.72);
  ctx.quadraticCurveTo(L * 0.35, Hh * 1.05, L * 0.85, 0);
  ctx.fill();
  ctx.fillStyle = sp.fin;
  ctx.beginPath(); ctx.moveTo(-6, -Hh * 0.8); ctx.quadraticCurveTo(8, -Hh * 1.55, 20, -Hh * 0.78); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(14, Hh * 0.35); ctx.quadraticCurveTo(2, Hh * 1.05, -8, Hh * 0.55); ctx.closePath(); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.ellipse(0, 0, L * 0.82, Hh * 0.92, 0, 0, Math.PI * 2); ctx.clip();
  if (sp.pattern === 'bars') {
    ctx.fillStyle = 'rgba(70,35,18,0.5)';
    for (let i = -2; i < 3; i++) ctx.fillRect(i * 17 - 4, -Hh, 8, Hh * 2);
  } else if (sp.pattern === 'stripe') {
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(-L, -3, L * 2, 6);
    ctx.fillStyle = 'rgba(40,60,80,0.35)'; ctx.fillRect(-L, 4, L * 2, 3);
  } else if (sp.pattern === 'spots') {
    ctx.fillStyle = 'rgba(30,50,40,0.55)';
    for (let i = 0; i < 14; i++) { ctx.beginPath(); ctx.arc(-38 + (i * 37) % 78, -12 + (i * 23) % 24, 3.2, 0, 7); ctx.fill(); }
  } else if (sp.pattern === 'scales') {
    ctx.strokeStyle = 'rgba(140,90,20,0.5)'; ctx.lineWidth = 1.6;
    for (let rI = -1; rI < 2; rI++) for (let i = 0; i < 6; i++) {
      ctx.beginPath(); ctx.arc(-34 + i * 15 + (rI % 2) * 7, rI * 11, 8, 0.2, Math.PI - 0.2); ctx.stroke();
    }
  } else if (sp.pattern === 'patches') {
    ctx.fillStyle = '#e4572e';
    ctx.beginPath(); ctx.ellipse(-16, -7, 17, 10, 0.4, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(22, 8, 13, 8, -0.3, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(4, -12, 9, 6, 0, 0, 7); ctx.fill();
  } else if (sp.pattern === 'plates') {
    ctx.fillStyle = 'rgba(60,45,28,0.65)';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(-36 + i * 15, -Hh * 0.72); ctx.lineTo(-29 + i * 15, -Hh * 1.15); ctx.lineTo(-22 + i * 15, -Hh * 0.72);
      ctx.closePath(); ctx.fill();
    }
  } else if (sp.pattern === 'glow') {
    ctx.fillStyle = '#aef3ff';
    for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(-36 + i * 13, 6 + Math.sin(i * 2.1) * 5, 3.4, 0, 7); ctx.fill(); }
    ctx.strokeStyle = 'rgba(174,243,255,0.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(L * 0.7, -4); ctx.quadraticCurveTo(L * 0.95, -22, L * 1.05, -30); ctx.stroke();
    ctx.fillStyle = '#dffaff'; ctx.beginPath(); ctx.arc(L * 1.05, -31, 4.5, 0, 7); ctx.fill();
  }
  ctx.restore();
  if (sp.pattern === 'whiskers') {
    ctx.strokeStyle = sp.fin; ctx.lineWidth = 2.2;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(L * 0.78, 3 * s);
      ctx.quadraticCurveTo(L * 1.05, 10 * s, L * 1.22, 16 * s); ctx.stroke();
    }
  }
  ctx.strokeStyle = 'rgba(20,35,45,0.4)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(L * 0.42, 0, Hh * 0.72, -1.1, 1.1); ctx.stroke();
  ctx.fillStyle = '#12222e'; ctx.beginPath(); ctx.arc(L * 0.6, -4, 3.6, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(L * 0.6 + 1.2, -5.2, 1.3, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(20,35,45,0.55)';
  ctx.beginPath(); ctx.arc(L * 0.8, 2, 5, 0.4, 2.2); ctx.stroke();
  ctx.restore();
}

// ---------- static layer: painted once per place, cached ----------
// Sky, celestial body, land masses, water base, lakebed and the
// standing platform never change while you fish, so they are rendered
// to an offscreen canvas per place and blitted. The cache is dropped
// when the window resizes or rotates (logical size is fixed, but a
// fresh paint is cheap insurance against stale backing stores).
const staticCache = new Map();
let lastViewport = '';
export function invalidateSceneCache() { staticCache.clear(); }

function skyGradient(ctx, spot) {
  const pal = spot.palette, hz = spot.scene.horizon;
  const g = ctx.createLinearGradient(0, 0, 0, hz);
  g.addColorStop(0, pal.sky[0]); g.addColorStop(0.45, pal.sky[1]);
  g.addColorStop(0.75, pal.sky[2]); g.addColorStop(1, pal.sky[3]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, hz + 2);
}

function waterBase(ctx, spot) {
  const pal = spot.palette, hz = spot.scene.horizon;
  const g = ctx.createLinearGradient(0, hz, 0, H);
  g.addColorStop(0, pal.water[0]); g.addColorStop(0.12, pal.water[1]);
  g.addColorStop(0.5, pal.water[2]); g.addColorStop(1, pal.water[3]);
  ctx.fillStyle = g;
  ctx.fillRect(0, hz, W, H - hz);
  // lakebed shelf + rocks, darker with depth of the place
  ctx.fillStyle = spot.id === 'shallows' ? '#2c5a42' : spot.id === 'deep' ? '#04101e' : '#0a1830';
  ctx.beginPath(); ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 80) ctx.lineTo(x, H - 24 - Math.abs(Math.sin(x * 0.008 + 2)) * 32);
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  ctx.fillStyle = spot.id === 'shallows' ? 'rgba(90,130,90,0.8)' : 'rgba(40,70,95,0.8)';
  const [lo, hi] = spot.scene.swim;
  for (let i = 0; i < 11; i++) {
    const x = lo + 30 + i * ((hi - lo - 60) / 10) + ((i * 47) % 26);
    const y = H - 28 - ((i * 31) % 24);
    ctx.beginPath(); ctx.ellipse(x, y, 26 + (i % 3) * 11, 11 + (i % 4) * 3, 0, 0, 7); ctx.fill();
  }
}

function grain(ctx, seed) {
  // One shared fine grain unifies the three hours of the same lake.
  ctx.fillStyle = 'rgba(255,244,220,0.05)';
  for (let i = 0; i < 260; i++) {
    const x = (i * 389 + seed * 97) % W, y = (i * 271 + seed * 57) % H;
    ctx.fillRect(x, y, 1.6, 1.6);
  }
}

function paintShallows(ctx, spot) {
  const pal = spot.palette, hz = spot.scene.horizon;
  skyGradient(ctx, spot);
  // big low sun, wide warm halo — afternoon, not yet dusk
  const s = spot.scene.sun;
  glowDisc(ctx, s.x, s.y, 300, 'rgba(255,226,160,0.9)', 'rgba(255,170,90,0)');
  ctx.fillStyle = pal.sun; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff6d8'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 0.78, 0, 7); ctx.fill();
  // far low tree line, no cabin, no mountains: the horizon stays flat
  ctx.fillStyle = 'rgba(120,130,110,0.55)';
  ctx.beginPath(); ctx.moveTo(0, hz);
  for (let x = 0; x <= W; x += 64) ctx.lineTo(x, hz - 26 - Math.abs(Math.sin(x * 0.006 + 1)) * 22);
  ctx.lineTo(W, hz); ctx.closePath(); ctx.fill();
  for (let i = 0; i < 30; i++) {
    const x = 330 + i * 33 + ((i * 37) % 15);
    pine(ctx, x, hz - 4, 30 + ((i * 41) % 26), i % 3 ? pal.pine : pal.pine2);
  }
  waterBase(ctx, spot);
  // clear warm water: weed beds and pebbles show through
  ctx.strokeStyle = 'rgba(70,150,90,0.65)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const x = 370 + i * 36 + ((i * 41) % 17), h = 40 + ((i * 61) % 70);
    ctx.beginPath(); ctx.moveTo(x, H - 26);
    ctx.quadraticCurveTo(x + 6, H - 26 - h * 0.6, x + 12, H - 26 - h); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(240,220,170,0.5)';
  for (let i = 0; i < 40; i++) {
    const x = 360 + ((i * 173) % 880), y = hz + 90 + ((i * 97) % 170);
    ctx.beginPath(); ctx.ellipse(x, y, 7 + (i % 4) * 3, 3.4, 0, 0, 7); ctx.fill();
  }
  // mud bank on the left with a few planks — you stand IN the shallows
  ctx.fillStyle = '#5d6e42';
  ctx.beginPath();
  ctx.moveTo(0, hz - 8); ctx.lineTo(330, hz + 2); ctx.lineTo(372, hz + 52);
  ctx.lineTo(300, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#4a5c36';
  ctx.beginPath();
  ctx.moveTo(0, hz + 40); ctx.lineTo(340, hz + 58); ctx.lineTo(300, H); ctx.lineTo(0, H);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#7a5c3a';
  for (let i = 0; i < 5; i++) ctx.fillRect(96 + i * 44, hz - 2 + i * 2, 41, 11);
  ctx.fillStyle = 'rgba(255,220,170,0.25)';
  for (let i = 0; i < 5; i++) ctx.fillRect(96 + i * 44, hz - 2 + i * 2, 41, 3);
  grain(ctx, 3);
}

function paintDeep(ctx, spot) {
  const pal = spot.palette, hz = spot.scene.horizon;
  skyGradient(ctx, spot);
  // small dim sun in a slit of sky — the water owns this frame
  const s = spot.scene.sun;
  glowDisc(ctx, s.x, s.y, 150, 'rgba(255,190,140,0.55)', 'rgba(255,150,90,0)');
  ctx.fillStyle = pal.sun; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill();
  // pine columns closing in from the left
  for (let i = 0; i < 9; i++) {
    pine(ctx, 18 + i * 30, hz - 2, 150 + ((i * 53) % 90), i % 3 ? pal.pine : pal.pine2);
  }
  for (let i = 0; i < 16; i++) {
    const x = 300 + i * 44 + ((i * 37) % 17);
    if (x > 920) break;
    pine(ctx, x, hz - 4, 62 + ((i * 47) % 54), i % 3 ? pal.pine : pal.pine2);
  }
  waterBase(ctx, spot);
  // the cliff: one tall mass on the right, face dropping into the water
  const rock = ctx.createLinearGradient(940, 0, W, 0);
  rock.addColorStop(0, '#31435c'); rock.addColorStop(0.5, '#22334a'); rock.addColorStop(1, '#16263a');
  ctx.fillStyle = rock;
  ctx.beginPath();
  ctx.moveTo(938, hz + 6); ctx.lineTo(1006, 168); ctx.lineTo(1086, 118);
  ctx.lineTo(W, 92); ctx.lineTo(W, H); ctx.lineTo(1110, H); ctx.lineTo(1004, 430);
  ctx.closePath(); ctx.fill();
  // strata + a warm rim where the last light catches the edge
  ctx.strokeStyle = 'rgba(140,170,200,0.22)'; ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(986 + i * 16, 220 + i * 74);
    ctx.lineTo(1180, 190 + i * 78);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,190,140,0.5)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(938, hz + 6); ctx.lineTo(1006, 168); ctx.lineTo(1086, 118); ctx.stroke();
  // flat ledge the angler stands on, pines above
  ctx.fillStyle = '#2c405a';
  ctx.beginPath();
  ctx.moveTo(958, 258); ctx.lineTo(1160, 250); ctx.lineTo(1186, 272); ctx.lineTo(972, 282);
  ctx.closePath(); ctx.fill();
  for (let i = 0; i < 6; i++) pine(ctx, 1120 + i * 30, 128 + (i % 2) * 16, 92 + ((i * 43) % 50), pal.pine);
  // dark foreground rocks, bottom-left corner
  ctx.fillStyle = '#0c1a2a';
  ctx.beginPath();
  ctx.moveTo(0, H); ctx.lineTo(0, H - 66); ctx.lineTo(120, H - 92);
  ctx.lineTo(230, H - 44); ctx.lineTo(300, H); ctx.closePath(); ctx.fill();
  grain(ctx, 7);
}

function paintPier(ctx, spot) {
  const pal = spot.palette, hz = spot.scene.horizon;
  skyGradient(ctx, spot);
  // one round moon, high — night has properly fallen here
  const s = spot.scene.sun;
  glowDisc(ctx, s.x, s.y, 210, 'rgba(225,232,255,0.6)', 'rgba(180,190,255,0)');
  ctx.fillStyle = pal.sun; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill();
  ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 0.8, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(190,195,220,0.75)';
  for (const [dx, dy, r] of [[-9, -5, 6], [8, 7, 4.6], [3, -13, 3.4], [-14, 9, 3]]) {
    ctx.beginPath(); ctx.arc(s.x + dx, s.y + dy, r, 0, 7); ctx.fill();
  }
  // low rolling hills, no pine wall
  ctx.fillStyle = '#2c2a58';
  ctx.beginPath(); ctx.moveTo(0, hz);
  for (let x = 0; x <= W; x += 64) ctx.lineTo(x, hz - 34 - Math.abs(Math.sin(x * 0.004 + 2)) * 44);
  ctx.lineTo(W, hz); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1e1c44';
  ctx.beginPath(); ctx.moveTo(0, hz);
  for (let x = 0; x <= W; x += 64) ctx.lineTo(x, hz - 12 - Math.abs(Math.sin(x * 0.007 + 5)) * 20);
  ctx.lineTo(W, hz); ctx.closePath(); ctx.fill();
  waterBase(ctx, spot);
  // the long diagonal pier: shore bottom-left to the angler mid-frame.
  // This deck exists at no other place.
  const deckTop = [[64, 500], [470, 386], [706, 362]];
  ctx.fillStyle = '#4a3628';
  ctx.beginPath();
  ctx.moveTo(deckTop[0][0], deckTop[0][1]);
  ctx.lineTo(deckTop[1][0], deckTop[1][1]);
  ctx.lineTo(deckTop[2][0], deckTop[2][1]);
  ctx.lineTo(706, 380); ctx.lineTo(470, 406); ctx.lineTo(84, 528);
  ctx.closePath(); ctx.fill();
  // plank seams following the diagonal
  ctx.strokeStyle = 'rgba(20,14,10,0.55)'; ctx.lineWidth = 2.4;
  for (let i = 0; i < 15; i++) {
    const f = i / 14;
    const x = lerp(84, 700, f);
    const y = f < 0.62 ? lerp(500, 386, f / 0.62) : lerp(386, 362, (f - 0.62) / 0.38);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 8, y + 19); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,214,170,0.35)'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(deckTop[0][0], deckTop[0][1]);
  ctx.lineTo(deckTop[1][0], deckTop[1][1]);
  ctx.lineTo(deckTop[2][0], deckTop[2][1]);
  ctx.stroke();
  // posts dropping into the water along the deck
  ctx.fillStyle = '#38281e';
  for (const [px, py] of [[150, 478], [300, 438], [450, 400], [580, 376], [686, 366]]) {
    ctx.fillRect(px, py, 13, 120);
    ctx.fillStyle = 'rgba(16,32,58,0.65)';
    ctx.fillRect(px, Math.max(py, hz + 26), 13, py + 120 - Math.max(py, hz + 26));
    ctx.fillStyle = '#38281e';
  }
  // shore wedge bottom-left where the pier begins
  ctx.fillStyle = '#1c1a3e';
  ctx.beginPath();
  ctx.moveTo(0, 470); ctx.lineTo(150, 492); ctx.lineTo(120, H); ctx.lineTo(0, H);
  ctx.closePath(); ctx.fill();
  grain(ctx, 11);
}

const PAINTERS = { shallows: paintShallows, deep: paintDeep, pier: paintPier };

function staticLayer(spot) {
  const vp = `${window.innerWidth}x${window.innerHeight}`;
  if (vp !== lastViewport) { lastViewport = vp; staticCache.clear(); }
  let layer = staticCache.get(spot.id);
  if (!layer) {
    layer = document.createElement('canvas');
    layer.width = W; layer.height = H;
    PAINTERS[spot.id](layer.getContext('2d'), spot);
    staticCache.set(spot.id, layer);
  }
  return layer;
}

// ---------- ambient particles: pooled, capped, per place ----------
// 56 reusable motes; each place dresses them differently (dragonflies
// and drifting seeds, rising embers, fireflies). Positions are pure
// functions of the clock, so nothing is allocated per frame.
const MOTES = Array.from({ length: 56 }, (_, i) => ({
  seed: i * 137.5, lane: (i * 67) % 100 / 100, speed: 0.5 + ((i * 29) % 10) / 14,
}));

function drawMotes(ctx, w, spot) {
  const t = w.time, hz = spot.scene.horizon;
  if (spot.id === 'shallows') {
    // dragonflies stitching over the reed tops + drifting seeds
    for (let i = 0; i < 6; i++) {
      const m = MOTES[i];
      const x = 420 + ((m.seed + t * 34 * m.speed) % 800);
      const y = hz - 58 + Math.sin(t * 2.6 + i * 2.1) * 20;
      const flap = Math.sin(t * 42 + i) * 0.7;
      ctx.strokeStyle = 'rgba(230,248,255,0.9)'; ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(x, y); ctx.lineTo(x - 14, y - 7 - flap * 5);
      ctx.moveTo(x, y); ctx.lineTo(x + 14, y - 7 + flap * 5);
      ctx.stroke();
      ctx.fillStyle = i % 2 ? '#2f8fa8' : '#e07a4e';
      ctx.beginPath(); ctx.ellipse(x, y, 10, 2.8, 0, 0, 7); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,246,220,0.75)';
    for (let i = 6; i < 26; i++) {
      const m = MOTES[i];
      const x = (m.seed * 3 + t * 17 * m.speed) % W;
      const y = 120 + m.lane * 280 + Math.sin(t + i) * 12;
      ctx.beginPath(); ctx.arc(x, y, 2, 0, 7); ctx.fill();
    }
    // frogs on lily pads, throats puffing
    for (const [fx, ph] of [[452, 0], [1085, 2.2]]) {
      const bob = Math.sin(t * 1.8 + fx) * 2;
      const puff = 0.5 + 0.5 * Math.sin(t * 2.4 + ph);
      ctx.fillStyle = '#2e7d52';
      ctx.beginPath(); ctx.ellipse(fx, hz + 8 + bob, 32, 8.5, 0, 0.25, Math.PI * 2 - 0.25); ctx.fill();
      ctx.fillStyle = '#4d9e57';
      ctx.beginPath(); ctx.ellipse(fx, hz - 1 + bob, 13, 8, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#cfe8b8';
      ctx.beginPath(); ctx.ellipse(fx + 8, hz + 2 + bob, 5 + puff * 3.4, 4 + puff * 2.4, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#173d24';
      ctx.beginPath(); ctx.arc(fx + 5, hz - 8 + bob, 2.4, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(fx - 3, hz - 8 + bob, 2.4, 0, 7); ctx.fill();
    }
  } else if (spot.id === 'deep') {
    // embers climbing from the brazier + sparks over the black water
    for (let i = 0; i < 34; i++) {
      const m = MOTES[i];
      const rise = (t * 26 * m.speed + m.seed) % 190;
      const x = 996 + Math.sin(t * 2 + i * 2.4) * (10 + rise * 0.14) + (i % 5) * 4;
      const y = 196 - rise;
      ctx.globalAlpha = Math.max(0, 1 - rise / 190) * 0.9;
      ctx.fillStyle = i % 3 ? '#ffb45e' : '#ffd98c';
      ctx.beginPath(); ctx.arc(x, y, 2.1, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (let i = 34; i < 50; i++) {
      const m = MOTES[i];
      const x = 120 + ((m.seed * 5 + t * 13 * m.speed) % 760);
      const y = hz + 16 + m.lane * 130;
      ctx.globalAlpha = 0.2 + 0.5 * Math.abs(Math.sin(t * 1.8 + i * 2.2));
      ctx.fillStyle = '#ff9a4e';
      ctx.beginPath(); ctx.arc(x, y, 2, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // thin fog breathing on the surface
    for (let i = 0; i < 4; i++) {
      const fx = ((i * 340 + t * 14) % 1500) - 120;
      const g = ctx.createRadialGradient(fx, hz + 20 + i * 26, 8, fx, hz + 20 + i * 26, 210);
      g.addColorStop(0, 'rgba(190,210,230,0.13)'); g.addColorStop(1, 'rgba(190,210,230,0)');
      ctx.fillStyle = g;
      ctx.fillRect(fx - 220, hz - 40 + i * 26, 440, 130);
    }
  } else {
    // fireflies + twinkling stars
    for (let i = 0; i < 30; i++) {
      const m = MOTES[i];
      const x = (m.seed * 4 + Math.sin(t * 0.6 + i * 2.4) * 46 + W) % W;
      const y = 130 + m.lane * 220 + Math.cos(t + i) * 13;
      ctx.globalAlpha = 0.3 + 0.65 * Math.abs(Math.sin(t * 1.6 + i * 1.9));
      ctx.fillStyle = '#ffe98a';
      ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255,250,235,0.9)';
    for (let i = 30; i < 56; i++) {
      const x = (i * 173) % W, y = (i * 67) % 150;
      ctx.globalAlpha = 0.25 + 0.6 * Math.abs(Math.sin(t * 0.8 + i));
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
}

// Light on the water: sun path in the shallows, ember shimmer in the
// deep, the moon's glitter column at the pier.
function drawWaterLight(ctx, w, spot) {
  const t = w.time, hz = spot.scene.horizon, s = spot.scene.sun;
  if (spot.id === 'shallows') {
    ctx.fillStyle = 'rgba(255,226,160,0.08)';
    for (let i = 0; i < 5; i++) {
      const x = 460 + i * 170 + Math.sin(t * 0.4 + i) * 14;
      ctx.beginPath();
      ctx.moveTo(x, hz); ctx.lineTo(x + 54, hz); ctx.lineTo(x + 150, H); ctx.lineTo(x + 40, H);
      ctx.closePath(); ctx.fill();
    }
  }
  const col = spot.id === 'pier' ? '240,238,255' : spot.id === 'deep' ? '255,160,90' : '255,214,140';
  const rows = spot.id === 'deep' ? 12 : 22;
  for (let i = 0; i < rows; i++) {
    const y = hz + 12 + i * ((H - hz - 30) / rows);
    const spread = 16 + i * 5;
    const x = s.x + Math.sin(t * 1.5 + i * 1.7) * (9 + i * 1.5);
    ctx.fillStyle = `rgba(${col},${Math.max(0.03, 0.34 - i * 0.013)})`;
    ctx.fillRect(x - spread / 2, y, spread * (0.5 + 0.5 * Math.abs(Math.sin(i * 2.3 + t))), 3);
  }
  // surface wave line, tinted by the hour
  ctx.strokeStyle = spot.id === 'shallows' ? 'rgba(255,244,210,0.85)'
    : spot.id === 'deep' ? 'rgba(255,190,150,0.5)' : 'rgba(225,230,255,0.7)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 16) {
    const y = hz + Math.sin(x * 0.02 + t * 2.2) * 2.6 + Math.sin(x * 0.005 - t) * 1.8;
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  // bubbles rising through the fishable water
  const [lo, hi] = spot.scene.swim;
  ctx.strokeStyle = 'rgba(215,242,255,0.5)'; ctx.lineWidth = 1.4;
  for (let i = 0; i < 16; i++) {
    const x = lo + ((i * 197) % Math.max(60, hi - lo)) + Math.sin(t + i) * 6;
    const y = H - ((t * (15 + (i % 5) * 6) + i * 89) % Math.max(80, H - hz - 60));
    if (y > hz + 16) { ctx.beginPath(); ctx.arc(x, y, 2 + (i % 3), 0, 7); ctx.stroke(); }
  }
}

// Foreground framing: reed curtain (shallows), lantern string (pier).
// The deep's foreground rocks are static; its brazier is drawn with props.
function drawForeground(ctx, w, spot) {
  const t = w.time, hz = spot.scene.horizon;
  if (spot.id === 'shallows') {
    ctx.lineCap = 'round';
    for (let i = 0; i < 30; i++) {
      const edge = i < 8 ? 8 + i * 22 : i > 21 ? 1060 + (i - 22) * 27 : 380 + (i - 8) * 52;
      const h = 96 + ((i * 53) % 96);
      const sway = Math.sin(t * 1.25 + i * 1.3) * 8;
      ctx.strokeStyle = i % 3 ? 'rgba(44,104,60,0.92)' : 'rgba(66,138,74,0.92)';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(edge, H + 6);
      ctx.quadraticCurveTo(edge + sway * 0.5, H - h * 0.55, edge + sway, H - h);
      ctx.stroke();
      if (i % 3 === 0) { ctx.fillStyle = '#7a5230'; ctx.fillRect(edge + sway - 3.5, H - h - 16, 7, 21); }
    }
  } else if (spot.id === 'pier') {
    // lantern string sagging over the deck, swaying gently
    const x0 = 190, x1 = 668, yTop = 268;
    ctx.strokeStyle = 'rgba(16,14,36,0.92)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(x0, yTop);
    ctx.quadraticCurveTo((x0 + x1) / 2, yTop + 78, x1, yTop - 26); ctx.stroke();
    ctx.fillStyle = '#241f3d';
    ctx.fillRect(x0 - 4, yTop, 8, 196);
    ctx.fillRect(x1 - 4, yTop - 26, 8, 124);
    for (let i = 0; i < 9; i++) {
      const f = (i + 0.5) / 9;
      const lx = lerp(x0, x1, f);
      const ly = lerp(yTop, yTop - 26, f) + 2 * f * (1 - f) * 78 + 17 + Math.sin(t * 1.7 + i * 1.3) * 2.4;
      glowDisc(ctx, lx, ly, 32, 'rgba(255,220,150,0.7)', 'rgba(255,200,120,0)');
      ctx.fillStyle = i % 2 ? '#f2a65a' : '#f6d8a8';
      ctx.beginPath(); ctx.ellipse(lx, ly, 8.5, 11, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(90,50,20,0.65)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.ellipse(lx, ly, 4.5, 11, 0, 0, 7); ctx.stroke();
      ctx.fillStyle = '#3a2a20'; ctx.fillRect(lx - 4, ly - 14, 8, 3.4);
    }
    // near rail posts, bottom edge — you are ON the pier
    ctx.fillStyle = 'rgba(24,20,44,0.92)';
    for (const px of [40, 300, 560, 820, 1080]) ctx.fillRect(px, H - 64, 12, 64);
    ctx.fillRect(0, H - 58, W, 7);
  }
}

// Props that belong beside the angler: tackle box, creel basket with
// the day's fish piling up, and each place's own light source.
function drawProps(ctx, w, spot) {
  const t = w.time, sc = spot.scene;
  const dir = sc.dir, ax = sc.anglerX, gy = sc.groundY;
  const behind = ax - dir * 86;
  // tackle box
  ctx.fillStyle = '#7a4a2e'; rr(ctx, behind - 26, gy - 29, 52, 29, 5); ctx.fill();
  ctx.fillStyle = '#96603c'; rr(ctx, behind - 26, gy - 29, 52, 10, 5); ctx.fill();
  ctx.strokeStyle = '#54341e'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(behind, gy - 29, 13, Math.PI, 0); ctx.stroke();
  // creel basket
  const bx = ax + dir * 62;
  ctx.fillStyle = '#8a6a42';
  ctx.beginPath();
  ctx.moveTo(bx - 28, gy); ctx.lineTo(bx - 20, gy - 32); ctx.lineTo(bx + 20, gy - 32); ctx.lineTo(bx + 28, gy);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(70,50,26,0.7)'; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.moveTo(bx - 24 + i * 3, gy - 10 - i * 9); ctx.lineTo(bx + 24 - i * 3, gy - 10 - i * 9); ctx.stroke();
  }
  const inCreel = Math.min(w.creel.length, 6);
  for (let i = 0; i < inCreel; i++) {
    const c = w.creel[w.creel.length - 1 - i];
    drawFish(ctx, c.species, bx - 12 + (i % 3) * 13, gy - 36 - Math.floor(i / 3) * 9, 0.34, i % 2 ? -1 : 1, t * 3 + i * 2);
  }
  if (spot.id === 'deep') {
    // the brazier: this place's only warm light, beside the angler
    const fx = ax - 76, fy = gy;
    ctx.fillStyle = '#2c2018';
    ctx.fillRect(fx - 3, fy - 34, 6, 34);
    ctx.beginPath();
    ctx.moveTo(fx - 19, fy - 34); ctx.lineTo(fx + 19, fy - 34);
    ctx.lineTo(fx + 11, fy - 19); ctx.lineTo(fx - 11, fy - 19);
    ctx.closePath(); ctx.fill();
    const flick = 0.82 + Math.sin(t * 13) * 0.13 + Math.sin(t * 29) * 0.07;
    glowDisc(ctx, fx, fy - 46, 130, `rgba(255,190,110,${0.75 * flick})`, 'rgba(255,140,70,0)');
    ctx.fillStyle = '#ffb45e';
    ctx.beginPath(); ctx.ellipse(fx, fy - 42, 9 * flick, 15 * flick, Math.sin(t * 9) * 0.16, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff0c4';
    ctx.beginPath(); ctx.ellipse(fx, fy - 38, 4.4, 8 * flick, 0, 0, 7); ctx.fill();
    // warm pool on the cliff face and the black water below
    glowDisc(ctx, fx - 40, sc.horizon + 60, 170, `rgba(255,170,100,${0.3 * flick})`, 'rgba(255,150,80,0)');
  } else if (spot.id === 'shallows') {
    // rowboat resting in the reeds, right of the mud bank
    const bx2 = 430, by = sc.horizon + 16 + Math.sin(t * 1.6) * 3;
    ctx.save(); ctx.translate(bx2, by); ctx.rotate(Math.sin(t * 1.6 + 0.6) * 0.03);
    ctx.fillStyle = '#6e4630';
    ctx.beginPath(); ctx.moveTo(-58, -8); ctx.lineTo(58, -8); ctx.lineTo(40, 17); ctx.lineTo(-40, 17); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8a5c3e'; ctx.fillRect(-58, -13, 116, 7);
    ctx.fillStyle = '#54341e'; ctx.fillRect(-30, -6, 60, 5);
    ctx.strokeStyle = '#7a5638'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(28, -8); ctx.lineTo(66, 14); ctx.stroke();
    ctx.restore();
  } else {
    // a lantern on the pier end post, next to the angler
    const lx = ax + 84, ly = gy - 96;
    ctx.fillStyle = '#241f3d'; ctx.fillRect(lx - 4, ly, 8, 96);
    const flick = 0.88 + Math.sin(t * 11) * 0.07;
    glowDisc(ctx, lx, ly - 12, 74, `rgba(255,214,150,${0.8 * flick})`, 'rgba(255,200,120,0)');
    ctx.fillStyle = '#2c2018'; rr(ctx, lx - 10, ly - 26, 20, 27, 4); ctx.fill();
    ctx.fillStyle = '#ffd98c'; rr(ctx, lx - 6, ly - 22, 12, 19, 3); ctx.fill();
  }
}

// The angler, drawn facing the cast direction of the place. Feet at
// (ax, gy); hand and rod tip come from the scene frame so the drawn
// rod, the cast origin and the line always agree.
function drawAngler(ctx, w, spot) {
  const t = w.time, sc = spot.scene;
  const ax = sc.anglerX, gy = sc.groundY, dir = sc.dir;
  const breathe = Math.sin(t * 2) * 1.6;
  const lean = w.phase === 'fight' ? -w.rodBend * 7 : w.phase === 'charge' ? -w.charge * 6 : 0;
  ctx.save();
  ctx.translate(ax, gy); ctx.scale(dir, 1);
  // legs + boots
  ctx.strokeStyle = '#33465e'; ctx.lineWidth = 11; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -52); ctx.lineTo(-13, -4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4, -52); ctx.lineTo(17, -4); ctx.stroke();
  ctx.fillStyle = '#26313d';
  ctx.fillRect(-24, -8, 19, 8); ctx.fillRect(8, -8, 19, 8);
  // torso: mustard sweater + teal vest
  ctx.fillStyle = '#d9903a';
  rr(ctx, -17 + lean * 0.4, -104 + breathe * 0.4, 36, 56, 12); ctx.fill();
  ctx.fillStyle = '#2e6e6a';
  rr(ctx, -17 + lean * 0.4, -104 + breathe * 0.4, 15, 56, 8); ctx.fill();
  rr(ctx, 5 + lean * 0.4, -104 + breathe * 0.4, 14, 56, 8); ctx.fill();
  ctx.fillStyle = '#245652';
  ctx.fillRect(-14 + lean * 0.4, -72, 11, 13); ctx.fillRect(8 + lean * 0.4, -72, 11, 13);
  // head, beard, hat
  const hx = 2 + lean, hy = -122 + breathe * 0.4;
  ctx.fillStyle = '#e8b08a'; ctx.beginPath(); ctx.arc(hx, hy, 15, 0, 7); ctx.fill();
  ctx.fillStyle = '#7a4a2e';
  ctx.beginPath(); ctx.arc(hx + 3, hy + 8, 11, 0.15, Math.PI - 0.4); ctx.fill();
  ctx.fillStyle = '#12222e'; ctx.beginPath(); ctx.arc(hx + 8, hy - 2, 2.1, 0, 7); ctx.fill();
  ctx.fillStyle = '#b5563c';
  ctx.beginPath(); ctx.ellipse(hx, hy - 11, 23, 6, -0.06, 0, 7); ctx.fill();
  rr(ctx, hx - 13, hy - 26, 27, 16, 6); ctx.fill();
  ctx.fillStyle = '#8f4230'; ctx.fillRect(hx - 13, hy - 15, 27, 5);
  // arms to the rod hand
  const hand = { x: sc.hand[0], y: sc.hand[1] };
  ctx.strokeStyle = '#d9903a'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(10 + lean, -94); ctx.quadraticCurveTo(26, -72, hand.x + 12, hand.y + 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-8 + lean, -92); ctx.quadraticCurveTo(8, -64, hand.x - 4, hand.y + 10); ctx.stroke();
  ctx.fillStyle = '#e8b08a';
  ctx.beginPath(); ctx.arc(hand.x + 12, hand.y + 4, 6, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(hand.x - 4, hand.y + 10, 6, 0, 7); ctx.fill();
  // rod, curved by bend, with guides and reel
  const tipLocal = {
    x: sc.tip[0] - w.rodBend * 22,
    y: sc.tip[1] - w.charge * 16 + w.rodBend * 38,
  };
  const midX = lerp(hand.x, tipLocal.x, 0.55) + w.rodBend * 30;
  const midY = lerp(hand.y, tipLocal.y, 0.55) - 26 + w.rodBend * 34;
  ctx.strokeStyle = w.rodTier >= 2 ? '#3c4656' : '#7a4a2e'; ctx.lineWidth = 4.6;
  ctx.beginPath(); ctx.moveTo(hand.x - 14, hand.y + 16);
  ctx.quadraticCurveTo(midX, midY, tipLocal.x, tipLocal.y); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,230,190,0.8)'; ctx.lineWidth = 1.6;
  for (const f of [0.45, 0.68, 0.88]) {
    const gx = (1 - f) * (1 - f) * (hand.x - 14) + 2 * (1 - f) * f * midX + f * f * tipLocal.x;
    const gy2 = (1 - f) * (1 - f) * (hand.y + 16) + 2 * (1 - f) * f * midY + f * f * tipLocal.y;
    ctx.beginPath(); ctx.arc(gx, gy2 + 4, 3.4, 0, 7); ctx.stroke();
  }
  ctx.fillStyle = '#c8ccd4'; ctx.beginPath(); ctx.arc(hand.x + 2, hand.y + 14, 8, 0, 7); ctx.fill();
  ctx.fillStyle = '#5a6472'; ctx.beginPath(); ctx.arc(hand.x + 2, hand.y + 14, 4, 0, 7); ctx.fill();
  ctx.restore();
  return w.rodTip();
}

// The traveller: same angler, rod on the back, lantern swinging.
// Returns the lantern position (the iris centres on it).
export function drawWalker(ctx, w, x, groundY, dir = 1) {
  const t = w.time;
  const step = Math.sin(t * 11) * 9;
  const bob = Math.abs(Math.sin(t * 11)) * 3;
  ctx.save();
  ctx.translate(x, groundY - bob); ctx.scale(dir, 1);
  // rod slung on the back
  ctx.strokeStyle = '#7a4a2e'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-16, -30); ctx.lineTo(-44, -128); ctx.stroke();
  // legs mid-stride
  ctx.strokeStyle = '#33465e'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(0, -50); ctx.lineTo(step, -3); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(2, -50); ctx.lineTo(-step, -3); ctx.stroke();
  ctx.fillStyle = '#26313d';
  ctx.fillRect(step - 8, -7, 18, 7); ctx.fillRect(-step - 10, -7, 18, 7);
  // torso + head + hat
  ctx.fillStyle = '#d9903a'; rr(ctx, -16, -102, 34, 54, 12); ctx.fill();
  ctx.fillStyle = '#2e6e6a'; rr(ctx, -16, -102, 14, 54, 8); ctx.fill();
  ctx.fillStyle = '#e8b08a'; ctx.beginPath(); ctx.arc(3, -120, 14.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#7a4a2e';
  ctx.beginPath(); ctx.arc(6, -112, 10.5, 0.15, Math.PI - 0.4); ctx.fill();
  ctx.fillStyle = '#b5563c';
  ctx.beginPath(); ctx.ellipse(3, -130, 22, 5.6, -0.06, 0, 7); ctx.fill();
  rr(ctx, -10, -144, 26, 15, 6); ctx.fill();
  // arm swinging the lantern
  const swing = Math.sin(t * 5.5) * 0.38;
  const lx = 34 + swing * 24, ly = -56 + Math.abs(Math.cos(t * 5.5)) * 7;
  ctx.strokeStyle = '#d9903a'; ctx.lineWidth = 9.5;
  ctx.beginPath(); ctx.moveTo(10, -92); ctx.quadraticCurveTo(26, -74, lx - 2, ly - 16); ctx.stroke();
  ctx.strokeStyle = 'rgba(40,30,20,0.9)'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(lx - 2, ly - 16); ctx.lineTo(lx, ly - 9); ctx.stroke();
  glowDisc(ctx, lx, ly, 58, 'rgba(255,216,144,0.9)', 'rgba(255,180,90,0)');
  ctx.fillStyle = '#2c2018'; rr(ctx, lx - 8, ly - 11, 16, 22, 3.5); ctx.fill();
  ctx.fillStyle = '#ffd98c'; rr(ctx, lx - 4.5, ly - 7.5, 9, 15, 2.5); ctx.fill();
  ctx.restore();
  return { x: x + dir * (34 + Math.sin(t * 5.5) * 9), y: groundY - bob - 56 };
}

// Birds belong to the bright hours; the pier gets none.
function drawBirds(ctx, w, spot) {
  if (spot.id === 'pier') return;
  ctx.strokeStyle = spot.id === 'deep' ? 'rgba(16,22,40,0.9)' : 'rgba(60,50,60,0.8)';
  ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  for (const b of w.birds) {
    const y = Math.min(b.y, spot.scene.horizon - 60);
    const flap = Math.sin(b.ph) * 6;
    ctx.beginPath();
    ctx.moveTo(b.x - 11, y + flap); ctx.quadraticCurveTo(b.x - 3, y - 4, b.x, y);
    ctx.quadraticCurveTo(b.x + 3, y - 4, b.x + 11, y + flap);
    ctx.stroke();
  }
}

function drawClouds(ctx, w, spot) {
  const t = w.time;
  const tint = spot.id === 'shallows' ? 'rgba(255,238,214,0.75)'
    : spot.id === 'deep' ? 'rgba(150,150,190,0.4)' : 'rgba(120,110,180,0.35)';
  ctx.fillStyle = tint;
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 263 + t * (5 + i * 1.7)) % 1420) - 90;
    const cy = 40 + (i * 41) % Math.max(50, spot.scene.horizon - 170);
    const s = 0.7 + (i % 3) * 0.35;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 74 * s, 15 * s, 0, 0, 7);
    ctx.ellipse(cx + 42 * s, cy + 5, 52 * s, 12 * s, 0, 0, 7);
    ctx.ellipse(cx - 48 * s, cy + 6, 46 * s, 11 * s, 0, 0, 7);
    ctx.fill();
  }
  if (w.weather.id === 'rain') {
    ctx.strokeStyle = 'rgba(200,225,245,0.4)'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 90; i++) {
      const x = (i * 149 + t * 260) % 1300, y = (i * 211 + t * 520) % H;
      ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 15);
    }
    ctx.stroke();
  }
}

// Draw one whole place. opts:
//   bgShift  — parallax offset for the static layer (travel exit)
//   walker   — {x, groundY, dir} to draw the traveller instead of the
//              fishing angler; null draws the angler with rod
//   swimmers — draw the shadow fish (off while the iris is closed)
// Returns the rod tip (fishing mode) for the line drawing.
export function drawPlace(ctx, w, spot, opts = {}) {
  const bgShift = opts.bgShift || 0;
  if (bgShift) {
    // The path ahead: dusk-dark ground the traveller walks into while
    // the place slides away behind them.
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#141c30'); g.addColorStop(1, '#0a101e');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  ctx.save();
  if (bgShift) ctx.translate(bgShift, 0);
  ctx.drawImage(staticLayer(spot), 0, 0);
  ctx.restore();
  ctx.save();
  if (bgShift) ctx.translate(bgShift * 0.55, 0);
  drawClouds(ctx, w, spot);
  drawBirds(ctx, w, spot);
  ctx.restore();
  drawWaterLight(ctx, w, spot);
  if (opts.swimmers !== false) {
    const style = spot.scene.silhouette;
    for (const s of w.swimmers) {
      const depthFade = clamp(1.15 - (s.y - spot.scene.horizon) / 560, 0.45, 0.9);
      if (s.state === 'approach') {
        ctx.fillStyle = 'rgba(255,220,150,0.13)';
        ctx.beginPath(); ctx.arc(s.x, s.y, 52 * s.scale, 0, 7); ctx.fill();
      }
      drawSilhouette(ctx, s.x, s.y, s.scale, s.dir, s.ph, depthFade, style);
    }
  }
  drawPlaceDetail(ctx, w, spot);
  let tip = null;
  if (opts.walker) {
    drawWalker(ctx, w, opts.walker.x, opts.walker.groundY, opts.walker.dir || 1);
  } else {
    drawProps(ctx, w, spot);
    tip = drawAngler(ctx, w, spot);
  }
  drawMotes(ctx, w, spot);
  drawForeground(ctx, w, spot);
  drawForegroundLayer(ctx, w, spot);
  return tip;
}

// Lantern iris: black closes in a circle centred on the lantern.
// radius 0 = fully dark; large = fully open.
export function drawIris(ctx, cx, cy, radius) {
  if (radius > 1100) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.arc(cx, cy, Math.max(0.1, radius), 0, Math.PI * 2, true);
  ctx.fillStyle = '#060a14';
  ctx.fill('evenodd');
  // warm rim where the lantern light dies
  if (radius > 4 && radius < 1000) {
    ctx.strokeStyle = 'rgba(255,200,130,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

// ---------- living detail layer ----------
// Small animated touches that belong to one place only. Drawn per
// frame over the cached static layer; every position is derived from
// the place's scene frame so nothing drifts into another place's water.

function lilyPad(ctx, x, y, r, t, seed) {
  const bob = Math.sin(t * 1.1 + seed * 2.7) * 1.6;
  ctx.fillStyle = 'rgba(46,110,64,0.92)';
  ctx.beginPath();
  ctx.ellipse(x, y + bob, r, r * 0.34, 0, 0.35, Math.PI * 2 - 0.35);
  ctx.lineTo(x, y + bob);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(120,190,120,0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(x, y + bob, r * 0.72, r * 0.23, 0, 0.5, Math.PI * 1.7);
  ctx.stroke();
  if (seed % 3 === 0) {
    // one pale flower per third pad, petals opening with the light
    const fx = x + r * 0.3, fy = y + bob - 4;
    ctx.fillStyle = '#ffd9e8';
    for (let p = 0; p < 5; p++) {
      const a = -Math.PI / 2 + (p - 2) * 0.55;
      ctx.beginPath();
      ctx.ellipse(fx + Math.cos(a) * 5, fy + Math.sin(a) * 3.4, 5.4, 3.2, a, 0, 7);
      ctx.fill();
    }
    ctx.fillStyle = '#ffc95c';
    ctx.beginPath(); ctx.arc(fx, fy, 2.6, 0, 7); ctx.fill();
  }
}

function weedStrand(ctx, x, baseY, h, t, seed) {
  const sway = Math.sin(t * 0.9 + seed * 1.9) * 7;
  ctx.strokeStyle = 'rgba(34,96,58,0.75)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.quadraticCurveTo(x + sway * 0.4, baseY - h * 0.55, x + sway, baseY - h);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(70,150,84,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 5, baseY);
  ctx.quadraticCurveTo(x + 5 - sway * 0.3, baseY - h * 0.5, x + 5 - sway * 0.7, baseY - h * 0.82);
  ctx.stroke();
}

function shallowsDetail(ctx, w, spot) {
  const sc = spot.scene, t = w.time;
  // lily pads drifting in the bright water, clear of the cast lane
  const pads = [[430, 512, 34], [560, 586, 44], [760, 540, 30], [980, 606, 48], [1140, 528, 36], [660, 656, 52]];
  pads.forEach(([x, y, r], i) => lilyPad(ctx, x, y, r, t, i + 1));
  // weed beds the fish shadows slide through
  for (let i = 0; i < 12; i++) {
    const x = 390 + i * 74 + (i % 3) * 13;
    weedStrand(ctx, x, 712, 120 + (i % 4) * 34, t, i);
  }
  // sun glitter: short warm dashes under the big sun
  ctx.strokeStyle = 'rgba(255,214,140,0.5)';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const y = sc.horizon + 16 + i * 15;
    const spread = 26 + i * 9;
    const x = sc.sun.x + Math.sin(t * 1.7 + i * 2.3) * spread * 0.4;
    const len = 14 + (i % 4) * 7;
    ctx.globalAlpha = 0.5 - i * 0.022;
    ctx.beginPath(); ctx.moveTo(x - len / 2, y); ctx.lineTo(x + len / 2, y); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function mistBand(ctx, y, t, seed, alpha) {
  // a slow sheet of surface mist, edges feathered by overlapping discs
  for (let i = 0; i < 7; i++) {
    const x = ((i * 210 + seed * 130 + t * (6 + seed * 2)) % 1500) - 110;
    const g = ctx.createRadialGradient(x, y, 4, x, y, 150);
    g.addColorStop(0, `rgba(190,214,228,${alpha})`);
    g.addColorStop(1, 'rgba(190,214,228,0)');
    ctx.fillStyle = g;
    ctx.save();
    ctx.translate(x, y); ctx.scale(1, 0.16); ctx.translate(-x, -y);
    ctx.beginPath(); ctx.arc(x, y, 150, 0, 7); ctx.fill();
    ctx.restore();
  }
}

function deepDetail(ctx, w, spot) {
  const sc = spot.scene, t = w.time;
  // mist crawling over the black water, two sheets at two speeds
  mistBand(ctx, sc.horizon + 26, t, 1, 0.13);
  mistBand(ctx, sc.horizon + 96, t, 3, 0.09);
  // ember reflections: the brazier's light broken on the surface
  const bx = sc.anglerX - 76;
  for (let i = 0; i < 14; i++) {
    const y = sc.horizon + 14 + i * 17;
    const flick = 0.55 + 0.45 * Math.sin(t * 6.3 + i * 1.7);
    const x = bx - 30 - i * 7 + Math.sin(t * 2.1 + i) * 9;
    const len = 10 + (i % 3) * 8;
    ctx.strokeStyle = `rgba(255,${150 + (i % 3) * 22},70,${0.34 * flick})`;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - len / 2, y); ctx.lineTo(x + len / 2, y); ctx.stroke();
  }
  // strata cracks down the cliff face, catching a little firelight
  ctx.strokeStyle = 'rgba(255,180,110,0.16)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const x = 1010 + i * 44;
    ctx.beginPath();
    ctx.moveTo(x, sc.groundY + 30 + (i % 3) * 26);
    ctx.lineTo(x + 14, sc.groundY + 130 + (i % 2) * 40);
    ctx.lineTo(x + 4, sc.groundY + 250 + (i % 3) * 30);
    ctx.stroke();
  }
  // cold drips falling from the ledge into the deep
  ctx.fillStyle = 'rgba(200,228,242,0.75)';
  for (let i = 0; i < 4; i++) {
    const cycle = (t * 0.55 + i * 0.27) % 1;
    const x = 952 + i * 26;
    const y = sc.groundY + 12 + cycle * cycle * 190;
    ctx.globalAlpha = 1 - cycle * 0.7;
    ctx.beginPath(); ctx.ellipse(x, y, 1.8, 3.6, 0, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function distantBoat(ctx, x, y, t) {
  const bob = Math.sin(t * 0.8) * 2.2;
  const tilt = Math.sin(t * 0.62) * 0.02;
  ctx.save();
  ctx.translate(x, y + bob); ctx.rotate(tilt);
  ctx.fillStyle = 'rgba(24,22,54,0.92)';
  ctx.beginPath();
  ctx.moveTo(-46, 0); ctx.lineTo(46, 0); ctx.lineTo(32, 13); ctx.lineTo(-30, 13);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(-2, -44, 3.4, 44);
  ctx.beginPath();
  ctx.moveTo(2, -42); ctx.lineTo(2, -4); ctx.lineTo(30, -4);
  ctx.closePath();
  ctx.fillStyle = 'rgba(216,220,242,0.5)';
  ctx.fill();
  // its own little lantern, doubled in the mirror water
  const flick = 0.7 + 0.3 * Math.sin(t * 5.1);
  ctx.fillStyle = `rgba(255,201,92,${0.9 * flick})`;
  ctx.beginPath(); ctx.arc(-34, -12, 3.2, 0, 7); ctx.fill();
  ctx.fillStyle = `rgba(255,201,92,${0.3 * flick})`;
  ctx.beginPath(); ctx.ellipse(-34, 22, 3, 9, 0, 0, 7); ctx.fill();
  ctx.restore();
}

function pierDetail(ctx, w, spot) {
  const sc = spot.scene, t = w.time;
  distantBoat(ctx, 300, sc.horizon - 6, t);
  // moon glitter: a shimmering column under the moon, widening down
  ctx.lineCap = 'round';
  for (let i = 0; i < 22; i++) {
    const y = sc.horizon + 12 + i * 14;
    const spread = 12 + i * 5.2;
    const x = sc.sun.x + Math.sin(t * 1.9 + i * 2.6) * spread * 0.45;
    const len = 12 + (i % 5) * 6 + i * 0.7;
    ctx.strokeStyle = `rgba(232,238,255,${0.42 - i * 0.014})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(x - len / 2, y); ctx.lineTo(x + len / 2, y); ctx.stroke();
  }
  // lantern reflections trembling under the string lights
  for (let i = 0; i < 6; i++) {
    const lx = 210 + i * 74;
    const flick = 0.6 + 0.4 * Math.sin(t * 4.4 + i * 1.9);
    ctx.strokeStyle = `rgba(255,201,110,${0.3 * flick})`;
    ctx.lineWidth = 3;
    for (let j = 0; j < 4; j++) {
      const y = sc.horizon + 44 + j * 26 + i * 3;
      const len = 16 - j * 3;
      const x = lx + Math.sin(t * 2.3 + i + j) * 4;
      ctx.beginPath(); ctx.moveTo(x - len / 2, y); ctx.lineTo(x + len / 2, y); ctx.stroke();
    }
  }
  // stars doubled in the mirror-calm water, faint and still
  ctx.fillStyle = 'rgba(230,236,255,0.5)';
  for (let i = 0; i < 26; i++) {
    const x = 90 + ((i * 173) % 1120);
    const y = sc.horizon + 30 + ((i * 97) % 270);
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.9 + i * 1.7));
    ctx.globalAlpha = 0.5 * tw;
    ctx.beginPath(); ctx.arc(x, y, 1.5, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPlaceDetail(ctx, w, spot) {
  if (spot.id === 'shallows') shallowsDetail(ctx, w, spot);
  else if (spot.id === 'deep') deepDetail(ctx, w, spot);
  else pierDetail(ctx, w, spot);
}

// ---------- foreground silhouettes ----------
// The nearest layer: dark shapes at the very front of the frame that
// give each place its depth. Shallows gets a swaying reed curtain,
// the deep gets wet foreground boulders, the pier gets its rail and
// posts passing close to the camera. All three are drawn last, over
// the angler, so the eye reads three distinct depths of field.

function reedBlade(ctx, x, baseY, h, lean, t, seed, dark) {
  const sway = Math.sin(t * 1.15 + seed * 2.1) * 9;
  ctx.strokeStyle = dark ? 'rgba(18,52,34,0.96)' : 'rgba(30,86,48,0.92)';
  ctx.lineWidth = dark ? 7 : 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.quadraticCurveTo(
    x + lean * 0.4 + sway * 0.4, baseY - h * 0.55,
    x + lean + sway, baseY - h,
  );
  ctx.stroke();
  if (seed % 4 === 0) {
    // cattail head nodding at the tip
    const hx = x + lean + sway, hy = baseY - h;
    ctx.fillStyle = 'rgba(96,58,30,0.95)';
    ctx.beginPath();
    ctx.ellipse(hx, hy + 14, 5.5, 17, lean * 0.004, 0, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(150,116,66,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(hx, hy - 4); ctx.lineTo(hx + sway * 0.2, hy - 20);
    ctx.stroke();
  }
}

function shallowsForeground(ctx, w) {
  const t = w.time;
  // left curtain, tallest at the frame edge, thinning toward the bank
  for (let i = 0; i < 9; i++) {
    const x = 6 + i * 26;
    const h = 300 - i * 17 + (i % 3) * 22;
    reedBlade(ctx, x, H + 6, h, 26 - i * 3, t, i, i % 2 === 0);
  }
  // right curtain answering it, a little lower so the sun stays clear
  for (let i = 0; i < 8; i++) {
    const x = W - 8 - i * 27;
    const h = 238 - i * 15 + (i % 3) * 18;
    reedBlade(ctx, x, H + 6, h, -24 + i * 3, t, i + 20, i % 2 === 1);
  }
  // seed heads drifting off the reeds on the warm wind
  ctx.fillStyle = 'rgba(255,240,205,0.85)';
  for (let i = 0; i < 12; i++) {
    const cycle = (t * 0.05 + i * 0.083) % 1;
    const x = 60 + cycle * 1050;
    const y = 470 + Math.sin(t * 1.3 + i * 2.4) * 26 - cycle * 90;
    ctx.globalAlpha = Math.sin(cycle * Math.PI) * 0.8;
    ctx.beginPath(); ctx.arc(x, y, 2.1, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,240,205,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 7, y + 5); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function boulder(ctx, cx, baseY, r, seed) {
  // wet rock: dark mass, one firelit rim, a pale waterline shine
  ctx.fillStyle = 'rgba(13,22,36,0.97)';
  ctx.beginPath();
  ctx.moveTo(cx - r, baseY);
  ctx.quadraticCurveTo(cx - r * 0.92, baseY - r * 0.72, cx - r * 0.34, baseY - r * 0.94);
  ctx.quadraticCurveTo(cx + r * 0.3, baseY - r * 1.08, cx + r * 0.78, baseY - r * 0.62);
  ctx.quadraticCurveTo(cx + r * 1.02, baseY - r * 0.3, cx + r, baseY);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,170,95,0.34)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx + r * 0.3, baseY - r * 1.02);
  ctx.quadraticCurveTo(cx + r * 0.78, baseY - r * 0.62, cx + r * 0.98, baseY - r * 0.28);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(170,205,226,0.4)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(cx, baseY - 3, r * 0.94, r * 0.13, 0, 0.15, Math.PI - 0.15);
  ctx.stroke();
  if (seed % 2 === 0) {
    // a cap of dark pine needles settled on top
    ctx.fillStyle = 'rgba(16,42,36,0.9)';
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.12, baseY - r * 0.96, r * 0.42, r * 0.13, -0.08, 0, 7);
    ctx.fill();
  }
}

function deepForeground(ctx, w) {
  const t = w.time;
  boulder(ctx, 66, H + 14, 132, 0);
  boulder(ctx, 196, H + 20, 88, 1);
  boulder(ctx, W - 40, H + 16, 112, 2);
  // foam worrying at the rocks, breathing in and out
  ctx.strokeStyle = 'rgba(205,232,244,0.55)';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  const foamAt = [[66, 118], [196, 80], [W - 40, 102]];
  foamAt.forEach(([cx, r], i) => {
    const breathe = 1 + Math.sin(t * 0.9 + i * 2.2) * 0.07;
    ctx.globalAlpha = 0.4 + 0.3 * Math.sin(t * 0.9 + i * 2.2);
    ctx.beginPath();
    ctx.ellipse(cx, H - 6, r * breathe, 13 * breathe, 0, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
  });
  ctx.globalAlpha = 1;
  // pine branch intruding from the top-left, needles against the slit sky
  ctx.strokeStyle = 'rgba(10,24,30,0.97)';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-8, 66);
  ctx.quadraticCurveTo(120, 92, 238, 74);
  ctx.stroke();
  for (let i = 0; i < 11; i++) {
    const x = 18 + i * 21;
    const y = 74 + Math.sin(i * 0.7) * 9;
    const drop = 30 + (i % 4) * 9 + Math.sin(t * 1.4 + i) * 2;
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 7, y + drop * 0.6, x + 3, y + drop);
    ctx.stroke();
  }
}

function pierForeground(ctx, w) {
  const t = w.time;
  // the near rail: two posts and a handrail crossing the bottom frame
  ctx.fillStyle = 'rgba(22,18,44,0.96)';
  ctx.fillRect(-6, H - 74, W + 12, 13);
  ctx.fillRect(-6, H - 34, W + 12, 9);
  for (let i = 0; i < 7; i++) {
    const x = 58 + i * 196;
    ctx.fillRect(x, H - 108, 17, 112);
    ctx.beginPath();
    ctx.ellipse(x + 8.5, H - 108, 13, 6, 0, 0, 7);
    ctx.fill();
  }
  // moonlight catching the top edge of the rail
  ctx.fillStyle = 'rgba(216,224,250,0.4)';
  ctx.fillRect(-6, H - 76, W + 12, 2.6);
  // a mooring rope sagging between two posts, swaying almost not at all
  const sway = Math.sin(t * 0.7) * 2.4;
  ctx.strokeStyle = 'rgba(30,26,56,0.95)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(254, H - 96);
  ctx.quadraticCurveTo(352, H - 58 + sway, 450, H - 96);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(190,180,220,0.35)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(254, H - 99);
  ctx.quadraticCurveTo(352, H - 61 + sway, 450, H - 99);
  ctx.stroke();
  // gull asleep on the nearest post, head tucked, breathing slowly
  const gx = 1046, gy = H - 108;
  const breathe = Math.sin(t * 1.1) * 1.1;
  ctx.fillStyle = 'rgba(26,24,52,0.97)';
  ctx.beginPath();
  ctx.ellipse(gx, gy - 13 + breathe * 0.3, 21, 12.5 + breathe * 0.4, -0.12, 0, 7);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(gx + 15, gy - 19 + breathe * 0.3, 8, 0, 7);
  ctx.fill();
  ctx.fillStyle = 'rgba(216,224,250,0.55)';
  ctx.beginPath();
  ctx.ellipse(gx - 3, gy - 17 + breathe * 0.3, 12, 5.4, -0.3, 0, 7);
  ctx.fill();
}

function drawForegroundLayer(ctx, w, spot) {
  if (spot.id === 'shallows') shallowsForeground(ctx, w);
  else if (spot.id === 'deep') deepForeground(ctx, w);
  else pierForeground(ctx, w);
}

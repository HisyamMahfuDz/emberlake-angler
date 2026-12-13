// Emberlake Angler — all drawing: layered sunset lake (sky, mountains, pines,
// cabin, dock, angler), visible underwater world, species-shaped fish, the
// line under tension, HUD (coins, creel count, quest, weather, spots),
// shop/log panels, catch card and day summary. One persistent canvas;
// layers are never rebuilt per action, fades run only on screen change.
import { BAITS, LINES, PHASE, RODS, SPECIES, SPOTS, VERSION, VIEW, clamp, easeOutBack, easeOutCubic, lerp } from './config.js?v=2';
import { collectionLine, dayJournal, firstCastLine, journalLine, luckWord, placeNote, shadowLine, speciesNote, weatherNote } from './journal.js?v=2';

// v1.1: place palettes cross-fade while walking; underwater fish are
// silhouettes until the reveal; a path map replaces the old spot tabs.
function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mixHex(a, b, t) {
  if (!a) return b; if (!b || t <= 0) return a; if (t >= 1) return b;
  const A = hexRgb(a), B = hexRgb(b);
  return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], t))).join(',')})`;
}
function paletteAt(w) {
  const { a, b, t } = w.paletteMix();
  const mixArr = (key) => a[key].map((c, i) => mixHex(c, b[key][i], t));
  return {
    sky: mixArr('sky'), water: mixArr('water'),
    shore: mixHex(a.shore, b.shore, t), pine: mixHex(a.pine, b.pine, t),
    pine2: mixHex(a.pine2, b.pine2, t), sun: mixHex(a.sun, b.sun, t),
    sunY: lerp(a.sunY, b.sunY, t),
    moon: t > 0.5 ? b.moon : a.moon, fireflies: t > 0.5 ? b.fireflies : a.fireflies,
    embers: t > 0.5 ? b.embers : a.embers, cliff: t > 0.5 ? b.cliff : a.cliff,
    reeds: t > 0.5 ? b.reeds : a.reeds,
  };
}
// A hidden fish: dark body, wagging tail, no colours, no name. Size and
// movement are the only clues before it is landed.
export function drawSilhouette(ctx, x, y, scale, dir, ph, alpha = 0.82) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(dir * scale, scale);
  ctx.globalAlpha = alpha;
  const wag = Math.sin(ph) * 0.34, L = 54, H = 21;
  ctx.fillStyle = '#0d2233';
  ctx.beginPath();
  ctx.moveTo(-L * 0.72, 0);
  ctx.lineTo(-L * 1.18, -H * 0.95 + wag * 16);
  ctx.lineTo(-L * 1.05, wag * 10);
  ctx.lineTo(-L * 1.18, H * 0.95 + wag * 16);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(L * 0.85, 0);
  ctx.quadraticCurveTo(L * 0.35, -H * 1.05, -L * 0.35, -H * 0.72);
  ctx.quadraticCurveTo(-L * 0.85, -H * 0.25, -L * 0.8, 0);
  ctx.quadraticCurveTo(-L * 0.85, H * 0.25, -L * 0.35, H * 0.72);
  ctx.quadraticCurveTo(L * 0.35, H * 1.05, L * 0.85, 0);
  ctx.fill();
  ctx.beginPath(); ctx.moveTo(-6, -H * 0.8); ctx.quadraticCurveTo(8, -H * 1.55, 20, -H * 0.78); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(190,225,245,0.5)';
  ctx.beginPath(); ctx.arc(L * 0.6, -4, 2.6, 0, 7); ctx.fill();
  ctx.restore();
}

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

// A fish that looks like its species: body, wagging tail, fin, eye, pattern.
export function drawFish(ctx, sp, x, y, scale, dir, ph, alpha = 1) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(dir * scale, scale);
  ctx.globalAlpha = alpha;
  const wag = Math.sin(ph) * 0.32;
  const L = 54, H = 21;
  // tail
  ctx.fillStyle = sp.fin;
  ctx.beginPath();
  ctx.moveTo(-L * 0.72, 0);
  ctx.lineTo(-L * 1.18, -H * 0.95 + wag * 16);
  ctx.lineTo(-L * 1.05, wag * 10);
  ctx.lineTo(-L * 1.18, H * 0.95 + wag * 16);
  ctx.closePath(); ctx.fill();
  // body
  const grad = ctx.createLinearGradient(0, -H, 0, H);
  grad.addColorStop(0, sp.body); grad.addColorStop(0.62, sp.body); grad.addColorStop(1, sp.belly);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(L * 0.85, 0);
  ctx.quadraticCurveTo(L * 0.35, -H * 1.05, -L * 0.35, -H * 0.72);
  ctx.quadraticCurveTo(-L * 0.85, -H * 0.25, -L * 0.8, 0);
  ctx.quadraticCurveTo(-L * 0.85, H * 0.25, -L * 0.35, H * 0.72);
  ctx.quadraticCurveTo(L * 0.35, H * 1.05, L * 0.85, 0);
  ctx.fill();
  // dorsal + pectoral fins
  ctx.fillStyle = sp.fin;
  ctx.beginPath(); ctx.moveTo(-6, -H * 0.8); ctx.quadraticCurveTo(8, -H * 1.55, 20, -H * 0.78); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(14, H * 0.35); ctx.quadraticCurveTo(2, H * 1.05, -8, H * 0.55); ctx.closePath(); ctx.fill();
  // patterns
  ctx.save();
  ctx.beginPath(); ctx.ellipse(0, 0, L * 0.82, H * 0.92, 0, 0, Math.PI * 2); ctx.clip();
  if (sp.pattern === 'bars') {
    ctx.fillStyle = 'rgba(70,35,18,0.5)';
    for (let i = -2; i < 3; i++) ctx.fillRect(i * 17 - 4, -H, 8, H * 2);
  } else if (sp.pattern === 'stripe') {
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(-L, -3, L * 2, 6);
    ctx.fillStyle = 'rgba(40,60,80,0.35)'; ctx.fillRect(-L, 4, L * 2, 3);
  } else if (sp.pattern === 'spots') {
    ctx.fillStyle = 'rgba(30,50,40,0.55)';
    for (let i = 0; i < 14; i++) { ctx.beginPath(); ctx.arc(-38 + (i * 37) % 78, -12 + (i * 23) % 24, 3.2, 0, 7); ctx.fill(); }
  } else if (sp.pattern === 'scales') {
    ctx.strokeStyle = 'rgba(140,90,20,0.5)'; ctx.lineWidth = 1.6;
    for (let rI = -1; rI < 2; rI++) for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(-34 + i * 15 + (rI % 2) * 7, rI * 11, 8, 0.2, Math.PI - 0.2); ctx.stroke(); }
  } else if (sp.pattern === 'patches') {
    ctx.fillStyle = '#e4572e';
    ctx.beginPath(); ctx.ellipse(-16, -7, 17, 10, 0.4, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(22, 8, 13, 8, -0.3, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(4, -12, 9, 6, 0, 0, 7); ctx.fill();
  } else if (sp.pattern === 'plates') {
    ctx.fillStyle = 'rgba(60,45,28,0.65)';
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(-36 + i * 15, -H * 0.72); ctx.lineTo(-29 + i * 15, -H * 1.15); ctx.lineTo(-22 + i * 15, -H * 0.72); ctx.closePath(); ctx.fill(); }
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
  // gill + eye + mouth
  ctx.strokeStyle = 'rgba(20,35,45,0.4)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(L * 0.42, 0, H * 0.72, -1.1, 1.1); ctx.stroke();
  ctx.fillStyle = '#12222e'; ctx.beginPath(); ctx.arc(L * 0.6, -4, 3.6, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(L * 0.6 + 1.2, -5.2, 1.3, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(20,35,45,0.55)';
  ctx.beginPath(); ctx.arc(L * 0.8, 2, 5, 0.4, 2.2); ctx.stroke();
  ctx.restore();
}

function pine(ctx, x, y, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x - 2.5, y - h * 0.18, 5, h * 0.18);
  for (let i = 0; i < 3; i++) {
    const w = h * (0.42 - i * 0.1), top = y - h * (0.32 + i * 0.3);
    ctx.beginPath(); ctx.moveTo(x - w / 2, top + h * 0.34); ctx.lineTo(x, top); ctx.lineTo(x + w / 2, top + h * 0.34); ctx.closePath(); ctx.fill();
  }
}

function drawSky(ctx, w, pal) {
  const t = w.time;
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.waterY);
  sky.addColorStop(0, pal.sky[0]); sky.addColorStop(0.42, pal.sky[1]);
  sky.addColorStop(0.72, pal.sky[2]); sky.addColorStop(1, pal.sky[3]);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, VIEW.width, VIEW.waterY);
  // early stars up top
  ctx.fillStyle = 'rgba(255,250,230,0.8)';
  for (let i = 0; i < 42; i++) {
    const x = (i * 173) % 1280, y = (i * 67) % 105;
    ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(t * 0.7 + i));
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
  // sun (or moon at the pier) + halo
  const sunX = 952, sunY = VIEW.waterY - pal.sunY;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
  halo.addColorStop(0, pal.moon ? 'rgba(230,235,255,0.55)' : 'rgba(255,214,140,0.85)');
  halo.addColorStop(1, 'rgba(255,160,80,0)');
  ctx.fillStyle = halo; ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = pal.sun; ctx.beginPath(); ctx.arc(sunX, sunY, pal.moon ? 30 : 40, 0, 7); ctx.fill();
  ctx.fillStyle = pal.moon ? '#fffaf0' : '#fff0c4';
  ctx.beginPath(); ctx.arc(sunX, sunY, pal.moon ? 24 : 31, 0, 7); ctx.fill();
  if (pal.moon) {
    ctx.fillStyle = 'rgba(190,195,220,0.7)';
    for (const [dx, dy, r] of [[-8, -4, 5], [7, 6, 4], [2, -11, 3]]) {
      ctx.beginPath(); ctx.arc(sunX + dx, sunY + dy, r, 0, 7); ctx.fill();
    }
  }
  // clouds drifting
  ctx.fillStyle = 'rgba(255,205,170,0.5)';
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 263 + t * (5 + i * 1.7)) % 1420) - 90, cy = 44 + (i * 41) % 130, s = 0.7 + (i % 3) * 0.35;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 74 * s, 15 * s, 0, 0, 7);
    ctx.ellipse(cx + 42 * s, cy + 5, 52 * s, 12 * s, 0, 0, 7);
    ctx.ellipse(cx - 48 * s, cy + 6, 46 * s, 11 * s, 0, 0, 7);
    ctx.fill();
  }
  // mountain layers
  const ridge = (base, amp, color, seed) => {
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, VIEW.waterY);
    for (let x = 0; x <= 1280; x += 64) {
      const y = base - Math.abs(Math.sin(x * 0.004 + seed)) * amp - Math.sin(x * 0.013 + seed * 2) * amp * 0.3;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(1280, VIEW.waterY); ctx.closePath(); ctx.fill();
  };
  ridge(238, 118, '#5a4a72', 1.7);
  ridge(262, 82, '#3f4468', 4.2);
  // snow-lit caps on the far ridge
  ctx.fillStyle = 'rgba(255,220,190,0.5)';
  for (const x of [210, 520, 830, 1120]) { ctx.beginPath(); ctx.moveTo(x - 26, 168); ctx.lineTo(x, 132); ctx.lineTo(x + 26, 168); ctx.lineTo(x + 9, 158); ctx.lineTo(x, 166); ctx.lineTo(x - 10, 157); ctx.closePath(); ctx.fill(); }
  // pine shore (denser + cliff at Ember Deep)
  ctx.fillStyle = pal.shore; ctx.fillRect(0, VIEW.waterY - 26, 1280, 26);
  if (pal.cliff) {
    ctx.fillStyle = '#2c3548';
    ctx.beginPath(); ctx.moveTo(1050, VIEW.waterY); ctx.lineTo(1130, VIEW.waterY - 150);
    ctx.lineTo(1210, VIEW.waterY - 96); ctx.lineTo(1280, VIEW.waterY - 130); ctx.lineTo(1280, VIEW.waterY);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,190,140,0.35)';
    ctx.beginPath(); ctx.moveTo(1130, VIEW.waterY - 150); ctx.lineTo(1162, VIEW.waterY - 104); ctx.lineTo(1112, VIEW.waterY - 104); ctx.closePath(); ctx.fill();
  }
  for (let i = 0; i < 46; i++) {
    const x = 8 + i * 28 + ((i * 37) % 13), h = 44 + ((i * 53) % 52) + (pal.cliff ? 22 : 0);
    if (x > 300 && x < 360) continue;
    pine(ctx, x, VIEW.waterY - 16, h, i % 3 ? pal.pine : pal.pine2);
  }
  if (pal.fireflies) {
    for (let i = 0; i < 26; i++) {
      const x = (i * 211 + Math.sin(t * 0.7 + i * 2.4) * 40 + 1280) % 1280;
      const y = 150 + ((i * 67) % 130) + Math.cos(t + i) * 12;
      ctx.globalAlpha = 0.35 + 0.6 * Math.abs(Math.sin(t * 1.6 + i * 1.9));
      ctx.fillStyle = '#ffe98a'; ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // cabin with lit windows, right shore
  ctx.fillStyle = '#4a3226'; ctx.fillRect(452, VIEW.waterY - 74, 92, 58);
  ctx.fillStyle = '#33221a'; ctx.beginPath(); ctx.moveTo(442, VIEW.waterY - 74); ctx.lineTo(498, VIEW.waterY - 108); ctx.lineTo(554, VIEW.waterY - 74); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd98c';
  ctx.fillRect(468, VIEW.waterY - 58, 17, 20); ctx.fillRect(510, VIEW.waterY - 58, 17, 20);
  ctx.strokeStyle = '#4a3226'; ctx.lineWidth = 2;
  ctx.strokeRect(468, VIEW.waterY - 58, 17, 20); ctx.strokeRect(510, VIEW.waterY - 58, 17, 20);
  // birds
  ctx.strokeStyle = 'rgba(30,35,60,0.85)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  for (const b of w.birds) {
    const flap = Math.sin(b.ph) * 6;
    ctx.beginPath();
    ctx.moveTo(b.x - 11, b.y + flap); ctx.quadraticCurveTo(b.x - 3, b.y - 4, b.x, b.y);
    ctx.quadraticCurveTo(b.x + 3, b.y - 4, b.x + 11, b.y + flap);
    ctx.stroke();
  }
  if (w.weather.id === 'rain') {
    ctx.strokeStyle = 'rgba(200,225,245,0.4)'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 90; i++) {
      const x = (i * 149 + t * 260) % 1300, y = (i * 211 + t * 520) % 720;
      ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 15);
    }
    ctx.stroke();
  }
}

function drawWater(ctx, w, pal) {
  const t = w.time, wy = VIEW.waterY;
  const deep = ctx.createLinearGradient(0, wy, 0, VIEW.height);
  deep.addColorStop(0, pal.water[0]); deep.addColorStop(0.1, pal.water[1]);
  deep.addColorStop(0.45, pal.water[2]); deep.addColorStop(1, pal.water[3]);
  if (pal.embers) {
    for (let i = 0; i < 30; i++) {
      const x = 360 + ((i * 173 + t * 22) % 900), y = wy + 8 + ((i * 47) % 120);
      ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(t * 2 + i * 2.2));
      ctx.fillStyle = '#ffb45e'; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = deep; ctx.fillRect(0, wy, VIEW.width, VIEW.height - wy);
  // sun reflection column
  for (let i = 0; i < 26; i++) {
    const y = wy + 10 + i * 15, spread = 18 + i * 5;
    const x = 952 + Math.sin(t * 1.6 + i * 1.7) * (10 + i * 1.6);
    ctx.fillStyle = `rgba(255,${190 - i * 3},110,${0.34 - i * 0.011})`;
    ctx.fillRect(x - spread / 2, y, spread * (0.5 + 0.5 * Math.abs(Math.sin(i * 2.3 + t))), 3);
  }
  // god rays
  ctx.fillStyle = 'rgba(255,220,160,0.07)';
  for (let i = 0; i < 5; i++) {
    const x = 420 + i * 190 + Math.sin(t * 0.4 + i) * 16;
    ctx.beginPath(); ctx.moveTo(x, wy); ctx.lineTo(x + 52, wy); ctx.lineTo(x + 150, VIEW.height); ctx.lineTo(x + 40, VIEW.height); ctx.closePath(); ctx.fill();
  }
  // surface wave line
  ctx.strokeStyle = 'rgba(255,235,200,0.75)'; ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let x = 0; x <= 1280; x += 16) {
    const y = wy + Math.sin(x * 0.02 + t * 2.2) * 2.6 + Math.sin(x * 0.005 - t) * 1.8;
    x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();
  // lakebed, rocks, plants
  ctx.fillStyle = '#0e2a33';
  ctx.beginPath(); ctx.moveTo(0, VIEW.height);
  for (let x = 0; x <= 1280; x += 80) ctx.lineTo(x, VIEW.height - 26 - Math.abs(Math.sin(x * 0.008 + 2)) * 34);
  ctx.lineTo(1280, VIEW.height); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1b4250';
  for (let i = 0; i < 12; i++) {
    const x = 340 + i * 82 + ((i * 47) % 30), y = VIEW.height - 30 - ((i * 31) % 26);
    ctx.beginPath(); ctx.ellipse(x, y, 30 + (i % 3) * 12, 13 + (i % 4) * 3, 0, 0, 7); ctx.fill();
  }
  for (let i = 0; i < 30; i++) {
    const x = 326 + i * 33 + ((i * 41) % 17), h = 52 + ((i * 61) % 96);
    const sway = Math.sin(t * 1.3 + i * 1.4) * 9;
    ctx.strokeStyle = i % 4 ? 'rgba(64,160,120,0.75)' : 'rgba(120,200,140,0.8)';
    ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, VIEW.height - 24);
    ctx.quadraticCurveTo(x + sway * 0.4, VIEW.height - 24 - h * 0.6, x + sway, VIEW.height - 24 - h);
    ctx.stroke();
  }
  // bubbles
  ctx.strokeStyle = 'rgba(210,240,255,0.55)'; ctx.lineWidth = 1.4;
  for (let i = 0; i < 22; i++) {
    const x = 350 + ((i * 197) % 900) + Math.sin(t + i) * 6;
    const y = VIEW.height - ((t * (16 + (i % 5) * 6) + i * 89) % 380);
    ctx.beginPath(); ctx.arc(x, y, 2 + (i % 3), 0, 7); ctx.stroke();
  }
  // lily pads + reeds near the dock
  for (const [x, s] of [[392, 1], [452, 0.7], [1085, 0.9], [1150, 0.65]]) {
    const bob = Math.sin(t * 1.8 + x) * 2;
    ctx.fillStyle = '#2e7d52';
    ctx.beginPath(); ctx.ellipse(x, wy + 6 + bob, 30 * s, 8 * s, 0, 0.25, Math.PI * 2 - 0.25); ctx.fill();
    ctx.fillStyle = '#f6b8d0'; ctx.beginPath(); ctx.arc(x + 8 * s, wy + 1 + bob, 5 * s, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = '#2c6e4a'; ctx.lineWidth = 3.4;
  for (let i = 0; i < 16; i++) {
    const x = 318 + i * 7, h = 58 + ((i * 43) % 46), sway = Math.sin(t * 1.5 + i) * 5;
    ctx.beginPath(); ctx.moveTo(x, wy + 22); ctx.quadraticCurveTo(x + sway * 0.5, wy - h * 0.5, x + sway, wy - h); ctx.stroke();
    if (i % 4 === 0) { ctx.fillStyle = '#6b4a2a'; ctx.fillRect(x + sway - 3, wy - h - 12, 6, 17); }
  }
  if (pal.reeds) {
    // foreground reed curtain: you are standing IN the shallows
    ctx.strokeStyle = 'rgba(38,96,58,0.9)'; ctx.lineWidth = 5;
    for (let i = 0; i < 22; i++) {
      const x = 560 + i * 34 + ((i * 29) % 15), h = 90 + ((i * 53) % 90);
      const sway = Math.sin(t * 1.2 + i * 1.3) * 8;
      ctx.beginPath(); ctx.moveTo(x, wy + 46);
      ctx.quadraticCurveTo(x + sway * 0.5, wy - h * 0.4, x + sway, wy - h + 30); ctx.stroke();
      if (i % 3 === 0) { ctx.fillStyle = '#7a5230'; ctx.fillRect(x + sway - 3.5, wy - h + 16, 7, 20); }
    }
  }
}

function drawDockAndAngler(ctx, w) {
  const t = w.time, wy = VIEW.waterY;
  // dock planks + posts
  ctx.fillStyle = '#5d4030';
  for (let i = 0; i < 9; i++) ctx.fillRect(6 + i * 37, wy - 14, 34, 13);
  ctx.fillStyle = 'rgba(255,200,150,0.18)';
  for (let i = 0; i < 9; i++) ctx.fillRect(6 + i * 37, wy - 14, 34, 3);
  ctx.fillStyle = '#453022';
  for (const x of [26, 150, 286]) ctx.fillRect(x, wy - 4, 15, 118);
  ctx.fillStyle = 'rgba(20,50,60,0.5)';
  for (const x of [26, 150, 286]) ctx.fillRect(x, wy + 40, 15, 78);
  // lantern post + glow
  ctx.fillStyle = '#3a2a20'; ctx.fillRect(58, wy - 128, 7, 116);
  ctx.fillRect(58, wy - 128, 34, 6);
  const flick = 0.85 + Math.sin(t * 11) * 0.08 + Math.sin(t * 23) * 0.05;
  const glow = ctx.createRadialGradient(88, wy - 108, 2, 88, wy - 108, 66);
  glow.addColorStop(0, `rgba(255,205,120,${0.75 * flick})`); glow.addColorStop(1, 'rgba(255,180,90,0)');
  ctx.fillStyle = glow; ctx.fillRect(18, wy - 178, 140, 140);
  ctx.fillStyle = '#2c2018'; rr(ctx, 78, wy - 122, 20, 27, 4); ctx.fill();
  ctx.fillStyle = '#ffd98c'; rr(ctx, 82, wy - 118, 12, 19, 3); ctx.fill();
  // tackle box + creel basket (catches pile up visibly)
  ctx.fillStyle = '#7a4a2e'; rr(ctx, 118, wy - 42, 52, 29, 5); ctx.fill();
  ctx.fillStyle = '#96603c'; rr(ctx, 118, wy - 42, 52, 10, 5); ctx.fill();
  ctx.strokeStyle = '#54341e'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(144, wy - 42, 13, Math.PI, 0); ctx.stroke();
  ctx.fillStyle = '#8a6a42';
  ctx.beginPath(); ctx.moveTo(268, wy - 14); ctx.lineTo(276, wy - 46); ctx.lineTo(316, wy - 46); ctx.lineTo(324, wy - 14); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(70,50,26,0.7)'; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(272 + i * 3, wy - 24 - i * 9); ctx.lineTo(320 - i * 3, wy - 24 - i * 9); ctx.stroke(); }
  const inCreel = Math.min(w.creel.length, 6);
  for (let i = 0; i < inCreel; i++) {
    const c = w.creel[w.creel.length - 1 - i];
    drawFish(ctx, c.species, 284 + (i % 3) * 13, wy - 50 - Math.floor(i / 3) * 9, 0.34, i % 2 ? -1 : 1, t * 3 + i * 2);
  }
  // rowboat bobbing right of the dock
  const bx = 356, by = wy + 12 + Math.sin(t * 1.6) * 3, tilt = Math.sin(t * 1.6 + 0.6) * 0.03;
  ctx.save(); ctx.translate(bx, by); ctx.rotate(tilt);
  ctx.fillStyle = '#6e4630';
  ctx.beginPath(); ctx.moveTo(-58, -8); ctx.lineTo(58, -8); ctx.lineTo(40, 17); ctx.lineTo(-40, 17); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a5c3e'; ctx.fillRect(-58, -13, 116, 7);
  ctx.fillStyle = '#54341e'; ctx.fillRect(-30, -6, 60, 5);
  ctx.strokeStyle = '#7a5638'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(28, -8); ctx.lineTo(66, 14); ctx.stroke();
  ctx.restore();
  // angler: legs, vest, head, hat, arms to the rod
  const ax = 214, ay = wy - 14, breathe = Math.sin(t * 2) * 1.6;
  const lean = w.phase === PHASE.FIGHT ? -w.rodBend * 7 : w.phase === PHASE.CHARGE ? -w.charge * 6 : 0;
  ctx.strokeStyle = '#33465e'; ctx.lineWidth = 11; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(ax, ay - 52); ctx.lineTo(ax - 13, ay - 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(ax + 4, ay - 52); ctx.lineTo(ax + 17, ay - 4); ctx.stroke();
  ctx.fillStyle = '#26313d';
  ctx.fillRect(ax - 24, ay - 8, 19, 8); ctx.fillRect(ax + 8, ay - 8, 19, 8);
  // torso: mustard sweater + teal vest
  ctx.fillStyle = '#d9903a';
  rr(ctx, ax - 17 + lean * 0.4, ay - 104 + breathe * 0.4, 36, 56, 12); ctx.fill();
  ctx.fillStyle = '#2e6e6a';
  rr(ctx, ax - 17 + lean * 0.4, ay - 104 + breathe * 0.4, 15, 56, 8); ctx.fill();
  rr(ctx, ax + 5 + lean * 0.4, ay - 104 + breathe * 0.4, 14, 56, 8); ctx.fill();
  ctx.fillStyle = '#245652';
  ctx.fillRect(ax - 14 + lean * 0.4, ay - 72, 11, 13); ctx.fillRect(ax + 8 + lean * 0.4, ay - 72, 11, 13);
  // head + beard + hat
  const hx = ax + 2 + lean, hy = ay - 122 + breathe * 0.4;
  ctx.fillStyle = '#e8b08a'; ctx.beginPath(); ctx.arc(hx, hy, 15, 0, 7); ctx.fill();
  ctx.fillStyle = '#7a4a2e';
  ctx.beginPath(); ctx.arc(hx + 3, hy + 8, 11, 0.15, Math.PI - 0.4); ctx.fill();
  ctx.fillStyle = '#12222e'; ctx.beginPath(); ctx.arc(hx + 8, hy - 2, 2.1, 0, 7); ctx.fill();
  ctx.fillStyle = '#b5563c';
  ctx.beginPath(); ctx.ellipse(hx, hy - 11, 23, 6, -0.06, 0, 7); ctx.fill();
  rr(ctx, hx - 13, hy - 26, 27, 16, 6); ctx.fill();
  ctx.fillStyle = '#8f4230'; ctx.fillRect(hx - 13, hy - 15, 27, 5);
  // arms
  const hand = w.anglerHand();
  ctx.strokeStyle = '#d9903a'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(ax + 10 + lean, ay - 94); ctx.quadraticCurveTo(ax + 26, ay - 72, hand.x + 12, hand.y + 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(ax - 8 + lean, ay - 92); ctx.quadraticCurveTo(ax + 8, ay - 64, hand.x - 4, hand.y + 10); ctx.stroke();
  ctx.fillStyle = '#e8b08a';
  ctx.beginPath(); ctx.arc(hand.x + 12, hand.y + 4, 6, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(hand.x - 4, hand.y + 10, 6, 0, 7); ctx.fill();
  // rod: curved by bend, guides, reel
  const tip = w.rodTip();
  const midX = lerp(hand.x, tip.x, 0.55) + w.rodBend * 30, midY = lerp(hand.y, tip.y, 0.55) - 26 + w.rodBend * 34;
  ctx.strokeStyle = w.rodTier >= 2 ? '#3c4656' : '#7a4a2e'; ctx.lineWidth = 4.6;
  ctx.beginPath(); ctx.moveTo(hand.x - 14, hand.y + 16);
  ctx.quadraticCurveTo(midX, midY, tip.x, tip.y); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,230,190,0.8)'; ctx.lineWidth = 1.6;
  for (const f of [0.45, 0.68, 0.88]) {
    const gx = (1 - f) * (1 - f) * (hand.x - 14) + 2 * (1 - f) * f * midX + f * f * tip.x;
    const gy = (1 - f) * (1 - f) * (hand.y + 16) + 2 * (1 - f) * f * midY + f * f * tip.y;
    ctx.beginPath(); ctx.arc(gx, gy + 4, 3.4, 0, 7); ctx.stroke();
  }
  ctx.fillStyle = '#c8ccd4'; ctx.beginPath(); ctx.arc(hand.x + 2, hand.y + 14, 8, 0, 7); ctx.fill();
  ctx.fillStyle = '#5a6472'; ctx.beginPath(); ctx.arc(hand.x + 2, hand.y + 14, 4, 0, 7); ctx.fill();
  return tip;
}

function drawLineAndBobber(ctx, w, tip) {
  const t = w.time;
  const target = w.phase === PHASE.FIGHT && w.fish
    ? { x: w.fish.x + w.fish.dir * 34 * w.fish.scale, y: w.fish.y - 3 }
    : (w.phase === PHASE.FLY || w.phase === PHASE.WAIT || w.phase === PHASE.BITE)
      ? { x: w.bobber.x, y: w.bobber.y + w.bobber.dip * 9 }
      : null;
  if (w.phase === PHASE.AIM || w.phase === PHASE.CHARGE || w.phase === PHASE.TITLE) {
    // aim arc preview: dotted trajectory to the splash point
    if (w.phase !== PHASE.TITLE) {
      const power = (0.35 + (w.phase === PHASE.CHARGE ? w.charge : 0.42) * 0.85) * w.rod.power;
      let x = tip.x, y = tip.y, vx = Math.cos(w.aimAngle) * 620 * power, vy = Math.sin(w.aimAngle) * 620 * power;
      ctx.fillStyle = 'rgba(255,240,210,0.75)';
      for (let i = 0; i < 46; i++) {
        vy += 760 * 0.045; x += vx * 0.045; y += vy * 0.045;
        if (y > VIEW.waterY) break;
        if (i % 2 === 0) { ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 7); ctx.fill(); }
      }
      ctx.strokeStyle = 'rgba(255,201,92,0.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(x, VIEW.waterY + 3, 17, 5, 0, 0, 7); ctx.stroke();
      text(ctx, `${Math.round((x - 238) / 9)} m`, x, VIEW.waterY - 16, 15, GOLD, 'center', 800);
    }
    // resting line to a bobber by the dock
    ctx.strokeStyle = 'rgba(255,248,230,0.65)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo(tip.x + 40, tip.y + 66, 318, VIEW.waterY + 2 + Math.sin(t * 2) * 2); ctx.stroke();
    drawBobber(ctx, 318, VIEW.waterY + 2 + Math.sin(t * 2) * 2, 0);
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
  if (w.phase !== PHASE.FIGHT) drawBobber(ctx, target.x, target.y, w.bobber.dip);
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
function drawBobber(ctx, x, y, dip) {
  ctx.fillStyle = '#e4572e'; ctx.beginPath(); ctx.arc(x, y, 8, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#fff7e8'; ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI); ctx.fill();
  ctx.strokeStyle = '#7a3a20'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x, y - 17); ctx.stroke();
  ctx.fillStyle = '#ffc95c'; ctx.beginPath(); ctx.arc(x, y - 18, 3, 0, 7); ctx.fill();
  if (dip > 0.1) {
    ctx.strokeStyle = 'rgba(255,240,210,0.8)';
    ctx.beginPath(); ctx.ellipse(x, VIEW.waterY + 3, 14 + dip * 12, 4.5, 0, 0, 7); ctx.stroke();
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
  text(ctx, `📍 ${w.spot.name}`, 338, 86, 17, GOLD, 'left', 900);
  text(ctx, w.spot.mood, 338, 105, 13, '#bcd6e4', 'left', 600);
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
  else text(ctx, luckWord(w.luck), 992, 85, 11, '#8fb4c9', 'right', 600);
  // gear strip bottom-left, over the quiet deep corner
  panel(ctx, 14, 598, 218, 108, 11);
  text(ctx, 'GEAR', 28, 618, 13, GOLD, 'left', 900);
  text(ctx, `Rod: ${w.rod.name}`, 28, 642, 14.5, INK, 'left', 700);
  text(ctx, `Line: ${w.lineGear.name}`, 28, 664, 14.5, INK, 'left', 700);
  text(ctx, `Bait: ${w.bait.name}`, 28, 686, 14.5, INK, 'left', 700);
  // today's creel mini-log (right): counted catches + what the day is worth
  panel(ctx, 1018, 74, 248, 234, 13);
  text(ctx, `TODAY'S CREEL · ${w.creel.length} fish`, 1034, 96, 16, GOLD, 'left', 900);
  const rows = w.creel.slice(-5);
  if (!rows.length) text(ctx, 'No catch yet — cast out!', 1034, 126, 15, '#bcd6e4');
  rows.forEach((c, i) => {
    const y = 126 + i * 31;
    drawFish(ctx, c.species, 1058, y, 0.34, 1, w.time * 4 + i);
    text(ctx, c.name, 1086, y - 6, 14.5, INK, 'left', 700);
    text(ctx, `${c.kg.toFixed(2)} kg · ${c.value}c`, 1086, y + 10, 13, '#bcd6e4');
    stars(ctx, c.stars, 1250, y, 12, 'right');
  });
  ctx.strokeStyle = 'rgba(255,201,92,0.4)';
  ctx.beginPath(); ctx.moveTo(1034, 266); ctx.lineTo(1250, 266); ctx.stroke();
  text(ctx, `Day's worth: ${w.dayValue} coins`, 1034, 288, 16.5, '#ffe1a1', 'left', 800);
  button(ctx, ui, 'open-shop', 1018, 316, 118, 44, '🛒 Shop', { size: 16 });
  button(ctx, ui, 'open-log', 1148, 316, 118, 44, '📖 Log', { size: 16 });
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
    const lx = 300 + leapT * 130, ly = VIEW.waterY - Math.sin(leapT * Math.PI) * 150;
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
  SPOTS.forEach((s, i) => {
    const here = i === w.spotIndex;
    // mini scene card in the place palette
    const g = ctx.createLinearGradient(0, s.mapY - 110, 0, s.mapY + 60);
    g.addColorStop(0, s.palette.sky[1]); g.addColorStop(0.55, s.palette.sky[3]); g.addColorStop(0.56, s.palette.water[1]); g.addColorStop(1, s.palette.water[3]);
    ctx.fillStyle = g; rr(ctx, s.mapX - 140, s.mapY - 110, 280, 170, 16); ctx.fill();
    ctx.strokeStyle = here ? GOLD : 'rgba(255,201,92,0.45)'; ctx.lineWidth = here ? 3.5 : 1.6;
    rr(ctx, s.mapX - 140, s.mapY - 110, 280, 170, 16); ctx.stroke();
    ctx.fillStyle = s.palette.sun;
    ctx.beginPath(); ctx.arc(s.mapX + 82, s.mapY - 62, s.palette.moon ? 17 : 24, 0, 7); ctx.fill();
    for (let p = 0; p < 7; p++) pine(ctx, s.mapX - 118 + p * 34, s.mapY - 6, 44 + (p % 3) * 16, s.palette.pine);
    drawSilhouette(ctx, s.mapX - 40, s.mapY + 34, 0.62, 1, w.time * 5 + i, 0.8);
    drawSilhouette(ctx, s.mapX + 62, s.mapY + 46, 0.45, -1, w.time * 5 + i + 2, 0.7);
    text(ctx, s.name, s.mapX, s.mapY + 88, 21, here ? GOLD : INK, 'center', 900);
    text(ctx, s.mood, s.mapX, s.mapY + 114, 14.5, '#bcd6e4', 'center', 700);
    const knownHere = SPECIES.filter((sp) => sp.place === s.id && w.collection.has(sp.id)).length;
    text(ctx, `collection here ${knownHere}/6`, s.mapX, s.mapY + 136, 13.5, '#9fe8b0', 'center', 700);
    if (here) text(ctx, '📍 you are here', s.mapX, s.mapY - 88, 16, '#2a1a05', 'center', 900);
    else button(ctx, ui, `spot:${i}`, s.mapX - 80, s.mapY + 148, 160, 42, `Walk there →`, { size: 15, primary: true });
  });
  button(ctx, ui, 'close-panel', 560, 578, 160, 46, 'Stay here', { size: 17 });
}

// Shore life that belongs to each place: frogs and dragonflies in the
// warm shallows, ember braziers along the cold channel, a lantern string
// over the moonlit pier. Drawn from the clock, so it breathes.
function drawShoreLife(ctx, w, pal) {
  const t = w.time;
  const wy = VIEW.waterY;
  if (pal.reeds) {
    // dragonflies stitching over the reed tops
    for (let i = 0; i < 5; i++) {
      const x = 600 + ((i * 167 + t * (26 + i * 7)) % 620);
      const y = wy - 64 + Math.sin(t * 2.6 + i * 2.1) * 18;
      const flap = Math.sin(t * 40 + i) * 0.7;
      ctx.strokeStyle = 'rgba(220,245,255,0.85)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y); ctx.lineTo(x - 13, y - 6 - flap * 5);
      ctx.moveTo(x, y); ctx.lineTo(x + 13, y - 6 + flap * 5);
      ctx.stroke();
      ctx.fillStyle = i % 2 ? '#3f9db8' : '#e07a4e';
      ctx.beginPath(); ctx.ellipse(x, y, 9, 2.6, 0, 0, 7); ctx.fill();
    }
    // frogs on the lily pads, throats puffing
    for (const [fx, ph] of [[392, 0], [1085, 2.2]]) {
      const bob = Math.sin(t * 1.8 + fx) * 2;
      const puff = 0.5 + 0.5 * Math.sin(t * 2.4 + ph);
      ctx.fillStyle = '#4d9e57';
      ctx.beginPath(); ctx.ellipse(fx, wy - 2 + bob, 13, 8, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#cfe8b8';
      ctx.beginPath(); ctx.ellipse(fx + 8, wy + 1 + bob, 5 + puff * 3.4, 4 + puff * 2.4, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#173d24';
      ctx.beginPath(); ctx.arc(fx + 5, wy - 9 + bob, 2.4, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(fx - 3, wy - 9 + bob, 2.4, 0, 7); ctx.fill();
    }
  }
  if (pal.embers) {
    // braziers marking the old channel, sparks climbing
    for (const bx of [560, 820, 1080]) {
      ctx.fillStyle = '#2c2018';
      ctx.fillRect(bx - 3, wy - 44, 6, 34);
      ctx.beginPath();
      ctx.moveTo(bx - 17, wy - 44); ctx.lineTo(bx + 17, wy - 44);
      ctx.lineTo(bx + 10, wy - 30); ctx.lineTo(bx - 10, wy - 30);
      ctx.closePath(); ctx.fill();
      const flick = 0.8 + Math.sin(t * 13 + bx) * 0.14 + Math.sin(t * 29 + bx * 2) * 0.08;
      const glow = ctx.createRadialGradient(bx, wy - 52, 2, bx, wy - 52, 54);
      glow.addColorStop(0, `rgba(255,190,110,${0.8 * flick})`);
      glow.addColorStop(1, 'rgba(255,140,70,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(bx - 56, wy - 108, 112, 112);
      ctx.fillStyle = '#ffb45e';
      ctx.beginPath();
      ctx.ellipse(bx, wy - 50, 8 * flick, 13 * flick, Math.sin(t * 9 + bx) * 0.16, 0, 7);
      ctx.fill();
      ctx.fillStyle = '#fff0c4';
      ctx.beginPath(); ctx.ellipse(bx, wy - 46, 4, 7 * flick, 0, 0, 7); ctx.fill();
      for (let s = 0; s < 6; s++) {
        const rise = (t * (18 + s * 5) + s * 37 + bx) % 74;
        ctx.globalAlpha = 1 - rise / 74;
        ctx.fillStyle = '#ffd98c';
        ctx.beginPath();
        ctx.arc(bx + Math.sin(t * 3 + s * 2.4) * 9, wy - 56 - rise, 1.8, 0, 7);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }
  if (pal.moon) {
    // lantern string sagging between two pier posts
    const x0 = 600, x1 = 1180, yTop = wy - 148;
    ctx.strokeStyle = 'rgba(20,18,40,0.9)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x0, yTop);
    ctx.quadraticCurveTo((x0 + x1) / 2, yTop + 74, x1, yTop);
    ctx.stroke();
    ctx.fillStyle = '#241f3d';
    ctx.fillRect(x0 - 4, yTop, 8, 148);
    ctx.fillRect(x1 - 4, yTop, 8, 148);
    for (let i = 0; i < 9; i++) {
      const f = (i + 0.5) / 9;
      const lx = lerp(x0, x1, f);
      const ly = yTop + 2 * f * (1 - f) * 74 + 16 + Math.sin(t * 1.7 + i * 1.3) * 2.4;
      const glow = ctx.createRadialGradient(lx, ly, 1, lx, ly, 30);
      glow.addColorStop(0, 'rgba(255,220,150,0.75)');
      glow.addColorStop(1, 'rgba(255,200,120,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(lx - 32, ly - 32, 64, 64);
      ctx.fillStyle = i % 2 ? '#f2a65a' : '#f6d8a8';
      ctx.beginPath(); ctx.ellipse(lx, ly, 8.5, 11, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(90,50,20,0.65)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.ellipse(lx, ly, 4.5, 11, 0, 0, 7); ctx.stroke();
      ctx.fillStyle = '#3a2a20';
      ctx.fillRect(lx - 4, ly - 14, 8, 3.4);
    }
    // moon glitter path on the water under the pier
    for (let i = 0; i < 20; i++) {
      const y = wy + 14 + i * 17;
      const spread = 14 + i * 4.4;
      const x = 952 + Math.sin(t * 1.3 + i * 1.9) * (8 + i * 1.3);
      ctx.fillStyle = `rgba(240,238,255,${0.3 - i * 0.012})`;
      ctx.fillRect(x - spread / 2, y, spread * (0.45 + 0.55 * Math.abs(Math.sin(i * 2.7 + t * 0.8))), 2.6);
    }
  }
  // travelling: footprints along the shore + a swinging lantern
  if (w.phase === PHASE.TRAVEL && w.travel) {
    const f = clamp(w.travel.t / w.travel.dur, 0, 1);
    for (let i = 0; i < 14; i++) {
      const ff = i / 14;
      if (ff > f) break;
      const x = 330 + ff * 620;
      const y = wy - 8 + Math.sin(ff * Math.PI * 2.2) * 7 + (i % 2 ? 5 : -5);
      ctx.globalAlpha = 0.25 + ff * 0.5;
      ctx.fillStyle = '#ffe1a1';
      ctx.beginPath(); ctx.ellipse(x, y, 6.5, 3.2, 0.35, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    const wx = 330 + f * 620;
    const wyy = wy - 10 + Math.sin(f * Math.PI * 2.2) * 7;
    const step = Math.sin(t * 11) * 7;
    ctx.strokeStyle = '#33465e';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(wx, wyy - 40); ctx.lineTo(wx + step, wyy - 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(wx, wyy - 40); ctx.lineTo(wx - step, wyy - 2); ctx.stroke();
    ctx.fillStyle = '#d9903a';
    rr(ctx, wx - 13, wyy - 82, 27, 44, 10); ctx.fill();
    ctx.fillStyle = '#e8b08a';
    ctx.beginPath(); ctx.arc(wx + 2, wyy - 96, 12, 0, 7); ctx.fill();
    ctx.fillStyle = '#b5563c';
    ctx.beginPath(); ctx.ellipse(wx + 2, wyy - 105, 19, 5, -0.06, 0, 7); ctx.fill();
    const swing = Math.sin(t * 5.5) * 0.35;
    const lx = wx + 30 + swing * 22, ly = wyy - 52 + Math.abs(Math.cos(t * 5.5)) * 6;
    const glow = ctx.createRadialGradient(lx, ly, 1, lx, ly, 44);
    glow.addColorStop(0, 'rgba(255,214,140,0.85)');
    glow.addColorStop(1, 'rgba(255,180,90,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(lx - 46, ly - 46, 92, 92);
    ctx.fillStyle = '#2c2018';
    rr(ctx, lx - 7, ly - 10, 14, 20, 3); ctx.fill();
    ctx.fillStyle = '#ffd98c';
    rr(ctx, lx - 4, ly - 7, 8, 14, 2); ctx.fill();
  }
}

export function drawGame(ctx, w, ui) {
  ui.buttons = [];
  const pal = paletteAt(w);
  // juice shake moves the world, never the HUD (anti-flicker: one canvas)
  ctx.save();
  if (w.shake > 0.01) {
    const amp = w.shake * 9;
    ctx.translate(Math.sin(w.time * 70) * amp, Math.cos(w.time * 83) * amp * 0.7);
  }
  drawSky(ctx, w, pal);
  drawWater(ctx, w, pal);
  // underwater life is shadow only — identity is the reveal's secret
  for (const s of w.swimmers) {
    const depthFade = clamp(1.15 - (s.y - VIEW.waterY) / 560, 0.4, 0.85);
    if (s.state === 'approach') {
      ctx.fillStyle = 'rgba(255,220,150,0.13)';
      ctx.beginPath(); ctx.arc(s.x, s.y, 52 * s.scale, 0, 7); ctx.fill();
    }
    drawSilhouette(ctx, s.x, s.y, s.scale, s.dir, s.ph, depthFade);
  }
  const tip = drawDockAndAngler(ctx, w);
  drawShoreLife(ctx, w, pal);
  drawLineAndBobber(ctx, w, tip);
  if (w.phase === PHASE.FIGHT && w.fish) {
    const f = w.fish;
    const thrash = Math.sin(f.ph * 1.7) * 0.16;
    ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(thrash * f.dir); ctx.translate(-f.x, -f.y);
    drawSilhouette(ctx, f.x, f.y, f.scale, f.dir, f.ph, 0.92);
    ctx.restore();
    if (f.surging) text(ctx, '💨', f.x + f.dir * 66 * f.scale, f.y - 30, 24, INK, 'center');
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
    panel(ctx, 440, 600, 400, 54, 13);
    text(ctx, `🚶 Walking the shore path… ${SPOTS[w.travel.to].name}`, 640, 620, 16.5, INK, 'center', 800);
    ctx.fillStyle = 'rgba(255,255,255,0.16)'; rr(ctx, 470, 638, 340, 9, 4); ctx.fill();
    ctx.fillStyle = GOLD; rr(ctx, 470, 638, Math.max(8, 340 * t), 9, 4); ctx.fill();
  }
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

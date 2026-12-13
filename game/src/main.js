// Emberlake Angler v1.2 — boot and frame loop.
// One persistent canvas inside an absolutely centred, container-scaled
// stage (the canvas is never rebuilt, so clicks never flicker), portrait
// rotate overlay with Play anyway, fixed-step simulation, sound hooks on
// phase changes, localStorage progress, and the develop-web-game test
// hooks (render_game_to_text / advanceTime) for scripted playtests.
import { PHASE, VIEW } from './config.js?v=3';
import { World } from './world.js?v=3';
import { drawGame } from './render.js?v=3';
import { Input } from './input.js?v=3';
import { SoundBank } from './audio.js?v=3';
import { stageShot } from './shots.js?v=3';
import { invalidateSceneCache } from './scene.js?v=3';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const world = new World(seed);
const sound = new SoundBank();
const ui = { buttons: [], hoverId: null, muted: sound.muted };

// Progress (coins, gear, collection, luck) persists across visits.
// Staged screenshot scenes and ?fresh=1 start clean; storage is guarded.
const SAVE_KEY = 'emberlake-angler-v11';
if (!params.get('shot') && !params.get('fresh')) {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) world.restore(JSON.parse(raw));
  } catch { /* storage unavailable: session-only play */ }
}
function saveProgress() {
  if (params.get('shot')) return;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(world.serialize())); } catch { /* ignore */ }
}

const stage = document.getElementById('stage');
const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');
const rotateOverlay = document.getElementById('rotate');
const playAnyway = document.getElementById('play-anyway');
let portraitDismissed = false;
playAnyway.addEventListener('click', () => {
  portraitDismissed = true;
  rotateOverlay.hidden = true;
  sound.ensure();
  sound.startAmbience();
});

// Absolute centring + translate; scale comes from the container size.
function fitStage() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const scale = Math.min(w / VIEW.width, h / VIEW.height);
  stage.style.transform = `translate(-50%, -50%) scale(${scale})`;
  const portrait = h > w * 1.08;
  rotateOverlay.hidden = !portrait || portraitDismissed;
  document.body.classList.toggle('touch', matchMedia('(pointer: coarse)').matches);
}
new ResizeObserver(fitStage).observe(document.documentElement);
window.addEventListener('resize', () => { fitStage(); invalidateSceneCache(); });
window.addEventListener('orientationchange', () => { fitStage(); invalidateSceneCache(); });
fitStage();
sound.setPlace(world.spot.id);

function toGame(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) / rect.width * VIEW.width,
    y: (e.clientY - rect.top) / rect.height * VIEW.height,
  };
}
new Input(canvas, world, sound, ui, toGame);

const shot = params.get('shot');
if (shot) stageShot(shot, world);

let lastPhase = world.phase;
let lastCreel = world.creel.length;
let lastQuestDone = world.questDone;
function soundHooks() {
  if (world.phase !== lastPhase) {
    if (world.phase === PHASE.BITE) sound.bite();
    if (world.phase === PHASE.WAIT && lastPhase === PHASE.FLY) { sound.plop(); sound.splash(); }
    if (world.phase === PHASE.CAUGHT) saveProgress();
    if (world.phase === PHASE.LOST) sound.snap();
    // Arriving somewhere new retunes the ambience to that place.
    if (lastPhase === PHASE.TRAVEL && world.phase === PHASE.AIM) sound.setPlace(world.spot.id);
    lastPhase = world.phase;
  }
  if (world.creel.length > lastCreel) {
    sound.caught(world.creel[world.creel.length - 1].stars);
    lastCreel = world.creel.length;
  }
  if (world.questDone && !lastQuestDone) sound.quest();
  lastQuestDone = world.questDone;
  if (world.phase === PHASE.FIGHT && world.reeling && Math.random() < 0.35) sound.reelTick();
  if (world.phase === PHASE.WAIT && world.bobber.dip > 0.4 && Math.random() < 0.08) sound.nibble();
}

const STEP = 1 / 60;
let accumulator = 0;
let last = performance.now();
let saveTick = 0;
let travelWallStart = 0;
function frame(now) {
  // Travel safety: if the iris journey ever stalls (hidden tab, slow
  // phone), arrive anyway after 3 wall-clock seconds.
  if (world.phase === PHASE.TRAVEL) {
    if (!travelWallStart) travelWallStart = now;
    else if (now - travelWallStart > 3000) { world.skipTravel(); travelWallStart = 0; }
  } else travelWallStart = 0;
  accumulator += Math.min(0.1, (now - last) / 1000);
  last = now;
  while (accumulator >= STEP) {
    if (!shot) world.update(STEP); // ?shot= freezes the staged moment
    accumulator -= STEP;
  }
  if (++saveTick % 600 === 0) saveProgress();
  soundHooks();
  drawGame(ctx, world, ui);
  requestAnimationFrame(frame);
}
drawGame(ctx, world, ui);
requestAnimationFrame(frame);

// Deterministic stepping + text state for scripted playtests. The hooked
// fish stays hidden here too: only its shadow hint is reported.
window.advanceTime = (ms) => {
  const steps = Math.max(1, Math.round(ms / (1000 / 60)));
  for (let i = 0; i < steps; i++) world.update(STEP);
  soundHooks();
  drawGame(ctx, world, ui);
};
window.render_game_to_text = () => JSON.stringify({
  note: `origin top-left, x right, y down, logical 1280x720, waterline y=${world.waterY} at ${world.spot.name}`,
  phase: world.phase,
  panel: world.panel,
  day: world.day,
  coins: world.coins,
  castsLeft: world.castsLeft,
  spot: world.spot.name,
  weather: world.weather.name,
  quest: world.quest.text,
  questProgress: world.questProgress(),
  questTarget: world.quest.target,
  creelCount: world.creel.length,
  dayValue: world.dayValue,
  creel: world.creel.map((c) => ({ name: c.name, kg: c.kg, value: c.value, stars: c.stars })),
  gear: { rod: world.rod.name, line: world.lineGear.name, bait: world.bait.name },
  bobber: { x: Math.round(world.bobber.x), y: Math.round(world.bobber.y), inWater: world.bobber.inWater },
  fish: world.fish ? {
    shadowHint: world.shadowHint(),
    x: Math.round(world.fish.x),
    y: Math.round(world.fish.y),
    stamina: Math.round(world.fish.stamina * 100) / 100,
    surging: !!world.fish.surging,
  } : null,
  luck: Math.round(world.luck * 100) / 100,
  rareChance: Math.round(world.rareChance() * 100) / 100,
  collection: [...world.collection],
  travelling: !!world.travel,
  hint: world.hint(),
  tension: Math.round(world.line.tension * 100) / 100,
  swimmers: world.swimmers.length,
  stats: world.stats,
  message: world.messageT > 0 ? world.message : '',
});
window.__emberlake = { world, ui, sound };

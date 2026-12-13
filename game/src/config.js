// Emberlake Angler v1.2 — data tables.
// Design after the first player's critique + Claude's review: three PLACES
// you walk to (not difficulty tabs). Every place holds its own species with
// the SAME rarity split (40% common / 40% mid / 20% rare before luck, bait
// and weather nudges) — luck decides what bites, skill decides what lands.
// Places differ in mood, palette, species and fight style, never in fairness.
//
// v1.2 (second player critique: "the places still look the same at a
// glance"): a place is recognised by its big shapes first, colour second,
// so each spot now carries a SCENE — its own horizon height, where the
// angler stands, which way the cast goes, where the water is fishable and
// what a hidden fish looks like against that water. One lake, three hours:
// golden afternoon (shallows), blue dusk with fire (deep), moonlit night
// (pier). The dock belongs to the pier alone.

export const VIEW = { width: 1280, height: 720, waterY: 292 };
export const PHASE = {
  TITLE: 'title', AIM: 'aim', CHARGE: 'charge', FLY: 'fly', WAIT: 'wait',
  BITE: 'bite', FIGHT: 'fight', CAUGHT: 'caught', LOST: 'lost',
  PANEL: 'panel', DAYEND: 'dayend', TRAVEL: 'travel',
};
export const VERSION = 'v1.2';

// tier: 'common' | 'mid' | 'rare' — the fairness split is per place.
// pattern drives the species drawing; depth is its preferred band.
export const SPECIES = [
  // Reed Shallows — warm, quick, darting
  { id: 'minnow', place: 'shallows', tier: 'common', name: 'Ember Minnow', kg: [0.08, 0.4], value: 7, stars: 1, depth: 0.25, fight: 0.25, body: '#f2a65a', belly: '#ffe3b3', fin: '#c96f2e', pattern: 'stripe' },
  { id: 'dace', place: 'shallows', tier: 'common', name: 'Silver Dace', kg: [0.2, 0.9], value: 11, stars: 1, depth: 0.3, fight: 0.4, body: '#b9c9d6', belly: '#eef6fb', fin: '#7d97ab', pattern: 'stripe' },
  { id: 'perch', place: 'shallows', tier: 'mid', name: 'Copper Perch', kg: [0.3, 1.6], value: 26, stars: 2, depth: 0.4, fight: 0.5, body: '#d97b4f', belly: '#f6d8a8', fin: '#8f4a2d', pattern: 'bars' },
  { id: 'pike', place: 'shallows', tier: 'mid', name: 'Reed Pike', kg: [1.2, 5.5], value: 52, stars: 3, depth: 0.5, fight: 0.85, body: '#5d8a5a', belly: '#d9e8b8', fin: '#3c5f3a', pattern: 'spots' },
  { id: 'carp', place: 'shallows', tier: 'rare', name: 'Lantern Carp', kg: [1.5, 7.0], value: 125, stars: 4, depth: 0.8, fight: 0.75, body: '#e0a83c', belly: '#ffe9b0', fin: '#b57a1e', pattern: 'scales' },
  { id: 'rudd', place: 'shallows', tier: 'rare', name: 'Golden Rudd', kg: [0.6, 2.6], value: 165, stars: 5, depth: 0.35, fight: 0.7, body: '#f6c453', belly: '#fff3c4', fin: '#d98a2b', pattern: 'glow' },
  // Ember Deep — cold, heavy, long pulls
  { id: 'chub', place: 'deep', tier: 'common', name: 'Slate Chub', kg: [0.25, 1.1], value: 9, stars: 1, depth: 0.55, fight: 0.38, body: '#7d8fa3', belly: '#d7e4ee', fin: '#54687c', pattern: 'scales' },
  { id: 'grayling', place: 'deep', tier: 'common', name: 'Brook Grayling', kg: [0.3, 1.4], value: 13, stars: 1, depth: 0.45, fight: 0.45, body: '#9db8c9', belly: '#f2e9f4', fin: '#7a6a9e', pattern: 'spots' },
  { id: 'trout', place: 'deep', tier: 'mid', name: 'Dusk Trout', kg: [0.8, 3.4], value: 38, stars: 2, depth: 0.55, fight: 0.7, body: '#7fae8e', belly: '#e8f2d8', fin: '#4c7a5c', pattern: 'spots' },
  { id: 'eel', place: 'deep', tier: 'mid', name: 'Ember Eel', kg: [0.9, 4.2], value: 58, stars: 3, depth: 0.85, fight: 0.9, body: '#4e5d6b', belly: '#c9b8a3', fin: '#33404c', pattern: 'stripe' },
  { id: 'catfish', place: 'deep', tier: 'rare', name: 'Mudwhisker', kg: [2.0, 9.0], value: 145, stars: 4, depth: 0.92, fight: 0.95, body: '#6b7f8e', belly: '#c3d2dc', fin: '#42525e', pattern: 'whiskers' },
  { id: 'sturgeon', place: 'deep', tier: 'rare', name: 'Old Ember Sturgeon', kg: [6.0, 18.0], value: 260, stars: 5, depth: 0.95, fight: 1.25, body: '#8a6f4d', belly: '#d8c49a', fin: '#5d4830', pattern: 'plates' },
  // Moonlit Pier — strange, agile, direction changes
  { id: 'smelt', place: 'pier', tier: 'common', name: 'Violet Smelt', kg: [0.1, 0.6], value: 8, stars: 1, depth: 0.35, fight: 0.32, body: '#a79fd1', belly: '#efeafd', fin: '#776fb0', pattern: 'stripe' },
  { id: 'bleak', place: 'pier', tier: 'common', name: 'Pearl Bleak', kg: [0.15, 0.8], value: 12, stars: 1, depth: 0.3, fight: 0.42, body: '#e8e2d4', belly: '#ffffff', fin: '#b8ab90', pattern: 'scales' },
  { id: 'bream', place: 'pier', tier: 'mid', name: 'Night Bream', kg: [0.7, 3.0], value: 34, stars: 2, depth: 0.6, fight: 0.65, body: '#5f7290', belly: '#cdd9e8', fin: '#41536e', pattern: 'bars' },
  { id: 'koi', place: 'pier', tier: 'mid', name: 'Moon Koi', kg: [0.9, 3.0], value: 72, stars: 3, depth: 0.45, fight: 0.68, body: '#f4f1e6', belly: '#ffffff', fin: '#e4572e', pattern: 'patches' },
  { id: 'glowfish', place: 'pier', tier: 'rare', name: 'Gloam Lanternfish', kg: [0.4, 1.8], value: 175, stars: 5, depth: 0.7, fight: 0.8, body: '#3d5a80', belly: '#9fd8e8', fin: '#22364f', pattern: 'glow' },
  { id: 'tench', place: 'pier', tier: 'rare', name: 'Starfall Tench', kg: [1.4, 6.0], value: 150, stars: 4, depth: 0.75, fight: 0.88, body: '#3e6b5e', belly: '#cfe8d8', fin: '#2a4d42', pattern: 'spots' },
];
export const speciesById = (id) => SPECIES.find((s) => s.id === id);
export const speciesAt = (placeId, tier) =>
  SPECIES.filter((s) => s.place === placeId && (!tier || s.tier === tier));

// Places are chosen by mood, not difficulty. fightStyle shapes how its
// fish run; mapX/mapY place it on the path. scene is the v1.2 composition
// frame: horizon (waterline), the angler's standing spot and cast
// direction, the fishable water bounds, where a landed fish comes to, and
// the hidden-fish silhouette that stays readable against that water.
// Hand and rod tip are offsets from the angler's feet, mirrored by dir.
export const SPOTS = [
  {
    id: 'shallows', name: 'Reed Shallows', key: '1', mood: 'warm · calm',
    blurb: 'Sun-warmed reeds and frog song. Quick, darting fish.',
    biteSpeed: 1.2, fightStyle: 'dart', mapX: 300, mapY: 430,
    palette: {
      sky: ['#7a86b8', '#d99a7e', '#f7b25e', '#ffd98c'], water: ['#f7c46a', '#7fae7d', '#3d7d5c', '#1d4a38'],
      shore: '#4a6e42', pine: '#3a5f3e', pine2: '#4d7a4a', sun: '#ffe9a8',
    },
    scene: {
      shape: 'wide', horizon: 432, anglerX: 206, groundY: 438, dir: 1,
      hand: [10, -42], tip: [92, -118], restX: 330,
      swim: [348, 1246], fish: [356, 1240], landX: 306,
      sun: { x: 900, y: 356, r: 62 }, silhouette: { fill: '#173d2c', eye: 'rgba(255,240,200,0.65)', alpha: 0.8 },
      audio: 'shallows',
    },
  },
  {
    id: 'deep', name: 'Ember Deep', key: '2', mood: 'cold · heavy',
    blurb: 'The old channel under the pines. Long, heavy pulls.',
    biteSpeed: 0.92, fightStyle: 'heavy', mapX: 640, mapY: 300,
    palette: {
      sky: ['#141d38', '#2c3a5e', '#6e4a5e', '#c97a52'], water: ['#8a5a4e', '#23455e', '#122c42', '#071626'],
      shore: '#16283a', pine: '#0e1e2e', pine2: '#1a3448', sun: '#ffb877',
    },
    scene: {
      shape: 'tall', horizon: 245, anglerX: 1072, groundY: 252, dir: -1,
      hand: [10, -42], tip: [92, -118], restX: 946,
      swim: [52, 922], fish: [64, 930], landX: 962,
      sun: { x: 300, y: 196, r: 30 }, silhouette: { fill: '#cfe4ee', eye: 'rgba(20,40,60,0.8)', alpha: 0.42 },
      audio: 'deep',
    },
  },
  {
    id: 'pier', name: 'Moonlit Pier', key: '3', mood: 'strange · still',
    blurb: 'Lanterns, fireflies and a rising moon. Agile, turning fish.',
    biteSpeed: 1.02, fightStyle: 'turn', mapX: 980, mapY: 430,
    palette: {
      sky: ['#10163a', '#33265e', '#6e447e', '#c97a86'], water: ['#a86a7e', '#3a4f7e', '#1e3260', '#0c1a38'],
      shore: '#232044', pine: '#1a1836', pine2: '#2c2852', sun: '#f4ead0',
    },
    scene: {
      shape: 'diagonal', horizon: 360, anglerX: 612, groundY: 362, dir: 1,
      hand: [10, -42], tip: [92, -118], restX: 736,
      swim: [752, 1246], fish: [758, 1240], landX: 726,
      sun: { x: 952, y: 158, r: 34 }, silhouette: { fill: '#d8dcf2', eye: 'rgba(30,30,70,0.8)', alpha: 0.5 },
      audio: 'pier',
    },
  },
];
export const sceneOf = (spot) => spot.scene;

export const RODS = [
  { name: 'Willow Switch', price: 0, power: 1.0, control: 1.0 },
  { name: 'Cedar Rod', price: 110, power: 1.18, control: 1.15 },
  { name: 'Carbon Ember Rod', price: 340, power: 1.38, control: 1.32 },
  { name: 'Master Angler Rod', price: 800, power: 1.6, control: 1.55 },
];
export const LINES = [
  { name: 'Hemp Line', price: 0, strength: 1.0 },
  { name: 'Braided Line', price: 90, strength: 1.35 },
  { name: 'Silksteel Line', price: 260, strength: 1.8 },
  { name: 'Dragonthread', price: 650, strength: 2.5 },
];
export const BAITS = [
  { id: 'worm', name: 'Garden Worm', price: 0, rare: 0, bite: 1.0, blurb: 'Honest and free.' },
  { id: 'shrimp', name: 'River Shrimp', price: 40, rare: 0.08, bite: 1.2, blurb: 'Faster bites, luckier water.' },
  { id: 'glow', name: 'Glow Lure', price: 140, rare: 0.2, bite: 0.95, blurb: 'Draws the strange ones up.' },
];

export const WEATHERS = [
  { id: 'golden', name: 'Golden Hour', icon: '☀', bite: 1.15, rare: 0.1 },
  { id: 'breeze', name: 'Lake Breeze', icon: '≋', bite: 1.0, rare: 0.02 },
  { id: 'rain', name: 'Soft Rain', icon: '☂', bite: 1.3, rare: 0.05 },
  { id: 'calm', name: 'Glass Calm', icon: '◌', bite: 0.9, rare: 0.08 },
];

// Quests invite exploring the lake, not grinding casts.
export const QUESTS = [
  { id: 'wander', text: 'Land a fish at each of the 3 places', target: 3, reward: 130, metric: 'places' },
  { id: 'value', text: 'Catch 250 coins of fish', target: 250, reward: 90, metric: 'value' },
  { id: 'rare', text: 'Land a 4-star fish or better', target: 4, reward: 140, metric: 'stars' },
  { id: 'heavy', text: 'Land a fish over 4 kg', target: 4, reward: 110, metric: 'kg' },
  { id: 'variety', text: 'Catch 4 different species', target: 4, reward: 100, metric: 'species' },
];

export const DAY_CASTS = 14;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
// GSAP-style easing vocabulary, hand-rolled (no library, no network).
export const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
export const easeOutBack = (t) => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
export const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

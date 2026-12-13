// Emberlake Angler v1.1 — simulation.
// Places you walk to, fair rarity everywhere, hidden fish until the reveal,
// a luck (pity) meter, a species collection, exploring quests, onboarding
// hints and save/restore. Rendering reads this state; input writes intent.
import { BAITS, DAY_CASTS, LINES, PHASE, QUESTS, RODS, SPOTS, VIEW, WEATHERS, clamp, speciesAt, speciesById } from './config.js?v=2';

export { PHASE };

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export class World {
  constructor(seed = 7) {
    this.rng = makeRng(seed);
    this.seed = seed;
    this.time = 0;
    this.phase = PHASE.TITLE;
    this.screenFade = 0;
    this.coins = 85;
    this.day = 1;
    this.castsLeft = DAY_CASTS;
    this.spotIndex = 0;
    this.travel = null; // {from, to, t, dur} while walking the path
    this.rodTier = 0; this.lineTier = 0; this.baitId = 'worm';
    this.ownedBaits = new Set(['worm']);
    this.creel = [];
    this.log = [];
    this.collection = new Set(); // species ids ever landed (creel ???)
    this.luck = 0;               // pity meter 0..1
    this.dayValue = 0;
    this.bestKg = 0;
    this.weather = WEATHERS[0];
    this.quest = QUESTS[0]; this.questDone = false;
    this.panel = null; // 'shop' | 'log' | 'map' | null
    this.message = ''; this.messageT = 0;
    this.aimAngle = -0.62;
    this.charge = 0;
    this.rodBend = 0;
    this.steer = 0;
    this.reeling = false;
    this.shake = 0; // juice: small screen shake on strike/land
    this.bobber = { x: 0, y: 0, vx: 0, vy: 0, inWater: false, dip: 0 };
    this.line = { tension: 0, slack: 0, length: 0 };
    this.fish = null;
    this.swimmers = [];
    this.particles = [];
    this.rings = [];
    this.birds = [];
    this.caughtCard = null;
    this.combo = 0;
    this.stats = { casts: 0, bites: 0, hooked: 0, landed: 0, snapped: 0, escaped: 0, perfect: 0 };
    this.spawnAmbient();
    this.dealQuest();
  }

  get spot() { return SPOTS[this.spotIndex]; }
  get rod() { return RODS[this.rodTier]; }
  get lineGear() { return LINES[this.lineTier]; }
  get bait() { return BAITS.find((b) => b.id === this.baitId); }
  rodTip() { return { x: 302 + this.rodBend * 22, y: 164 - this.charge * 16 + this.rodBend * 38 }; }
  anglerHand() { return { x: 222, y: 238 }; }
  // Palette blend while travelling, so the walk visibly changes the place.
  paletteMix() {
    if (!this.travel) return { a: this.spot.palette, b: this.spot.palette, t: 0 };
    const t = clamp(this.travel.t / this.travel.dur, 0, 1);
    return { a: SPOTS[this.travel.from].palette, b: SPOTS[this.travel.to].palette, t };
  }

  say(text, seconds = 2.6) { this.message = text; this.messageT = seconds; }
  setPhase(p) { if (this.phase !== p) { this.phase = p; this.screenFade = Math.max(this.screenFade, 0.001); } }

  // ---- save / restore (localStorage handled by main, try/catch there) ----
  serialize() {
    return {
      coins: this.coins, day: this.day, rodTier: this.rodTier, lineTier: this.lineTier,
      baitId: this.baitId, ownedBaits: [...this.ownedBaits], luck: this.luck,
      collection: [...this.collection], bestKg: this.bestKg, spotIndex: this.spotIndex,
      stats: this.stats,
      log: this.log.slice(-60).map((c) => ({ speciesId: c.speciesId, kg: c.kg, value: c.value, stars: c.stars, day: c.day, spot: c.spot })),
    };
  }
  restore(data) {
    if (!data || typeof data !== 'object') return false;
    try {
      this.coins = Number(data.coins) || this.coins;
      this.day = Math.max(1, Number(data.day) || 1);
      this.rodTier = clamp(Number(data.rodTier) || 0, 0, RODS.length - 1);
      this.lineTier = clamp(Number(data.lineTier) || 0, 0, LINES.length - 1);
      if (BAITS.some((b) => b.id === data.baitId)) this.baitId = data.baitId;
      this.ownedBaits = new Set(['worm', ...(data.ownedBaits || [])]);
      this.luck = clamp(Number(data.luck) || 0, 0, 1);
      this.collection = new Set((data.collection || []).filter((id) => speciesById(id)));
      this.bestKg = Number(data.bestKg) || 0;
      this.spotIndex = clamp(Number(data.spotIndex) || 0, 0, SPOTS.length - 1);
      if (data.stats) this.stats = { ...this.stats, ...data.stats };
      this.log = (data.log || []).filter((c) => speciesById(c.speciesId))
        .map((c) => ({ ...c, name: speciesById(c.speciesId).name, species: speciesById(c.speciesId) }));
      this.spawnAmbient();
      return true;
    } catch { return false; }
  }

  dealQuest() {
    this.quest = QUESTS[Math.floor(this.rng() * QUESTS.length)];
    this.questDone = false;
  }
  questProgress() {
    const q = this.quest;
    if (q.metric === 'places') return new Set(this.creel.map((c) => c.spotId)).size;
    if (q.metric === 'value') return this.dayValue;
    if (q.metric === 'stars') return this.creel.reduce((m, c) => Math.max(m, c.stars), 0);
    if (q.metric === 'kg') return Math.floor(this.creel.reduce((m, c) => Math.max(m, c.kg), 0) * 10) / 10;
    if (q.metric === 'species') return new Set(this.creel.map((c) => c.speciesId)).size;
    return 0;
  }
  checkQuest() {
    if (this.questDone) return;
    if (this.questProgress() >= this.quest.target) {
      this.questDone = true;
      this.coins += this.quest.reward;
      this.say(`Quest complete! +${this.quest.reward} coins`, 3.4);
    }
  }

  spawnAmbient() {
    this.swimmers = [];
    for (let i = 0; i < 23; i++) this.swimmers.push(this.newSwimmer(true));
    this.birds = [];
    for (let i = 0; i < 7; i++) this.birds.push({ x: this.rng() * VIEW.width, y: 40 + this.rng() * 110, v: 14 + this.rng() * 22, ph: this.rng() * 9 });
  }

  // Fair tables: rarity first (40/40/20 everywhere), then a species of this
  // place. Luck meter, bait and weather only nudge the rare slice.
  rareChance() {
    return clamp(0.2 + this.luck * 0.28 + this.bait.rare * 0.45 + this.weather.rare * 0.35, 0.2, 0.58);
  }
  pickSpecies() {
    const rare = this.rareChance();
    const roll = this.rng();
    const tier = roll < rare ? 'rare' : roll < rare + 0.4 ? 'mid' : 'common';
    const pool = speciesAt(this.spot.id, tier);
    return pool[Math.floor(this.rng() * pool.length)];
  }
  newSwimmer(anywhere = false) {
    const sp = this.pickSpecies();
    const dir = this.rng() < 0.5 ? -1 : 1;
    return {
      species: sp, x: anywhere ? 330 + this.rng() * 900 : (dir > 0 ? 320 : 1260),
      y: VIEW.waterY + 46 + sp.depth * 330 + (this.rng() - 0.5) * 40,
      dir, speed: 22 + this.rng() * 34, ph: this.rng() * 9, scale: 0.62 + this.rng() * 0.85,
      interest: 0, state: 'cruise',
    };
  }

  startDay() {
    this.castsLeft = DAY_CASTS;
    this.creel = []; this.dayValue = 0;
    this.weather = WEATHERS[Math.floor(this.rng() * WEATHERS.length)];
    this.dealQuest();
    this.panel = null;
    this.setPhase(PHASE.AIM);
    this.say(`Day ${this.day} · ${this.weather.name} — ${this.quest.text}`, 3.6);
  }
  startGame() { this.startDay(); }

  // Walk to a place: 1.6s journey, palette cross-fades, name announced.
  setSpot(i) {
    i = clamp(i, 0, SPOTS.length - 1);
    if (i === this.spotIndex || this.travel) { this.panel = null; return; }
    if (this.phase !== PHASE.AIM && this.phase !== PHASE.TITLE) return;
    this.panel = null;
    this.travel = { from: this.spotIndex, to: i, t: 0, dur: 1.6 };
    this.phase = PHASE.TRAVEL;
    this.say(`Walking to ${SPOTS[i].name}…`, 1.7);
  }
  arriveSpot() {
    this.spotIndex = this.travel.to;
    this.travel = null;
    this.spawnAmbient();
    this.phase = PHASE.AIM;
    this.say(`${this.spot.name} — ${this.spot.blurb}`, 3.2);
  }

  beginCharge() {
    if (this.phase !== PHASE.AIM) return;
    this.phase = PHASE.CHARGE; this.charge = 0;
  }
  releaseCast() {
    if (this.phase !== PHASE.CHARGE) return;
    const power = (0.35 + this.charge * 0.85) * this.rod.power;
    const tip = this.rodTip();
    this.bobber = {
      x: tip.x, y: tip.y,
      vx: Math.cos(this.aimAngle) * 620 * power,
      vy: Math.sin(this.aimAngle) * 620 * power,
      inWater: false, dip: 0,
    };
    this.stats.casts++;
    this.phase = PHASE.FLY;
    this.charge = 0;
    this.waitT = 0; this.biteAt = 0; this.nibbles = 0;
    this.interested = null;
  }

  splash(x, y, big = false) {
    this.rings.push({ x, y, r: 4, max: big ? 74 : 44, a: 0.75 });
    for (let i = 0; i < (big ? 26 : 14); i++) {
      this.particles.push({
        x, y, vx: (this.rng() - 0.5) * 190, vy: -60 - this.rng() * 170,
        life: 0.55 + this.rng() * 0.4, t: 0, kind: 'drop', size: 2 + this.rng() * 3,
      });
    }
  }
  burst(x, y, kind, n = 22) {
    for (let i = 0; i < n; i++) {
      const a = this.rng() * Math.PI * 2, v = 40 + this.rng() * 190;
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 70, life: 0.7 + this.rng() * 0.6, t: 0, kind, size: 2.5 + this.rng() * 4 });
    }
  }

  scheduleBite() {
    const speed = this.spot.biteSpeed * this.bait.bite * this.weather.bite;
    // Onboarding: the very first casts bite fast and kind (<60s to a fish).
    const firstTimer = this.stats.landed === 0 && this.stats.casts <= 2;
    this.biteAt = this.time + (firstTimer ? 1.1 + this.rng() * 1.2 : (2.2 + this.rng() * 3.6) / speed);
    this.nibbleAt = this.time + (firstTimer ? 0.45 : 0.9 / speed);
    let sp = this.pickSpecies();
    if (firstTimer) { const pool = speciesAt(this.spot.id, 'common'); sp = pool[Math.floor(this.rng() * pool.length)]; }
    this.interested = {
      species: sp, x: this.bobber.x + (this.rng() < 0.5 ? -260 : 260),
      y: VIEW.waterY + 60 + sp.depth * 320, dir: 1, speed: 90, ph: this.rng() * 9,
      scale: 0.9 + this.rng() * 0.5, interest: 1, state: 'approach',
    };
    this.swimmers.push(this.interested);
  }

  // What the player may know before the reveal: size + movement, no name.
  shadowHint() {
    if (!this.fish) return '';
    const kg = this.fish.kg;
    const size = kg < 0.9 ? 'small' : kg < 3 ? 'medium' : 'LARGE';
    const move = { dart: 'darting in quick bursts', heavy: 'pulling slow and heavy', turn: 'turning side to side' }[this.spot.fightStyle];
    return `Something ${size} is on the line — ${move}…`;
  }

  hookAttempt() {
    if (this.phase === PHASE.BITE) {
      // Strike timing matters: late strikes can slip the hook.
      const w = this.biteWindow;
      if (w < 0.16 && this.rng() < 0.35) {
        this.say('Too late — the hook slipped out!', 2.2);
        this.luck = clamp(this.luck + 0.05, 0, 1);
        this.swimmers = this.swimmers.filter((s) => s !== this.interested);
        this.nextCastOrDayEnd();
        return 'slipped';
      }
      const quality = w > 0.42 ? 'PERFECT HOOK!' : w > 0.18 ? 'Hooked!' : 'Just in time!';
      if (quality.startsWith('PERFECT')) this.stats.perfect++;
      this.stats.hooked++;
      const sp = this.interested.species;
      const kg = Math.round((sp.kg[0] + Math.pow(this.rng(), 1.6) * (sp.kg[1] - sp.kg[0])) * 100) / 100;
      this.fish = {
        species: sp, kg, x: this.interested.x, y: this.interested.y,
        dir: this.interested.dir,
        stamina: (0.55 + sp.fight * 0.75 + kg * 0.06) * (quality.startsWith('PERFECT') ? 0.88 : 1),
        runT: 0, runDir: 1, ph: this.rng() * 9, scale: 0.8 + Math.min(0.85, kg * 0.13),
        value: Math.round(sp.value * (0.7 + kg / sp.kg[1]) * (1 + (sp.stars - 1) * 0.12)),
      };
      this.line = { tension: 0.34, slack: 0, length: Math.hypot(this.fish.x - 238, this.fish.y - 200) };
      this.swimmers = this.swimmers.filter((s) => s !== this.interested);
      this.phase = PHASE.FIGHT;
      this.shake = Math.max(this.shake, 0.35);
      this.say(quality, 1.6);
      this.splash(this.fish.x, VIEW.waterY + 4, true);
      return 'hooked';
    }
    if (this.phase === PHASE.WAIT) { this.say('Too soon — wait for the dip and the !', 1.8); return 'early'; }
    return 'none';
  }

  landFish() {
    const f = this.fish;
    const isNew = !this.collection.has(f.species.id);
    const entry = {
      speciesId: f.species.id, name: f.species.name, kg: f.kg, value: f.value,
      stars: f.species.stars, day: this.day, spot: this.spot.name, spotId: this.spot.id,
      species: f.species, isNew,
    };
    this.creel.push(entry);
    this.log.push(entry);
    this.collection.add(f.species.id);
    this.dayValue += f.value;
    this.coins += f.value;
    this.bestKg = Math.max(this.bestKg, f.kg);
    this.stats.landed++;
    this.combo++;
    // Pity: ordinary catches fill the luck meter, a rare empties it.
    this.luck = f.species.tier === 'rare' ? 0 : clamp(this.luck + 0.09, 0, 1);
    this.caughtCard = { ...entry, t: 0, count: this.creel.length };
    this.phase = PHASE.CAUGHT;
    this.shake = Math.max(this.shake, f.species.tier === 'rare' ? 0.5 : 0.25);
    this.splash(300, VIEW.waterY + 3, true);
    this.burst(300, 250, 'spark', f.species.tier === 'rare' ? 46 : 30);
    this.checkQuest();
  }
  loseFish(reason) {
    if (reason === 'snap') this.stats.snapped++; else this.stats.escaped++;
    this.combo = 0;
    this.luck = clamp(this.luck + 0.06, 0, 1);
    this.phase = PHASE.LOST;
    this.lostT = 0;
    this.say(reason === 'snap' ? 'The line snapped! Ease off when it runs.' : 'It shook the hook. Keep gentle tension.', 3);
    if (this.fish) this.burst(this.fish.x, this.fish.y, 'drop', 18);
    this.fish = null;
  }
  nextCastOrDayEnd() {
    this.fish = null; this.caughtCard = null; this.panel = null;
    this.castsLeft--;
    if (this.castsLeft <= 0) { this.setPhase(PHASE.DAYEND); }
    else this.phase = PHASE.AIM;
  }

  buy(kind) {
    if (kind === 'rod' && this.rodTier < RODS.length - 1) {
      const next = RODS[this.rodTier + 1];
      if (this.coins < next.price) return this.say(`Need ${next.price} coins for the ${next.name}`, 2), false;
      this.coins -= next.price; this.rodTier++; this.say(`${next.name} equipped — longer, steadier casts`, 2.6); return true;
    }
    if (kind === 'line' && this.lineTier < LINES.length - 1) {
      const next = LINES[this.lineTier + 1];
      if (this.coins < next.price) return this.say(`Need ${next.price} coins for ${next.name}`, 2), false;
      this.coins -= next.price; this.lineTier++; this.say(`${next.name} spooled — tension limit up`, 2.6); return true;
    }
    if (kind.startsWith('bait:')) {
      const bait = BAITS.find((b) => b.id === kind.slice(5));
      if (!this.ownedBaits.has(bait.id)) {
        if (this.coins < bait.price) return this.say(`Need ${bait.price} coins for ${bait.name}`, 2), false;
        this.coins -= bait.price; this.ownedBaits.add(bait.id);
      }
      this.baitId = bait.id; this.say(`${bait.name} on the hook`, 2); return true;
    }
    return false;
  }

  // Onboarding hint for the current moment (first minutes only).
  hint() {
    if (this.stats.landed >= 2) return '';
    switch (this.phase) {
      case PHASE.AIM: return 'Hold to charge your cast, release to throw — aim with mouse / finger';
      case PHASE.CHARGE: return 'Release to cast!';
      case PHASE.WAIT: return 'Watch the bobber… small dips are nibbles';
      case PHASE.BITE: return 'STRIKE now — tap / SPACE!';
      case PHASE.FIGHT: return 'Hold to reel when calm · release when it runs · steer A/D';
      default: return '';
    }
  }

  update(dt) {
    this.time += dt;
    if (this.messageT > 0) this.messageT -= dt;
    if (this.screenFade > 0) this.screenFade = Math.max(0, this.screenFade - dt * 2.4);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 1.8);
    if (this.phase === PHASE.TRAVEL && this.travel) {
      this.travel.t += dt;
      if (this.travel.t >= this.travel.dur) this.arriveSpot();
    }
    for (const s of this.swimmers) {
      s.ph += dt * 6;
      if (s.state === 'approach' && this.bobber.inWater) {
        const tx = this.bobber.x, ty = VIEW.waterY + 34 + s.species.depth * 120;
        const dx = tx - s.x, dy = ty - s.y, d = Math.hypot(dx, dy) || 1;
        const sp = Math.min(150, 40 + d * 0.55);
        s.x += (dx / d) * sp * dt; s.y += (dy / d) * sp * dt;
        s.dir = dx >= 0 ? 1 : -1;
        if (d < 26) { s.x += Math.sin(this.time * 3 + s.ph) * 14 * dt; }
      } else {
        s.x += s.dir * s.speed * dt;
        s.y += Math.sin(this.time * 1.4 + s.ph) * 9 * dt;
        if (s.x > 1290) s.dir = -1;
        if (s.x < 318) s.dir = 1;
      }
    }
    for (const b of this.birds) { b.x += b.v * dt; b.ph += dt * 7; if (b.x > 1330) { b.x = -40; b.y = 36 + this.rng() * 110; } }
    this.particles = this.particles.filter((p) => (p.t += dt) < p.life);
    for (const p of this.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.kind === 'drop' ? 520 : 190) * dt; }
    this.rings = this.rings.filter((r) => (r.r += dt * 68) < r.max);
    for (const r of this.rings) r.a = 0.75 * (1 - r.r / r.max);

    if (this.phase === PHASE.CHARGE) {
      this.charge = clamp(this.charge + dt * 0.85, 0, 1);
      this.rodBend = this.charge * 0.8;
    } else if (this.phase !== PHASE.FIGHT) {
      this.rodBend += (0 - this.rodBend) * Math.min(1, dt * 7);
    }

    if (this.phase === PHASE.FLY) {
      const b = this.bobber;
      b.vy += 760 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.y >= VIEW.waterY + 2 && b.vy > 0) {
        b.y = VIEW.waterY + 2; b.inWater = true;
        const dist = Math.round((b.x - 238) / 9);
        this.splash(b.x, VIEW.waterY + 3, Math.abs(b.vx) > 430);
        this.phase = PHASE.WAIT;
        this.say(dist > 62 ? `Long cast — ${dist} m out` : `Cast ${dist} m out. Watch the bobber…`, 2.2);
        this.scheduleBite();
      }
      if (b.x > 1264) { b.x = 1264; b.vx *= -0.25; }
    }

    if (this.phase === PHASE.WAIT) {
      const b = this.bobber;
      b.dip = Math.max(0, b.dip - dt * 3);
      if (this.time >= this.nibbleAt && this.time < this.biteAt) {
        if (Math.sin(this.time * 7) > 0.86) { b.dip = 0.55; if (this.rng() < 0.3) this.rings.push({ x: b.x, y: VIEW.waterY + 3, r: 3, max: 30, a: 0.5 }); }
      }
      if (this.time >= this.biteAt) {
        this.phase = PHASE.BITE;
        this.biteWindow = 0.85;
        this.stats.bites++;
        b.dip = 1;
        this.splash(b.x, VIEW.waterY + 3);
      }
    }
    if (this.phase === PHASE.BITE) {
      this.bobber.dip = 1;
      this.biteWindow -= dt;
      if (this.biteWindow <= 0) {
        this.say('It stole the bait… strike on the !', 2.4);
        this.luck = clamp(this.luck + 0.04, 0, 1);
        this.swimmers = this.swimmers.filter((s) => s !== this.interested);
        this.nextCastOrDayEnd();
      }
    }

    if (this.phase === PHASE.FIGHT && this.fish) this.updateFight(dt);
    if (this.phase === PHASE.CAUGHT && this.caughtCard) this.caughtCard.t += dt;
    if (this.phase === PHASE.LOST) { this.lostT += dt; if (this.lostT > 1.5) this.nextCastOrDayEnd(); }
  }

  updateFight(dt) {
    const f = this.fish;
    const style = this.spot.fightStyle;
    f.ph += dt * (7 + f.species.fight * 5);
    f.runT -= dt;
    if (f.runT <= 0) {
      // Place character: shallows dart (short frequent), deep pulls heavy
      // (long surges), pier turns (direction flips often).
      if (style === 'dart') { f.runT = 0.45 + this.rng() * 0.7; f.surging = this.rng() < 0.55; }
      else if (style === 'heavy') { f.runT = 1.4 + this.rng() * 1.6; f.surging = this.rng() < 0.5 + f.species.fight * 0.2; }
      else { f.runT = 0.7 + this.rng() * 0.9; f.surging = this.rng() < 0.48; }
      f.runDir = style === 'turn' && this.rng() < 0.65 ? -f.runDir : (this.rng() < 0.5 ? -1 : 1);
    }
    const tired = clamp(1 - f.stamina, 0, 1);
    const stylePull = style === 'heavy' ? 1.18 : style === 'dart' ? 0.92 : 1.0;
    const fishPull = f.species.fight * stylePull * (f.surging ? 1.25 : 0.55) * (1 - tired * 0.55);
    const steerHelp = this.steer !== 0 && Math.sign(this.steer) !== Math.sign(f.runDir) ? 0.2 : 0;
    const reelGain = this.reeling ? 0.17 * this.rod.control : 0;
    this.line.tension = clamp(
      this.line.tension + (fishPull * 0.5 + reelGain - steerHelp - (this.reeling ? 0 : 0.3)) * dt / this.lineGear.strength,
      0, 1.25,
    );
    this.rodBend += (clamp(this.line.tension, 0, 1) - this.rodBend) * Math.min(1, dt * 9);
    const dist = Math.hypot(f.x - 238, f.y - 205);
    if (this.reeling && this.line.tension < 0.92) {
      f.stamina -= dt * (0.16 + this.rod.control * 0.1) * (f.surging ? 0.35 : 1);
      const pull = 84 * this.rod.control * dt;
      f.x += (252 - f.x) / (dist || 1) * pull;
      f.y += (VIEW.waterY + 26 - f.y) / (dist || 1) * pull * 0.55;
    } else if (f.surging) {
      const speedMul = style === 'dart' ? 1.25 : style === 'heavy' ? 0.85 : 1.05;
      f.x += f.runDir * (95 + f.species.fight * 85) * speedMul * dt;
      f.y += Math.sin(this.time * (style === 'turn' ? 3.4 : 2.2) + f.ph) * (style === 'turn' ? 70 : 46) * dt;
      f.stamina -= dt * 0.045;
    } else {
      f.x += f.runDir * 34 * dt;
      f.y += Math.sin(this.time * 1.8 + f.ph) * 26 * dt;
    }
    f.x = clamp(f.x, 330, 1246);
    f.y = clamp(f.y, VIEW.waterY + 30, VIEW.height - 44);
    f.dir = this.reeling ? -1 : f.runDir;
    this.line.length = Math.hypot(f.x - 238, f.y - 205);
    if (this.rng() < dt * (f.kg > 3 ? 10 : 6) && f.y < VIEW.waterY + 70) this.splash(f.x, VIEW.waterY + 3, f.kg > 3);
    if (this.line.tension >= 1) { this.snapT = (this.snapT || 0) + dt; if (this.snapT > 0.55) return this.loseFish('snap'); }
    else this.snapT = 0;
    if (this.line.tension <= 0.02 && !this.reeling) { this.line.slack += dt; if (this.line.slack > 3.4) return this.loseFish('escape'); }
    else this.line.slack = Math.max(0, this.line.slack - dt * 2);
    if (dist < 118 || f.stamina <= 0 && dist < 240) this.landFish();
  }

  summary() {
    return {
      day: this.day, casts: DAY_CASTS, landed: this.creel.length,
      value: this.dayValue, coins: this.coins, bestKg: this.creel.reduce((m, c) => Math.max(m, c.kg), 0),
      quest: this.quest.text, questDone: this.questDone,
      species: new Set(this.creel.map((c) => c.speciesId)).size,
      places: new Set(this.creel.map((c) => c.spotId)).size,
      collection: this.collection.size,
    };
  }
}

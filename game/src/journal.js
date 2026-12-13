// Emberlake Angler — the angler's journal: short field notes per place
// and per species, shown on the map and in the collection. Pure data +
// tiny helpers; the renderer decides where the words sit.

export const PLACE_NOTES = {
  shallows: [
    'Frogs keep time here. When they stop, something is moving.',
    'Warm water, quick shadows. The reeds hide more than they show.',
    'Dragonflies stitch the surface at dusk — cast where they gather.',
  ],
  deep: [
    'The braziers mark the old channel. Heavy things sleep below.',
    'Cold water, slow pulls. Patience is a kind of strength here.',
    'Embers drift on the current long after the fire is out.',
  ],
  pier: [
    'Lanterns double themselves in the water. Fish rise to the copy.',
    'The moon makes its own path. Strange fish walk it.',
    'Fireflies first, then the bite. It is always in that order.',
  ],
};

export const SPECIES_NOTES = {
  minnow: 'A spark with fins. Bites first, thinks later.',
  dace: 'Silver flash in the reeds, gone before the ring closes.',
  perch: 'Copper bars, stubborn heart. Fights above its weight.',
  pike: 'The reed ambush. One lunge decides everything.',
  carp: 'Carries a lantern glow in its scales at dusk.',
  rudd: 'Gold on gold. The shallows keep one for the lucky.',
  chub: 'Slate-grey and unbothered by cold water.',
  grayling: 'A sail for a fin, violet at the edges.',
  trout: 'Dusk-coloured, deep-hearted, honest fight.',
  eel: 'It does not run. It simply refuses, at length.',
  catfish: 'Whiskers first. The mud remembers every hook.',
  sturgeon: 'Older than the cabin. Older than the path, maybe.',
  smelt: 'Violet glass. A mouthful of moonlight.',
  bleak: 'Pearl-white, quick as a blink in still water.',
  bream: 'Night-blue and broad. Turns like a slow door.',
  koi: 'White with ember patches. The pier\'s quiet royalty.',
  glowfish: 'It brings its own lantern down into the dark.',
  tench: 'Starfall green. Rare, heavy, worth the wait.',
};

// Deterministic note for a place on a given day, so the journal feels
// written over time rather than shuffled at random.
export function placeNote(placeId, day = 1) {
  const notes = PLACE_NOTES[placeId] || [];
  if (!notes.length) return '';
  return notes[Math.abs(day - 1) % notes.length];
}

export function speciesNote(speciesId) {
  return SPECIES_NOTES[speciesId] || 'No notes yet. The lake is keeping this one.';
}

// One-line journal entry for the most recent catch, used in the log.
export function journalLine(entry) {
  if (!entry) return 'The journal is blank. Cast, and write the first line.';
  const starWord = entry.stars >= 5 ? 'a legend' : entry.stars >= 4 ? 'a rare one'
    : entry.stars >= 3 ? 'a fine fish' : entry.stars >= 2 ? 'a good fish' : 'a small beginning';
  return `Day ${entry.day}, ${entry.spot}: ${entry.name}, ${entry.kg.toFixed(2)} kg — ${starWord}.`;
}

export const WEATHER_NOTES = {
  golden: 'Golden hour: the water holds the light a little longer.',
  breeze: 'Lake breeze: rings travel, bobbers wander, fish follow.',
  rain: 'Soft rain: the surface breaks, and shy fish grow brave.',
  calm: 'Glass calm: every shadow is honest today.',
};

export function weatherNote(weatherId) {
  return WEATHER_NOTES[weatherId] || 'The lake decides the mood; the angler adapts.';
}

// End-of-day journal paragraph, assembled from what actually happened.
export function dayJournal(summary, questDone) {
  const lines = [];
  if (summary.landed === 0) {
    lines.push('Nothing landed. The shadows won today, but the path is still there tomorrow.');
  } else if (summary.landed >= 8) {
    lines.push(`A heavy creel: ${summary.landed} fish counted, one by one, into the basket.`);
  } else {
    lines.push(`${summary.landed} fish landed and counted. A honest day's work.`);
  }
  if (summary.places >= 3) lines.push('All three places visited — shallows, deep and pier each gave something.');
  else if (summary.places === 2) lines.push('Two places fished. The third keeps its secret until tomorrow.');
  else lines.push('One place, fished well. The path still has two more bends.');
  if (summary.bestKg >= 4) lines.push(`The big one weighed ${summary.bestKg.toFixed(2)} kg. The rod remembers.`);
  if (questDone) lines.push('Quest complete. The lake pays its debts.');
  lines.push(`Day's worth: ${summary.value} coins. Collection stands at ${summary.collection} species.`);
  return lines;
}

// Luck meter wording, so the pity system reads as story, not numbers.
export function luckWord(luck) {
  if (luck >= 0.99) return 'the water feels generous';
  if (luck >= 0.66) return 'something rare is near';
  if (luck >= 0.33) return 'luck is gathering';
  if (luck > 0) return 'a little luck saved';
  return 'fresh water, fresh luck';
}

// A short blessing for the first cast of the day, by place.
export function firstCastLine(placeId) {
  switch (placeId) {
    case 'shallows': return 'First cast among the reeds. The frogs approve.';
    case 'deep': return 'First cast into the channel. The braziers watch.';
    case 'pier': return 'First cast under the lanterns. The moon approves.';
    default: return 'First cast of the day. The lake is listening.';
  }
}

// What the shadow might be, in journal words, before the reveal.
export function shadowLine(kg, fightStyle) {
  const size = kg < 0.9 ? 'a small shadow' : kg < 3 ? 'a middling shadow' : 'a great shadow';
  const move = fightStyle === 'dart' ? 'darting'
    : fightStyle === 'heavy' ? 'pulling like a stone' : 'turning, always turning';
  return `${size}, ${move} — the journal holds its breath.`;
}

// Collection summary sentence for the log header.
export function collectionLine(known, total) {
  if (known === 0) return 'No species landed yet — every shadow is a question.';
  if (known >= total) return 'The whole lake, named. Every shadow answered.';
  if (known >= total * 0.66) return 'Most shadows have names now. The rest are hiding well.';
  if (known >= total * 0.33) return 'A third of the lake is known. Keep walking the path.';
  return 'The first names are in. The lake is mostly shadow still.';
}

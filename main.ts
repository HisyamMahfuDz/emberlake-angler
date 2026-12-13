// Emberlake Angler — hand-in program (Node 22, standard library only).
// Copies game/ and screenshots/ beside this file into the output folder
// (/output in the grader, MAKEFUN_OUTPUT_DIR elsewhere) and writes the
// dossier with the vendored make.fun library, byte for byte as rebuilt.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`dossier.json written (${dossier.length} bytes)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}

// Emberlake Angler v1.2 — one lake, three hours: Reed Shallows under a
// big low sun, Ember Deep on its cliff ledge, Moonlit Pier on its long
// diagonal deck, joined by a lantern-iris walk along the shore path.
export const EMBERLAKE_VERSION = 'v1.2';
export const EMBERLAKE_PLACES = ['Reed Shallows', 'Ember Deep', 'Moonlit Pier'] as const;

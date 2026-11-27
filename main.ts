// SKY DUEL — Dawn Dogfight, a best-flight-game-20261126-0057 entry.
//
// The game is plain static files under game/ (index.html plus ES modules and one
// vendored three.min.js), so it plays offline in a desktop browser with no build
// step. This program is the handover: it stages game/ and screenshots/ into the
// grading output directory and writes the dossier there with the kit's library.
//
// Run it outside the grader with an override for the output directory:
//   MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const destination = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function stage(sourceDir, targetDir) {
  if (!existsSync(sourceDir)) return;
  mkdirSync(targetDir, { recursive: true });
  cpSync(sourceDir, targetDir, { recursive: true });
}

mkdirSync(destination, { recursive: true });
stage(join(repoRoot, 'game'), join(destination, 'game'));
stage(join(repoRoot, 'screenshots'), join(destination, 'screenshots'));

const dossier = buildDossier(destination, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(destination, 'dossier.json'), dossier);

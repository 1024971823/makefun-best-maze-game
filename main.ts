import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repository = dirname(fileURLToPath(import.meta.url));
const destination = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

function buildOfflineGame(): void {
  if (destination === repository || destination.startsWith(resolve(repository, 'game') + '/')) {
    throw new Error('Output must be separate from the game source.');
  }
  mkdirSync(destination, { recursive: true });
  for (const directory of ['game', 'screenshots']) {
    rmSync(resolve(destination, directory), { recursive: true, force: true });
    cpSync(resolve(repository, directory), resolve(destination, directory), { recursive: true });
  }
  const dossier = buildDossier(destination, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  writeFileSync(resolve(destination, 'dossier.json'), dossier);
}

buildOfflineGame();

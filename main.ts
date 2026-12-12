// Lanternfall — The Sunken Vault: hand-in program for the make.fun maze bounty.
// Copies game/ and screenshots/ from this repository into the output directory
// (MAKEFUN_OUTPUT_DIR outside the grader, /output inside it) and writes
// dossier.json with the kit's buildDossier, byte for byte as the gate rebuilds it.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function countTree(dir: string): { files: number; bytes: number } {
  let files = 0;
  let bytes = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      const sub = countTree(path);
      files += sub.files;
      bytes += sub.bytes;
    } else if (entry.isFile()) {
      files += 1;
      bytes += statSync(path).size;
    }
  }
  return { files, bytes };
}

function main(): void {
  const repoDir = dirname(fileURLToPath(import.meta.url));
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
  const gameDir = join(repoDir, 'game');
  const shotsDir = join(repoDir, 'screenshots');

  if (!existsSync(join(gameDir, 'index.html'))) {
    throw new Error(`game/index.html not found next to main.ts (looked in ${gameDir})`);
  }
  if (!existsSync(shotsDir)) {
    throw new Error(`screenshots/ not found next to main.ts (looked in ${shotsDir})`);
  }
  const shotFiles = readdirSync(shotsDir).filter((name) => /\.(png|jpe?g)$/i.test(name));
  if (shotFiles.length < 3 || shotFiles.length > 4) {
    throw new Error(`screenshots/ must hold 3 or 4 images, found ${shotFiles.length}`);
  }

  // The output directory itself belongs to the grader: create it if missing,
  // never remove or chmod it. Only our own copies inside it are written.
  mkdirSync(outDir, { recursive: true });
  cpSync(gameDir, join(outDir, 'game'), { recursive: true });
  cpSync(shotsDir, join(outDir, 'screenshots'), { recursive: true });

  const dossier = buildDossier(outDir, CAPS);
  writeFileSync(join(outDir, 'dossier.json'), dossier);

  const game = countTree(join(outDir, 'game'));
  const shots = countTree(join(outDir, 'screenshots'));
  console.log('Lanternfall hand-in complete');
  console.log(`  game/        ${game.files} files, ${game.bytes} bytes`);
  console.log(`  screenshots/ ${shots.files} files, ${shots.bytes} bytes`);
  console.log(`  dossier.json ${Buffer.byteLength(dossier)} bytes`);
  console.log(`  output       ${outDir}`);
}

try {
  main();
} catch (error) {
  console.error(`main.ts failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}

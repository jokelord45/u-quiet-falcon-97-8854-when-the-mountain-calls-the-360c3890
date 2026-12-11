// When the Mountain Calls — hand-in program for the ASCII roguelike entry.
//
// The game itself lives as plain static files under game/ and plays offline
// in a desktop browser; this program never runs the game. Its one job is
// the hand-in the rules describe: copy game/ and screenshots/ into the
// output folder, then let the vendored make.fun library describe exactly
// those copied files as dossier.json, so the gate rebuilding the dossier
// from the same folders gets the same bytes back.
//
// Two runs must write identical bytes, so the walk below is sorted by
// name, copies file contents verbatim, and stamps nothing with the clock.

import { copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// The repository root is wherever this file sits, never the caller's cwd:
// the grader may launch the program from somewhere else entirely.
const passRoot = dirname(fileURLToPath(import.meta.url));

// Local runs point MAKEFUN_OUTPUT_DIR at a scratch folder; in the grading
// sandbox the variable is absent and /output is the writable hand-in tray.
const handInTray = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

// Caps straight from this bounty's rules: dossier text capped at 160 KiB,
// three or four screenshots of at most 256 KiB each, and a game tree of at
// most 993 entries / 48 MiB with no path longer than 1,000 UTF-8 bytes.
const mountainCaps = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

type TrailTally = { folders: number; files: number; bytes: number };

// Refuse loudly rather than hand in a half-copied pass: a missing folder
// or a symlink (the gate wants plain files only) stops the whole run.
function insistOnPlainFolder(folder: string, label: string): void {
  if (!existsSync(folder)) {
    throw new Error(`mountain hand-in: ${label} is missing at ${folder}`);
  }
  const facts = lstatSync(folder);
  if (facts.isSymbolicLink() || !facts.isDirectory()) {
    throw new Error(`mountain hand-in: ${label} must be a plain folder, not a link or file`);
  }
}

// Copy one tree file by file in name order. Sorting keeps both grading
// runs walking the pass in the same sequence, and refusing symlinks here
// mirrors the gate instead of discovering them after submission.
function copyTrail(fromDir: string, toDir: string, tally: TrailTally): void {
  mkdirSync(toDir, { recursive: true });
  tally.folders += 1;
  const entries = readdirSync(fromDir, { withFileTypes: true })
    .sort((left, right) => (left.name < right.name ? -1 : left.name > right.name ? 1 : 0));
  for (const entry of entries) {
    const sourcePath = join(fromDir, entry.name);
    const targetPath = join(toDir, entry.name);
    if (entry.isSymbolicLink()) {
      throw new Error(`mountain hand-in: refusing to copy the symlink ${sourcePath}`);
    }
    if (entry.isDirectory()) {
      copyTrail(sourcePath, targetPath, tally);
    } else if (entry.isFile()) {
      copyFileSync(sourcePath, targetPath);
      tally.files += 1;
      tally.bytes += lstatSync(sourcePath).size;
    } else {
      throw new Error(`mountain hand-in: ${sourcePath} is neither a plain file nor a folder`);
    }
  }
}

// The cover is the first screenshot by name, so count the renders before
// copying: this bounty hands in three or four, never two and never five.
function countRenders(shotsDir: string): string[] {
  const names = readdirSync(shotsDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .sort();
  if (names.length < 3 || names.length > 4) {
    throw new Error(`mountain hand-in: expected 3 or 4 screenshots, found ${names.length}`);
  }
  for (const name of names) {
    if (!/\.(png|jpe?g)$/i.test(name)) {
      throw new Error(`mountain hand-in: screenshot ${name} is not a PNG or JPEG render`);
    }
  }
  return names;
}

function handInThePass(): void {
  const gameSource = join(passRoot, 'game');
  const shotsSource = join(passRoot, 'screenshots');
  insistOnPlainFolder(gameSource, 'game/');
  insistOnPlainFolder(shotsSource, 'screenshots/');
  if (!existsSync(join(gameSource, 'index.html'))) {
    throw new Error('mountain hand-in: game/index.html is missing, the pass has no door');
  }
  const renderNames = countRenders(shotsSource);

  // A tray inside game/ or screenshots/ would copy itself as it grows;
  // the grading sandbox never does this, but a local scratch run might.
  for (const guarded of [gameSource, shotsSource]) {
    if (handInTray === guarded || handInTray.startsWith(`${guarded}/`)) {
      throw new Error(`mountain hand-in: output folder ${handInTray} sits inside ${guarded}`);
    }
  }

  mkdirSync(handInTray, { recursive: true });
  const gameTally: TrailTally = { folders: 0, files: 0, bytes: 0 };
  copyTrail(gameSource, join(handInTray, 'game'), gameTally);
  const shotsTally: TrailTally = { folders: 0, files: 0, bytes: 0 };
  copyTrail(shotsSource, join(handInTray, 'screenshots'), shotsTally);

  // Build the dossier from the copies in the tray, not from the source
  // tree, so what is described is byte for byte what is handed in.
  const dossierBytes = buildDossier(handInTray, mountainCaps);
  // The gate also caps the finished dossier itself at 1.5 MiB; failing
  // here with the size named beats failing silently at the gate.
  if (dossierBytes.length > 1.5 * 1024 * 1024) {
    throw new Error(`mountain hand-in: dossier.json would be ${dossierBytes.length} bytes, over the 1.5 MiB cap`);
  }
  writeFileSync(join(handInTray, 'dossier.json'), dossierBytes);

  console.log(`mountain hand-in: game/ copied (${gameTally.files} files, ${gameTally.bytes} bytes)`);
  console.log(`mountain hand-in: screenshots/ copied (${renderNames.join(', ')})`);
  console.log(`mountain hand-in: dossier.json written (${dossierBytes.length} bytes) to ${handInTray}`);
}

handInThePass();

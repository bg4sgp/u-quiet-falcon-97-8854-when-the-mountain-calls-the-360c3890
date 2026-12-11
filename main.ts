// When the Mountain Calls — the hand-in program (Node 22, standard library only).
// The game is this directory's game/ folder: plain static files a desktop browser
// loads offline (game/index.html and its ES modules, no library, no network request).
// This program copies game/ and screenshots/ beside this file to /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored make.fun
// library. It runs twice in grading and both runs must write the same bytes, so it
// does nothing time- or order-dependent: the copies and the dossier are pure
// functions of the files on disk.
//
// Serve the game locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: only text_max_bytes shapes the bytes; the rest refuse an
// entry the scorer would refuse (more than 4 screenshots or one over 256 KiB; more
// than 993 files in game/ or 48 MiB of game files in all, or a path under game/
// over 1000 bytes: game/ counts beside /output's own 1000-entry cap, its
// screenshots/ and dossier.json).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
// Clear the last run's hand-in first: a file deleted from game/ or screenshots/
// since then must not survive into this run's /output, or two runs of the same
// commit would write different bytes.
rmSync(join(out, 'game'), { recursive: true, force: true });
rmSync(join(out, 'screenshots'), { recursive: true, force: true });
if (!existsSync(join(here, 'game', 'index.html'))) {
  console.error('main.ts: game/index.html is missing (the page a browser opens, at game/\'s root)');
  process.exitCode = 1;
} else {
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
}
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; print every one the local walk finds,
  // each with the cap it is over, and exit 1. The grader keeps a run's output from
  // you, so a local run (above) is where you read this before you submit.
  console.error(refusalReport(out, caps, err));
  process.exitCode = 1;
}

// ---- local refusal report: every cap the hand-in would break, one line each ----

function countTree(dir: string): { entries: number; bytes: number; paths: string[]; hasIndex: boolean; indexBytes: number; links: string[] } {
  const found = { entries: 0, bytes: 0, paths: [] as string[], hasIndex: false, indexBytes: 0, links: [] as string[] };
  const walk = (rel: string) => {
    let items;
    try {
      items = readdirSync(rel === '' ? dir : join(dir, rel), { withFileTypes: true });
    } catch {
      return;
    }
    for (const item of items) {
      const path = rel === '' ? item.name : `${rel}/${item.name}`;
      found.entries += 1;
      if (Buffer.byteLength(path) > 1000) found.paths.push(path);
      const full = join(dir, path);
      const st = lstatSync(full);
      if (st.isDirectory()) walk(path);
      else if (st.isFile()) {
        found.bytes += st.size;
        if (path === 'index.html') { found.hasIndex = true; found.indexBytes = st.size; }
      } else found.links.push(path);
    }
  };
  walk('');
  return found;
}

function refusalReport(dir: string, caps: DossierCaps, err: Error): string {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');
  const tree = countTree(join(dir, 'game'));
  if (tree.entries > (caps.game_max_files ?? Infinity)) found.push(`dossier cap: game/ has ${n(tree.entries)} files and directories (max ${n(caps.game_max_files ?? 0)})`);
  if (tree.bytes > (caps.game_max_bytes ?? Infinity)) found.push(`dossier cap: game/'s files come to ${n(tree.bytes)} bytes (max ${n(caps.game_max_bytes ?? 0)})`);
  if (!tree.hasIndex) found.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
  else if (tree.indexBytes > INDEX_HTML_MAX_BYTES) found.push(`dossier cap: game/index.html is ${n(tree.indexBytes)} bytes (max ${n(INDEX_HTML_MAX_BYTES)})`);
  for (const p of tree.paths.slice(0, 5)) found.push(`dossier cap: game/${p} is a path over 1000 bytes`);
  for (const p of tree.links.slice(0, 5)) found.push(`dossier: game/${p} is a symbolic link or special file (game/ holds plain files and directories only)`);
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  let shots: string[] = [];
  try {
    shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort();
  } catch {
    found.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  }
  if (shots.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  if (shots.length > maxShots) found.push(`dossier cap: screenshots/ has ${n(shots.length)} files (max ${n(maxShots)})`);
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of shots) {
    const bytes = lstatSync(join(shotsDir, name)).size;
    if (bytes > maxShotBytes) found.push(`dossier cap: screenshots/${name} is ${n(bytes)} bytes (max ${n(maxShotBytes)})`);
    const head = readFileSync(join(shotsDir, name)).subarray(0, 8);
    if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
      found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images)`);
    }
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}

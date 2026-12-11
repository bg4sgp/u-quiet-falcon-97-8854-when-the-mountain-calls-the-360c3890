// Take the game's screenshots with headless Chrome: serve game/, open each ?shot=
// scene with a virtual time budget so the autopilot finishes and the frame paints,
// then save a PNG. Usage: node take-shots.mjs <port>  (screenshots land in shots-png/)
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const port = process.argv[2] ?? '8080';
const chrome = '/home/hatch/.cache/puppeteer/chrome/linux-157.0.8103.78/chrome-linux64/chrome';
const shots = JSON.parse(readFileSync(join(here, 'shots.json'), 'utf8'));
mkdirSync(join(here, 'shots-png'), { recursive: true });

for (const shot of shots) {
  const url = `http://127.0.0.1:${port}/${shot.query}`;
  const out = join(here, 'shots-png', shot.name.replace(/\.jpg$/, '.png'));
  execFileSync(chrome, [
    '--headless=new', '--disable-gpu', '--no-sandbox',
    '--window-size=1280,720', '--hide-scrollbars',
    '--virtual-time-budget=15000',
    `--screenshot=${out}`, url,
  ], { stdio: 'inherit', timeout: 120000 });
  console.log('shot:', shot.name);
}

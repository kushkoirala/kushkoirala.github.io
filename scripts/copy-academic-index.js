import { rooms, route as labRoute } from '../src/gnc/routes.js';
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = resolve(root, 'dist/academic.html');

// One static page per academic wiki view, so direct loads and refreshes work on GitHub Pages.
const routes = ['', 'flight-control', 'mars-lander', 'mars-lander/pioneer', 'aida', 'jet-noise', ...rooms.map((_,i)=>labRoute(i))];

for (const route of routes) {
  const destination = resolve(root, 'dist/academic', route, 'index.html');
  mkdirSync(dirname(destination), { recursive: true });
  copyFileSync(source, destination);
}

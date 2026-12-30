import { rooms, route as labRoute } from '../src/gnc/routes.js';
import { designs } from '../src/orbital/designs.js';
import { copyFileSync, mkdirSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, resolve, relative, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = resolve(root, 'dist/academic.html');

// One static page per wiki view, so direct loads and refreshes work on GitHub Pages.
const routes = ['', 'flight-control', 'mars-lander', 'mars-lander/pioneer', 'aida', 'jet-noise', ...rooms.map((_, i) => labRoute(i)), ...designs.map((d) => d.slug)];

for (const route of routes) {
  const destination = resolve(root, 'dist/projects', route, 'index.html');
  mkdirSync(dirname(destination), { recursive: true });
  copyFileSync(source, destination);
}

// Old /academic/... addresses redirect to the matching /projects/... address.
const redirect = (target) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>Research &amp; Projects - Kushal Koirala</title>
    <link rel="canonical" href="https://kushkoirala.github.io${target}" />
    <meta http-equiv="refresh" content="0; url=${target}" />
    <script>location.replace(${JSON.stringify(target)} + location.search + location.hash);</script>
  </head>
  <body><p><a href="${target}">Research &amp; Projects</a></p></body>
</html>
`;
const oldRoutes = ['', 'index.html', ...routes.filter(Boolean)];
for (const route of oldRoutes) {
  const destination = resolve(root, 'dist/academic', route, route === 'index.html' ? '' : 'index.html');
  mkdirSync(dirname(destination), { recursive: true });
  const target = '/projects/' + (route && route !== 'index.html' ? route + '/' : '');
  writeFileSync(destination, redirect(target));
}
// Moved files (images, video, models) keep working at their old /academic/... address.
const walk = (dir) => readdirSync(dir).flatMap((name) => {
  const p = join(dir, name);
  return statSync(p).isDirectory() ? walk(p) : [p];
});
for (const file of walk(resolve(root, 'dist/projects'))) {
  const rel = relative(resolve(root, 'dist/projects'), file);
  if (rel.endsWith('index.html')) continue;
  const destination = resolve(root, 'dist/academic', rel);
  mkdirSync(dirname(destination), { recursive: true });
  copyFileSync(file, destination);
}

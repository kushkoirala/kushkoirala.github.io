import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = resolve(root, 'dist/academic.html');
const destination = resolve(root, 'dist/academic/index.html');

mkdirSync(dirname(destination), { recursive: true });
copyFileSync(source, destination);

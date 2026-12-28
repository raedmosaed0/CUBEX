// Bundles everything into dist/CUBEX.html, a single file that runs by double-clicking.
import { build } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const bundle = async (entry, define = {}) =>
  (await build({ entryPoints: [entry], bundle: true, format: 'iife', minify: true, write: false, define, logOverride: { 'empty-import-meta': 'silent' } })).outputFiles[0].text;

const worker = await bundle('js/core/solver.worker.js');
const app = await bundle('js/app.js', { CUBEX_WORKER_SOURCE: JSON.stringify(worker) });
const css = await readFile('css/styles.css', 'utf8');
let html = await readFile('index.html', 'utf8');
html = html
  .replace('<link rel="stylesheet" href="css/styles.css">', () => `<style>\n${css}</style>`)
  .replace('<script type="module" src="js/app.js"></script>', () => `<script>\n/* Includes three.js (MIT, © three.js authors) */\n${app.replace(/<\/script/gi, '<\\/script')}</script>`);
await mkdir('dist', { recursive: true });
await writeFile('dist/CUBEX.html', html);
console.log(`dist/CUBEX.html  ${(html.length / 1024).toFixed(0)} KB`);

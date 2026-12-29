// Builds the browse-only copy for GitHub Pages into .next-pages, then adds what a static host needs.
import { spawnSync } from 'node:child_process';
import { readdirSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { join, sep } from 'node:path';
const SITE_URL = (process.env.SITE_URL ?? 'https://civitech-global.github.io/burger-kong').replace(/\/$/, ''), BASE_PATH = process.env.BASE_PATH ?? new URL(SITE_URL).pathname.replace(/\/$/, ''), out = '.next-pages';
const r = spawnSync(process.execPath, ['node_modules/next/dist/bin/next', 'build'], { stdio: 'inherit', env: { ...process.env, TARGET: 'pages', SITE_URL, BASE_PATH } });
if (r.status) process.exit(r.status ?? 1);
// On Windows, Next writes __next.visit/__PAGE__.txt where the browser asks for __next.visit.__PAGE__.txt.
for (const f of readdirSync(out, { recursive: true }).map(String)) { const parts = f.split(sep), i = parts.findIndex((p) => p.startsWith('__next.')); if (i >= 0 && i < parts.length - 1 && statSync(join(out, f)).isFile()) renameSync(join(out, f), join(out, ...parts.slice(0, i), parts.slice(i).join('.'))); }
writeFileSync(join(out, '.nojekyll'), '');
// No sitemap here on purpose: this copy shows a sample menu, and every page asks search engines not to list it.
console.log(`Static copy ready in ${out}. This replaced .next, so run "npm run build" again before starting the full site.`);

// Writes a build's service worker (src/sw.js: what it keeps and how) into the build as sw.js, with the build's file
// lists ahead of its code. vite.config.ts (serviceWorker) runs it once everything else is in the build (the packs
// and public/ copied in, build.json taken out); a test can run it again over a build it changed.
//
// - hashed: the files whose names carry a hash of their contents (assets/, the packs' atlases, the sound packs);
// - pre: the code (assets/), fetched at install;
// - other: the rest the game may fetch (not the trailers, the share image or source maps);
// - index: a hash of index.html, the one page it keeps; entry: its entry script (assets/index-….js);
// - kill: FEETZA_SW_KILL=1 at build time writes a worker that only deletes its caches and unregisters (the way out
//   if a build's worker ever misbehaves: it takes over at once, without waiting for the old one's pages to close).

import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '../..');
const HASHED = /^(assets\/[^/]+|packs\/a\/[^/]+\.[0-9a-f]{10}\.(webp|png)|audio\/pack-[a-z]+\.[0-9a-f]{10}\.bin)$/;
const SKIP = (f) => f === 'sw.js' || f === 'index.html' || f === 'packs/build.json' || f === 'og.png' || f.startsWith('pr-preview/') || /\.(mp4|map)$/.test(f);

export function writeServiceWorker(outDir) {
  const files = [];
  const walk = (d) => {
    for (const n of readdirSync(d, { withFileTypes: true })) {
      const f = resolve(d, n.name);
      if (n.isDirectory()) walk(f);
      else files.push(relative(outDir, f).split('\\').join('/'));
    }
  };
  walk(outDir);
  const list = files.filter((f) => !SKIP(f)).sort();
  const html = readFileSync(resolve(outDir, 'index.html'));
  const build = {
    index: createHash('sha256').update(html).digest('hex'),
    // (the page's entry script: a page names its build by it, src/game/serviceWorker.ts)
    entry: /<script[^>]*type="module"[^>]*src="\.?\/?([^"]+)"/.exec(html.toString())?.[1] ?? '',
    // (the way out: a worker that deletes its caches and unregisters, src/sw.js)
    kill: process.env.FEETZA_SW_KILL === '1',
    hashed: list.filter((f) => HASHED.test(f)),
    pre: list.filter((f) => f.startsWith('assets/')),
    other: list.filter((f) => !HASHED.test(f)),
  };
  writeFileSync(resolve(outDir, 'sw.js'), `const BUILD = ${JSON.stringify(build)};\n${readFileSync(resolve(ROOT, 'src/sw.js'), 'utf8')}`);
  return { hashed: build.hashed.length, pre: build.pre.length, other: build.other.length };
}

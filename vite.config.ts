import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, existsSync, mkdirSync, rmSync, statSync, writeFileSync, appendFileSync } from 'node:fs';
import { basename, dirname, relative, resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import { bootAudio, isBootAudio } from './src/systems/audioGroups';

// Exposes the list of audio files in public/audio so the game knows what exists
// (optional tracks fall back gracefully) without 404 probing at runtime.
function audioManifest(): Plugin {
  const id = 'virtual:audio-manifest';
  const resolved = '\0' + id;
  const dir = resolve(__dirname, 'public/audio');
  return {
    name: 'audio-manifest',
    resolveId(source) {
      return source === id ? resolved : null;
    },
    load(source) {
      if (source !== resolved) return null;
      const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.mp3')).map((f) => f.replace(/\.mp3$/, '')) : [];
      return `export default ${JSON.stringify(files.sort())};`;
    },
    configureServer(server) {
      server.watcher.add(dir);
      server.watcher.on('all', (_e, file) => {
        if (!file.startsWith(dir)) return;
        const mod = server.moduleGraph.getModuleById(resolved);
        if (mod) server.moduleGraph.invalidateModule(mod);
      });
    },
  };
}

// The boot sounds packed (src/systems/audioGroups.ts): the title's (before the splash) and the rest of the core
// sounds (behind it), each one file of the sounds' own MP3 files end to end (no re-encoding: each part is decoded on
// its own, so it plays the samples its file does), named by a hash of its contents. `virtual:audio-packs` gives each
// pack's file and its parts ([key, offset, length]); dev serves the files from memory, a build writes them to audio/.
// The single files stay too (without Web Audio, and if a pack fails, they're loaded one by one).
function audioPacks(): Plugin {
  const id = 'virtual:audio-packs';
  const resolved = '\0' + id;
  const dir = resolve(__dirname, 'public/audio');
  type Pack = { file: string; parts: [string, number, number][]; bytes: Buffer };
  let packs: Record<string, Pack> | null = null;
  const make = (): Record<string, Pack> => {
    const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.mp3')).map((f) => f.replace(/\.mp3$/, '')) : [];
    const out: Record<string, Pack> = {};
    for (const [name, keys] of Object.entries(bootAudio(files))) {
      const bufs = keys.map((k) => readFileSync(resolve(dir, `${k}.mp3`)));
      const parts: [string, number, number][] = [];
      let at = 0;
      keys.forEach((k, i) => {
        parts.push([k, at, bufs[i].length]);
        at += bufs[i].length;
      });
      const bytes = Buffer.concat(bufs);
      out[name] = { file: `audio/pack-${name}.${createHash('sha256').update(bytes).digest('hex').slice(0, 10)}.bin`, parts, bytes };
    }
    return out;
  };
  const get = () => (packs ??= make());
  return {
    name: 'audio-packs',
    resolveId(source) {
      return source === id ? resolved : null;
    },
    load(source) {
      if (source !== resolved) return null;
      const p = get();
      return `export default ${JSON.stringify(Object.fromEntries(Object.entries(p).map(([n, { file, parts }]) => [n, { file, parts }])))};`;
    },
    generateBundle() {
      for (const p of Object.values(get())) this.emitFile({ type: 'asset', fileName: p.file, source: p.bytes });
    },
    configureServer(server) {
      server.watcher.add(dir);
      server.watcher.on('all', (_e, file) => {
        // (only a boot sound changes the packs; the page asks for the old packs' names, so it loads again)
        if (!file.startsWith(dir) || !file.endsWith('.mp3') || !isBootAudio(basename(file, '.mp3'))) return;
        packs = null;
        const mod = server.moduleGraph.getModuleById(resolved);
        if (mod) server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: 'full-reload' });
      });
      server.middlewares.use((req, res, next) => {
        const path = new URL(req.url ?? '/', 'http://x').pathname;
        const p = /\/audio\/pack-[a-z]+\.[0-9a-f]+\.bin$/.test(path) ? Object.values(get()).find((q) => path.endsWith(`/${q.file}`)) : undefined;
        if (!p) return next();
        res.setHeader('content-type', 'application/octet-stream');
        res.setHeader('cache-control', 'no-cache');
        res.end(p.bytes);
      });
    },
  };
}

// The art cache's version (src/game/artCache.ts): a hash of every source file the drawn art can depend on, so art
// saved in the browser is never used after any of them changes. It follows the static imports (and the folders
// import.meta.glob loads) from src/game/assets.ts, which draws everything the cache keeps; `import type` lines are
// skipped (no runtime code). Dev recomputes it after any change under src/ (the next page load picks it up); a
// build bakes it in. `from` may list several entry files.
function artVersion(id = 'virtual:art-version', from: string | string[] = 'game/assets.ts'): Plugin {
  const resolved = '\0' + id;
  const root = resolve(__dirname, 'src');
  const entries = (Array.isArray(from) ? from : [from]).map((f) => resolve(root, f));
  const importRe = /\b(?:import|export)\s+(type\s+)?(?:[\w*{}\s,$]*?\s+from\s+)?['"](\.[^'"]+)['"]|\bimport\(\s*['"](\.[^'"]+)['"]\s*\)/g;
  // (a glob may carry a type argument: import.meta.glob<{ … }>('./dir/*.ts', …), or be a list whose first pattern is
  // the folder's: (['./art/*.ts', '!./art/card-*.ts'], …) follows the whole folder, a safe superset)
  const globRe = /import\.meta\.glob\b[\s\S]{0,300}?\(\s*\[?\s*['"](\.[^'"]*?)\/\*\.ts['"]/g;
  const resolveFile = (from: string, spec: string): string | null => {
    const b = resolve(dirname(from), spec);
    for (const c of [b, `${b}.ts`, resolve(b, 'index.ts')]) if (existsSync(c) && statSync(c).isFile()) return c;
    return null;
  };
  let cached: string | null = null;
  const compute = (): string => {
    const seen = new Set<string>();
    const walk = (f: string) => {
      if (seen.has(f)) return;
      seen.add(f);
      const src = readFileSync(f, 'utf8');
      for (const g of src.matchAll(globRe)) {
        const d = resolve(dirname(f), g[1]);
        if (existsSync(d)) for (const n of readdirSync(d).sort()) if (n.endsWith('.ts')) walk(resolve(d, n));
      }
      for (const m of src.matchAll(importRe)) {
        if (m[1]) continue;
        const r = resolveFile(f, m[2] ?? m[3]);
        if (r) walk(r);
      }
    };
    for (const e of entries) walk(e);
    const h = createHash('sha256');
    for (const f of [...seen].sort()) h.update(relative(root, f)).update('\0').update(readFileSync(f)).update('\0');
    return h.digest('hex').slice(0, 16);
  };
  return {
    name: id.replace('virtual:', ''),
    resolveId(source) {
      return source === id ? resolved : null;
    },
    load(source) {
      if (source !== resolved) return null;
      cached ??= compute();
      return `export default ${JSON.stringify(cached)};`;
    },
    configureServer(server) {
      server.watcher.on('all', (_e, file) => {
        if (!file.startsWith(root)) return;
        cached = null;
        const mod = server.moduleGraph.getModuleById(resolved);
        if (mod) server.moduleGraph.invalidateModule(mod);
      });
    },
  };
}

// The pre-built art packs' unit versions (src/game/packs.ts): for each unit the packs hold (a
// backdrop, an act's feet…), a hash over the files the prebuild found it depends on (public/packs/build.json), as
// they are now. The loader serves a unit only when this matches the version it was painted at. Dev recomputes it
// after any change under src/ or to the packs.
function packVersions(): Plugin {
  const id = 'virtual:pack-versions';
  const resolved = '\0' + id;
  const build = resolve(__dirname, 'public/packs/build.json');
  const src = resolve(__dirname, 'src');
  let cached: string | null = null;
  let building = false;
  let outDir = 'dist';
  return {
    name: 'pack-versions',
    configResolved(c) {
      building = c.command === 'build';
      outDir = resolve(c.root, c.build.outDir);
    },
    // (the prebuild's record isn't for players)
    closeBundle() {
      if (building) rmSync(resolve(outDir, 'packs/build.json'), { force: true });
    },
    resolveId(source) {
      return source === id ? resolved : null;
    },
    async load(source) {
      if (source !== resolved) return null;
      if (cached === null) {
        const { currentVersions } = await import('./scripts/prebuild/deps.mjs');
        // (a production build serves only packs the prebuild checked against exactly this source)
        cached = JSON.stringify(currentVersions(__dirname, build, building));
      }
      return `export default ${cached};`;
    },
    configureServer(server) {
      server.watcher.add(build);
      server.watcher.on('all', (_e, file) => {
        if (!file.startsWith(src) && file !== build) return;
        cached = null;
        const mod = server.moduleGraph.getModuleById(resolved);
        if (mod) server.moduleGraph.invalidateModule(mod);
      });
    },
  };
}

// The service worker (src/sw.js), written into a build as sw.js with the build's file lists
// (scripts/sw/build.mjs), once everything else is in it (the packs and public/ copied in, build.json taken out).
// Builds only: dev registers none (src/game/serviceWorker.ts).
function serviceWorker(): Plugin {
  let outDir = 'dist';
  return {
    name: 'service-worker',
    apply: 'build',
    configResolved(c) {
      outDir = resolve(c.root, c.build.outDir);
    },
    closeBundle: {
      order: 'post',
      sequential: true,
      async handler() {
        const { writeServiceWorker } = await import('./scripts/sw/build.mjs');
        writeServiceWorker(outDir);
      },
    },
  };
}

// Dev-only: lets the running game POST canvas screenshots for automated visual review.
function devShots(): Plugin {
  return {
    name: 'dev-shots',
    apply: 'serve',
    configureServer(server) {
      const dir = process.env.FEETZA_SHOT_DIR;
      if (!dir) return;
      mkdirSync(dir, { recursive: true });
      server.middlewares.use('/__shot', (req, res) => {
        const chunks: Buffer[] = [];
        req.on('data', (c: Buffer) => chunks.push(c));
        req.on('end', () => {
          const body = Buffer.concat(chunks).toString();
          const name = (new URL(req.url ?? '', 'http://x').searchParams.get('name') ?? 'shot').replace(/[^a-z0-9_-]/gi, '');
          writeFileSync(`${dir}/${name}.png`, Buffer.from(body.replace(/^data:image\/\w+;base64,/, ''), 'base64'));
          res.end('ok');
        });
      });
      // raw binary upload (e.g. a recorded trailer)
      server.middlewares.use('/__file', (req, res) => {
        const chunks: Buffer[] = [];
        req.on('data', (c: Buffer) => chunks.push(c));
        req.on('end', () => {
          const name = (new URL(req.url ?? '', 'http://x').searchParams.get('name') ?? 'file').replace(/[^a-z0-9_.-]/gi, '');
          writeFileSync(`${dir}/${name}`, Buffer.concat(chunks));
          res.end('ok');
        });
      });
    },
  };
}

// Dev-only: the smack recorder (src/game/smackLog.ts) appends what each click did to .dev-logs/smacks.jsonl.
function devSmackLog(): Plugin {
  return {
    name: 'dev-smacklog',
    apply: 'serve',
    configureServer(server) {
      const dir = resolve(__dirname, '.dev-logs');
      server.middlewares.use('/__smacklog', (req, res) => {
        const chunks: Buffer[] = [];
        req.on('data', (c: Buffer) => chunks.push(c));
        req.on('end', () => {
          try {
            mkdirSync(dir, { recursive: true });
            const batch = JSON.parse(Buffer.concat(chunks).toString()) as unknown[];
            appendFileSync(`${dir}/smacks.jsonl`, batch.map((e) => JSON.stringify(e)).join('\n') + '\n');
          } catch {
            /* a bad batch is dropped */
          }
          res.end('ok');
        });
      });
    },
  };
}

// Dev-only: the boss lab's playtest notes, saved to FEETZA_NOTES (a .json path; a .md copy sits beside it).
function devNotes(): Plugin {
  return {
    name: 'dev-notes',
    apply: 'serve',
    configureServer(server) {
      const base = process.env.FEETZA_NOTES;
      server.middlewares.use('/__notes', (req, res) => {
        // ?name=looks keeps another lab's notes in a file beside the boss notes (…-looks.json)
        const name = new URL(req.url ?? '/', 'http://x').searchParams.get('name');
        const file = base && name && /^[a-z]+$/.test(name) ? base.replace(/\.json$/, '') + `-${name}.json` : base;
        // without a notes file the lab keeps its notes in the browser: an empty answer, not a 404 in the console
        if (!file && req.method === 'GET') {
          res.setHeader('content-type', 'application/json');
          res.end('{}');
          return;
        }
        if (!file) {
          res.statusCode = 404;
          res.end('FEETZA_NOTES not set');
          return;
        }
        if (req.method === 'GET') {
          res.setHeader('content-type', 'application/json');
          res.end(existsSync(file) ? readFileSync(file, 'utf8') : '{}');
          return;
        }
        const chunks: Buffer[] = [];
        req.on('data', (c: Buffer) => chunks.push(c));
        req.on('end', () => {
          let body: { notes: unknown; md: string };
          try {
            body = JSON.parse(Buffer.concat(chunks).toString());
          } catch {
            res.statusCode = 400;
            res.end('bad json');
            return;
          }
          mkdirSync(dirname(file), { recursive: true });
          writeFileSync(file, JSON.stringify(body.notes, null, 2));
          writeFileSync(file.replace(/\.json$/, '') + '.md', body.md);
          res.end('ok');
        });
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [audioManifest(), audioPacks(), artVersion(), artVersion('virtual:peel-version', 'game/peels.ts'), packVersions(), serviceWorker(), devShots(), devNotes(), devSmackLog()],
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      output: {
        manualChunks: { phaser: ['phaser'] },
      },
    },
  },
  server: { host: true, hmr: process.env.NO_HMR ? false : undefined },
});

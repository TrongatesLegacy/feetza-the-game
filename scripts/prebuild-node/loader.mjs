// The Node painter's module loader: the game's modules loaded one by one in Node, as Vite's dev server serves them to
// the prebuild page (not one esbuild bundle). Each src/ file keeps its own URL (file:///…/src/x.ts), so
//  - stack traces name the file, as the page's do (src/game/packTrace.ts finds who registers what from them: in the
//    bundle every frame was bundle.mjs and it found nothing, at 450 ms a unit of Error.stack for nothing);
//  - node:inspector's coverage is per file, as Chrome's is (the prebuild's deps, scripts/prebuild/deps.mjs);
//  - module-level consts stay consts (the bundle turns them into one scope's vars: the cards' ray-marchers ran 30%
//    slower on it than in Chrome).
// Each file is transformed by esbuild (TypeScript out, Vite's import.meta.glob expanded, import.meta.env defined), kept
// in .prebuild/node-ts by its content's hash. Phaser is its built file on the shim's window; Vite's virtual
// modules are what the dev server serves, as the painter (painter.mjs) hands them over (PREBUILD_NODE_VIRTUAL).
//
//   import { installLoader } from './loader.mjs';  installLoader();  await import(pathToFileURL('…/entry.ts'))

import { createHash } from 'node:crypto';
import { existsSync, globSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { createRequire, registerHooks } from 'node:module';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(import.meta.dirname, '../..');
const CACHE = join(ROOT, '.prebuild/node-ts');
const require = createRequire(join(ROOT, 'package.json'));
/** The transformed source of every module loaded, by URL (what coverage's offsets count in). */
export const served = new Map();

const GLOB_RE = /import\.meta\.glob\s*(?:<[\s\S]*?>)?\(\s*((['"])[^'"]+\2|\[[^\]]*\])\s*(,\s*\{[^}]*\})?\s*\)/g;
/** Vite's globs as plain imports: eager ones as modules, lazy ones as `() => import(…)` (keys as Vite keys them). */
export function expandGlobs(file, src, url = false) {
  const imports = [];
  let n = 0;
  const spec = (abs) => JSON.stringify(url ? pathToFileURL(abs).href : abs);
  const out = src.replace(GLOB_RE, (_m, arg, _q, opts) => {
    const eager = !!opts && /eager\s*:\s*true/.test(opts);
    const patterns = [...arg.matchAll(/(['"])([^'"]+)\1/g)].map((m) => m[2]);
    const pos = patterns.filter((x) => !x.startsWith('!'));
    const neg = patterns.filter((x) => x.startsWith('!')).map((x) => x.slice(1));
    const rooted = pos[0].startsWith('/');
    const base = rooted ? ROOT : dirname(file);
    const strip = (x) => (rooted && x.startsWith('/') ? x.slice(1) : x);
    const files = [...new Set(pos.flatMap((x) => globSync(strip(x), { cwd: base, exclude: neg.map(strip) })))].sort();
    const entries = files.map((f) => {
      const abs = resolve(base, f);
      const rel = relative(dirname(file), abs);
      const key = rooted ? `/${relative(ROOT, abs)}` : rel.startsWith('../') ? rel : `./${rel}`;
      if (!eager) return `${JSON.stringify(key)}: () => import(${spec(abs)})`;
      const id = `__glob_${n++}`;
      imports.push(`import * as ${id} from ${spec(abs)};`);
      return `${JSON.stringify(key)}: ${id}`;
    });
    return `({ ${entries.join(', ')} })`;
  });
  return imports.join('\n') + '\n' + out;
}

const ENV = JSON.stringify({ DEV: true, PROD: false, MODE: 'development', SSR: false, BASE_URL: '/' });
/** The game's sounds, as vite.config.ts's audioManifest gives them (src/systems/audio.ts runs its groups' tests on the
 *  list as it loads: with an empty one they never ran, and an import of them didn't count at load, as it does on the
 *  page). */
/** Vite's virtual modules, as the dev server serves them: PREBUILD_NODE_VIRTUAL, a JSON file (id → module code) that
 *  scripts/prebuild-node/painter.mjs writes from vite.config.ts's own plugins, and the pack versions from the packs
 *  being built. */
const VIRTUAL = process.env.PREBUILD_NODE_VIRTUAL ? JSON.parse(readFileSync(process.env.PREBUILD_NODE_VIRTUAL, 'utf8')) : {};
const ASSET = /\.(png|jpe?g|webp|mp3|ogg|css|woff2?|svg)(\?.*)?$/;

export function installLoader() {
  const { transformSync } = require('esbuild');
  const tsconfigRaw = { compilerOptions: { useDefineForClassFields: true, target: 'ES2022' } };
  mkdirSync(CACHE, { recursive: true });
  const tsFile = (p) => {
    for (const c of [p, `${p}.ts`, join(p, 'index.ts')]) if (c.endsWith('.ts') && existsSync(c) && statSync(c).isFile()) return c;
    return null;
  };
  registerHooks({
    resolve(spec, ctx, next) {
      if (spec === 'phaser') return { url: 'prebuild-node:phaser', shortCircuit: true };
      if (spec.startsWith('virtual:')) return { url: `prebuild-node:${spec}`, shortCircuit: true };
      if (ASSET.test(spec)) return { url: 'prebuild-node:asset', shortCircuit: true };
      if ((spec.startsWith('.') || spec.startsWith('/') || spec.startsWith('file:')) && ctx.parentURL?.startsWith('file:')) {
        const abs = spec.startsWith('file:') ? fileURLToPath(spec) : spec.startsWith('/') && !spec.startsWith(ROOT) ? join(ROOT, spec) : resolve(dirname(fileURLToPath(ctx.parentURL)), spec);
        const f = tsFile(abs);
        if (f) return { url: pathToFileURL(f).href, format: 'module', shortCircuit: true };
      }
      return next(spec, ctx);
    },
    load(url, ctx, next) {
      if (url === 'prebuild-node:phaser')
        return { format: 'module', shortCircuit: true, source: `import { createRequire } from 'node:module'; export default createRequire(${JSON.stringify(join(ROOT, 'package.json'))})(${JSON.stringify(join(ROOT, 'node_modules/phaser/dist/phaser.js'))});` };
      if (url === 'prebuild-node:asset') return { format: 'module', shortCircuit: true, source: 'export default "";' };
      if (url.startsWith('prebuild-node:virtual:')) {
        const id = url.slice('prebuild-node:'.length);
        if (typeof VIRTUAL[id] !== 'string') throw new Error(`${id}: not handed over (PREBUILD_NODE_VIRTUAL: scripts/prebuild-node/painter.mjs serves vite.config.ts's virtual modules)`);
        return { format: 'module', shortCircuit: true, source: VIRTUAL[id] };
      }
      if (url.startsWith('file:') && url.endsWith('.ts')) {
        const file = fileURLToPath(url);
        const raw = readFileSync(file, 'utf8');
        // (a file with import.meta.glob expands to what its folders hold: their listing is part of the key, so a new
        // foot or topping file isn't served from a stale expansion)
        const globs = raw.includes('import.meta.glob') ? expandGlobs(file, raw, true) : null;
        const h = createHash('sha1').update(file).update('\0').update(globs ?? raw).digest('hex');
        const hit = join(CACHE, `${h}.js`);
        let code;
        if (existsSync(hit)) code = readFileSync(hit, 'utf8');
        else {
          const src = globs ?? raw;
          code = transformSync(src, { loader: 'ts', format: 'esm', target: 'node22', tsconfigRaw, define: { 'import.meta.env': ENV }, sourcefile: file }).code;
          // (written whole, then renamed: processes painting at once share the cache, and one mustn't read
          // another's half-written file)
          writeFileSync(`${hit}.${process.pid}`, code);
          renameSync(`${hit}.${process.pid}`, hit);
        }
        served.set(url, code);
        return { format: 'module', shortCircuit: true, source: code };
      }
      return next(url, ctx);
    },
  });
}

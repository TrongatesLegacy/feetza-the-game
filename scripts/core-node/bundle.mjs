// The core bundled for Node: one esbuild bundle (esbuild comes with Vite) of an entry under src/, with
// Vite's eager `import.meta.glob` done the way Vite does it (the content's data files: toppings, pizzas, feet, art).
// Phaser and Vite's virtual modules (the art cache's and the packs' versions, the audio manifest) are left out on
// purpose: a bundle that reaches one fails to build, naming the chain of imports that got there.
//
//   import { bundleCore } from './bundle.mjs';
//   const file = await bundleCore('src/core/node.ts', outDir);   // an ES module to import()
//   const files = await bundleInputs(['src/devGolden.ts']);     // every file the entries reach (npm run check's scope)

import { globSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '../..');
const { build } = await import(join(ROOT, 'node_modules/esbuild/lib/main.js'));

/** `import.meta.glob(<pattern or [patterns]>, { eager: true })`, a type argument allowed (eager globs only: the
 *  content's). An array may hold negative patterns ('!./art/card*.ts'), as Vite's does. */
const GLOB_RE = /import\.meta\.glob\s*(?:<[\s\S]*?>)?\(\s*((['"])[^'"]+\2|\[[^\]]*\])\s*(?:,\s*\{[^}]*\})?\s*\)/g;

/** Vite's eager glob as plain imports: an object of the matched modules, keyed as Vite keys them (the pattern's own
 *  form: './x/a.ts', '../x/a.ts', or '/src/x/a.ts' for a root pattern), in sorted order. */
function expandGlobs(file, src) {
  const imports = [];
  let n = 0;
  const out = src.replace(GLOB_RE, (_m, arg) => {
    const patterns = [...arg.matchAll(/(['"])([^'"]+)\1/g)].map((m) => m[2]);
    const pos = patterns.filter((x) => !x.startsWith('!'));
    const neg = patterns.filter((x) => x.startsWith('!')).map((x) => x.slice(1));
    const rooted = pos[0].startsWith('/');
    if (pos.some((x) => x.startsWith('/') !== rooted)) throw new Error(`${relative(ROOT, file)}: a glob mixing rooted and relative patterns`);
    const base = rooted ? ROOT : dirname(file);
    const strip = (x) => (rooted && x.startsWith('/') ? x.slice(1) : x);
    const files = [...new Set(pos.flatMap((x) => globSync(strip(x), { cwd: base, exclude: neg.map(strip) })))].sort();
    const entries = files.map((f) => {
      const id = `__glob_${n++}`;
      const abs = resolve(base, f);
      imports.push(`import * as ${id} from ${JSON.stringify(abs)};`);
      const rel = relative(dirname(file), abs);
      const key = rooted ? `/${relative(ROOT, abs)}` : rel.startsWith('../') ? rel : `./${rel}`;
      return `${JSON.stringify(key)}: ${id}`;
    });
    return `({ ${entries.join(', ')} })`;
  });
  if (/import\.meta\.glob\s*[<(]/.test(out)) throw new Error(`${relative(ROOT, file)}: an import.meta.glob the core's bundle can't expand (eager, one string pattern)`);
  return imports.join('\n') + '\n' + out;
}

/** esbuild's options for the core's bundle of `entries`: Phaser's and Vite's virtual modules' imports listed in
 *  `banned` (and left empty). */
const options = (entries, banned) => ({
  entryPoints: entries.map((e) => join(ROOT, e)),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  metafile: true,
  logLevel: 'silent',
  tsconfig: join(ROOT, 'tsconfig.json'),
  absWorkingDir: ROOT,
    // (as Vite's dev server has it, where the sim and the golden check run: the rules' own dev checks are on)
    define: { 'import.meta.env': JSON.stringify({ DEV: true, PROD: false, MODE: 'node', SSR: false, BASE_URL: '/' }) },
    // (the art's own pictures, sounds and styles are never loaded in Node)
    loader: { '.png': 'empty', '.jpg': 'empty', '.webp': 'empty', '.mp3': 'empty', '.ogg': 'empty', '.css': 'empty', '.woff': 'empty', '.woff2': 'empty' },
    plugins: [
      {
        name: 'feetza-core',
        setup(b) {
          b.onResolve({ filter: /^(phaser(\/.*)?|virtual:.*)$/ }, (a) => {
            banned.push({ what: a.path, from: relative(ROOT, a.importer) });
            return { path: a.path, namespace: 'banned' };
          });
          b.onLoad({ filter: /.*/, namespace: 'banned' }, () => ({ contents: 'export default undefined;', loader: 'js' }));
          b.onLoad({ filter: /\.ts$/ }, (a) => {
            const src = readFileSync(a.path, 'utf8');
            return { contents: src.includes('import.meta.glob') ? expandGlobs(a.path, src) : src, loader: 'ts' };
          });
        },
      },
    ],
});

/** Every file (from the repo's root) that `entries` reach, as the core's bundle reaches them (eager globs expanded;
 *  Phaser and the virtual modules left out: their names listed as `phaser`, `virtual:…`). Nothing is written. */
export async function bundleInputs(entries) {
  const banned = [];
  const r = await build({ ...options(entries, banned), write: false, outdir: join(ROOT, '.bundle-inputs') });
  return [...new Set([...Object.keys(r.metafile.inputs).filter((f) => !f.startsWith('banned:')), ...banned.map((b) => b.what)])].sort();
}

/** Bundle `entry` (a path from the repo's root) for Node into `outDir`; returns the bundle's path. Fails on an import
 *  of Phaser or of a Vite virtual module, with the chain of imports that reached it. */
export async function bundleCore(entry, outDir) {
  mkdirSync(outDir, { recursive: true });
  const outfile = join(outDir, 'core.mjs');
  const banned = [];
  await build({ ...options([entry], banned), outfile, sourcemap: 'inline' }).then((r) => {
    if (!banned.length) return;
    // the chain from the entry to each importer of a banned module
    const inputs = r.metafile.inputs;
    const start = relative(ROOT, join(ROOT, entry));
    const prev = new Map([[start, null]]);
    const q = [start];
    while (q.length) {
      const f = q.shift();
      for (const i of inputs[f]?.imports ?? []) if (!prev.has(i.path)) (prev.set(i.path, f), q.push(i.path));
    }
    const lines = banned.map(({ what, from }) => {
      const chain = [];
      for (let c = from; c; c = prev.get(c)) chain.unshift(c);
      return `  ${what}: ${chain.join(' → ')}`;
    });
    throw new Error(`the core reaches the page or Phaser:\n${[...new Set(lines)].join('\n')}`);
  });
  return outfile;
}

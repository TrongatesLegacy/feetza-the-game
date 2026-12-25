#!/usr/bin/env node
// Checks the art packs' per-unit versions against the packs on disk (public/packs/build.json, from npm run prebuild):
// that a change to one scene file makes only that scene's units stale (and the thumbnails drawn from it), a shared
// kit file every unit that uses it, a foot style file only feet and thumbnails, and a file the art doesn't use
// nothing at all. Each check edits the file's contents in memory and recomputes every unit's version, exactly as
// vite.config.ts and the prebuild do (scripts/prebuild/deps.mjs).
//
//   npm run prebuild:test               (--build FILE: another build file, e.g. the Node painter's or a scratch run's)

import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ROOT } from './harness.mjs';
import { baseHash, fileReader, functionExports, loadState, unitVersion, usedIdentifiers } from './deps.mjs';

const ts = createRequire(import.meta.url)('typescript');

const bi = process.argv.indexOf('--build');
const b = JSON.parse(readFileSync(bi > 0 ? resolve(process.argv[bi + 1]) : join(ROOT, 'public/packs/build.json'), 'utf8'));
const base = baseHash(ROOT);
const read = fileReader(ROOT);
const units = Object.entries(b.units);
let failed = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${msg}`);
  if (!cond) failed++;
};

/** The units whose version changes when `file` changes. */
function staleAfter(file) {
  const edited = (f) => (f === file ? Buffer.concat([read(f) ?? Buffer.alloc(0), Buffer.from('\n// edited\n')]) : read(f));
  return units.filter(([, u]) => unitVersion(base, u.deps, edited) !== unitVersion(base, u.deps, read)).map(([id]) => id);
}
const kinds = (ids) => [...new Set(ids.map((id) => id.split(':')[0]))].sort().join(',');

// every unit's recorded version is the one its files give now (the packs are current)
ok(units.every(([, u]) => u.v === unitVersion(base, u.deps, read)), 'every unit is current (run npm run prebuild if not)');

// a scene file: its own backdrop's units (and any backdrop that borrows from it), thumbnails, and topping cards
// painted with a corner of it (src/art/scene/card.ts kitCrop); nothing else
const scenes = units.filter(([id]) => id.startsWith('bg:')).map(([id, u]) => [id.slice(3), u.regs[`scenes/${id.slice(3)}`] ?? []]);
let n = 0;
for (const [id, regs] of scenes) {
  const file = regs.find((f) => f.startsWith('src/content/art/scene-') || f.startsWith('src/content/art/scenes-'));
  if (!file || n++ >= 12) continue;
  const st = staleAfter(file);
  ok(st.includes(`bg:${id}`) && st.every((u) => u.startsWith('bg:') || u.startsWith('thumbs:') || u.startsWith('cards:') || (u === 'sprites' && id === 'trattoria')), `${file}: ${st.filter((u) => u.startsWith('bg:')).join(' ')} + ${st.filter((u) => u.startsWith('thumbs:')).length} thumbnail chunks`);
}

// a shared scene kit file: every backdrop painted with the kit
const kitScenes = scenes.filter(([, regs]) => regs.includes('src/game/sceneLive.ts')).map(([id]) => `bg:${id}`);
for (const file of ['src/art/scene/kit.ts', 'src/art/scene/layers.ts', 'src/game/sceneLive.ts']) {
  const st = staleAfter(file);
  ok(kitScenes.every((u) => st.includes(u)), `${file}: all ${kitScenes.length} kit backdrops stale (${st.length} units in all)`);
}

// the style kit: every styled foot's unit
const styled = units.filter(([id, u]) => id.startsWith('feet:') && Object.keys(u.regs).some((k) => k.startsWith('styles/') && u.regs[k].length)).map(([id]) => id);
{
  const st = staleAfter('src/art/style/kit.ts');
  ok(styled.length > 0 && styled.every((u) => st.includes(u)), `src/art/style/kit.ts: all ${styled.length} styled feet units stale (${kinds(st)})`);
}

// a foot style file: the feet registered there, their live textures, thumbnails, and the topping cards that draw one
// of its feet (cards draw the game's own styled roster feet, so a card unit that looked up a style registered there
// depends on it); no backdrop, pizza or sprite, and no card that didn't look one of its feet up
for (const file of ['src/content/style/roster-2.ts', 'src/content/style/acts-d-4.ts', 'src/content/style/bosses.ts']) {
  const regsFile = (u) => Object.entries(u.regs).some(([k, v]) => k.startsWith('styles/') && v.includes(file));
  const owners = units.filter(([id, u]) => id.startsWith('feet:') && regsFile(u)).map(([id]) => id);
  const cards = units.filter(([id, u]) => id.startsWith('cards:') && regsFile(u)).map(([id]) => id);
  const st = staleAfter(file);
  ok(owners.length > 0 && [...owners, ...cards].every((u) => st.includes(u)) && st.every((u) => u.startsWith('feet:') || u.startsWith('live:') || u.startsWith('thumbs:') || cards.includes(u)), `${file}: ${st.filter((u) => u.startsWith('feet:') || u.startsWith('live:')).join(' ')} + ${st.filter((u) => u.startsWith('thumbs:')).length} thumbnail chunks + ${st.filter((u) => u.startsWith('cards:')).join(' ') || 'no'} card buckets drawing its feet`);
}

// a pizza topping file: pizzas (and what shows pizzas), no backdrop or foot
{
  const st = staleAfter('src/content/art/toppings-new.ts');
  ok(st.some((u) => u.startsWith('pizzas:')) && !st.some((u) => u.startsWith('bg:') || u.startsWith('feet:')), `src/content/art/toppings-new.ts: ${kinds(st)} (${st.length} units)`);
}

// the live kit: every foot's live textures (and the backdrops and thumbnails that use its effects); no pizza
{
  const st = staleAfter('src/game/liveKit.ts');
  const live = units.filter(([id]) => id.startsWith('live:')).map(([id]) => id);
  ok(live.length > 0 && live.every((u) => st.includes(u)) && !st.some((u) => u.startsWith('pizzas:')), `src/game/liveKit.ts: ${kinds(st)} (${st.length} units)`);
}

// hero and god peels: their thumbnails are drawn from closures their content files build at load
for (const [file, prefix] of [['src/content/peels/heroes.ts', 'thumbs:hero:'], ['src/content/peels/gods.ts', 'thumbs:god:']]) {
  const st = staleAfter(file);
  const want = units.filter(([id]) => id.startsWith(prefix)).map(([id]) => id);
  ok(want.length > 0 && want.every((u) => st.includes(u)), `${file}: all ${want.length} ${prefix}* units stale`);
}

// files the packed art doesn't use: nothing
for (const file of ['src/game/heatRules.ts', 'src/scenes/GameScene.ts', 'src/ui/ui.ts', 'src/style.css', 'src/devSim.ts', 'src/game/Run.ts']) {
  const st = staleAfter(file);
  ok(st.length === 0, `${file}: ${st.length ? st.join(' ') : 'no unit'} stale`);
}

// ——— the rule's pieces, on made-up modules ———

/** Coverage as V8 reports it for `code`: the top level and every function, with these functions' counts. */
function coverageOf(code, counts) {
  const sf = ts.createSourceFile('m.js', code, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const fns = [{ functionName: '', ranges: [{ startOffset: 0, endOffset: code.length, count: 1 }] }];
  const walk = (n) => {
    if (ts.isFunctionDeclaration(n) || ts.isFunctionExpression(n) || ts.isArrowFunction(n) || ts.isMethodDeclaration(n)) {
      const name = n.name?.text ?? (ts.isVariableDeclaration(n.parent) ? n.parent.name.text : '');
      fns.push({ functionName: name, ranges: [{ startOffset: n.getStart(sf), endOffset: n.end, count: counts[name] ?? 0 }] });
    }
    ts.forEachChild(n, walk);
  };
  walk(sf);
  return fns;
}
const usedIn = (code, atLoad, inUnit) => {
  const all = coverageOf(code, atLoad);
  const ran = coverageOf(code, inUnit).filter((f) => f.functionName && f.ranges[0].count > 0);
  return usedIdentifiers(code, all, ran);
};
{
  // state built at load by a function, read by the unit
  const code = "import { TABLE } from './b.ts';\nlet cache;\nfunction init() { cache = TABLE.map((x) => x * 2); }\ninit();\nexport function paint() { return cache[0]; }\n";
  ok(usedIn(code, { init: 1 }, { paint: 1 })?.has('TABLE'), 'load-time init: an import used only by a function run at load counts');
}
{
  // a regular expression with a backtick and a quote in it doesn't hide the code after it
  const code = "import { TABLE } from './b.ts';\nconst RE = /[`'\"]/g;\nexport function paint(s) { return s.replace(RE, '') + TABLE[0]; }\n";
  ok(usedIn(code, {}, { paint: 1 })?.has('TABLE'), 'a regular expression with a backtick: identifiers after it still count');
}
{
  // an import used only by a function that didn't run doesn't count; one used in the top level does
  const code = "import { A } from './a.ts';\nimport { B } from './b.ts';\nconst K = B + 1;\nexport function paint() { return K; }\nexport function other() { return A; }\n";
  const u = usedIn(code, {}, { paint: 1 });
  ok(u && u.has('B') && !u.has('A'), 'only what ran (and the declarations it uses) counts');
}
{
  // a function that ran at load counts even when it starts at offset 0 (esbuild's output of a module with no imports:
  // `export function f` becomes `function f`, the export at the end); the module's own top level doesn't
  const code = 'function inOrder(a) { return a; }\nexport const LIST = inOrder([1]);\nexport { inOrder };\n';
  const l = loadState(coverageOf(code, { inOrder: 1 }));
  const top = loadState(coverageOf(code, {}));
  ok(l.any && l.ran.has('inOrder') && !top.any, 'load coverage: a function at offset 0 that ran at load counts, the top level never does');
}
{
  // class statics are data; a nested helper named like an export doesn't make the export a function
  const fx = functionExports('export class Palette { static RED = 1; }\nexport const size = 40;\nfunction f() { const size = () => 1; return size; }\nexport function g() {}\nexport const h = (a) => a;\nconst i = () => 0;\nexport { i, f as j };\n');
  ok(!fx.has('Palette') && !fx.has('size') && ['g', 'h', 'i', 'j'].every((n) => fx.has(n)), `function exports: ${[...fx].sort().join(' ')} (no class, no constant)`);
}

console.log(failed ? `[prebuild:test] ${failed} failed` : '[prebuild:test] all passed');
process.exit(failed ? 1 : 0);

// effects/core-is-plain (docs/core-split-plan.md, stage 3): the game's core (src/core/) is plain TypeScript. Its files
// import nothing from Phaser and touch nothing of the page, so the core can run without a view (stage 7 runs it in
// Node). The picture of a foot or a pizza is src/game/view/, told what happens through the core's Look interfaces.
//
// What's checked, in every file the rule is on for (src/core/**):
// - an import of Phaser itself (`import Phaser from 'phaser'`, `import type …`, `import('phaser')`);
// - an import of a module that imports Phaser itself (a picture's file: src/game/Foot.ts, src/game/view/…), type-only
//   imports included (a type from it brings Phaser's types into the core);
// - a value import whose own value imports reach a module that imports Phaser, however far down (the chain is named);
//   a type-only import is not followed there (it's gone when the code runs);
// - the page: a read of one of the DOM's globals (window, document, localStorage, requestAnimationFrame, Image…) or a
//   DOM type (HTMLCanvasElement, CanvasRenderingContext2D…), and the Phaser namespace as a type (`Phaser.Scene`).
//
// What it doesn't follow: the page used further down the imports (src/systems/save.ts keeps the save in localStorage,
// src/systems/gamepad.ts reads the pads); stage 7's Node test runs the core and catches those.

import { existsSync, readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';

const DOM_GLOBALS = new Set([
  'window', 'document', 'navigator', 'location', 'localStorage', 'sessionStorage', 'indexedDB', 'requestAnimationFrame',
  'cancelAnimationFrame', 'getComputedStyle', 'matchMedia', 'Image', 'AudioContext', 'webkitAudioContext', 'HTMLElement',
  'HTMLCanvasElement', 'HTMLImageElement', 'CanvasRenderingContext2D', 'OffscreenCanvas', 'ImageData', 'DOMParser',
  'Phaser', 'self', 'fetch', 'devicePixelRatio', 'innerWidth', 'innerHeight', 'screen', 'XMLHttpRequest', 'Worker',
]);
const DOM_TYPES = /^(HTML\w*Element|SVG\w*Element|CanvasRenderingContext2D|OffscreenCanvas\w*|ImageData|ImageBitmap|Document|Window|Navigator|Storage|AudioContext|MouseEvent|PointerEvent|KeyboardEvent|TouchEvent|EventTarget)$/;

const PHASER = /^phaser(\/|$)/;
const IMPORT_RE = /^\s*(?:import|export)\s+(type\s+)?([^'";]*?)\s*from\s*['"]([^'"]+)['"]|^\s*import\s+['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/gm;

/** A relative import's file (.ts or index.ts), or null for a package or a file that isn't there. */
function resolveFrom(file, spec) {
  if (!spec.startsWith('.')) return null;
  const base = resolve(dirname(file), spec);
  for (const c of [`${base}.ts`, `${base}/index.ts`, base]) if (c.endsWith('.ts') && existsSync(c)) return c;
  return null;
}

/** A file's imports: { spec, typeOnly } (an `import { type A, type B }` is type-only too). */
const importsCache = new Map();
function importsOf(file) {
  let list = importsCache.get(file);
  if (list) return list;
  list = [];
  let src = '';
  try {
    src = readFileSync(file, 'utf8');
  } catch {
    src = '';
  }
  for (const m of src.matchAll(IMPORT_RE)) {
    const spec = m[3] ?? m[4] ?? m[5];
    const what = m[2] ?? '';
    const braces = what.match(/^\{([^}]*)\}$/);
    const allTypes = !!braces && braces[1].split(',').map((s) => s.trim()).filter(Boolean).every((s) => s.startsWith('type '));
    list.push({ spec, typeOnly: !!m[1] || allTypes });
  }
  importsCache.set(file, list);
  return list;
}

const importsPhaser = (file) => importsOf(file).some((i) => PHASER.test(i.spec));

/** The value-import chain from `file` to a module that imports Phaser, or null. */
const reachCache = new Map();
function phaserChain(file) {
  if (reachCache.has(file)) return reachCache.get(file);
  // a breadth-first walk of the value imports from `file` (cycles are fine: each file once), its chain kept
  const from = new Map([[file, null]]);
  const queue = [file];
  let hit = null;
  while (queue.length && !hit) {
    const f = queue.shift();
    if (importsPhaser(f)) {
      hit = f;
      break;
    }
    for (const i of importsOf(f)) {
      if (i.typeOnly) continue;
      const to = resolveFrom(f, i.spec);
      if (to && !from.has(to)) {
        from.set(to, f);
        queue.push(to);
      }
    }
  }
  let found = null;
  if (hit) {
    found = [];
    for (let f = hit; f; f = from.get(f)) found.unshift(f);
  }
  reachCache.set(file, found);
  return found;
}

export default {
  meta: {
    type: 'problem',
    docs: { description: 'The core (src/core/) imports nothing from Phaser and uses nothing of the page.' },
    schema: [],
    messages: {
      phaser: 'The core imports nothing from Phaser: {{what}}. Its picture goes in src/game/view/, told through a Look (docs/core-split-plan.md, stage 3).',
      reaches: 'This import reaches Phaser when the code runs: {{chain}}. Move what the core needs out of the Phaser file (as src/core/waveEvents.ts did), or take it as a type.',
      dom: 'The core uses nothing of the page: {{what}}. The view does that (src/game/view/), or a host the core is given.',
    },
  },
  create(context) {
    const file = context.filename;
    const root = process.cwd();
    const rel = (f) => relative(root, f);
    const checkImport = (node, spec, typeOnly) => {
      if (PHASER.test(spec)) return context.report({ node, messageId: 'phaser', data: { what: `'${spec}'` } });
      const to = resolveFrom(file, spec);
      if (!to) return;
      if (importsPhaser(to)) return context.report({ node, messageId: 'phaser', data: { what: `${rel(to)} imports Phaser` } });
      if (typeOnly) return;
      const c = phaserChain(to);
      if (c) context.report({ node, messageId: 'reaches', data: { chain: [file, ...c].map(rel).join(' → ') + ' → phaser' } });
    };
    return {
      ImportDeclaration(node) {
        const typeOnly = node.importKind === 'type' || (node.specifiers.length > 0 && node.specifiers.every((s) => s.importKind === 'type'));
        checkImport(node, node.source.value, typeOnly);
      },
      ExportNamedDeclaration(node) {
        if (node.source) checkImport(node, node.source.value, node.exportKind === 'type');
      },
      ExportAllDeclaration(node) {
        checkImport(node, node.source.value, node.exportKind === 'type');
      },
      ImportExpression(node) {
        if (node.source.type === 'Literal' && typeof node.source.value === 'string') checkImport(node, node.source.value, false);
      },
      TSTypeReference(node) {
        const n = node.typeName;
        const head = n.type === 'TSQualifiedName' ? (function first(q) { return q.type === 'TSQualifiedName' ? first(q.left) : q; })(n) : n;
        if (head.type !== 'Identifier') return;
        if (head.name === 'Phaser' || (n.type === 'Identifier' && DOM_TYPES.test(n.name))) context.report({ node, messageId: 'dom', data: { what: `the type ${context.sourceCode.getText(n)}` } });
      },
      'Program:exit'(node) {
        // reads of the page's globals (not declared anywhere in the file)
        const scope = context.sourceCode.getScope(node);
        for (const ref of scope.through) {
          const id = ref.identifier;
          if (!DOM_GLOBALS.has(id.name)) continue;
          if (ref.isTypeReference) continue;
          context.report({ node: id, messageId: 'dom', data: { what: id.name } });
        }
      },
    };
  },
};

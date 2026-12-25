#!/usr/bin/env node
// The Node painter's font map (fontmap-linux.json) and its check: which font Chrome draws each family the art names with,
// and whether Node's canvas draws the art's font strings the same.
//
//   node scripts/prebuild-node/font-probe.mjs --chrome --out DIR   Chrome (CI mode): DIR/fontmap.json (each family →
//        the family Chrome drew it with, null when Chrome passes over it to the next in the list) and DIR/chrome-text/
//        (each of the art's font strings drawn on a canvas, as PNG)
//   node scripts/prebuild-node/font-probe.mjs --node --out DIR     the same strings drawn by the shim's canvas
//        (PREBUILD_NODE_FONTMAP=DIR/fontmap.json to use Chrome's map), compared: DIR/text-compare.md
//
// A family is probed as `"F", monospace`: if Chrome draws it with the monospace face, it passed over F (Chrome on
// Linux takes fontconfig's substitute only when it's the family asked for or a metric-compatible one: Liberation for
// Arial, Times New Roman and Courier New; not DejaVu for Georgia or Impact, where fontconfig itself would).

import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { FAMILIES, GENERICS } from './fonts.mjs';

const argv = process.argv.slice(2);
const arg = (k, d) => (argv.includes(`--${k}`) ? argv[argv.indexOf(`--${k}`) + 1] : d);
const OUT = resolve(arg('out', '.'));
mkdirSync(join(OUT, 'chrome-text'), { recursive: true });

/** The art's font strings (their family lists, as `ctx.font = …` has them in src/), bold and regular. */
const LISTS = ['Fredoka, sans-serif', 'sans-serif', '"Arial Black", Impact, sans-serif', 'Georgia, serif', '"Lilita One", sans-serif', 'system-ui, sans-serif', 'Georgia, "Times New Roman", serif', 'monospace', '"Rockwell", "Georgia", serif', '"Courier New", monospace', 'serif', 'Impact, "Arial Black", sans-serif', 'Fredoka, "Arial Rounded MT Bold", system-ui, sans-serif', 'Arial, sans-serif', '"Lilita One", "Impact", sans-serif', '"Comic Sans MS", "Chalkboard SE", cursive', '"Arial Narrow", Arial, sans-serif', '"Arial Black", Arial, sans-serif', '"Arial Rounded MT Bold", "Trebuchet MS", "Verdana", sans-serif', '"Impact", "Haettenschweiler", "Arial Black", sans-serif', '"Chalkduster", "Chalkboard SE", "Comic Sans MS", "Segoe Print", cursive', '"Rockwell", "Cooper Black", "Georgia", serif', '"Brush Script MT", "Lucida Handwriting", cursive', '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'];
// (lists starting with Fredoka or Lilita One left out: both are the @fontsource files in Chrome and Node, and the
// probe page doesn't load them)
const STRINGS = LISTS.filter((l) => !/^"?(Fredoka|Lilita)/.test(l)).flatMap((l) => [`bold 26px ${l}`, `26px ${l}`, `900 26px ${l}`]);
const TEXT = 'DEED OF SALE 10 Pizza Wag';
// (the emoji list, the sprite badges': a ZWJ sequence, single emoji and a VS16 heart)
const textOf = (s, text) => (s.includes('Emoji') ? 'A \u2764\ufe0f\u200d\u{1fa79} \u{1f525} \u{1f47b} \u2764\ufe0f \u{1f468}\u200d\u{1f469}\u200d\u{1f467} z' : text);
const EMOJI = ['❤️‍\u{1FA79}', '\u{1F525}', '\u{1F47B}'];
const W = 460;
const H = 44;

function draw(ctx, font, text, w, h) {
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#000';
  ctx.font = font;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 6, h / 2);
}
const slug = (s) => s.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '');

if (argv.includes('--chrome')) {
  const { startChrome } = await import('../prebuild/harness.mjs');
  const browser = await startChrome();
  try {
    const tab = await browser.open();
    await tab.go('about:blank');
    await new Promise((r) => setTimeout(r, 300));
    await tab.send('DOM.enable');
    await tab.send('CSS.enable');
    const faceOf = async (font) => {
      await tab.eval(`document.body.innerHTML = ''; const d = document.createElement('div'); d.id = 'p'; d.style.font = ${JSON.stringify(font)}; d.textContent = 'DEED OF SALE 10 Pizza Wag'; document.body.appendChild(d); void d.offsetWidth; await new Promise((r) => requestAnimationFrame(() => r()));`);
      const doc = await tab.send('DOM.getDocument');
      const q = await tab.send('DOM.querySelector', { nodeId: doc.result.root.nodeId, selector: '#p' });
      const f = await tab.send('CSS.getPlatformFontsForNode', { nodeId: q.result.nodeId });
      return f.result.fonts.map((x) => `${x.familyName}${x.postScriptName ? ` (${x.postScriptName})` : ''}`).join(' + ');
    };
    const fam = (face) => face.replace(/ \(.*$/, '').split(' + ')[0];
    const map = {};
    const detail = {};
    for (const w of ['bold', 'normal']) {
      const mono = fam(await faceOf(`${w} 26px monospace`));
      const serif = fam(await faceOf(`${w} 26px serif`));
      for (const F of FAMILIES) {
        // (probed against monospace, and against serif when it is monospace-like itself)
        const a = await faceOf(`${w} 26px "${F}", monospace`);
        const b = await faceOf(`${w} 26px "${F}", serif`);
        const got = fam(a) !== mono ? fam(a) : fam(b) !== serif ? fam(b) : null;
        detail[`${w} ${F}`] = { withMono: a, withSerif: b };
        if (w === 'bold') map[F] = got;
      }
      for (const G of GENERICS) {
        const f = await faceOf(`${w} 26px ${G}`);
        detail[`${w} ${G}`] = f;
        if (w === 'bold') map[G] = fam(f);
      }
      // (a list with no family Chrome has: Chrome's standard font)
      const none = await faceOf(`${w} 26px "No Such Font Here"`);
      detail[`${w} (none)`] = none;
      if (w === 'bold') map['(none)'] = fam(none);
    }
    const faces = {};
    for (const s of STRINGS) faces[s] = await faceOf(s);
    for (const [i, e] of EMOJI.entries()) faces[`emoji ${i}`] = await faceOf(`26px sans-serif`).then(async () => {
      await tab.eval(`document.getElementById('p').textContent = ${JSON.stringify(e)}`);
      const doc = await tab.send('DOM.getDocument');
      const q = await tab.send('DOM.querySelector', { nodeId: doc.result.root.nodeId, selector: '#p' });
      const f = await tab.send('CSS.getPlatformFontsForNode', { nodeId: q.result.nodeId });
      return f.result.fonts.map((x) => x.familyName).join(' + ');
    });
    writeFileSync(join(OUT, 'fontmap.json'), JSON.stringify(map, null, 1));
    writeFileSync(join(OUT, 'chrome-faces.json'), JSON.stringify({ map, detail, faces }, null, 1));
    // each font string drawn on a canvas (the CPU canvas: CI mode), as PNGs
    const pngs = await tab.eval(`const out = {}; for (const s of ${JSON.stringify(STRINGS)}) { const c = document.createElement('canvas'); c.width = ${W}; c.height = ${H}; const ctx = c.getContext('2d'); (${draw.toString()})(ctx, s, (${textOf.toString()})(s, ${JSON.stringify(TEXT)}), ${W}, ${H}); out[s] = c.toDataURL('image/png'); } return out;`);
    for (const [s, url] of Object.entries(pngs)) writeFileSync(join(OUT, 'chrome-text', `${slug(s)}.png`), Buffer.from(url.split(',')[1], 'base64'));
    console.log(JSON.stringify(map, null, 1));
  } finally {
    await browser.close();
  }
} else {
  const { installShim, createCanvas, shimStats } = await import('./shim.mjs');
  installShim();
  const { loadImage } = (await import('node:module')).createRequire(import.meta.url)('@napi-rs/canvas');
  mkdirSync(join(OUT, 'node-text'), { recursive: true });
  const rows = ['| font | Chrome face | max | PSNR dB |', '|---|---|---|---|'];
  const faces = existsSync(join(OUT, 'chrome-faces.json')) ? JSON.parse(readFileSync(join(OUT, 'chrome-faces.json'), 'utf8')).faces : {};
  for (const s of STRINGS) {
    const c = createCanvas(W, H);
    draw(c.getContext('2d'), s, textOf(s, TEXT), W, H);
    const png = c.toBuffer('image/png');
    writeFileSync(join(OUT, 'node-text', `${slug(s)}.png`), png);
    const f = join(OUT, 'chrome-text', `${slug(s)}.png`);
    if (!existsSync(f)) continue;
    const a = await loadImage(readFileSync(f));
    const ca = createCanvas(W, H);
    ca.getContext('2d').drawImage(a, 0, 0);
    const da = ca.getContext('2d').getImageData(0, 0, W, H).data;
    const db = c.getContext('2d').getImageData(0, 0, W, H).data;
    let se = 0;
    let max = 0;
    for (let i = 0; i < da.length; i++) {
      const d = Math.abs(da[i] - db[i]);
      se += d * d;
      if (d > max) max = d;
    }
    const psnr = se ? 10 * Math.log10((255 * 255) / (se / da.length)) : 99;
    rows.push(`| \`${s}\` | ${faces[s] ?? ''} | ${max} | ${psnr.toFixed(1)} |`);
  }
  rows.push('', `Node's registrations: ${JSON.stringify(shimStats.fonts ?? {})}`);
  writeFileSync(join(OUT, 'text-compare.md'), rows.join('\n') + '\n');
  console.log(rows.join('\n'));
}

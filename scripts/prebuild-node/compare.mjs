#!/usr/bin/env node
// Experiment (roadmap item 4): Node's paints (run.mjs) against Chrome's (chrome-ref.mjs), image by image. Each entry's
// frames are cut from both sets of atlases and put back in their margins (as src/game/packs.ts crop does), then
// compared as the prebuild's check compares them: each channel's difference times the larger alpha (colour as shown).
// Per unit: pixels compared, how many differ by more than 2, 8 and 32 in 255, the largest difference, the PSNR, and
// the worst image; a diff image of the worst one (Chrome | Node | difference ×8) goes in DIR/diff-<unit>.png.
//
//   node scripts/prebuild-node/compare.mjs --chrome DIR --node DIR --out DIR [--tag T] [--units a,b]
//
// Either DIR may also be a set of packs (a build.json in it: scripts/prebuild/run.mjs --out, Chrome's or Node's
// painter): its units are compared as painted, cut from their atlases (PNG, or WebP as encoded).

import { readFileSync, readdirSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';

const ROOT = resolve(import.meta.dirname, '../..');
const { createCanvas, loadImage } = createRequire(join(ROOT, 'package.json'))('@napi-rs/canvas');
const argv = process.argv.slice(2);
const arg = (k, d) => (argv.includes(`--${k}`) ? argv[argv.indexOf(`--${k}`) + 1] : d);
const [CH, ND, OUT] = ['chrome', 'node', 'out'].map((k) => resolve(arg(k)));
/** --tag T: names the outputs (diff-T-<unit>.png, compare-T.json), to keep several comparisons apart. */
const TAG = arg('tag', '') ? `${arg('tag')}-` : '';
/** --units a,b: only these units of a set of packs. */
const ONLY = arg('units', '') ? new Set(arg('units').split(',')) : null;
/** The packs' near-lossless bound (cwebp -near_lossless 40: at most 4 levels a channel, about 50 dB). An image past
 *  either gets a diff image of its own in DIR/out-of-bound/ (at most OOB_MAX a unit). */
const BOUND_MAX = 4;
const BOUND_DB = 50;
const OOB_MAX = 24;
mkdirSync(join(OUT, 'out-of-bound'), { recursive: true });
/** The sprites unit's 'sprites' entry (the title's sprites, the wave events and the traits' emoji icons), Chrome
 *  above Node, labelled: DIR/sprites-sheet.png. */
async function spriteSheet(names, A, B, file) {
  const cell = 96;
  const cols = 12;
  const rows = Math.ceil(A.length / cols);
  const out = createCanvas(cols * (cell + 6), rows * (cell * 2 + 18));
  const x = out.getContext('2d');
  x.fillStyle = '#3a3a3a';
  x.fillRect(0, 0, out.width, out.height);
  A.forEach((a, i) => {
    const b = B[i];
    const [cx, cy] = [(i % cols) * (cell + 6), Math.floor(i / cols) * (cell * 2 + 18)];
    for (const [j, im] of [a, b].entries()) {
      if (!im) continue;
      const s = Math.min(cell / im.w, cell / im.h, 2);
      x.drawImage(im.c, cx + (cell - im.w * s) / 2, cy + j * cell + (cell - im.h * s) / 2, im.w * s, im.h * s);
    }
    x.fillStyle = '#fff';
    x.font = '10px sans-serif';
    x.fillText(String(names[i] ?? i).slice(0, 16), cx + 2, cy + cell * 2 + 12);
  });
  writeFileSync(file, out.encodeSync('png'));
}

async function atlases(dir, r) {
  return Promise.all(r.atlases.map(async (a) => loadImage(readFileSync(join(dir, a.file ?? `${a.ref}.png`)))));
}
/** A directory's units: a reference's (DIR/<unit>/result.json and its PNGs), or a set of packs' (DIR/build.json: each
 *  unit's entries and atlases as recorded). [name, its dir, its result] */
function unitsOf(dir) {
  const bf = join(dir, 'build.json');
  if (!existsSync(bf)) return new Map(readdirSync(dir).filter((n) => existsSync(join(dir, n, 'result.json'))).map((n) => [n, [join(dir, n), JSON.parse(readFileSync(join(dir, n, 'result.json'), 'utf8'))]]));
  const b = JSON.parse(readFileSync(bf, 'utf8'));
  return new Map(Object.entries(b.units).filter(([id]) => !ONLY || ONLY.has(id)).map(([id, u]) => [id.replace(/[^a-z0-9]+/gi, '-'), [dir, { unit: { id, kind: id.split(':')[0] }, ms: u.ms, wallMs: u.pageMs, entries: u.entries, atlases: u.atlases }]]));
}
/** A frame cut from its atlas, put back in its margins: RGBA bytes, w, h. */
function cut(imgs, f) {
  const [i, x, y, w, h, sx = 0, sy = 0, W = w, H = h] = f;
  const c = createCanvas(W, H);
  c.getContext('2d').drawImage(imgs[i], x, y, w, h, sx, sy, w, h);
  return { d: c.getContext('2d').getImageData(0, 0, W, H).data, w: W, h: H, c };
}
/** A foot's live images put together whole from their deltas (src/game/liveKit.ts drawPacked, packedLiveImages):
 *  each set's own deltas undone, so the two compare as painted (their tiles differ wherever the paints do). */
function wholeLive(frames, d) {
  const T = 4;
  const imgs = frames.map((f) => f.c);
  return imgs.map((im, i) => {
    const dl = d?.x?.[i];
    const r = dl ? imgs[dl[0]] : im;
    const c = createCanvas(r.width, r.height);
    const x = c.getContext('2d');
    if (!dl) x.drawImage(im, 0, 0);
    else {
      x.drawImage(imgs[dl[0]], 0, 0);
      if (dl.length >= 3) {
        const [, ox, oy] = dl;
        const bc = Math.ceil(im.width / (T + 1));
        const [bw, bh, br] = [im.width - bc, im.height, Math.ceil(im.height / T)];
        x.imageSmoothingEnabled = false;
        x.globalCompositeOperation = 'destination-out';
        x.drawImage(im, bw, 0, bc, br, ox, oy, bc * T, br * T);
        x.globalCompositeOperation = 'source-over';
        x.drawImage(im, 0, 0, bw, bh, ox, oy, bw, bh);
      }
    }
    return { d: x.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height, c };
  });
}
function diffImage(a, b, file) {
  const s = Math.min(1, 900 / a.w);
  const w = Math.max(1, Math.round(a.w * s));
  const h = Math.max(1, Math.round(a.h * s));
  const out = createCanvas(w * 3 + 16, h);
  const x = out.getContext('2d');
  x.fillStyle = '#303030';
  x.fillRect(0, 0, out.width, out.height);
  x.drawImage(a.c, 0, 0, w, h);
  x.drawImage(b.c, w + 8, 0, w, h);
  const dc = createCanvas(a.w, a.h);
  const dd = dc.getContext('2d').createImageData(a.w, a.h);
  for (let j = 0; j < a.d.length; j += 4) {
    const al = Math.max(a.d[j + 3], b.d[j + 3]);
    let m = Math.abs(a.d[j + 3] - b.d[j + 3]);
    for (let k = 0; k < 3; k++) m = Math.max(m, Math.round((Math.abs(a.d[j + k] - b.d[j + k]) * al) / 255));
    const v = Math.min(255, m * 8);
    // (white: a difference ×8; red where it's over 32 levels)
    dd.data[j] = m > 32 ? 255 : v;
    dd.data[j + 1] = m > 32 ? 40 : v;
    dd.data[j + 2] = m > 32 ? 40 : v;
    dd.data[j + 3] = 255;
  }
  dc.getContext('2d').putImageData(dd, 0, 0);
  x.drawImage(dc, 2 * (w + 8), 0, w, h);
  writeFileSync(file, out.encodeSync('png'));
}

const rows = [];
const [UC, UN] = [unitsOf(CH), unitsOf(ND)];
for (const name of [...UC.keys()].sort()) {
  if (!UN.has(name)) {
    rows.push({ unit: name, note: 'not painted in Node' });
    continue;
  }
  const [[dc, rc], [dn, rn]] = [UC.get(name), UN.get(name)];
  const [ic, inn] = [await atlases(dc, rc), await atlases(dn, rn)];
  const st = { unit: name, kind: rc.unit.kind, chromeMs: rc.ms, nodeMs: rn.ms, chromeWall: rc.wallMs, nodeWall: rn.wallMs, keys: 0, missing: [], extra: [], images: 0, sizeMismatch: [], px: 0, d2: 0, d8: 0, d32: 0, max: 0, se: 0, worst: null, overMax: 0, underDb: 0, oob: [] };
  for (const [key, e] of Object.entries(rc.entries)) {
    const en = rn.entries[key];
    if (!en) {
      st.missing.push(key);
      continue;
    }
    st.keys++;
    if (JSON.stringify({ ...e.d, x: undefined }) !== JSON.stringify({ ...en.d, x: undefined })) st.dataDiffers = (st.dataDiffers ?? 0) + 1;
    const live = key.startsWith('live:');
    const A = live ? wholeLive(e.f.map((f) => cut(ic, f)), e.d) : null;
    const B = live ? wholeLive(en.f.map((f) => cut(inn, f)), en.d) : null;
    for (const [fi, f] of e.f.entries()) {
      const a = live ? A[fi] : cut(ic, f);
      if (!en.f[fi]) {
        st.sizeMismatch.push(`${key}#${fi}: no frame`);
        continue;
      }
      const b = live ? B[fi] : cut(inn, en.f[fi]);
      if (a.w !== b.w || a.h !== b.h) {
        st.sizeMismatch.push(`${key}#${fi}: ${a.w}×${a.h} vs ${b.w}×${b.h}`);
        continue;
      }
      st.images++;
      let fse = 0;
      let fmax = 0;
      for (let j = 0; j < a.d.length; j += 4) {
        const al = Math.max(a.d[j + 3], b.d[j + 3]);
        let m = Math.abs(a.d[j + 3] - b.d[j + 3]);
        fse += m * m;
        for (let k = 0; k < 3; k++) {
          const d = Math.round((Math.abs(a.d[j + k] - b.d[j + k]) * al) / 255);
          fse += d * d;
          if (d > m) m = d;
        }
        if (m > 2) st.d2++;
        if (m > 8) st.d8++;
        if (m > 32) st.d32++;
        if (m > fmax) fmax = m;
      }
      st.px += a.w * a.h;
      st.se += fse;
      st.max = Math.max(st.max, fmax);
      const psnr = fse ? 10 * Math.log10((255 * 255) / (fse / (a.w * a.h * 4))) : 99;
      if (fmax > BOUND_MAX) st.overMax++;
      if (psnr < BOUND_DB) st.underDb++;
      if ((fmax > 32 || psnr < BOUND_DB) && st.oob.length < OOB_MAX) {
        const nm = Array.isArray(e.d?.sprites) ? [...e.d.sprites, ...(e.d.events ?? [])][fi] : Array.isArray(e.d?.props) ? e.d.props[fi] : null;
        st.oob.push({ key: `${key}#${fi}`, name: nm ?? undefined, psnr: +psnr.toFixed(1), max: fmax });
        diffImage(a, b, join(OUT, 'out-of-bound', `${TAG}${name}-${`${key}-${fi}${nm ? `-${nm}` : ''}`.replace(/[^a-z0-9_-]+/gi, '-')}.png`));
      }
      if (!st.worst || psnr < st.worst.psnr) st.worst = { key: `${key}#${fi}`, psnr: +psnr.toFixed(1), max: fmax, a, b };
    }
  }
  for (const k of Object.keys(rn.entries)) if (!rc.entries[k]) st.extra.push(k);
  if (rc.entries.sprites && rn.entries.sprites) {
    const e = rc.entries.sprites;
    await spriteSheet([...(e.d?.sprites ?? []), ...(e.d?.events ?? [])], e.f.map((f) => cut(ic, f)), rn.entries.sprites.f.map((f) => cut(inn, f)), join(OUT, `${TAG}sprites-sheet.png`));
  }
  if (st.worst) {
    diffImage(st.worst.a, st.worst.b, join(OUT, `diff-${TAG}${name}.png`));
    delete st.worst.a;
    delete st.worst.b;
  }
  st.psnr = st.se ? +(10 * Math.log10((255 * 255) / (st.se / (st.px * 4)))).toFixed(1) : 99;
  delete st.se;
  rows.push(st);
}
writeFileSync(join(OUT, `compare-${TAG}json`.replace(/-json$/, '.json')), JSON.stringify(rows, null, 1));
// (a table for the report: times both ways, the bound)
const md = ['| unit | kind | images | max | PSNR dB | images > 4 levels | images < 50 dB | worst | Chrome paint ms | Node paint ms | ratio | Chrome wall ms | Node wall ms |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|'];
for (const r of rows) {
  if (r.note) md.push(`| ${r.unit} | | | | | | | ${r.note} | | | | | |`);
  else md.push(`| ${r.unit} | ${r.kind} | ${r.images} | ${r.max} | ${r.psnr} | ${r.overMax} | ${r.underDb} | ${r.worst?.key} (${r.worst?.psnr} dB, max ${r.worst?.max}) | ${r.chromeMs} | ${r.nodeMs} | ${(r.nodeMs / r.chromeMs).toFixed(2)}× | ${r.chromeWall} | ${r.nodeWall} |`);
}
const ok = rows.filter((r) => !r.note);
const sum = (k) => ok.reduce((a, r) => a + (r[k] ?? 0), 0);
md.push(`| **all** | | ${sum('images')} | | | ${sum('overMax')} | ${sum('underDb')} | | ${sum('chromeMs')} | ${sum('nodeMs')} | ${(sum('nodeMs') / sum('chromeMs')).toFixed(2)}× | ${sum('chromeWall')} | ${sum('nodeWall')} |`);
for (const r of ok) if (r.oob.length || r.missing.length || r.extra.length || r.sizeMismatch.length) md.push('', `**${r.unit}**: ${[r.oob.length ? `out of bound: ${r.oob.map((o) => `${o.key}${o.name ? ` (${o.name})` : ''} ${o.psnr} dB max ${o.max}`).join(', ')}` : '', r.missing.length ? `missing in Node: ${r.missing.join(', ')}` : '', r.extra.length ? `only in Node: ${r.extra.join(', ')}` : '', r.sizeMismatch.length ? `sizes differ: ${r.sizeMismatch.join('; ')}` : ''].filter(Boolean).join('; ')}`);
writeFileSync(join(OUT, `${TAG}table.md`), md.join('\n') + '\n');
const pct = (n, px) => `${((100 * n) / Math.max(1, px)).toFixed(2)}%`;
console.log('unit                 imgs  px(M)  >2       >8       >32      max  PSNR   worst (PSNR)                     chrome ms  node ms');
for (const r of rows) {
  if (r.note) {
    console.log(`${r.unit.padEnd(20)} ${r.note}`);
    continue;
  }
  console.log(`${r.unit.padEnd(20)} ${String(r.images).padStart(4)}  ${(r.px / 1e6).toFixed(2).padStart(5)}  ${pct(r.d2, r.px).padEnd(8)} ${pct(r.d8, r.px).padEnd(8)} ${pct(r.d32, r.px).padEnd(8)} ${String(r.max).padStart(3)}  ${String(r.psnr).padStart(5)}  ${`${r.worst?.key} (${r.worst?.psnr})`.padEnd(32)} ${String(r.chromeMs).padStart(9)}  ${String(r.nodeMs).padStart(7)}${r.missing.length ? `  missing ${r.missing.length}` : ''}${r.extra.length ? `  extra ${r.extra.length}` : ''}${r.sizeMismatch.length ? `  size ${r.sizeMismatch.join('; ')}` : ''}${r.dataDiffers ? `  data differs ${r.dataDiffers}` : ''}`);
}

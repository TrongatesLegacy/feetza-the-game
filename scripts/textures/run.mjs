#!/usr/bin/env node
// The painters' image textures (src/art/scene/texture.ts): a small library of surface detail (skin, leather, cloth,
// paper, wood, stone, metal, lava) and two made here (caustics, smoke), prepared for painting at card scale.
//
//   node scripts/textures/run.mjs fetch [name ...]   download the sources (each into its own new .cache/web-assets/<name>/)
//   node scripts/textures/run.mjs build [name ...]   make public/art/textures/*.webp, the credits and the kit's list
//
// Rules: CC0 (preferred) or CC-BY only, from Poly Haven (api.polyhaven.com) and ambientCG (ambientcg.com/api/v2)
// through their own APIs and download links, never scraped. The downloads are image data only: this script reads
// them with ffmpeg and nothing in their folders is ever run. Every texture is credited in public/art/CREDITS.md and
// public/art/credits.json (written by `build`).
//
// What `build` makes from each source, 512 × 512 (the cards are painted at 560 × 600: a texture tiles over a
// shape at a few hundred texels, so 512 is plenty), WebP:
//   <name>.webp      detail: the albedo's luminance high-passed (its large-scale light and colour taken out), centred
//                    on mid grey, its contrast evened: overlay or soft-light it over any colour and only the surface's
//                    grain shows. Seamless (the high-pass wraps round).
//   <name>-h.webp    height: the source's displacement, levelled to the full range (lit bumps: texture.ts bumpMap).
//   <name>-c.webp    colour (only where `color` is set): the albedo itself, for a surface whose colour varies.
// The made ones are drawn here, tileable, from a fixed seed: caustics (a bright web on black, to add over water) and
// smoke (soft fBm noise, warped).
//
// Then it writes src/art/scene/textureLib.ts (every texture's files, size and a hash of their bytes: a texture that
// changes changes the source the prebuild's card units depend on, so they're repainted).

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '../..');
const CACHE = join(ROOT, '.cache/web-assets');
const WORK = join(ROOT, '.cache/textures-work');
const OUT = join(ROOT, 'public/art/textures');
const SIZE = 512;
const UA = { 'User-Agent': 'texture-fetch/1.0' };

/**
 * The library. `src`: 'ph' (Poly Haven), 'acg' (ambientCG) or 'made' (drawn here). `use`: what a painter uses it for.
 * `blur`: the high-pass's radius (texels at 512: the largest grain kept). `color`: also keep the albedo.
 */
const LIB = [
  { name: 'skin', src: 'ph', id: 'leather_white', blur: 10, use: 'skin and pores: fine, soft grain (a foot, a face, a hand)' },
  { name: 'neoprene', src: 'ph', id: 'scuba_suede', blur: 12, use: 'wet rubber and sharkskin: a tight, even pebble' },
  { name: 'leather', src: 'acg', id: 'Leather037', blur: 18, use: 'leather: creased, worn grain (a boot, a strap, a book)' },
  { name: 'velvet', src: 'ph', id: 'velour_velvet', blur: 18, use: 'velvet: soft pile with its sheen breaks (curtains, a cushion)' },
  { name: 'wool', src: 'ph', id: 'caban', blur: 14, use: 'wool coat cloth: a woven twill (a coat, a jacket, a hat)' },
  { name: 'paper', src: 'acg', id: 'Paper006', blur: 30, color: true, use: 'parchment and paper: fibre and mottling (a contract, a menu)' },
  { name: 'wood', src: 'ph', id: 'american_walnut_veneer', blur: 40, color: true, use: 'wood grain: walnut veneer (a table, a frame, a peel)' },
  { name: 'stone', src: 'acg', id: 'Rock030', blur: 40, use: 'stone: rough, cracked rock (an idol, a wall, a plinth)' },
  { name: 'brushed', src: 'acg', id: 'Metal009', blur: 30, use: 'brushed metal: fine scratches in one direction (steel, a tank frame)' },
  { name: 'worn', src: 'acg', id: 'Metal053C', blur: 40, use: 'worn metal: pitted, scuffed iron (armour, brass, an old tool)' },
  { name: 'lava', src: 'acg', id: 'Lava004', blur: 40, color: true, use: 'fire and embers: cracked crust over glowing veins (hellfire, coals)' },
  { name: 'caustics', src: 'made', use: 'water caustics: a bright web of light (add it over water and what is under it)' },
  { name: 'smoke', src: 'made', use: 'smoke and noise: soft warped fBm (smoke, mist, steam, clouds)' },
];

const argv = process.argv.slice(2);
const cmd = argv[0];
const only = argv.slice(1);
const picked = LIB.filter((t) => !only.length || only.includes(t.name));

async function getJson(url) {
  const r = await fetch(url, { headers: UA });
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.json();
}
async function download(url, file) {
  const r = await fetch(url, { headers: UA });
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  writeFileSync(file, Buffer.from(await r.arrayBuffer()));
}

/** Each source into its own new folder, with what it is (meta.json: its page, author, licence and files). */
async function fetchAll() {
  for (const t of picked) {
    if (t.src === 'made') continue;
    const dir = join(CACHE, t.name);
    if (existsSync(join(dir, 'meta.json'))) {
      console.log(`${t.name}: have it`);
      continue;
    }
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    let meta;
    if (t.src === 'ph') {
      const info = await getJson(`https://api.polyhaven.com/info/${t.id}`);
      const files = await getJson(`https://api.polyhaven.com/files/${t.id}`);
      const albedo = files.Diffuse['1k'].jpg.url;
      const disp = files.Displacement['1k'].jpg?.url ?? files.Displacement['1k'].png.url;
      await download(albedo, join(dir, 'albedo.jpg'));
      await download(disp, join(dir, `disp.${disp.split('.').pop()}`));
      meta = { site: 'Poly Haven', page: `https://polyhaven.com/a/${t.id}`, title: info.name, author: Object.keys(info.authors).join(', '), license: 'CC0 1.0', files: [albedo, disp] };
    } else {
      const j = await getJson(`https://ambientcg.com/api/v2/full_json?id=${t.id}&include=downloadData`);
      const a = j.foundAssets[0];
      const dl = a.downloadFolders.default.downloadFiletypeCategories.zip.downloads.find((d) => d.attribute === '1K-JPG');
      const zip = join(dir, 'src.zip');
      await download(dl.downloadLink, zip);
      // (only the colour and displacement maps: image data, nothing else unpacked)
      execFileSync('unzip', ['-q', '-o', '-j', zip, '*_Color.jpg', '*_Displacement.jpg', '-d', dir]);
      rmSync(zip);
      for (const f of readdirSync(dir)) {
        if (f.endsWith('_Color.jpg')) execFileSync('mv', [join(dir, f), join(dir, 'albedo.jpg')]);
        if (f.endsWith('_Displacement.jpg')) execFileSync('mv', [join(dir, f), join(dir, 'disp.jpg')]);
      }
      meta = { site: 'ambientCG', page: `https://ambientcg.com/view?id=${t.id}`, title: a.displayName ?? t.id, author: 'Lennart Demes (ambientCG)', license: 'CC0 1.0', files: [dl.downloadLink] };
    }
    writeFileSync(join(dir, 'meta.json'), JSON.stringify(meta, null, 2));
    console.log(`${t.name}: ${meta.site} ${meta.title} by ${meta.author}`);
  }
}

// ——— image data: decoded and encoded by ffmpeg and cwebp, worked on here as plain arrays ———

/** A source image as SIZE × SIZE grey (or RGB) bytes. */
function decode(file, rgb = false) {
  return execFileSync('ffmpeg', ['-loglevel', 'error', '-i', file, '-vf', `scale=${SIZE}:${SIZE}:flags=area`, '-f', 'rawvideo', '-pix_fmt', rgb ? 'rgb24' : 'gray', '-'], { maxBuffer: 64 << 20 });
}
/** Grey (or RGB) bytes to a WebP in OUT. */
function encode(bytes, name, rgb = false, q = 82) {
  mkdirSync(WORK, { recursive: true });
  const png = join(WORK, `${name}.png`);
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', rgb ? 'rgb24' : 'gray', '-s', `${SIZE}x${SIZE}`, '-i', '-', png], { input: Buffer.from(bytes) });
  execFileSync('cwebp', ['-quiet', '-q', String(q), '-m', '6', ...(rgb ? [] : ['-noalpha']), png, '-o', join(OUT, `${name}.webp`)]);
}

/** A box blur that wraps round the edges (three passes: near-Gaussian), so a tile stays seamless. */
function blurWrap(src, r) {
  const n = SIZE;
  let a = Float32Array.from(src);
  const b = new Float32Array(n * n);
  const pass = (from, to, horiz) => {
    for (let j = 0; j < n; j++) {
      let s = 0;
      for (let k = -r; k <= r; k++) s += horiz ? from[j * n + ((k + n) % n)] : from[((k + n) % n) * n + j];
      for (let i = 0; i < n; i++) {
        if (horiz) to[j * n + i] = s / (2 * r + 1);
        else to[i * n + j] = s / (2 * r + 1);
        const add = (i + r + 1) % n;
        const sub = (i - r + n) % n;
        s += horiz ? from[j * n + add] - from[j * n + sub] : from[add * n + j] - from[sub * n + j];
      }
    }
  };
  for (let p = 0; p < 3; p++) {
    pass(a, b, true);
    pass(b, a, false);
  }
  return a;
}

/** Mean grey, the contrast set by its spread (a standard deviation of `sd` grey levels), clamped. */
function level(f, mid, sd) {
  let m = 0;
  for (const v of f) m += v;
  m /= f.length;
  let s = 0;
  for (const v of f) s += (v - m) ** 2;
  s = Math.sqrt(s / f.length) || 1;
  return Uint8Array.from(f, (v) => Math.max(0, Math.min(255, Math.round(mid + ((v - m) / s) * sd))));
}

/** Levelled to the full range between its 1st and 99th percentiles. */
function stretch(f) {
  const sorted = Float32Array.from(f).sort();
  const lo = sorted[Math.floor(f.length * 0.01)];
  const hi = sorted[Math.floor(f.length * 0.99)];
  return Uint8Array.from(f, (v) => Math.max(0, Math.min(255, Math.round(((v - lo) / (hi - lo || 1)) * 255))));
}

/** The albedo's grain: itself less its blur (its light and colour fields gone), mid grey. */
function detail(grey, r) {
  const bl = blurWrap(grey, r);
  return level(Float32Array.from(grey, (v, i) => v - bl[i]), 128, 34);
}

// ——— the made ones (a fixed seed: the same bytes every build) ———

function mulberry(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Caustics: the web where two layers of tileable Worley cells meet (F2 − F1 small: a bright line), sharpened. */
function caustics() {
  const rnd = mulberry(7);
  const layer = (cells, jitter) => {
    const pts = [];
    for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) pts.push([(i + 0.5 + (rnd() - 0.5) * jitter) / cells, (j + 0.5 + (rnd() - 0.5) * jitter) / cells]);
    const out = new Float32Array(SIZE * SIZE);
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const u = x / SIZE;
        const v = y / SIZE;
        const ci = Math.floor(u * cells);
        const cj = Math.floor(v * cells);
        let f1 = 9;
        let f2 = 9;
        for (let dj = -2; dj <= 2; dj++) {
          for (let di = -2; di <= 2; di++) {
            const ii = (ci + di + cells) % cells;
            const jj = (cj + dj + cells) % cells;
            const p = pts[jj * cells + ii];
            // (the wrapped copy of the point nearest this pixel)
            let dx = p[0] - u;
            let dy = p[1] - v;
            dx -= Math.round(dx);
            dy -= Math.round(dy);
            const d = Math.hypot(dx, dy) * cells;
            if (d < f1) {
              f2 = f1;
              f1 = d;
            } else if (d < f2) f2 = d;
          }
        }
        out[y * SIZE + x] = f2 - f1;
      }
    }
    return out;
  };
  const a = layer(7, 0.95);
  const b = layer(11, 0.9);
  const w = Float32Array.from(a, (va, i) => {
    const la = Math.exp(-va * 9);
    const lb = Math.exp(-b[i] * 11);
    return Math.pow(la * 0.75 + lb * 0.55 + la * lb * 0.9, 1.6);
  });
  // (softened a little: light through water, not ink)
  const s = blurWrap(w, 1);
  return stretch(s);
}

/** Smoke: tileable value-noise fBm, its domain warped by a second fBm, so it curls. */
function smoke() {
  const rnd = mulberry(11);
  const grid = (p) => Float32Array.from({ length: p * p }, () => rnd());
  const octs = [4, 8, 16, 32, 64].map((p) => ({ p, g: grid(p) }));
  const warpO = [3, 6, 12].map((p) => ({ p, g: grid(p) }));
  const s = (t) => t * t * (3 - 2 * t);
  const val = (o, u, v) => {
    const x = u * o.p;
    const y = v * o.p;
    const i = Math.floor(x);
    const j = Math.floor(y);
    const fx = s(x - i);
    const fy = s(y - j);
    const at = (a, b) => o.g[(((b % o.p) + o.p) % o.p) * o.p + (((a % o.p) + o.p) % o.p)];
    return (at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fy) + (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fy;
  };
  const fbm = (os, u, v) => os.reduce((acc, o, k) => acc + val(o, u, v) * 0.5 ** k, 0);
  const out = new Float32Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE;
      const v = y / SIZE;
      // (the warp is a whole number of tiles' worth of noise: it wraps too)
      const wu = fbm(warpO, u, v) - 0.875;
      const wv = fbm(warpO, u + 0.37, v + 0.61) - 0.875;
      out[y * SIZE + x] = fbm(octs, u + wu * 0.25, v + wv * 0.25);
    }
  }
  return stretch(out);
}

function build() {
  mkdirSync(OUT, { recursive: true });
  const credits = [];
  for (const t of picked) {
    if (t.src === 'made') {
      encode(t.name === 'caustics' ? caustics() : smoke(), t.name);
      credits.push({ name: t.name, files: [`${t.name}.webp`], title: t.name === 'caustics' ? 'Caustics (drawn for Feetza)' : 'Smoke noise (drawn for Feetza)', author: 'Made for Feetza (scripts/textures/run.mjs)', license: 'CC0 1.0', url: '', use: t.use });
      console.log(`${t.name}: made`);
      continue;
    }
    const dir = join(CACHE, t.name);
    const meta = JSON.parse(readFileSync(join(dir, 'meta.json'), 'utf8'));
    const albedo = join(dir, 'albedo.jpg');
    const disp = readdirSync(dir).find((f) => f.startsWith('disp.'));
    encode(detail(decode(albedo), t.blur), t.name);
    const files = [`${t.name}.webp`];
    if (disp) {
      encode(stretch(Float32Array.from(decode(join(dir, disp)))), `${t.name}-h`);
      files.push(`${t.name}-h.webp`);
    }
    if (t.color) {
      encode(decode(albedo, true), `${t.name}-c`, true, 80);
      files.push(`${t.name}-c.webp`);
    }
    credits.push({ name: t.name, files, title: meta.title, author: meta.author, license: meta.license, url: meta.page, site: meta.site, use: t.use });
    console.log(`${t.name}: ${files.join(', ')}`);
  }
  // (all of them, not just the ones built now: the list and the credits are the whole library)
  const all = LIB.map((t) => credits.find((c) => c.name === t.name) ?? prior(t.name)).filter(Boolean);
  writeFileSync(join(ROOT, 'public/art/credits.json'), JSON.stringify(all, null, 2) + '\n');
  writeCreditsMd(all);
  writeLib(all);
  const bytes = readdirSync(OUT).reduce((n, f) => n + statSync(join(OUT, f)).size, 0);
  console.log(`public/art/textures: ${readdirSync(OUT).length} files, ${(bytes / 1024).toFixed(0)} KB`);
}

function prior(name) {
  const f = join(ROOT, 'public/art/credits.json');
  return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')).find((c) => c.name === name) : null;
}

function writeCreditsMd(all) {
  const lines = [
    '# Art credits',
    '',
    'The painters\' image textures (`textures/`, used by `src/art/scene/texture.ts` while the cards are painted; the',
    'prebuilt packs carry the painted result, so a player\'s browser doesn\'t download them). Every source is public domain',
    '(CC0 1.0): no attribution is required, but each is credited here and in `credits.json`. They were downloaded through',
    'each site\'s own API and download links (`node scripts/textures/run.mjs fetch`), reduced to 512 × 512 and made into',
    'grey detail and height maps (and, where noted, a colour map) by `node scripts/textures/run.mjs build`.',
    '',
  ];
  for (const c of all) {
    lines.push(`- \`${c.files.join('`, `')}\` — ${c.url ? `“${c.title}” by ${c.author}, ${c.site}, ${c.license}  ` : `${c.title}, ${c.license}`}`);
    if (c.url) lines.push(`  Source: ${c.url}  `);
    lines.push(`  Used for ${c.use}.`);
  }
  writeFileSync(join(ROOT, 'public/art/CREDITS.md'), lines.join('\n') + '\n');
}

function writeLib(all) {
  const rows = all.map((c) => {
    const h = createHash('sha256');
    for (const f of c.files) h.update(readFileSync(join(OUT, f)));
    return `  ${c.name}: { maps: ${JSON.stringify(c.files.map((f) => (f.endsWith('-h.webp') ? 'h' : f.endsWith('-c.webp') ? 'c' : 'd')))}, v: '${h.digest('hex').slice(0, 10)}' },`;
  });
  const src = `// Written by scripts/textures/run.mjs build: don't edit. The painters' textures in public/art/textures/ (credits:
// public/art/CREDITS.md): each one's maps (d: detail, h: height, c: colour) and a hash of their bytes (a changed
// texture changes this file, which the prebuild's card units depend on, so they're repainted).

export const TEXTURE_LIB = {
${rows.join('\n')}
} as const;

export type TextureName = keyof typeof TEXTURE_LIB;
`;
  writeFileSync(join(ROOT, 'src/art/scene/textureLib.ts'), src);
}

if (cmd === 'fetch') await fetchAll();
else if (cmd === 'build') build();
else console.error('node scripts/textures/run.mjs fetch|build [name ...]');

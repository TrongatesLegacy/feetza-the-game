// The Node painter's fonts: the painters' font strings drawn with the faces Chrome draws them with, on
// Linux (the CI runner).
//
// Chrome on Linux takes a family it hasn't only when fontconfig's substitute is the family itself or metric-compatible
// (Liberation for Arial, Times New Roman and Courier New); otherwise it moves on down the list, and a generic is its
// own default face (font-probe.mjs --chrome reads which face Chrome draws each name with: the map). Registering each
// face under the art's own name (round 3) left napi resolving Arial, Times New Roman and Courier New through
// fontconfig itself, which aliases them to Liberation too, and their bold came out as another face (up to 255 levels
// off). So each file of each face Chrome uses is registered here under a private name of its own (`__fz Liberation
// Sans #1`: napi 1.2.1 keeps one file per registered name on macOS, the last), and the context's `font` setter
// rewrites the families of every font string to the file CSS's matching picks for the string's weight and style (a
// family Chrome passes over is dropped): napi never asks fontconfig and never chooses a face itself. (A bold string
// on a face with no bold file is emboldened by napi as by Chrome.) Reading `font` back gives the string as the
// painter set it.
//
// Emoji ZWJ sequences napi doesn't join (❤️‍🩹) are drawn as the colour emoji font's own ligature glyph (emoji-zwj.mjs).

import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { zwjFont } from './emoji-zwj.mjs';

/** The families the art names (src/, `ctx.font = …`), generics apart (a name not here is kept as it is, and logged in
 *  the run's shimStats.fonts as unknown). */
export const FAMILIES = ['Georgia', 'Impact', 'Arial Black', 'Arial', 'Arial Narrow', 'Arial Rounded MT Bold', 'Times New Roman', 'Courier New', 'Comic Sans MS', 'Chalkboard SE', 'Rockwell', 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', 'Haettenschweiler', 'Chalkduster', 'Segoe Print', 'Cooper Black', 'Lucida Handwriting', 'Trebuchet MS', 'Verdana', 'Brush Script MT'];
export const GENERICS = ['sans-serif', 'serif', 'monospace', 'cursive', 'fantasy', 'system-ui'];
/** Families the shim registers under their own names (the page's @fontsource files, the same in both). */
const OWN = new Set(['lilita one', 'fredoka']);
const ZWJ_FAMILY = '"__fz emoji zwj"';

const fcFamily = (name) => {
  const m = spawnSync('fc-match', ['-f', '%{family[0]}', name], { encoding: 'utf8' });
  return m.status === 0 && m.stdout ? m.stdout.trim() : null;
};
/** Every normal-width file of a family (its bold, italic…; not DejaVu's Condensed). */
const fcFiles = (family) => {
  const l = spawnSync('fc-list', ['-f', '%{file}\n', `${family.replace(/([-:,\\])/g, '\\$1')}:width=100`], { encoding: 'utf8' });
  return [...new Set((l.stdout ?? '').split('\n').filter(Boolean))].sort();
};

const FONT_RE = /^\s*((?:(?:normal|italic|oblique|small-caps|bold|bolder|lighter|\d{3}|(?:ultra-|extra-|semi-)?(?:condensed|expanded))\s+)*)(\d*\.?\d+(?:px|pt|em|rem|%|vh|vw|vmin|vmax)(?:\s*\/\s*[\d.a-z%]+)?)\s+(.+?)\s*$/i;
const familiesOf = (list) => [...list.matchAll(/\s*("[^"]*"|'[^']*'|[^,]+?)\s*(?:,|$)/g)].map((m) => m[1]).filter(Boolean);

/** The file CSS font matching picks from a face's files for a weight and style (CSS Fonts 4, §5.2). */
const pick = (files, weight, italic) => {
  const same = files.filter((f) => f.italic === italic);
  const pool = same.length ? same : files;
  const ws = [...new Set(pool.map((f) => f.weight))];
  const up = (min) => ws.filter((w) => w >= min).sort((a, b) => a - b);
  const down = (max) => ws.filter((w) => w <= max).sort((a, b) => b - a);
  const order = weight >= 400 && weight <= 500 ? [...up(weight).filter((w) => w <= 500), ...down(weight), ...up(501)] : weight < 400 ? [...down(weight), ...up(weight)] : [...up(weight), ...down(weight)];
  return pool.find((f) => f.weight === order[0]).name;
};
const weightOf = (pre) => {
  let w = 400;
  for (const t of pre.toLowerCase().split(/\s+/)) {
    if (/^\d{3}$/.test(t)) w = +t;
    else if (t === 'bold' || t === 'bolder') w = 700;
    else if (t === 'lighter') w = 100;
  }
  return w;
};

/**
 * One of the page's own families with a file a weight (Fredoka: @fontsource's 400, 600 and 700), where napi keeps
 * only the last file registered under one name (macOS: every Fredoka string drew the 700): each file registered under
 * a private name (`__fz Fredoka 600`), and the context's `font` setter rewrites the family to the file CSS's matching
 * picks for the string's weight, as Chrome's @font-face rules pick (800 takes the 700, with no synthetic bold, in
 * both). Reading `font` back gives the string as the painter set it. Not on Linux: napi keeps every file under the
 * one name there (CI's cards are bit-identical to Chrome's), and fonts.mjs installFonts passes the family through.
 * `files`: [{ file, weight }].
 */
export function installOwnWeights(napi, family, files) {
  const got = files.map(({ file, weight }) => ({ name: `"__fz ${family} ${weight}"`, weight, italic: false, ok: napi.GlobalFonts.registerFromPath(file, `__fz ${family} ${weight}`) }));
  if (got.some((g) => !g.ok)) throw new Error(`${family}: a file didn't register (${files.map((f) => f.file).join(', ')})`);
  const key = family.toLowerCase();
  const rewrite = (font) => {
    const m = FONT_RE.exec(font);
    if (!m) return font;
    const toks = familiesOf(m[3]);
    if (!toks.some((t) => t.replace(/^["']|["']$/g, '').trim().toLowerCase() === key)) return font;
    const v = pick(got, weightOf(m[1]), false);
    return `${m[1]}${m[2]} ${toks.map((t) => (t.replace(/^["']|["']$/g, '').trim().toLowerCase() === key ? v : t)).join(', ')}`;
  };
  rewriteFont(napi, rewrite);
}

/** The 2d context's `font` setter through `rewrite` (memoised), its getter giving back the string the painter set. */
function rewriteFont(napi, rewrite) {
  const P = Object.getPrototypeOf(napi.createCanvas(1, 1).getContext('2d'));
  const d = Object.getOwnPropertyDescriptor(P, 'font');
  const rewritten = new Map();
  /** napi's own string for a rewritten font → the string the painter set */
  const back = new Map();
  Object.defineProperty(P, 'font', {
    configurable: true,
    enumerable: d.enumerable,
    get() {
      const v = d.get.call(this);
      return back.get(v) ?? v;
    },
    set(v) {
      const s = String(v);
      let rw = rewritten.get(s);
      if (rw === undefined) rewritten.set(s, (rw = rewrite(s)));
      d.set.call(this, rw);
      if (rw === s) return;
      const now = d.get.call(this);
      // (only if napi took it: an invalid string leaves the old font)
      const fams = FONT_RE.exec(rw)?.[3];
      if (fams && now.endsWith(fams)) back.set(now, s);
    },
  });
  return { P, d };
}

export function installFonts(napi, stats) {
  const fonts = (stats.fonts ??= {});
  // the map: Chrome's (PREBUILD_NODE_FONTMAP=file.json, font-probe.mjs --chrome; null: Chrome passes over the
  // family), or else fontconfig's match for each
  const map = process.env.PREBUILD_NODE_FONTMAP ? JSON.parse(readFileSync(process.env.PREBUILD_NODE_FONTMAP, 'utf8')) : Object.fromEntries([...FAMILIES, ...GENERICS].map((f) => [f, fcFamily(f)]));
  /** lower-case family → its face's files ([{ name, weight, italic }]), or null (dropped) */
  const alias = new Map();
  const faces = new Map();
  let emojiFile = null;
  let n = 0;
  const filesOf = (face) => {
    if (faces.has(face)) return faces.get(face);
    const files = fcFiles(face);
    const got = [];
    for (const f of files) {
      const name = `__fz ${face} #${++n}`;
      if (!napi.GlobalFonts.registerFromPath(f, name)) continue;
      const st = napi.GlobalFonts.families.find((x) => x.family === name)?.styles?.[0];
      got.push({ name: `"${name}"`, file: f, weight: st?.weight ?? 400, italic: st?.style === 'italic' || st?.style === 'oblique' });
    }
    const label = got.length ? `${face}: ${got.map((g) => `${g.file} (${g.weight}${g.italic ? ' italic' : ''})`).join(', ')}${got.length < files.length ? ` (not registered: ${files.filter((f) => !got.some((g) => g.file === f)).join(', ')})` : ''}` : `${face}: no files (${files.join(', ') || 'none found'})`;
    const v = { files: got, label };
    faces.set(face, v);
    if (/emoji/i.test(face) && got.length) emojiFile ??= got[0].file;
    return v;
  };
  for (const [fam, face] of Object.entries(map)) {
    if (fam === '(none)') continue;
    if (!face) {
      alias.set(fam.toLowerCase(), null);
      fonts[fam] = 'not registered (Chrome passes over it)';
      continue;
    }
    const f = filesOf(face);
    // (a face Chrome draws with that isn't here would leave its text to the next family: not Chrome's pixels)
    if (!f.files.length && process.env.PREBUILD_NODE_FONTMAP) throw new Error(`the font map draws ${fam} with ${face}, which isn't installed (${f.label}): install it (.github/actions/prebuild-tools: fonts-liberation, fonts-dejavu-core, fonts-noto-color-emoji), or make the map again (font-probe.mjs --chrome)`);
    alias.set(fam.toLowerCase(), f.files.length ? f.files : null);
    fonts[fam] = f.label;
  }
  // a list with no family Chrome has: Chrome's standard face
  const none = map['(none)'] ? filesOf(map['(none)']).files : null;
  const unknown = new Set();
  const rewrite = (font) => {
    const m = FONT_RE.exec(font);
    if (!m) return font;
    const weight = weightOf(m[1]);
    const italic = /\b(italic|oblique)\b/i.test(m[1]);
    const out = [];
    let found = false;
    for (const tok of familiesOf(m[3])) {
      const key = tok.replace(/^["']|["']$/g, '').trim().toLowerCase();
      if (alias.has(key)) {
        const files = alias.get(key);
        if (!files) continue;
        const v = pick(files, weight, italic);
        if (!out.includes(v)) out.push(v);
        found = true;
      } else {
        out.push(tok);
        if (OWN.has(key)) found = true;
        else if (!unknown.has(tok)) {
          unknown.add(tok);
          // (a family the font map doesn't know falls to fontconfig, which may not draw what Chrome would: say so)
          console.error(`[prebuild-node] font family not in the font map: ${tok} (run scripts/prebuild-node/font-probe.mjs)`);
        }
      }
    }
    if (!found && none?.length) out.push(pick(none, weight, italic));
    return `${m[1]}${m[2]} ${out.join(', ')}`;
  };

  const { P, d } = rewriteFont(napi, rewrite);
  // unknown families seen later are logged too
  Object.defineProperty(fonts, '(unknown families, kept)', { enumerable: true, get: () => (unknown.size ? [...unknown] : undefined) });

  // the colour emoji font's ZWJ ligatures (emoji-zwj.mjs), next to the emoji face in the list (or last, where Chrome's
  // fallback finds it), for the one call
  const zwj = emojiFile ? zwjFont(emojiFile) : null;
  if (!zwj) {
    fonts['(emoji ZWJ)'] = emojiFile ? `no ZWJ ligatures in ${emojiFile}` : 'no colour emoji face';
    return;
  }
  napi.GlobalFonts.register(zwj.font, ZWJ_FAMILY.slice(1, -1));
  const emojiAlias = faces.get([...faces.keys()].find((f) => /emoji/i.test(f)))?.files[0]?.name;
  fonts['(emoji ZWJ)'] = `${zwj.count} ligatures of ${emojiFile}, as ${ZWJ_FAMILY}`;
  const withZwj = new Map();
  const zwjFontOf = (f) => {
    let z = withZwj.get(f);
    if (z === undefined) {
      const i = emojiAlias ? f.indexOf(emojiAlias) : -1;
      z = i >= 0 ? `${f.slice(0, i + emojiAlias.length)}, ${ZWJ_FAMILY}${f.slice(i + emojiAlias.length)}` : `${f}, ${ZWJ_FAMILY}`;
      withZwj.set(f, z);
    }
    return z;
  };
  let joined = 0;
  for (const k of ['fillText', 'strokeText', 'measureText']) {
    const orig = P[k];
    P[k] = function (text, ...rest) {
      const j = zwj.join(text);
      if (j === null) return orig.call(this, text, ...rest);
      const f = d.get.call(this);
      d.set.call(this, zwjFontOf(f));
      try {
        if (k !== 'measureText') fonts['(emoji ZWJ drawn)'] = ++joined;
        return orig.call(this, j, ...rest);
      } finally {
        d.set.call(this, f);
      }
    };
  }
}

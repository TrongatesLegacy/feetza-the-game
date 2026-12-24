// Experiment (the Node prebuild, stage A): emoji ZWJ sequences napi can't join, drawn as the colour emoji font's own
// ligature glyph.
//
// napi (Skia's paragraph layer, 1.2.1) joins most ZWJ sequences (👨‍👩‍👧), but not one whose first emoji is a text-default
// character with VS16 (❤️‍🩹, ❤️‍🔥, 🏳️‍🌈): it draws the parts side by side, a red heart and a plaster for the trait_regen
// icon, where Chrome draws the font's one ligature glyph. This reads the font's GSUB ligatures that contain a ZWJ and
// makes a copy of the font whose cmap maps a private-use codepoint (plane 15) to each ligature glyph and nothing else.
// The shim registers that copy and, in fillText, strokeText and measureText, swaps each such sequence for its codepoint
// (with the copy's family next to the emoji family in the font list): napi then draws the very glyph Chrome's shaping
// lands on, down the same path as any single emoji (its advance, its bitmap strike and scaling), so the art code is
// untouched.

import { readFileSync } from 'node:fs';

const PUA = 0xf0000;
const ZWJ = 0x200d;
const VS16 = 0xfe0f;

/** The sfnt's tables, by tag (a TTC's first font). */
function tablesOf(buf) {
  let base = 0;
  if (buf.toString('latin1', 0, 4) === 'ttcf') base = buf.readUInt32BE(12);
  const n = buf.readUInt16BE(base + 4);
  const out = {};
  for (let i = 0; i < n; i++) {
    const r = base + 12 + i * 16;
    out[buf.toString('latin1', r, r + 4)] = { off: buf.readUInt32BE(r + 8), len: buf.readUInt32BE(r + 12) };
  }
  return { base, tables: out };
}

/** codepoint → glyph id, from the cmap's format 12 (or 4) Unicode subtable. */
function cmapOf(buf, t) {
  const o = t.off;
  const n = buf.readUInt16BE(o + 2);
  const subs = [];
  for (let i = 0; i < n; i++) {
    const r = o + 4 + i * 8;
    const pid = buf.readUInt16BE(r);
    const eid = buf.readUInt16BE(r + 2);
    if (pid === 0 || (pid === 3 && (eid === 1 || eid === 10))) subs.push(o + buf.readUInt32BE(r + 4));
  }
  const map = new Map();
  const fmt12 = subs.find((s) => buf.readUInt16BE(s) === 12);
  if (fmt12 !== undefined) {
    const groups = buf.readUInt32BE(fmt12 + 12);
    for (let g = 0; g < groups; g++) {
      const r = fmt12 + 16 + g * 12;
      const start = buf.readUInt32BE(r);
      const end = buf.readUInt32BE(r + 4);
      const gid = buf.readUInt32BE(r + 8);
      for (let c = start; c <= end; c++) map.set(c, gid + c - start);
    }
    return map;
  }
  const s = subs.find((x) => buf.readUInt16BE(x) === 4);
  if (s === undefined) return map;
  const segs = buf.readUInt16BE(s + 6) / 2;
  const ends = s + 14;
  const starts = ends + segs * 2 + 2;
  const deltas = starts + segs * 2;
  const ranges = deltas + segs * 2;
  for (let i = 0; i < segs; i++) {
    const end = buf.readUInt16BE(ends + i * 2);
    const start = buf.readUInt16BE(starts + i * 2);
    const delta = buf.readInt16BE(deltas + i * 2);
    const ro = buf.readUInt16BE(ranges + i * 2);
    for (let c = start; c <= end && c !== 0xffff; c++) {
      let gid;
      if (!ro) gid = (c + delta) & 0xffff;
      else {
        gid = buf.readUInt16BE(ranges + i * 2 + ro + (c - start) * 2);
        if (gid) gid = (gid + delta) & 0xffff;
      }
      if (gid) map.set(c, gid);
    }
  }
  return map;
}

/** A coverage table's glyphs, in coverage order. */
function coverageOf(buf, o) {
  const fmt = buf.readUInt16BE(o);
  const n = buf.readUInt16BE(o + 2);
  const out = [];
  if (fmt === 1) for (let i = 0; i < n; i++) out.push(buf.readUInt16BE(o + 4 + i * 2));
  else
    for (let i = 0; i < n; i++) {
      const r = o + 4 + i * 6;
      for (let g = buf.readUInt16BE(r); g <= buf.readUInt16BE(r + 2); g++) out.push(g);
    }
  return out;
}

/** Every GSUB ligature (lookup type 4, or 7 wrapping 4): [component glyphs, ligature glyph]. */
function ligaturesOf(buf, t) {
  const o = t.off;
  const lookups = o + buf.readUInt16BE(o + 8);
  const n = buf.readUInt16BE(lookups);
  const out = [];
  const sub4 = (s) => {
    const cov = coverageOf(buf, s + buf.readUInt16BE(s + 2));
    const sets = buf.readUInt16BE(s + 4);
    for (let i = 0; i < sets; i++) {
      const ls = s + buf.readUInt16BE(s + 6 + i * 2);
      const ligs = buf.readUInt16BE(ls);
      for (let j = 0; j < ligs; j++) {
        const l = ls + buf.readUInt16BE(ls + 2 + j * 2);
        const glyph = buf.readUInt16BE(l);
        const k = buf.readUInt16BE(l + 2);
        const comps = [cov[i]];
        for (let c = 1; c < k; c++) comps.push(buf.readUInt16BE(l + 4 + (c - 1) * 2));
        out.push([comps, glyph]);
      }
    }
  };
  for (let i = 0; i < n; i++) {
    const L = lookups + buf.readUInt16BE(lookups + 2 + i * 2);
    const type = buf.readUInt16BE(L);
    const subs = buf.readUInt16BE(L + 4);
    for (let j = 0; j < subs; j++) {
      const s = L + buf.readUInt16BE(L + 6 + j * 2);
      if (type === 4) sub4(s);
      else if (type === 7 && buf.readUInt16BE(s + 2) === 4) sub4(s + buf.readUInt32BE(s + 4));
    }
  }
  return out;
}

function checksum(b) {
  let s = 0;
  for (let i = 0; i < b.length; i += 4) s = (s + ((b[i] << 24) | ((b[i + 1] ?? 0) << 16) | ((b[i + 2] ?? 0) << 8) | (b[i + 3] ?? 0))) >>> 0;
  return s;
}

/** The font with its cmap replaced by one format 12 subtable: each [codepoint, glyph] given, nothing else. */
function withCmap(buf, base, tables, pairs) {
  pairs.sort((a, b) => a[0] - b[0]);
  const groups = pairs.length;
  const sub = Buffer.alloc(16 + groups * 12);
  sub.writeUInt16BE(12, 0);
  sub.writeUInt32BE(sub.length, 4);
  sub.writeUInt32BE(groups, 12);
  pairs.forEach(([c, g], i) => {
    sub.writeUInt32BE(c, 16 + i * 12);
    sub.writeUInt32BE(c, 20 + i * 12);
    sub.writeUInt32BE(g, 24 + i * 12);
  });
  const cmap = Buffer.concat([Buffer.from([0, 0, 0, 2, 0, 0, 0, 4, 0, 0, 0, 20, 0, 3, 0, 10, 0, 0, 0, 20]), sub]);
  const tags = Object.keys(tables).sort();
  const datas = tags.map((tag) => (tag === 'cmap' ? cmap : Buffer.from(buf.subarray(tables[tag].off, tables[tag].off + tables[tag].len))));
  const head = datas[tags.indexOf('head')];
  if (head) head.writeUInt32BE(0, 8);
  const n = tags.length;
  const dir = Buffer.alloc(12 + n * 16);
  buf.copy(dir, 0, base, base + 4);
  let p2 = 1;
  while (p2 * 2 <= n) p2 *= 2;
  dir.writeUInt16BE(n, 4);
  dir.writeUInt16BE(p2 * 16, 6);
  dir.writeUInt16BE(Math.log2(p2), 8);
  dir.writeUInt16BE(n * 16 - p2 * 16, 10);
  const parts = [dir];
  let off = dir.length;
  let headAt = -1;
  tags.forEach((tag, i) => {
    const d = datas[i];
    const r = 12 + i * 16;
    dir.write(tag, r, 'latin1');
    dir.writeUInt32BE(checksum(d), r + 4);
    dir.writeUInt32BE(off, r + 8);
    dir.writeUInt32BE(d.length, r + 12);
    if (tag === 'head') headAt = off;
    const pad = (4 - (d.length % 4)) % 4;
    parts.push(d, Buffer.alloc(pad));
    off += d.length + pad;
  });
  const out = Buffer.concat(parts);
  if (headAt >= 0) out.writeUInt32BE((0xb1b0afba - checksum(out)) >>> 0, headAt + 8);
  return out;
}

/**
 * The ZWJ ligatures of the colour emoji font at `path`: `font`, the copy to register (each ligature glyph at a
 * private-use codepoint), and `join(text)`, the text with each sequence the font has a ligature for (VS16s apart, as
 * shaping takes them) swapped for its codepoint, or null when it has none.
 */
export function zwjFont(path) {
  const buf = readFileSync(path);
  const { base, tables } = tablesOf(buf);
  if (!tables.cmap || !tables.GSUB) return null;
  const cmap = cmapOf(buf, tables.cmap);
  const cps = new Map();
  for (const [c, g] of cmap) if (!cps.has(g) || c === VS16) cps.set(g, c);
  const zwj = cmap.get(ZWJ);
  const vs16 = cmap.get(VS16);
  const seqs = new Map();
  const pairs = [];
  for (const [comps, glyph] of ligaturesOf(buf, tables.GSUB)) {
    if (zwj === undefined || !comps.includes(zwj)) continue;
    const key = comps
      .filter((g) => g !== vs16)
      .map((g) => cps.get(g))
      .filter((c) => c !== undefined && c !== VS16);
    if (key.length < comps.filter((g) => g !== vs16).length) continue;
    const k = String.fromCodePoint(...key);
    if (seqs.has(k)) continue;
    const cp = PUA + pairs.length;
    seqs.set(k, String.fromCodePoint(cp));
    pairs.push([cp, glyph]);
  }
  if (!pairs.length) return null;
  const font = withCmap(buf, base, tables, pairs);
  // the longest sequences first (a family before the couple it starts with)
  const keys = [...seqs.keys()].sort((a, b) => b.length - a.length);
  const esc = (s) => [...s].map((c) => `\\u{${c.codePointAt(0).toString(16)}}`).join('\\u{fe0f}?');
  const re = new RegExp(keys.map((k) => `${esc(k)}\\u{fe0f}?`).join('|'), 'gu');
  return {
    font,
    count: pairs.length,
    join(text) {
      if (typeof text !== 'string' || !text.includes('‍')) return null;
      let hit = false;
      const out = text.replace(re, (m) => {
        const k = m.replace(/\u{fe0f}/gu, '');
        const v = seqs.get(k);
        if (!v) return m;
        hit = true;
        return v;
      });
      return hit ? out : null;
    },
  };
}

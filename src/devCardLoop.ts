// Dev: the card loop's page (scripts/cardloop.mjs serves it at /__cardloop?id=<topping>): one card's art, painted fresh
// (no packs, no art cache), then its still at full card size, a strip of live frames across its loop (and the frames
// either side of the loop point), and its small sizes (Your Toppings' strip and banner, a phone's and a desktop's
// full-art row, a chip), posted back to the script as PNGs with the safe-band audit, the paint time and the memory.
// Nothing else of the game loads: no Phaser, no boot, so a save is new pictures in about a second.
//
// The loop checks (one card's run and sheet:loops): the jump across the loop point, the same a loop later, a Rare's
// beat edges, the pause check (longestStill: the card's longest run of near-still frames, under PAUSE_SHARE of
// its pixels changing a 1/30 s frame, PAUSE_S or longer, is a pause; on PAUSE_ALLOWED, src/art/scene/pauses.ts, it
// only warns, off it it fails, so no new card ships with a pause), and the snap check (snapCheck: a frame anywhere in
// the loop where a big share of the picture goes dark at once and the frames either side hardly change, a light cut
// out or a reset; SNAP_ALLOWED the same way). Both from one walk through the loop (walkLoop), frame by frame.

import { CARD_SAFE, cardBandProblem, frameOf } from './art/scene/card';
import { cardCacheBytes } from './art/scene/cardCache';
import { PAUSE_ALLOWED, SNAP_ALLOWED } from './art/scene/pauses';
import { type HeroEllipse, cardValues, valueLines } from './art/scene/values';
import { cardScene, letCachesGo, paintCardArtNow } from './game/cardArt';
import { type CardArtMode, cartBeats, cartFrameStats, cartFrames, cartGoLiveLog, cartLoop, cartResting, toppingArt } from './ui/cardArt';

const q = new URLSearchParams(location.search);
const id = q.get('id') ?? '';
/** Frames across the loop (and the two either side of its point on top). */
const N = Number(q.get('frames') ?? 8);
const DT = 1 / 30;

const frame2 = () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));

function mount(mode: CardArtMode, w: number, h: number, bg = '#1c120c'): HTMLElement {
  const box = document.createElement('div');
  Object.assign(box.style, { position: 'relative', width: `${w}px`, height: `${h}px`, background: bg, flex: 'none' });
  const art = toppingArt(id, mode, { host: mode === 'full' ? box : undefined });
  if (!art) throw new Error(`no card art for ${id}`);
  Object.assign(art.style, { position: 'absolute', inset: '0' });
  box.append(art);
  document.body.append(box);
  return art;
}

const png = (c: HTMLCanvasElement): string => c.toDataURL('image/png');

/** A hero's ellipses from `cx,cy,rx,ry;…` (--hero), else the middle of the focus circle (its radius × 0.6). An
 *  ellipse that isn't four numbers is dropped and named in `bad`, so a typo shows instead of quietly measuring the
 *  focus circle. */
const heroOf = (s: string | undefined, focus: { x: number; y: number; r: number }): { hero: HeroEllipse[]; named: boolean; bad: string[] } => {
  const bad: string[] = [];
  const hero: HeroEllipse[] = [];
  for (const e of (s ?? '').split(';').filter((t) => t.trim())) {
    const n = e.split(',');
    if (n.length === 4 && n.every((t) => t.trim() !== '' && Number.isFinite(Number(t)))) hero.push(n.map(Number) as HeroEllipse);
    else bad.push(e);
  }
  return hero.length ? { hero, named: true, bad } : { hero: [[focus.x, focus.y, focus.r * 0.6, focus.r * 0.6]], named: false, bad };
};

/** How much two frames differ: the mean absolute change per channel (0–255), on a small copy. */
function delta(a: HTMLCanvasElement, b: HTMLCanvasElement): number {
  const w = 140;
  const h = Math.round((a.height / a.width) * w);
  const px = (c: HTMLCanvasElement) => {
    const s = document.createElement('canvas');
    s.width = w;
    s.height = h;
    const x = s.getContext('2d')!;
    x.drawImage(c, 0, 0, w, h);
    return x.getImageData(0, 0, w, h).data;
  };
  const A = px(a);
  const B = px(b);
  let sum = 0;
  for (let i = 0; i < A.length; i += 4) sum += Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]);
  return sum / ((A.length / 4) * 3);
}

/** The same change tile by tile (10 px tiles on the small copy): where in the picture a frame changes. */
function tileDeltas(a: HTMLCanvasElement, b: HTMLCanvasElement): number[] {
  const w = 140;
  const h = Math.round((a.height / a.width) * w);
  const px = (c: HTMLCanvasElement) => {
    const s = document.createElement('canvas');
    s.width = w;
    s.height = h;
    const x = s.getContext('2d')!;
    x.drawImage(c, 0, 0, w, h);
    return x.getImageData(0, 0, w, h).data;
  };
  const A = px(a);
  const B = px(b);
  const T = 10;
  const tw = Math.ceil(w / T);
  const sums = new Array<number>(tw * Math.ceil(h / T)).fill(0);
  const ns = sums.map(() => 0);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const k = Math.floor(y / T) * tw + Math.floor(x / T);
      sums[k] += (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2])) / 3;
      ns[k]++;
    }
  return sums.map((v, k) => v / Math.max(1, ns[k]));
}

/** A moment: the frames half a millisecond either side of the loop point should be the same, as any two frames that close are. */
const EPS = 0.0005;

/** The loop point's jump, pixel by pixel (on a copy 280 px wide): the pixels that change sharply between half a millisecond before
 *  the loop point and the loop point. Motion, however fast, hardly moves anything in that time; a jump moves it all the way,
 *  so something small that jumps (a bat, a sway, a drip) shows however little of the picture it is. A beat that starts
 *  exactly at the loop point (a flash) counts as well: look at the pair. */
function jumpAt(a: HTMLCanvasElement, b: HTMLCanvasElement): number {
  return jumpMap(a, b).n;
}

/** A frame's pixels on the audit's copy, 280 px wide. */
function auditPx(c: HTMLCanvasElement): Uint8ClampedArray {
  const w = 280;
  const h = Math.round((c.height / c.width) * w);
  const s = document.createElement('canvas');
  s.width = w;
  s.height = h;
  const x = s.getContext('2d')!;
  x.drawImage(c, 0, 0, w, h);
  return x.getImageData(0, 0, w, h).data;
}

/** jumpAt's pixels, and a picture of them: the loop's start dimmed, the pixels that jump in red. `ref`: two frames the
 *  same time apart just beside the pair: a pixel jumps only if it changes by 24 more across the pair than across them
 *  (so a fast edge, a spinning blade's rim, that moves as much either side isn't counted, and a jump still is). It's a
 *  little looser: a jump on a pixel that's moving fast anyway counts only by what it adds to that pixel's motion. The
 *  loop point's check takes a ref (wrapJump), a Rare's beat edges don't (jumpAt: as strict as ever). */
function jumpMap(
  a: HTMLCanvasElement,
  b: HTMLCanvasElement,
  ref?: [HTMLCanvasElement, HTMLCanvasElement],
): { n: number; map: HTMLCanvasElement } {
  const w = 280;
  const h = Math.round((a.height / a.width) * w);
  const [A, B] = [a, b].map(auditPx);
  const [RA, RB] = ref ? ref.map(auditPx) : [null, null];
  const dAt = (P: Uint8ClampedArray, Q: Uint8ClampedArray, i: number) =>
    Math.max(Math.abs(P[i] - Q[i]), Math.abs(P[i + 1] - Q[i + 1]), Math.abs(P[i + 2] - Q[i + 2]));
  let n = 0;
  const map = document.createElement('canvas');
  map.width = w;
  map.height = h;
  const mx = map.getContext('2d')!;
  const img = mx.createImageData(w, h);
  for (let i = 0; i < A.length; i += 4) {
    const hit = dAt(A, B, i) > 24 + (RA && RB ? dAt(RA, RB, i) : 0);
    if (hit) n++;
    img.data[i] = hit ? 255 : B[i] * 0.35;
    img.data[i + 1] = hit ? 30 : B[i + 1] * 0.35;
    img.data[i + 2] = hit ? 30 : B[i + 2] * 0.35;
    img.data[i + 3] = 255;
  }
  mx.putImageData(img, 0, 0);
  return { n, map };
}

/** The loop point's jump from four frames half a millisecond apart, `f` = [L − 2ε, L − ε, L, L + ε]: the pixels that
 *  jump across the loop point (against the half millisecond before), or across the half millisecond after it (against
 *  the one across it: a thing that vanishes a hair after the loop point, where a boundary's rounding puts it), whichever
 *  is more, and its map. */
function wrapJump(f: HTMLCanvasElement[]): { n: number; map: HTMLCanvasElement } {
  const across = jumpMap(f[1], f[2], [f[0], f[1]]);
  const after = jumpMap(f[2], f[3], [f[1], f[2]]);
  return after.n > across.n ? after : across;
}

/** The most a tile changes between two frames. */
const tileMax = (a: HTMLCanvasElement, b: HTMLCanvasElement): number => Math.max(0, ...tileDeltas(a, b));

/** Frames side by side, `cols` a row, each `fw` wide, labelled. */
function montage(frames: { c: HTMLCanvasElement; label: string; hot?: boolean }[], cols: number, fw: number): HTMLCanvasElement {
  const fh = Math.round((frames[0].c.height / frames[0].c.width) * fw);
  const gap = 6;
  const lab = 18;
  const rows = Math.ceil(frames.length / cols);
  const out = document.createElement('canvas');
  out.width = cols * (fw + gap) + gap;
  out.height = rows * (fh + lab + gap) + gap;
  const x = out.getContext('2d')!;
  x.fillStyle = '#120a06';
  x.fillRect(0, 0, out.width, out.height);
  x.font = '13px system-ui, sans-serif';
  frames.forEach((f, i) => {
    const cx = gap + (i % cols) * (fw + gap);
    const cy = gap + Math.floor(i / cols) * (fh + lab + gap);
    x.fillStyle = f.hot ? '#ffd84a' : '#d8c8b0';
    x.fillText(f.label, cx, cy + 13);
    x.drawImage(f.c, cx, cy + lab, fw, fh);
  });
  return out;
}

/** `sheet:kit`: the kit's test sheet (src/devKitSheet.ts), its still and frames across its loop; `sheet:feet`: the
 *  feet sheet (src/devFeetSheet.ts), each card's foot beside the game's; `sheet:stills`: some cards' stills side by side
 *  (`--only`); `sheet:rows`: the full-art cards' rows; `sheet:loops`: the loop audit (loopsSheet). */
async function runSheet(): Promise<Record<string, unknown>> {
  await import('./content/style');
  await Promise.all([import('./content/art'), import('./content/cards'), import('./game/sceneLoad').then((m) => m.loadAllScenes())]);
  if (id === 'sheet:stills') {
    const { stillsSheet } = await import('./devFeetSheet');
    return { still: png(await stillsSheet(q.get('only')?.split(',') ?? [], q.has('grid'))), lines: [] };
  }
  if (id === 'sheet:values') {
    const r = await valuesSheet(q.get('only')?.split(','));
    return { still: png(r.sheet), lines: r.lines };
  }
  if (id === 'sheet:rows') return { still: png(await rowsSheet(q.get('only')?.split(','))), lines: [] };
  if (id === 'sheet:loops') {
    const r = await loopsSheet(q.get('only')?.split(','));
    return { still: png(r.sheet), lines: r.lines };
  }
  if (id === 'sheet:feet') {
    const { feetSheet } = await import('./devFeetSheet');
    const t = performance.now();
    const sheet = await feetSheet(q.get('only')?.split(','));
    return { still: png(sheet), lines: [`paint ${Math.round(performance.now() - t)} ms`] };
  }
  const { kitSheet } = await import('./devKitSheet');
  const t0 = performance.now();
  const s = kitSheet(q.get('only')?.split(','));
  const tPaint = performance.now() - t0;
  const times = [...Array.from({ length: N }, (_, i) => (s.loop * i) / N), s.loop - DT, s.loop];
  const loop = s.frames(times);
  return { still: png(s.still), loop: png(loop), lines: [`paint ${Math.round(tPaint)} ms`] };
}

/** A Legendary's Your Toppings row as the game lays it out (src/style.css's `.ytop`, the `.full-art` plaque): `em` CSS
 *  px to the em, the plaque over the row from `plaque` em; the sheet shows its first `show` px (the art and the plaque's
 *  edge: the rest is the plaque). */
const ROWS = [
  { w: 620, h: 52, em: 8.3, plaque: 8.1, wide: false, show: 110 },
  { w: 638, h: 100, em: 15, plaque: 11.9, wide: true, show: 230 },
] as const;

/** `sheet:rows`: every full-art card's Your Toppings rows (a phone's and a desktop's, the plaque mocked over the row
 *  where the game puts it), at twice their size: what each row's crop holds. `--only` picks cards. */
async function rowsSheet(only?: string[]): Promise<HTMLCanvasElement> {
  const { cardArtIds } = await import('./game/cardArt');
  const ids = cardArtIds().filter((x) => cardScene(x)?.frame === 'full' && (!only || only.includes(x)));
  const Z = 2;
  const pad = 8;
  const cellW = ROWS.reduce((n, r) => n + r.show * Z + pad, 0) + pad;
  const cellH = Math.max(...ROWS.map((r) => r.h)) * Z + 22;
  const cols = 4;
  const out = document.createElement('canvas');
  out.width = cellW * cols;
  out.height = Math.ceil(ids.length / cols) * cellH + pad;
  const ox = out.getContext('2d')!;
  ox.fillStyle = '#2a1a10';
  ox.fillRect(0, 0, out.width, out.height);
  for (const [i, cid] of ids.entries()) {
    const painted = await paintCardArtNow(cid);
    if (!painted) continue;
    let x = (i % cols) * cellW + pad;
    const y = Math.floor(i / cols) * cellH + pad;
    ox.fillStyle = '#ffd25a';
    ox.font = '600 13px system-ui, sans-serif';
    ox.fillText(cid, x, y + 11);
    for (const r of ROWS) {
      const row = document.createElement('div');
      row.className = `ytop full-art${r.wide ? ' wide' : ''}`;
      Object.assign(row.style, { position: 'relative', width: `${r.w}px`, height: `${r.h}px`, fontSize: `${r.em}px`, flex: 'none' });
      // (src/style.css isn't on this page: the art's width it sets)
      row.style.setProperty('--ytop-art', r.wide ? '13.5em' : '8em');
      const art = toppingArt(cid, 'fill')!;
      row.append(art);
      document.body.append(row);
      await frame2();
      await frame2();
      const c = art.querySelector('canvas')!;
      const k = c.width / r.w;
      const top = y + 16;
      ox.save();
      ox.beginPath();
      ox.rect(x, top, r.show * Z, r.h * Z);
      ox.clip();
      ox.drawImage(c, 0, 0, r.show * k, c.height, x, top, r.show * Z, r.h * Z);
      // the plaque, where the game's row puts it (its top and bottom 0.35em in from the row's)
      const inset = 0.35 * r.em * Z;
      ox.fillStyle = 'rgb(255, 250, 236)';
      ox.beginPath();
      ox.roundRect(x + r.plaque * r.em * Z, top + inset, r.w * Z, r.h * Z - inset * 2, 0.6 * r.em * Z);
      ox.fill();
      ox.restore();
      row.remove();
      x += r.show * Z + pad;
    }
    // (the next card's paint is the only one held: this one thinned to its still and let go)
    painted.art.thin();
    letCachesGo(cid);
  }
  return out;
}

/** `sheet:values`: the cards named (`--only`), each its values line (src/art/scene/values.ts; `--hero` names each
 *  card's hero, else the focus circle's middle) and a row of the sheet: its clean still (560 × 300), its narrowest shop
 *  window (137 × 105 at 2×) and its list strip (65 × 41 at 2×), side by side. */
async function valuesSheet(only?: string[]): Promise<{ sheet: HTMLCanvasElement; lines: string[] }> {
  const ids = only ?? [];
  // --hero 'id=cx,cy,rx,ry;…|id2=…'
  const heroes = new Map((q.get('hero') ?? '').split('|').filter((e) => e.includes('=')).map((e) => e.split('=') as [string, string]));
  const RH = 310;
  const out = document.createElement('canvas');
  out.width = 560 + 10 + 274 + 10 + 130;
  out.height = Math.max(1, ids.length) * RH;
  const ox = out.getContext('2d')!;
  ox.fillStyle = '#000';
  ox.fillRect(0, 0, out.width, out.height);
  const lines: string[] = [];
  for (const [i, cid] of ids.entries()) {
    const painted = await paintCardArtNow(cid);
    if (!painted) {
      lines.push(`${cid}: no card`);
      continue;
    }
    // (its paint let go however the measuring ends)
    try {
      const spec = cardScene(cid)!;
      const y = i * RH;
      ox.drawImage(painted.art.still(), 0, y, 560, 300);
      const put1 = async (mode: CardArtMode, w: number, h: number, x: number) => {
        const box = document.createElement('div');
        Object.assign(box.style, { position: 'relative', width: `${w}px`, height: `${h}px`, flex: 'none' });
        const art = toppingArt(cid, mode)!;
        Object.assign(art.style, { position: 'absolute', inset: '0' });
        box.append(art);
        document.body.append(box);
        await frame2();
        await frame2();
        ox.drawImage(art.querySelector('canvas')!, x, y, w * 2, h * 2);
        box.remove();
      };
      await put1('window', 137, 105, 570);
      await put1('strip', 65, 41, 854);
      const named = heroes.get(cid);
      const h = heroOf(named, spec.focus);
      const v = spec.frame === 'window' ? valueLines(cardValues(painted.art.still(), h.hero)) : ['values: a full card (not measured)'];
      lines.push(`${cid.padEnd(14)} ${v[0].replace('values: ', '')}${h.named ? '' : ' (focus middle)'}${h.bad.length ? ` (--hero ignored: ${h.bad.join('; ')})` : ''}`, ...v.slice(1).map((l) => `${''.padEnd(14)} ${l.trim()}`));
    } finally {
      painted.art.thin();
      letCachesGo(cid);
    }
  }
  return { sheet: out, lines };
}

/** How a moving card's loop wraps (the loop audit): `jump`, the change across its loop point (wrapJump: the pixels
 *  that change sharply in the half millisecond across it, or the one after it, more than in the half millisecond beside
 *  it; a bat or a sway that jumps shows, however small, and a fast edge's motion doesn't), and `period`, the most a
 *  tile differs between the same moment a whole loop apart (a motion that doesn't come round
 *  a whole number of times a loop, a loopRate multiplied by TAU again or a 0..1 phase that isn't whole cycles, shows
 *  here even when it never jumps). Particles from crand differ a little between loops, so neither is always 0. */
export const loopFlags = (jump: number, period: number): string[] => [...(jump > JUMP_FLAG ? ['a jump at the loop point'] : []), ...(period > PERIOD_FLAG ? ['not the same a loop later'] : [])];
/** The audit's thresholds: pixels that jump across the loop point, a tile's Δ a loop apart. */
const JUMP_FLAG = 25;
const PERIOD_FLAG = 12;
/** The audit's mid-loop moment: a moment off the round numbers beats fall on (a beat starting just there would differ
 *  by a hair of time between the two frames compared). */
const midOf = (L: number) => +(L / 2 + 0.0173).toFixed(4);

/** The pause check's thresholds (the animation audit's, 2026-12-22): on the audit's 280 px copy a pixel has changed
 *  if a channel moves more than PAUSE_PX; a frame is near-still if under PAUSE_SHARE of its pixels changed since the
 *  one before (nothing visibly moves); a run of near-still frames PAUSE_S long or longer is a pause. */
const PAUSE_PX = 3;
const PAUSE_SHARE = 0.002;
const PAUSE_S = 0.3;

/** One loop of a card frame by frame (the pause check and the snap check share it: one walk, no frame drawn twice): its
 *  live code stepped at DT through a loop (after a loop to warm up, as a card that's been on screen a while is: particles
 *  in the air), each frame against the one before; `still[i]`, frame i is near-still (PAUSE_PX, PAUSE_SHARE), and
 *  `big[i]`, the share of its pixels that changed sharply (a channel by more than SNAP_PX, as a jump does). Frame i is
 *  at L + (i + 1) × dt, against the frame a dt before it. */
function walkLoop(el: HTMLElement, L: number): { dt: number; still: boolean[]; big: number[]; dark: number[] } {
  const n = Math.max(2, Math.round(L / DT));
  const dt = L / n;
  // (the warm-up loop, its frames not looked at)
  cartFrames(el, [L], { dt });
  let prev = auditPx(cartFrames(el, [L], { from: L, dt })[0]);
  const still: boolean[] = [];
  const big: number[] = [];
  const dark: number[] = [];
  for (let i = 1; i <= n; i++) {
    const cur = auditPx(cartFrames(el, [L + i * dt], { from: L + (i - 1) * dt, dt })[0]);
    let moved = 0;
    let sharp = 0;
    let darker = 0;
    for (let j = 0; j < cur.length; j += 4) {
      const d = Math.max(Math.abs(cur[j] - prev[j]), Math.abs(cur[j + 1] - prev[j + 1]), Math.abs(cur[j + 2] - prev[j + 2]));
      if (d > PAUSE_PX) moved++;
      if (d > SNAP_PX) {
        sharp++;
        if (cur[j] + cur[j + 1] + cur[j + 2] < prev[j] + prev[j + 1] + prev[j + 2]) darker++;
      }
    }
    still.push(moved / (cur.length / 4) < PAUSE_SHARE);
    big.push(sharp / (cur.length / 4));
    dark.push(darker / (cur.length / 4));
    prev = cur;
  }
  return { dt, still, big, dark };
}

/** The card's longest near-still run (s) and where it starts in the loop; the run wraps round the loop point. */
function longestStill(w: { dt: number; still: boolean[] }): { s: number; at: number } {
  const { dt, still } = w;
  const n = still.length;
  // (round the loop point: the array twice over, a run no longer than the loop)
  let best = 0;
  let bestAt = 0;
  let run = 0;
  for (let i = 0; i < 2 * n; i++) {
    run = still[i % n] ? Math.min(n, run + 1) : 0;
    if (run > best) {
      best = run;
      bestAt = (i - run + 1 + n) % n;
    }
  }
  return { s: best * dt, at: bestAt * dt };
}

/** The snap check's thresholds: a pixel changed sharply if a channel moves more than SNAP_PX (the jump's own 24); a
 *  frame snaps if over SNAP_SHARE of its pixels go sharply darker at once (a light out, a thing gone: a beat's flash or
 *  strike comes on brighter, so it isn't one) and that's SNAP_RATIO times or more all the sharp change of the frame
 *  either side (a one-frame cut stands out of them; a fade, a fast motion or a flash dying down doesn't; frames either
 *  side quieter than near-still count as near-still, PAUSE_SHARE). Tuned on every
 *  card on main, 2026-12-23: Wood-Fired's lanterns measured 3.1 % at 15× the frames either side; the next cards down,
 *  never a cut by eye, under 5.8×. */
const SNAP_PX = 24;
const SNAP_SHARE = 0.01;
const SNAP_RATIO = 6;

type Snap = { at: number; share: number; base: number; snaps: boolean };

/** The snap check (the final animation review, 2026-12-23: Wood-Fired's lanterns all went dark in one frame 0.12 s
 *  before its loop point, where neither the loop point's check nor a Rare's beat edges look): every frame of the loop
 *  against the frames either side of it, a big share of the picture going dark at once where they hardly change is a
 *  snap (a reset, a light switched off, a cloud or a glow cut out). Not inside an intended beat (CardHooks.beats: a
 *  Rare's beat, a moment a card declares). The worst frame, a snap or not. */
function snapCheck(w: { dt: number; big: number[]; dark: number[] }, beats: readonly (readonly [number, number])[] = []): Snap {
  const { dt, big, dark } = w;
  const n = big.length;
  const L = n * dt;
  // (a frame's moment in the loop, 0…L: the end of its step; a beat's frames from a frame before it to two after)
  const inBeat = (t: number) => beats.some(([a, d]) => ((((t - a) % L) + L) % L) <= d + 2 * dt || ((((a - t) % L) + L) % L) <= dt);
  let worst = { at: 0, share: 0, base: 0, score: -1, snaps: false };
  for (let i = 0; i < n; i++) {
    const t = ((i + 1) * dt) % L;
    if (inBeat(t)) continue;
    const base = Math.max(big[(i - 1 + n) % n], big[(i + 1) % n]);
    const score = dark[i] / Math.max(base, PAUSE_SHARE);
    if (score > worst.score) worst = { at: t, share: dark[i], base, score, snaps: dark[i] > SNAP_SHARE && dark[i] >= SNAP_RATIO * base };
  }
  return worst;
}

/** The snap check's line: the worst frame against its neighbours; a snap off SNAP_ALLOWED's list fails, on it warns. */
function snapLine(cid: string, r: Snap): { line: string; fails: boolean } {
  const listed = cid in SNAP_ALLOWED;
  const what = `sharpest dark frame ${(r.share * 100).toFixed(2)} % at ${r.at.toFixed(2)} s (the frames either side ${(r.base * 100).toFixed(2)} %)`;
  if (r.snaps && !listed) return { line: `${what}  ← a snap (over ${SNAP_SHARE * 100} % of the picture going dark in one frame, ${SNAP_RATIO}× the frames either side: a reset or a cut mid-loop; not on src/art/scene/pauses.ts's snap list)`, fails: true };
  if (r.snaps) return { line: `${what}  (a snap: on the snap list for now, ${SNAP_ALLOWED[cid]} s in the audit)`, fails: false };
  if (listed) return { line: `${what}  (no longer snaps: take ${cid} off src/art/scene/pauses.ts's snap list)`, fails: false };
  return { line: what, fails: false };
}

/** The pause check's line for a card: its longest near-still run, and what the check makes of it (a pause off the
 *  list fails, `← a pause`; on it, a warning; on it and no longer pausing, a note to take it off). */
function pauseLine(cid: string, r: { s: number; at: number }): { line: string; fails: boolean } {
  const paused = r.s >= PAUSE_S - 1e-6;
  const listed = cid in PAUSE_ALLOWED;
  const what = `longest near-still ${r.s.toFixed(2)} s${r.s > 0 ? ` from ${r.at.toFixed(2)} s` : ''}`;
  if (paused && !listed) return { line: `${what}  ← a pause (${PAUSE_S} s or more; not on src/art/scene/pauses.ts's list)`, fails: true };
  if (paused) return { line: `${what}  (a pause: on the pause list for now, ${PAUSE_ALLOWED[cid]} s in the audit)`, fails: false };
  if (listed) return { line: `${what}  (no longer pauses: take ${cid} off src/art/scene/pauses.ts's list)`, fails: false };
  return { line: what, fails: false };
}

/** Where a card's beat leaves the rest and comes back to it (CardHooks.resting), to a fifth of a millisecond: each edge's moment
 *  is the first frame on its far side, lo the last on its near side, a fifth of a millisecond before. */
function beatEdges(resting: ((t: number) => boolean) | undefined, L: number): { kind: 'start' | 'end'; lo: number; t: number }[] {
  if (!resting) return [];
  const out: { kind: 'start' | 'end'; lo: number; t: number }[] = [];
  const step = 0.01;
  for (let t = step; t <= L + 1e-9; t += step) {
    const was = resting(t - step);
    if (was === resting(t)) continue;
    // (narrow it to a fifth of a millisecond: lo on the near side, hi on the far)
    let lo = t - step;
    let hi = t;
    while (hi - lo > 0.0002) {
      const m = (lo + hi) / 2;
      if (resting(m) === was) lo = m;
      else hi = m;
    }
    // (an edge at the loop point is the loop point's own check)
    if (hi > 0.002 && hi < L - 0.002) out.push({ kind: was ? 'start' : 'end', lo, t: hi });
  }
  return out;
}

/** `sheet:loops`: the loop audit over every moving card (`--only` picks some): each card's frames just before and at
 *  its loop point side by side, and a line a card with its wrap, mid-loop and a-loop-later Δ (loopFlags). */
async function loopsSheet(only?: string[]): Promise<{ sheet: HTMLCanvasElement; lines: string[] }> {
  const { cardArtIds } = await import('./game/cardArt');
  const ids = cardArtIds().filter((x) => cardScene(x)?.motion !== 'still' && (!only || only.includes(x)));
  // (a few cards: one a row, bigger, to see what jumps)
  const few = ids.length <= 4;
  const fw = few ? 420 : 220;
  const pad = 8;
  const cols = few ? 1 : 2;
  const cells: { cid: string; a: HTMLCanvasElement; b: HTMLCanvasElement; map: HTMLCanvasElement; bad: boolean }[] = [];
  const lines: string[] = [];
  /** The pause check's tally: off the list (fails), on it (warns), on it and no longer pausing. */
  const pauses: string[] = [];
  const warned: string[] = [];
  const stale: string[] = [];
  /** The snap check's: the cards that snap somewhere mid-loop (fails). */
  const snaps: string[] = [];
  const snapWarned: string[] = [];
  const snapStale: string[] = [];
  for (const cid of ids) {
    const painted = await paintCardArtNow(cid);
    if (!painted) continue;
    letCachesGo(cid);
    const spec = cardScene(cid)!;
    const F = frameOf(spec);
    const box = document.createElement('div');
    Object.assign(box.style, { position: 'relative', width: `${F.w / 2}px`, height: `${F.h / 2}px`, flex: 'none' });
    const art = toppingArt(cid, spec.frame === 'full' ? 'full' : 'window', { host: spec.frame === 'full' ? box : undefined })!;
    Object.assign(art.style, { position: 'absolute', inset: '0' });
    box.append(art);
    document.body.append(box);
    await frame2();
    const L = cartLoop(art);
    if (L) {
      const mid = midOf(L);
      const ts = [mid - DT, mid, L - DT, L - 2 * EPS, L - EPS, L, L + EPS, mid + L];
      const fs = cartFrames(art, ts, { dt: DT });
      const { n: jump, map } = wrapJump(fs.slice(3, 7));
      // (mid − DT, mid, L − DT, L − ε, L, mid + L)
      const f = [fs[0], fs[1], fs[2], fs[4], fs[5], fs[7]];
      const period = tileMax(f[1], f[5]);
      const flags = loopFlags(jump, period);
      lines.push(`${cid.padEnd(16)} loop ${L.toFixed(2)} s: jump ${jump} px, a loop later ${period.toFixed(1)} (mid-loop Δ ${delta(f[0], f[1]).toFixed(2)})${flags.length ? `  ← ${flags.join(', ')}` : ''}`);
      cells.push({ cid, a: f[3], b: f[4], map, bad: flags.length > 0 });
      // (not the same a loop later: that pair too, mid-loop and a loop on)
      if (period > PERIOD_FLAG) cells.push({ cid: `${cid} a loop later`, a: f[1], b: f[5], map: jumpMap(f[1], f[5]).map, bad: true });
      // a Rare's beat (rareLive) sits inside the loop: it must leave the rest and come back to it without a jump too
      for (const e of beatEdges(cartResting(art), L)) {
        const [a, b] = cartFrames(art, [e.lo, e.t], { dt: DT });
        const { n, map } = jumpMap(a, b);
        if (n > JUMP_FLAG) {
          lines.push(`${''.padEnd(16)} its beat's ${e.kind} at ${e.t.toFixed(3)} s: jump ${n} px  ← a jump at the beat's ${e.kind}`);
          cells.push({ cid: `${cid} beat ${e.kind}`, a, b, map, bad: true });
        }
      }
      // and it never pauses (--noPauses: skip it, for a quick look at the joins only)
      // (and no snap anywhere in it: the same walk through the loop)
      if (!q.has('noPauses')) {
        const w = walkLoop(art, L);
        const p = pauseLine(cid, longestStill(w));
        lines.push(`${''.padEnd(16)} ${p.line}`);
        if (p.fails) pauses.push(cid);
        else if (p.line.includes('(a pause')) warned.push(cid);
        else if (p.line.includes('no longer pauses')) stale.push(cid);
        const sr = snapCheck(w, cartBeats(art));
        const sl = snapLine(cid, sr);
        lines.push(`${''.padEnd(16)} ${sl.line}`);
        if (!sl.fails && sl.line.includes('(a snap')) snapWarned.push(cid);
        else if (sl.line.includes('no longer snaps')) snapStale.push(cid);
        if (sl.fails) {
          snaps.push(cid);
          const [a, b] = cartFrames(art, [L + sr.at - w.dt, L + sr.at], { dt: w.dt });
          cells.push({ cid: `${cid} snap at ${sr.at.toFixed(2)} s`, a, b, map: jumpMap(a, b).map, bad: true });
        }
      }
    } else lines.push(`${cid.padEnd(16)} no loop`);
    box.remove();
    painted.art.thin();
    letCachesGo(cid);
  }
  if (!q.has('noPauses'))
    lines.push(
      `pauses: ${pauses.length} off the list${pauses.length ? ` (${pauses.join(', ')})  ← a pause` : ''}; ${warned.length} on the list still pausing (warnings)${stale.length ? `; ${stale.length} on the list no longer pausing, to take off: ${stale.join(', ')}` : ''}`,

      `snaps: ${snaps.length} off the list${snaps.length ? ` (${snaps.join(', ')})  ← a snap` : ''}; ${snapWarned.length} on the list still snapping (warnings)${snapStale.length ? `; ${snapStale.length} on the list no longer snapping, to take off: ${snapStale.join(', ')}` : ''}`,
    );
  const fh = Math.round(fw * 0.62);
  const cellW = fw * 3 + pad * 4;
  const cellH = fh + 24;
  const out = document.createElement('canvas');
  out.width = cellW * cols;
  out.height = Math.max(1, Math.ceil(cells.length / cols)) * cellH + pad;
  const x = out.getContext('2d')!;
  x.fillStyle = '#120a06';
  x.fillRect(0, 0, out.width, out.height);
  x.font = '600 13px system-ui, sans-serif';
  cells.forEach((c, i) => {
    const cx = (i % cols) * cellW + pad;
    const cy = Math.floor(i / cols) * cellH + pad;
    x.fillStyle = c.bad ? '#ff6a5a' : '#ffd25a';
    x.fillText(`${c.cid}: ${c.cid.endsWith('later') ? 'mid-loop | a loop on | what differs' : "the loop's end | its start | what jumps"}`, cx, cy + 11);
    for (const [j, im] of [c.a, c.b, c.map].entries()) {
      const k = Math.min(fw / im.width, fh / im.height);
      x.drawImage(im, cx + j * (fw + pad), cy + 16, im.width * k, im.height * k);
    }
  });
  return { sheet: out, lines };
}

async function run(): Promise<Record<string, unknown>> {
  if (id.startsWith('sheet:')) return runSheet();
  const t0 = performance.now();
  // (every content art module registers itself: places a card crops, the feet, the cards; and the feet's styles, as
  // the game has them: without them a card's feet are the legacy art)
  await import('./content/style');
  await Promise.all([import('./content/art'), import('./content/cards'), import('./game/sceneLoad').then((m) => m.loadAllScenes())]);
  const tLoad = performance.now() - t0;
  const spec = cardScene(id);
  if (!spec) throw new Error(`no card scene ${id}`);
  const t1 = performance.now();
  const painted = (await paintCardArtNow(id))!;
  const tPaint = performance.now() - t1;
  // (what painting kept is let go, as the game does: the memory line counts what its live code makes)
  letCachesGo(id);
  const art = painted.art;
  const still = art.still();
  // the card's clear band drawn over a copy of the still, for the audit
  const F = frameOf(spec);
  const marked = document.createElement('canvas');
  marked.width = still.width;
  marked.height = still.height;
  const mx = marked.getContext('2d')!;
  mx.drawImage(still, 0, 0);
  mx.scale(art.res, art.res);
  const safe = CARD_SAFE[spec.frame];
  mx.setLineDash([6, 5]);
  mx.lineWidth = 1.5;
  mx.strokeStyle = 'rgba(255,255,255,0.6)';
  mx.strokeRect(0.5, safe.y, F.w - 1, safe.h);
  mx.strokeStyle = 'rgba(120,255,160,0.9)';
  mx.beginPath();
  mx.arc(spec.focus.x, spec.focus.y, spec.focus.r, 0, Math.PI * 2);
  mx.stroke();
  // the live frames: the card at its full size, driven by hand across its loop
  const big = mount(spec.frame === 'full' ? 'full' : 'window', F.w / 2, F.h / 2);
  await frame2();
  cartFrameStats();
  const L = cartLoop(big);
  const going = cartGoLiveLog().filter((x) => x.id === id);
  let loop: HTMLCanvasElement | null = null;
  let at1: HTMLCanvasElement | null = null;
  let loopLine = 'a still (no live code)';
  let liveLine = '';
  let beatLines: string[] = [];
  if (L) {
    // (--span a,b: the frames across that stretch, ends included; else across the whole loop. It may run on past the
    // loop point, up to a loop later: 5.7,6.3 on a 6 s loop shows the frames either side of the wrap)
    const span = (q.get('span') ?? '').split(',').map(Number);
    const sp = span.length === 2 && span.every((v) => v >= 0 && v <= 2 * L) && span[1] > span[0] ? span : null;
    const times = sp ? Array.from({ length: N }, (_, i) => +(sp[0] + ((sp[1] - sp[0]) * i) / (N - 1)).toFixed(3)) : Array.from({ length: N }, (_, i) => (L * i) / N);
    const mid = midOf(L);
    // (in rising order: cartFrames steps the live code forward; the loop point's pair last)
    const all = [...new Set([...times, mid - DT, mid, L - DT, L - 2 * EPS, L - EPS, L, L + EPS, mid + L])].sort(
      (a, b) => a - b,
    );
    const shots = cartFrames(big, all, { dt: DT });
    const fs = cartFrameStats();
    const prep = going.filter((x) => x.what === 'prepare');
    liveLine = `going live: make ${going.find((x) => x.what === 'make')?.ms ?? 0} ms, prepare ${prep.length} slices (${Math.round(prep.reduce((n, x) => n + x.ms, 0))} ms, the longest ${Math.max(0, ...prep.map((x) => x.ms))}); a frame at full size: the first ${fs.first.toFixed(1)} ms, then ${fs.avg.toFixed(1)} on average, the longest ${fs.max.toFixed(1)} (${fs.n} frames); images drawn a frame ${Math.round(fs.draws)} on average, ${fs.drawsMax} at the most`;
    const at = (t: number) => shots[all.indexOf(t)];
    const wrap = delta(at(L - DT), at(L));
    const midD = delta(at(mid - DT), at(mid));
    const jump = wrapJump([L - 2 * EPS, L - EPS, L, L + EPS].map(at)).n;
    const period = tileMax(at(mid), at(mid + L));
    const flags = loopFlags(jump, period);
    loopLine = `loop ${L.toFixed(2)} s: across the loop point Δ ${wrap.toFixed(2)} (its jump ${jump} px; a loop later ${period.toFixed(1)}), mid-loop Δ ${midD.toFixed(2)}${flags.length ? `  ← ${flags.join(', ')}` : ''}`;
    // a Rare's beat (rareLive): its edges, as the loop audit checks them (a jump there fails --once)
    beatLines = beatEdges(cartResting(big), L).map((e) => {
      const [a, b] = cartFrames(big, [e.lo, e.t], { dt: DT });
      const n = jumpAt(a, b);
      return `its beat's ${e.kind} at ${e.t.toFixed(3)} s: jump ${n} px${n > JUMP_FLAG ? `  ← a jump at the beat's ${e.kind}` : ''}`;
    });
    // the pause check (a pause off the list fails --once and --next, as a jump does)
    // and the snap check (a snap fails them too), from the same walk through the loop
    const w = walkLoop(big, L);
    beatLines.push(pauseLine(id, longestStill(w)).line, snapLine(id, snapCheck(w, cartBeats(big))).line);
    // --at: one moment of it at full size (its frame alone)
    const atT = Number(q.get('at'));
    if (q.get('at') && atT >= 0) at1 = cartFrames(big, [atT], { from: 0, dt: DT })[0];
    loop = montage(
      [...times.map((t) => ({ c: at(t), label: `${t.toFixed(2)} s` })), { c: at(L - DT), label: `${(L - DT).toFixed(2)} s (end)`, hot: true }, { c: at(L), label: `${L.toFixed(2)} s = 0`, hot: true }],
      5,
      280,
    );
  }
  // the small sizes: Your Toppings' strips and banner, the full-art rows, a chip (each at its CSS size, 2× pixels)
  const sizes: [string, CardArtMode, number, number][] = [
    ['strip 65×41 (phone row)', 'strip', 65, 41],
    ['strip 65×54', 'strip', 65, 54],
    ['banner 216×100', 'strip', 216, 100],
    ['chip 64', 'chip', 64, 64],
    // (a window card's shop window at its narrowest, usual and widest: a scrolling row, a shop of four, a wide card)
    ...(spec.frame === 'window'
      ? ([
          ['window 137×105 (a shop row, 1.3:1)', 'window', 137, 105],
          ['window 190×118 (a shop of four, 1.6:1)', 'window', 190, 118],
          ['window 283×118 (a wide card, 2.4:1)', 'window', 283, 118],
        ] as [string, CardArtMode, number, number][])
      : []),
    ...(spec.frame === 'full'
      ? ([
          ['row fill 619×41 (phone)', 'fill', 619, 41],
          ['row fill 638×100 (desktop)', 'fill', 638, 100],
        ] as [string, CardArtMode, number, number][])
      : []),
  ];
  const els = sizes.map(([, m, w, h]) => mount(m, w, h, '#fffaf0'));
  await frame2();
  const d = Math.min(2, devicePixelRatio || 1);
  const pad = 10;
  const crops = document.createElement('canvas');
  crops.width = Math.round((660 + pad * 2) * d);
  const rowsH = sizes.reduce((n, [, , , h]) => n + h + 22, 0);
  crops.height = Math.round((rowsH + pad) * d);
  const cx = crops.getContext('2d')!;
  cx.scale(d, d);
  cx.fillStyle = '#2a1a10';
  cx.fillRect(0, 0, crops.width, crops.height);
  cx.font = '12px system-ui, sans-serif';
  let y = pad;
  sizes.forEach(([label, , w, h], i) => {
    cx.fillStyle = '#d8c8b0';
    cx.fillText(label, pad, y + 11);
    cx.fillStyle = '#fffaf0';
    cx.fillRect(pad, y + 16, w, h);
    cx.drawImage(els[i].querySelector('canvas')!, pad, y + 16, w, h);
    y += h + 22;
  });
  const MB = (n: number) => (n / 1048576).toFixed(2);
  const caches = cardCacheBytes(id, art.pieces.map((p) => p.img));
  // a Common's values (a still window card; its targets: src/art/scene/values.ts)
  let vLines: string[] = [];
  if (spec.frame === 'window' && spec.motion === 'still') {
    const h = heroOf(q.get('hero') ?? undefined, spec.focus);
    vLines = valueLines(cardValues(still, h.hero));
    if (!h.named) vLines[0] += ' (the hero taken as the focus circle\'s middle: --hero cx,cy,rx,ry;… names it)';
    if (h.bad.length) vLines[0] += ` (--hero ignored, not four numbers: ${h.bad.join('; ')})`;
  }
  return {
    still: png(marked),
    loop: loop && png(loop),
    at: at1 && png(at1),
    crops: png(crops),
    lines: [
      `band: ${cardBandProblem(spec) ?? `focus (${Math.round(spec.focus.x)}, ${Math.round(spec.focus.y)}, r ${spec.focus.r}) in the clear band`}`,
      `paint ${Math.round(tPaint)} ms (${painted.ms.map((p) => `${p.id} ${Math.round(p.ms)}`).join(', ')}); modules ${Math.round(tLoad)} ms`,
      `memory ${MB(art.bytes + caches)} MB of ${MB(spec.budget)} MB${art.bytes + caches > spec.budget ? '  ← over budget' : ''} (${art.pieces.length} pieces; its caches ${MB(caches)} MB after the loop)`,
      loopLine,
      ...vLines,
      ...beatLines,
      ...(liveLine ? [liveLine] : []),
    ],
  };
}

void run()
  .catch((e: unknown) => ({ error: String((e as Error)?.stack ?? e) }))
  .then((out) => fetch('/__cardloop/out', { method: 'POST', body: JSON.stringify({ id, seq: q.get('seq'), ...out }) }));

// Dev: the card loop's page (scripts/cardloop.mjs serves it at /__cardloop?id=<topping>): one card's art, painted fresh
// (no packs, no art cache), then its still at full card size, a strip of live frames across its loop (and the frames
// either side of the loop point), and its small sizes (Your Toppings' strip and banner, a phone's and a desktop's
// full-art row, a chip), posted back to the script as PNGs with the safe-band audit, the paint time and the memory.
// Nothing else of the game loads: no Phaser, no boot, so a save is new pictures in about a second.

import { CARD_SAFE, cardBandProblem, frameOf } from './art/scene/card';
import { cardCacheBytes } from './art/scene/cardCache';
import { cardScene, letCachesGo, paintCardArtNow } from './game/cardArt';
import { type CardArtMode, cartFrameStats, cartFrames, cartGoLiveLog, cartLoop, toppingArt } from './ui/cardArt';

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
 *  (`--only`). */
async function runSheet(): Promise<Record<string, unknown>> {
  await import('./content/style');
  await import('./content/art');
  if (id === 'sheet:stills') {
    const { stillsSheet } = await import('./devFeetSheet');
    return { still: png(await stillsSheet(q.get('only')?.split(',') ?? [])), lines: [] };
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

async function run(): Promise<Record<string, unknown>> {
  if (id.startsWith('sheet:')) return runSheet();
  const t0 = performance.now();
  // (every content art module registers itself: places a card crops, the feet, the cards; and the feet's styles, as
  // the game has them: without them a card's feet are the legacy art)
  await import('./content/style');
  await import('./content/art');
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
  if (L) {
    // (--span a,b: the frames across that stretch, ends included; else across the whole loop)
    const span = (q.get('span') ?? '').split(',').map(Number);
    const sp = span.length === 2 && span.every((v) => v >= 0 && v <= L) && span[1] > span[0] ? span : null;
    const times = sp ? Array.from({ length: N }, (_, i) => +(sp[0] + ((sp[1] - sp[0]) * i) / (N - 1)).toFixed(3)) : Array.from({ length: N }, (_, i) => (L * i) / N);
    const mid = L / 2;
    // (in rising order: cartFrames steps the live code forward; the loop point's pair last)
    const all = [...new Set([...times, mid - DT, mid, L - DT, L])].sort((a, b) => a - b);
    const shots = cartFrames(big, all, { dt: DT });
    const fs = cartFrameStats();
    const prep = going.filter((x) => x.what === 'prepare');
    liveLine = `going live: make ${going.find((x) => x.what === 'make')?.ms ?? 0} ms, prepare ${prep.length} slices (${Math.round(prep.reduce((n, x) => n + x.ms, 0))} ms, the longest ${Math.max(0, ...prep.map((x) => x.ms))}); a frame at full size: the first ${fs.first.toFixed(1)} ms, then ${fs.avg.toFixed(1)} on average, the longest ${fs.max.toFixed(1)} (${fs.n} frames)`;
    const at = (t: number) => shots[all.indexOf(t)];
    const wrap = delta(at(L - DT), at(L));
    const midD = delta(at(mid - DT), at(mid));
    loopLine = `loop ${L.toFixed(2)} s: across the loop point Δ ${wrap.toFixed(2)}, mid-loop Δ ${midD.toFixed(2)}${wrap > midD * 1.6 + 0.3 ? '  ← a jump at the loop point' : ''}`;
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
      ...(liveLine ? [liveLine] : []),
    ],
  };
}

void run()
  .catch((e: unknown) => ({ error: String((e as Error)?.stack ?? e) }))
  .then((out) => fetch('/__cardloop/out', { method: 'POST', body: JSON.stringify({ id, seq: q.get('seq'), ...out }) }));

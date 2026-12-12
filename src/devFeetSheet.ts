// Dev: the feet sheet (`npm run cardloop -- sheet:feet`, `--only eclipse,godspeed` for some cards): every topping card
// with feet, its biggest foot cropped from its still beside the game's own roster foot (the same foot, the same width,
// at rest) on a plain ground, so a card foot that drifted from the game's drawing shows. Each card's still is painted
// twice, once with its feet flat magenta (figure.ts's `figureDev`): where the two differ is where its feet are.

import { STANCES, drawFigure, figureDev } from './art/style/figure';
import { CARD_FRAME, rowBox } from './art/scene/card';
import { cardArtIds, cardScene, letCachesGo, paintCardArtNow } from './game/cardArt';
import { UPGRADE_BY_ID } from './content/toppingData';
import { FOOT_BY_ID } from './data/feet';

interface Row {
  id: string;
  foot: string;
  crop: HTMLCanvasElement;
  ref: HTMLCanvasElement;
  w: number;
}

/** A card's still, painted fresh (its caches let go first). */
async function stillOf(id: string, mask: boolean): Promise<{ c: HTMLCanvasElement; res: number }> {
  letCachesGo(id);
  figureDev.mask = mask;
  try {
    const p = await paintCardArtNow(id);
    return { c: p!.art.still(), res: p!.art.res };
  } finally {
    figureDev.mask = false;
  }
}

/** The box of the biggest patch where two stills differ (a cell grid, its cells joined by their sides). */
function footBox(a: HTMLCanvasElement, b: HTMLCanvasElement): { x: number; y: number; w: number; h: number } | null {
  const W = a.width;
  const H = a.height;
  const A = a.getContext('2d')!.getImageData(0, 0, W, H).data;
  const B = b.getContext('2d')!.getImageData(0, 0, W, H).data;
  const CELL = 4;
  const gw = Math.ceil(W / CELL);
  const gh = Math.ceil(H / CELL);
  const hot = new Uint8Array(gw * gh);
  for (let y = 0; y < H; y += 2) {
    for (let x = 0; x < W; x += 2) {
      const i = (y * W + x) * 4;
      const d = Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]);
      if (d > 60) hot[Math.floor(y / CELL) * gw + Math.floor(x / CELL)] = 1;
    }
  }
  const seen = new Int32Array(gw * gh).fill(-1);
  let best: { n: number; x0: number; y0: number; x1: number; y1: number } | null = null;
  for (let s = 0; s < hot.length; s++) {
    if (!hot[s] || seen[s] >= 0) continue;
    const st = [s];
    seen[s] = s;
    const r = { n: 0, x0: 1e9, y0: 1e9, x1: -1, y1: -1 };
    while (st.length) {
      const c = st.pop()!;
      const cx = c % gw;
      const cy = (c - cx) / gw;
      r.n++;
      r.x0 = Math.min(r.x0, cx);
      r.x1 = Math.max(r.x1, cx);
      r.y0 = Math.min(r.y0, cy);
      r.y1 = Math.max(r.y1, cy);
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
        const k = ny * gw + nx;
        if (hot[k] && seen[k] < 0) {
          seen[k] = s;
          st.push(k);
        }
      }
    }
    if (!best || r.n > best.n) best = r;
  }
  if (!best || best.n < 6) return null;
  return { x: best.x0 * CELL, y: best.y0 * CELL, w: (best.x1 - best.x0 + 1) * CELL, h: (best.y1 - best.y0 + 1) * CELL };
}

async function rowFor(id: string): Promise<Row | null> {
  figureDev.on = true;
  figureDev.seen = [];
  let box: { x: number; y: number; w: number; h: number } | null = null;
  let foot = '';
  let n: { c: HTMLCanvasElement; res: number };
  try {
    n = await stillOf(id, false);
    const ids = [...new Set(figureDev.seen)];
    // (each foot masked alone: the biggest patch is the card's main foot, and we know whose it is)
    for (const f of ids) {
      figureDev.maskId = f;
      const m = await stillOf(id, true);
      const b = footBox(m.c, n.c);
      if (b && (!box || b.w * b.h > box.w * box.h)) {
        box = b;
        foot = f;
      }
    }
  } finally {
    figureDev.maskId = '';
    figureDev.on = false;
    figureDev.seen = [];
    letCachesGo(id);
  }
  if (!box) return null;
  // the crop: the foot's lower part (the foot itself, not all its leg), padded
  const fh = Math.min(box.h, box.w * 1.5);
  const pad = box.w * 0.12;
  const cx0 = Math.max(0, box.x - pad);
  const cy0 = Math.max(0, box.y + box.h - fh - pad);
  const cw = Math.min(n.c.width - cx0, box.w + pad * 2);
  const ch = Math.min(n.c.height - cy0, fh + pad * 2);
  const S = 220 / Math.max(cw, ch);
  const crop = document.createElement('canvas');
  crop.width = Math.round(cw * S);
  crop.height = Math.round(ch * S);
  crop.getContext('2d')!.drawImage(n.c, cx0, cy0, cw, ch, 0, 0, crop.width, crop.height);
  // the game's foot at the same width (its toes' row across the box), its sole at the box's foot
  const ref = document.createElement('canvas');
  ref.width = crop.width;
  ref.height = crop.height;
  const rx = ref.getContext('2d')!;
  rx.fillStyle = '#5a5a66';
  rx.fillRect(0, 0, ref.width, ref.height);
  const fw = box.w * S * 0.98;
  drawFigure(rx, foot, STANCES.rest, (box.x + box.w / 2 - cx0) * S, (box.y + box.h - cy0) * S - fw * 0.02, fw, { leg: 400 });
  return { id, foot, crop, ref, w: Math.round(box.w / n.res) };
}

/** The sheet: a row a card (the card's foot | the game's), three cards a line. */
export async function feetSheet(only?: string[]): Promise<HTMLCanvasElement> {
  const ids = cardArtIds().filter((id) => cardScene(id) && (!only || only.some((o) => id.startsWith(o))));
  const rows: Row[] = [];
  for (const id of ids) {
    const r = await rowFor(id);
    if (r) rows.push(r);
  }
  const CW = 2 * 224 + 12;
  const CH = 224 + 26;
  const cols = 3;
  const out = document.createElement('canvas');
  out.width = cols * (CW + 16) + 16;
  out.height = Math.max(1, Math.ceil(rows.length / cols)) * (CH + 16) + 16;
  const x = out.getContext('2d')!;
  x.fillStyle = '#120a06';
  x.fillRect(0, 0, out.width, out.height);
  x.font = '13px system-ui, sans-serif';
  rows.forEach((r, i) => {
    const ox = 16 + (i % cols) * (CW + 16);
    const oy = 16 + Math.floor(i / cols) * (CH + 16);
    x.fillStyle = '#ffd84a';
    x.fillText(`${UPGRADE_BY_ID[r.id]?.name ?? r.id}: ${FOOT_BY_ID[r.foot]?.name ?? r.foot}, ${r.w} wide`, ox, oy + 13);
    x.fillStyle = '#d8c8b0';
    x.fillText('card | game', ox + CW - 80, oy + 13);
    x.drawImage(r.crop, ox, oy + 20);
    x.drawImage(r.ref, ox + 224 + 12, oy + 20);
  });
  return out;
}

/** `sheet:stills`: the stills of some cards side by side (a run's before and after sheets), each 280 × 300. */
export async function stillsSheet(only: string[], grid = false): Promise<HTMLCanvasElement> {
  const ids = only.filter((id) => cardScene(id));
  if (!ids.length) throw new Error('sheet:stills needs --only <card ids>');
  const cw = 280;
  const ch = 300;
  const cols = Math.min(ids.length, 4);
  const out = document.createElement('canvas');
  out.width = cols * (cw + 12) + 12;
  out.height = Math.ceil(ids.length / cols) * (ch + 32) + 12;
  const x = out.getContext('2d')!;
  x.fillStyle = '#120a06';
  x.fillRect(0, 0, out.width, out.height);
  x.font = '14px system-ui, sans-serif';
  for (let i = 0; i < ids.length; i++) {
    const { c } = await stillOf(ids[i], false);
    letCachesGo(ids[i]);
    const ox = 12 + (i % cols) * (cw + 12);
    const oy = 12 + Math.floor(i / cols) * (ch + 32);
    x.fillStyle = '#ffd84a';
    x.fillText(UPGRADE_BY_ID[ids[i]]?.name ?? ids[i], ox, oy + 14);
    x.drawImage(c, ox, oy + 20, cw, ch);
    // (`grid`: every 50 frame units lined and numbered, the focus circle and the list row's box, to place them by)
    const spec = cardScene(ids[i]);
    if (grid && spec) {
      const F = CARD_FRAME[spec.frame];
      const k = cw / F.w;
      x.save();
      x.translate(ox, oy + 20);
      x.scale(k, (ch / F.h));
      x.lineWidth = 0.6 / k;
      x.strokeStyle = 'rgba(255,255,255,0.35)';
      x.fillStyle = 'rgba(255,255,255,0.8)';
      x.font = `${9 / k}px system-ui, sans-serif`;
      for (let g = 50; g < Math.max(F.w, F.h); g += 50) {
        if (g < F.w) x.strokeRect(g, 0, 0, F.h);
        if (g < F.h) x.strokeRect(0, g, F.w, 0);
        if (g % 100 === 0) {
          if (g < F.w) x.fillText(String(g), g + 1, 10 / k);
          if (g < F.h) x.fillText(String(g), 1, g - 1);
        }
      }
      x.lineWidth = 1.5 / k;
      x.strokeStyle = 'rgba(120,255,160,0.9)';
      x.beginPath();
      x.arc(spec.focus.x, spec.focus.y, spec.focus.r, 0, Math.PI * 2);
      x.stroke();
      const b = rowBox(spec);
      x.strokeStyle = 'rgba(255,90,200,0.95)';
      x.strokeRect(b.x, b.y, b.w, b.h);
      x.restore();
    }
  }
  return out;
}

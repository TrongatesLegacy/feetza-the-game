// The HUD's corner buttons (mute and pause bottom left, the Peel Slam bottom right) in game space, so the table
// pizzas' name and perk lines keep clear of them: the corner pizzas' lines used to run under the buttons (worst on a
// phone, where the buttons are bigger against the table). The scene measures them now and then (src/scenes/
// GameScene.ts); each pizza's picture moves or shrinks its lines off them (src/game/view/PizzaView.ts).

import { H, W } from '../config';

export interface KeepOut {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/** The buttons' boxes in game space, and a count that changes whenever they do. */
export const hudKeepOut: { rects: KeepOut[]; version: number } = { rects: [], version: 0 };

/**
 * Run `fn` just after the browser has laid out and painted its next frame, when a layout read costs nothing: nothing
 * is dirty then. A read inside a frame's update instead forces the layout of whatever the page changed in it (the shop
 * freshly built after the deal: 50–100 ms in one long task, Epic run 10's profile). One call pending at a time per key.
 */
const pending = new Set<string>();
export function afterLayout(key: string, fn: () => void): void {
  if (pending.has(key)) return;
  pending.add(key);
  requestAnimationFrame(() =>
    setTimeout(() => {
      pending.delete(key);
      fn();
    }, 0),
  );
}

/** Measure the buttons (page pixels → game space). Hidden ones (the HUD in the shop or a menu) take no room. */
export function measureHudKeepOut(canvas: HTMLCanvasElement, els: Iterable<Element>): void {
  const cr = canvas.getBoundingClientRect();
  if (cr.width < 1 || cr.height < 1) return;
  const sx = W / cr.width;
  const sy = H / cr.height;
  const rects: KeepOut[] = [];
  for (const el of els) {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    rects.push({ x0: Math.round((r.left - cr.left) * sx), x1: Math.round((r.right - cr.left) * sx), y0: Math.round((r.top - cr.top) * sy), y1: Math.round((r.bottom - cr.top) * sy) });
  }
  const key = (l: KeepOut[]) => l.map((r) => `${r.x0},${r.x1},${r.y0},${r.y1}`).join(';');
  if (key(rects) === key(hudKeepOut.rects)) return;
  hudKeepOut.rects = rects;
  hudKeepOut.version++;
}

/**
 * Where a centred line of width `w` (game px) spanning y0..y1 can sit near `cx` without touching any keep-out: its
 * centre and a scale (≤ 1) for it. It slides inward off a button first, as far as `slack` either way, and shrinks
 * only for what's left.
 */
export function clearOfKeepOuts(cx: number, w: number, y0: number, y1: number, slack: number, pad = 12): { x: number; k: number } {
  let lo = -Infinity;
  let hi = Infinity;
  for (const r of hudKeepOut.rects) {
    if (r.y1 <= y0 || r.y0 >= y1) continue;
    if (r.x1 <= cx - w / 2 - pad || r.x0 >= cx + w / 2 + pad) continue;
    // a button left of the line's centre pushes its left edge right, one on its right pushes its right edge left
    if ((r.x0 + r.x1) / 2 < cx) lo = Math.max(lo, r.x1 + pad);
    else hi = Math.min(hi, r.x0 - pad);
  }
  if (lo === -Infinity && hi === Infinity) return { x: cx, k: 1 };
  // the room it may use: its own span slid by up to `slack`, cut at the buttons
  const left = Math.max(lo, cx - w / 2 - slack);
  const right = Math.min(hi, cx + w / 2 + slack);
  const room = Math.max(1, right - left);
  const k = Math.min(1, room / w);
  const half = (w * k) / 2;
  const x = Math.min(Math.max(cx, left + half), right - half);
  return { x, k };
}

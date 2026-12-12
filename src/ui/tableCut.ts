// The table cut down at once (GameLook.cutDown: a cost paid when a topping is bought, Sacrifice's). In the shop, every
// pizza's tile is slashed together: a blade of light across its picture, the pie as it was splitting along it and
// falling away off the slice that's left, crumbs, a red flash, the tile's shudder and its slice count flaring red, and a
// dark veil over the screen for an instant. Drawn in the bursts' layer (src/ui/pizzaDeal.ts), so it outlives the shop
// redrawing the tiles; the motion is in style.css (.tcut-*). Reduced motion keeps the flash, the veil and the sound,
// without the split, the crumbs or the shudder.

import { crand } from '../systems/cosmeticRandom';
import { save } from '../systems/save';
import { burstLayer } from './pizzaDeal';

/** The crumbs' colours: crust, baked crust, cheese. */
const CRUMBS = ['#e8b060', '#b8692a', '#f6d98a'];

/** Call it before the shop redraws (the tiles still show the pies whole): `places` are the cut pizzas' places on the
 *  table, as the tiles are in order. */
export function tableCut(screen: HTMLElement | null, places: readonly number[]): void {
  if (!screen || !places.length) return;
  const tiles = () => [...screen.querySelectorAll<HTMLElement>('.shop-sec.table .ptile')];
  // the pies as they were, before the redraw
  const was = new Map<number, string>();
  const before = tiles();
  for (const i of places) {
    const img = before[i]?.querySelector<HTMLImageElement>('.pt-pic img');
    if (img?.src) was.set(i, img.src);
  }
  // (after the redraw: the shop runs a topping's one-off, then refreshes, before the next frame)
  requestAnimationFrame(() => {
    const host = burstLayer();
    const calm = !!save.settings.reducedMotion;
    const made: HTMLElement[] = [];
    const cut: HTMLElement[] = [];
    const add = (cls: string, css: string, src?: string) => {
      const e = document.createElement(src ? 'img' : 'i');
      e.className = cls;
      e.style.cssText = css;
      if (src) (e as HTMLImageElement).src = src;
      host.appendChild(e);
      made.push(e);
      return e;
    };
    add('tcut-veil', '');
    const now = tiles();
    for (const i of places) {
      const tile = now[i];
      const pic = tile?.querySelector<HTMLElement>('.pt-pic img') ?? tile?.querySelector<HTMLElement>('.pt-pic');
      if (!tile || !pic) continue;
      const r = pic.getBoundingClientRect();
      if (!r.width) continue;
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const box = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
      // (restarted if a cut is still playing on it)
      tile.classList.remove('tcut', 'tcut-calm');
      void tile.offsetWidth;
      tile.classList.add(calm ? 'tcut-calm' : 'tcut');
      cut.push(tile);
      // the blade, then a red flash where it cut
      add('tcut-slash', `left:${cx}px;top:${cy}px;width:${r.width * 1.5}px`);
      add('pzd-flash tcut-flash', `left:${cx}px;top:${cy}px;--c:#d0162c`);
      if (calm) continue;
      // the pie as it was, split along the blade's line, the halves falling away off the slice that's left
      const src = was.get(i);
      if (src) {
        add('tcut-half top', box, src);
        add('tcut-half bottom', box, src);
      }
      for (let k = 0; k < 10; k++) {
        const a = -Math.PI * (0.1 + 0.8 * (k / 9)) + (crand() - 0.5) * 0.4;
        const d = r.width * (0.35 + crand() * 0.45);
        add(`pzd-spark tcut-crumb${k % 3 === 0 ? ' big' : ''}`, `left:${cx + (crand() - 0.5) * r.width * 0.4}px;top:${cy}px;--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d * 0.6 + r.height * 0.5}px;--c:${CRUMBS[k % 3]};--rot:${Math.round(crand() * 360)}deg;animation-delay:${140 + Math.round(crand() * 90)}ms`);
      }
    }
    setTimeout(() => {
      made.forEach((e) => e.remove());
      cut.forEach((t) => t.classList.remove('tcut', 'tcut-calm'));
    }, 2000);
  });
}

// The Appraiser's moment (a Legendary topping: src/content/toppings/shop.ts), at screen level over the shop as a sale
// goes through (src/core/shop.ts sold → look.appraised): its jeweller's loupe swings in from the edge with a little
// overshoot and settles over the middle of the screen; the glass catches the light (a flash across the lens, a ring of
// its gold going out), a gilt seal stamps down under it reading APPRAISED with what the sale fetched, and when a
// topping's levels now wait for the next buy, a line says so; then it lifts away. About 1.6 s, drawn in the shop's
// burst layer (src/ui/pizzaDeal.ts), so it outlives the shop redrawing. Its colours are its LEGEND_LOOK; its sounds the
// glint of the glass and the seal's stamp (the sale's own ka-ching is the shop's). Reduced motion: the seal and its
// words fade in and out, with the stamp, no swing or ring.

import { legendLook } from '../game/legendary';
import { audio } from '../systems/audio';
import { crand } from '../systems/cosmeticRandom';
import { save } from '../systems/save';
import { burstLayer } from './pizzaDeal';

const calm = () => !!save.settings.reducedMotion || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);

/** The loupe, painted once (a brass barrel and rim round a domed glass, lit from the upper left). */
let loupeArt: string | null = null;
function loupe(): string {
  if (loupeArt) return loupeArt;
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d')!;
  const cx = S / 2;
  const cy = S / 2;
  // the barrel behind the rim (its knurled band, seen at a slant)
  x.save();
  x.translate(cx + 14, cy + 16);
  const bg = x.createLinearGradient(-110, 0, 110, 0);
  bg.addColorStop(0, '#5a3a10');
  bg.addColorStop(0.35, '#d8a040');
  bg.addColorStop(0.55, '#fff0b0');
  bg.addColorStop(0.75, '#b07a20');
  bg.addColorStop(1, '#4a2e0c');
  x.fillStyle = bg;
  x.beginPath();
  x.ellipse(0, 0, 104, 104, 0, 0, Math.PI * 2);
  x.fill();
  x.strokeStyle = 'rgba(40,24,6,0.55)';
  x.lineWidth = 2;
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    x.beginPath();
    x.moveTo(Math.cos(a) * 92, Math.sin(a) * 92);
    x.lineTo(Math.cos(a) * 104, Math.sin(a) * 104);
    x.stroke();
  }
  x.restore();
  // the rim: a bevelled brass ring
  const rim = x.createLinearGradient(cx - 100, cy - 100, cx + 100, cy + 100);
  rim.addColorStop(0, '#fff4c0');
  rim.addColorStop(0.3, '#f0c050');
  rim.addColorStop(0.62, '#9a6414');
  rim.addColorStop(1, '#3e2606');
  x.fillStyle = rim;
  x.beginPath();
  x.arc(cx, cy, 100, 0, Math.PI * 2);
  x.fill();
  // the glass: deep at the edge, clear in the middle, the world's warm light caught low
  const g = x.createRadialGradient(cx - 18, cy - 22, 8, cx, cy, 84);
  g.addColorStop(0, 'rgba(240,255,250,0.22)');
  g.addColorStop(0.6, 'rgba(150,220,200,0.18)');
  g.addColorStop(0.9, 'rgba(30,70,60,0.55)');
  g.addColorStop(1, 'rgba(10,30,24,0.85)');
  x.fillStyle = g;
  x.beginPath();
  x.arc(cx, cy, 84, 0, Math.PI * 2);
  x.fill();
  const warm = x.createRadialGradient(cx + 20, cy + 46, 4, cx + 20, cy + 46, 50);
  warm.addColorStop(0, 'rgba(255,200,110,0.45)');
  warm.addColorStop(1, 'rgba(255,200,110,0)');
  x.fillStyle = warm;
  x.beginPath();
  x.arc(cx, cy, 84, 0, Math.PI * 2);
  x.fill();
  // the glass's highlights: a window's square and a crescent
  x.fillStyle = 'rgba(255,255,255,0.75)';
  x.beginPath();
  x.ellipse(cx - 34, cy - 36, 16, 11, -0.6, 0, Math.PI * 2);
  x.fill();
  x.strokeStyle = 'rgba(255,255,255,0.35)';
  x.lineWidth = 5;
  x.beginPath();
  x.arc(cx, cy, 72, Math.PI * 0.15, Math.PI * 0.55);
  x.stroke();
  // the rim's inner lip
  x.strokeStyle = 'rgba(60,36,6,0.8)';
  x.lineWidth = 3;
  x.beginPath();
  x.arc(cx, cy, 85, 0, Math.PI * 2);
  x.stroke();
  x.strokeStyle = 'rgba(255,240,190,0.7)';
  x.lineWidth = 1.5;
  x.beginPath();
  x.arc(cx, cy, 98, Math.PI * 1.05, Math.PI * 1.6);
  x.stroke();
  loupeArt = c.toDataURL();
  return loupeArt;
}

/** A sale with The Appraiser: its moment over the screen (what was sold, what it fetched, the levels now waiting). */
/** The moment playing now (its pieces and its timers), ended early when another starts. */
let current: { made: HTMLElement[]; timers: number[] } | null = null;
function finishMoment(): void {
  if (!current) return;
  for (const t of current.timers) window.clearTimeout(t);
  for (const e of current.made) e.remove();
  current = null;
}

export function appraisedMoment(o: { name: string; price: number; carry: number }): void {
  if (typeof document === 'undefined') return;
  const host = burstLayer();
  const look = legendLook('appraiser');
  const still = calm();
  const W = window.innerWidth;
  const H = window.innerHeight;
  const size = Math.round(Math.min(W, H) * 0.34);
  const cx = W / 2;
  const cy = H * 0.42;
  const made: HTMLElement[] = [];
  const add = (e: HTMLElement) => (host.appendChild(e), made.push(e), e);
  // (a second sale straight after: the first moment ends now, its sounds and its pieces with it)
  finishMoment();
  const timers: number[] = [];
  const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms));
  current = { made, timers };

  // a soft gold wash behind it all, so it reads over the shop
  const wash = add(document.createElement('i'));
  wash.style.cssText = `position:fixed;left:0;top:0;width:100vw;height:100vh;pointer-events:none;background:radial-gradient(circle at 50% 42%, ${look.css}55 0%, ${look.css}22 22%, transparent 55%)`;
  wash.animate([{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], { duration: 1650, easing: 'ease-out', fill: 'forwards' });

  // the seal under the glass: a gilt rosette with what it fetched
  const seal = add(document.createElement('div'));
  const sealR = size * 0.62;
  seal.style.cssText = `position:fixed;left:${cx - sealR}px;top:${cy - sealR}px;width:${sealR * 2}px;height:${sealR * 2}px;border-radius:50%;pointer-events:none;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;
    background:radial-gradient(circle at 38% 32%, #fff6c8 0%, ${look.css} 34%, #b07a18 72%, #5a3a08 100%);
    box-shadow:0 0 0 ${Math.round(size * 0.025)}px #7a5210, 0 0 0 ${Math.round(size * 0.05)}px ${look.css}, 0 ${Math.round(size * 0.04)}px ${Math.round(size * 0.12)}px rgba(0,0,0,0.55), 0 0 ${Math.round(size * 0.3)}px ${look.css2}88;
    font-family:inherit;color:#3a2404;text-shadow:0 1px 0 rgba(255,246,200,0.7)`;
  const big = Math.round(size * 0.13);
  seal.innerHTML = `<b style="font-size:${Math.round(size * 0.085)}px;letter-spacing:0.14em;font-weight:900">APPRAISED</b><b style="font-size:${big}px;font-weight:900;line-height:1.05">+${o.price}</b><small style="font-size:${Math.round(size * 0.055)}px;font-weight:800;opacity:0.85">tips</small>`;
  const stampAt = still ? 120 : 520;
  seal.animate(
    still
      ? [{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }]
      : [
          { opacity: 0, transform: 'scale(1.7) rotate(-14deg)' },
          { opacity: 0, transform: 'scale(1.7) rotate(-14deg)', offset: 0.3 },
          { opacity: 1, transform: 'scale(0.92) rotate(-6deg)', offset: 0.4 },
          { opacity: 1, transform: 'scale(1.04) rotate(-7deg)', offset: 0.46 },
          { opacity: 1, transform: 'scale(1) rotate(-7deg)', offset: 0.52 },
          { opacity: 1, transform: 'scale(1) rotate(-7deg)', offset: 0.82 },
          { opacity: 0, transform: 'scale(0.9) rotate(-7deg) translateY(-12px)' },
        ],
    { duration: 1700, easing: 'linear', fill: 'forwards' },
  );
  later(() => audio.sfx('sfx_soleprop_stamp', { volume: 0.5 }), stampAt);

  // the levels it carries: a line under the seal
  if (o.carry > 0) {
    const line = add(document.createElement('div'));
    line.textContent = `${o.carry === 1 ? 'Its level passes' : `Its ${o.carry} levels pass`} to the next topping you buy`;
    line.style.cssText = `position:fixed;left:0;width:100vw;top:${cy + sealR + size * 0.12}px;text-align:center;pointer-events:none;font-weight:900;font-size:${Math.max(14, Math.round(size * 0.075))}px;color:${look.css2};text-shadow:0 2px 0 #2a1a04, 0 0 12px ${look.css}`;
    line.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 0, offset: 0.42 }, { opacity: 1, transform: 'none', offset: 0.55 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }], { duration: 1900, fill: 'forwards' });
  }

  if (still) {
    later(() => made.forEach((e) => e.remove()), 2000);
    return;
  }

  // the loupe swings in from the right, overshoots, settles over the seal, and lifts away
  const lp = add(document.createElement('img')) as HTMLImageElement;
  lp.src = loupe();
  lp.alt = '';
  lp.style.cssText = `position:fixed;left:${cx - size / 2}px;top:${cy - size / 2}px;width:${size}px;height:${size}px;pointer-events:none;filter:drop-shadow(0 ${Math.round(size * 0.05)}px ${Math.round(size * 0.06)}px rgba(0,0,0,0.5))`;
  const off = W / 2 + size;
  lp.animate(
    [
      { transform: `translate(${off}px, ${-size * 0.5}px) rotate(40deg) scale(0.9)`, opacity: 0 },
      { transform: `translate(${-size * 0.16}px, ${size * 0.04}px) rotate(-8deg) scale(1.06)`, opacity: 1, offset: 0.24, easing: 'ease-out' },
      { transform: `translate(${size * 0.05}px, 0) rotate(3deg) scale(1)`, offset: 0.33, easing: 'ease-in-out' },
      { transform: 'translate(0, 0) rotate(0deg) scale(1)', offset: 0.4 },
      { transform: 'translate(0, 0) rotate(0deg) scale(1)', offset: 0.74 },
      { transform: `translate(${size * 0.3}px, ${-H * 0.5}px) rotate(-20deg) scale(0.85)`, opacity: 0 },
    ],
    { duration: 1700, easing: 'linear', fill: 'forwards' },
  );
  later(() => audio.sfx('sfx_hero_glint', { volume: 0.45 }), 380);

  // the glass catches the light: a streak across it and a ring of gold going out
  const streak = add(document.createElement('i'));
  streak.style.cssText = `position:fixed;left:${cx - size * 0.4}px;top:${cy - size * 0.4}px;width:${size * 0.8}px;height:${size * 0.8}px;border-radius:50%;overflow:hidden;pointer-events:none;background:linear-gradient(115deg, transparent 38%, rgba(255,255,255,0.85) 48%, transparent 58%);background-size:300% 300%;mix-blend-mode:screen`;
  streak.animate([{ backgroundPosition: '100% 100%', opacity: 0 }, { opacity: 0, offset: 0.36 }, { backgroundPosition: '100% 100%', opacity: 1, offset: 0.4 }, { backgroundPosition: '0% 0%', opacity: 1, offset: 0.56 }, { opacity: 0, offset: 0.62 }, { opacity: 0 }], { duration: 1700, fill: 'forwards' });
  const ring = add(document.createElement('i'));
  ring.style.cssText = `position:fixed;left:${cx - size / 2}px;top:${cy - size / 2}px;width:${size}px;height:${size}px;border-radius:50%;pointer-events:none;border:${Math.max(2, Math.round(size * 0.02))}px solid ${look.css};box-shadow:0 0 ${Math.round(size * 0.1)}px ${look.css}`;
  ring.animate([{ transform: 'scale(0.6)', opacity: 0 }, { transform: 'scale(0.6)', opacity: 0, offset: 0.3 }, { transform: 'scale(0.8)', opacity: 0.9, offset: 0.34 }, { transform: 'scale(2.4)', opacity: 0 }], { duration: 1500, easing: 'ease-out', fill: 'forwards' });

  // glints thrown off the seal as it lands
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + crand() * 0.4;
    const d = size * (0.7 + crand() * 0.5);
    const sp = add(document.createElement('i'));
    const r = Math.round(size * (0.02 + crand() * 0.02));
    sp.style.cssText = `position:fixed;left:${cx - r}px;top:${cy - r}px;width:${r * 2}px;height:${r * 2}px;pointer-events:none;background:${i % 2 ? look.css2 : look.css};clip-path:polygon(50% 0,62% 38%,100% 50%,62% 62%,50% 100%,38% 62%,0 50%,38% 38%);opacity:0`;
    sp.animate([{ transform: 'translate(0,0) scale(0.4)', opacity: 0 }, { transform: 'translate(0,0) scale(0.4)', opacity: 0, offset: 0.4 }, { opacity: 1, offset: 0.45 }, { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d * 0.8}px) scale(1) rotate(${Math.round(crand() * 180)}deg)`, opacity: 0 }], { duration: 1300, easing: 'ease-out', fill: 'forwards' });
  }
  later(() => made.forEach((e) => e.remove()), 2000);
}

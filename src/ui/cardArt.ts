// A topping card's art on a page (src/game/cardArt.ts has the registry and the pieces): one element, the same art
// wherever the card shows: the shop card, the STATS tab's tip card, the Pizzeria's and the shop's topping lists, the
// pick windows. Toppings without art keep their icon (the caller's fallback).
//
// - 'window': the framed window of a Common, Rare or Epic card (and a small card's window for any rarity), the scene
//   covering it round its safe area. 'full': a Legendary card's whole face. 'chip': a small square, cropped to the
//   scene's focus (the part that reads small), a still. 'strip': a list row's art at the row's full height, any
//   aspect (a compact strip beside the text, or a wide banner fading out under it): the focus's height, widened
//   sideways as the aspect allows (stripCrop), a still. 'fill': a Legendary's list row, full art as its card is: the
//   whole row is its scene (out of focus behind, as an ambient backdrop), sharp across the row's clear part left of
//   its plaque (the element's `--fill-clear`, a length) with the card's row box whole in it (rowCrop: its `row`, else
//   its focus), fading into the backdrop past the plaque's edge, a still; the row puts its text on the plaque.
// - Motion by rarity (the scene's `motion`): a still pops when bought (cartPop); an idle loop, always moving, or
//   layered with tilt (the pointer or a finger over the card; the phone's tilt only when Settings → Graphics asks for
//   it). Only cards on screen and on the top window animate: off screen, under another window, in a hidden tab or
//   with reduced motion they hold still (one rAF loop for every card, stopped when none moves).
// - Lazy (`lazy`: a long grid of cards, Your Toppings' cards view): a card's art isn't asked for until it first comes
//   near the screen (within NEAR of its scrolling list: decoded before it scrolls into view, so it never comes on blank),
//   and well off it again it's a still (`cart-asleep`: src/game/cardArt.ts thins it as a list row's), decoded whole
//   again when it's near once more. So only the cards on or near the screen hold their pieces, however many the grid
//   has, and a card scrolled back and forth over the list's edge (a trackpad's small steps, its momentum) never sleeps,
//   wakes or redraws there.
// - Kept across a redraw (`keep`: the shop draws itself afresh on every buy, Reheat or reroll): a card still on show is
//   handed its element back, with its pixels, its live code and its time, so nothing blanks, fades in again or jumps.
// - Shown at once when its art comes within INSTANT_MS (in memory, a card seen this session; or a quick decode from
//   the HTTP or art cache): no fade. Art that had to come down the line fades in.
// - Going live is spread out: a card shows its still at once, and its live code is set up and its `prepare` steps run
//   (CardHooks.prepare: its feet painted, its caches made) a slice at a time in idle moments, one card after another;
//   only then does it move. A frame starts at most one card moving for the first time. So a shop of six Legendaries
//   never paints them all in one long task.
// - A card's module caches (src/art/scene/cardCache.ts) are let go once no element shows it moving: the shop closed, a
//   lazy card scrolled away, its element gone from the page.

import { CARD_SAFE, focusCrop, frameOf, rowBox, rowCrop, stripCrop } from '../art/scene/card';
import { asCard, cardCacheBytes, releaseCardCache, whenInUse } from '../art/scene/cardCache';
import { type CardArt, type CardHooks, type CardSprite, TILT_DEPTH, TILT_TOP, cardArt, cardArtNow, cardLiveFn, cardScene, hasCardArt } from '../game/cardArt';
import { crand } from '../systems/cosmeticRandom';
import { save } from '../systems/save';
import './cardArt.css';

export type CardArtMode = 'window' | 'full' | 'chip' | 'strip' | 'fill';
/** The modes shown as stills, cropped to the focus (small sizes and list rows: nothing in a list moves). */
const STILL_MODES: readonly CardArtMode[] = ['chip', 'strip', 'fill'];
/** A 'fill''s clear part, where its element has no `--fill-clear` (a dev sheet's row): this many heights wide. Then a
 * feather of FILL_FEATHER heights into the backdrop (under the plaque's edge, in the row's margin round it). */
const FILL_SHARP = 2;
const FILL_FEATHER = 0.35;

const reduced = (): boolean => save.settings.reducedMotion || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
/** Device pixels per CSS pixel the art is drawn at (capped: a card is small). */
const dpr = (): number => Math.min(2, window.devicePixelRatio || 1);

/** Does this topping have card art? */
export const toppingHasArt = hasCardArt;
/** A full-art card's style for its text's scrim: a stronger one where its scene asks (CardSceneSpec.scrim). */
export const cardScrimStyle = (id: string): string => {
  const k = cardScene(id)?.scrim;
  return k && k !== 1 ? `;--scrim:${k}` : '';
};

interface Shown {
  el: HTMLElement;
  canvas: HTMLCanvasElement;
  id: string;
  mode: CardArtMode;
  art: CardArt | null;
  hooks: CardHooks | null;
  sprites: Map<string, CardSprite>;
  tilt: { x: number; y: number };
  aim: { x: number; y: number };
  t: number;
  onScreen: boolean;
  /** Drawn moving last frame (false: drawn as its still). */
  live: boolean;
  /** Its last live frame was drawn at rest (CardHooks.resting): the next at rest isn't drawn again. */
  rested?: boolean;
  /** Width and height (CSS px) last drawn at. */
  w: number;
  h: number;
  host: HTMLElement | null;
  /** Its art asked for only once it's on screen, and a still while it's off (see the top). */
  lazy: boolean;
  /** Driven by hand (cartFrames, dev): the frame loop leaves it alone. */
  held?: boolean;
  /** Its live code being set up (in the go-live queue): null when it isn't. */
  going: Going | null;
  /** Has drawn a live frame since it went live (its first can cost more: a frame starts one card at most). */
  warm: boolean;
  /** Has been on the page (its observers have seen it): only then does leaving the page let it go (a card is made
   *  before its window puts it on the page, sometimes a frame later). */
  placed: boolean;
  /** When it was made (ms): one never put on the page is let go after a while. */
  made: number;
  /** When its art was asked for (ms): art in hand within a frame or two shows at once, no fade. */
  asked: number;
  /** Lazy: within NEAR of its scrolling list's view (its near observer's, once it's on the page). */
  near?: boolean;
  /** Lazy: watched by its list's near observer. */
  nearWatched?: boolean;
  /** Its host's tilt listeners, to move them to the card that next holds it (keep). */
  unhost?: () => void;
}

/** A card in the go-live queue: its live code made, then its prepare steps run, a slice per idle moment. */
interface Going {
  s: Shown;
  art: CardArt;
  make: () => CardHooks;
  hooks: CardHooks | null;
  steps: Iterator<unknown> | null;
}

const shown = new Set<Shown>();
// (a card's caches stay while an element moves it or it's going live; the shared ones while any card is)
whenInUse((id) => [...shown].some((x) => (x.hooks || x.going) && (id === 'shared' || x.id === id)));
const byEl = new WeakMap<Element, Shown>();
let io: IntersectionObserver | null = null;
let ro: ResizeObserver | null = null;
let raf = 0;
let last = 0;
/** Time since the last drawn frame: moving cards draw at most 30 times a second (a 120 Hz screen draws every fourth). */
let owed = 0;
const watched = new WeakSet<Element>();
/** How far past its scrolling list's view (each way, a share of the list's height) a lazy card counts as near. */
const NEAR = '100% 0px';
/** The near observers, one per scrolling list (null: the page's view). */
const nearIOs = new Map<Element | null, IntersectionObserver>();

/** Is a lazy card's art wanted (near the view; before its near observer has said, on screen)? A card not lazy: always. */
const awake = (s: Shown): boolean => !s.lazy || (s.nearWatched && s.near !== undefined ? s.near : s.onScreen);

/** Watch a lazy card against its scrolling list, with NEAR's margin (once it's on the page: the list it's in). */
function watchNear(s: Shown): void {
  if (s.nearWatched || !s.el.isConnected) return;
  const root = s.el.closest('.scroll');
  let o = nearIOs.get(root);
  if (!o) {
    o = new IntersectionObserver(
      (es) => {
        for (const e of es) {
          const x = byEl.get(e.target);
          if (!x || !x.lazy) continue;
          if (x.near === e.isIntersecting && x.nearWatched) continue;
          x.near = e.isIntersecting;
          wake(x);
        }
      },
      { root, rootMargin: NEAR },
    );
    nearIOs.set(root, o);
  }
  s.nearWatched = true;
  o.observe(s.el);
}

function observe(s: Shown): void {
  io ??= new IntersectionObserver((es) => {
    for (const e of es) {
      const x = byEl.get(e.target);
      if (!x) continue;
      x.placed = true;
      x.onScreen = e.isIntersecting;
      if (x.lazy) {
        watchNear(x);
        if (!x.nearWatched) wake(x);
      }
      if (x.onScreen) {
        draw(x);
        kick();
      }
    }
  });
  // (the size is read here, never in a frame: reading it after the tilt's style writes would lay the page out)
  ro ??= new ResizeObserver((es) => {
    for (const e of es) {
      const x = byEl.get(e.target);
      if (!x) continue;
      x.placed = true;
      x.w = e.contentRect.width;
      x.h = e.contentRect.height;
      if (x.lazy) watchNear(x);
      // (a lazy card asleep is drawn when it wakes)
      if (awake(x)) draw(x);
    }
  });
  // a window closing over the cards lets them move again
  const layer = document.querySelector('#ui > .layer');
  if (layer && !watched.has(layer)) {
    watched.add(layer);
    new MutationObserver(() => {
      sweep();
      kick();
    }).observe(layer, { childList: true, attributes: true, attributeFilter: ['class'], subtree: false });
  }
  io.observe(s.el);
  ro.observe(s.el);
}

/** A lazy card near the view or far from it: near, its art whole (asked for again if it never was, or was thinned to
 *  its still since); far, its still, its live hooks let go and marked asleep, so the next card decoded thins it. */
function wake(s: Shown): void {
  const on = awake(s);
  s.el.classList.toggle('cart-asleep', !on);
  if (on) {
    // (the art it holds may have been thinned, or let go past the cap while it was off the page: only the loaded one's
    // pieces are sure to be open)
    const want = !s.art || s.art !== cardArtNow(s.id) || (!s.hooks && !s.going && !!cardLiveFn(s.id) && s.art.spec.motion !== 'still');
    if (want) {
      s.asked = madeAt();
      void cardArt(s.id).then((a) => a && awake(s) && s.el.isConnected && start(s, a));
    }
    return;
  }
  goStill(s);
  if (s.live) {
    s.live = false;
    draw(s);
  }
}

/** A card stops moving for good (off screen, off the page): its live code let go, and its caches once nothing else
 *  shows it moving. */
function goStill(s: Shown): void {
  const had = !!(s.hooks || s.going);
  s.hooks = null;
  s.going = null;
  s.warm = false;
  s.rested = false;
  s.sprites.clear();
  s.el.classList.remove('live');
  if (!had) return;
  let others = false;
  let any = false;
  for (const x of shown) {
    if (x === s || !(x.hooks || x.going)) continue;
    any = true;
    if (x.id === s.id) others = true;
  }
  if (!others) releaseCardCache(s.id);
  if (!any) releaseCardCache('shared');
}

/** A card made but never put on the page is let go after this long (ms). */
const UNPLACED_MS = 3000;

/** Let go of cards no longer on the page (a still never runs the frame loop that would): ones that were on it and have
 *  left (not ones made but not put on it yet). */
function sweep(): void {
  // real-time: how long a card has waited to be put on the page (a UI timeout, not gameplay)
  const now = performance.now();
  for (const x of shown)
    if (!x.el.isConnected && (x.placed || now - x.made > UNPLACED_MS)) {
      shown.delete(x);
      io?.unobserve(x.el);
      ro?.unobserve(x.el);
      for (const o of nearIOs.values()) o.unobserve(x.el);
      x.nearWatched = false;
      x.unhost?.();
      goStill(x);
    }
  // (a scrolling list gone from the page: its near observer with it)
  for (const [root, o] of nearIOs)
    if (root && !root.isConnected) {
      o.disconnect();
      nearIOs.delete(root);
      // (its cards watched afresh if the list comes back)
      for (const x of shown)
        if (root.contains(x.el)) {
          x.nearWatched = false;
          x.near = undefined;
        }
    }
}

/** Is the card's window the one on top (no other window over it)? */
function onTop(el: HTMLElement): boolean {
  const scr = el.closest('.screen');
  if (!scr) return true;
  const all = [...(scr.parentElement?.children ?? [])].filter((c) => c.classList.contains('screen') && !c.classList.contains('leaving'));
  return all[all.length - 1] === scr;
}

/** Does this card's art move now? (a bought card, a chip or a list row, reduced motion, off screen, under a window, in a hidden tab:
 *  a still) */
const moving = (s: Shown): boolean => !!s.hooks && !STILL_MODES.includes(s.mode) && s.onScreen && s.el.isConnected && !document.hidden && !reduced() && !s.el.closest('.sold') && onTop(s.el);

function kick(): void {
  if (raf) return;
  let any = false;
  for (const s of shown) if (moving(s)) any = true;
  if (!any) return;
  last = performance.now();
  raf = requestAnimationFrame(frame);
}

function frame(now: number): void {
  raf = 0;
  owed += Math.min(0.1, (now - last) / 1000);
  last = now;
  if (owed < 1 / 31) {
    raf = requestAnimationFrame(frame);
    return;
  }
  const dt = owed;
  owed = 0;
  let any = false;
  // (a card's first live frame can make what its live code makes on first use: one a frame)
  let cold = false;
  sweep();
  for (const s of shown) {
    if (s.held) continue;
    if (!moving(s)) {
      // (it just stopped where it shows: its still. Scrolled off screen it keeps its last frame, so it comes back on
      // as it went, and carries on from there: drawing its still there popped it at the list's edge)
      if (s.live && s.onScreen && s.el.isConnected) {
        s.live = false;
        draw(s);
      }
      continue;
    }
    any = true;
    let first = 0;
    if (!s.warm) {
      if (cold) continue;
      cold = true;
      s.warm = true;
      // real-time: a dev timing of a card's first live frame
      first = performance.now();
    }
    // (a card at rest since its last drawn frame, a Rare between its beats, its tilt settled: nothing to draw)
    const resting = !!s.hooks!.resting?.(s.t + dt);
    const settled = Math.abs(s.aim.x - s.tilt.x) < 1e-3 && Math.abs(s.aim.y - s.tilt.y) < 1e-3;
    if (resting && settled && s.live && s.rested) {
      s.t += dt;
      continue;
    }
    s.rested = resting;
    s.live = true;
    s.t += dt;
    // the tilt eases towards where the pointer aims (and back to rest when it leaves)
    const k = Math.min(1, dt * 7);
    s.tilt.x += (s.aim.x - s.tilt.x) * k;
    s.tilt.y += (s.aim.y - s.tilt.y) * k;
    if (s.host && s.mode === 'full') {
      const tx = s.tilt.x.toFixed(3);
      const ty = s.tilt.y.toFixed(3);
      if (tx !== s.host.style.getPropertyValue('--tilt-x')) s.host.style.setProperty('--tilt-x', tx);
      if (ty !== s.host.style.getPropertyValue('--tilt-y')) s.host.style.setProperty('--tilt-y', ty);
    }
    asCard(s.id, () => s.hooks!.update(dt, s.t));
    draw(s);
    if (first) logGo(s.id, 'first frame', first);
  }
  if (any) raf = requestAnimationFrame(frame);
}
document.addEventListener('visibilitychange', () => !document.hidden && kick());

// ——— the phone's tilt (Settings → Graphics: off by default, as iPhones ask before they share it) ———

let orient: ((e: DeviceOrientationEvent) => void) | null = null;
const phone = { x: 0, y: 0 };

/** Turn the phone's tilt on or off for Legendary cards (call it from the switch's own click: iOS asks then). */
export async function useDeviceTilt(on: boolean): Promise<boolean> {
  if (!on) {
    if (orient) removeEventListener('deviceorientation', orient);
    orient = null;
    phone.x = phone.y = 0;
    return false;
  }
  const D = (window as unknown as { DeviceOrientationEvent?: { requestPermission?: () => Promise<string> } }).DeviceOrientationEvent;
  if (D?.requestPermission) {
    try {
      if ((await D.requestPermission()) !== 'granted') return false;
    } catch {
      return false;
    }
  }
  if (!orient) {
    orient = (e) => {
      // held as you'd hold a phone to read it (about 45° back): the tilt from there, either way, up to ±25°
      phone.x = Math.max(-1, Math.min(1, (e.gamma ?? 0) / 25));
      phone.y = Math.max(-1, Math.min(1, ((e.beta ?? 45) - 45) / 25));
      for (const s of shown) if (s.mode === 'full' && !s.host?.matches(':hover')) s.aim = { ...phone };
      kick();
    };
    addEventListener('deviceorientation', orient);
  }
  return true;
}
// (switched on in an earlier visit: iOS asks again only in a gesture, so a refusal at load tries once more on the first tap)
if (typeof window !== 'undefined' && save.settings.cardTilt)
  void useDeviceTilt(true).then((ok) => {
    if (!ok) addEventListener('pointerdown', () => void useDeviceTilt(true), { once: true });
  });

// ——— drawing ———

/** The scene's box (card units) a w × h element shows: covering it round the safe area's centre ('window', 'full'),
 *  or the focus ('chip', 'strip'). */
function viewBox(s: Shown, w: number, h: number): { x: number; y: number; w: number; h: number } {
  const spec = s.art!.spec;
  const F = frameOf(spec);
  if (s.mode === 'chip') return focusCrop(spec, w / h);
  if (s.mode === 'strip') return stripCrop(spec, w / h);
  const k = Math.max(w / F.w, h / F.h);
  const vw = w / k;
  const vh = h / k;
  const safe = CARD_SAFE[spec.frame];
  // ('full': the card's clear band, between its chips and its text, is about 0.11–0.5 of the shown height whatever its
  // shape: the focus goes about 0.3 of the way down, so a wide card, which shows a short slice of the scene, still
  // shows its subject clear of both; a card of the usual shape shows the whole frame from its top)
  const cx = safe.x + safe.w / 2;
  const cy = s.mode === 'full' ? Math.max(vh / 2, spec.focus.y + vh * 0.2) : safe.y + safe.h / 2;
  return { x: Math.max(0, Math.min(F.w - vw, cx - vw / 2)), y: Math.max(0, Math.min(F.h - vh, cy - vh / 2)), w: vw, h: vh };
}

function draw(s: Shown): void {
  const art = s.art;
  if (!art) return;
  const { w, h } = s;
  if (w < 2 || h < 2) return;
  const d = dpr();
  const cw = Math.round(w * d);
  const ch = Math.round(h * d);
  if (s.canvas.width !== cw || s.canvas.height !== ch) {
    s.canvas.width = cw;
    s.canvas.height = ch;
  }
  const ctx = s.canvas.getContext('2d')!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, cw, ch);
  if (s.mode === 'fill') {
    // (read here, not in a frame: a still draws only when its size, its art or its layout changes; a registered
    // length, so in px: anything else is a browser without @property, and the default)
    const v = getComputedStyle(s.el).getPropertyValue('--fill-clear').trim();
    const clear = v.endsWith('px') && parseFloat(v) > 0 ? parseFloat(v) : h * FILL_SHARP;
    return drawFill(ctx, art, cw, ch, Math.round(clear * d));
  }
  const vb = viewBox(s, w, h);
  const k = cw / vb.w;
  // a still (a chip, reduced motion, nothing moving), drawn smooth; a moving frame a little cheaper
  if (!s.live || !s.hooks) {
    ctx.imageSmoothingQuality = 'high';
    const st = art.still();
    ctx.drawImage(st, vb.x * art.res, vb.y * art.res, vb.w * art.res, vb.h * art.res, 0, 0, cw, ch);
    return;
  }
  ctx.imageSmoothingQuality = 'medium';
  ctx.setTransform(k, 0, 0, k, -vb.x * k, -vb.y * k);
  const tilt = s.mode === 'full';
  for (const p of art.pieces) {
    const b = p.piece.box;
    ctx.save();
    if (tilt) {
      // each depth slides its own way: the near ones most (card units), the far ones against them
      const sh = (0.5 - p.piece.depth) * TILT_DEPTH;
      ctx.translate(s.tilt.x * sh, s.tilt.y * sh * 0.7);
    }
    ctx.globalCompositeOperation = p.piece.blend;
    // (the still's own moment: never drawn live)
    if (p.piece.stillOnly) {
      ctx.restore();
      continue;
    }
    if (p.piece.kind === 'sprite') {
      const sp = s.sprites.get(p.piece.id);
      if (!sp && p.piece.liveOnly) {
        ctx.restore();
        continue;
      }
      if (sp) {
        if (!sp.visible || sp.alpha <= 0) {
          ctx.restore();
          continue;
        }
        ctx.globalAlpha = Math.min(1, sp.alpha);
        ctx.globalCompositeOperation = sp.blend;
        // (pivot and offsets in the scene's layout units: through its view to the frame's)
        const v = art.spec.view ?? { x: 0, y: 0, k: 1 };
        const px = v.x + sp.pivot[0] * v.k;
        const py = v.y + sp.pivot[1] * v.k;
        ctx.translate(px + sp.x * v.k, py + sp.y * v.k);
        ctx.rotate(sp.rotation);
        ctx.scale(sp.scaleX, sp.scaleY);
        ctx.translate(-px, -py);
      }
    }
    ctx.drawImage(p.img, b.x, b.y, b.w, b.h);
    ctx.restore();
  }
  if (s.hooks.draw) {
    ctx.save();
    if (tilt) ctx.translate(s.tilt.x * TILT_TOP[0], s.tilt.y * TILT_TOP[1]);
    const v = art.spec.view;
    if (v) {
      ctx.translate(v.x, v.y);
      ctx.scale(v.k, v.k);
    }
    const hooks = s.hooks;
    asCard(s.id, () => hooks.draw!(ctx, s.t));
    ctx.restore();
  }
  if (art.shade) {
    const F = frameOf(art.spec);
    ctx.drawImage(art.shade, 0, 0, F.w, F.h);
  }
}

/** Two scratch canvases for drawFill (cleared on resize: a still's draw is the only user, one at a time). */
const scratches: HTMLCanvasElement[] = [];
function scratch(i: number, w: number, h: number): HTMLCanvasElement {
  const c = (scratches[i] ??= document.createElement('canvas'));
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  } else {
    // (a canvas kept its size keeps its state too: the last fill's feather left it on 'destination-in', which would
    // draw the next row's focus into nothing)
    const x = c.getContext('2d')!;
    x.globalCompositeOperation = 'source-over';
    x.clearRect(0, 0, w, h);
  }
  return c;
}

/** 'fill': the whole scene covering the element, out of focus and a little darker (the ambient backdrop), then sharp
 * over its clear part (`clear` device px from its left: the row box whole in it), carrying on under the plaque's edge
 * and feathered into the backdrop there. */
function drawFill(ctx: CanvasRenderingContext2D, art: CardArt, cw: number, ch: number, clear: number): void {
  const spec = art.spec;
  const F = frameOf(spec);
  const st = art.still();
  const r = art.res;
  ctx.imageSmoothingQuality = 'high';
  const rb = rowBox(spec);
  // the backdrop: the frame covering the element round the row box (a long row: a band of it), out of focus
  const k = Math.max(cw / F.w, ch / F.h);
  const bw = cw / k;
  const bh = ch / k;
  const by = Math.max(0, Math.min(F.h - bh, rb.y + rb.h / 2 - bh / 2));
  const bx = Math.max(0, Math.min(F.w - bw, rb.x + rb.w / 2 - bw / 2));
  // (out of focus by drawing it small and stretching it back: every browser smooths that, where a canvas filter
  // isn't everywhere yet; then a little darker)
  const small = scratch(0, Math.max(8, Math.round(cw / 10)), Math.max(4, Math.round(ch / 10)));
  const smx = small.getContext('2d')!;
  smx.imageSmoothingQuality = 'high';
  smx.drawImage(st, bx * r, by * r, bw * r, bh * r, 0, 0, small.width, small.height);
  ctx.drawImage(small, 0, 0, cw, ch);
  ctx.fillStyle = 'rgba(10, 4, 2, 0.24)';
  ctx.fillRect(0, 0, cw, ch);
  // the clear part, sharp, on its own canvas so its right edge can feather: the crop for the clear part, carried on
  // at its scale over the feather
  const cl = Math.max(4, Math.min(cw, clear));
  const sw = Math.min(cw, cl + Math.round(ch * FILL_FEATHER));
  const vb = rowCrop(spec, cl / ch);
  const vw = (vb.w * sw) / cl;
  const sharp = scratch(1, sw, ch);
  const sx = sharp.getContext('2d')!;
  sx.imageSmoothingQuality = 'high';
  // (past the frame's right edge the crop's cut short, and so is what it's drawn to: the backdrop shows there)
  const srcW = Math.min(vw, F.w - vb.x);
  sx.drawImage(st, vb.x * r, vb.y * r, srcW * r, vb.h * r, 0, 0, (sw * srcW) / vw, ch);
  if (sw > cl) {
    sx.globalCompositeOperation = 'destination-in';
    const g = sx.createLinearGradient(cl, 0, sw, 0);
    g.addColorStop(0, '#000');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    sx.fillStyle = g;
    sx.fillRect(0, 0, sw, ch);
  }
  ctx.drawImage(sharp, 0, 0);
}

function start(s: Shown, art: CardArt): void {
  // (a lazy card asleep draws its still: its pieces are asked for when it wakes)
  const moves = !STILL_MODES.includes(s.mode) && awake(s);
  // (a card thinned to its still since it was handed over: one that moves wants its pieces back)
  if (art.thinned && moves) return void cardArt(s.id).then((a) => a && !a.thinned && start(s, a));
  s.art = art;
  goStill(s);
  const live = cardLiveFn(s.id);
  if (live && moves && art.spec.motion !== 'still') {
    const sprite = (id: string): CardSprite => {
      let sp = s.sprites.get(id);
      if (!sp) {
        const p = art.pieces.find((q) => q.piece.kind === 'sprite' && q.piece.id === id);
        if (!p) throw new Error(`card ${s.id}: no sprite layer ${id}`);
        // (the pivot in the scene's layout units, as the live code sets it)
        const v = art.spec.view;
        const fb = p.piece.box;
        const b = v ? { x: (fb.x - v.x) / v.k, y: (fb.y - v.y) / v.k, w: fb.w / v.k, h: fb.h / v.k } : fb;
        sp = { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1, alpha: 1, visible: true, blend: p.piece.blend, pivot: [b.x + b.w / 2, b.y + b.h / 2] };
        if (p.piece.liveOnly) sp.alpha = 0;
        s.sprites.set(id, sp);
      }
      return sp;
    };
    const image = (id: string) => {
      const p = art.pieces.find((q) => q.piece.kind === 'sprite' && q.piece.id === id);
      if (!p) throw new Error(`card ${s.id}: no sprite layer ${id}`);
      const v = art.spec.view;
      const fb = p.piece.box;
      return { img: p.img, box: v ? { x: (fb.x - v.x) / v.k, y: (fb.y - v.y) / v.k, w: fb.w / v.k, h: fb.h / v.k } : fb };
    };
    // (the top drawing already slides as the nearest: this is the difference to a piece at `depth`)
    const shift = (depth: number): [number, number] => {
      if (s.mode !== 'full') return [0, 0];
      const sh = (0.5 - depth) * TILT_DEPTH;
      // (in the scene's units: the top drawing runs inside its view's scale)
      const vk = art.spec.view?.k ?? 1;
      return [(s.tilt.x * (sh - TILT_TOP[0])) / vk, (s.tilt.y * (sh * 0.7 - TILT_TOP[1])) / vk];
    };
    const make = () =>
      live({ sprite, image, shift, tilt: s.tilt, get calm() {
        return reduced();
      } });
    s.going = { s, art, make, hooks: null, steps: null };
    goQueue.push(s.going);
    pump();
  }
  // (art in hand when it was asked for, a card seen this session: shown at once; fetched or decoded: it fades in)
  if (!s.el.classList.contains('ready') && madeAt() - s.asked < INSTANT_MS) s.el.classList.add('instant');
  s.el.classList.add('ready');
  draw(s);
  kick();
}

/** Art that came within this long of being asked for (ms: a decode from the HTTP or art cache, a few frames) shows at
 *  once, without the fade. */
const INSTANT_MS = 150;

// ——— going live, a slice at a time ———

const goQueue: Going[] = [];
/** Dev (the measure): how long each slice of going live took, card by card (the last 200). */
const goLog: { id: string; what: string; ms: number }[] = [];
const logGo = (id: string, what: string, t0: number): void => {
  // real-time: a dev timing of a slice, not gameplay
  goLog.push({ id, what, ms: Math.round((performance.now() - t0) * 10) / 10 });
  if (goLog.length > 200) goLog.shift();
};
/** Dev: the go-live slices' timings (scripts/prebuild/measure.mjs). */
export const cartGoLiveLog = (): { id: string; what: string; ms: number }[] => goLog.slice();
let pumping = false;
/** Still wanted: its art the same, not let go since it was queued, and on the page (or not put on it yet). */
const wanted = (g: Going): boolean => g.s.going === g && g.s.art === g.art && (g.s.el.isConnected || !g.s.placed);

/** One slice of the queue's front card: its live code made, or one prepare step, or it goes live. True when it did work
 *  (false: the front was dropped or went live: no painting). */
function goStep(): boolean {
  const g = goQueue[0];
  if (!g) return false;
  if (!wanted(g)) {
    goQueue.shift();
    // (let go of, so a card that comes back is queued again)
    if (g.s.going === g) g.s.going = null;
    return false;
  }
  // real-time: a dev timing of the slice
  const t0 = performance.now();
  if (!g.hooks) {
    g.hooks = asCard(g.s.id, g.make);
    g.steps = g.hooks.prepare?.() ?? null;
    logGo(g.s.id, 'make', t0);
    return true;
  }
  const steps = g.steps;
  if (steps && !asCard(g.s.id, () => steps.next().done)) {
    logGo(g.s.id, 'prepare', t0);
    return true;
  }
  goQueue.shift();
  g.s.going = null;
  g.s.hooks = g.hooks;
  g.s.warm = false;
  g.s.el.classList.add('live');
  kick();
  return false;
}

/** Run the queue in idle moments: slices while the moment lasts (at least one each), then wait for the next. */
function pump(): void {
  if (pumping || !goQueue.length) return;
  pumping = true;
  const run = (d?: IdleDeadline) => {
    // real-time: how long a slice of painting took, to fit the idle moment (not gameplay)
    const t0 = performance.now();
    let s0 = t0;
    do {
      // (a slice that ran long ends the moment: the next waits for the next one, so two never stack into a long task)
      // real-time: as above
      s0 = performance.now();
      goStep();
      // real-time: as above
    } while (goQueue.length && performance.now() - s0 < 8 && (d ? d.timeRemaining() > 6 : performance.now() - t0 < 6));
    pumping = false;
    pump();
  };
  if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 120 });
  else
    setTimeout(
      // visual-only: waits for a quiet moment to set up a card's live art
      () => run(),
      16,
    );
}

/** Dev: a card queued to go live made live now, in one go (cartFrames, the card loop). */
function goNow(s: Shown): void {
  const g = s.going;
  if (!g) return;
  const i = goQueue.indexOf(g);
  if (i > 0) goQueue.unshift(...goQueue.splice(i, 1));
  while (s.going === g && goQueue.length) goStep();
  if (s.going === g) s.going = null;
}

/** A full-art card's tilt follows the pointer (or a finger) over its host card. */
function hostOn(s: Shown, host: HTMLElement): void {
  s.unhost?.();
  s.host = host;
  host.classList.add('cart-tilts');
  const aimAt = (e: PointerEvent) => {
    const r = host.getBoundingClientRect();
    s.aim = { x: Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1)), y: Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1)) };
    kick();
  };
  const rest = () => {
    s.aim = orient ? { ...phone } : { x: 0, y: 0 };
    kick();
  };
  host.addEventListener('pointermove', aimAt);
  host.addEventListener('pointerdown', aimAt);
  host.addEventListener('pointerleave', rest);
  host.addEventListener('pointercancel', rest);
  s.unhost = () => {
    host.removeEventListener('pointermove', aimAt);
    host.removeEventListener('pointerdown', aimAt);
    host.removeEventListener('pointerleave', rest);
    host.removeEventListener('pointercancel', rest);
  };
}

/** The art elements a view that draws itself afresh hands back to itself (the shop: toppingArt's `keep`), by topping
 *  and mode. */
export type ArtKeep = Map<string, HTMLElement>;

/** Elements handed out in this task (one redraw): the same topping twice in one view gets two elements, not one moved. */
const claimed = new WeakSet<HTMLElement>();
function claim(el: HTMLElement): void {
  claimed.add(el);
  queueMicrotask(() => claimed.delete(el));
}

/** A kept element for this topping and mode, still alive: handed back (moved to its new host card), its pixels, live
 *  code and time as they were. Null when there's none. */
function reuse(keep: ArtKeep, id: string, mode: CardArtMode, host: HTMLElement | null): HTMLElement | null {
  const el = keep.get(`${id}|${mode}`);
  const s = el && byEl.get(el);
  if (!el || !s || !shown.has(s) || claimed.has(el)) return null;
  claim(el);
  // (off the page for a moment while the view's new tree is put together: not let go meanwhile)
  s.placed = false;
  s.made = madeAt();
  // (back on the page in the same task its observers may not report: placed once it's there)
  queueMicrotask(() => {
    if (el.isConnected) s.placed = true;
  });
  if (mode === 'full' && host && host !== s.host) {
    // (its tilt carries over to the new card, mid-ease)
    host.style.setProperty('--tilt-x', s.tilt.x.toFixed(3));
    host.style.setProperty('--tilt-y', s.tilt.y.toFixed(3));
    hostOn(s, host);
  }
  el.classList.remove('pop');
  return el;
}

/**
 * A topping's art as an element (null when it has none: the caller shows its icon). `host`: the card it sits on (a
 * Legendary's tilts with the pointer over it). `keep`: a view that draws itself afresh gets the same element back for
 * the same topping (its pixels and motion carry on), and new ones are put in it.
 */
// real-time: when a card's element was made (a UI timeout, not gameplay)
const madeAt = (): number => performance.now();

export function toppingArt(id: string, mode: CardArtMode, o: { host?: HTMLElement | null; label?: string; lazy?: boolean; keep?: ArtKeep } = {}): HTMLElement | null {
  const spec = cardScene(id);
  if (!spec) return null;
  const kept = o.keep && reuse(o.keep, id, mode, o.host ?? null);
  if (kept) return kept;
  const el = document.createElement('div');
  const lazy = !!o.lazy && !STILL_MODES.includes(mode);
  el.className = `cart cart-${mode} m-${spec.motion}${lazy ? ' cart-asleep' : ''}`;
  el.setAttribute('aria-hidden', 'true');
  el.dataset.cardArt = id;
  const canvas = document.createElement('canvas');
  // (a lazy card holds no pixels until it's drawn: a canvas starts 300 × 150)
  if (lazy) canvas.width = canvas.height = 0;
  el.append(canvas);
  // (let go of art no longer on the page: a still never runs the loop that would)
  sweep();
  const s: Shown = { el, canvas, id, mode, art: null, hooks: null, sprites: new Map(), tilt: { x: 0, y: 0 }, aim: { x: 0, y: 0 }, t: crand() * 4, onScreen: !lazy, live: false, w: 0, h: 0, host: o.host ?? null, lazy, going: null, warm: false, placed: false, made: madeAt(), asked: madeAt() };
  shown.add(s);
  byEl.set(el, s);
  observe(s);
  if (mode === 'full' && o.host) hostOn(s, o.host);
  if (o.keep) {
    o.keep.set(`${id}|${mode}`, el);
    claim(el);
  }
  // (a lazy card's art is asked for when it first comes near the screen: wake)
  if (lazy) return el;
  const now = cardArtNow(id);
  if (now) queueMicrotask(() => start(s, now));
  else void cardArt(id).then((a) => a && start(s, a));
  return el;
}

/** Draw a card's art again (its layout changed what it shows, e.g. a list row's `--fill-clear`, without resizing it). */
export function redrawArt(el: Element | null): void {
  const s = el && byEl.get(el);
  if (s) draw(s);
}

/** Art back on the page after it was taken off (a list row a filter hid, then shows again): watched and drawn again,
 *  in case it was let go while it was off. */
export function rewatchArt(el: Element | null): void {
  const s = el && byEl.get(el);
  if (!s || shown.has(s) || !s.el.isConnected) return;
  shown.add(s);
  if (s.lazy) {
    // (asleep until the observers say it's near: wake checks its art then)
    s.onScreen = false;
    s.near = false;
    s.hooks = null;
    s.live = false;
    s.el.classList.add('cart-asleep');
    observe(s);
    return watchNear(s);
  }
  observe(s);
  draw(s);
}

/** A still's small pop when its card is bought (every rarity's window takes it; it's a Common's only motion). */
export function cartPop(card: Element | null): void {
  const el = card?.querySelector<HTMLElement>('.cart');
  if (!el || reduced()) return;
  el.classList.remove('pop');
  void el.offsetWidth;
  el.classList.add('pop');
}

/** Dev: hold every full-art card at a tilt (as if a pointer were over it), and draw it so. */
export function cartSetTilt(x: number, y: number): void {
  for (const s of shown) if (s.mode === 'full') {
    s.aim = { x, y };
    s.tilt.x = x;
    s.tilt.y = y;
    s.host?.classList.toggle('tilting', !!(x || y));
    s.host?.style.setProperty('--tilt-x', String(x));
    s.host?.style.setProperty('--tilt-y', String(y));
    draw(s);
  }
  kick();
}

/** Dev: each frame cartFrames stepped (its live code's update and a draw at the element's size), in ms. */
const frameMs: number[] = [];
/** Dev: the images each of those frames drew (drawImage calls: a live layer's cost on a phone showing several cards). */
const frameDraws: number[] = [];
/** Dev: what cartFrames' frames cost so far (the first, the average and the longest, ms; the images drawn a frame, on
 *  average and at the most), and clear it. */
export function cartFrameStats(): { first: number; avg: number; max: number; n: number; draws: number; drawsMax: number } {
  const n = frameMs.length;
  const out = {
    first: frameMs[0] ?? 0,
    avg: n ? frameMs.reduce((a, b) => a + b, 0) / n : 0,
    max: n ? Math.max(...frameMs) : 0,
    n,
    draws: n ? frameDraws.reduce((a, b) => a + b, 0) / n : 0,
    drawsMax: n ? Math.max(...frameDraws) : 0,
  };
  frameMs.length = 0;
  frameDraws.length = 0;
  return out;
}

/** Dev: drive a moving card's art by hand (the frame loop then leaves it alone) and copy its canvas at each of `times`
 *  (seconds, rising: its live code stepped there at `dt` from `from`). For motion strips and for checking a card's loop
 *  is seamless: the frames just before and at its `loop` (CardHooks.loop) should match. The card stays held (still at
 *  the last time) until the page reloads: a dev check, not for play. */
export function cartFrames(el: HTMLElement, times: number[], o: { from?: number; dt?: number } = {}): HTMLCanvasElement[] {
  const s = byEl.get(el);
  if (s) goNow(s);
  if (!s?.hooks) return [];
  s.held = true;
  const dt = o.dt ?? 1 / 30;
  let t = o.from ?? 0;
  s.t = t;
  const out: HTMLCanvasElement[] = [];
  for (const T of times) {
    while (t < T - 1e-6) {
      const d = Math.min(dt, T - t);
      t += d;
      s.t = t;
      // real-time: a dev timing of the live code's frame
      const t0 = performance.now();
      const hooks = s.hooks;
      // (the images it draws: drawImage counted for this frame only)
      const proto = CanvasRenderingContext2D.prototype;
      const real = proto.drawImage;
      let draws = 0;
      proto.drawImage = function (this: CanvasRenderingContext2D, ...a: unknown[]) {
        draws++;
        return (real as (...x: unknown[]) => void).apply(this, a);
      } as typeof real;
      try {
        asCard(s.id, () => hooks.update(d, t));
        draw(s);
      } finally {
        proto.drawImage = real;
      }
      frameMs.push(performance.now() - t0);
      frameDraws.push(draws);
    }
    s.live = true;
    draw(s);
    const c = document.createElement('canvas');
    c.width = s.canvas.width;
    c.height = s.canvas.height;
    c.getContext('2d')!.drawImage(s.canvas, 0, 0);
    out.push(c);
  }
  return out;
}

/** Dev: a card's loop (CardHooks.loop, seconds), once its live code is up. */
export function cartLoop(el: HTMLElement): number | undefined {
  const s = byEl.get(el);
  if (s) goNow(s);
  return s?.hooks?.loop;
}

/** Dev: a card's intended sudden moments (CardHooks.beats, the snap check leaves them be), once its live code is up. */
export function cartBeats(el: HTMLElement): readonly (readonly [number, number])[] | undefined {
  const s = byEl.get(el);
  if (s) goNow(s);
  return s?.hooks?.beats;
}

/** Dev: whether a card is at rest at t (CardHooks.resting: a Rare's beat, rareLive), once its live code is up. */
export function cartResting(el: HTMLElement): ((t: number) => boolean) | undefined {
  const s = byEl.get(el);
  if (s) goNow(s);
  return s?.hooks?.resting;
}

/** Dev (scripts/prebuild/measure.mjs): what the cards on the page hold: each distinct card's pieces and still, the
 *  page's canvases, and the module caches of the cards that have any (bytes). */
export function cartMemory(): { cards: number; art: number; canvases: number; caches: number; live: number; total: number } {
  sweep();
  const arts = new Set<CardArt>();
  const ids = new Set<string>();
  let canvases = 0;
  let live = 0;
  for (const s of shown) {
    if (s.art) arts.add(s.art);
    ids.add(s.id);
    canvases += s.canvas.width * s.canvas.height * 4;
    if (s.hooks) live++;
  }
  const art = [...arts].reduce((n, a) => n + a.bytes, 0);
  const own = [...arts].flatMap((a) => a.pieces.map((p) => p.img));
  const caches = [...ids, 'shared'].reduce((n, id) => n + cardCacheBytes(id, own), 0);
  return { cards: ids.size, art, canvases, caches, live, total: art + canvases + caches };
}

// Hover lifts that hold still at their edge. A card or button that lifts on hover (`.card:hover` moves it up 0.6em
// and turns it) leaves the pointer outside it when the pointer sits just inside its bottom edge: it drops back, the
// pointer is inside again, it lifts again, over and over (the browser re-checks the hover after every move of the
// page under a still pointer). So when the pointer leaves a lifted element while it's still inside the box the
// element has at rest, the element keeps its lift (`.hold`: every lift rule has a `.hold` twin beside its `:hover`)
// until the pointer leaves that box, the page scrolls or the window loses focus.

/** What lifts on hover (and has `.hold` twins in the style sheets). */
const LIFTS = '.card, .roul-tile, .tile, .btn, .made-by';

let held: HTMLElement | null = null;
let box = { l: 0, t: 0, r: 0, b: 0 };

function release(): void {
  held?.classList.remove('hold');
  held = null;
}

/** An element's box at rest, on screen: its layout size, centred where its lifted box's centre is less the lift's
 *  own shift (the lifts turn and scale about the centre). */
function restBox(el: HTMLElement): typeof box {
  const r = el.getBoundingClientRect();
  const t = getComputedStyle(el).transform;
  const m = t && t !== 'none' ? new DOMMatrixReadOnly(t) : null;
  const cx = r.left + r.width / 2 - (m?.m41 ?? 0);
  const cy = r.top + r.height / 2 - (m?.m42 ?? 0);
  const w = el.offsetWidth / 2;
  const h = el.offsetHeight / 2;
  return { l: cx - w, t: cy - h, r: cx + w, b: cy + h };
}

const inside = (b: typeof box, x: number, y: number): boolean => x >= b.l && x < b.r && y >= b.t && y < b.b;

let on = false;
export function installHoverHold(): void {
  if (on || typeof document === 'undefined') return;
  on = true;
  document.addEventListener(
    'pointerout',
    (e) => {
      if (e.pointerType !== 'mouse') return;
      const from = (e.target as Element | null)?.closest?.<HTMLElement>(LIFTS);
      if (!from || (e.relatedTarget instanceof Node && from.contains(e.relatedTarget))) return;
      const b = restBox(from);
      if (!inside(b, e.clientX, e.clientY)) return;
      if (held !== from) release();
      held = from;
      box = b;
      from.classList.add('hold');
    },
    true,
  );
  document.addEventListener(
    'pointermove',
    (e) => {
      if (held && (!held.isConnected || !inside(box, e.clientX, e.clientY))) release();
    },
    { passive: true },
  );
  addEventListener('scroll', release, { capture: true, passive: true });
  addEventListener('blur', release);
}

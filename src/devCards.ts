// Dev: the topping cards' art sheet (?dev&cards, or the floating "🃏 Cards" dev button): every card with art, large and
// alive (the Legendary's tilt follows the pointer; &tilt=x,y holds it), at the shop's narrowest and widest windows,
// its chip crop and its Your Toppings strip and banner (a Legendary's full-art row); the cards with no art counted. `&only=salt,zap` picks cards; `&still` holds them still;
// `&ribbon` shows a Legendary's kind and level tabs as a vertical ribbon down its left edge (the layout tried against the top tabs);
// `&compare=gotham&foot=bob` sets each card's still beside a crop of that place's backdrop and a roster foot at the same scale.
// F.cardSheet() opens it from the console.

import { CARD_FRAME, CARD_SAFE, kitCrop } from './art/scene/card';
import { kitSpec } from './art/scene/layers';
import { STANCES, drawFigure } from './art/style/figure';
import type { BackdropId } from './art/backdrops';
import { makeCanvas } from './art/util';
import { UPGRADE_BY_ID } from './content/toppingData';
import { RARITY_DEFS, Rarity } from './data/upgrades';
import { cardArt, cardArtAudit, cardArtIds, cardScene } from './game/cardArt';
import { type CardArtMode, cartSetTilt, toppingArt } from './ui/cardArt';
import { toppingCardSample } from './ui/ui';

const CSS = `
.cs-wrap{position:fixed;inset:0;z-index:99990;background:#1c120c;color:#fff6e0;font:15px Fredoka,system-ui,sans-serif;overflow:auto}
.cs-head{position:sticky;top:0;z-index:2;display:flex;gap:12px;align-items:center;padding:10px 16px;background:#120a06;border-bottom:2px solid #3a2416}
.cs-head h2{margin:0;font:400 24px 'Lilita One',sans-serif;color:#ffd84a}.cs-head .sp{flex:1}
.cs-head button{font:600 14px Fredoka,system-ui,sans-serif;border:2px solid #2a1810;border-radius:8px;padding:4px 10px;background:#fff1d6;cursor:pointer}
.cs-body{padding:14px 16px;display:grid;gap:18px}
.cs-card{display:grid;gap:8px;background:#2a1a10;border-radius:14px;padding:12px;border:2px solid var(--rc)}
.cs-card h3{margin:0;font:400 20px 'Lilita One',sans-serif;color:var(--rc)}
.cs-card small{opacity:.75}
.cs-row{display:flex;gap:12px;align-items:flex-end;flex-wrap:wrap}
.cs-row figure{margin:0;display:grid;gap:4px;justify-items:start}
.cs-row figcaption{font-size:12px;opacity:.7}
.cs-big{position:relative;border-radius:12px;box-shadow:0 0 0 2px #000}
.cs-safe{position:absolute;border:1px dashed rgba(255,255,255,.5);pointer-events:none}
.cs-sheet{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}
.cs-shop{display:block!important;font-size:19px;max-width:1240px;padding:28px 14px 18px;background:#fff6e3;border-radius:14px;height:auto!important;max-height:none!important}
.cs-shop .cards{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:0.9em}
.cs-shop .card{min-width:0}
/* (&ribbon: the full-art cards' kind and level tabs as a vertical ribbon down the left edge, the other layout tried) */
.cs-ribbon .card.full-art>.cwin>.tags{top:2.2em;left:-0.2em;writing-mode:vertical-rl;transform:rotate(180deg);align-items:center;gap:0.3em}
`;

function figure(cap: string, el: HTMLElement): HTMLElement {
  const f = document.createElement('figure');
  const c = document.createElement('figcaption');
  c.textContent = cap;
  f.append(el, c);
  return f;
}

function sized(id: string, mode: CardArtMode, w: number, h: number, host?: HTMLElement): HTMLElement {
  const box = host ?? document.createElement('div');
  box.className = `${box.className} cs-big`.trim();
  box.style.width = `${w}px`;
  box.style.height = `${h}px`;
  const art = toppingArt(id, mode, { host: mode === 'full' ? box : undefined })!;
  art.style.position = 'absolute';
  art.style.inset = '0';
  art.style.borderRadius = 'inherit';
  box.append(art);
  return box;
}

/** A row comparing cards with the game's own art: each card's full still, a crop of `place`'s backdrop and the roster
 *  foot `foot`, all at a card's size (560 × 600 units, shown at 280 × 300). */
async function compareRow(ids: string[], place: BackdropId, foot: string): Promise<HTMLElement> {
  const row = document.createElement('div');
  row.className = 'cs-row cs-card';
  const show = (cap: string, c: HTMLCanvasElement) => {
    c.style.width = '280px';
    c.style.height = '300px';
    c.style.borderRadius = '10px';
    row.append(figure(cap, c));
  };
  for (const id of ids) {
    const a = await cardArt(id);
    if (a) show(`${UPGRADE_BY_ID[id].name} (still)`, a.still());
  }
  const [bg, bx] = makeCanvas(560, 600);
  kitCrop(bx, kitSpec(place), { x: 600, y: 140, w: 840, h: 900 }, { x: 0, y: 0, w: 560, h: 600 });
  show(`${place} backdrop, cropped`, bg);
  const [fc, fx] = makeCanvas(560, 600);
  fx.fillStyle = '#1c120c';
  fx.fillRect(0, 0, 560, 600);
  drawFigure(fx, foot, STANCES.rest, 280, 420, 220, { leg: 260 });
  show(`${foot}, a roster foot`, fc);
  return row;
}

export async function openCardSheet(): Promise<void> {
  document.querySelector('.cs-wrap')?.remove();
  await (window as unknown as { F?: { boot?: () => Promise<void> } }).F?.boot?.();
  // (the scenes register as the content art loads)
  await import('./content/art');
  const q = new URLSearchParams(location.search);
  const only = q.get('only')?.split(',');
  // (Common first, as the plan's table)
  const ids = cardArtIds()
    .filter((id) => !only || only.includes(id))
    .sort((a, b) => Rarity.rank(UPGRADE_BY_ID[a].rarity) - Rarity.rank(UPGRADE_BY_ID[b].rarity));
  await Promise.all(ids.map((id) => cardArt(id)));
  const wrap = document.createElement('div');
  wrap.className = 'cs-wrap';
  const audit = cardArtAudit();
  wrap.innerHTML = `<div class="cs-head"><h2>🃏 Topping card art</h2><span>${ids.length} with art · ${audit.line}</span><span class="sp"></span><button data-x>✕ Close</button></div><div class="cs-body"></div>`;
  document.body.append(wrap);
  wrap.querySelector('[data-x]')!.addEventListener('click', () => wrap.remove());
  const body = wrap.querySelector('.cs-body')!;
  // the sheet: all of them side by side as the shop deals them (larger), then each one's art
  const shop = document.createElement('div');
  shop.className = `shop2 cs-shop${q.has('ribbon') ? ' cs-ribbon' : ''}`;
  const row = document.createElement('div');
  row.className = 'cards';
  row.append(...ids.map((id) => toppingCardSample(id)));
  shop.append(row);
  body.append(shop);
  // &compare=<place>: each card's still beside a crop of that location's backdrop and a roster foot at the same scale
  // (the bar a card is judged against: the main game's art)
  const place = q.get('compare');
  if (place) body.append(await compareRow(ids, place as BackdropId, q.get('foot') ?? 'bob'));
  const sheet = document.createElement('div');
  sheet.className = 'cs-sheet';
  for (const id of ids) {
    const spec = cardScene(id)!;
    const u = UPGRADE_BY_ID[id];
    const card = document.createElement('div');
    card.className = 'cs-card';
    card.style.setProperty('--rc', RARITY_DEFS[u.rarity].color);
    card.innerHTML = `<h3>${u.name}</h3><small>${u.rarity} · ${spec.motion} · ${CARD_FRAME[spec.frame].w}×${CARD_FRAME[spec.frame].h}</small>`;
    card.append(spec.frame === 'full' ? sized(id, 'full', 300, 380) : sized(id, 'window', 300, 300 / 3.2));
    sheet.append(card);
  }
  body.append(sheet);
  for (const id of ids) {
    const spec = cardScene(id)!;
    const u = UPGRADE_BY_ID[id];
    const F = CARD_FRAME[spec.frame];
    const card = document.createElement('div');
    card.className = 'cs-card';
    card.style.setProperty('--rc', RARITY_DEFS[u.rarity].color);
    const a = await cardArt(id);
    card.innerHTML = `<h3>${u.icon} ${u.name}</h3><small>${u.rarity} · ${spec.motion} · ${a ? `${(a.bytes / 1048576).toFixed(2)} MB of ${(spec.budget / 1048576).toFixed(2)} MB budget · ${a.pieces.length} pieces` : 'no art'}</small>`;
    const row = document.createElement('div');
    row.className = 'cs-row';
    // full size (1 CSS px a card unit), with its safe area
    const big = sized(id, spec.frame === 'full' ? 'full' : 'window', F.w, F.h);
    const safe = CARD_SAFE[spec.frame];
    const sb = document.createElement('div');
    sb.className = 'cs-safe';
    Object.assign(sb.style, { left: `${safe.x}px`, top: `${safe.y}px`, width: `${safe.w}px`, height: `${safe.h}px` });
    if (q.has('safe')) big.append(sb);
    row.append(figure('full size', big));
    if (spec.frame === 'window') {
      row.append(figure('narrowest window (2.6:1)', sized(id, 'window', 180, 180 / 2.6)), figure('widest (4.6:1)', sized(id, 'window', 320, 320 / 4.6)));
    } else {
      row.append(figure('narrow card', sized(id, 'full', 190, 300)), figure('wide card', sized(id, 'full', 330, 290)), figure('tip window', sized(id, 'window', 200, 58)));
    }
    row.append(figure('chip 42', sized(id, 'chip', 42, 42)), figure('chip 64', sized(id, 'chip', 64, 64)));
    // Your Toppings' rows: a phone's strip (8em by a 41–54 px row) and a desktop's banner, fading out as in the list
    const strip = (w: number, h: number, mask: string) => {
      const b = sized(id, 'strip', w, h);
      b.style.background = '#fffaf0';
      b.querySelector<HTMLElement>('.cart')!.style.maskImage = mask;
      return b;
    };
    row.append(
      figure('strip 65×41', strip(65, 41, 'linear-gradient(90deg, #000 78%, transparent)')),
      figure('strip 65×54', strip(65, 54, 'linear-gradient(90deg, #000 78%, transparent)')),
      figure('banner 216×100', strip(216, 100, 'linear-gradient(90deg, #000 34%, rgba(0, 0, 0, 0.55) 58%, transparent 88%)')),
    );
    // a Legendary's row is full art: the whole row, a phone's and a desktop's
    if (u.rarity === Rarity.Legendary) row.append(figure('row fill 619×41', sized(id, 'fill', 619, 41)), figure('row fill 638×100', sized(id, 'fill', 638, 100)));
    card.append(row);
    body.append(card);
  }
  const tilt = q.get('tilt');
  if (tilt) {
    const [x, y] = tilt.split(',').map(Number);
    setTimeout(() => cartSetTilt(x, y), 300);
  }
}

export function installCardSheet(): void {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.append(style);
  const add = () => {
    const fab = document.querySelector('.bl-fab');
    if (!fab) return void setTimeout(add, 300);
    const b = document.createElement('button');
    b.textContent = '🃏 Cards';
    b.title = 'The topping cards’ art: every card with art, alive, at full size, in the shop’s windows and as chips';
    b.addEventListener('click', () => void openCardSheet());
    fab.appendChild(b);
  };
  add();
  if (new URLSearchParams(location.search).has('cards')) setTimeout(() => void openCardSheet(), 600);
}

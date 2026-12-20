// Dev: the topping cards' art sheet (?dev&cards, or the floating "🃏 Cards" dev button). A browser for every card with
// art, alive as the shop deals it: search (name or text), filters (rarity, rework status, kind, motion, focus outside
// the clear band), sort, card size; click a card (or Enter on it) for its detail: the art large and alive, its shop
// card, its memory against its budget, its concept-ledger line, and every crop (the shop's narrowest and widest
// windows, chips, Your Toppings' strips and banner, a Legendary's full-art rows); ← → walk the filtered cards, Esc
// closes. "All crops" lists every card's detail on the page. The rework status comes from the concept ledger
// (.claude/plans/concept-ledger.md, read at dev time when it's there). `&only=salt,zap` picks cards; `&tilt=x,y` holds a
// Legendary's tilt; `&compare=gotham&foot=bob` adds each card's still beside a crop of that place's backdrop and a roster
// foot at the same scale. F.cardSheet() opens it from the console.

import { CARD_FRAME, CARD_SAFE, kitCrop } from './art/scene/card';
import { kitSpec } from './art/scene/layers';
import { STANCES, drawFigure } from './art/style/figure';
import type { BackdropId } from './art/backdrops';
import { makeCanvas } from './art/util';
import { UPGRADE_BY_ID } from './content/toppingData';
import { RARITY_DEFS, Rarity, UPGRADE_KIND_DEFS, kindOf } from './data/upgrades';
import { cardArt, cardArtAudit, cardArtIds, cardScene } from './game/cardArt';
import { type CardArtMode, cartSetTilt, toppingArt } from './ui/cardArt';
import { toppingCardSample } from './ui/ui';

const CSS = `
.cs-wrap{--bg:#17100b;--panel:#21160f;--panel2:#2b1d13;--line:#3d2a1b;--fg:#fff3dc;--mut:#c4a98c;--gold:#ffd25a;--hot:#ff8a3a;
  position:fixed;inset:0;z-index:99990;background:radial-gradient(1200px 600px at 20% -10%,#3a2212 0,transparent 60%),var(--bg);
  color:var(--fg);font:15px Fredoka,system-ui,sans-serif;overflow:auto;scrollbar-color:#5a3d26 transparent}
.cs-top{position:sticky;top:0;z-index:3;display:grid;gap:10px;padding:14px 22px 12px;background:rgba(18,11,7,.88);
  backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border-bottom:1px solid var(--line);box-shadow:0 8px 24px rgba(0,0,0,.35)}
.cs-bar{display:flex;gap:14px;align-items:center;flex-wrap:wrap}
.cs-bar h2{margin:0;font:400 28px 'Lilita One',sans-serif;color:var(--gold);letter-spacing:.5px;text-shadow:0 2px 0 #5a2c0a}
.cs-count{color:var(--mut);font-size:14px}.cs-sp{flex:1}
.cs-search{flex:0 1 320px;min-width:180px;font:inherit;color:var(--fg);background:var(--panel2);border:1px solid var(--line);
  border-radius:999px;padding:8px 16px;outline:none}
.cs-search:focus{border-color:var(--gold);box-shadow:0 0 0 3px rgba(255,210,90,.18)}
.cs-btn,.cs-sel{font:600 13px Fredoka,system-ui,sans-serif;color:var(--fg);background:var(--panel2);border:1px solid var(--line);
  border-radius:999px;padding:7px 14px;cursor:pointer}
.cs-btn:hover,.cs-sel:hover{border-color:#6b4a2e}.cs-btn[aria-pressed="true"]{background:var(--gold);color:#2a1606;border-color:var(--gold)}
.cs-size{display:flex;align-items:center;gap:8px;color:var(--mut);font-size:13px}.cs-size input{accent-color:var(--gold);width:110px}
.cs-filters{display:flex;gap:8px 18px;flex-wrap:wrap;align-items:center}
.cs-group{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.cs-group>span{font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:var(--mut);margin-right:2px}
.cs-chip{font:600 12.5px Fredoka,system-ui,sans-serif;color:var(--fg);background:transparent;border:1px solid var(--line);
  border-radius:999px;padding:4px 11px;cursor:pointer;display:inline-flex;gap:6px;align-items:center}
.cs-chip i{font-style:normal;opacity:.6;font-size:11.5px}
.cs-chip:hover{border-color:#6b4a2e}
.cs-chip[aria-pressed="true"]{background:var(--c,var(--gold));border-color:var(--c,var(--gold));color:#1d1008}
.cs-chip[aria-pressed="true"] i{opacity:.75}
.cs-chip:disabled{opacity:.35;cursor:default}
.cs-body{padding:22px;display:grid;gap:22px}
.cs-shop.shop2{display:block!important;width:auto!important;min-width:0!important;max-width:none!important;font-size:calc(var(--cw) / 12.6);background:none;padding:0;height:auto!important;max-height:none!important}
.cs-shop .cards{display:grid!important;grid-template-columns:repeat(auto-fill,minmax(var(--cw),1fr))!important;gap:26px 22px!important}
.cs-tile{display:grid;gap:8px;align-content:start;cursor:pointer;border-radius:16px;outline:none;transition:transform .18s ease}
.cs-tile:hover,.cs-tile:focus-visible{transform:translateY(-4px)}
.cs-tile:focus-visible .card{box-shadow:0 0 0 3px var(--gold)}
.cs-tile .card{min-width:0;pointer-events:none;width:100%}
.cs-meta{display:flex;flex-wrap:wrap;gap:5px;font:500 11.5px Fredoka,system-ui,sans-serif;color:var(--mut);justify-content:center}
.cs-badge{border-radius:999px;padding:2px 8px;background:var(--panel2);border:1px solid var(--line);white-space:nowrap}
.cs-badge.st-ok{color:#7fe0a0;border-color:#2f6b45}.cs-badge.st-redo{color:#ffab8a;border-color:#7a3a26}
.cs-badge.st-pilot{color:#c8b4ff;border-color:#4d3c7a}.cs-badge.warn{color:#ffd25a;border-color:#7a5a1a}
.cs-empty{padding:60px 0;text-align:center;color:var(--mut);font-size:17px}
.cs-hide{display:none!important}
.cs-modal{position:fixed;inset:0;z-index:99995;background:rgba(8,4,2,.78);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);
  display:flex;align-items:center;justify-content:center;padding:24px}
.cs-pane{position:relative;background:var(--panel);border:1px solid var(--line);border-radius:20px;box-shadow:0 30px 80px rgba(0,0,0,.6);
  max-width:min(1280px,100%);max-height:100%;overflow:auto;padding:22px;display:grid;gap:18px}
.cs-pane-top{display:grid;grid-template-columns:auto minmax(260px,1fr);gap:24px;align-items:start}
.cs-pane h3{margin:0;font:400 30px 'Lilita One',sans-serif;color:var(--rc)}
.cs-facts{display:grid;gap:10px;align-content:start}
.cs-facts dl{margin:0;display:grid;grid-template-columns:auto 1fr;gap:6px 14px;font-size:14px}
.cs-facts dt{color:var(--mut)}.cs-facts dd{margin:0}
.cs-shopone.shop2{display:block!important;min-width:0!important;max-width:none!important;font-size:19px;background:none;padding:0;width:300px;height:auto!important;max-height:none!important}
.cs-x{position:absolute;top:14px;right:14px}
.cs-nav{display:flex;gap:8px}
.cs-card{display:grid;gap:10px;background:var(--panel);border-radius:16px;padding:14px;border:1px solid var(--line);border-left:4px solid var(--rc)}
.cs-card h3{margin:0;font:400 20px 'Lilita One',sans-serif;color:var(--rc)}
.cs-card small{color:var(--mut)}
.cs-row{display:flex;gap:14px;align-items:flex-end;flex-wrap:wrap}
.cs-row figure{margin:0;display:grid;gap:4px;justify-items:start}
.cs-row figcaption{font-size:12px;color:var(--mut)}
.cs-big{position:relative;border-radius:12px;box-shadow:0 0 0 1px #000,0 10px 30px rgba(0,0,0,.45)}
.cs-safe{position:absolute;border:1px dashed rgba(255,255,255,.5);pointer-events:none}
@media (max-width:760px){.cs-pane-top{grid-template-columns:1fr}.cs-top{padding:10px 14px}.cs-body{padding:14px}}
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

/** The concept ledger's line for each card (by name), when the ledger is there (dev only; it's git-ignored). */
interface LedgerLine {
  idea: string;
  shape: string;
  setting: string;
  flags: string;
}
const norm = (n: string) => n.replace(/[’‘]/g, "'").trim().toLowerCase();
function ledger(): Map<string, LedgerLine> {
  const files = import.meta.glob('/.claude/plans/concept-ledger.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
  const out = new Map<string, LedgerLine>();
  for (const text of Object.values(files)) {
    for (const line of text.split('\n')) {
      if (!line.startsWith('| ') || line.startsWith('| Card') || line.startsWith('|---')) continue;
      const c = line.split('|').slice(1, -1).map((x) => x.trim());
      if (c.length < 9) continue;
      out.set(norm(c[0]), { idea: c[1], shape: c[2], setting: c[4], flags: c[8] });
    }
  }
  return out;
}

type Status = 'ok' | 'redo' | 'pilot' | 'unknown';
const STATUS_LABEL: Record<Status, string> = { ok: 'To current rules', redo: 'Needs rework', pilot: 'Pilot', unknown: 'Not in ledger' };

/** Each card's crops: full size, the shop's windows, chips, Your Toppings' strips and banner, a Legendary's rows. */
function cropsRow(id: string, withSafe: boolean): HTMLElement {
  const spec = cardScene(id)!;
  const u = UPGRADE_BY_ID[id];
  const F = CARD_FRAME[spec.frame];
  const row = document.createElement('div');
  row.className = 'cs-row';
  const big = sized(id, spec.frame === 'full' ? 'full' : 'window', F.w, F.h);
  if (withSafe) {
    const safe = CARD_SAFE[spec.frame];
    const sb = document.createElement('div');
    sb.className = 'cs-safe';
    Object.assign(sb.style, { left: `${safe.x}px`, top: `${safe.y}px`, width: `${safe.w}px`, height: `${safe.h}px` });
    big.append(sb);
  }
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
  return row;
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};

export async function openCardSheet(): Promise<void> {
  document.querySelector('.cs-wrap')?.remove();
  await (window as unknown as { F?: { boot?: () => Promise<void> } }).F?.boot?.();
  // (the scenes register as the cards' chunk loads: src/content/cards.ts; the backdrops' as theirs do)
  await Promise.all([import('./content/art'), import('./content/cards'), import('./game/sceneLoad').then((m) => m.loadAllScenes())]);
  const q = new URLSearchParams(location.search);
  const only = q.get('only')?.split(',');
  const ids = cardArtIds().filter((id) => !only || only.includes(id));
  const audit = cardArtAudit();
  const outOfBand = new Set(audit.band.map((b) => b.id));
  const led = ledger();
  // each card's facts, for the filters, the sort and the detail
  // (no art is loaded here: a card's art loads only when its tile is shown; its memory fills in then)
  const info = new Map(
    ids.map((id) => {
      const u = UPGRADE_BY_ID[id];
      const spec = cardScene(id)!;
      const line = led.get(norm(u.name));
      // (an Epic, Rare or Common card's ledger flags are its review notes, not rework flags: in the ledger, it's done)
      const status: Status =
        u.rarity !== Rarity.Legendary ? (line ? 'ok' : 'pilot') : !led.size || !line ? 'unknown' : line.flags === '—' || line.flags === '-' ? 'ok' : 'redo';
      const facts = { u, spec, mb: -1, budget: spec.budget / 1048576, line, status, kind: kindOf(u), band: outOfBand.has(id) };
      return [id, facts] as const;
    }),
  );
  type Info = NonNullable<ReturnType<typeof info.get>>;

  const wrap = el('div', 'cs-wrap');
  document.body.append(wrap);
  const top = el('div', 'cs-top');
  const bar = el('div', 'cs-bar');
  const title = el('h2', '', '🃏 Topping cards');
  const count = el('span', 'cs-count');
  const search = el('input', 'cs-search');
  search.type = 'search';
  search.placeholder = 'Search every card by name…';
  const sort = el('select', 'cs-sel');
  for (const [v, t] of [['rarity', 'Sort: rarity'], ['name', 'Sort: name'], ['status', 'Sort: needs rework first'], ['memory', 'Sort: memory']]) sort.append(new Option(t, v));
  const size = el('label', 'cs-size');
  const range = el('input');
  range.type = 'range';
  range.min = '180';
  range.max = '380';
  range.value = q.get('size') ?? '250';
  size.append('Size', range);
  const allCrops = el('button', 'cs-btn', 'All crops');
  allCrops.setAttribute('aria-pressed', 'false');
  const close = el('button', 'cs-btn', '✕ Close');
  close.addEventListener('click', () => wrap.remove());
  bar.append(title, count, el('span', 'cs-sp'), search, sort, size, allCrops, close);

  // the filters. There's no "All" (Tron: only what a filter picks is built and loaded): one group is required and
  // always has a choice (the status, from the ledger, or the rarity without it), the rest narrow it further and clear
  // with a second click. A search looks across every card, whatever the required group says.
  const filters = el('div', 'cs-filters');
  const statusCount = (s: Status) => [...info.values()].filter((i) => i.status === s).length;
  const required = led.size ? 'status' : 'rarity';
  const firstStatus = (['ok', 'redo', 'pilot', 'unknown'] as Status[]).find((s) => statusCount(s) > 0) ?? 'unknown';
  const chosen: Record<string, string> = { rarity: '', status: '', kind: '', motion: '', band: '' };
  // (with no ledger, as in a worktree where it's git-ignored, the rarity is required: start on the first one that has
  // cards, or an &only= of Epics would open on an empty Legendary filter)
  const firstRarity = [Rarity.Legendary, Rarity.Epic, Rarity.Rare, Rarity.Common].find((r) => [...info.values()].some((i) => i.u.rarity === r)) ?? Rarity.Legendary;
  chosen[required] = q.get(required) ?? (required === 'status' ? firstStatus : firstRarity);
  const groups: { key: string; label: string; opts: [string, string, string?][]; of: (i: Info) => string }[] = [
    {
      key: 'rarity',
      label: 'Rarity',
      opts: [Rarity.Common, Rarity.Rare, Rarity.Epic, Rarity.Legendary].map((r) => [r, r.charAt(0).toUpperCase() + r.slice(1), RARITY_DEFS[r].color]),
      of: (i) => i.u.rarity,
    },
    {
      key: 'status',
      label: 'Status',
      opts: (['redo', 'ok', 'pilot', 'unknown'] as Status[]).map((s) => [s, STATUS_LABEL[s], s === 'ok' ? '#7fe0a0' : s === 'redo' ? '#ff9a7a' : s === 'pilot' ? '#c8b4ff' : undefined]),
      of: (i) => i.status,
    },
    { key: 'kind', label: 'Kind', opts: Object.entries(UPGRADE_KIND_DEFS).map(([k, d]) => [k, d.tag.charAt(0) + d.tag.slice(1).toLowerCase()]), of: (i) => i.kind },
    { key: 'motion', label: 'Motion', opts: ['tilt', 'moving', 'idle', 'still'].map((m) => [m, m.charAt(0).toUpperCase() + m.slice(1)]), of: (i) => i.spec.motion },
    { key: 'band', label: 'Checks', opts: [['out', 'Focus outside band', '#ffd25a']], of: (i) => (i.band ? 'out' : 'in') },
  ];
  const chips: { g: string; v: string; b: HTMLButtonElement }[] = [];
  for (const g of groups) {
    const box = el('div', 'cs-group');
    box.append(el('span', '', g.label));
    for (const [v, t, c] of g.opts) {
      const n = [...info.values()].filter((i) => g.of(i) === v).length;
      if (n === 0) continue;
      const b = el('button', 'cs-chip');
      b.innerHTML = `${t} <i>${n}</i>`;
      if (c) b.style.setProperty('--c', c);
      b.setAttribute('aria-pressed', String(chosen[g.key] === v));
      b.addEventListener('click', () => {
        chosen[g.key] = g.key === required || chosen[g.key] !== v ? v : '';
        for (const x of chips) if (x.g === g.key) x.b.setAttribute('aria-pressed', String(x.v === chosen[g.key]));
        apply();
      });
      chips.push({ g: g.key, v, b });
      box.append(b);
    }
    filters.append(box);
  }
  top.append(bar, filters);
  wrap.append(top);

  const body = el('div', 'cs-body');
  wrap.append(body);
  // the grid: each card as the shop deals it, alive, with its status, motion and memory under it
  const shop = el('div', 'shop2 cs-shop');
  shop.style.setProperty('--cw', `${range.value}px`);
  const grid = el('div', 'cards');
  shop.append(grid);
  const empty = el('div', 'cs-empty cs-hide', 'No cards match these filters.');
  body.append(shop, empty);
  // the tiles shown now (a tile that leaves the grid is dropped, and its art released with it)
  const tiles = new Map<string, HTMLElement>();
  const memBadge = (i: Info, b: HTMLElement) => {
    b.textContent = i.mb < 0 ? `… / ${i.budget.toFixed(1)} MB` : `${i.mb.toFixed(1)} / ${i.budget.toFixed(1)} MB`;
    b.classList.toggle('warn', i.mb > i.budget * 0.95);
  };
  function tileFor(id: string): HTMLElement {
    const i = info.get(id)!;
    const t = el('div', 'cs-tile');
    t.tabIndex = 0;
    t.dataset.id = id;
    const meta = el('div', 'cs-meta');
    const badge = (txt: string, cls = '') => {
      const b = el('span', `cs-badge ${cls}`.trim(), txt);
      meta.append(b);
      return b;
    };
    badge(STATUS_LABEL[i.status], `st-${i.status}`);
    badge(i.spec.motion);
    const mem = badge('');
    memBadge(i, mem);
    void cardArt(id).then((a) => {
      if (a) i.mb = a.bytes / 1048576;
      memBadge(i, mem);
    });
    if (i.band) badge('focus out of band', 'warn');
    if (i.line && i.status === 'redo') t.title = `${i.line.idea}\nFlags: ${i.line.flags}`;
    t.append(toppingCardSample(id), meta);
    t.addEventListener('click', () => openDetail(id));
    t.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openDetail(id);
      }
    });
    return t;
  }
  // the details list ("All crops"): built the first time it's asked for
  const details = el('div', 'cs-hide');
  details.style.display = 'grid';
  details.style.gap = '18px';
  body.append(details);
  let built = false;
  allCrops.addEventListener('click', async () => {
    const on = allCrops.getAttribute('aria-pressed') !== 'true';
    allCrops.setAttribute('aria-pressed', String(on));
    details.classList.toggle('cs-hide', !on);
    if (on && !built) {
      built = true;
      const place = q.get('compare');
      if (place) details.append(await compareRow(ids, place as BackdropId, q.get('foot') ?? 'bob'));
      for (const id of visible()) details.append(detailCard(id));
    }
    if (on) details.scrollIntoView({ behavior: 'smooth' });
  });

  const RANK_STATUS: Record<Status, number> = { redo: 0, unknown: 1, ok: 2, pilot: 3 };
  const order = (): string[] => {
    const by = sort.value;
    return [...ids].sort((a, b) => {
      const A = info.get(a)!;
      const B = info.get(b)!;
      if (by === 'name') return A.u.name.localeCompare(B.u.name);
      if (by === 'memory') return (B.mb < 0 ? B.budget : B.mb) - (A.mb < 0 ? A.budget : A.mb);
      if (by === 'status') return RANK_STATUS[A.status] - RANK_STATUS[B.status] || A.u.name.localeCompare(B.u.name);
      return Rarity.rank(A.u.rarity) - Rarity.rank(B.u.rarity) || A.u.name.localeCompare(B.u.name);
    });
  };
  const matches = (id: string): boolean => {
    const i = info.get(id)!;
    const s = search.value.trim().toLowerCase();
    for (const g of groups) if (chosen[g.key] && !(s && g.key === required) && g.of(i) !== chosen[g.key]) return false;
    return !s || i.u.name.toLowerCase().includes(s) || id.includes(s);
  };
  const visible = () => order().filter(matches);
  function apply(): void {
    const vis = visible();
    const set = new Set(vis);
    for (const id of [...tiles.keys()]) if (!set.has(id)) tiles.delete(id);
    for (const id of vis) if (!tiles.has(id)) tiles.set(id, tileFor(id));
    grid.replaceChildren(...vis.map((id) => tiles.get(id)!));
    count.textContent = `${vis.length} of ${ids.length} with art shown · ${audit.missing.length} toppings still use their icon`;
    empty.classList.toggle('cs-hide', vis.length > 0);
  }
  search.addEventListener('input', apply);
  sort.addEventListener('change', apply);
  range.addEventListener('input', () => shop.style.setProperty('--cw', `${range.value}px`));
  apply();

  function detailCard(id: string): HTMLElement {
    const i = info.get(id)!;
    const card = el('div', 'cs-card');
    card.style.setProperty('--rc', RARITY_DEFS[i.u.rarity].color);
    card.append(el('h3', '', `${i.u.icon} ${i.u.name}`), el('small', '', `${i.u.rarity} · ${i.spec.motion} · ${i.mb < 0 ? '…' : i.mb.toFixed(2)} MB of ${i.budget.toFixed(2)} MB · ${STATUS_LABEL[i.status]}`), cropsRow(id, q.has('safe')));
    return card;
  }

  // a card's detail: the art large and alive, its shop card, its facts, its ledger line and its crops
  function openDetail(id: string): void {
    document.querySelector('.cs-modal')?.remove();
    const i = info.get(id)!;
    const modal = el('div', 'cs-modal');
    const pane = el('div', 'cs-pane');
    pane.style.setProperty('--rc', RARITY_DEFS[i.u.rarity].color);
    const F = CARD_FRAME[i.spec.frame];
    const k = Math.min(1, 480 / F.w);
    const big = sized(id, i.spec.frame === 'full' ? 'full' : 'window', F.w * k, F.h * k);
    const facts = el('div', 'cs-facts');
    const nav = el('div', 'cs-nav');
    const prev = el('button', 'cs-btn', '← Prev');
    const next = el('button', 'cs-btn', 'Next →');
    nav.append(prev, next);
    const dl = el('dl');
    const fact = (k2: string, v: string) => dl.append(el('dt', '', k2), el('dd', '', v));
    fact('Rarity', i.u.rarity);
    fact('Kind', UPGRADE_KIND_DEFS[i.kind].tag.toLowerCase());
    fact('Motion', i.spec.motion);
    fact('Memory', `${i.mb < 0 ? '…' : i.mb.toFixed(2)} MB of ${i.budget.toFixed(2)} MB`);
    fact('Status', STATUS_LABEL[i.status]);
    if (i.line) {
      fact('Idea', i.line.idea);
      fact('Shape', i.line.shape);
      fact('Setting', i.line.setting);
      fact('Flags', i.line.flags);
    }
    if (i.band) fact('Check', 'its focus is outside the clear band');
    const one = el('div', 'shop2 cs-shopone');
    const cards = el('div', 'cards');
    cards.append(toppingCardSample(id));
    one.append(cards);
    facts.append(el('h3', '', `${i.u.icon} ${i.u.name}`), dl, nav);
    const topRow = el('div', 'cs-pane-top');
    const left = el('div', 'cs-row');
    left.append(figure('live', big), figure('shop card', one));
    topRow.append(left, facts);
    const x = el('button', 'cs-btn cs-x', '✕');
    pane.append(x, topRow, el('small', '', 'Every crop'), cropsRow(id, true));
    modal.append(pane);
    wrap.append(modal);
    const vis = visible();
    const at = vis.indexOf(id);
    const go = (d: number) => vis.length && openDetail(vis[(at + d + vis.length) % vis.length]);
    const shut = () => {
      modal.remove();
      document.removeEventListener('keydown', keys);
      tiles.get(id)?.focus();
    };
    function keys(e: KeyboardEvent): void {
      if (!modal.isConnected) return void document.removeEventListener('keydown', keys);
      if (e.key === 'Escape') shut();
      else if (e.key === 'ArrowLeft') (document.removeEventListener('keydown', keys), go(-1));
      else if (e.key === 'ArrowRight') (document.removeEventListener('keydown', keys), go(1));
    }
    document.addEventListener('keydown', keys);
    prev.addEventListener('click', () => (document.removeEventListener('keydown', keys), go(-1)));
    next.addEventListener('click', () => (document.removeEventListener('keydown', keys), go(1)));
    x.addEventListener('click', shut);
    modal.addEventListener('click', (e) => e.target === modal && shut());
  }

  const tilt = q.get('tilt');
  if (tilt) {
    const [tx, ty] = tilt.split(',').map(Number);
    setTimeout(() => cartSetTilt(tx, ty), 300);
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

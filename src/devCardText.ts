// Dev checks for the generated card text, run by
// `npm run golden` (and so by `npm run check`) at desktop and phone size, and by hand from the console:
//
//   F.cardTextAudit()  every hand-written override's numbers against what the topping declares (src/game/cardText.ts)
//   F.cardTextFit()    with the shop open: every topping's text, at every level it can reach, on both heats and with
//                      every peel's meter wording, fits a shop card's fixed 4-line text block, in every layout the shop
//                      deals (3 and 4 cards, a row of 5, many)
//   F.peelTextFit()    in a run: every peel's generated ability line (a signature's from its Says) in the Peel Locker's
//                      detail panel, and every foot's generated trait lines (chips, how to beat it, the tell) on the
//                      new-foot card, fit the room they have

import { UPGRADES } from './content/toppingData';
import { abilityFor, describeAbility, type Ability } from './game/abilities';
import { FEET, TRAIT_INFO, howToFor, tellFor } from './data/feet';
import { Trait } from './effects/trait';
import { cardText, cardTextAudit, cardTextSources, topLevel } from './game/cardText';
import { PIZZAS } from './content/pizzaData';
import { toppingArtProblems } from './art/pizzaArt';
import { pizzaOrderProblems } from './game/perkEffects';
import { pizzaCardText, pizzaTextAudit, pizzaTextSources } from './game/pizzaText';
import { setRunHeat, runHeat } from './game/heatRules';
import { PEELS } from './game/peels';
import { withSlamMode } from './game/slamMode';
import { h, ui } from './ui/ui';

export function audit(): {
  problems: string[];
  generated: number;
  overridden: string[];
  scene: number;
  pizzas: { generated: number; overridden: string[] };
} {
  const src = cardTextSources(UPGRADES);
  const pz = pizzaTextSources(PIZZAS);
  return {
    // (toppings' and pizzas' hand-written text against their effects, the pizzas' moment order, and every topping
    // picture a pizza can name drawn by something)
    problems: [...cardTextAudit(UPGRADES), ...pizzaTextAudit(PIZZAS), ...pizzaOrderProblems(), ...toppingArtProblems()],
    generated: src.generated.length,
    overridden: src.overridden,
    scene: src.scene.length,
    pizzas: { generated: pz.generated.length, overridden: pz.overridden.map((o) => `${o.id}${o.plain && o.enhanced ? '' : o.plain ? ' (plain)' : ' (enhanced)'}`) },
  };
}

/** Where a pizza's text shows in the shop, and how many lines it may take there: the table tiles' perk line (Your
 *  Table: name, perk, slices, freshness, HEAL and REHEAT, the perk taking the spare height: 3 lines) and the
 *  counter's rows (as many as they're clamped to: 2, or 3 for a single roomy row). The table's own label scales itself to fit (PizzaView), and the Pizzapedia's and
 *  STATS's tiles are wider than the shop's. */
const PIZZA_SPOTS = [
  { where: 'table tile', sel: '.ptile .ds', lines: 3 },
  { where: 'counter row', sel: '.counter2 .offer .offer-text span:not(.tag)', lines: 3 },
] as const;

/** Pizza texts that don't fit (empty: all fit): every pizza's plain and enhanced text, with every peel's meter
 *  wording, in each shop spot. Needs the shop open with a table and a counter (as for fit()). */
export function pizzaFit(): { id: string; side: string; meter: string; where: string; lines: number }[] {
  const out: { id: string; side: string; meter: string; where: string; lines: number }[] = [];
  const meters = meterWordings();
  for (const spot of PIZZA_SPOTS) {
    const el = document.querySelector<HTMLElement>(spot.sel);
    if (!el) throw new Error(`pizzaTextFit: no ${spot.where} in the shop (${spot.sel})`);
    const was = [...el.childNodes];
    const lh = parseFloat(getComputedStyle(el).lineHeight);
    // (a clamped box would hide what runs past it: it may take as many lines as it's clamped to, measured unclamped,
    // in the same width)
    const clamped = Number(getComputedStyle(el).webkitLineClamp);
    const most = Number.isFinite(clamped) && clamped > 0 ? clamped : spot.lines;
    const style = el.getAttribute('style');
    el.style.setProperty('-webkit-line-clamp', 'none');
    el.style.setProperty('display', 'block');
    el.style.setProperty('width', `${el.getBoundingClientRect().width}px`);
    try {
      for (const m of meters) {
        const seen = new Set<string>();
        withSlamMode(m, () => {
          for (const p of PIZZAS) {
            const t = pizzaCardText(p);
            for (const [side, text] of [
              ['plain', t.plain],
              ['enhanced', t.enhanced],
            ] as const) {
              if (seen.has(text)) continue;
              seen.add(text);
              el.textContent = text;
              const lines = Math.round(Math.max(el.scrollHeight, el.offsetHeight) / lh);
              if (lines > most) out.push({ id: p.id, side, meter: m?.name ?? 'Peel Slam', where: spot.where, lines });
            }
          }
        });
      }
    } finally {
      el.replaceChildren(...was);
      if (style === null) el.removeAttribute('style');
      else el.setAttribute('style', style);
    }
  }
  return out;
}

/** The meter wordings to try: the Peel Slam's, and for each kind of ability (active, auto, every-n-seconds, on a smack
 *  or a kill…) the one with the longest name, the longest text it can put on a card. */
function meterWordings(): (Ability | null)[] {
  const longest = new Map<string, Ability>();
  for (const p of PEELS) {
    let a: Ability | null = null;
    try {
      a = abilityFor(p.id);
    } catch {
      continue;
    }
    if (!a) continue;
    const key = a.kind;
    const was = longest.get(key);
    if (!was || a.name.length > was.name.length) longest.set(key, a);
  }
  return [null, ...longest.values()];
}

/** Texts that don't fit (empty: all fit). Needs the shop open (F.startGame({ upgrades: {}, coins: 0 })). */
export async function fit(): Promise<{ id: string; lvl: number; heat: string; meter: string; cards: number; lines: number }[]> {
  const cards = document.querySelector<HTMLElement>('.shop2 .cards');
  // (a card in the usual layout: a full-art Legendary stands its text on a plaque)
  const real = cards?.querySelector<HTMLElement>('.card:not(.full-art)') ?? cards?.querySelector<HTMLElement>('.card');
  if (!cards || !real) throw new Error('cardTextFit: open the shop first');
  const kids = [...cards.children];
  const cls = cards.className;
  const out: { id: string; lvl: number; heat: string; meter: string; cards: number; lines: number }[] = [];
  const heat = runHeat();
  const meters = meterWordings();
  try {
    // (the shop's layouts: 3 or 4 cards side by side, a row of 5, then many: narrower cards and smaller text)
    for (const n of [3, 4, 5, 6, 8]) {
      cards.className = `cards${n > 4 ? ' row' : ''}${n > 5 ? ' many' : ''}`;
      const clones = Array.from({ length: n }, () => real.cloneNode(true) as HTMLElement);
      for (const c of clones) c.classList.add('dealt');
      cards.replaceChildren(...clones);
      const block = clones[0].querySelector<HTMLElement>('.ctext');
      if (!block) throw new Error('cardTextFit: no .ctext on the shop card');
      const lh = parseFloat(getComputedStyle(block).lineHeight);
      for (const hId of ['regular', 'mild'] as const) {
        setRunHeat(hId);
        for (const m of meters) {
          const seen = new Set<string>();
          withSlamMode(m, () => {
            for (const u of UPGRADES) {
              for (let l = 1; l <= topLevel(u, UPGRADES); l++) {
                const t = cardText(u, l);
                const key = `${t.up}|${t.down}`;
                if (seen.has(key)) continue;
                seen.add(key);
                block.replaceChildren(h('div', { class: 'desc' }, t.up), ...(t.down ? [h('div', { class: 'down' }, `▼ ${t.down}`)] : []));
                const used = [...block.children].reduce((s, e) => s + (e as HTMLElement).offsetHeight, 0);
                if (used > block.clientHeight + 1) out.push({ id: u.id, lvl: l, heat: hId, meter: m?.name ?? 'Peel Slam', cards: n, lines: Math.round(used / lh) });
              }
            }
          });
        }
      }
    }
  } finally {
    setRunHeat(heat);
    cards.className = cls;
    cards.replaceChildren(...kids);
  }
  return out;
}

/** How many lines a peel's ability line may take in the Peel Locker's detail panel (it grows to fit, pushing the
 *  peel grid down: past this, the grid gets too short), by screen. */
const LOCKER_LINES = { desktop: 4, phone: 5 } as const;
/** How many lines a generated how-to-beat-it or tell line may take on the new-foot card. */
const NEW_FOOT_LINES = 3;

/** Generated lines that don't fit (empty: all fit): every peel's ability line in the Peel Locker's detail panel, and
 *  every foot's trait chips (inside the card) and generated how-to and tell lines (a foot with hand-written ones
 *  keeps those) on the new-foot card. Needs a run (the new-foot card is the run's HUD's). */
export async function peelFit(screen: keyof typeof LOCKER_LINES): Promise<{ where: string; id: string; lines: number }[]> {
  const out: { where: string; id: string; lines: number }[] = [];
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  // ——— the Peel Locker ———
  const s = ui.locker(() => {});
  try {
    await wait(300);
    const el = document.querySelector<HTMLElement>('.locker .peel-detail .dt-desc');
    if (!el) throw new Error('peelTextFit: no ability line in the Peel Locker (.peel-detail .dt-desc)');
    const lh = parseFloat(getComputedStyle(el).lineHeight);
    const was = el.textContent;
    for (const p of PEELS) {
      el.textContent = describeAbility(abilityFor(p.id));
      const lines = Math.round(el.offsetHeight / lh);
      if (lines > LOCKER_LINES[screen]) out.push({ where: 'Peel Locker', id: p.id, lines });
    }
    el.textContent = was;
  } finally {
    ui.close(s);
  }
  // ——— the new-foot card ———
  const f0 = FEET.find((f) => !f.boss && !f.mini) ?? FEET[0];
  for (const old of document.querySelectorAll('.newfoot')) old.remove();
  ui.hud.newFoot('', f0, 'NEW FOOT', 0);
  let card: HTMLElement | null = null;
  for (let i = 0; i < 100 && !(card = document.querySelector<HTMLElement>('.newfoot')); i++) await wait(50);
  if (!card) throw new Error('peelTextFit: the new-foot card never showed');
  try {
    const chips = card.querySelector<HTMLElement>('.nf-traits');
    const how = card.querySelector<HTMLElement>('.nf-how');
    const tell = card.querySelector<HTMLElement>('.nf-tell');
    if (!chips || !how?.lastChild || !tell?.lastChild) throw new Error('peelTextFit: the new-foot card has no chips, how-to or tell');
    const lh = parseFloat(getComputedStyle(how).lineHeight);
    for (const f of FEET) {
      chips.replaceChildren(...f.traits.filter((t) => t !== Trait.Tiny).slice(0, 3).map((t) => h('span', { class: 'chip' }, TRAIT_INFO[t])));
      const right = card.getBoundingClientRect().right;
      if ([...chips.children].some((c) => c.getBoundingClientRect().right > right + 1)) out.push({ where: 'new-foot card chips', id: f.id, lines: 1 });
      // (only what the traits write: a hand-written howTo or tell is the foot's own)
      for (const [line, own, el] of [[howToFor(f), f.howTo, how], [tellFor(f), f.tell, tell]] as const) {
        if (!line || own) continue;
        el.lastChild!.textContent = line;
        const lines = Math.round(el.offsetHeight / lh);
        if (lines > NEW_FOOT_LINES) out.push({ where: `new-foot card ${el === how ? 'how to beat it' : 'tell'}`, id: f.id, lines });
      }
    }
  } finally {
    card.remove();
  }
  return out;
}

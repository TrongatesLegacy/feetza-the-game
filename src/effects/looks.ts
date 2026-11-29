// Looks (docs/effects-plan.md, "Looks"): how an item's actions show. Looks are never inside actions or effects:
//
// - each action kind has a default look in the view (Damage a hit flash in the item's colour, Stun stars, Freeze ice,
//   Burn flames, Mark a reticle, Chain lightning, Shield a glow…: src/game/abilityFx.ts);
// - the item has a `look`, a theme its actions' looks pick up: Look.Burst(Colour.Red) is its colour and its style (the
//   element its hits show, and its meter ability's big moment);
// - Look.For(Action.X, look) gives one kind of action a look of its own (a pizza's quip after its slow: Look.For(
//   Action.Slow, Look.Sticky)); Look.All(…) puts several together.
//
// What changes gameplay stays in the action (the thrown prop, its flight); what only changes the look goes here.

import type { ActionKindId } from './actions';

/** The look styles (each an element: the marks on the feet it hits, its sound, its meter ability's big moment). */
export type Vfx = 'burst' | 'frost' | 'fire' | 'zap' | 'rain' | 'heal' | 'gold' | 'ink' | 'wind' | 'slam';

/** A style in a colour. */
export interface StyleLook {
  style: Vfx;
  colour: number;
}
/** What one kind of action shows: a style, or one of the perk kit's named looks (src/data/perkVocab.ts Look). */
export type KindLook = StyleLook | { moment: string };

/** An item's look: its theme (style and colour), and any kind of action's own. */
export interface LookData {
  style?: Vfx;
  colour?: number;
  per?: Partial<Record<ActionKindId, KindLook>>;
}

const style =
  (s: Vfx) =>
  (colour: number): LookData & StyleLook => ({ style: s, colour });

/** The style makers (the theme), Look.For and Look.All. src/data/perkVocab.ts adds the perk kit's named looks. */
export const LookStyle = {
  Burst: style('burst'),
  Frost: style('frost'),
  Fire: style('fire'),
  Zap: style('zap'),
  Rain: style('rain'),
  Heal: style('heal'),
  Gold: style('gold'),
  Ink: style('ink'),
  Wind: style('wind'),
  Slam: style('slam'),
  /** One kind of action's own look (named by its maker: Look.For(Action.Slow, Look.Sticky)). */
  For: (maker: { readonly kind: ActionKindId }, look: StyleLook | string): LookData => ({ per: { [maker.kind]: typeof look === 'string' ? { moment: look } : { style: look.style, colour: look.colour } } }),
  /** Several looks together: the theme from the first that has one, each kind's own from any. */
  All: (...looks: [LookData, ...LookData[]]): LookData => {
    const out: LookData = {};
    for (const l of looks) {
      if (l.style !== undefined && out.style === undefined) {
        out.style = l.style;
        out.colour = l.colour;
      }
      if (l.per) out.per = { ...out.per, ...l.per };
    }
    return out;
  },
} as const;

/** The style and colour an action of this kind shows with (its own, or the item's theme). */
export function styleFor(look: LookData | undefined, kind: ActionKindId, fallback: StyleLook): StyleLook {
  const own = look?.per?.[kind];
  if (own && 'style' in own) return own;
  return { style: look?.style ?? fallback.style, colour: look?.colour ?? fallback.colour };
}

/** The perk kit's named look an action of this kind plays after it (a quip, the pizza's moment), if the item gives it one. */
export function momentFor(look: LookData | undefined, kind: ActionKindId): string | undefined {
  const own = look?.per?.[kind];
  return own && 'moment' in own ? own.moment : undefined;
}

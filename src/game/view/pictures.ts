// The picture behind a piece of plain state the core hands a view (docs/core-split-plan.md, stage 4). In the game every
// FootState is a Foot and every PizzaState a Pizza (the state with its view: src/game/Foot.ts, src/game/Pizza.ts), so a
// view that's told about a foot or a pizza by the core's rules (a Legendary's Look) reaches its picture through these,
// in plain sight. The rules themselves never do.

import type { FootState } from '../../core/foot';
import type { PizzaState } from '../../core/pizza';
import type { HeroKit } from '../../core/heroKit';
import type { HeroKitView } from '../heroView';
import type { Foot } from '../Foot';
import type { Pizza } from '../Pizza';

/** A foot's picture (its root, flashes, art metrics). */
export const footPic = (f: FootState): Foot => f as Foot;
/** A pizza's picture (its moment, its labels). */
export const pizzaPic = (p: PizzaState): Pizza => p as Pizza;
/** Feet's pictures, a list of them (no copy: every one is a Foot). */
export const footPics = <L extends readonly FootState[]>(list: L): readonly Foot[] => list as readonly FootState[] as readonly Foot[];
/** Pizzas' pictures, a list of them (no copy: every one is a Pizza). */
export const pizzaPics = (list: readonly PizzaState[]): Pizza[] => list as Pizza[];
/** The hero kit's view (its shared moments, layers and helpers): what the acts' hero moves (src/game/acts/variants.ts,
 *  gotham.ts, leonidas.ts) still draw with inline until stage 6 splits them (docs/core-split-plan.md). In the game
 *  every kit's look is a HeroKitView. */
export const heroPic = (k: HeroKit): HeroKitView => k.look as HeroKitView;

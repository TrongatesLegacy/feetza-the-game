// A fight's beats (docs/core-split-plan.md, "The bosses: the hardest part"): the fight's timeline (src/core/bosses/)
// names each moment as it happens (a wind-up, a landing, a prop cleared) with the numbers its look needs, and its view
// (src/game/view/bosses/) plays the choreography for it: squash and stretch, the impact word, rings, shakes, the
// camera, the music cue. The core never draws; the view never changes the state.
//
// Each fight declares its beats as a union (`{ beat: 'land'; f: F; at: number } | …`), generic on the foot and pizza
// so its view gets the feet and pizzas it drew (the scene's are src/game/Foot.ts and Pizza.ts), and tells them with
// `g.look.boss(fight, beat)`.

import type { FootState } from '../foot';
import type { PizzaState } from '../pizza';
import type { Game } from '../game';

/** One beat of a fight: its name, and whatever its look reads. */
export interface BossBeat {
  readonly beat: string;
}

/** The game as a fight in the core sees it (the scene's `Game<Foot, Pizza>` is one). */
export type FightGame = Game<FootState, PizzaState>;

/** A view's choreography for one fight's beats: a player for every beat it names. `V` is what the view draws with. */
export type Choreo<B extends BossBeat, V> = { [K in B['beat']]: (e: Extract<B, { beat: K }>, v: V) => void };

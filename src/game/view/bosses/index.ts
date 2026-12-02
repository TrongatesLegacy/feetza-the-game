// The fights' choreography (docs/core-split-plan.md, stage 6): each fight in the core tells its beats
// (src/core/bosses/beats.ts) and its view file here plays them. The scene hands every beat to `BossViews.play`, with
// itself as what the views draw with (the Arena: its layers, effects, words and sounds). Anything else in the view
// that reacts to a fight (a live backdrop: the Trattoria's oven flaring at a tray's clang) listens with `on`, never to
// the scene's own events.
//
// The scene's game is a `Game<Foot, Pizza>`: the feet and pizzas in its beats are the ones it drew, so the views get
// them with their pictures.

import type { BossBeat, Choreo } from '../../../core/bosses/beats';
import type { Arena } from '../../arena';
import { kitChoreo } from './kit';

type Player = (e: BossBeat, v: Arena) => void;
type Listener = (e: BossBeat) => void;

/** Every fight's choreography, by the fight's name (its boss id, or 'kit' for the shared kit). */
const CHOREO: Record<string, Record<string, Player>> = {};

/** Add a fight's choreography (each view file registers its own as it loads). */
export function choreo<B extends BossBeat>(fight: string, c: Choreo<B, Arena>): void {
  CHOREO[fight] = c as unknown as Record<string, Player>;
}

choreo('kit', kitChoreo);

export class BossViews {
  private readonly v: Arena;
  private listeners = new Map<string, Set<Listener>>();

  constructor(v: Arena) {
    this.v = v;
  }

  /** A fight's beat: its choreography plays it, then anything listening hears it. */
  play(fight: string, e: BossBeat): void {
    const c = CHOREO[fight];
    const p = c?.[e.beat];
    if (p) p(e, this.v);
    else console.error(`[bosses] no choreography for ${fight}'s ${e.beat}`);
    const ls = this.listeners.get(`${fight}:${e.beat}`);
    if (ls) for (const l of [...ls]) l(e);
  }

  /** Hear a fight's beat (a live backdrop reacting to it); the returned function stops listening. */
  on<B extends BossBeat>(fight: string, beat: B['beat'], fn: (e: B) => void): () => void {
    const key = `${fight}:${beat}`;
    let set = this.listeners.get(key);
    if (!set) this.listeners.set(key, (set = new Set()));
    const l = fn as Listener;
    set.add(l);
    return () => set.delete(l);
  }
}

// Everything the peel can hit besides the feet (docs/core-split-plan.md, "The target": clickables.ts): boss props and
// wave events, each with its hit shape in the table's coordinates. Its place is state (stage 3: a picture is drawn
// from it, never read by the hit).

export interface Clickable {
  x: number;
  y: number;
  r: number;
  /** Called when a smack lands on it. */
  hit(): void;
  /** Smacks prefer this over a foot at the same distance. */
  priority?: number;
  /** A custom hit shape (e.g. a tall beam) instead of the x/y/r circle. */
  contains?(x: number, y: number): boolean;
  alive(): boolean;
  /** A wave event (a flyer or chest): it stays clickable for a moment after the wave ends. */
  event?: boolean;
  /** A name for the dev smack log (src/game/smackLog.ts). */
  label?: string;
}

/** A target's name for the dev smack log (src/game/smackLog.ts). */
export function labelOf(c: Clickable): string {
  const l = c.label;
  if (l) return l;
  // unlabelled: the first words of its hit handler are usually telling (a quip, a sound name)
  const src = String(c.hit);
  const m = src.match(/'([A-Z][A-Z !]{3,})'|sfx_[a-z_]+/);
  return m ? m[0].replace(/'/g, '') : 'target';
}

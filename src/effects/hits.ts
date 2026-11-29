// A hit that does no damage of its own (a lasso, a net: only its riders), where a Unit.Mult would go: Hit.None.
// Its own module so the props' flights (src/effects/props.ts) and the actions can both name it.

export type NoHit = 0 & { readonly __noHit: true };
export const HitNone = 0 as NoHit;

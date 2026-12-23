// The cards whose loops still pause (Tron: "all toppings animations should be seemlessly looping no pause"): the
// animation audit of 2026-12-22 measured them (scratchpad loopaudit/audit.md), and the loop audit (`npm run cardloop --
// sheet:loops --once`, src/devCardLoop.ts) measures every moving card's longest near-still run each time: under 0.2 %
// of its pixels changing from one 1/30 s frame to the next, for 0.3 s or more, is a pause. A card on this list only
// warns; one that pauses and isn't on it fails the audit, so no new card ships with a pause. Each entry is the run the
// audit measured (s). As the retrofit batches give each card its ambient (src/art/scene/rare.ts: rareLive's `ambient`),
// take it off: the loop audit says when a card on the list no longer pauses. The list only shrinks.
//
// A Rare with no ambient also fails `npm run check` (the content check: cardArtProblems, src/game/cardArt.ts) unless
// it's here: rareLive puts it at rest between its beats, frozen there by design, so that's known without measuring.

export const PAUSE_ALLOWED: Readonly<Record<string, number>> = {
  freerefill: 3.4, // rare
};

// The cards whose loops snap (the snap check, 2026-12-23: the loop audit, src/devCardLoop.ts, looks at every frame of a
// card's loop against the frames either side of it, and a big share of the picture going dark in one frame where they
// hardly change is a snap: a light switched off, a cloud or a glow cut out, a reset). The final animation review found
// Wood-Fired's lanterns doing it; measuring every card on main found these too. Each entry is the moment it measured (s
// into the loop). A card on this list only warns; one that snaps and isn't on it fails the audit. Fix each by easing
// it out (a fade over a few frames), or, if the cut is the point (a power cut), declare it as a beat (CardHooks.beats)
// and take it off. The list only shrinks.
export const SNAP_ALLOWED: Readonly<Record<string, number>> = {
  allin: 4.57, // the splash cloud at the waterline cut out
  boomtown: 4.4, // the dust over the street cut out
  freeze: 5.37, // the screen's colour drained to grey in one frame (a freeze-frame: declare it if it's meant)
  frostgiant: 5.2, // the frost-mist over the ice cut out
  midas: 3.2, // the white flash cut straight back to the scene
  midascurse: 3.17, // the golden glow round the dandelion dimmed at once
  midnightoil: 1.5, // the lamp's flame and its glow put out in one frame
  overclock: 2.9, // the table's lights out at the TILT (a power cut: declare it if it's meant)
  rushorder: 0.83, // a puff of the launch smoke cut out
};

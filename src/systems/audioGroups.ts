// Which sounds load when (no imports: vite.config.ts packs them by these lists, src/systems/audio.ts loads them).
//
// - The title's sounds (TITLE_AUDIO) load before the splash: everything the splash, the title and the menu's screens
//   can play.
// - The rest of the core sounds load behind the splash (audio.coreReady: the menu's ways into a run wait for them).
// - Both are packed (vite.config.ts: audioPacks): each a file of the sounds' own MP3 files end to end, each decoded
//   on its own, so the samples played are the very ones the single files give.
// - Everything else loads on demand: boss moves a wave ahead (bossSfx), peel smacks by the look (src/game/smacks.ts),
//   hero sounds (heroSfx), music and ambience as they're asked for.

/** The original sfx all have one-word names (sfx_slap_1 has a digit); boss move sounds are sfx_<boss>_<move>. */
export function isCoreSfx(k: string): boolean {
  return !/^sfx_[a-z]+_[a-z]+$/.test(k) || k.startsWith('sfx_kit_');
}

/** The core sounds: every core sfx but the peel smacks (they load by the look), and the game-over music. */
export function isBootAudio(k: string): boolean {
  return (k.startsWith('sfx_') && isCoreSfx(k) && !k.startsWith('sfx_smack_')) || k === 'music_gameover';
}

/**
 * What the splash, the title and the menu can play, so they load before the splash. Keep it in step with the sounds
 * played outside a run: a core sound played before the rest are in is dropped (dev warns: audio.sfx).
 * - src/ui/ (buttons, the settings' test smack, dropdowns, the Pizzeria, the Peel Locker, the God Peel's reveal at
 *   the title, the legend and pizza deals), src/game/lokiSecret.ts;
 * - the title's demo foot (src/scenes/MenuScene.ts): the classic smack, its stomp and OUCH, and a guard foot's
 *   shield (src/game/guardShield.ts update: it drops, warns and snaps back up on the title too).
 */
export const TITLE_AUDIO: readonly string[] = [
  // buttons and screens
  'sfx_click',
  'sfx_hover',
  'sfx_levelup',
  'sfx_coin',
  'sfx_upgrade',
  'sfx_boing',
  'sfx_hold',
  'sfx_godreveal',
  'sfx_tierchime',
  'sfx_tierrise',
  'sfx_tiersting',
  'sfx_legendfanfare',
  'sfx_legendstamp',
  'sfx_legendreveal',
  'sfx_legendpuff',
  // the classic smack and the demo foot
  'sfx_slap_1',
  'sfx_slap_2',
  'sfx_slap_3',
  'sfx_crit',
  'sfx_squish',
  'sfx_ouch',
  // a guard foot's shield
  'sfx_guardwarn',
  'sfx_guarddrop',
  'sfx_guardraise',
  'sfx_guardcrack',
  'sfx_guardshatter',
  'sfx_whoosh',
  'sfx_shield',
];

/** The two boot packs' sounds, from the files there are (the audio manifest), each list sorted. */
export function bootAudio(files: readonly string[]): { title: string[]; core: string[] } {
  const boot = files.filter(isBootAudio).sort();
  const title = new Set(TITLE_AUDIO);
  return { title: boot.filter((k) => title.has(k)), core: boot.filter((k) => !title.has(k)) };
}

import Phaser from 'phaser';
import { FEET } from '../data/feet';
import { BOSS_MINION, WAVES_PER_STAGE } from '../data/stages';
import { artQuiet, bootPrefetch, generateAll, loadPropSprites, loadTitleRoom, prefetchLockerThumbs, prefetchTitleRoom, warmLaterArt } from '../game/assets';
import { bossFor, isMiniWave, miniFor } from '../game/Run';
import { asSavedRun } from '../game/nemesis';
import { abilityPeel, equippedPeel, peelPlaces, wornSkin } from '../game/peels';
import { allPlaces, loadAhead, loadPlaces, loadScenes } from '../game/sceneLoad';
import { loadCardScenes } from '../game/cardScenes';
import { registerServiceWorker } from '../game/serviceWorker';
import { loadGameScene } from './gameSceneLoad';
import { save } from '../systems/save';
import { peekDemoFoot, peekMenuLineup } from './MenuScene';
import { BOOT_AUDIO, TITLE_PACK, audio } from '../systems/audio';
import audioPacks from 'virtual:audio-packs';
import { ui } from '../ui/ui';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload(): void {
    const bar = ui.loading();
    this.registry.set('loadingBar', bar);
    this.load.on(Phaser.Loader.Events.PROGRESS, (p: number) => bar.set(p * 0.35, 'Tuning the jukebox…'));
    // the title's sounds, one pack (src/systems/audioGroups.ts: what the splash, the title and the menu play; the rest
    // of the core sounds come behind the splash: audio.loadCore). Without Web Audio, every core sound one by one
    if ((this.sound as Partial<Phaser.Sound.WebAudioSoundManager>).context) {
      this.load.binary(TITLE_PACK, audioPacks.title.file);
      this.load.on(Phaser.Loader.Events.FILE_PROGRESS, (f: Phaser.Loader.File, p: number) => f.key === TITLE_PACK && bar.set(p * 0.35, 'Tuning the jukebox…'));
    } else for (const key of BOOT_AUDIO) this.load.audio(key, `audio/${key}.mp3`);
    // the title's art from the packs, fetched alongside the sounds (generateAll decodes it)
    bootPrefetch([peekDemoFoot()], peekMenuLineup());
  }

  async create(): Promise<void> {
    const bar = this.registry.get('loadingBar') as ReturnType<typeof ui.loading>;
    // (the sounds are in: the title's room starts coming down, quietly, while the title's art is decoded. A Pizza
    // Legend's table is the First Pizzeria's: theirs comes behind the splash)
    if (!save.legend) prefetchTitleRoom();
    audio.init(this.game);
    // (decoded while the fonts load; any that don't come, the pack failed, load one by one)
    const sounds = audio.unpack('title', (this.cache.binary.get(TITLE_PACK) as ArrayBuffer | undefined) ?? null).then(async (failed) => {
      this.cache.binary.remove(TITLE_PACK);
      if (failed.length && audio.context()) await Promise.all(failed.map((k) => audio.ensure(this, k)));
    });
    try {
      await Promise.race([
        Promise.all([document.fonts.load('40px "Lilita One"'), document.fonts.load('600 20px "Fredoka"'), document.fonts.load('400 20px "Fredoka"')]),
        new Promise((r) => setTimeout(r, 2500)),
      ]);
    } catch {
      /* fonts are a nicety */
    }
    await sounds;
    // the title screen's art (its demo foot and pizzas among it). The first stage's feet and the pizzas you own are
    // drawn from here on in idle time (a run's later feet are warmed as it goes: GameScene.warmFeet)
    // and the scenes the menu shows that boot's code doesn't hold (src/game/sceneLoad.ts): a Pizza Legend's table (the
    // First Pizzeria's), the equipped peel's window (a place's or an act's)
    const peels = [equippedPeel().id, wornSkin()?.id ?? ''];
    await Promise.all([
      generateAll(this, (p, label) => bar.set(0.35 + p * 0.65, label), [peekDemoFoot()], peekMenuLineup()),
      loadScenes(save.legend ? ['firstpizzeria'] : []),
      loadPlaces(peels.flatMap(peelPlaces)),
    ]);
    bar.done();
    // the rest of the core sounds (a run's, one pack, ~2 MB) start now, alongside the room's last part: the menu's ways
    // into a run wait for them (audio.coreReady). Started with the rest behind the splash, a first run straight
    // through waited ~2 s longer for them, for the menu up ~0.2 s sooner
    void audio.loadCore();
    // and behind the splash, first: the title's room, live (its frames from the packs, ~1.1 MB). The splash doesn't
    // show it; a tap waits for it. Everything else behind the splash starts once it's in, so it shares the line only
    // with the core sounds: the menu is up sooner than when the splash used to wait for it. (A Pizza Legend's table
    // is the First Pizzeria's: their tap doesn't wait, and the room, for their first run, comes after the rest: a new
    // run waits for it)
    if (save.legend) {
      ui.splash(() => this.scene.start('Menu'));
      this.behindSplash();
      void loadTitleRoom(this);
      return;
    }
    const room = loadTitleRoom(this);
    ui.splash(() => this.scene.start('Menu'), room);
    void room.then(() => this.behindSplash());
  }

  /** What loads behind the splash once the title's room is in. */
  private behindSplash(): void {
    // the run's code, the topping cards' code and the props only a run shows (the menu's ways into a run and the
    // Pizzeria wait for them), and the menu music (it fades in when it comes)
    void loadGameScene(this.game).catch(() => {});
    void loadCardScenes();
    void loadPropSprites();
    // (a saved run's stage: CONTINUE waits for it. A new run's first stage is the Trattoria's, in boot's code)
    const run = save.run;
    if (run) void asSavedRun({ peel: abilityPeel(run.peel).id, endlessPlus: run.endlessPlus }, () => loadAhead(run.wave));
    // (and once the cards' code is in, every place's window, ~0.45 MB with their scenes: the Peel Locker's place and
    // act peels draw at once, as they did with every scene in boot's code)
    void loadCardScenes().then(() => loadPlaces(allPlaces()));
    audio.background('music_menu');
    const boss = bossFor(WAVES_PER_STAGE);
    const stage1 = [...FEET.filter((f) => !f.boss && !f.mini && f.weight > 0 && f.minWave <= WAVES_PER_STAGE).map((f) => f.id), boss, ...(BOSS_MINION[boss] ? [BOSS_MINION[boss]] : [])];
    for (let w = 1; w <= WAVES_PER_STAGE; w++) if (isMiniWave(w)) stage1.push(miniFor(w));
    warmLaterArt(stage1, save.unlockedPizzas);
    // and once a run's needs are in (its code, the cards' code, the props, the core sounds) and the line has gone
    // quiet (the warmer idle, nothing fetched for 2 s: the menu's stage-1 art in, or a run started at once, its first
    // wave's; 45 s at most), in idle time: the Peel Locker's thumbnails (~5 MB), and the service worker (a build's: its
    // install fetches the code not loaded yet, ~0.7 MB on a first visit)
    const runNeeds = Promise.all([loadGameScene(this.game).catch(() => {}), loadCardScenes(), loadPropSprites(), audio.coreReady()]);
    void runNeeds
      .then(() => artQuiet())
      .then(() => {
        prefetchLockerThumbs();
        registerServiceWorker();
      })
      .catch(() => {});
  }
}

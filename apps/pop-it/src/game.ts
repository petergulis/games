import Phaser from "phaser";
import { loadState, gameAudio, type Lang } from "@games/shared";
import { PlayScene, type PlayHooks } from "./scenes/PlayScene";

export type StartOptions = {
  parent: HTMLElement;
  onHome: () => void;
  getLang?: () => Lang;
};

export function startPopIt(options: StartOptions): Phaser.Game {
  const saved = loadState();
  gameAudio.setEnabled(saved.sound);

  const hooks: PlayHooks = {
    onHome: options.onHome,
    getLang: options.getLang ?? (() => loadState().lang),
  };

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: options.parent,
    backgroundColor: "#FFF6E8",
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: 390,
      height: 844,
    },
    scene: [],
    input: {
      activePointers: 2,
    },
    banner: false,
  });

  game.scene.add("play", PlayScene, true, hooks);
  return game;
}

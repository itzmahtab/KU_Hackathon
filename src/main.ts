import Phaser from 'phaser';
// Side-effect import: registers every entity type used by level JSON.
import '@/content';

import { GAME } from '@/config/game';
import { TUNING } from '@/config/physics';
import { BootScene, PreloadScene, TitleScene } from '@/scenes/BootScene';
import { EndingScene } from '@/scenes/EndingScene';
import { HelpScene } from '@/scenes/HelpScene';
import { IntroScene } from '@/scenes/IntroScene';
import { GameScene } from '@/scenes/GameScene';
import { HudScene } from '@/scenes/HudScene';
import { LevelSelectScene } from '@/scenes/LevelSelectScene';
import { PauseScene } from '@/scenes/PauseScene';
import { ResultScene } from '@/scenes/ResultScene';
import { installDisplayToggles } from '@/ui/Display';
import { probeAi } from '@/ai/oracle';

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME.WIDTH,
  height: GAME.HEIGHT,
  backgroundColor: '#0d1117',
  pixelArt: true,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  input: {
    keyboard: {
      // Keys whose browser default (scrolling the page) Phaser should block.
      // Arrows, Space, W/A/S/D and Z.
      capture: [37, 38, 39, 40, 32, 87, 65, 83, 68, 90],
    },
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: TUNING.gravity },
      // Resolve horizontal overlaps first. Normal-size Bit is a little taller
      // than one tile, so with the default (vertical first) a jump while
      // pressing into a wall corner was cancelled by the tile above.
      forceX: true,
      // Flip this to true to see every collision body. Very useful.
      debug: false,
    },
  },
  scene: [
    BootScene,
    PreloadScene,
    TitleScene,
    LevelSelectScene,
    GameScene,
    HudScene,
    PauseScene,
    ResultScene,
    EndingScene,
    HelpScene,
    IntroScene,
  ],
};

const game = new Phaser.Game(config);

// Hosted builds: switch ORACLE online if the host's AI proxy has a key.
void probeAi();

declare global {
  interface Window {
    /** Exposed for Playwright and for poking at the game in devtools. */
    __DECODIFY__?: Phaser.Game;
  }
}

window.__DECODIFY__ = game;
installDisplayToggles();

export default game;

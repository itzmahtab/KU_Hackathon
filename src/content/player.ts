import { Ball } from '@/entities/Ball';
import type { UpgradeId } from '@/systems/Upgrades';
import type { GameScene } from '@/scenes/GameScene';

/**
 * ┌──────────────────────────────────────────────────────────────────┐
 * │  YOUR CHARACTER LIVES HERE                                       │
 * └──────────────────────────────────────────────────────────────────┘
 *
 * The hero sheet is 8 frames of 32×32 in this order:
 *
 *   0 idle | 1 2 3 4 run | 5 jump | 6 fall | 7 hurt
 *
 * To use your own art:
 *   1. draw/save a PNG with that exact layout (256×32)
 *   2. load it in PreloadScene:  this.load.spritesheet('my-hero', 'assets/hero.png', { frameWidth: 32, frameHeight: 32 })
 *   3. set `texture: 'my-hero'` below
 *
 * To change abilities, subclass Player and return it from `createPlayer`.
 * docs/EXTENDING.md walks through both.
 */
export interface PlayerSpec {
  texture: string;
  body: { width: number; height: number; offsetX: number; offsetY: number };
  anims: {
    idle: number[];
    run: number[];
    jump: number[];
    fall: number[];
    hurt: number[];
  };
  runFrameRate: number;
}

/**
 * Decodify: Corrupted Signal. The hero is Bit, a data ball (src/entities/Ball.ts).
 * Its sheet is 3 frames of 64×64: 0 normal, 1 charging, 2 hurt. The starter's
 * running hero art is still generated (texture "hero") if you want it back.
 */
export const PLAYER_SPEC: PlayerSpec = {
  texture: 'bit',
  body: { width: 56, height: 56, offsetX: 4, offsetY: 4 },
  anims: {
    idle: [0],
    run: [0],
    jump: [0],
    fall: [0],
    hurt: [2],
  },
  runFrameRate: 6,
};

/** Bit gets the abilities unlocked so far. */
export function createPlayer(
  scene: GameScene,
  x: number,
  y: number,
  upgrades: Set<UpgradeId> = new Set(),
): Ball {
  return new Ball(scene, x, y, PLAYER_SPEC, upgrades);
}

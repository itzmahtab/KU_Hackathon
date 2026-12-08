import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import { joinTriggers, type Trigger } from '@/entities/Trigger';
import type { Ball } from '@/entities/Ball';
import type { GameScene } from '@/scenes/GameScene';
import type { BallSize } from '@/types';

const LOOK: Record<BallSize, { texture: string; tint: number }> = {
  small: { texture: TEX.padSmall, tint: 0x7ef2d0 },
  normal: { texture: TEX.padNormal, tint: 0xdbe7ff },
  big: { texture: TEX.padBig, tint: 0xffb347 },
};

export function isBallSize(value: unknown): value is BallSize {
  return value === 'small' || value === 'normal' || value === 'big';
}

/** A floor pad that compresses or decompresses Bit, no upgrade needed. */
export class SizePad extends Phaser.Physics.Arcade.Image implements Trigger {
  declare body: Phaser.Physics.Arcade.Body;

  readonly to: BallSize;

  constructor(scene: GameScene, x: number, y: number, to: BallSize) {
    super(scene, x, y + GAME.TILE_SIZE / 2 - 8, LOOK[to].texture);
    this.to = to;
    this.setTint(LOOK[to].tint).setDepth(DEPTH.items);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    joinTriggers(this, scene.groups.triggers);
    this.body.setSize(26, 14);
    this.body.setOffset(3, 0);
  }

  onPlayer(player: Ball, _time: number): void {
    player.requestSize(this.to);
  }
}

import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import { joinTriggers, type Trigger } from '@/entities/Trigger';
import { gameState } from '@/systems/GameState';
import type { Ball } from '@/entities/Ball';
import type { GameScene } from '@/scenes/GameScene';

/** An antenna. Touch it and a death sends you back here (still costs a heart). */
export class Checkpoint extends Phaser.Physics.Arcade.Sprite implements Trigger {
  declare body: Phaser.Physics.Arcade.Body;

  private reached: boolean;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y + GAME.TILE_SIZE / 2, TEX.checkpoint, 0);
    this.setOrigin(0.5, 1).setDepth(DEPTH.items);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    joinTriggers(this, scene.groups.triggers);
    this.body.setSize(28, 48);

    const cp = gameState.checkpoint;
    this.reached =
      cp !== undefined && cp.levelId === gameState.currentLevelId && Math.abs(cp.x - x) < 4;
    if (this.reached) this.setFrame(1);
  }

  onPlayer(_player: Ball, _time: number): void {
    if (this.reached) return;
    this.reached = true;
    this.setFrame(1);
    (this.scene as GameScene).reachCheckpoint(this.x, this.y - 30);
  }
}

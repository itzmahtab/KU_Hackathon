import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import { joinTriggers, type Trigger } from '@/entities/Trigger';
import type { Ball } from '@/entities/Ball';
import type { GameScene } from '@/scenes/GameScene';

/** A floor shockwave from the boss's crash. Jump or dash over it. */
export class Shockwave extends Phaser.Physics.Arcade.Sprite implements Trigger {
  declare body: Phaser.Physics.Arcade.Body;

  constructor(scene: GameScene, x: number, floorY: number, dir: number, speed: number) {
    super(scene, x, floorY - 14, TEX.shockwave);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    joinTriggers(this, scene.groups.triggers);
    this.body.setSize(30, 18);
    this.body.setOffset(5, 10);
    this.body.setVelocityX(dir * speed);
    this.setDepth(DEPTH.effects - 1).setFlipX(dir < 0);
    scene.time.delayedCall(4000, () => {
      if (this.active) this.destroy();
    });
  }

  onPlayer(_player: Ball, _time: number): void {
    (this.scene as GameScene).hurtPlayer(this.x);
  }

  override preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    this.setScale(1, 0.85 + 0.15 * Math.sin(time / 60));
    const width = (this.scene as GameScene).level.widthPx;
    if (this.x < 16 || this.x > width - 16) this.destroy();
  }
}

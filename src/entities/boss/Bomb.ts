import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import type { Ball } from '@/entities/Ball';
import type { GameScene } from '@/scenes/GameScene';

/** A glitch bomb dropped by The Corruptor. Falls, and pops on any surface. */
export class Bomb extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  private popped = false;

  constructor(scene: GameScene, x: number, y: number, vx = 0) {
    super(scene, x, y, TEX.bomb);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    scene.groups.projectiles.add(this);
    this.body.setSize(12, 12);
    this.body.setOffset(3, 4);
    this.body.setGravityY(-1100);
    this.body.setVelocity(vx, 40);
    this.setDepth(DEPTH.effects - 1);
  }

  onPlayer(_player: Ball, _time: number): void {
    if (this.popped) return;
    (this.scene as GameScene).hurtPlayer(this.x);
    this.pop();
  }

  pop(): void {
    if (this.popped) return;
    this.popped = true;
    (this.scene as GameScene).burstAt(this.x, this.y, 0xff3a5c, 8);
    this.destroy();
  }

  override preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    this.angle += delta * 0.3;
    if (this.y > (this.scene as GameScene).level.heightPx + 64) this.destroy();
  }
}

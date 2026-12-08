import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import { joinTriggers, type Trigger } from '@/entities/Trigger';
import { glow } from '@/ui/Fx';
import type { Ball } from '@/entities/Ball';
import type { GameScene } from '@/scenes/GameScene';

const SPEED = 115;
const TURN = 2.2;
const LIFE_MS = 5000;

/**
 * A homing glitch orb (phase 3). Slow and steerable-around: it turns toward
 * Bit gradually, then fizzles out after 5 s.
 */
export class Orb extends Phaser.Physics.Arcade.Sprite implements Trigger {
  declare body: Phaser.Physics.Arcade.Body;

  private born: number;
  private angleNow: number;

  constructor(scene: GameScene, x: number, y: number, startAngle: number) {
    super(scene, x, y, TEX.particle);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    joinTriggers(this, scene.groups.triggers);
    this.setScale(2.6)
      .setTint(0xff3af2)
      .setDepth(DEPTH.effects - 1);
    this.body.setCircle(3, 1, 1);
    glow(this, 0xff3af2, 4);
    this.born = scene.time.now;
    this.angleNow = startAngle;
  }

  onPlayer(_player: Ball, _time: number): void {
    const scene = this.scene as GameScene;
    scene.hurtPlayer(this.x);
    scene.burstAt(this.x, this.y, 0xff3af2, 8);
    this.destroy();
  }

  override preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    const scene = this.scene as GameScene;
    if (time - this.born > LIFE_MS || !scene.player?.active) {
      scene.burstAt(this.x, this.y, 0xff3af2, 5);
      this.destroy();
      return;
    }
    const target = Phaser.Math.Angle.Between(this.x, this.y, scene.player.x, scene.player.y);
    this.angleNow = Phaser.Math.Angle.RotateTo(this.angleNow, target, (TURN * delta) / 1000);
    this.body.setVelocity(Math.cos(this.angleNow) * SPEED, Math.sin(this.angleNow) * SPEED);
    this.setScale(2.6 + 0.4 * Math.sin(time / 80));
  }
}

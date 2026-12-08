import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { joinTriggers, type Trigger } from '@/entities/Trigger';
import { sfx } from '@/systems/Sfx';
import type { Ball } from '@/entities/Ball';
import type { GameScene } from '@/scenes/GameScene';

const WARN_MS = 900;
const FIRE_MS = 420;
const WIDTH = 34;

/**
 * A laser strike from The Corruptor, aimed where Bit was standing.
 * A thin flickering line warns for 0.9 s, then the beam fires for 0.4 s.
 * Only the firing beam hurts.
 */
export class Laser extends Phaser.GameObjects.Zone implements Trigger {
  declare body: Phaser.Physics.Arcade.Body;

  private firing = false;
  private gfx: Phaser.GameObjects.Graphics;

  constructor(scene: GameScene, x: number, floorY: number) {
    super(scene, x, floorY / 2, WIDTH - 10, floorY);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    joinTriggers(this, scene.groups.triggers);
    this.body.setSize(WIDTH - 10, floorY);

    this.gfx = scene.add.graphics().setDepth(DEPTH.effects);
    const g = this.gfx;
    sfx.play('charge');

    // Warning: flickering guide line and a target mark on the floor.
    const warn = scene.time.addEvent({
      delay: 60,
      repeat: Math.floor(WARN_MS / 60),
      callback: () => {
        g.clear();
        if (Math.floor(scene.time.now / 60) % 2 === 0) {
          g.lineStyle(2, 0xff3a5c, 0.85);
          g.lineBetween(x, 0, x, floorY);
        }
        g.lineStyle(2, 0xff3a5c, 0.9);
        g.strokeCircle(x, floorY - 6, 12);
      },
    });

    scene.time.delayedCall(WARN_MS, () => {
      warn.remove(false);
      if (!this.active) return;
      this.firing = true;
      sfx.play('boss-hit');
      scene.cameras.main.shake(140, 0.006);
      g.clear();
      g.fillStyle(0xff3a5c, 0.55);
      g.fillRect(x - WIDTH / 2 - 6, 0, WIDTH + 12, floorY);
      g.fillStyle(0xffd0d6, 0.95);
      g.fillRect(x - WIDTH / 4, 0, WIDTH / 2, floorY);
      scene.burstAt(x, floorY - 6, 0xff3a5c, 10);
      scene.tweens.add({ targets: g, alpha: 0, delay: FIRE_MS - 150, duration: 150 });
    });
    scene.time.delayedCall(WARN_MS + FIRE_MS, () => {
      if (this.active) this.destroy();
    });
    this.once('destroy', () => {
      warn.remove(false);
      g.destroy();
    });
  }

  onPlayer(_player: Ball, _time: number): void {
    if (this.firing) (this.scene as GameScene).hurtPlayer(this.x);
  }
}

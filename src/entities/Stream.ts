import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { joinTriggers, type Trigger } from '@/entities/Trigger';
import type { Ball } from '@/entities/Ball';
import type { GameScene } from '@/scenes/GameScene';

/**
 * A data stream. Inside it, big Bit floats up, normal Bit drifts down
 * slowly, and small Bit sinks fast.
 *
 * Placed by its top-left tile; `w` and `h` are in tiles.
 */
export class Stream extends Phaser.GameObjects.Zone implements Trigger {
  declare body: Phaser.Physics.Arcade.Body;

  constructor(scene: GameScene, left: number, top: number, w: number, h: number) {
    const width = Math.max(1, w) * GAME.TILE_SIZE;
    const height = Math.max(1, h) * GAME.TILE_SIZE;
    super(scene, left + width / 2, top + height / 2, width, height);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    joinTriggers(this, scene.groups.triggers);
    this.body.setSize(width, height);

    const g = scene.add.graphics().setDepth(DEPTH.hazards - 1);
    g.fillStyle(0x7ef2ff, 0.13);
    g.fillRect(left, top, width, height);
    g.lineStyle(2, 0x7ef2ff, 0.35);
    g.lineBetween(left, top, left, top + height);
    g.lineBetween(left + width, top, left + width, top + height);

    // Rising bits so the stream reads as moving data.
    const bits: Phaser.GameObjects.Rectangle[] = [];
    const count = Math.ceil((w * h) / 3);
    for (let i = 0; i < count; i++) {
      const bx = left + 6 + ((i * 37) % Math.max(1, width - 12));
      const bit = scene.add
        .rectangle(bx, top + height - 4, 3, 7, 0xc9fbff, 0.6)
        .setDepth(DEPTH.hazards - 1);
      bits.push(bit);
      scene.tweens.add({
        targets: bit,
        y: top + 4,
        alpha: 0.1,
        duration: 1400 + (i % 5) * 300,
        delay: (i * 173) % 1200,
        repeat: -1,
      });
    }
    this.once('destroy', () => {
      g.destroy();
      bits.forEach((bit) => bit.destroy());
    });
  }

  onPlayer(player: Ball, time: number): void {
    // Only when Bit's centre is inside. Brushing the edge (for example while
    // falling past it next to a wall) used to switch gravity off and made Bit
    // look stuck to the wall.
    const left = this.x - this.width / 2;
    const right = this.x + this.width / 2;
    if (player.x < left || player.x > right) return;
    player.enterStream(time);
  }
}

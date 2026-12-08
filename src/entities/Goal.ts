import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';
import { glow } from '@/ui/Fx';

/**
 * The Cipher Gate (level exit). Its origin is at the bottom so it always
 * stands on the floor of the tile it was placed in.
 *
 * With `"locked": true` in level JSON it stays shut until every Data Ring is
 * collected (or, in the boss arena, until The Corruptor is defeated).
 */
export class Goal extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  locked = false;
  private lockIcon?: Phaser.GameObjects.Image;
  private label?: Phaser.GameObjects.Text;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.goal);
    this.setOrigin(0.5, 1);
    this.y = y + GAME.TILE_SIZE / 2;
    this.setDepth(DEPTH.items);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);

    scene.tweens.add({
      targets: this,
      scaleX: 1.04,
      duration: 1200,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  /** Lock the gate and show why: "2/4" rings, or a custom text. */
  lock(text: string): void {
    this.locked = true;
    this.setTint(0x8a8f98);
    if (!this.lockIcon) {
      this.lockIcon = this.scene.add.image(this.x, this.y - 52, TEX.lock).setDepth(DEPTH.items + 1);
      this.label = this.scene.add
        .text(this.x, this.y - 108, '', {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          color: '#ffd166',
          backgroundColor: '#0b1220cc',
          padding: { x: 5, y: 3 },
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.items + 1);
      this.once('destroy', () => {
        this.lockIcon?.destroy();
        this.label?.destroy();
      });
    }
    this.label?.setText(text);
  }

  /** Open the gate with a little show. */
  unlock(): void {
    if (!this.locked) return;
    this.locked = false;
    this.clearTint();
    glow(this, 0x7ef2d0, 5);
    const icon = this.lockIcon;
    const label = this.label;
    this.lockIcon = undefined;
    this.label = undefined;
    label?.destroy();
    if (icon) {
      this.scene.tweens.add({
        targets: icon,
        y: icon.y - 40,
        alpha: 0,
        angle: 30,
        duration: 500,
        onComplete: () => icon.destroy(),
      });
    }
  }
}

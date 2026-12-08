import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import { joinTriggers, type Trigger } from '@/entities/Trigger';
import type { Ball } from '@/entities/Ball';
import type { GameScene } from '@/scenes/GameScene';
import { glow } from '@/ui/Fx';

/**
 * A Data Ring. Each one carries one letter of the level's code word; fly
 * through all of them to decode the word and open the Cipher Gate.
 */
export class Ring extends Phaser.Physics.Arcade.Image implements Trigger {
  declare body: Phaser.Physics.Arcade.Body;

  readonly index: number;
  readonly letter: string;
  private label: Phaser.GameObjects.Text;
  private collected = false;

  constructor(scene: GameScene, x: number, y: number, index: number, letter: string) {
    super(scene, x, y, TEX.ring);
    this.index = index;
    this.letter = letter.toUpperCase().slice(0, 1) || '?';
    scene.add.existing(this);
    scene.physics.add.existing(this);
    joinTriggers(this, scene.groups.triggers);
    this.body.setSize(30, 30);
    this.body.setOffset(5, 5);
    this.setDepth(DEPTH.items).setTint(0x7ef2d0);
    glow(this, 0x7ef2d0, 3);

    this.label = scene.add
      .text(x, y, this.letter, {
        fontFamily: GAME.MONO,
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#062234',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.items + 1);

    scene.tweens.add({
      targets: [this, this.label],
      y: y - 5,
      duration: 900,
      delay: index * 120,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    scene.tweens.add({ targets: this, angle: 360, duration: 4000, repeat: -1 });
    this.once('destroy', () => this.label.destroy());
  }

  onPlayer(_player: Ball, _time: number): void {
    if (this.collected) return;
    this.collected = true;
    this.body.enable = false;
    const scene = this.scene as GameScene;
    scene.collectRing(this);
    scene.tweens.killTweensOf([this, this.label]);
    scene.tweens.add({
      targets: this,
      scale: 2.2,
      alpha: 0,
      duration: 260,
      onComplete: () => this.destroy(),
    });
    scene.tweens.add({ targets: this.label, y: this.label.y - 30, alpha: 0, duration: 500 });
  }
}

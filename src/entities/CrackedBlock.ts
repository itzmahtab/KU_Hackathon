import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { resolveTheme } from '@/config/theme';
import { TEX } from '@/core/textures';
import { sfx } from '@/systems/Sfx';
import type { GameScene } from '@/scenes/GameScene';

/**
 * A cracked block: solid, until Bit lands on it with a Ground Slam (or as
 * big Bit falling fast). GameScene decides that in the collider's process
 * callback, so a slam carries on through stacked blocks.
 */
export class CrackedBlock extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.cracked);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    scene.groups.breakables.add(this);
    const retro = resolveTheme(scene.levelDef?.theme).retro;
    this.setTint(retro ? retro.oneway : 0xc9a27a).setDepth(DEPTH.tiles + 1);
  }

  shatter(): void {
    if (!this.body.enable) return;
    this.body.enable = false;
    const scene = this.scene as GameScene;
    sfx.play('stomp');
    scene.burstAt(this.x, this.y, this.tintTopLeft, 10);
    scene.tweens.add({
      targets: this,
      alpha: 0,
      scale: 0.4,
      angle: 40,
      duration: 220,
      onComplete: () => this.destroy(),
    });
  }
}

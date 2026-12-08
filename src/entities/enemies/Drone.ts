import { GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import type { GameScene } from '@/scenes/GameScene';

/**
 * A flying security drone. Glides along a path (`dx`, `dy` in tiles) and
 * ignores walls. Stomp or slam it.
 */
export class Drone extends Enemy {
  constructor(scene: GameScene, x: number, y: number, dx: number, dy: number, speed: number) {
    super(scene, x, y, TEX.drone, 0);
    // Join the group first: it resets gravity/immovable on add.
    scene.groups.enemies.add(this);
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setSize(22, 22);
    this.body.setOffset(5, 8);
    this.points = 150;
    this.play('drone-fly');

    const distX = dx * GAME.TILE_SIZE;
    const distY = dy * GAME.TILE_SIZE;
    const distance = Math.hypot(distX, distY);
    if (distance >= 1) {
      scene.tweens.add({
        targets: this,
        x: x + distX,
        y: y + distY,
        duration: (distance / Math.max(20, speed)) * 1000,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
        onYoyo: () => this.setFlipX(!this.flipX),
        onRepeat: () => this.setFlipX(!this.flipX),
      });
    }
  }

  protected tick(time: number): void {
    // A gentle hover on top of the path.
    this.body.setVelocity(0, 0);
    this.setAngle(Math.sin(time / 200) * 6);
  }

  override kill(): void {
    this.scene.tweens.killTweensOf(this);
    super.kill();
  }
}

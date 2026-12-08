import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { resolveTheme } from '@/config/theme';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * A block that glitches out of existence for a moment. In the boss arena it
 * stays solid until The Corruptor reaches phase 3; then it flickers (warning)
 * and vanishes for 2 s every 6 s. `always: true` makes it cycle from the start.
 */
export class GlitchBlock extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  private running = false;
  private timer?: Phaser.Time.TimerEvent;

  constructor(scene: GameScene, x: number, y: number, always: boolean, offsetMs: number) {
    super(scene, x, y, TEX.glitch);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    scene.groups.glitches.add(this);
    const retro = resolveTheme(scene.levelDef?.theme).retro;
    this.setTint(retro ? retro.oneway : 0xbcd0ff).setDepth(DEPTH.tiles + 1);

    const start = () => {
      if (this.running || !this.active) return;
      this.running = true;
      this.timer = scene.time.addEvent({
        delay: 6000,
        startAt: offsetMs % 6000,
        loop: true,
        callback: () => this.cycle(),
      });
    };
    if (always) start();
    const off = bus.on('boss:hp', ({ phase }) => {
      if (phase >= 3) start();
    });
    this.once('destroy', () => {
      off();
      this.timer?.remove(false);
    });
  }

  /** Come back, but never inside Bit: that would trap it. Retry shortly. */
  private restore(): void {
    if (!this.active) return;
    const player = (this.scene as GameScene).player;
    const pb = player?.body;
    const half = 16;
    const overlaps =
      pb &&
      pb.right > this.x - half &&
      pb.left < this.x + half &&
      pb.bottom > this.y - half &&
      pb.top < this.y + half;
    if (overlaps) {
      this.scene.time.delayedCall(150, () => this.restore());
      return;
    }
    this.body.enable = true;
    this.setAlpha(1);
  }

  private cycle(): void {
    if (!this.active) return;
    const scene = this.scene;
    scene.tweens.add({ targets: this, alpha: 0.35, duration: 90, yoyo: true, repeat: 4 });
    scene.time.delayedCall(900, () => {
      if (!this.active) return;
      this.body.enable = false;
      this.setAlpha(0.12);
      scene.time.delayedCall(2000, () => this.restore());
    });
  }
}

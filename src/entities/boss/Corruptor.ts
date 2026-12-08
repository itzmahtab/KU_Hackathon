import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { bossTaunt } from '@/ai/oracle';
import { joinTriggers, type Trigger } from '@/entities/Trigger';
import { Bomb } from '@/entities/boss/Bomb';
import { bossPhase } from '@/entities/boss/phase';
import { Shockwave } from '@/entities/boss/Shockwave';
import { gameState } from '@/systems/GameState';
import { sfx } from '@/systems/Sfx';
import type { Ball } from '@/entities/Ball';
import type { GameScene } from '@/scenes/GameScene';

type BossState = 'intro' | 'hover' | 'telegraph' | 'crash' | 'stunned' | 'rise' | 'dead';

/** Per-phase timings, ms. Later phases are faster and leave less time to hit. */
const PHASES = {
  1: { hover: 5200, bombEvery: 1500, stun: 2600, waves: 0, waveSpeed: 0 },
  2: { hover: 4600, bombEvery: 1150, stun: 2200, waves: 1, waveSpeed: 260 },
  3: { hover: 4000, bombEvery: 850, stun: 1800, waves: 2, waveSpeed: 330 },
} as const;

const FALLBACK_TAUNTS = [
  'Your code is spaghetti, little ball.',
  'I have rewritten better programs than you.',
  'Segmentation fault: YOU.',
];

/**
 * The Corruptor, the final boss. Three phases (9 HP by default):
 *
 *   hover → drop bombs → telegraph (shakes, flashes) → crash down → stunned
 *   with its core exposed → rise → hover…
 *
 * Bounce or slam onto the exposed core to damage it (a slam does 2).
 * Phase 2 adds floor shockwaves and two drones; phase 3 adds a second wave
 * and makes the arena's glitch blocks blink out.
 *
 * Fair by design: every attack is telegraphed, the core can be reached with
 * a plain bounce, each phase saves a checkpoint, and if it ever leaves the
 * arena it snaps back to the centre.
 */
export class Corruptor extends Phaser.Physics.Arcade.Sprite implements Trigger {
  declare body: Phaser.Physics.Arcade.Body;

  readonly maxHp: number;
  hp: number;
  private mode: BossState = 'intro';
  private stateAt = 0;
  private nextBombAt = 0;
  private hitCooldownUntil = 0;
  private readonly home: { x: number; y: number };
  private readonly crashY: number;
  private readonly minX: number;
  private readonly maxX: number;
  private core: Phaser.GameObjects.Image;
  private speech: Phaser.GameObjects.Text;

  constructor(scene: GameScene, x: number, y: number, maxHp: number) {
    super(scene, x, y, TEX.boss);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    joinTriggers(this, scene.groups.triggers);
    this.body.setSize(84, 66);
    this.body.setOffset(14, 13);
    this.setDepth(DEPTH.enemies);
    scene.boss = this;

    this.maxHp = maxHp;
    const saved = gameState.checkpoint?.bossHp;
    this.hp = saved !== undefined && saved > 0 ? Math.min(saved, maxHp) : maxHp;
    this.home = { x, y };
    const floor = scene.level.floorBelow(x, y + 60);
    this.crashY = floor - 40;
    this.minX = GAME.TILE_SIZE * 3;
    this.maxX = scene.level.widthPx - GAME.TILE_SIZE * 3;

    this.core = scene.add
      .image(x, y - 46, TEX.bossCore)
      .setDepth(DEPTH.enemies + 1)
      .setVisible(false);
    this.speech = scene.add
      .text(x, y - 80, '', {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        color: '#ffd0d6',
        backgroundColor: '#14040acc',
        padding: { x: 8, y: 5 },
        align: 'center',
        wordWrap: { width: 300 },
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.overlay - 1)
      .setAlpha(0);

    this.once('destroy', () => {
      this.core.destroy();
      this.speech.destroy();
    });

    this.stateAt = scene.time.now;
    this.setAlpha(0);
    scene.tweens.add({ targets: this, alpha: 1, duration: 900 });
    this.emitHp();
    this.taunt(this.phase);
  }

  get phase(): number {
    return bossPhase(this.hp, this.maxHp);
  }

  get alive(): boolean {
    return this.mode !== 'dead';
  }

  private get gameScene(): GameScene {
    return this.scene as GameScene;
  }

  override preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    if (this.mode === 'dead') return;
    const dt = Math.min(delta, 40) / 1000;
    const p = PHASES[this.phase as 1 | 2 | 3];
    const elapsed = time - this.stateAt;

    switch (this.mode) {
      case 'intro':
        if (elapsed > 1400) this.enter('hover', time);
        break;
      case 'hover': {
        const span = (this.maxX - this.minX) / 2 - 40;
        const center = (this.minX + this.maxX) / 2;
        this.x = center + Math.sin(elapsed / 900) * span;
        this.y = this.home.y + Math.sin(elapsed / 300) * 10;
        if (time >= this.nextBombAt) {
          this.nextBombAt = time + p.bombEvery;
          new Bomb(this.gameScene, this.x + Phaser.Math.Between(-30, 30), this.y + 40);
        }
        if (elapsed > p.hover) this.enter('telegraph', time);
        break;
      }
      case 'telegraph':
        this.x += Math.sin(time / 25) * 2;
        this.setTint(Math.floor(elapsed / 90) % 2 === 0 ? 0xffffff : 0xff3a5c);
        if (elapsed > 700) {
          this.clearTint();
          this.enter('crash', time);
        }
        break;
      case 'crash':
        this.y = Math.min(this.crashY, this.y + 950 * dt);
        if (this.y >= this.crashY) this.land(time);
        break;
      case 'stunned':
        this.core.setScale(1 + 0.15 * Math.sin(time / 90));
        if (elapsed > p.stun) this.enter('rise', time);
        break;
      case 'rise':
        this.y = Math.max(this.home.y, this.y - 300 * dt);
        if (this.y <= this.home.y) this.enter('hover', time);
        break;
    }

    // Safety net: never leave the arena or end up somewhere odd.
    const width = this.gameScene.level.widthPx;
    if (!Number.isFinite(this.x) || this.x < 0 || this.x > width || this.y < -100) {
      this.setPosition(this.home.x, this.home.y);
      this.enter('hover', time);
    }

    this.core.setPosition(this.x, this.y - 46).setVisible(this.mode === 'stunned');
    this.speech.setPosition(this.x, this.y + 52);
  }

  /** Bit touched the boss: a hit on the exposed core, or Bit gets hurt. */
  onPlayer(player: Ball, time: number): void {
    if (this.mode === 'dead' || this.mode === 'intro') return;
    const fromAbove = player.body.velocity.y > 0 && player.body.bottom <= this.body.top + 28;
    // TITAN Bit smashes it from any side, in any state: massive damage.
    if (player.isTitan(time)) {
      if (time < this.hitCooldownUntil) return;
      this.hitCooldownUntil = time + 650;
      const away = player.x < this.x ? -1 : 1;
      player.body.setVelocity(away * 420, -520);
      this.gameScene.chainBump();
      this.gameScene.popupAt(
        this.x,
        this.y - 60,
        player.isSlamming() ? 'TITAN SLAM -4' : 'TITAN HIT -3',
      );
      this.damage(player.isSlamming() ? 4 : 3, time);
      return;
    }
    // Recovering after a hit is harmless too, so the bounce off the core is safe.
    if (this.mode === 'rise') return;
    if (this.mode === 'stunned') {
      // A stunned boss is harmless; land on its core to hurt it.
      if (!fromAbove || time < this.hitCooldownUntil) return;
      this.hitCooldownUntil = time + 500;
      player.bounce(560);
      this.gameScene.chainBump();
      this.damage(player.isSlamming() ? 2 : 1, time);
      return;
    }
    this.gameScene.hurtPlayer(this.x);
  }

  private enter(state: BossState, time: number): void {
    this.mode = state;
    this.stateAt = time;
    if (state === 'hover') this.nextBombAt = time + 800;
  }

  private land(time: number): void {
    const scene = this.gameScene;
    scene.cameras.main.shake(220, 0.012);
    sfx.play('slam');
    scene.dust(this.x, this.y + 40);
    const p = PHASES[this.phase as 1 | 2 | 3];
    for (let i = 0; i < p.waves; i++) {
      scene.time.delayedCall(i * 450, () => {
        if (!this.active || this.mode === 'dead') return;
        new Shockwave(scene, this.x - 50, this.crashY + 40, -1, p.waveSpeed);
        new Shockwave(scene, this.x + 50, this.crashY + 40, 1, p.waveSpeed);
      });
    }
    this.enter('stunned', time);
  }

  private damage(amount: number, time: number): void {
    const before = this.phase;
    this.hp = Math.max(0, this.hp - amount);
    const scene = this.gameScene;
    sfx.play('boss-hit');
    scene.hitstop(80);
    scene.cameras.main.shake(160, 0.01);
    scene.burstAt(this.core.x, this.core.y, 0x7ef2ff, 14);
    this.setTintFill(0xffffff);
    scene.time.delayedCall(90, () => {
      if (this.active) this.clearTint();
    });
    this.emitHp();

    if (this.hp <= 0) {
      this.defeat();
      return;
    }
    this.enter('rise', time);
    const after = this.phase;
    if (after !== before) {
      scene.bossPhaseChanged(after, this.hp);
      this.taunt(after);
    }
  }

  private defeat(): void {
    this.mode = 'dead';
    this.body.enable = false;
    this.core.setVisible(false);
    this.speech.setText('ERROR... SIGNAL... DECODED').setAlpha(1);
    const scene = this.gameScene;
    for (let i = 0; i < 6; i++) {
      scene.time.delayedCall(i * 160, () =>
        scene.burstAt(
          this.x + Phaser.Math.Between(-40, 40),
          this.y + Phaser.Math.Between(-30, 30),
          i % 2 ? 0xff3a5c : 0x7ef2ff,
          12,
        ),
      );
    }
    scene.tweens.add({
      targets: this,
      alpha: 0,
      scale: 1.4,
      angle: 20,
      delay: 900,
      duration: 700,
      onComplete: () => this.destroy(),
    });
    bus.emit('boss:defeated', {});
    scene.bossDefeated();
  }

  private emitHp(): void {
    bus.emit('boss:hp', { hp: this.hp, max: this.maxHp, phase: this.phase });
  }

  private taunt(phase: number): void {
    const fallback = FALLBACK_TAUNTS[Math.max(0, Math.min(FALLBACK_TAUNTS.length, phase) - 1)];
    void bossTaunt(phase, fallback).then((text) => {
      if (!this.active || this.mode === 'dead') return;
      this.speech.setText(text).setAlpha(1);
      this.scene.tweens.add({ targets: this.speech, alpha: 0, delay: 2800, duration: 500 });
    });
  }
}

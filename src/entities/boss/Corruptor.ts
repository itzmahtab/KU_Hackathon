import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { bossTaunt } from '@/ai/oracle';
import { joinTriggers, type Trigger } from '@/entities/Trigger';
import { Bomb } from '@/entities/boss/Bomb';
import { Laser } from '@/entities/boss/Laser';
import { Orb } from '@/entities/boss/Orb';
import { bossPhase } from '@/entities/boss/phase';
import { Shockwave } from '@/entities/boss/Shockwave';
import { gameState } from '@/systems/GameState';
import { sfx } from '@/systems/Sfx';
import { glow } from '@/ui/Fx';
import type { Ball } from '@/entities/Ball';
import type { GameScene } from '@/scenes/GameScene';

type BossState = 'intro' | 'hover' | 'telegraph' | 'crash' | 'stunned' | 'rise' | 'dead';

/**
 * Per-phase timings, ms. Later phases are faster, add attacks, and leave
 * less time to hit the core. 0 = that attack is not used in the phase.
 */
const PHASES = {
  1: {
    hover: 5200,
    bombEvery: 1400,
    spread: false,
    laserEvery: 0,
    orbEvery: 0,
    stun: 2600,
    waves: 0,
    waveSpeed: 0,
  },
  2: {
    hover: 5000,
    bombEvery: 1300,
    spread: true,
    laserEvery: 3600,
    orbEvery: 0,
    stun: 2200,
    waves: 1,
    waveSpeed: 270,
  },
  3: {
    hover: 4600,
    bombEvery: 1100,
    spread: true,
    laserEvery: 2600,
    orbEvery: 4200,
    stun: 1800,
    waves: 2,
    waveSpeed: 340,
  },
} as const;

const FALLBACK_TAUNTS = [
  'I am the bug in every line of your code.',
  'I have deleted better programs than you.',
  'SEGMENTATION FAULT: YOU.',
];

/** Sprite scale: The Corruptor towers over Bit. */
const SCALE = 1.3;

/**
 * The Corruptor, the final boss. Three phases (12 HP by default):
 *
 *   hover → bombs (spreads from phase 2), lasers aimed at Bit (phase 2+),
 *   homing glitch orbs (phase 3) → telegraph (shakes, flashes) → crash down
 *   with floor shockwaves → stunned with its core exposed → rise → hover…
 *
 * Bounce or slam onto the exposed core to damage it (a slam does 2). A TITAN
 * capsule drops at phases 2 and 3: giant Bit smashes it from any side.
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
  private nextLaserAt = 0;
  private nextOrbAt = 0;
  private hitCooldownUntil = 0;
  private readonly home: { x: number; y: number };
  private readonly crashY: number;
  private readonly minX: number;
  private readonly maxX: number;
  private core: Phaser.GameObjects.Image;
  private speech: Phaser.GameObjects.Text;
  private eyes: Phaser.GameObjects.Graphics;
  private ghosts: Phaser.GameObjects.Image[];
  private aura: Phaser.GameObjects.Particles.ParticleEmitter;
  private nextGhostAt = 0;

  constructor(scene: GameScene, x: number, y: number, maxHp: number) {
    super(scene, x, y, TEX.boss);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    joinTriggers(this, scene.groups.triggers);
    this.setScale(SCALE).setDepth(DEPTH.enemies);
    this.body.setSize(96, 78);
    this.body.setOffset(16, 18);
    glow(this, 0xff1f4a, 6);
    scene.boss = this;

    this.maxHp = maxHp;
    const saved = gameState.checkpoint?.bossHp;
    this.hp = saved !== undefined && saved > 0 ? Math.min(saved, maxHp) : maxHp;
    this.home = { x, y };
    const floor = scene.level.floorBelow(x, y + 80);
    this.crashY = floor - (this.displayHeight / 2 - 8);
    this.minX = GAME.TILE_SIZE * 3;
    this.maxX = scene.level.widthPx - GAME.TILE_SIZE * 3;

    // Red/cyan glitch copies that jitter around the body.
    this.ghosts = [0xff1f4a, 0x00e5ff].map((tint) =>
      scene.add
        .image(x, y, TEX.boss)
        .setScale(SCALE)
        .setTint(tint)
        .setAlpha(0.28)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(DEPTH.enemies - 1),
    );
    // A dark, smoky aura rising off it.
    this.aura = scene.add.particles(0, 0, TEX.particle, {
      follow: this,
      speedY: { min: -60, max: -20 },
      speedX: { min: -30, max: 30 },
      lifespan: 900,
      frequency: 45,
      scale: { start: 1.2, end: 0 },
      alpha: { start: 0.55, end: 0 },
      tint: [0xff1f4a, 0x5c0b22, 0xff3af2],
      emitZone: { type: 'random', source: new Phaser.Geom.Circle(0, 0, 60), quantity: 1 } as never,
    });
    this.aura.setDepth(DEPTH.enemies - 2);
    this.eyes = scene.add.graphics().setDepth(DEPTH.enemies + 1);

    this.core = scene.add
      .image(x, y, TEX.bossCore)
      .setDepth(DEPTH.enemies + 2)
      .setVisible(false);
    glow(this.core, 0x7ef2ff, 6);
    this.speech = scene.add
      .text(x, y, '', {
        fontFamily: GAME.MONO,
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#ffd0d6',
        backgroundColor: '#14040acc',
        padding: { x: 8, y: 5 },
        align: 'center',
        wordWrap: { width: 320 },
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.overlay - 1)
      .setAlpha(0);

    this.once('destroy', () => {
      this.core.destroy();
      this.speech.destroy();
      this.eyes.destroy();
      this.ghosts.forEach((ghost) => ghost.destroy());
      this.aura.destroy();
    });

    this.stateAt = scene.time.now;
    this.setAlpha(0);
    scene.tweens.add({ targets: this, alpha: 1, duration: 1400 });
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
        if (elapsed > 2400) this.enter('hover', time);
        break;
      case 'hover': {
        const span = (this.maxX - this.minX) / 2 - 60;
        const center = (this.minX + this.maxX) / 2;
        const speed = this.phase === 3 ? 700 : 900;
        this.x = center + Math.sin(elapsed / speed) * span;
        this.y = this.home.y + Math.sin(elapsed / 300) * 12;
        this.attack(time, p);
        if (elapsed > p.hover) this.enter('telegraph', time);
        break;
      }
      case 'telegraph':
        this.x += Math.sin(time / 25) * 2.5;
        this.setTint(Math.floor(elapsed / 90) % 2 === 0 ? 0xffffff : 0xff3a5c);
        if (elapsed > 700) {
          this.clearTint();
          this.enter('crash', time);
        }
        break;
      case 'crash':
        this.y = Math.min(this.crashY, this.y + 1050 * dt);
        if (this.y >= this.crashY) this.land(time);
        break;
      case 'stunned':
        this.core.setScale(1.2 + 0.2 * Math.sin(time / 90));
        if (elapsed > p.stun) this.enter('rise', time);
        break;
      case 'rise':
        this.y = Math.max(this.home.y, this.y - 320 * dt);
        if (this.y <= this.home.y) this.enter('hover', time);
        break;
    }

    // Safety net: never leave the arena or end up somewhere odd.
    const width = this.gameScene.level.widthPx;
    if (!Number.isFinite(this.x) || this.x < 0 || this.x > width || this.y < -100) {
      this.setPosition(this.home.x, this.home.y);
      this.enter('hover', time);
    }

    this.drawFace(time);
    this.core
      .setPosition(this.x, this.y - this.displayHeight / 2 + 8)
      .setVisible(this.mode === 'stunned');
    this.speech.setPosition(this.x, this.y + this.displayHeight / 2 + 4);
  }

  /** Bombs, lasers and orbs while hovering, depending on the phase. */
  private attack(time: number, p: (typeof PHASES)[1 | 2 | 3]): void {
    const scene = this.gameScene;
    if (time >= this.nextBombAt) {
      this.nextBombAt = time + p.bombEvery;
      if (p.spread) {
        for (const vx of [-130, 0, 130]) new Bomb(scene, this.x, this.y + 50, vx);
      } else {
        new Bomb(scene, this.x + Phaser.Math.Between(-30, 30), this.y + 50);
      }
    }
    if (p.laserEvery > 0 && time >= this.nextLaserAt) {
      this.nextLaserAt = time + p.laserEvery;
      const floor = scene.level.floorBelow(scene.player.x, 100);
      new Laser(scene, scene.player.x, floor);
    }
    if (p.orbEvery > 0 && time >= this.nextOrbAt) {
      this.nextOrbAt = time + p.orbEvery;
      new Orb(scene, this.x - 40, this.y + 20, Math.PI * 0.75);
      new Orb(scene, this.x + 40, this.y + 20, Math.PI * 0.25);
    }
  }

  /** Eyes that follow Bit, glitch ghosts, and the phase-3 rage colour. */
  private drawFace(time: number): void {
    const player = this.gameScene.player;
    const look = player
      ? Phaser.Math.Angle.Between(this.x, this.y, player.x, player.y)
      : Math.PI / 2;
    const g = this.eyes;
    g.clear();
    const stunned = this.mode === 'stunned';
    for (const dir of [-1, 1]) {
      const ex = this.x + dir * 20 * SCALE;
      const ey = this.y - 4 * SCALE;
      const px = ex + Math.cos(look) * 4;
      const py = ey + Math.sin(look) * 3;
      if (stunned) {
        g.lineStyle(3, 0xffe9d6, 1);
        g.lineBetween(px - 5, py - 5, px + 5, py + 5);
        g.lineBetween(px - 5, py + 5, px + 5, py - 5);
      } else {
        g.fillStyle(0xff1f4a, 0.55);
        g.fillCircle(px, py, 8);
        g.fillStyle(0xfff1a8, 1);
        g.fillCircle(px, py, 4);
      }
    }

    const rage = this.phase === 3;
    if (rage && !this.isTinted) this.setTint(0xff9aa8);
    if (time >= this.nextGhostAt) {
      this.nextGhostAt = time + (rage ? 70 : 140);
      const jitter = rage ? 10 : 5;
      this.ghosts.forEach((ghost) =>
        ghost
          .setPosition(
            this.x + Phaser.Math.Between(-jitter, jitter),
            this.y + Phaser.Math.Between(-jitter / 2, jitter / 2),
          )
          .setAlpha(Math.random() < 0.15 ? 0.6 : 0.25),
      );
    }
    this.ghosts.forEach((ghost) => ghost.setVisible(this.alpha > 0.5));
  }

  /** Bit touched the boss: a hit on the exposed core, or Bit gets hurt. */
  onPlayer(player: Ball, time: number): void {
    if (this.mode === 'dead' || this.mode === 'intro') return;
    const fromAbove = player.body.velocity.y > 0 && player.body.bottom <= this.body.top + 30;
    // TITAN Bit smashes it from any side, in any state: massive damage.
    if (player.isTitan(time)) {
      if (time < this.hitCooldownUntil) return;
      this.hitCooldownUntil = time + 650;
      const away = player.x < this.x ? -1 : 1;
      player.body.setVelocity(away * 420, -520);
      this.gameScene.chainBump();
      const dmg = player.isSlamming() ? 4 : 3;
      this.gameScene.popupAt(
        this.x,
        this.y - 70,
        `TITAN ${player.isSlamming() ? 'SLAM' : 'HIT'} -${dmg}`,
      );
      this.damage(dmg, time);
      return;
    }
    // Recovering after a hit is harmless too, so the bounce off the core is safe.
    if (this.mode === 'rise') return;
    if (this.mode === 'stunned') {
      // A stunned boss is harmless; land on its core to hurt it.
      if (!fromAbove || time < this.hitCooldownUntil) return;
      this.hitCooldownUntil = time + 500;
      player.bounce(580);
      this.gameScene.chainBump();
      const dmg = player.isSlamming() ? 2 : 1;
      this.gameScene.popupAt(this.x, this.y - 70, `-${dmg}`);
      this.damage(dmg, time);
      return;
    }
    this.gameScene.hurtPlayer(this.x);
  }

  private enter(state: BossState, time: number): void {
    this.mode = state;
    this.stateAt = time;
    if (state === 'hover') {
      this.nextBombAt = time + 800;
      this.nextLaserAt = time + 1500;
      this.nextOrbAt = time + 2200;
    }
  }

  private land(time: number): void {
    const scene = this.gameScene;
    scene.cameras.main.shake(260, 0.016);
    sfx.play('slam');
    scene.dust(this.x - 40, this.y + this.displayHeight / 2 - 8);
    scene.dust(this.x + 40, this.y + this.displayHeight / 2 - 8);
    const p = PHASES[this.phase as 1 | 2 | 3];
    const floor = this.crashY + this.displayHeight / 2 - 8;
    for (let i = 0; i < p.waves; i++) {
      scene.time.delayedCall(i * 450, () => {
        if (!this.active || this.mode === 'dead') return;
        new Shockwave(scene, this.x - 70, floor, -1, p.waveSpeed);
        new Shockwave(scene, this.x + 70, floor, 1, p.waveSpeed);
      });
    }
    this.enter('stunned', time);
  }

  private damage(amount: number, time: number): void {
    const before = this.phase;
    this.hp = Math.max(0, this.hp - amount);
    const scene = this.gameScene;
    sfx.play('boss-hit');
    scene.hitstop(90);
    scene.cameras.main.shake(180, 0.012);
    scene.burstAt(this.core.x, this.core.y, 0x7ef2ff, 16);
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
      // A roar: the arena shakes, the screen tears, and it gets angrier.
      scene.cameras.main.shake(600, 0.02);
      scene.cameras.main.flash(250, 255, 31, 74);
      scene.glitchTear(0xff1f4a, 8);
      scene.bossPhaseChanged(after, this.hp);
      this.taunt(after);
    }
  }

  private defeat(): void {
    this.mode = 'dead';
    this.body.enable = false;
    this.core.setVisible(false);
    this.eyes.clear();
    this.aura.stop();
    this.speech.setText('ERROR... SIGNAL... DECODED').setAlpha(1);
    const scene = this.gameScene;
    for (let i = 0; i < 10; i++) {
      scene.time.delayedCall(i * 140, () => {
        scene.burstAt(
          this.x + Phaser.Math.Between(-60, 60),
          this.y + Phaser.Math.Between(-50, 50),
          i % 2 ? 0xff3a5c : 0x7ef2ff,
          14,
        );
        if (i % 3 === 0) {
          sfx.play('boss-hit');
          scene.glitchTear(0xff1f4a, 5);
        }
      });
    }
    scene.cameras.main.shake(1400, 0.012);
    scene.time.delayedCall(1300, () => scene.cameras.main.flash(500, 255, 255, 255));
    scene.tweens.add({
      targets: [this, ...this.ghosts],
      alpha: 0,
      scale: SCALE * 1.5,
      angle: 25,
      delay: 1200,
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
      this.scene.tweens.add({ targets: this.speech, alpha: 0, delay: 3000, duration: 500 });
    });
  }
}

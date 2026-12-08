import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { oracleStatus } from '@/ai/oracle';
import { POWER_LOOK } from '@/entities/PowerCapsule';
import { getLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { decodeWord, formatTime } from '@/systems/Progress';
import { sfx } from '@/systems/Sfx';
import { TouchControls } from '@/ui/TouchControls';
import type { GameScene } from '@/scenes/GameScene';
import type { OracleStatus, PowerKind } from '@/types';

/**
 * Heads-up display, running as a parallel scene above the game.
 *
 * It listens to the event bus rather than reaching into GameScene. That keeps
 * the HUD replaceable: delete this file and the game still runs.
 *
 * Top bar: coins · score · time · deaths | level name + code word | hearts · pause.
 * Below: the boss health bar (boss arena), the active power-up, ORACLE status.
 */
export class HudScene extends Phaser.Scene {
  private coinsText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private timeText!: Phaser.GameObjects.Text;
  private deathText!: Phaser.GameObjects.Text;
  private livesText!: Phaser.GameObjects.Text;
  private wordText?: Phaser.GameObjects.Text;
  private toast!: Phaser.GameObjects.Text;
  /** Pending fade-out of the current toast; cancelled when a new one shows. */
  private toastTimer?: Phaser.Time.TimerEvent;
  private touch?: TouchControls;
  private unsubscribers: Array<() => void> = [];
  private levelId = '';
  private code = '';

  private power?: { kind: PowerKind; until: number; ms: number };
  private powerBar!: Phaser.GameObjects.Graphics;
  private powerText!: Phaser.GameObjects.Text;
  private bossBar?: Phaser.GameObjects.Graphics;
  private bossText?: Phaser.GameObjects.Text;
  private oracleText!: Phaser.GameObjects.Text;
  private muteText!: Phaser.GameObjects.Text;
  private assistText?: Phaser.GameObjects.Text;

  constructor() {
    super(SCENES.HUD);
  }

  create(data: { levelId?: string }): void {
    this.levelId = data.levelId ?? gameState.currentLevelId;
    const level = getLevel(this.levelId);
    this.code = (level?.code ?? '').toUpperCase();
    // Scene instances are reused: drop objects from the previous level.
    this.power = undefined;
    this.wordText = undefined;
    this.assistText = undefined;
    this.bossBar = undefined;
    this.bossText = undefined;
    this.toastTimer = undefined;

    this.add
      .rectangle(0, 0, GAME.WIDTH, 58, 0x0b1220, 0.62)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud - 1);

    this.add.image(24, 20, TEX.coin).setScrollFactor(0).setDepth(DEPTH.hud);
    this.coinsText = this.text(40, 20, '', '18px', '#ffe9a8').setOrigin(0, 0.5);
    this.scoreText = this.text(14, 43, '', '12px', '#dbe7ff', GAME.MONO).setOrigin(0, 0.5);
    this.timeText = this.text(112, 20, '', '15px', '#dbe7ff', GAME.MONO).setOrigin(0, 0.5);
    this.deathText = this.text(112, 43, '', '12px', '#ffb4b4', GAME.MONO).setOrigin(0, 0.5);

    this.text(GAME.WIDTH / 2, 6, level?.name ?? '', '15px', '#ffffff')
      .setOrigin(0.5, 0)
      .setShadow(0, 2, '#00000088', 3);

    if (this.code) {
      this.wordText = this.text(GAME.WIDTH / 2, 40, '', '18px', '#7ef2d0', GAME.MONO)
        .setOrigin(0.5)
        .setFontStyle('bold');
    }

    this.livesText = this.text(GAME.WIDTH - 62, 27, '', '20px', '#ff8ba5').setOrigin(1, 0.5);

    this.text(GAME.WIDTH - 24, 27, '❚❚', '16px', '#ffffff', GAME.MONO)
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.pauseGame());

    this.toast = this.add
      .text(GAME.WIDTH / 2, 126, '', {
        fontFamily: GAME.FONT,
        fontSize: '16px',
        color: '#ffffff',
        backgroundColor: '#0b1220cc',
        padding: { x: 14, y: 8 },
        align: 'center',
        wordWrap: { width: 620 },
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud)
      .setAlpha(0);

    this.powerBar = this.add.graphics().setDepth(DEPTH.hud);
    this.powerText = this.text(16, GAME.HEIGHT - 36, '', '12px', '#ffffff', GAME.MONO).setOrigin(
      0,
      0.5,
    );
    this.oracleText = this.text(GAME.WIDTH - 12, GAME.HEIGHT - 14, '', '11px', '#9fb4cc', GAME.MONO)
      .setOrigin(1, 0.5)
      .setVisible(false);
    this.muteText = this.text(GAME.WIDTH - 12, 70, '', '11px', '#ffb4b4', GAME.MONO).setOrigin(
      1,
      0.5,
    );

    const objects = level?.objects ?? [];
    const hasOracle = objects.some((o) => o.type === 'npc.oracle');
    const hasBoss = objects.some((o) => o.type === 'boss.corruptor');
    if (hasOracle || hasBoss || (level?.hints?.length ?? 0) > 0) this.setOracle(oracleStatus());
    if (hasBoss) {
      this.bossBar = this.add.graphics().setDepth(DEPTH.hud);
      this.bossText = this.text(GAME.WIDTH / 2, 70, 'THE CORRUPTOR', '12px', '#ffb4c0', GAME.MONO)
        .setOrigin(0.5)
        .setAlpha(0.9);
      // The boss reported its health before the HUD existed: read it now.
      const boss = (this.scene.get(SCENES.GAME) as GameScene).boss;
      if (boss?.alive) this.drawBoss(boss.hp, boss.maxHp, boss.phase);
    }

    this.refreshStats();
    this.refreshWord(false);
    this.refreshMute(sfx.muted);
    if (gameState.assisted.has(this.levelId)) this.showAssist();

    this.unsubscribers.push(
      bus.on('coins:changed', () => this.refreshStats()),
      bus.on('score:changed', () => this.refreshStats()),
      bus.on('lives:changed', () => this.refreshStats()),
      bus.on('toast', ({ text }) => this.showToast(text)),
      bus.on('ring:collected', () => this.refreshWord(true)),
      bus.on('powerup:started', ({ kind, ms }) => {
        this.power = { kind, ms, until: this.time.now + ms };
      }),
      bus.on('powerup:ended', ({ kind }) => {
        if (this.power?.kind === kind) this.power = undefined;
      }),
      bus.on('boss:hp', ({ hp, max, phase }) => this.drawBoss(hp, max, phase)),
      bus.on('boss:defeated', () => {
        this.bossBar?.clear();
        this.bossText?.setText('SIGNAL DECODED').setColor('#7ef2d0');
      }),
      bus.on('oracle:status', ({ status }) => this.setOracle(status)),
      bus.on('sound:muted', ({ muted }) => this.refreshMute(muted)),
      bus.on('assist:on', () => this.showAssist()),
    );

    if (level?.hint) {
      this.time.delayedCall(400, () => {
        // Only on the first attempt, not after every death.
        if (gameState.deaths === 0) this.showToast(level.hint ?? '');
      });
    }

    if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches) {
      this.touch = new TouchControls(this);
    }

    this.events.once('shutdown', () => {
      this.unsubscribers.forEach((off) => off());
      this.unsubscribers = [];
      this.touch?.destroy();
      this.touch = undefined;
    });
  }

  override update(): void {
    this.timeText.setText(`⏱ ${formatTime(gameState.levelTimeMs)}`);

    const g = this.powerBar;
    g.clear();
    if (!this.power) {
      this.powerText.setText('');
      return;
    }
    const look = POWER_LOOK[this.power.kind];
    const frac =
      this.power.ms > 0 ? Math.max(0, this.power.until - this.time.now) / this.power.ms : 1;
    g.fillStyle(0x0b1220, 0.7);
    g.fillRect(12, GAME.HEIGHT - 26, 160, 10);
    g.fillStyle(look.tint, 1);
    g.fillRect(14, GAME.HEIGHT - 24, 156 * frac, 6);
    this.powerText.setText(look.name);
  }

  private text(
    x: number,
    y: number,
    value: string,
    size: string,
    color: string,
    font: string = GAME.FONT,
  ): Phaser.GameObjects.Text {
    return this.add
      .text(x, y, value, { fontFamily: font, fontSize: size, color })
      .setScrollFactor(0)
      .setDepth(DEPTH.hud);
  }

  private refreshStats(): void {
    this.coinsText.setText(`${gameState.coins}`);
    this.scoreText.setText(`SCORE ${gameState.score}`);
    this.deathText.setText(`☠ ${gameState.deaths}`);
    const max = Math.max(gameState.maxLives, gameState.lives);
    const filled = '♥'.repeat(gameState.lives);
    const empty = '♡'.repeat(Math.max(0, max - gameState.lives));
    this.livesText.setText(filled + empty);
  }

  private refreshWord(flash: boolean): void {
    if (!this.wordText) return;
    this.wordText.setText(decodeWord(this.code, gameState.rings));
    if (!flash) return;
    this.tweens.killTweensOf(this.wordText);
    this.wordText.setScale(1.35).setColor('#ffffff');
    this.tweens.add({
      targets: this.wordText,
      scale: 1,
      duration: 260,
      ease: 'Back.easeOut',
      onComplete: () => this.wordText?.setColor('#7ef2d0'),
    });
  }

  private drawBoss(hp: number, max: number, phase: number): void {
    const g = this.bossBar;
    if (!g) return;
    const w = 360;
    const x = GAME.WIDTH / 2 - w / 2;
    g.clear();
    g.fillStyle(0x14040a, 0.85);
    g.fillRect(x - 3, 80, w + 6, 14);
    g.fillStyle(0xff3a5c, 1);
    g.fillRect(x, 83, (w * hp) / max, 8);
    g.lineStyle(1, 0xffffff, 0.4);
    for (let i = 1; i < 3; i++) g.lineBetween(x + (w * i) / 3, 81, x + (w * i) / 3, 93);
    this.bossText?.setText(`THE CORRUPTOR  ·  PHASE ${phase}`);
  }

  private setOracle(status: OracleStatus): void {
    const label =
      status === 'online'
        ? 'ORACLE ● online'
        : status === 'cached'
          ? 'ORACLE ○ offline (cached lines)'
          : 'ORACLE ○ offline (built-in lines)';
    this.oracleText
      .setText(label)
      .setColor(status === 'online' ? '#7ef2d0' : '#9fb4cc')
      .setVisible(true);
  }

  private showAssist(): void {
    if (this.assistText) return;
    this.assistText = this.text(GAME.WIDTH - 12, 86, 'ASSIST MODE', '12px', '#7ef2ff', GAME.MONO)
      .setOrigin(1, 0.5)
      .setFontStyle('bold');
    this.tweens.add({
      targets: this.assistText,
      alpha: 0.5,
      duration: 700,
      yoyo: true,
      repeat: -1,
    });
  }

  private refreshMute(muted: boolean): void {
    this.muteText.setText(muted ? 'muted (M)' : '');
  }

  private showToast(text: string): void {
    // Cancel the previous toast's fade-out, or it would hide this one early
    // (starter bug B3).
    this.toastTimer?.remove(false);
    this.toastTimer = undefined;
    this.tweens.killTweensOf(this.toast);

    if (!text) {
      this.toast.setAlpha(0);
      return;
    }

    this.toast.setText(text).setAlpha(0);
    this.tweens.add({ targets: this.toast, alpha: 1, duration: 180 });
    this.toastTimer = this.time.delayedCall(4400, () => {
      this.toastTimer = undefined;
      this.tweens.add({ targets: this.toast, alpha: 0, duration: 400 });
    });
  }

  /** Uses the game scene's own guard: no pausing while dying or finishing (bug B7). */
  private pauseGame(): void {
    if (this.scene.isPaused(SCENES.GAME)) return;
    const game = this.scene.get(SCENES.GAME) as GameScene;
    game.requestPause();
  }
}

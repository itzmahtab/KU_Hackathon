import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { Button } from '@/ui/Button';
import { input } from '@/systems/InputManager';
import { currentUpgrades } from '@/systems/Abilities';
import { CHEAT_CODE, gameState } from '@/systems/GameState';
import { music } from '@/systems/Music';
import { sfx } from '@/systems/Sfx';
import { UPGRADES } from '@/systems/Upgrades';

/**
 * Pause menu. Runs above the frozen game scene *and* the HUD (it brings
 * itself to the top), on an opaque panel so nothing shows through.
 */
export class PauseScene extends Phaser.Scene {
  private levelId = '1-1';
  private leaving = false;

  constructor() {
    super(SCENES.PAUSE);
  }

  create(data: { levelId?: string }): void {
    this.levelId = data.levelId ?? gameState.currentLevelId ?? '1-1';
    this.leaving = false;
    input.clearTransient();
    // Draw over the HUD: its toasts and bars used to cover the menu.
    this.scene.bringToTop();
    music.duck(true);

    const cx = GAME.WIDTH / 2;
    this.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0x05080d, 0.78)
      .setOrigin(0)
      .setDepth(DEPTH.overlay - 2);
    this.add
      .rectangle(cx, GAME.HEIGHT / 2, 600, 480, 0x0e1622, 0.97)
      .setStrokeStyle(2, 0x7ef2d0, 0.6)
      .setDepth(DEPTH.overlay - 1);

    this.label(cx, 62, 'PAUSED', {
      fontFamily: GAME.FONT,
      fontSize: '40px',
      fontStyle: 'bold',
      color: '#ffffff',
      stroke: '#0b1220',
      strokeThickness: 6,
    });

    new Button(this, cx, 128, 'Resume', { primary: true, onClick: () => this.resume() }).setDepth(
      DEPTH.overlay,
    );
    new Button(this, cx, 182, 'Restart level', { onClick: () => this.restart() }).setDepth(
      DEPTH.overlay,
    );
    new Button(this, cx, 236, 'Quit to level select', { onClick: () => this.quit() }).setDepth(
      DEPTH.overlay,
    );
    new Button(this, cx + 200, 128, 'Help', { width: 110, onClick: () => this.help() }).setDepth(
      DEPTH.overlay,
    );

    this.label(cx, 280, 'ESC / P  resume    R  restart    Q  quit    H  help', {
      fontFamily: GAME.MONO,
      fontSize: '12px',
      color: '#c9d6e8',
    });

    // Abilities Bit has right now.
    const owned = currentUpgrades();
    if (gameState.assisted.has(this.levelId)) {
      for (const id of Object.keys(UPGRADES)) owned.add(id as keyof typeof UPGRADES);
    }
    this.label(cx, 312, 'ABILITIES', { fontFamily: GAME.MONO, fontSize: '11px', color: '#7ef2d0' });
    const abilityText = owned.size
      ? [...owned].map((id) => `${UPGRADES[id].name}: ${UPGRADES[id].how}`).join('\n')
      : 'None yet. Clear levels to unlock them.';
    this.label(cx, 326, abilityText, {
      fontFamily: GAME.MONO,
      fontSize: '11px',
      color: '#dbe7ff',
      align: 'center',
      lineSpacing: 3,
    }).setOrigin(0.5, 0);

    // Settings and the cheat-code status.
    const settings = `M sound: ${sfx.muted ? 'off' : 'on'}    N music: ${music.enabled ? 'on' : 'off'}    L LCD    F frame`;
    this.label(cx, 458, settings, { fontFamily: GAME.MONO, fontSize: '11px', color: '#9fb4cc' });

    let cheat = '';
    if (gameState.assisted.has(this.levelId)) cheat = 'ASSIST MODE is ON for this level';
    else if (gameState.cheatUnlocked(this.levelId)) {
      cheat = `Cheat unlocked: type ${CHEAT_CODE} while playing for ASSIST MODE`;
    }
    if (cheat) {
      this.label(cx, 480, cheat, {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#ffd166',
      });
    }

    this.input.keyboard?.on('keydown-ESC', () => this.resume());
    this.input.keyboard?.on('keydown-P', () => this.resume());
    this.input.keyboard?.on('keydown-R', () => this.restart());
    this.input.keyboard?.on('keydown-Q', () => this.quit());
    this.input.keyboard?.on('keydown-H', () => this.help());
    this.events.once('shutdown', () => music.duck(false));
  }

  private label(
    x: number,
    y: number,
    text: string,
    style: Phaser.Types.GameObjects.Text.TextStyle,
  ): Phaser.GameObjects.Text {
    return this.add.text(x, y, text, style).setOrigin(0.5).setDepth(DEPTH.overlay);
  }

  /** Open How to Play on top; closing it comes back here. */
  private help(): void {
    if (this.leaving) return;
    sfx.play('confirm');
    this.scene.pause();
    this.scene.launch(SCENES.HELP, { back: SCENES.PAUSE });
  }

  private resume(): void {
    if (this.leaving) return;
    this.leaving = true;
    // A jump pressed while paused must not fire on resume (starter bug B8).
    input.clearTransient();
    sfx.play('confirm');
    this.scene.resume(SCENES.GAME);
    this.scene.stop();
  }

  /**
   * Restart through the game scene's own `restart`: stopping and starting the
   * same scene in one frame could leave it shut down.
   */
  private restart(): void {
    if (this.leaving) return;
    this.leaving = true;
    sfx.play('confirm');
    const game = this.scene.get(SCENES.GAME);
    this.scene.stop();
    game.scene.restart({ levelId: this.levelId, retry: true });
  }

  private quit(): void {
    if (this.leaving) return;
    this.leaving = true;
    sfx.play('confirm');
    const manager = this.scene.manager;
    manager.stop(SCENES.HUD);
    manager.stop(SCENES.GAME);
    gameState.reset();
    this.scene.start(SCENES.LEVEL_SELECT);
  }
}

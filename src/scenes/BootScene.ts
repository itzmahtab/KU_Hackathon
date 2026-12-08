import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { loadTuningOverrides } from '@/config/physics';
import { resolveTheme } from '@/config/theme';
import { registerAnimations } from '@/core/animations';
import { createBackground } from '@/core/background';
import { createGameTextures } from '@/core/textures';
import { PLAYER_SPEC } from '@/content/player';
import { save } from '@/systems/SaveManager';
import { sfx } from '@/systems/Sfx';
import { music } from '@/systems/Music';
import { addOracleBadge } from '@/ui/OracleBadge';

/**
 * Boot: build the generated art and restore tuning, then move on.
 * Nothing is drawn here — this scene exists so the rest of the game can assume
 * textures already exist. Animations are registered at the end of preload, so
 * custom spritesheets have loaded by then.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENES.BOOT);
  }

  create(): void {
    loadTuningOverrides();
    createGameTextures(this);
    this.scene.start(SCENES.PRELOAD);
  }
}

/**
 * Preload: the place to load external files.
 *
 * The starter has none, so this scene is instant. It is still here because
 * every workshop participant eventually adds a sprite, and this is where it
 * goes. See docs/CHARACTERS.md for the full draw → export → load walkthrough.
 */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super(SCENES.PRELOAD);
  }

  preload(): void {
    // Ready-made examples live in public/assets/demo-*.png. Uncomment to try
    // them before drawing your own (see docs/CHARACTERS.md).
    // this.load.spritesheet('demo-hero', 'assets/demo-hero.png', {
    //   frameWidth: 32,
    //   frameHeight: 32,
    // });
    // this.load.image('demo-npc', 'assets/demo-npc.png');
    // this.load.spritesheet('demo-enemy', 'assets/demo-enemy.png', {
    //   frameWidth: 32,
    //   frameHeight: 32,
    // });
    //
    // Your hero: an 8-frame strip, 32×32 per frame (256×32 total).
    // this.load.spritesheet('my-hero', 'assets/hero.png', {
    //   frameWidth: 32,
    //   frameHeight: 32,
    // });
    //
    // NPC or single sprite: a 32×32 PNG with a transparent background.
    // this.load.image('npc-smith', 'assets/npc-smith.png');
    //
    // Then point `PLAYER_SPEC.texture` (src/content/player.ts) or the level
    // object's `"texture"` at the new key.
  }

  create(): void {
    // Animations are registered *after* preload, so a custom hero sheet is
    // guaranteed to exist when the animation frames are resolved.
    registerAnimations(this, PLAYER_SPEC);
    this.scene.start(SCENES.TITLE);
  }
}

const FOOTER = 'Decode December 2026  ·  v1.0  ·  R resets saved progress';

export class TitleScene extends Phaser.Scene {
  private resetArmed = false;
  private footer!: Phaser.GameObjects.Text;

  constructor() {
    super(SCENES.TITLE);
  }

  create(): void {
    const theme = resolveTheme('lcd');
    createBackground(this, theme, GAME.WIDTH);
    // Starts once the browser allows audio (first key press or click).
    music.play('menu');

    const centerX = GAME.WIDTH / 2;

    // A red/cyan "glitch" ghost behind the logo.
    for (const [dx, color] of [
      [-3, '#ff3a5c'],
      [3, '#3fd9ff'],
    ] as const) {
      const ghost = this.add
        .text(centerX + dx, 140, 'DECODIFY', {
          fontFamily: GAME.FONT,
          fontSize: '72px',
          fontStyle: 'bold',
          color,
        })
        .setOrigin(0.5)
        .setAlpha(0.55);
      this.tweens.add({
        targets: ghost,
        x: centerX - dx,
        duration: 90,
        yoyo: true,
        repeat: -1,
        repeatDelay: 2400 + (dx > 0 ? 700 : 0),
      });
    }

    this.add
      .text(centerX, 140, 'DECODIFY', {
        fontFamily: GAME.FONT,
        fontSize: '72px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#1b2430',
        strokeThickness: 10,
      })
      .setOrigin(0.5)
      .setShadow(0, 6, '#00000055', 12);

    this.add
      .text(centerX, 202, 'C O R R U P T E D   S I G N A L', {
        fontFamily: GAME.MONO,
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#2e4a1e',
      })
      .setOrigin(0.5);

    // Bit bounces on the title screen.
    const hero = this.add.sprite(centerX, 300, PLAYER_SPEC.texture, 0).setScale(1.1);
    this.tweens.add({
      targets: hero,
      y: 268,
      duration: 380,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeOut',
    });
    this.tweens.add({ targets: hero, angle: 360, duration: 1800, repeat: -1 });

    this.add
      .text(centerX, 372, 'Press ENTER or tap to play', {
        fontFamily: GAME.FONT,
        fontSize: '24px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#2e4a1e',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setShadow(0, 3, '#00000066', 6);

    this.add
      .text(centerX, 410, 'H  how to play        I  story', {
        fontFamily: GAME.MONO,
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#2e4a1e',
      })
      .setOrigin(0.5);

    this.add
      .text(
        centerX,
        448,
        '←→/AD roll   SPACE jump   ↓ drop   ESC pause   M sound   N music   L LCD   ~ tuning',
        {
          fontFamily: GAME.MONO,
          fontSize: '13px',
          color: '#1f3313',
        },
      )
      .setOrigin(0.5);

    this.footer = this.add
      .text(centerX, GAME.HEIGHT - 28, FOOTER, {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#1f3313',
      })
      .setOrigin(0.5);

    addOracleBadge(this, GAME.WIDTH - 10, 18);

    // Every jump key confirms, as in the rulebook's controls table.
    for (const key of ['ENTER', 'SPACE', 'Z', 'W', 'UP']) {
      this.input.keyboard?.on(`keydown-${key}`, () => this.play());
    }
    this.input.once('pointerdown', () => this.play());
    this.input.keyboard?.on('keydown-R', () => this.resetProgress());
    this.input.keyboard?.on('keydown-H', () =>
      this.scene.start(SCENES.HELP, { back: SCENES.TITLE }),
    );
    this.input.keyboard?.on('keydown-I', () =>
      this.scene.start(SCENES.INTRO, { next: SCENES.TITLE }),
    );
  }

  private play(): void {
    sfx.play('confirm');
    // Straight to Level Select, so "Enter twice" reaches Level 1 as the
    // rulebook says. The story intro is one key away (I).
    this.scene.start(SCENES.LEVEL_SELECT);
  }

  private resetProgress(): void {
    if (!this.resetArmed) {
      this.resetArmed = true;
      this.footer.setText('Press R again to erase saved progress').setColor('#ffb4b4');
      this.time.delayedCall(2500, () => {
        this.resetArmed = false;
        this.footer.setText(FOOTER).setColor('#1f3313');
      });
      return;
    }

    save.reset();
    this.resetArmed = false;
    this.footer.setText('Progress erased.').setColor('#b7f0c8');
  }
}

import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { resolveTheme } from '@/config/theme';
import { createBackground } from '@/core/background';
import { TEX } from '@/core/textures';
import { allLevelIds } from '@/systems/Abilities';
import { gameState } from '@/systems/GameState';
import { save } from '@/systems/SaveManager';
import { sfx } from '@/systems/Sfx';
import { music } from '@/systems/Music';

interface EndingData {
  score?: number;
  coins?: number;
}

/**
 * After The Corruptor falls. Shows the decoded signal, the run, the gem
 * count, and the true ending when all 7 Root Gems were found.
 */
export class EndingScene extends Phaser.Scene {
  constructor() {
    super(SCENES.ENDING);
  }

  create(data: EndingData): void {
    music.play('menu');
    createBackground(this, resolveTheme('lcd'), GAME.WIDTH);
    const cx = GAME.WIDTH / 2;
    const ids = allLevelIds();
    const gems = save.gemCount(ids);
    const golden = gems >= ids.length && ids.length > 0;

    this.add.rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0x0b1220, 0.55).setOrigin(0);

    const title = this.add
      .text(cx, 92, 'SIGNAL DECODED', {
        fontFamily: GAME.FONT,
        fontSize: '56px',
        fontStyle: 'bold',
        color: golden ? '#ffd166' : '#7ef2d0',
        stroke: '#062234',
        strokeThickness: 10,
      })
      .setOrigin(0.5)
      .setAlpha(0);
    this.tweens.add({ targets: title, alpha: 1, y: 84, duration: 700 });

    const bit = this.add.image(cx, 178, TEX.bit, 0).setScale(1.2);
    if (golden) bit.setTint(0xffd166);
    this.tweens.add({
      targets: bit,
      y: 162,
      duration: 380,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeOut',
    });
    this.tweens.add({ targets: bit, angle: 360, duration: 1600, repeat: -1 });

    const story = golden
      ? 'All seven Root Gems glow as one. Bit rewrites the network from the root:\nno more viruses, no more glitches. The signal is clean for good.'
      : 'The Corruptor is gone and the network hums again.\nBut some Root Gems are still hidden... the corruption may return.';
    this.add
      .text(cx, 248, story, {
        fontFamily: GAME.FONT,
        fontSize: '16px',
        color: '#eaf3ff',
        align: 'center',
        lineSpacing: 6,
      })
      .setOrigin(0.5);

    this.add
      .text(
        cx,
        318,
        `final score ${data.score ?? gameState.score}   ·   coins ${data.coins ?? gameState.coins}   ·   ◆ root gems ${gems}/${ids.length}`,
        { fontFamily: GAME.MONO, fontSize: '14px', color: '#ffe9a8' },
      )
      .setOrigin(0.5);

    this.add
      .text(
        cx,
        396,
        [
          'DECODIFY: CORRUPTED SIGNAL',
          'made by mahi · emon · tareq for Decode December 2026',
          'built on the Decodify starter (Phaser 3 + TypeScript + Vite)',
          'all art and sound generated in code',
        ].join('\n'),
        {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          color: '#c9d6e8',
          align: 'center',
          lineSpacing: 6,
        },
      )
      .setOrigin(0.5);

    this.add
      .text(cx, GAME.HEIGHT - 26, 'ENTER  title', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#dbe7ff',
      })
      .setOrigin(0.5);

    sfx.play('jingle');
    const leave = () => {
      sfx.play('confirm');
      gameState.reset();
      this.scene.start(SCENES.TITLE);
    };
    this.time.delayedCall(800, () => {
      this.input.keyboard?.once('keydown-ENTER', leave);
      this.input.once('pointerdown', leave);
    });
  }
}

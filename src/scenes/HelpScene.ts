import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { TEX } from '@/core/textures';
import { CHEAT_AFTER, CHEAT_CODE } from '@/systems/GameState';
import { sfx } from '@/systems/Sfx';
import { UPGRADES, type UpgradeId } from '@/systems/Upgrades';

interface Icon {
  texture: string;
  frame?: number;
  tint?: number;
  scale?: number;
  /** Text drawn on top (ring letters, capsule letters). */
  label?: string;
  labelColor?: string;
}

interface Entry {
  icon?: Icon;
  /** A short glyph instead of an image (keys, ranks). */
  glyph?: string;
  title: string;
  text: string;
}

interface Page {
  name: string;
  entries: Entry[];
}

/** Which level teaches each ability. */
const UNLOCKED_BY: Record<UpgradeId, string> = {
  charge: '1-1',
  size: '1-2',
  double: '2-1',
  slam: '2-2',
  dash: '2-3',
  armour: '2-4',
};

const ABILITY_GLYPH: Record<UpgradeId, string> = {
  charge: '↓+␣',
  size: 'C',
  double: '␣␣',
  slam: '↓',
  dash: 'X',
  armour: '♥',
};

export const HELP_PAGES: Page[] = [
  {
    name: 'How to play',
    entries: [
      {
        icon: { texture: TEX.bit, scale: 0.6 },
        title: 'You are Bit',
        text: 'A ball of data. Roll, bounce and restore a network scrambled by a virus called The Corruptor.',
      },
      {
        icon: { texture: TEX.ring, tint: 0x7ef2d0, label: 'A', labelColor: '#ffffff' },
        title: 'Data Rings',
        text: 'Every level hides a code word. Each ring is one letter: fly through them to decode the word (top of the screen).',
      },
      {
        icon: { texture: TEX.lock },
        title: 'Cipher Gate',
        text: 'The exit stays locked until the whole word is decoded. In the boss arena it opens when The Corruptor falls.',
      },
      {
        icon: { texture: TEX.checkpoint, frame: 1, scale: 0.7 },
        title: 'Checkpoints',
        text: 'Touch an antenna to save. A death sends you back there (it still costs a heart) and keeps your rings.',
      },
      {
        icon: { texture: TEX.coin },
        title: 'Coins, time and rank',
        text: 'Coins and stomps give points. Finish fast without dying for an S rank (then A, B, C).',
      },
      {
        icon: { texture: TEX.gem },
        title: 'Get stronger',
        text: 'Every level you clear gives Bit a new ability for good. Watch the glowing notches around Bit grow.',
      },
    ],
  },
  {
    name: 'Controls',
    entries: [
      {
        glyph: '← →',
        title: 'Roll',
        text: 'Arrow keys or A / D. Bit keeps its momentum, like a ball.',
      },
      {
        glyph: '␣',
        title: 'Jump',
        text: 'Space, W, Z or ↑. Hold for a higher jump, tap for a hop.',
      },
      { glyph: '↓', title: 'Drop', text: 'Hold ↓ or S on a thin platform to drop through it.' },
      {
        glyph: 'ESC',
        title: 'Pause',
        text: 'Esc or P. In the menu: R restarts, Q quits to level select.',
      },
      {
        glyph: 'O',
        title: 'Ask ORACLE',
        text: 'Press O while playing for a hint about the level.',
      },
      {
        glyph: 'M N',
        title: 'Sound and look',
        text: 'M mutes everything, N toggles music, L switches LCD mode.',
      },
    ],
  },
  {
    name: 'Abilities',
    entries: (Object.keys(UPGRADES) as UpgradeId[]).map((id) => ({
      glyph: ABILITY_GLYPH[id],
      title: `${UPGRADES[id].name}  (clear ${UNLOCKED_BY[id]})`,
      text: UPGRADES[id].how,
    })),
  },
  {
    name: 'Power-ups',
    entries: [
      {
        icon: { texture: TEX.capsule, tint: 0x7ef2ff, label: 'S' },
        title: 'Shield capsule',
        text: 'A bubble that blocks the next hit from an enemy, bomb or shockwave.',
      },
      {
        icon: { texture: TEX.capsule, tint: 0xffb347, label: 'O' },
        title: 'Overclock capsule',
        text: '8 seconds of faster rolling and higher jumps. Great for long gaps.',
      },
      {
        icon: { texture: TEX.capsule, tint: 0xd946ef, label: 'M' },
        title: 'Magnet capsule',
        text: '10 seconds of pulling nearby coins and Data Rings toward Bit.',
      },
      {
        icon: { texture: TEX.gem },
        title: 'Root Gems (hidden)',
        text: 'One secret gem per level. 3 gems: +1 heart for the boss. 5: an ORACLE boss tip. All 7: golden Bit and the true ending.',
      },
      {
        icon: { texture: TEX.capsule, tint: 0xff3a3a, label: 'T' },
        title: 'TITAN capsule (boss fight)',
        text: 'Drops into the arena in phases 2 and 3. Bit becomes a giant for 9 s: unhurtable, huge jumps, and every hit on The Corruptor does massive damage.',
      },
      {
        icon: { texture: TEX.padSmall, tint: 0x7ef2d0 },
        title: 'Size pads and data streams',
        text: 'Green pad shrinks Bit, white restores it, orange makes it big. In a glowing stream, BIG Bit floats up and small Bit sinks.',
      },
    ],
  },
  {
    name: 'Hazards',
    entries: [
      {
        icon: { texture: TEX.walker, frame: 0 },
        title: 'Walker bug',
        text: 'Patrols the floor. Land on it from above (or slam it) to squash it.',
      },
      {
        icon: { texture: TEX.drone, frame: 0 },
        title: 'Security drone',
        text: 'Flies along a fixed path, through walls. Stomp it from above.',
      },
      {
        icon: { texture: TEX.spike },
        title: 'Spikes',
        text: 'Touching them costs a life. Jump over.',
      },
      {
        icon: { texture: TEX.cracked, tint: 0xffc266 },
        title: 'Cracked blocks',
        text: 'Solid, until you Ground Slam onto them (or land on them as big Bit).',
      },
      {
        icon: { texture: TEX.spring },
        title: 'Springs',
        text: 'Roll onto one for a huge launch. Some lead to secrets...',
      },
      {
        icon: { texture: TEX.boss, scale: 0.4 },
        title: 'The Corruptor',
        text: 'Bombs, laser strikes (watch for the red line), homing orbs. After it crashes down, land on the glowing core. A slam does double damage.',
      },
    ],
  },
  {
    name: 'ORACLE & tips',
    entries: [
      {
        icon: { texture: TEX.oracle },
        title: 'ORACLE (AI)',
        text: 'An old terminal that talks back. With an AI server it reacts to how you play; offline it uses built-in lines.',
      },
      {
        glyph: '☠×3',
        title: 'Adaptive hints',
        text: 'Die 3 times in the same spot and ORACLE offers a hint for exactly that spot.',
      },
      {
        glyph: CHEAT_CODE,
        title: 'Cheat code',
        text: `Fail a level ${CHEAT_AFTER} times and ORACLE reveals a code. Type it while playing for ASSIST MODE.`,
      },
      {
        glyph: '×3',
        title: 'Bounce Chain',
        text: 'Stomps, rings, double bounces and springs in one airtime build a chain. Land to cash it in.',
      },
      {
        glyph: 'G',
        title: 'Generated sectors',
        text: 'G on Level Select: ORACLE plans a bonus room (offline: a seeded one). [ ] change the seed.',
      },
      {
        glyph: 'U',
        title: 'Judges',
        text: 'Press U on Level Select to unlock every level and every ability at once.',
      },
    ],
  },
];

interface HelpData {
  /** Scene to return to. Pause is resumed; others are started. */
  back?: string;
  page?: number;
}

/**
 * How to play: controls, abilities, power-ups, hazards, ORACLE and tips,
 * illustrated with the game's own generated sprites. Open it with H on the
 * title screen or level select, or from the pause menu.
 */
export class HelpScene extends Phaser.Scene {
  private back = SCENES.TITLE as string;
  private page = 0;
  private content?: Phaser.GameObjects.Container;
  private tabs: Phaser.GameObjects.Text[] = [];

  constructor() {
    super(SCENES.HELP);
  }

  create(data: HelpData): void {
    this.back = data.back ?? SCENES.TITLE;
    this.page = data.page ?? 0;
    this.tabs = [];
    this.content = undefined;
    this.scene.bringToTop();

    this.add.rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0x05080d, 0.9).setOrigin(0);
    this.add
      .rectangle(GAME.WIDTH / 2, GAME.HEIGHT / 2, 900, 500, 0x0e1622, 1)
      .setStrokeStyle(2, 0x7ef2d0, 0.6);

    this.add
      .text(GAME.WIDTH / 2, 44, 'HOW TO PLAY', {
        fontFamily: GAME.FONT,
        fontSize: '28px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);

    const tabWidth = 860 / HELP_PAGES.length;
    HELP_PAGES.forEach((page, i) => {
      const tab = this.add
        .text(50 + tabWidth * i + tabWidth / 2, 82, page.name, {
          fontFamily: GAME.MONO,
          fontSize: '13px',
          color: '#9fb4cc',
          padding: { x: 8, y: 4 },
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => this.show(i));
      this.tabs.push(tab);
    });

    this.add
      .text(
        GAME.WIDTH / 2,
        GAME.HEIGHT - 30,
        '← →  page      1-6  jump to page      ESC / H / Enter  back',
        {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          color: '#c9d6e8',
        },
      )
      .setOrigin(0.5);

    this.show(this.page);

    const kb = this.input.keyboard;
    for (const key of ['LEFT', 'A']) kb?.on(`keydown-${key}`, () => this.show(this.page - 1));
    for (const key of ['RIGHT', 'D']) kb?.on(`keydown-${key}`, () => this.show(this.page + 1));
    for (const key of ['ESC', 'H', 'ENTER']) kb?.on(`keydown-${key}`, () => this.close());
    kb?.on('keydown', (event: KeyboardEvent) => {
      const match = /^Digit([1-9])$/.exec(event.code);
      if (match && Number(match[1]) <= HELP_PAGES.length) this.show(Number(match[1]) - 1);
    });
  }

  private show(index: number): void {
    const count = HELP_PAGES.length;
    this.page = (index + count) % count;
    sfx.play('select');
    this.tabs.forEach((tab, i) => {
      const active = i === this.page;
      tab
        .setColor(active ? '#0b1220' : '#9fb4cc')
        .setBackgroundColor(active ? '#7ef2d0' : '#00000000');
    });

    this.content?.destroy();
    const container = this.add.container(0, 0).setDepth(DEPTH.overlay);
    this.content = container;
    const entries = HELP_PAGES[this.page].entries;
    entries.forEach((entry, i) => {
      const y = 132 + i * 62;
      container.add(this.drawIcon(entry, 128, y + 14));
      container.add(
        this.add.text(180, y, entry.title, {
          fontFamily: GAME.FONT,
          fontSize: '16px',
          fontStyle: 'bold',
          color: '#7ef2d0',
        }),
      );
      container.add(
        this.add.text(180, y + 21, entry.text, {
          fontFamily: GAME.FONT,
          fontSize: '13px',
          color: '#dbe7ff',
          wordWrap: { width: 680 },
        }),
      );
    });
  }

  private drawIcon(entry: Entry, x: number, y: number): Phaser.GameObjects.GameObject[] {
    const box = this.add.rectangle(x, y, 52, 52, 0x16202e, 1).setStrokeStyle(1, 0xffffff, 0.15);
    if (entry.icon) {
      const icon = entry.icon;
      const image = this.add.image(x, y, icon.texture, icon.frame ?? 0);
      if (icon.tint !== undefined) image.setTint(icon.tint);
      const max = Math.max(image.width, image.height);
      image.setScale(icon.scale ?? Math.min(1.4, 40 / max));
      const parts: Phaser.GameObjects.GameObject[] = [box, image];
      if (icon.label) {
        parts.push(
          this.add
            .text(x, y, icon.label, {
              fontFamily: GAME.MONO,
              fontSize: '14px',
              fontStyle: 'bold',
              color: icon.labelColor ?? '#0b1220',
            })
            .setOrigin(0.5),
        );
      }
      return parts;
    }
    const glyph = this.add
      .text(x, y, entry.glyph ?? '?', {
        fontFamily: GAME.MONO,
        fontSize: (entry.glyph ?? '').length > 3 ? '11px' : '16px',
        fontStyle: 'bold',
        color: '#ffd166',
      })
      .setOrigin(0.5);
    return [box, glyph];
  }

  private close(): void {
    sfx.play('confirm');
    if (this.back === SCENES.PAUSE) {
      this.scene.resume(SCENES.PAUSE);
      this.scene.stop();
      return;
    }
    this.scene.start(this.back);
  }
}

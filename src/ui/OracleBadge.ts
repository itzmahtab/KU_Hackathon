import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { bus } from '@/core/EventBus';
import { oracleStatus, probeAi } from '@/ai/oracle';
import type { OracleStatus } from '@/types';

const LOOK: Record<OracleStatus, { text: string; color: string }> = {
  checking: { text: 'ORACLE AI ◌ checking…', color: '#ffd166' },
  online: { text: 'ORACLE AI ● ONLINE', color: '#7ef2d0' },
  cached: { text: 'ORACLE AI ○ OFFLINE · using saved AI lines', color: '#ffb4b4' },
  offline: { text: 'ORACLE AI ○ OFFLINE · using built-in lines', color: '#ffb4b4' },
};

export function oracleLabel(status: OracleStatus): string {
  return LOOK[status].text;
}

/**
 * The AI status badge: green ONLINE, red OFFLINE, yellow while checking.
 * It follows the live status (checked every 15 s) and cleans up with its scene.
 */
export function addOracleBadge(
  scene: Phaser.Scene,
  x: number,
  y: number,
  options: { originX?: number; suffix?: string; size?: string } = {},
): Phaser.GameObjects.Text {
  const badge = scene.add
    .text(x, y, '', {
      fontFamily: GAME.MONO,
      fontSize: options.size ?? '12px',
      fontStyle: 'bold',
      backgroundColor: '#0b1220cc',
      padding: { x: 6, y: 3 },
    })
    .setOrigin(options.originX ?? 1, 0.5)
    .setScrollFactor(0)
    .setDepth(DEPTH.hud + 1);

  const show = (status: OracleStatus) => {
    const look = LOOK[status];
    badge.setText(look.text + (options.suffix ?? '')).setColor(look.color);
  };
  show(oracleStatus());
  const off = bus.on('oracle:status', ({ status }) => show(status));
  badge.once('destroy', off);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, off);
  // Re-check when a new screen opens, so the badge is never stale.
  void probeAi();
  return badge;
}

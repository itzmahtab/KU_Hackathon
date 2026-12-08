/**
 * Small, pure rules for the decoding mechanic and level results.
 * No Phaser here, so every rule has a unit test.
 */

/** The code word as the HUD shows it: collected letters, `_` for the rest. */
export function decodeWord(code: string, collected: Iterable<number>): string {
  const have = new Set(collected);
  return [...code.toUpperCase()].map((letter, i) => (have.has(i) ? letter : '_')).join(' ');
}

/** mm:ss.t */
export function formatTime(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 100));
  const tenths = total % 10;
  const seconds = Math.floor(total / 10) % 60;
  const minutes = Math.floor(total / 600);
  return `${minutes}:${String(seconds).padStart(2, '0')}.${tenths}`;
}

export type Rank = 'S' | 'A' | 'B' | 'C';

/**
 * S: no deaths and under par. A: at most 1 death and under 1.5× par.
 * B: at most 3 deaths. C: everything else (you still made it!).
 */
export function rankFor(timeMs: number, deaths: number, parSeconds = 90): Rank {
  const par = parSeconds * 1000;
  if (deaths === 0 && timeMs <= par) return 'S';
  if (deaths <= 1 && timeMs <= par * 1.5) return 'A';
  if (deaths <= 3) return 'B';
  return 'C';
}

/** Bounce Chain bonus for n actions in one airtime: 2 → 100, 3 → 300, 4 → 600. */
export function chainBonus(n: number): number {
  return n < 2 ? 0 : 50 * n * (n - 1);
}

/**
 * Adaptive hints: how many recent deaths happened near `x`.
 * `radius` is in pixels (6 tiles by default).
 */
export function deathsNear(spots: number[], x: number, radius = 192): number {
  return spots.filter((spot) => Math.abs(spot - x) <= radius).length;
}

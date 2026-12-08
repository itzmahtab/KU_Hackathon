/** Phase from health: the top third is phase 1, the bottom third phase 3. */
export function bossPhase(hp: number, max: number): number {
  if (hp > (max * 2) / 3) return 1;
  if (hp > max / 3) return 2;
  return 3;
}

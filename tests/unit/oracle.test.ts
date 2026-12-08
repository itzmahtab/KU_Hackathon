import { describe, expect, it } from 'vitest';
import { bossTaunt, oracleHint, sanitizeLines } from '@/ai/oracle';

describe('ORACLE (offline-first AI)', () => {
  it('keeps model output short, plain and safe', () => {
    const lines = sanitizeLines([
      '**Hello, Bit!**',
      'visit https://example.com now',
      'your api key is here',
      '',
      'x'.repeat(200),
      'one',
      'two',
    ]);
    expect(lines[0]).toBe('Hello, Bit!');
    expect(lines.some((l) => l.includes('http'))).toBe(false);
    expect(lines.some((l) => /api key/i.test(l))).toBe(false);
    expect(lines.every((l) => l.length <= 90)).toBe(true);
    expect(lines.length).toBeLessThanOrEqual(3);
  });

  it('falls back without any AI server (judges run offline)', async () => {
    const ctx = {
      levelId: 't',
      levelName: 'Test',
      deaths: 3,
      seconds: 40,
      wordLength: 4,
      upgrades: [],
    };
    await expect(oracleHint(ctx, 'stuck at a gap', 'Try a double bounce.')).resolves.toBe(
      'Try a double bounce.',
    );
    await expect(bossTaunt(1, 'Fallback taunt')).resolves.toBe('Fallback taunt');
  });
});

describe('ORACLE on a hosted build', () => {
  it('probeAi resolves without throwing', async () => {
    const { probeAi } = await import('@/ai/oracle');
    // Vitest runs as a dev build, where the dev proxy already counts as AI.
    await expect(probeAi()).resolves.toBe(true);
  });
});

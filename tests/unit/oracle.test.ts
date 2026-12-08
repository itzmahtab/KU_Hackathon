import { afterEach, describe, expect, it, vi } from 'vitest';
import { bossTaunt, oracleHint, probeAi, sanitizeLines } from '@/ai/oracle';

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

describe('ORACLE status check', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('reports ONLINE when the AI endpoint answers', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true }) as Response),
    );
    await expect(probeAi()).resolves.toBe('online');
  });

  it('reports OFFLINE when the key is rejected', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 401 }) as Response),
    );
    await expect(probeAi()).resolves.toBe('offline');
  });

  it('reports OFFLINE when the server is not running', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('fetch failed');
      }),
    );
    await expect(probeAi()).resolves.toBe('offline');
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildSector,
  fallbackPlan,
  generateSector,
  isSectorPlan,
  planErrors,
  type SectorPlan,
} from '@/ai/sector';
import { validateLevel } from '@/utils/validateLevel';

const GOOD: SectorPlan = {
  name: 'Dead Relay',
  code: 'PING',
  theme: 'amber',
  segments: ['flat', 'gap', 'ledge', 'walker', 'spikes', 'mover', 'drone'],
  oracle: ['This relay died mid-sentence.', 'Finish its word for it.'],
};

/** A fake OpenAI-compatible gateway that replies with each body in turn. */
function stubGateway(...replies: unknown[]): ReturnType<typeof vi.fn> {
  const fetchMock = vi.fn(async () => {
    const reply = replies.shift();
    const content = typeof reply === 'string' ? reply : JSON.stringify(reply);
    return new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Generated Sectors: plan schema', () => {
  it('accepts a good plan and explains what is wrong with a bad one', () => {
    expect(planErrors(GOOD)).toEqual([]);
    const errors = planErrors({ ...GOOD, code: 'ping!', segments: ['flat', 'lava'], oracle: [] });
    expect(errors.join(' ')).toMatch(/code/);
    expect(errors.join(' ')).toMatch(/segments/);
    expect(errors.join(' ')).toMatch(/lava/);
    expect(errors.join(' ')).toMatch(/oracle/);
    expect(isSectorPlan('not json')).toBe(false);
  });
});

describe('Generated Sectors: assembler', () => {
  it('builds a valid, beatable level for 300 offline seeds', () => {
    for (let seed = 1; seed <= 300; seed += 1) {
      const plan = fallbackPlan(seed);
      expect(isSectorPlan(plan)).toBe(true);
      const level = buildSector(plan, seed);
      expect(validateLevel(level, level.id).errors).toEqual([]);
      const rings = (level.objects ?? []).filter((o) => o.type === 'ring');
      expect(rings.map((r) => r.letter).join('')).toBe(plan.code);
      expect((level.objects ?? []).filter((o) => o.type === 'goal')).toHaveLength(1);
    }
  });

  it('is deterministic: the same seed gives the same level', () => {
    expect(buildSector(fallbackPlan(42), 42)).toEqual(buildSector(fallbackPlan(42), 42));
    expect(fallbackPlan(42)).not.toEqual(fallbackPlan(43));
  });
});

describe('Generated Sectors: AI with offline fallback', () => {
  it('uses a valid AI plan', async () => {
    stubGateway(GOOD);
    const sector = await generateSector(7, true);
    expect(sector.source).toBe('ai');
    expect(sector.level.name).toBe('Dead Relay');
    expect(sector.level.code).toBe('PING');
  });

  it('retries once with the schema errors, then accepts the fix', async () => {
    const fetchMock = stubGateway({ ...GOOD, code: 'lowercase' }, GOOD);
    const sector = await generateSector(8, true);
    expect(sector.source).toBe('ai');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const retryBody = String(fetchMock.mock.calls[1]?.[1]?.body ?? '');
    expect(retryBody).toMatch(/rejected/);
  });

  it('falls back to the seeded plan on prose, bad plans or a dead gateway', async () => {
    stubGateway('Sure! Here is a level...', { segments: ['lava'] });
    expect((await generateSector(9, true)).source).toBe('offline');

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('connection refused');
      }),
    );
    const offline = await generateSector(9, true);
    expect(offline.source).toBe('offline');
    expect(offline.level).toEqual(buildSector(fallbackPlan(9), 9));
  });
});

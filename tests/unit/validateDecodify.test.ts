import { describe, expect, it } from 'vitest';
import { validateLevel } from '@/utils/validateLevel';

function level(objects: object[], extra: object = {}) {
  return {
    id: 't',
    world: 1,
    name: 'Test',
    playerStart: { x: 1, y: 1 },
    legend: { '#': 'solid' },
    map: ['......', '......', '######'],
    objects: [{ type: 'goal', x: 4, y: 1, locked: true }, ...objects],
    ...extra,
  };
}

const ring = (index: number, letter: string) => ({ type: 'ring', x: 2, y: 1, index, letter });

describe('validator: Decodify rules (no softlocks)', () => {
  it('accepts rings that spell the code word', () => {
    const { errors } = validateLevel(level([ring(0, 'G'), ring(1, 'O')], { code: 'GO' }));
    expect(errors).toEqual([]);
  });

  it('rejects a locked gate with nothing to unlock it', () => {
    const { errors } = validateLevel(level([]));
    expect(errors.join()).toMatch(/softlock/);
  });

  it('rejects a ring whose letter is not in the word', () => {
    const { errors } = validateLevel(level([ring(0, 'G'), ring(1, 'X')], { code: 'GO' }));
    expect(errors.join()).toMatch(/ring 1/);
  });

  it('rejects a missing ring', () => {
    const { errors } = validateLevel(level([ring(0, 'B')], { code: 'BOOT' }));
    expect(errors.join()).toMatch(/4 letters but the level has 1 rings/);
  });

  it('rejects bad pads, power-ups and upgrades', () => {
    const { errors } = validateLevel(
      level(
        [
          ring(0, 'A'),
          { type: 'pad.size', x: 1, y: 1, to: 'huge' },
          { type: 'powerup', x: 1, y: 1, kind: 'laser' },
        ],
        { code: 'A', upgrade: 'fly' },
      ),
    );
    expect(errors.length).toBe(3);
  });
});

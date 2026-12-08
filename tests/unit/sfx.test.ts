import { describe, expect, it } from 'vitest';
import { SOUNDS, sfx } from '@/systems/Sfx';

describe('Sfx', () => {
  it('is a silent no-op without Web Audio (tests, old browsers)', () => {
    expect(() => sfx.play('coin')).not.toThrow();
  });

  it('toggles mute', () => {
    const before = sfx.muted;
    expect(sfx.toggleMute()).toBe(!before);
    sfx.setMuted(before);
    expect(sfx.muted).toBe(before);
  });

  it('only defines short, audible notes', () => {
    for (const [name, notes] of Object.entries(SOUNDS)) {
      expect(notes.length, name).toBeGreaterThan(0);
      for (const note of notes) {
        expect(note.d, name).toBeGreaterThan(0);
        expect((note.at ?? 0) + note.d, name).toBeLessThanOrEqual(1);
        if (note.wave !== 'noise') expect(note.f, name).toBeGreaterThan(20);
      }
    }
  });
});

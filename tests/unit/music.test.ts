import { describe, expect, it } from 'vitest';
import { bassNote, leadNote, midiToHz, music, TRACKS } from '@/systems/Music';

describe('Music', () => {
  it('converts MIDI notes to frequency', () => {
    expect(midiToHz(69)).toBeCloseTo(440);
    expect(midiToHz(81)).toBeCloseTo(880);
  });

  it('builds lead and bass notes from the chord', () => {
    const am = [57, 60, 64];
    expect(leadNote(am, 0)).toBe(69);
    expect(leadNote(am, 3)).toBe(81);
    expect(bassNote(am, 0)).toBe(45);
    expect(bassNote(am, 1)).toBe(52);
  });

  it('every track has 16-step bars', () => {
    for (const [name, track] of Object.entries(TRACKS)) {
      expect(track.lead.length, name).toBe(16);
      expect(track.bass.length, name).toBe(16);
      expect(track.hat.length, name).toBe(16);
      expect(track.chords.length, name).toBeGreaterThan(0);
    }
  });

  it('is a silent no-op without Web Audio', () => {
    expect(() => music.play('boss')).not.toThrow();
    music.stop();
  });
});

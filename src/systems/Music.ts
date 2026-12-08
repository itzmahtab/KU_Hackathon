import { bus } from '@/core/EventBus';
import { sfx } from '@/systems/Sfx';

/**
 * Background music: a tiny chiptune sequencer on top of Web Audio.
 *
 * Like the sound effects, there are no audio files: each track is a chord
 * progression, a bass pattern, an arpeggio pattern and a hi-hat pattern,
 * scheduled a little ahead of time with the AudioContext clock (so the beat
 * stays steady even when the game hitches).
 *
 *   music.play('valley');   // same track again = keeps playing
 *   music.duck(true);       // quieter while paused
 *
 * `M` mutes everything (sound effects too); `N` toggles only the music.
 * Both are saved. Browsers start audio after the first key press or click.
 */

export type TrackName = 'menu' | 'valley' | 'network' | 'boss';

interface Track {
  bpm: number;
  /** One chord per bar, as MIDI notes [root, third, fifth]. */
  chords: number[][];
  /** 16 steps per bar. Index into chord tones (3 = root an octave up…), null = rest. */
  lead: Array<number | null>;
  /** 16 steps per bar. 0 = root, 1 = fifth, 2 = octave, null = rest. */
  bass: Array<number | null>;
  /** 16 steps per bar: 'x' = closed hat, 'o' = accent, '.' = rest. */
  hat: string;
  leadWave: OscillatorType;
  bassWave: OscillatorType;
  leadVol: number;
}

const _ = null;

export const TRACKS: Record<TrackName, Track> = {
  // Title, level select, ending: calm, Am F C G.
  menu: {
    bpm: 96,
    chords: [
      [57, 60, 64],
      [53, 57, 60],
      [48, 52, 55],
      [55, 59, 62],
    ],
    lead: [0, _, 2, _, 4, _, 2, _, 3, _, 2, _, 1, _, _, _],
    bass: [0, _, _, _, 1, _, _, _, 0, _, _, _, 1, _, 2, _],
    hat: '....x.......x...',
    leadWave: 'triangle',
    bassWave: 'triangle',
    leadVol: 0.5,
  },
  // World 1, Signal Valley: bright and bouncy, C G Am F.
  valley: {
    bpm: 128,
    chords: [
      [48, 52, 55],
      [43, 47, 50],
      [45, 48, 52],
      [41, 45, 48],
    ],
    lead: [3, _, 4, 5, _, 4, 3, _, 5, _, 4, _, 3, 2, _, _],
    bass: [0, _, 2, _, 0, _, 2, _, 0, _, 2, _, 1, _, 2, _],
    hat: 'x.x.x.x.x.x.x.x.',
    leadWave: 'square',
    bassWave: 'triangle',
    leadVol: 0.32,
  },
  // World 2, Amber Network: driving minor, Am F G Em.
  network: {
    bpm: 138,
    chords: [
      [45, 48, 52],
      [41, 45, 48],
      [43, 47, 50],
      [40, 43, 47],
    ],
    lead: [0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 4, 3, 2, 1, 2, 3],
    bass: [0, _, 0, _, 2, _, 0, _, 0, _, 0, _, 2, _, 1, _],
    hat: 'x.o.x.o.x.o.x.oo',
    leadWave: 'square',
    bassWave: 'square',
    leadVol: 0.22,
  },
  // The Corruptor: fast and tense, Dm Bb Gm A.
  boss: {
    bpm: 160,
    chords: [
      [50, 53, 57],
      [46, 50, 53],
      [43, 46, 50],
      [45, 49, 52],
    ],
    lead: [3, 2, 1, 0, 3, 2, 1, 0, 4, 3, 2, 1, 5, 4, 3, 2],
    bass: [0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 2, 0, 1, 1, 2, 2],
    hat: 'xxoxxxoxxxoxxxoo',
    leadWave: 'sawtooth',
    bassWave: 'square',
    leadVol: 0.18,
  },
};

const MUSIC_KEY = 'decodify.music.v1';
const MUSIC_VOLUME = 0.12;
const LOOKAHEAD_S = 0.15;
const TICK_MS = 30;

export function midiToHz(note: number): number {
  return 440 * Math.pow(2, (note - 69) / 12);
}

/** The MIDI note of a lead step on a chord (index 3 = root an octave up). */
export function leadNote(chord: number[], index: number): number {
  return chord[index % 3] + 12 * Math.floor(index / 3) + 12;
}

/** The MIDI note of a bass step on a chord. */
export function bassNote(chord: number[], index: number): number {
  return chord[0] - 12 + (index === 1 ? 7 : index === 2 ? 12 : 0);
}

class Music {
  private track?: TrackName;
  private gain: GainNode | null = null;
  private timer?: ReturnType<typeof setInterval>;
  private step = 0;
  private nextTime = 0;
  private ducked = false;
  private _enabled = true;

  constructor() {
    this._enabled = readEnabled();
    if (typeof window === 'undefined') return;
    window.addEventListener('keydown', (event) => {
      if (event.code !== 'KeyN' || event.repeat) return;
      this.setEnabled(!this._enabled);
      bus.emit('toast', { text: this._enabled ? 'Music on  (N)' : 'Music off  (N)' });
    });
    bus.on('sound:muted', () => this.applyVolume());
  }

  get enabled(): boolean {
    return this._enabled;
  }

  get current(): TrackName | undefined {
    return this.track;
  }

  setEnabled(enabled: boolean): void {
    this._enabled = enabled;
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(MUSIC_KEY, enabled ? '1' : '0');
    } catch {
      // Not saved in private mode.
    }
    this.applyVolume();
  }

  /** Start a track. Asking for the track that is already playing does nothing. */
  play(name: TrackName): void {
    if (this.track === name && this.timer) return;
    this.track = name;
    const ctx = sfx.audio();
    if (!ctx) return;
    if (!this.gain) {
      this.gain = ctx.createGain();
      this.gain.connect(ctx.destination);
    }
    this.applyVolume();
    this.step = 0;
    this.nextTime = ctx.currentTime + 0.05;
    if (!this.timer) this.timer = setInterval(() => this.schedule(), TICK_MS);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
    this.track = undefined;
  }

  /** Quieter while paused. */
  duck(on: boolean): void {
    this.ducked = on;
    this.applyVolume();
  }

  private applyVolume(): void {
    const ctx = sfx.audio();
    if (!ctx || !this.gain) return;
    const target = !this._enabled || sfx.muted ? 0 : MUSIC_VOLUME * (this.ducked ? 0.35 : 1);
    this.gain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
  }

  private schedule(): void {
    const ctx = sfx.audio();
    if (!ctx || !this.gain || !this.track) return;
    // A suspended context (no click yet) has a frozen clock: wait for it.
    if (ctx.state !== 'running') {
      this.nextTime = ctx.currentTime + 0.05;
      return;
    }
    // Fell behind (tab in the background): skip ahead instead of bursting.
    if (this.nextTime < ctx.currentTime - 0.2) this.nextTime = ctx.currentTime + 0.05;

    const track = TRACKS[this.track];
    const stepTime = 60 / track.bpm / 4;
    while (this.nextTime < ctx.currentTime + LOOKAHEAD_S) {
      this.playStep(ctx, track, this.step, this.nextTime, stepTime);
      this.step = (this.step + 1) % (16 * track.chords.length);
      this.nextTime += stepTime;
    }
  }

  private playStep(ctx: AudioContext, track: Track, step: number, at: number, len: number): void {
    const chord = track.chords[Math.floor(step / 16) % track.chords.length];
    const i = step % 16;
    const lead = track.lead[i];
    if (lead !== null && lead !== undefined) {
      this.tone(ctx, midiToHz(leadNote(chord, lead)), at, len * 0.9, track.leadWave, track.leadVol);
    }
    const bass = track.bass[i];
    if (bass !== null && bass !== undefined) {
      this.tone(ctx, midiToHz(bassNote(chord, bass)), at, len * 1.6, track.bassWave, 0.55);
    }
    const hat = track.hat[i];
    if (hat === 'x' || hat === 'o') this.hat(ctx, at, hat === 'o' ? 0.22 : 0.12);
  }

  private tone(
    ctx: AudioContext,
    hz: number,
    at: number,
    len: number,
    wave: OscillatorType,
    vol: number,
  ): void {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(hz, at);
    env.gain.setValueAtTime(0.0001, at);
    env.gain.exponentialRampToValueAtTime(vol, at + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, at + len);
    osc.connect(env).connect(this.gain!);
    osc.start(at);
    osc.stop(at + len + 0.02);
    osc.onended = () => {
      osc.disconnect();
      env.disconnect();
    };
  }

  private hat(ctx: AudioContext, at: number, vol: number): void {
    const length = Math.floor(ctx.sampleRate * 0.03);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let k = 0; k < length; k++) data[k] = (Math.random() * 2 - 1) * (1 - k / length);
    const src = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();
    filter.type = 'highpass';
    filter.frequency.value = 6000;
    env.gain.value = vol;
    src.buffer = buffer;
    src.connect(filter).connect(env).connect(this.gain!);
    src.start(at);
    src.onended = () => {
      src.disconnect();
      filter.disconnect();
      env.disconnect();
    };
  }
}

function readEnabled(): boolean {
  try {
    return typeof localStorage === 'undefined' || localStorage.getItem(MUSIC_KEY) !== '0';
  } catch {
    return true;
  }
}

export const music = new Music();

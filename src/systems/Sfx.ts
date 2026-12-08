import { bus } from '@/core/EventBus';

/**
 * Retro sound effects, synthesised at runtime with the Web Audio API.
 *
 * There are no audio files: every sound is a few short oscillator notes, so
 * there is nothing to license, nothing to download and nothing that can fail
 * to load. If Web Audio is missing (old browser, Node tests) every call is a
 * silent no-op, so the game never depends on sound.
 *
 *   import { sfx } from '@/systems/Sfx';
 *   sfx.play('coin');
 *
 * `M` toggles mute anywhere; the choice is saved in localStorage.
 */

export type SfxName =
  | 'jump'
  | 'bounce'
  | 'charge'
  | 'coin'
  | 'ring'
  | 'stomp'
  | 'slam'
  | 'dash'
  | 'hurt'
  | 'die'
  | 'spring'
  | 'gate'
  | 'checkpoint'
  | 'shrink'
  | 'grow'
  | 'gem'
  | 'powerup'
  | 'boss-hit'
  | 'select'
  | 'confirm'
  | 'pause'
  | 'jingle'
  | 'gameover';

type Wave = OscillatorType | 'noise';

/** One note of a sound: a frequency sweep with a short volume envelope. */
export interface Note {
  /** Start frequency, Hz (ignored for noise). */
  f: number;
  /** End frequency, Hz. Defaults to `f` (no sweep). */
  to?: number;
  /** Length, seconds. */
  d: number;
  /** Delay from the start of the sound, seconds. */
  at?: number;
  wave?: Wave;
  /** Peak volume 0..1 (before the master volume). */
  v?: number;
}

/** The sound bank. Tweak freely: a sound is just data. */
export const SOUNDS: Record<SfxName, Note[]> = {
  jump: [{ f: 320, to: 640, d: 0.11, wave: 'square', v: 0.35 }],
  bounce: [{ f: 220, to: 420, d: 0.08, wave: 'triangle', v: 0.45 }],
  charge: [{ f: 180, to: 520, d: 0.35, wave: 'triangle', v: 0.3 }],
  coin: [
    { f: 988, d: 0.06, wave: 'square', v: 0.3 },
    { f: 1319, d: 0.12, at: 0.06, wave: 'square', v: 0.3 },
  ],
  ring: [
    { f: 660, d: 0.07, wave: 'triangle', v: 0.4 },
    { f: 880, d: 0.07, at: 0.07, wave: 'triangle', v: 0.4 },
    { f: 1320, d: 0.14, at: 0.14, wave: 'triangle', v: 0.4 },
  ],
  stomp: [
    { f: 300, to: 90, d: 0.12, wave: 'square', v: 0.4 },
    { f: 0, d: 0.06, wave: 'noise', v: 0.25 },
  ],
  slam: [
    { f: 160, to: 40, d: 0.25, wave: 'square', v: 0.5 },
    { f: 0, d: 0.2, wave: 'noise', v: 0.4 },
  ],
  dash: [
    { f: 0, d: 0.14, wave: 'noise', v: 0.3 },
    { f: 500, to: 900, d: 0.1, wave: 'sawtooth', v: 0.15 },
  ],
  hurt: [
    { f: 440, to: 160, d: 0.18, wave: 'sawtooth', v: 0.35 },
    { f: 0, d: 0.08, wave: 'noise', v: 0.2 },
  ],
  die: [
    { f: 523, to: 440, d: 0.12, wave: 'square', v: 0.35 },
    { f: 392, to: 330, d: 0.12, at: 0.13, wave: 'square', v: 0.35 },
    { f: 262, to: 110, d: 0.35, at: 0.26, wave: 'square', v: 0.35 },
  ],
  spring: [{ f: 200, to: 900, d: 0.22, wave: 'square', v: 0.3 }],
  gate: [
    { f: 392, d: 0.1, wave: 'square', v: 0.3 },
    { f: 523, d: 0.1, at: 0.1, wave: 'square', v: 0.3 },
    { f: 784, d: 0.25, at: 0.2, wave: 'square', v: 0.3 },
  ],
  checkpoint: [
    { f: 587, d: 0.08, wave: 'triangle', v: 0.4 },
    { f: 880, d: 0.18, at: 0.08, wave: 'triangle', v: 0.4 },
  ],
  shrink: [{ f: 700, to: 300, d: 0.15, wave: 'triangle', v: 0.4 }],
  grow: [{ f: 250, to: 600, d: 0.18, wave: 'triangle', v: 0.4 }],
  gem: [
    { f: 1047, d: 0.08, wave: 'triangle', v: 0.35 },
    { f: 1319, d: 0.08, at: 0.08, wave: 'triangle', v: 0.35 },
    { f: 1568, d: 0.08, at: 0.16, wave: 'triangle', v: 0.35 },
    { f: 2093, d: 0.3, at: 0.24, wave: 'triangle', v: 0.35 },
  ],
  powerup: [
    { f: 330, to: 660, d: 0.1, wave: 'square', v: 0.3 },
    { f: 440, to: 880, d: 0.1, at: 0.1, wave: 'square', v: 0.3 },
    { f: 660, to: 1320, d: 0.16, at: 0.2, wave: 'square', v: 0.3 },
  ],
  'boss-hit': [
    { f: 120, to: 50, d: 0.3, wave: 'sawtooth', v: 0.5 },
    { f: 0, d: 0.25, wave: 'noise', v: 0.4 },
  ],
  select: [{ f: 660, d: 0.04, wave: 'square', v: 0.2 }],
  confirm: [
    { f: 660, d: 0.05, wave: 'square', v: 0.25 },
    { f: 990, d: 0.09, at: 0.05, wave: 'square', v: 0.25 },
  ],
  pause: [{ f: 520, to: 260, d: 0.12, wave: 'triangle', v: 0.3 }],
  jingle: [
    { f: 523, d: 0.1, wave: 'square', v: 0.3 },
    { f: 659, d: 0.1, at: 0.11, wave: 'square', v: 0.3 },
    { f: 784, d: 0.1, at: 0.22, wave: 'square', v: 0.3 },
    { f: 1047, d: 0.35, at: 0.33, wave: 'square', v: 0.3 },
  ],
  gameover: [
    { f: 392, d: 0.18, wave: 'triangle', v: 0.4 },
    { f: 330, d: 0.18, at: 0.2, wave: 'triangle', v: 0.4 },
    { f: 262, d: 0.5, at: 0.4, wave: 'triangle', v: 0.4 },
  ],
};

export const MUTE_KEY = 'decodify.mute.v1';
const MASTER_VOLUME = 0.35;

type AudioCtor = new () => AudioContext;

class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private _muted = false;

  constructor() {
    this._muted = readMuted();
    if (typeof window === 'undefined') return;
    window.addEventListener('keydown', this.onKeyDown);
    // Browsers only let audio start after a user gesture.
    window.addEventListener('pointerdown', this.unlock);
    window.addEventListener('keydown', this.unlock);
  }

  get muted(): boolean {
    return this._muted;
  }

  setMuted(muted: boolean): void {
    this._muted = muted;
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    } catch {
      // Private mode: the choice just will not persist.
    }
    bus.emit('sound:muted', { muted });
  }

  toggleMute(): boolean {
    this.setMuted(!this._muted);
    return this._muted;
  }

  /** Play a sound. Never throws; silent when muted or unsupported. */
  play(name: SfxName): void {
    if (this._muted) return;
    const ctx = this.context();
    if (!ctx || !this.master) return;
    try {
      const now = ctx.currentTime;
      for (const note of SOUNDS[name]) this.playNote(ctx, this.master, note, now);
    } catch {
      // A sound must never break the game.
    }
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.code !== 'KeyM' || event.repeat) return;
    const muted = this.toggleMute();
    bus.emit('toast', { text: muted ? 'Sound off  (M)' : 'Sound on  (M)' });
  };

  private unlock = (): void => {
    const ctx = this.context();
    if (ctx && ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
  };

  /** The shared AudioContext (created on first use), for the music player. */
  audio(): AudioContext | null {
    return this.context();
  }

  private context(): AudioContext | null {
    if (this.ctx) return this.ctx;
    if (typeof window === 'undefined') return null;
    const Ctor =
      (window as unknown as { AudioContext?: AudioCtor }).AudioContext ??
      (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = MASTER_VOLUME;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
    return this.ctx;
  }

  private noiseBuffer(ctx: AudioContext): AudioBuffer {
    if (!this.noise) {
      const length = Math.floor(ctx.sampleRate * 0.5);
      this.noise = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    }
    return this.noise;
  }

  private playNote(ctx: AudioContext, out: AudioNode, note: Note, now: number): void {
    const start = now + (note.at ?? 0);
    const end = start + note.d;
    const gain = ctx.createGain();
    const peak = note.v ?? 0.3;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(peak, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    gain.connect(out);

    let source: AudioScheduledSourceNode;
    if (note.wave === 'noise') {
      const buffer = ctx.createBufferSource();
      buffer.buffer = this.noiseBuffer(ctx);
      source = buffer;
    } else {
      const osc = ctx.createOscillator();
      osc.type = note.wave ?? 'square';
      osc.frequency.setValueAtTime(note.f, start);
      if (note.to !== undefined && note.to !== note.f) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(1, note.to), end);
      }
      source = osc;
    }
    source.connect(gain);
    source.start(start);
    source.stop(end + 0.02);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
    };
  }
}

function readMuted(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export const sfx = new Sfx();

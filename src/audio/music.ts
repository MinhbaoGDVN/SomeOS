import { getAudioCtx } from './sound';

/** [tần số Hz, số phách]; tần số 0 là khoảng lặng. */
export type Note = [number, number];

export interface Track {
  id: string;
  title: string;
  artist: string;
  bpm: number;
  wave: OscillatorType;
  notes: Note[];
  color: string;
}

const R = 0;
const N = {
  C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196, A3: 220, B3: 246.94,
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392, A4: 440, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880, C6: 1046.5,
};

const lofiSeq: Note[] = [
  [N.A4, 1], [N.C5, 1], [N.E5, 1], [N.D5, 1], [N.C5, 1], [N.A4, 1], [N.G4, 1], [R, 1],
  [N.F4, 1], [N.A4, 1], [N.C5, 1], [N.B4, 1], [N.A4, 1], [N.G4, 1], [N.E4, 2], [R, 1],
  [N.D4, 1], [N.E4, 1], [N.G4, 1], [N.A4, 2], [N.G4, 1], [N.E4, 1], [N.D4, 2], [R, 2],
];

const chipSeq: Note[] = [
  [N.C5, 0.5], [N.E5, 0.5], [N.G5, 0.5], [N.E5, 0.5], [N.C5, 0.5], [N.E5, 0.5], [N.G5, 0.5], [N.C6, 0.5],
  [N.A5, 0.5], [N.G5, 0.5], [N.E5, 0.5], [N.G5, 0.5], [N.F5, 0.5], [N.D5, 0.5], [N.B4, 0.5], [N.D5, 0.5],
];

const driftSeq: Note[] = [
  [N.E4, 2], [N.G4, 1], [N.A4, 1], [N.B4, 2], [N.A4, 1], [N.G4, 1], [N.E4, 2], [N.D4, 2],
  [N.C4, 2], [N.D4, 1], [N.E4, 1], [N.G4, 2], [N.E4, 2], [R, 2],
];

export const TRACKS: Track[] = [
  { id: 'lofi', title: 'Sao Băng Lo-fi', artist: 'Sandbox Records', bpm: 84, wave: 'triangle', notes: lofiSeq, color: 'linear-gradient(135deg,#a78bfa,#6366f1)' },
  { id: 'chip', title: 'Pixel Parade', artist: '8-bit Crew', bpm: 150, wave: 'square', notes: [...chipSeq, ...chipSeq], color: 'linear-gradient(135deg,#f472b6,#fb7185)' },
  { id: 'drift', title: 'Trôi Nhẹ', artist: 'Soft Waves', bpm: 92, wave: 'sine', notes: driftSeq, color: 'linear-gradient(135deg,#5eead4,#38bdf8)' },
];

export function trackLength(t: Track): number {
  return t.notes.reduce((s, [, beats]) => s + (beats * 60) / t.bpm, 0);
}

/** Trình phát chiptune đơn giản: lên lịch các nốt bằng Oscillator. */
class MusicPlayer {
  private nodes: { osc: OscillatorNode; gain: GainNode }[] = [];
  private master: GainNode | null = null;
  private track: Track | null = null;
  private startAt = 0;
  private offset = 0;
  private playing = false;
  private timer: number | undefined;
  onEnded: (() => void) | undefined;

  get isPlaying() {
    return this.playing;
  }

  position(): number {
    const c = getAudioCtx();
    if (!this.playing || !c || !this.track) return this.offset;
    return Math.min(this.offset + (c.currentTime - this.startAt), trackLength(this.track));
  }

  play(track: Track, from = 0) {
    const c = getAudioCtx();
    if (!c) return;
    this.stopNodes();
    window.clearTimeout(this.timer);

    if (!this.master) {
      this.master = c.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(c.destination);
    }

    this.track = track;
    this.offset = from;
    this.playing = true;
    this.startAt = c.currentTime;

    let t = 0;
    for (const [freq, beats] of track.notes) {
      const dur = (beats * 60) / track.bpm;
      const end = t + dur;
      if (freq > 0 && end > from) {
        const when = c.currentTime + Math.max(0, t - from);
        const len = end - Math.max(t, from);
        this.scheduleNote(c, freq, when, len, track.wave);
      }
      t = end;
    }

    const total = trackLength(track);
    this.timer = window.setTimeout(() => {
      this.playing = false;
      this.offset = total;
      this.onEnded?.();
    }, (total - from) * 1000);
  }

  pause() {
    if (!this.playing) return;
    this.offset = this.position();
    this.playing = false;
    window.clearTimeout(this.timer);
    this.stopNodes();
  }

  /** Đặt vị trí phát mà không bật nhạc (dùng khi tua lúc đang dừng). */
  setOffset(t: number) {
    this.offset = t;
  }

  stop() {
    this.pause();
    this.offset = 0;
  }

  private scheduleNote(c: AudioContext, freq: number, when: number, len: number, wave: OscillatorType) {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = wave;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(0.18, when + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + len);
    osc.connect(gain).connect(this.master!);
    osc.start(when);
    osc.stop(when + len + 0.05);
    this.nodes.push({ osc, gain });
  }

  private stopNodes() {
    for (const { osc, gain } of this.nodes) {
      try {
        osc.stop();
      } catch {
        // Nốt đã dừng từ trước.
      }
      gain.disconnect();
    }
    this.nodes = [];
  }
}

export const musicPlayer = new MusicPlayer();

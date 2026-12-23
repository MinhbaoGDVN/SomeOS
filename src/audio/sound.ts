/** Âm thanh UI bằng Web Audio API. AudioContext chỉ tạo sau thao tác đầu tiên của người dùng. */

let ctx: AudioContext | null = null;
let enabled = true;

export function setSoundEnabled(on: boolean) {
  enabled = on;
}

export function getAudioCtx(): AudioContext | null {
  if (!ctx) {
    const AC =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq: number, dur: number, type: OscillatorType, vol: number, delay = 0, endFreq?: number) {
  const c = getAudioCtx();
  if (!c) return;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  click: () => {
    if (enabled) tone(1200, 0.035, 'sine', 0.05);
  },
  open: () => {
    if (enabled) tone(480, 0.16, 'sine', 0.08, 0, 960);
  },
  notify: () => {
    if (!enabled) return;
    tone(880, 0.12, 'sine', 0.07);
    tone(1320, 0.18, 'sine', 0.06, 0.11);
  },
  error: () => {
    if (enabled) tone(220, 0.22, 'square', 0.035, 0, 180);
  },
};

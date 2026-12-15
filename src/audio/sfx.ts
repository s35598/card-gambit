/**
 * Sound kit: synthesized blips (a few oscillators with envelopes, no files)
 * plus a couple of recorded chiptune samples from public/fx/.
 *
 * Nothing makes a sound, and no AudioContext exists, until the first user
 * interaction (pointer or key). Sound on/off and volume persist in localStorage.
 */

const MUTE_KEY = 'card-gambit:muted';
const VOLUME_KEY = 'card-gambit:volume';
const MASTER_SCALE = 0.5;

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // storage may be unavailable (private mode); the setting still works for the session
  }
}

function clamp01(x: number): number {
  return Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0.7;
}

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let unlocked = false;
let muted = readStorage(MUTE_KEY) === '1';
let volume = clamp01(Number(readStorage(VOLUME_KEY) ?? 0.7));
const listeners = new Set<() => void>();

export interface SoundSettings {
  on: boolean;
  volume: number;
  /** False until the first pointer/key interaction; browsers block audio before that. */
  unlocked: boolean;
}
let snapshot: SoundSettings = { on: !muted, volume, unlocked };

function notify() {
  snapshot = { on: !muted, volume, unlocked };
  listeners.forEach((fn) => fn());
}

function audio(): AudioContext | null {
  if (muted || !unlocked || volume === 0) return null;
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null;
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = volume * MASTER_SCALE;
    master.connect(ctx.destination);
    void loadSamples(ctx);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function unlock() {
  if (unlocked) return;
  unlocked = true;
  ['pointerdown', 'keydown', 'touchend'].forEach((type) => window.removeEventListener(type, unlock, true));
  audio();
  notify();
}

if (typeof window !== 'undefined') {
  ['pointerdown', 'keydown', 'touchend'].forEach((type) => window.addEventListener(type, unlock, true));
}

export function getSoundSettings(): SoundSettings {
  return snapshot;
}

export function onSoundChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function isMuted(): boolean {
  return muted;
}

export function setMuted(value: boolean): void {
  muted = value;
  writeStorage(MUTE_KEY, value ? '1' : '0');
  if (muted) stopAllSamples();
  else audio();
  notify();
}

export function setVolume(value: number): void {
  volume = clamp01(value);
  writeStorage(VOLUME_KEY, String(Math.round(volume * 100) / 100));
  if (ctx && master) master.gain.setTargetAtTime(volume * MASTER_SCALE, ctx.currentTime, 0.02);
  if (volume === 0) stopAllSamples();
  else audio();
  notify();
}

/* ---------- Recorded samples (public/fx/<name>.ogg, .m4a fallback) ---------- */

export type SampleName =
  | 'joker-trigger'
  | 'big-win'
  | 'boss-intro'
  | 'card-burn'
  | 'game-over'
  | 'level-up'
  | 'shop-buy';
const SAMPLE_NAMES: SampleName[] = [
  'joker-trigger',
  'big-win',
  'boss-intro',
  'card-burn',
  'game-over',
  'level-up',
  'shop-buy',
];
const buffers = new Map<SampleName, AudioBuffer>();
const playing = new Map<SampleName, { src: AudioBufferSourceNode; gain: GainNode }>();

function sampleExt(): string {
  const probe = document.createElement('audio');
  return probe.canPlayType('audio/ogg; codecs="opus"') ? 'ogg' : 'm4a';
}

async function loadSamples(ac: AudioContext) {
  const ext = sampleExt();
  await Promise.all(
    SAMPLE_NAMES.map(async (name) => {
      try {
        const res = await fetch(`${import.meta.env.BASE_URL}fx/${name}.${ext}`);
        if (!res.ok) return;
        buffers.set(name, await ac.decodeAudioData(await res.arrayBuffer()));
      } catch {
        // A missing or undecodable sample just stays silent; the synth sounds still play.
      }
    }),
  );
}

function stopSample(name: SampleName, fade = 0.06) {
  const cur = playing.get(name);
  if (!cur || !ctx) return;
  const t = ctx.currentTime;
  cur.gain.gain.cancelScheduledValues(t);
  cur.gain.gain.setValueAtTime(cur.gain.gain.value, t);
  cur.gain.gain.linearRampToValueAtTime(0, t + fade);
  cur.src.stop(t + fade + 0.01);
  playing.delete(name);
}

function stopAllSamples() {
  SAMPLE_NAMES.forEach((n) => stopSample(n, 0.03));
}

/**
 * Plays a recorded sample. A sample never overlaps itself: retriggering fades
 * out the running copy first. Returns false if it could not play (sound off,
 * not unlocked yet, or the file is unavailable) so callers can fall back.
 */
export function playSample(name: SampleName, gainValue = 1): boolean {
  const ac = audio();
  const buffer = buffers.get(name);
  if (!ac || !master || !buffer) return false;
  stopSample(name);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const gain = ac.createGain();
  gain.gain.value = gainValue;
  src.connect(gain).connect(master);
  src.onended = () => {
    if (playing.get(name)?.src === src) playing.delete(name);
  };
  src.start();
  playing.set(name, { src, gain });
  return true;
}

interface ToneOptions {
  freq: number;
  to?: number;
  type?: OscillatorType;
  duration?: number;
  delay?: number;
  volume?: number;
  attack?: number;
}

function tone({ freq, to, type = 'square', duration = 0.12, delay = 0, volume = 0.3, attack = 0.005 }: ToneOptions) {
  const ac = audio();
  if (!ac || !master) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t0 + duration);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(volume, t0 + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
}

function noise(duration = 0.15, volume = 0.2, delay = 0, highpass = 1200) {
  const ac = audio();
  if (!ac || !master) return;
  const t0 = ac.currentTime + delay;
  const buffer = ac.createBuffer(1, Math.floor(ac.sampleRate * duration), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.value = highpass;
  const gain = ac.createGain();
  gain.gain.value = volume;
  src.connect(filter).connect(gain).connect(master);
  src.start(t0);
}

const PENTATONIC = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const semis = (base: number, n: number) => base * Math.pow(2, n / 12);

export const sfx = {
  select: () => tone({ freq: 660, to: 880, duration: 0.06, volume: 0.15 }),
  deselect: () => tone({ freq: 520, to: 400, duration: 0.06, volume: 0.12 }),
  deal: (i = 0) => noise(0.05, 0.08, i * 0.03, 3000),
  play: () => {
    noise(0.12, 0.15, 0, 2000);
    tone({ freq: 220, to: 440, duration: 0.15, type: 'triangle', volume: 0.2 });
  },
  discard: () => {
    noise(0.18, 0.12, 0, 800);
    tone({ freq: 300, to: 150, duration: 0.18, type: 'sawtooth', volume: 0.08 });
  },
  chips: (step = 0) =>
    tone({ freq: semis(392, PENTATONIC[Math.min(step, PENTATONIC.length - 1)]), duration: 0.09, volume: 0.18 }),
  mult: (step = 0) =>
    tone({
      freq: semis(523, PENTATONIC[Math.min(step, PENTATONIC.length - 1)]),
      duration: 0.11,
      type: 'sawtooth',
      volume: 0.12,
    }),
  xmult: () => {
    tone({ freq: 440, to: 1320, duration: 0.25, type: 'sawtooth', volume: 0.15 });
    tone({ freq: 660, to: 1760, duration: 0.25, type: 'square', volume: 0.08, delay: 0.03 });
  },
  money: () => {
    tone({ freq: 1318, duration: 0.07, volume: 0.15 });
    tone({ freq: 1760, duration: 0.12, volume: 0.15, delay: 0.07 });
  },
  buy: () => {
    tone({ freq: 784, duration: 0.07, volume: 0.15 });
    tone({ freq: 1046, duration: 0.07, volume: 0.15, delay: 0.06 });
    tone({ freq: 1568, duration: 0.12, volume: 0.15, delay: 0.12 });
  },
  sell: () => {
    tone({ freq: 1046, duration: 0.07, volume: 0.15 });
    tone({ freq: 784, duration: 0.1, volume: 0.15, delay: 0.06 });
  },
  shatter: () => {
    noise(0.35, 0.3, 0, 2500);
    tone({ freq: 2400, to: 600, duration: 0.3, type: 'triangle', volume: 0.1 });
  },
  levelUp: () => {
    [0, 4, 7, 12].forEach((n, i) => tone({ freq: semis(523, n), duration: 0.12, volume: 0.15, delay: i * 0.07 }));
  },
  total: () => {
    tone({ freq: 196, to: 392, duration: 0.35, type: 'sawtooth', volume: 0.18 });
    noise(0.3, 0.12, 0.05, 400);
  },
  win: () => {
    [0, 4, 7, 12, 16, 19, 24].forEach((n, i) =>
      tone({ freq: semis(392, n), duration: 0.16, volume: 0.15, delay: i * 0.08, type: 'square' }),
    );
  },
  lose: () => {
    [0, -3, -6, -12].forEach((n, i) =>
      tone({ freq: semis(330, n), duration: 0.3, volume: 0.15, delay: i * 0.18, type: 'triangle' }),
    );
  },
  error: () => tone({ freq: 140, duration: 0.15, type: 'square', volume: 0.12 }),
  click: () => tone({ freq: 900, duration: 0.03, volume: 0.08 }),
};

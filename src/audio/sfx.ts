/**
 * Sound kit: Kenney CC0 samples from public/sfx/ (ogg + m4a), plus improved
 * procedural fallbacks (layered oscillators, noise, ADSR, light reverb).
 *
 * FX video one-shots still live under public/fx/ and play through playSample.
 * Nothing makes a sound until the first user gesture. Mute/volume persist.
 */

import { getAudioContext, isAudioUnlocked, onAudioUnlock } from './context';
import { createCooldownGate, scoringPitchRate, varyPlayback } from './sfxUtil';

const MUTE_KEY = 'card-gambit:muted';
const VOLUME_KEY = 'card-gambit:volume';
/** Keep SFX below unity so ~70% UI volume sits comfortably against music at ~35%. */
const MASTER_SCALE = 0.45;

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
    // private mode / blocked storage — session still works
  }
}

function clamp01(x: number): number {
  return Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0.7;
}

let master: GainNode | null = null;
let muted = readStorage(MUTE_KEY) === '1';
let volume = clamp01(Number(readStorage(VOLUME_KEY) ?? 0.7));
const listeners = new Set<() => void>();
const cooldown = createCooldownGate(55, {
  chips: 38,
  mult: 55,
  xmult: 90,
  click: 70,
  hover: 90,
  select: 45,
  deal: 28,
  money: 70,
  thud: 45,
});

export interface SoundSettings {
  on: boolean;
  volume: number;
  /** False until the first pointer/key interaction; browsers block audio before that. */
  unlocked: boolean;
}
let snapshot: SoundSettings = { on: !muted, volume, unlocked: isAudioUnlocked() };

function notify() {
  snapshot = { on: !muted, volume, unlocked: isAudioUnlocked() };
  listeners.forEach((fn) => fn());
}

function audio(): AudioContext | null {
  if (muted || !isAudioUnlocked() || volume === 0) return null;
  const ctx = getAudioContext();
  if (!ctx) return null;
  if (!master) {
    master = ctx.createGain();
    master.gain.value = volume * MASTER_SCALE;
    master.connect(ctx.destination);
    void loadAllBuffers(ctx);
  }
  return ctx;
}

onAudioUnlock(() => {
  audio();
  notify();
});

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
  const ctx = getAudioContext();
  if (ctx && master) master.gain.setTargetAtTime(volume * MASTER_SCALE, ctx.currentTime, 0.02);
  if (volume === 0) stopAllSamples();
  else audio();
  notify();
}

/* ---------- Sample library (public/sfx + public/fx) ---------- */

/** Portrait-boss cinematic stems (keep in sync with fx.BOSS_FX_KEYS). */
const BOSS_FX_KEYS = ['depo', 'tenma', 'evgenci', 'bingol', 'megadepo', 'jojo', 'kopek'] as const;
const BOSS_FX_SAMPLES = BOSS_FX_KEYS.flatMap(
  (k) => [`${k}-intro`, `${k}-laugh`, `${k}-defeat`] as const,
);

/** One-shots used by the FX video pipeline (public/fx/). */
export type SampleName =
  | 'joker-trigger'
  | 'big-win'
  | 'boss-intro'
  | 'card-burn'
  | 'game-over'
  | 'level-up'
  | 'shop-buy'
  | (typeof BOSS_FX_SAMPLES)[number];

/** Gameplay foley from public/sfx/ (Kenney CC0). */
export type SfxSampleName =
  | 'card-slide'
  | 'card-slide-b'
  | 'card-place'
  | 'card-flip'
  | 'shuffle'
  | 'chip-clink'
  | 'chip-lay'
  | 'chip-stack'
  | 'coin'
  | 'click'
  | 'hover'
  | 'select'
  | 'confirm'
  | 'error'
  | 'glass'
  | 'cash-register'
  | 'lose-sting';

const FX_SAMPLES: SampleName[] = [
  'joker-trigger',
  'big-win',
  'boss-intro',
  'card-burn',
  'game-over',
  'level-up',
  'shop-buy',
  ...BOSS_FX_SAMPLES,
];

const SFX_SAMPLES: SfxSampleName[] = [
  'card-slide',
  'card-slide-b',
  'card-place',
  'card-flip',
  'shuffle',
  'chip-clink',
  'chip-lay',
  'chip-stack',
  'coin',
  'click',
  'hover',
  'select',
  'confirm',
  'error',
  'glass',
  'cash-register',
  'lose-sting',
];

type AnySample = SampleName | SfxSampleName;
const buffers = new Map<AnySample, AudioBuffer>();
const playing = new Map<string, { src: AudioBufferSourceNode; gain: GainNode }>();

function sampleExt(): string {
  const probe = document.createElement('audio');
  return probe.canPlayType('audio/ogg; codecs="opus"') || probe.canPlayType('audio/ogg') ? 'ogg' : 'm4a';
}

async function fetchBuffer(ac: AudioContext, folder: 'fx' | 'sfx', name: string): Promise<AudioBuffer | null> {
  const ext = sampleExt();
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}${folder}/${name}.${ext}`);
    if (!res.ok) return null;
    return await ac.decodeAudioData(await res.arrayBuffer());
  } catch {
    return null;
  }
}

async function loadAllBuffers(ac: AudioContext) {
  await Promise.all([
    ...FX_SAMPLES.map(async (name) => {
      const buf = await fetchBuffer(ac, 'fx', name);
      if (buf) buffers.set(name, buf);
    }),
    ...SFX_SAMPLES.map(async (name) => {
      const buf = await fetchBuffer(ac, 'sfx', name);
      if (buf) buffers.set(name, buf);
    }),
  ]);
}

function stopVoice(key: string, fade = 0.05) {
  const cur = playing.get(key);
  const ctx = getAudioContext();
  if (!cur || !ctx) return;
  const t = ctx.currentTime;
  cur.gain.gain.cancelScheduledValues(t);
  cur.gain.gain.setValueAtTime(Math.max(0.0001, cur.gain.gain.value), t);
  cur.gain.gain.linearRampToValueAtTime(0.0001, t + fade);
  try {
    cur.src.stop(t + fade + 0.01);
  } catch {
    /* already stopped */
  }
  playing.delete(key);
}

function stopAllSamples() {
  [...playing.keys()].forEach((k) => stopVoice(k, 0.03));
  cooldown.reset();
}

/**
 * Plays a recorded FX sample. Retriggering fades out the running copy first.
 * Returns false if unavailable so callers can fall back to synth.
 */
export function playSample(name: SampleName, gainValue = 1): boolean {
  return playBuffer(name, name, { gain: gainValue, exclusive: true });
}

interface PlayOpts {
  gain?: number;
  rate?: number;
  exclusive?: boolean;
  vary?: boolean;
}

function playBuffer(name: AnySample, voiceKey: string, opts: PlayOpts = {}): boolean {
  const ac = audio();
  const buffer = buffers.get(name);
  if (!ac || !master || !buffer) return false;
  const vary = opts.vary === false ? { rate: 1, gain: 1 } : varyPlayback();
  const rate = (opts.rate ?? 1) * vary.rate;
  const gainValue = (opts.gain ?? 1) * vary.gain;
  if (opts.exclusive !== false) stopVoice(voiceKey);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  src.playbackRate.value = rate;
  const gain = ac.createGain();
  gain.gain.value = gainValue;
  src.connect(gain).connect(master);
  src.onended = () => {
    if (playing.get(voiceKey)?.src === src) playing.delete(voiceKey);
  };
  src.start();
  playing.set(voiceKey, { src, gain });
  return true;
}

function trySfx(key: string, names: SfxSampleName[], opts: PlayOpts = {}): boolean {
  const now = performance.now();
  if (!cooldown.allow(key, now)) return false;
  for (const name of names) {
    if (playBuffer(name, `${key}:${name}`, { ...opts, exclusive: false })) {
      cooldown.mark(key, now);
      return true;
    }
  }
  return false;
}

/* ---------- Procedural synthesis (fallback + layered hits) ---------- */

interface ToneOptions {
  freq: number;
  to?: number;
  type?: OscillatorType;
  duration?: number;
  delay?: number;
  volume?: number;
  attack?: number;
  release?: number;
  filterFreq?: number;
}

function connectBus(node: AudioNode, ac: AudioContext) {
  if (!master) return;
  // Tiny one-tap delay for a cheap "room" without stacking reverb noise.
  const dry = ac.createGain();
  dry.gain.value = 0.85;
  const wet = ac.createGain();
  wet.gain.value = 0.12;
  const delay = ac.createDelay(0.2);
  delay.delayTime.value = 0.045;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 2800;
  node.connect(dry).connect(master);
  node.connect(filter).connect(delay).connect(wet).connect(master);
}

function tone({
  freq,
  to,
  type = 'triangle',
  duration = 0.12,
  delay = 0,
  volume = 0.22,
  attack = 0.008,
  release,
  filterFreq,
}: ToneOptions) {
  const ac = audio();
  if (!ac || !master) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + duration);
  const rel = release ?? duration * 0.55;
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(volume, t0 + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(attack + 0.01, duration - rel * 0.15));
  if (filterFreq) {
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    osc.connect(filter).connect(gain);
  } else {
    osc.connect(gain);
  }
  connectBus(gain, ac);
  osc.start(t0);
  osc.stop(t0 + duration + 0.03);
}

function noiseBurst(duration = 0.12, volume = 0.15, delay = 0, highpass = 1200, lowpass = 8000) {
  const ac = audio();
  if (!ac || !master) return;
  const t0 = ac.currentTime + delay;
  const buffer = ac.createBuffer(1, Math.floor(ac.sampleRate * duration), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    const env = 1 - i / data.length;
    data[i] = (Math.random() * 2 - 1) * env * env;
  }
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const hp = ac.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = highpass;
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = lowpass;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(volume, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  src.connect(hp).connect(lp).connect(gain);
  connectBus(gain, ac);
  src.start(t0);
}

/** Punchy sub hit under mult / x-mult. */
function thump(freq = 70, volume = 0.28) {
  tone({ freq, to: 40, type: 'sine', duration: 0.18, volume, attack: 0.004, filterFreq: 220 });
  noiseBurst(0.06, 0.08, 0, 80, 400);
}

const PENTATONIC = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const semis = (base: number, n: number) => base * Math.pow(2, n / 12);

function gated(key: string, fn: () => void): void {
  if (!cooldown.try(key, performance.now())) return;
  fn();
}

export const sfx = {
  select: () => {
    if (trySfx('select', ['select', 'click'], { gain: 0.55 })) return;
    gated('select', () => tone({ freq: 720, to: 960, duration: 0.05, volume: 0.12, type: 'triangle' }));
  },
  deselect: () => {
    if (trySfx('deselect', ['hover', 'click'], { gain: 0.4, rate: 0.9 })) return;
    gated('deselect', () => tone({ freq: 520, to: 360, duration: 0.06, volume: 0.1, type: 'triangle' }));
  },
  hover: () => {
    if (trySfx('hover', ['hover', 'click'], { gain: 0.28, rate: 1.05 })) return;
    gated('hover', () => tone({ freq: 880, duration: 0.025, volume: 0.05, type: 'sine' }));
  },
  deal: (i = 0) => {
    const name: SfxSampleName = i % 2 === 0 ? 'card-slide' : 'card-slide-b';
    if (trySfx('deal', [name, 'card-slide'], { gain: 0.7, rate: 1 + i * 0.015 })) return;
    gated('deal', () => {
      noiseBurst(0.05, 0.07, i * 0.028, 2500, 9000);
      tone({ freq: 180 + i * 8, duration: 0.04, volume: 0.06, type: 'triangle', delay: i * 0.028 });
    });
  },
  play: () => {
    if (trySfx('play', ['card-place', 'card-flip'], { gain: 0.75 })) {
      trySfx('play2', ['card-flip'], { gain: 0.35, rate: 1.08 });
      return;
    }
    gated('play', () => {
      noiseBurst(0.1, 0.12, 0, 1800, 7000);
      tone({ freq: 240, to: 420, duration: 0.12, type: 'triangle', volume: 0.16 });
    });
  },
  discard: () => {
    if (trySfx('discard', ['card-slide-b', 'card-slide'], { gain: 0.55, rate: 0.88 })) return;
    gated('discard', () => {
      noiseBurst(0.16, 0.1, 0, 600, 4000);
      tone({ freq: 280, to: 140, duration: 0.16, type: 'sawtooth', volume: 0.06, filterFreq: 900 });
    });
  },
  shuffle: () => {
    if (trySfx('shuffle', ['shuffle'], { gain: 0.65 })) return;
    gated('shuffle', () => {
      for (let i = 0; i < 5; i++) noiseBurst(0.05, 0.06, i * 0.04, 2000, 8000);
    });
  },
  chips: (step = 0) => {
    const rate = scoringPitchRate(step);
    if (trySfx('chips', ['chip-clink', 'chip-lay', 'chip-stack'], { gain: 0.7, rate })) return;
    gated('chips', () =>
      tone({
        freq: semis(392, PENTATONIC[Math.min(step, PENTATONIC.length - 1)]) * rate,
        duration: 0.08,
        volume: 0.16,
        type: 'triangle',
        filterFreq: 4200,
      }),
    );
  },
  mult: (step = 0) => {
    const rate = scoringPitchRate(step, 0.035);
    const hit = trySfx('mult', ['chip-stack', 'confirm'], { gain: 0.55, rate });
    gated('mult-thump', () => thump(65 + step * 2, 0.22));
    if (hit) return;
    gated('mult', () => {
      tone({
        freq: semis(523, PENTATONIC[Math.min(step, PENTATONIC.length - 1)]) * rate,
        duration: 0.1,
        type: 'sawtooth',
        volume: 0.1,
        filterFreq: 1800,
      });
    });
  },
  xmult: () => {
    const hit = trySfx('xmult', ['confirm', 'glass'], { gain: 0.6, rate: 1.12 });
    gated('xmult-thump', () => thump(55, 0.32));
    if (hit) return;
    gated('xmult', () => {
      tone({ freq: 440, to: 1320, duration: 0.22, type: 'sawtooth', volume: 0.12, filterFreq: 2400 });
      tone({ freq: 220, to: 110, duration: 0.2, type: 'sine', volume: 0.18, delay: 0.01 });
    });
  },
  money: () => {
    if (trySfx('money', ['coin', 'chip-stack'], { gain: 0.65 })) return;
    gated('money', () => {
      tone({ freq: 1318, duration: 0.06, volume: 0.12, type: 'triangle' });
      tone({ freq: 1760, duration: 0.1, volume: 0.12, delay: 0.06, type: 'triangle' });
    });
  },
  buy: () => {
    if (trySfx('buy', ['confirm', 'coin'], { gain: 0.6 })) return;
    gated('buy', () => {
      tone({ freq: 784, duration: 0.06, volume: 0.12 });
      tone({ freq: 1046, duration: 0.06, volume: 0.12, delay: 0.055 });
      tone({ freq: 1568, duration: 0.1, volume: 0.12, delay: 0.11 });
    });
  },
  sell: () => {
    if (trySfx('sell', ['coin', 'click'], { gain: 0.5, rate: 0.92 })) return;
    gated('sell', () => {
      tone({ freq: 1046, duration: 0.06, volume: 0.12 });
      tone({ freq: 784, duration: 0.09, volume: 0.12, delay: 0.055 });
    });
  },
  shatter: () => {
    if (trySfx('shatter', ['glass', 'error'], { gain: 0.7 })) return;
    gated('shatter', () => {
      noiseBurst(0.28, 0.22, 0, 2200, 10000);
      tone({ freq: 2400, to: 500, duration: 0.25, type: 'triangle', volume: 0.08 });
    });
  },
  levelUp: () => {
    if (trySfx('levelUp', ['confirm', 'cash-register'], { gain: 0.55 })) return;
    gated('levelUp', () => {
      [0, 4, 7, 12].forEach((n, i) =>
        tone({ freq: semis(523, n), duration: 0.1, volume: 0.12, delay: i * 0.06, type: 'triangle' }),
      );
    });
  },
  total: () => {
    if (trySfx('total', ['chip-stack', 'confirm'], { gain: 0.55, rate: 0.95 })) {
      thump(80, 0.18);
      return;
    }
    gated('total', () => {
      tone({ freq: 196, to: 392, duration: 0.28, type: 'sawtooth', volume: 0.14, filterFreq: 1200 });
      noiseBurst(0.22, 0.08, 0.04, 300, 2000);
    });
  },
  /** Round / blind win — cash-register moment. */
  win: () => {
    if (trySfx('win', ['cash-register', 'confirm'], { gain: 0.7 })) {
      trySfx('win-coin', ['coin'], { gain: 0.4, rate: 1.1 });
      return;
    }
    gated('win', () => {
      [0, 4, 7, 12, 16].forEach((n, i) =>
        tone({ freq: semis(392, n), duration: 0.14, volume: 0.12, delay: i * 0.07, type: 'triangle' }),
      );
      thump(90, 0.2);
    });
  },
  /** Lost blind — descending sting. */
  lose: () => {
    if (trySfx('lose', ['lose-sting', 'error'], { gain: 0.65, rate: 0.95 })) return;
    gated('lose', () => {
      [0, -3, -7, -12].forEach((n, i) =>
        tone({
          freq: semis(330, n),
          duration: 0.28,
          volume: 0.14,
          delay: i * 0.16,
          type: 'triangle',
          filterFreq: 1400,
        }),
      );
    });
  },
  error: () => {
    if (trySfx('error', ['error'], { gain: 0.45 })) return;
    gated('error', () => tone({ freq: 140, duration: 0.14, type: 'square', volume: 0.1, filterFreq: 600 }));
  },
  click: () => {
    if (trySfx('click', ['click', 'hover'], { gain: 0.4 })) return;
    gated('click', () => tone({ freq: 900, duration: 0.025, volume: 0.06, type: 'sine' }));
  },
  /** Letter / name slam for Boss Intro. */
  thud: () => {
    gated('thud', () => thump(52, 0.24));
  },
  /** Typewriter blip for boss dialogue; `pitch` gives each boss its own voice. */
  talk: (pitch = 1) => {
    gated('talk', () =>
      tone({ freq: 260 * pitch + Math.random() * 40, duration: 0.035, volume: 0.045, type: 'square', filterFreq: 1800 }),
    );
  },
};

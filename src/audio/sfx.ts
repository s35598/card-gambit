/**
 * Sound effects: soft retro chiptune voices rendered from the recipes in
 * `chiptune.ts`. Any slot can be replaced by dropping `src/sfx/<slot>.mp3`
 * (see `sfxFiles.ts`); the file then plays instead of the chiptune sound.
 *
 * Portrait-boss cinematic clips (laugh / defeat) still play their recorded
 * audio from public/fx/. Nothing makes a sound until the first user gesture.
 * Mute/volume persist.
 */

import { CHIP_RECIPES, chipLength, envelopeSteps, midiToHz, type ChipNote, type ChipParams, type ChipWave, type SfxSlot } from './chiptune';
import { getAudioContext, isAudioUnlocked, onAudioUnlock } from './context';
import { SFX_FILES } from './sfxFiles';
import { createCooldownGate, scoringPitchRate, varyPlayback } from './sfxUtil';

const MUTE_KEY = 'card-gambit:muted';
const VOLUME_KEY = 'card-gambit:volume';
/** Keep SFX below unity so ~70% UI volume sits comfortably against music at ~35%. */
const MASTER_SCALE = 0.42;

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
/** Input of the chiptune bus (soft low-pass, short echo, gentle limiter) → master. */
let bus: AudioNode | null = null;
let muted = readStorage(MUTE_KEY) === '1';
let volume = clamp01(Number(readStorage(VOLUME_KEY) ?? 0.7));
const listeners = new Set<() => void>();
const cooldown = createCooldownGate(55, {
  chips: 38,
  mult: 50,
  xmult: 90,
  joker: 70,
  click: 70,
  hover: 90,
  select: 45,
  deselect: 45,
  deal: 20,
  money: 70,
  boss_letter: 45,
  talk: 40,
  boss_laugh: 500,
  boss_angry: 500,
  boss_shock: 500,
  boss_defeat: 500,
  achievement: 400,
  big_win: 600,
  win: 400,
  lose: 600,
  game_over: 1000,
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
    bus = buildBus(ctx, master);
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


/* ---------- Recorded audio: boss cinematics (public/fx) + slot files (src/sfx) ---------- */

/** Portrait-boss cinematic stems (keep in sync with fx.BOSS_FX_KEYS). */
const BOSS_FX_KEYS = ['depo', 'tenma', 'evgenci', 'bingol', 'megadepo', 'jojo', 'kopek'] as const;
const BOSS_FX_SAMPLES = BOSS_FX_KEYS.flatMap(
  (k) => [`${k}-intro`, `${k}-laugh`, `${k}-defeat`] as const,
);
type BossFxSample = (typeof BOSS_FX_SAMPLES)[number];

/** FX clip names (fx.ts) whose sound is a regular SFX slot. */
const FX_SLOT = {
  'joker-trigger': 'joker',
  'big-win': 'big_win',
  'boss-intro': 'boss_slam',
  'card-burn': 'burn',
  'game-over': 'game_over',
  'level-up': 'playbook',
  'shop-buy': 'buy',
} as const satisfies Record<string, SfxSlot>;

/** One-shots used by the FX video pipeline (public/fx/). */
export type SampleName = keyof typeof FX_SLOT | BossFxSample;

const buffers = new Map<string, AudioBuffer>();
const playing = new Map<string, { src: AudioBufferSourceNode; gain: GainNode }>();

function sampleExt(): string {
  const probe = document.createElement('audio');
  return probe.canPlayType('audio/ogg; codecs="opus"') || probe.canPlayType('audio/ogg') ? 'ogg' : 'm4a';
}

async function fetchBuffer(ac: AudioContext, url: string): Promise<AudioBuffer | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return await ac.decodeAudioData(await res.arrayBuffer());
  } catch {
    return null;
  }
}

async function loadAllBuffers(ac: AudioContext) {
  const ext = sampleExt();
  await Promise.all([
    ...BOSS_FX_SAMPLES.map(async (name) => {
      const buf = await fetchBuffer(ac, `${import.meta.env.BASE_URL}fx/${name}.${ext}`);
      if (buf) buffers.set(name, buf);
    }),
    ...Object.entries(SFX_FILES).map(async ([slot, url]) => {
      const buf = url ? await fetchBuffer(ac, url) : null;
      if (buf) buffers.set(`slot:${slot}`, buf);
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

interface PlayOpts {
  gain?: number;
  rate?: number;
  delay?: number;
  exclusive?: boolean;
  vary?: boolean;
}

function playBuffer(bufferKey: string, voiceKey: string, opts: PlayOpts = {}): boolean {
  const ac = audio();
  const buffer = buffers.get(bufferKey);
  if (!ac || !master || !buffer) return false;
  const vary = opts.vary === false ? { rate: 1, gain: 1 } : varyPlayback({ pitchSpread: 0.03, gainSpread: 0.08 });
  if (opts.exclusive !== false) stopVoice(voiceKey, 0.03);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  src.playbackRate.value = (opts.rate ?? 1) * vary.rate;
  const gain = ac.createGain();
  gain.gain.value = (opts.gain ?? 1) * vary.gain;
  src.connect(gain).connect(master);
  src.onended = () => {
    if (playing.get(voiceKey)?.src === src) playing.delete(voiceKey);
  };
  src.start(ac.currentTime + (opts.delay ?? 0));
  playing.set(voiceKey, { src, gain });
  return true;
}

/* ---------- Chiptune renderer ---------- */

/** Soft chiptune bus: high-pass, low-pass, slap echo and limiter into `out`. */
export function buildBus(ac: BaseAudioContext, out: AudioNode): AudioNode {
  const input = ac.createGain();
  // Soft top end: chip voices are bright, this keeps them friendly.
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 5200;
  lp.Q.value = 0.5;
  // Trim the sub so the triangle bass never booms on laptop speakers.
  const hp = ac.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 70;
  // Gentle limiter: stacked scoring chimes stay at the same loudness.
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.knee.value = 12;
  comp.ratio.value = 4;
  comp.attack.value = 0.003;
  comp.release.value = 0.15;
  input.connect(hp).connect(lp).connect(comp).connect(out);
  // Short slap echo, like a small room.
  const delay = ac.createDelay(0.3);
  delay.delayTime.value = 0.09;
  const fb = ac.createGain();
  fb.gain.value = 0.18;
  const wet = ac.createGain();
  wet.gain.value = 0.14;
  const wetLp = ac.createBiquadFilter();
  wetLp.type = 'lowpass';
  wetLp.frequency.value = 2600;
  lp.connect(delay).connect(wetLp).connect(wet).connect(comp);
  wetLp.connect(fb).connect(delay);
  return input;
}

const waves = new WeakMap<BaseAudioContext, Map<string, PeriodicWave>>();
/** Band-limited pulse with the given duty cycle (32 harmonics: soft, no aliasing). */
function pulseWave(ac: BaseAudioContext, duty: number): PeriodicWave {
  let byCtx = waves.get(ac);
  if (!byCtx) waves.set(ac, (byCtx = new Map()));
  const key = String(duty);
  const cached = byCtx.get(key);
  if (cached) return cached;
  const n = 32;
  const real = new Float32Array(n);
  const imag = new Float32Array(n);
  for (let k = 1; k < n; k++) {
    // Gentle roll-off on the top harmonics for a rounder tone.
    const soft = 1 - (k / n) * 0.5;
    real[k] = ((2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty)) * soft;
  }
  const wave = ac.createPeriodicWave(real, imag);
  byCtx.set(key, wave);
  return wave;
}

const noiseBuffers = new WeakMap<BaseAudioContext, { white: AudioBuffer; metal: AudioBuffer }>();
/** NES-style LFSR noise: long mode = hiss, short mode = metallic ring. */
function noiseBuffer(ac: BaseAudioContext, metal: boolean): AudioBuffer {
  let set = noiseBuffers.get(ac);
  if (!set) {
    const make = (short: boolean) => {
      const len = Math.floor(ac.sampleRate * 0.5);
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const data = buf.getChannelData(0);
      let reg = 1;
      // One LFSR step every 4 samples at full rate ≈ the brightest chip noise.
      for (let i = 0; i < len; i++) {
        if (i % 4 === 0) {
          const bit = (reg ^ (reg >> (short ? 6 : 1))) & 1;
          reg = (reg >> 1) | (bit << 14);
        }
        data[i] = reg & 1 ? 0.8 : -0.8;
      }
      return buf;
    };
    set = { white: make(false), metal: make(true) };
    noiseBuffers.set(ac, set);
  }
  return metal ? set.metal : set.white;
}

const FRAME = 1 / 60;

function renderNote(ac: BaseAudioContext, out: AudioNode, note: ChipNote, t0: number, gainScale: number, rate: number) {
  const start = t0 + note.t;
  const end = start + note.d;
  const env = ac.createGain();
  env.gain.setValueAtTime(0, start);
  for (const s of envelopeSteps(note, FRAME)) {
    // Tiny ramps between steps avoid clicks while keeping the stepped chip feel.
    env.gain.linearRampToValueAtTime(s.v * gainScale, start + s.t + 0.003);
  }
  env.gain.linearRampToValueAtTime(0, end + 0.004);
  env.connect(out);

  const noisy = note.wave === 'noise' || note.wave === 'metal';
  let src: OscillatorNode | AudioBufferSourceNode;
  let pitch: AudioParam;
  let base: number;
  if (noisy) {
    const ns = ac.createBufferSource();
    ns.buffer = noiseBuffer(ac, note.wave === 'metal');
    ns.loop = true;
    // midi 96 → full clock; every octave down halves it.
    base = Math.min(4, Math.pow(2, (note.midi - 96) / 12)) * rate;
    pitch = ns.playbackRate;
    src = ns;
  } else {
    const osc = ac.createOscillator();
    if (note.wave === 'triangle') osc.type = 'triangle';
    else osc.setPeriodicWave(pulseWave(ac, note.wave === 'pulse12' ? 0.125 : note.wave === 'pulse25' ? 0.25 : 0.5));
    base = midiToHz(note.midi) * rate;
    pitch = osc.frequency;
    src = osc;
  }
  const at = (semi: number) => Math.max(noisy ? 0.01 : 20, base * Math.pow(2, semi / 12));
  pitch.setValueAtTime(at(0), start);
  if (note.arp?.length || note.vib) {
    // Frame-by-frame pitch, like a tracker: arpeggio steps + vibrato + slide.
    let f = 0;
    for (let t = 0; t < note.d; t += FRAME, f++) {
      const arp = note.arp?.length ? note.arp[f % note.arp.length] : 0;
      const vib = note.vib && t > 0.06 ? Math.sin(t * 2 * Math.PI * 6) * note.vib : 0;
      const slide = (note.slide ?? 0) * (t / note.d);
      pitch.setValueAtTime(at(arp + vib + slide), start + t);
    }
  } else if (note.slide) {
    pitch.exponentialRampToValueAtTime(at(note.slide), end);
  }
  src.connect(env);
  src.start(start);
  src.stop(end + 0.02);
}

/** Schedules one chiptune sound on any context (live, or offline for previews). */
export function scheduleChip(ac: BaseAudioContext, out: AudioNode, slot: SfxSlot, params: ChipParams, t0: number, gainScale = 1): number {
  const sound = CHIP_RECIPES[slot](params);
  const g = sound.gain * gainScale;
  for (const note of sound.notes) renderNote(ac, out, note, t0, g, 1);
  return t0 + chipLength(sound);
}

function renderChip(slot: SfxSlot, params: ChipParams, gainScale: number, delay: number): boolean {
  const ac = audio();
  if (!ac || !bus) return false;
  scheduleChip(ac, bus, slot, params, ac.currentTime + 0.005 + delay, gainScale);
  return true;
}

/* ---------- Slot playback ---------- */

let lastSoundAt = -Infinity;

interface SlotOpts extends ChipParams {
  /** Extra level for this trigger (0..1). */
  gain?: number;
  /** Pitch multiplier applied to a slot file (chiptune uses step / pitch instead). */
  rate?: number;
  /** Cooldown key, when several triggers of one slot should not block each other. */
  key?: string;
}

const BOSS_VOICE_SLOTS = new Set<SfxSlot>(['boss_laugh', 'boss_angry', 'boss_shock', 'boss_defeat']);

/** Pitch for a slot file, from the same params the chiptune recipe uses. */
function fileRate(slot: SfxSlot, opts: SlotOpts): number {
  if (opts.rate) return opts.rate;
  if (slot === 'chips') return scoringPitchRate(opts.step ?? 0);
  if (slot === 'mult') return scoringPitchRate(opts.step ?? 0, 0.035);
  if (slot === 'talk' || BOSS_VOICE_SLOTS.has(slot)) return opts.pitch ?? 1;
  return 1;
}

/** Plays a slot: its file from src/sfx/ when present, otherwise the chiptune recipe. */
export function playSlot(slot: SfxSlot, opts: SlotOpts = {}): boolean {
  if (!audio()) return false;
  const now = performance.now();
  const key = opts.key ?? slot;
  if (!cooldown.allow(key, now)) return false;
  const gain = opts.gain ?? 1;
  const delay = slot === 'deal' ? (opts.index ?? 0) * 0.045 : 0;
  const played =
    playBuffer(`slot:${slot}`, `slot:${key}`, {
      gain,
      rate: fileRate(slot, opts),
      delay,
      exclusive: slot !== 'deal',
      vary: slot !== 'talk',
    }) || renderChip(slot, opts, gain, slot === 'deal' ? 0 : delay);
  if (played) {
    cooldown.mark(key, now);
    lastSoundAt = now;
  }
  return played;
}

/**
 * Plays the sound for an FX clip. Generic clips use their SFX slot (file or
 * chiptune); portrait-boss cinematics play their recorded audio. Returns false
 * if nothing played so callers can fall back.
 */
export function playSample(name: SampleName, gainValue = 1): boolean {
  if (name in FX_SLOT) return playSlot(FX_SLOT[name as keyof typeof FX_SLOT], { gain: gainValue });
  return playBuffer(name, name, { gain: gainValue, exclusive: true, vary: false });
}

export const sfx = {
  hover: () => playSlot('hover'),
  click: () => playSlot('click'),
  select: () => playSlot('select'),
  deselect: () => playSlot('deselect'),
  /** `i` = position in the dealt hand; a whole hand ripples in. */
  deal: (i = 0) => playSlot('deal', { index: i, key: `deal:${i}` }),
  shuffle: () => playSlot('shuffle'),
  play: () => playSlot('play'),
  discard: () => playSlot('discard'),
  chips: (step = 0) => playSlot('chips', { step }),
  mult: (step = 0) => playSlot('mult', { step }),
  xmult: () => playSlot('xmult'),
  total: () => playSlot('total'),
  joker: (gain = 1) => playSlot('joker', { gain }),
  money: () => playSlot('money'),
  buy: () => playSlot('buy'),
  sell: () => playSlot('sell'),
  reroll: () => playSlot('reroll'),
  packOpen: () => playSlot('pack_open'),
  packPick: () => playSlot('pack_pick'),
  tarot: () => playSlot('tarot'),
  /** Playbook levels a hand. */
  levelUp: () => playSlot('playbook'),
  burn: () => playSlot('burn'),
  shatter: () => playSlot('shatter'),
  skip: () => playSlot('skip'),
  bigWin: () => playSlot('big_win'),
  /** Round / blind win. */
  win: () => playSlot('win'),
  /** Lost blind. */
  lose: () => playSlot('lose'),
  gameOver: () => playSlot('game_over'),
  error: () => playSlot('error'),
  achievement: () => playSlot('achievement'),
  /** Boss name lands on the intro screen. */
  bossSlam: () => playSlot('boss_slam'),
  /** Each letter of the boss name. */
  thud: () => playSlot('boss_letter'),
  /** Typewriter blip for boss dialogue; `pitch` gives each boss its own voice. */
  talk: (pitch = 1) => playSlot('talk', { pitch }),
  /** A boss reacts out loud (laugh, growl, gasp, wail) in its own pitch and timbre. */
  bossVoice: (kind: BossVoiceKind, pitch = 1, voice?: ChipWave) => playSlot(`boss_${kind}`, { pitch, voice }),
  /** Side games in the shop's back room. */
  diceRoll: () => playSlot('dice_roll'),
  slotSpin: () => playSlot('slot_spin'),
  /** `reel` = 0..2, so the three stops do not swallow each other. */
  reelStop: (reel = 0) => playSlot('reel_stop', { key: `reel:${reel}` }),
  sideWin: () => playSlot('side_win'),
  sideLose: () => playSlot('side_lose'),
  jackpot: () => playSlot('jackpot'),
  /** Casino events. */
  eventSting: () => playSlot('event_sting'),
  punch: () => playSlot('punch'),
  block: () => playSlot('block'),
  engine: () => playSlot('engine'),
};

export type BossVoiceKind = 'laugh' | 'angry' | 'shock' | 'defeat';


/**
 * Every button click gets a soft tick, unless the click already made its own
 * sound (React handlers run before this bubble-phase listener) or the button
 * opts out with `data-sfx="off"`.
 */
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('click', (e) => {
    const target = e.target as Element | null;
    const btn = target?.closest?.('button, [role="button"], a.btn');
    if (!btn || btn.closest('[data-sfx="off"]') || (btn as HTMLButtonElement).disabled) return;
    if (performance.now() - lastSoundAt < 80) return;
    sfx.click();
  });
}

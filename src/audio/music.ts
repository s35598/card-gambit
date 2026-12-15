/**
 * Procedural chiptune music via Web Audio.
 * Lookahead sequencer, scene crossfades, shop low-pass, tab-hide pause.
 */

import { getAudioContext, isAudioUnlocked, onAudioUnlock } from './context';
import { collectUpcomingSteps, resetClock, type SequencerClock } from './scheduler';
import { TRACKS, midiToFreq, type TrackDef, type TrackId, type VoiceKind } from './tracks';

const MUSIC_MUTE_KEY = 'card-gambit:music-muted';
const MUSIC_VOLUME_KEY = 'card-gambit:music-volume';
const DEFAULT_MUSIC_VOLUME = 0.35;
const MASTER_SCALE = 0.45;
const CROSSFADE_SEC = 0.85;
const SCHEDULER_MS = 25;
const SCHEDULE_AHEAD = 0.2;

export type MusicScene = 'menu' | 'play' | 'boss' | 'shop' | 'none';

export interface MusicSettings {
  muted: boolean;
  volume: number;
  unlocked: boolean;
  scene: MusicScene;
}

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
    // private mode / quota
  }
}

function clamp01(x: number, fallback = DEFAULT_MUSIC_VOLUME): number {
  return Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : fallback;
}

let muted = readStorage(MUSIC_MUTE_KEY) === '1';
let volume = clamp01(Number(readStorage(MUSIC_VOLUME_KEY) ?? DEFAULT_MUSIC_VOLUME));
let scene: MusicScene = 'none';
let tabHidden = typeof document !== 'undefined' ? document.visibilityState === 'hidden' : false;
const listeners = new Set<() => void>();
let snapshot: MusicSettings = { muted, volume, unlocked: isAudioUnlocked(), scene };

function notify() {
  snapshot = { muted, volume, unlocked: isAudioUnlocked(), scene };
  listeners.forEach((fn) => fn());
}

export function getMusicSettings(): MusicSettings {
  return snapshot;
}

export function onMusicChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function isMusicMuted(): boolean {
  return muted;
}

export function setMusicMuted(value: boolean): void {
  muted = value;
  writeStorage(MUSIC_MUTE_KEY, value ? '1' : '0');
  applyGain();
  if (!muted && !tabHidden) ensureRunning();
  else stopScheduler();
  notify();
}

export function setMusicVolume(value: number): void {
  volume = clamp01(value);
  writeStorage(MUSIC_VOLUME_KEY, String(Math.round(volume * 100) / 100));
  applyGain();
  if (volume > 0 && !muted && !tabHidden) ensureRunning();
  else if (volume === 0) stopScheduler();
  notify();
}

export function getMusicVolume(): number {
  return volume;
}

/* ---------- Graph ---------- */

interface Layer {
  trackId: TrackId;
  gain: GainNode;
  filter: BiquadFilterNode;
  clock: SequencerClock;
  track: TrackDef;
}

let musicMaster: GainNode | null = null;
let active: Layer | null = null;
let fading: Layer | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let noiseBuffer: AudioBuffer | null = null;
let pulseWaves = new Map<number, PeriodicWave>();

function ensureMaster(ac: AudioContext): GainNode {
  if (!musicMaster) {
    musicMaster = ac.createGain();
    musicMaster.gain.value = muted || tabHidden ? 0 : volume * MASTER_SCALE;
    musicMaster.connect(ac.destination);
  }
  return musicMaster;
}

/** While > 0, music stays ducked under a cinematic FX clip. */
let duckDepth = 0;
let duckFactor = 1;

function musicTargetGain(): number {
  if (muted || tabHidden || volume === 0) return 0;
  const base = volume * MASTER_SCALE;
  return duckDepth > 0 ? base * duckFactor : base;
}

function applyGain() {
  const ac = getAudioContext();
  if (!ac || !musicMaster) return;
  const target = musicTargetGain();
  const t = ac.currentTime;
  musicMaster.gain.cancelScheduledValues(t);
  musicMaster.gain.setValueAtTime(musicMaster.gain.value, t);
  musicMaster.gain.linearRampToValueAtTime(target, t + 0.08);
}

/**
 * Temporarily lowers music under an FX clip that has its own audio.
 * Nested ducks stack; each call restores after `durationSec`.
 */
export function duckMusic(durationSec: number, factor = 0.2): void {
  const ac = getAudioContext();
  if (!ac || durationSec <= 0) return;
  ensureMaster(ac);
  duckDepth += 1;
  duckFactor = Math.min(duckFactor, Math.max(0, factor));
  applyGain();
  window.setTimeout(() => {
    duckDepth = Math.max(0, duckDepth - 1);
    if (duckDepth === 0) duckFactor = 1;
    applyGain();
  }, durationSec * 1000);
}

function getPulseWave(ac: AudioContext, duty: number): PeriodicWave {
  const key = Math.round(duty * 100);
  let wave = pulseWaves.get(key);
  if (wave) return wave;
  const n = 32;
  const real = new Float32Array(n);
  const imag = new Float32Array(n);
  // Fourier series for a pulse wave of given duty cycle.
  for (let i = 1; i < n; i++) {
    imag[i] = (2 / (i * Math.PI)) * Math.sin(i * Math.PI * duty);
  }
  wave = ac.createPeriodicWave(real, imag, { disableNormalization: false });
  pulseWaves.set(key, wave);
  return wave;
}

function getNoiseBuffer(ac: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ac.sampleRate) return noiseBuffer;
  const len = ac.sampleRate * 0.5;
  noiseBuffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return noiseBuffer;
}

function makeLayer(ac: AudioContext, trackId: TrackId, filtered: boolean): Layer {
  const track = TRACKS[trackId];
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filtered ? 900 : 18000;
  filter.Q.value = filtered ? 0.7 : 0.2;
  const gain = ac.createGain();
  gain.gain.value = 0;
  filter.connect(gain).connect(ensureMaster(ac));
  return {
    trackId,
    gain,
    filter,
    clock: resetClock(ac.currentTime),
    track,
  };
}

function disposeLayer(layer: Layer) {
  try {
    layer.gain.disconnect();
    layer.filter.disconnect();
  } catch {
    // already disconnected
  }
}

/* ---------- Voice playback ---------- */

function scheduleTone(
  ac: AudioContext,
  dest: AudioNode,
  kind: VoiceKind,
  freq: number,
  time: number,
  dur: number,
  gainValue: number,
  duty = 0.25,
) {
  const osc = ac.createOscillator();
  const g = ac.createGain();
  if (kind === 'pulse') {
    osc.setPeriodicWave(getPulseWave(ac, duty));
  } else if (kind === 'triangle') {
    osc.type = 'triangle';
  } else {
    osc.type = 'square';
  }
  osc.frequency.setValueAtTime(freq, time);
  g.gain.setValueAtTime(0.0001, time);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0001, gainValue), time + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  osc.connect(g).connect(dest);
  osc.start(time);
  osc.stop(time + dur + 0.02);
}

function scheduleNoise(
  ac: AudioContext,
  dest: AudioNode,
  time: number,
  kind: 'kick' | 'hat',
  gainValue: number,
) {
  const src = ac.createBufferSource();
  src.buffer = getNoiseBuffer(ac);
  const filter = ac.createBiquadFilter();
  const g = ac.createGain();
  if (kind === 'kick') {
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(180, time);
    filter.frequency.exponentialRampToValueAtTime(60, time + 0.12);
    g.gain.setValueAtTime(gainValue, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.14);
    src.start(time);
    src.stop(time + 0.16);
  } else {
    filter.type = 'highpass';
    filter.frequency.value = 6000;
    g.gain.setValueAtTime(gainValue * 0.55, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.04);
    src.start(time);
    src.stop(time + 0.05);
  }
  src.connect(filter).connect(g).connect(dest);
}

function scheduleStep(ac: AudioContext, layer: Layer, stepIndex: number, time: number) {
  const { track } = layer;
  const stepDur = (60 / track.bpm) * (4 / track.stepsPerBar);
  for (const voice of track.voices) {
    const note = voice.notes[stepIndex];
    if (note == null) continue;
    if (voice.kind === 'noise') {
      const drum = note === 1 ? 'kick' : 'hat';
      scheduleNoise(ac, layer.filter, time, drum, voice.gain * 0.9);
      continue;
    }
    const midi = note + (voice.transpose ?? 0);
    const freq = midiToFreq(midi);
    const dur = stepDur * (voice.kind === 'triangle' ? 1.6 : 1.05);
    scheduleTone(ac, layer.filter, voice.kind, freq, time, dur, voice.gain, voice.duty ?? 0.25);
  }
}

function tickLayer(ac: AudioContext, layer: Layer) {
  const steps = collectUpcomingSteps(
    layer.clock,
    {
      bpm: layer.track.bpm,
      stepsPerBar: layer.track.stepsPerBar,
      bars: layer.track.bars,
      scheduleAhead: SCHEDULE_AHEAD,
    },
    ac.currentTime,
  );
  for (const s of steps) scheduleStep(ac, layer, s.step, s.time);
}

function schedulerTick() {
  const ac = getAudioContext();
  if (!ac || muted || tabHidden || volume === 0) return;
  if (active) tickLayer(ac, active);
  if (fading) tickLayer(ac, fading);
}

function startScheduler() {
  if (timer != null) return;
  schedulerTick();
  timer = setInterval(schedulerTick, SCHEDULER_MS);
}

function stopScheduler() {
  if (timer != null) {
    clearInterval(timer);
    timer = null;
  }
}

/** Preferred track for the current scene (boss blinds may override generic `boss`). */
let preferredTrack: TrackId | null = null;

function ensureRunning() {
  if (!isAudioUnlocked() || muted || tabHidden || volume === 0 || scene === 'none') return;
  const ac = getAudioContext();
  if (!ac) return;
  ensureMaster(ac);
  if (!active) {
    const trackId = resolveTrack(scene, preferredTrack);
    if (!trackId) return;
    active = makeLayer(ac, trackId, scene === 'shop');
    const t = ac.currentTime;
    active.gain.gain.setValueAtTime(0, t);
    active.gain.gain.linearRampToValueAtTime(1, t + 0.4);
  }
  startScheduler();
}

function sceneToTrack(s: MusicScene): TrackId | null {
  if (s === 'menu') return 'menu';
  if (s === 'play' || s === 'shop') return 'play';
  if (s === 'boss') return 'boss';
  return null;
}

function resolveTrack(s: MusicScene, override: TrackId | null): TrackId | null {
  if (s === 'none') return null;
  if (override && override in TRACKS) {
    // Boss scene may pick a per-boss theme; other scenes ignore mismatched overrides.
    if (s === 'boss' || override === sceneToTrack(s)) return override;
  }
  return sceneToTrack(s);
}

function crossfadeTo(nextScene: MusicScene, trackOverride: TrackId | null) {
  const ac = getAudioContext();
  if (!ac || nextScene === 'none') {
    fadeOutAll();
    return;
  }
  const trackId = resolveTrack(nextScene, trackOverride);
  if (!trackId) {
    fadeOutAll();
    return;
  }

  // Shop reuses the play track — only tweak the filter if already on play.
  if (active && active.trackId === trackId) {
    const t = ac.currentTime;
    const target = nextScene === 'shop' ? 900 : 18000;
    active.filter.frequency.cancelScheduledValues(t);
    active.filter.frequency.setValueAtTime(active.filter.frequency.value, t);
    active.filter.frequency.linearRampToValueAtTime(target, t + CROSSFADE_SEC);
    ensureRunning();
    return;
  }

  ensureMaster(ac);
  const next = makeLayer(ac, trackId, nextScene === 'shop');
  const t = ac.currentTime;
  next.gain.gain.setValueAtTime(0, t);
  next.gain.gain.linearRampToValueAtTime(1, t + CROSSFADE_SEC);

  if (active) {
    const prev = active;
    fading = prev;
    prev.gain.gain.cancelScheduledValues(t);
    prev.gain.gain.setValueAtTime(prev.gain.gain.value, t);
    prev.gain.gain.linearRampToValueAtTime(0, t + CROSSFADE_SEC);
    window.setTimeout(() => {
      if (fading === prev) {
        disposeLayer(prev);
        fading = null;
      }
    }, (CROSSFADE_SEC + 0.05) * 1000);
  }
  active = next;
  startScheduler();
}

function fadeOutAll() {
  const ac = getAudioContext();
  if (ac && active) {
    const t = ac.currentTime;
    active.gain.gain.cancelScheduledValues(t);
    active.gain.gain.setValueAtTime(active.gain.gain.value, t);
    active.gain.gain.linearRampToValueAtTime(0, t + 0.35);
    const prev = active;
    window.setTimeout(() => {
      if (active === prev) {
        disposeLayer(prev);
        active = null;
      }
      if (!active && !fading) stopScheduler();
    }, 400);
  } else {
    stopScheduler();
  }
}

/**
 * Switch background music for the current UI scene.
 * Pass `track` to play a specific loop (per-boss themes during `boss`);
 * omit it to use the scene default (menu / play / generic boss).
 */
export function setMusicScene(next: MusicScene, track?: TrackId | null): void {
  const nextTrack = next === 'none' ? null : resolveTrack(next, track ?? null);
  const sameScene = scene === next;
  const sameTrack = (active?.trackId ?? null) === nextTrack;
  if (sameScene && sameTrack) {
    // Still allow shop ↔ play filter morph when the play track is already up.
    if ((next === 'shop' || next === 'play') && active && isAudioUnlocked() && !muted && !tabHidden && volume > 0) {
      crossfadeTo(next, nextTrack);
    }
    return;
  }
  scene = next;
  preferredTrack = next === 'boss' ? (nextTrack ?? 'boss') : null;
  notify();
  if (!isAudioUnlocked() || muted || tabHidden || volume === 0) {
    if (next === 'none') fadeOutAll();
    return;
  }
  crossfadeTo(next, preferredTrack);
}

function onVisibility() {
  tabHidden = document.visibilityState === 'hidden';
  applyGain();
  if (tabHidden) stopScheduler();
  else if (!muted && volume > 0 && scene !== 'none') ensureRunning();
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', onVisibility);
}

onAudioUnlock(() => {
  notify();
  if (!muted && !tabHidden && volume > 0 && scene !== 'none') {
    crossfadeTo(scene, preferredTrack);
  }
});

/** Test helpers */
export function __getMusicDebug() {
  return {
    scene,
    muted,
    volume,
    hasActive: !!active,
    activeTrack: active?.trackId ?? null,
    preferredTrack,
    schedulerOn: timer != null,
    tabHidden,
  };
}

export function __resetMusicForTests() {
  stopScheduler();
  if (active) disposeLayer(active);
  if (fading) disposeLayer(fading);
  active = null;
  fading = null;
  musicMaster = null;
  noiseBuffer = null;
  pulseWaves = new Map();
  scene = 'none';
  preferredTrack = null;
  muted = false;
  volume = DEFAULT_MUSIC_VOLUME;
  tabHidden = false;
  duckDepth = 0;
  duckFactor = 1;
  notify();
}

/**
 * Procedural soundtrack via Web Audio.
 * Lookahead sequencer, scene crossfades, menu rotation, shop low-pass,
 * tab-hide pause, and optional pre-rendered files per track.
 */

import { getAudioContext, isAudioUnlocked, onAudioUnlock } from './context';
import { createLayerBus, scheduleTrackStep, type LayerBus } from './engine';
import { MUSIC_FILES, filledFirst } from './musicFiles';
import { collectUpcomingSteps, loopsCompleted, resetClock, type SequencerClock } from './scheduler';
import { END_TRACKS, MENU_PLAYLIST, TRACKS, type TrackDef, type TrackId } from './tracks';

const MUSIC_MUTE_KEY = 'card-gambit:music-muted';
const MUSIC_VOLUME_KEY = 'card-gambit:music-volume';
const DEFAULT_MUSIC_VOLUME = 0.35;
const MASTER_SCALE = 0.45;
const CROSSFADE_SEC = 0.85;
const SCHEDULER_MS = 25;
const SCHEDULE_AHEAD = 0.2;

export type MusicScene = 'menu' | 'play' | 'boss' | 'shop' | 'gameover' | 'victory' | 'none';

/** Menu songs hand over to the next one after this many loops. */
const MENU_ADVANCE_LOOPS = 2;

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
  bus: LayerBus;
  clock: SequencerClock;
  track: TrackDef;
  /** Set when this layer plays a pre-rendered file instead of the sequencer. */
  file?: { buffer: AudioBuffer | null; sources: AudioBufferSourceNode[]; nextAt: number; failed: boolean };
}

let musicMaster: GainNode | null = null;
let limiter: DynamicsCompressorNode | null = null;
let active: Layer | null = null;
let fading: Layer | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
const fileCache = new Map<string, Promise<AudioBuffer | null>>();

function ensureMaster(ac: AudioContext): GainNode {
  if (!musicMaster) {
    musicMaster = ac.createGain();
    musicMaster.gain.value = muted || tabHidden ? 0 : volume * MASTER_SCALE;
    limiter = ac.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.knee.value = 8;
    limiter.ratio.value = 4;
    limiter.attack.value = 0.005;
    limiter.release.value = 0.2;
    musicMaster.connect(limiter).connect(ac.destination);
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

function loadFile(ac: AudioContext, path: string): Promise<AudioBuffer | null> {
  let p = fileCache.get(path);
  if (!p) {
    p = fetch(path)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((buf) => ac.decodeAudioData(buf))
      .catch(() => null);
    fileCache.set(path, p);
  }
  return p;
}

function makeLayer(ac: AudioContext, trackId: TrackId, filtered: boolean): Layer {
  const track = TRACKS[trackId];
  const bus = createLayerBus(ac, track, ensureMaster(ac), filtered);
  const layer: Layer = { trackId, bus, clock: resetClock(ac.currentTime), track };
  const path = MUSIC_FILES[trackId];
  if (path) {
    layer.file = { buffer: null, sources: [], nextAt: 0, failed: false };
    void loadFile(ac, path).then((buffer) => {
      if (!layer.file) return;
      if (!buffer) {
        // Fall back to the procedural song from "now".
        layer.file.failed = true;
        layer.clock = resetClock(ac.currentTime);
        return;
      }
      layer.file.buffer = buffer;
      startFilePass(ac, layer, ac.currentTime + 0.02);
    });
  }
  return layer;
}

/**
 * Songs from music tools usually end on a fade-out, so instead of a hard
 * loop the next pass starts while the previous one is still fading.
 */
const FILE_OVERLAP_SEC = 2.5;

function startFilePass(ac: AudioContext, layer: Layer, when: number) {
  const file = layer.file;
  if (!file?.buffer) return;
  const src = ac.createBufferSource();
  src.buffer = file.buffer;
  src.connect(layer.bus.input);
  src.start(when);
  src.onended = () => {
    file.sources = file.sources.filter((s) => s !== src);
  };
  file.sources.push(src);
  const overlap = Math.min(FILE_OVERLAP_SEC, file.buffer.duration / 4);
  file.nextAt = when + file.buffer.duration - overlap;
}

function tickFile(ac: AudioContext, layer: Layer) {
  const file = layer.file;
  if (!file?.buffer) return;
  if (ac.currentTime + SCHEDULE_AHEAD < file.nextAt) return;
  // On the menu, a finished file song hands over to the next menu song.
  if (scene === 'menu' && layer === active && layer.track.group === 'menu' && filledFirst(MENU_PLAYLIST).length > 1) {
    file.nextAt = Infinity;
    crossfadeTo('menu', nextMenuTrack());
    return;
  }
  startFilePass(ac, layer, Math.max(file.nextAt, ac.currentTime + 0.02));
}

function disposeLayer(layer: Layer) {
  for (const src of layer.file?.sources ?? []) {
    try {
      src.stop();
    } catch {
      // never started
    }
  }
  layer.bus.dispose();
}

/* ---------- Sequencing ---------- */

function tickLayer(ac: AudioContext, layer: Layer) {
  if (layer.file && !layer.file.failed) {
    tickFile(ac, layer);
    return;
  }
  const steps = collectUpcomingSteps(
    layer.clock,
    {
      bpm: layer.track.bpm,
      stepsPerBar: layer.track.stepsPerBar,
      bars: layer.track.bars,
      loopStartBar: layer.track.loopStartBar,
      scheduleAhead: SCHEDULE_AHEAD,
    },
    ac.currentTime,
  );
  for (const s of steps) scheduleTrackStep(ac, layer.bus, layer.track, s.step, s.time);
}

function maybeAdvanceMenu() {
  if (scene !== 'menu' || !active || active.file || active.track.group !== 'menu') return;
  const total = active.track.bars * active.track.stepsPerBar;
  const loops = loopsCompleted(active.clock.currentStep, total, active.track.loopStartBar * active.track.stepsPerBar);
  if (loops >= MENU_ADVANCE_LOOPS) crossfadeTo('menu', nextMenuTrack());
}

function schedulerTick() {
  const ac = getAudioContext();
  if (!ac || muted || tabHidden || volume === 0) return;
  if (active) tickLayer(ac, active);
  if (fading) tickLayer(ac, fading);
  maybeAdvanceMenu();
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

/* ---------- Scene → track ---------- */

/** Preferred track for the current scene (set by the game: ante tune, boss theme…). */
let preferredTrack: TrackId | null = null;
let menuIndex = -1;

function nextMenuTrack(): TrackId {
  const list = filledFirst(MENU_PLAYLIST);
  menuIndex = (menuIndex + 1) % list.length;
  return list[menuIndex];
}

function sceneGroup(s: MusicScene): TrackDef['group'] | null {
  if (s === 'menu') return 'menu';
  if (s === 'play' || s === 'shop') return 'play';
  if (s === 'boss') return 'boss';
  if (s === 'gameover' || s === 'victory') return 'end';
  return null;
}

function resolveTrack(s: MusicScene, override: TrackId | null): TrackId | null {
  const group = sceneGroup(s);
  if (!group) return null;
  if (override && override in TRACKS && TRACKS[override].group === group) return override;
  if (s === 'menu') {
    if (active && active.track.group === 'menu') return active.trackId;
    return nextMenuTrack();
  }
  if (s === 'gameover' || s === 'victory') return END_TRACKS[s];
  if (s === 'boss') return 'boss';
  return 'play';
}

function rampLayer(layer: Layer, to: number, sec: number, ac: AudioContext) {
  const g = layer.bus.output.gain;
  const t = ac.currentTime;
  g.cancelScheduledValues(t);
  g.setValueAtTime(g.value, t);
  g.linearRampToValueAtTime(to, t + sec);
}

function ensureRunning() {
  if (!isAudioUnlocked() || muted || tabHidden || volume === 0 || scene === 'none') return;
  const ac = getAudioContext();
  if (!ac) return;
  ensureMaster(ac);
  if (!active) {
    const trackId = resolveTrack(scene, preferredTrack);
    if (!trackId) return;
    active = makeLayer(ac, trackId, scene === 'shop');
    rampLayer(active, 1, 0.4, ac);
  }
  startScheduler();
}

function crossfadeTo(nextScene: MusicScene, trackId: TrackId | null) {
  const ac = getAudioContext();
  if (!ac || nextScene === 'none' || !trackId) {
    fadeOutAll();
    return;
  }

  // Shop reuses the current in-run song — only morph the filter.
  if (active && active.trackId === trackId) {
    const t = ac.currentTime;
    const target = nextScene === 'shop' ? 900 : 18000;
    const f = active.bus.filter.frequency;
    f.cancelScheduledValues(t);
    f.setValueAtTime(f.value, t);
    f.linearRampToValueAtTime(target, t + CROSSFADE_SEC);
    ensureRunning();
    return;
  }

  ensureMaster(ac);
  const next = makeLayer(ac, trackId, nextScene === 'shop');
  rampLayer(next, 1, CROSSFADE_SEC, ac);

  if (fading) {
    disposeLayer(fading);
    fading = null;
  }
  if (active) {
    const prev = active;
    fading = prev;
    rampLayer(prev, 0, CROSSFADE_SEC, ac);
    window.setTimeout(() => {
      if (fading === prev) {
        disposeLayer(prev);
        fading = null;
      }
    }, (CROSSFADE_SEC + 0.6) * 1000);
  }
  active = next;
  startScheduler();
}

function fadeOutAll() {
  const ac = getAudioContext();
  if (ac && active) {
    rampLayer(active, 0, 0.35, ac);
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
 * Pass `track` to pick a specific song (ante tune, boss theme); omit it to
 * use the scene default (menu rotation, end jingles, generic boss).
 */
export function setMusicScene(next: MusicScene, track?: TrackId | null): void {
  const nextTrack = next === 'none' ? null : resolveTrack(next, track ?? null);
  const sameScene = scene === next;
  const sameTrack = (active?.trackId ?? null) === nextTrack;
  if (sameScene && sameTrack) return;
  const shopMorph = !!active && nextTrack === active.trackId && (next === 'shop' || next === 'play');
  scene = next;
  preferredTrack = nextTrack;
  notify();
  if (!isAudioUnlocked() || muted || tabHidden || volume === 0) {
    if (next === 'none') fadeOutAll();
    return;
  }
  if (shopMorph || !sameTrack) crossfadeTo(next, nextTrack);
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
    crossfadeTo(scene, resolveTrack(scene, preferredTrack));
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
  limiter = null;
  fileCache.clear();
  menuIndex = -1;
  scene = 'none';
  preferredTrack = null;
  muted = false;
  volume = DEFAULT_MUSIC_VOLUME;
  tabHidden = false;
  duckDepth = 0;
  duckFactor = 1;
  notify();
}

/**
 * Synth voices, drum kit and per-layer mix bus for the procedural soundtrack.
 * Works on any BaseAudioContext so the same code plays live in the game and
 * renders offline for previews (`scripts/render-music.mjs`).
 */

import type { DrumId, InstrumentId, SoundId, TrackDef } from './song';
import { isDrum } from './song';

export function midiToFreq(midiNote: number): number {
  return 440 * Math.pow(2, (midiNote - 69) / 12);
}

/* ---------- Shared buffers ---------- */

const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>();
const irCache = new WeakMap<BaseAudioContext, AudioBuffer>();
const waveCache = new WeakMap<BaseAudioContext, Map<string, PeriodicWave>>();

function noise(ac: BaseAudioContext): AudioBuffer {
  let buf = noiseCache.get(ac);
  if (!buf) {
    const len = Math.floor(ac.sampleRate * 1.5);
    buf = ac.createBuffer(1, len, ac.sampleRate);
    const d = buf.getChannelData(0);
    let seed = 1234567;
    for (let i = 0; i < len; i++) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      d[i] = (seed / 0x3fffffff) - 1;
    }
    noiseCache.set(ac, buf);
  }
  return buf;
}

function impulse(ac: BaseAudioContext): AudioBuffer {
  let buf = irCache.get(ac);
  if (!buf) {
    const secs = 2.2;
    const len = Math.floor(ac.sampleRate * secs);
    buf = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      let seed = 987 + c * 31;
      for (let i = 0; i < len; i++) {
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        const n = seed / 0x3fffffff - 1;
        const t = i / ac.sampleRate;
        // Short pre-delay, smooth exponential tail.
        d[i] = t < 0.012 ? 0 : n * Math.pow(1 - t / secs, 2.6) * 0.55;
      }
    }
    irCache.set(ac, buf);
  }
  return buf;
}

function wave(ac: BaseAudioContext, key: string, harmonics: number[] | ((n: number) => number)): PeriodicWave {
  let m = waveCache.get(ac);
  if (!m) {
    m = new Map();
    waveCache.set(ac, m);
  }
  let w = m.get(key);
  if (!w) {
    const n = 40;
    const real = new Float32Array(n);
    const imag = new Float32Array(n);
    for (let i = 1; i < n; i++) imag[i] = typeof harmonics === 'function' ? harmonics(i) : (harmonics[i - 1] ?? 0);
    w = ac.createPeriodicWave(real, imag);
    m.set(key, w);
  }
  return w;
}

const pulseHarmonics = (duty: number) => (i: number) => (2 / (i * Math.PI)) * Math.sin(i * Math.PI * duty);

/* ---------- Layer bus ---------- */

export interface Channel {
  input: GainNode;
}

export interface LayerBus {
  /** Pre-filter mix input (used for pre-rendered audio files). */
  input: GainNode;
  /** Everything the layer makes ends here (post filter). */
  output: GainNode;
  filter: BiquadFilterNode;
  channels: Channel[];
  dispose(): void;
}

/** Builds a mix bus for one track: channel strips, reverb and tempo delay. */
export function createLayerBus(ac: BaseAudioContext, track: TrackDef, dest: AudioNode, filtered = false): LayerBus {
  const output = ac.createGain();
  output.gain.value = 0;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filtered ? 900 : 18000;
  filter.Q.value = filtered ? 0.7 : 0.2;
  const mix = ac.createGain();
  mix.connect(filter).connect(output).connect(dest);

  const reverb = ac.createConvolver();
  reverb.buffer = impulse(ac);
  const revIn = ac.createGain();
  const revTone = ac.createBiquadFilter();
  revTone.type = 'highpass';
  revTone.frequency.value = 220;
  revIn.connect(revTone).connect(reverb).connect(mix);

  const delay = ac.createDelay(2);
  delay.delayTime.value = (60 / track.bpm) * 0.75; // dotted 8th
  const fb = ac.createGain();
  fb.gain.value = 0.32;
  const dTone = ac.createBiquadFilter();
  dTone.type = 'lowpass';
  dTone.frequency.value = 2600;
  const delIn = ac.createGain();
  delIn.connect(delay);
  delay.connect(dTone).connect(fb).connect(delay);
  dTone.connect(mix);

  const nodes: AudioNode[] = [output, filter, mix, reverb, revIn, revTone, delay, fb, dTone, delIn];
  const channels = track.voices.map((v) => {
    const input = ac.createGain();
    input.gain.value = v.gain;
    const pan = ac.createStereoPanner();
    pan.pan.value = v.pan;
    input.connect(pan).connect(mix);
    if (v.reverb > 0) {
      const s = ac.createGain();
      s.gain.value = v.reverb;
      pan.connect(s).connect(revIn);
      nodes.push(s);
    }
    if (v.delay > 0) {
      const s = ac.createGain();
      s.gain.value = v.delay;
      pan.connect(s).connect(delIn);
      nodes.push(s);
    }
    nodes.push(input, pan);
    return { input };
  });

  return {
    input: mix,
    output,
    filter,
    channels,
    dispose() {
      for (const n of nodes) {
        try {
          n.disconnect();
        } catch {
          // already gone
        }
      }
    },
  };
}

/* ---------- Envelopes ---------- */

function env(g: AudioParam, t: number, dur: number, peak: number, a: number, d: number, sus: number, r: number): number {
  const p = Math.max(0.0002, peak);
  g.setValueAtTime(0.0001, t);
  g.exponentialRampToValueAtTime(p, t + a);
  const sustainAt = Math.max(0.0002, p * sus);
  const decayEnd = t + a + d;
  const off = Math.max(t + a + 0.005, t + dur);
  if (off > decayEnd) {
    g.exponentialRampToValueAtTime(sustainAt, decayEnd);
    g.setValueAtTime(sustainAt, off);
  } else {
    g.exponentialRampToValueAtTime(Math.max(0.0002, p * (sus + (1 - sus) * (1 - (off - t - a) / d))), off);
  }
  g.exponentialRampToValueAtTime(0.0001, off + r);
  return off + r + 0.02;
}

function percEnv(g: AudioParam, t: number, peak: number, decay: number, a = 0.003): number {
  g.setValueAtTime(0.0001, t);
  g.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
  g.exponentialRampToValueAtTime(0.0001, t + a + decay);
  return t + a + decay + 0.02;
}

function vibrato(ac: BaseAudioContext, osc: OscillatorNode, t: number, stop: number, cents: number, rate = 5.5, delay = 0.18) {
  if (stop - t < delay + 0.1) return;
  const lfo = ac.createOscillator();
  const depth = ac.createGain();
  lfo.frequency.value = rate;
  depth.gain.setValueAtTime(0, t);
  depth.gain.setValueAtTime(0, t + delay);
  depth.gain.linearRampToValueAtTime(cents, t + delay + 0.25);
  lfo.connect(depth).connect(osc.detune);
  lfo.start(t);
  lfo.stop(stop);
}

function osc(ac: BaseAudioContext, type: OscillatorType | PeriodicWave, freq: number, t: number, detune = 0): OscillatorNode {
  const o = ac.createOscillator();
  if (typeof type === 'string') o.type = type as Exclude<OscillatorType, 'custom'>;
  else o.setPeriodicWave(type);
  o.frequency.setValueAtTime(freq, t);
  if (detune) o.detune.setValueAtTime(detune, t);
  return o;
}

/* ---------- Instruments ---------- */

export function playInstrument(
  ac: BaseAudioContext,
  dest: AudioNode,
  inst: InstrumentId,
  midi: number,
  t: number,
  dur: number,
  vel: number,
) {
  const f = midiToFreq(midi);
  const g = ac.createGain();
  g.connect(dest);
  const out: OscillatorNode[] = [];
  let stop = t + dur + 0.3;
  const v = vel;

  switch (inst) {
    case 'square':
    case 'pulse':
    case 'thin': {
      const w = inst === 'square' ? 'square' : wave(ac, inst, pulseHarmonics(inst === 'pulse' ? 0.25 : 0.125));
      const o = osc(ac, w, f, t);
      stop = env(g.gain, t, dur * 0.92, v * 0.5, 0.004, 0.12, 0.55, 0.07);
      vibrato(ac, o, t, stop, 14);
      out.push(o);
      break;
    }
    case 'organ': {
      const w = wave(ac, 'organ', [1, 0.55, 0.35, 0.18, 0, 0.12, 0, 0.06]);
      const o1 = osc(ac, w, f, t);
      const o2 = osc(ac, w, f, t, 9);
      const lfo = ac.createOscillator();
      const dep = ac.createGain();
      lfo.frequency.value = 5.8;
      dep.gain.value = 7;
      lfo.connect(dep);
      dep.connect(o1.detune);
      dep.connect(o2.detune);
      const g2 = ac.createGain();
      g2.gain.value = 0.5;
      o2.connect(g2).connect(g);
      stop = env(g.gain, t, dur * 0.95, v * 0.42, 0.012, 0.15, 0.8, 0.09);
      lfo.start(t);
      lfo.stop(stop);
      out.push(o1);
      o2.start(t);
      o2.stop(stop);
      break;
    }
    case 'epiano':
    case 'bell':
    case 'marimba': {
      const ratio = inst === 'epiano' ? 1 : inst === 'bell' ? 3.5 : 4;
      const decay = inst === 'epiano' ? Math.min(1.6, dur + 0.6) : inst === 'bell' ? 1.4 : 0.38;
      const car = osc(ac, 'sine', f, t);
      const mod = osc(ac, 'sine', f * ratio, t);
      const mg = ac.createGain();
      const idx = inst === 'epiano' ? f * 1.4 : inst === 'bell' ? f * 2.2 : f * 1.1;
      mg.gain.setValueAtTime(idx * v, t);
      mg.gain.exponentialRampToValueAtTime(Math.max(1, idx * 0.05), t + (inst === 'marimba' ? 0.06 : 0.4));
      mod.connect(mg).connect(car.frequency);
      if (inst === 'epiano') {
        stop = env(g.gain, t, dur, v * 0.6, 0.003, decay, 0.25, 0.25);
      } else {
        stop = percEnv(g.gain, t, v * (inst === 'bell' ? 0.45 : 0.65), decay);
      }
      mod.start(t);
      mod.stop(stop);
      out.push(car);
      break;
    }
    case 'pluck':
    case 'saz': {
      const o = osc(ac, inst === 'saz' ? 'square' : 'sawtooth', f, t);
      if (inst === 'saz') {
        o.detune.setValueAtTime(40, t);
        o.detune.exponentialRampToValueAtTime(1, t + 0.05);
      }
      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.value = inst === 'saz' ? 6 : 1.5;
      lp.frequency.setValueAtTime(Math.min(9000, f * (inst === 'saz' ? 10 : 8)), t);
      lp.frequency.exponentialRampToValueAtTime(Math.max(200, f * 1.2), t + (inst === 'saz' ? 0.18 : 0.35));
      o.connect(lp).connect(g);
      stop = percEnv(g.gain, t, v * 0.5, Math.min(0.9, Math.max(0.25, dur + 0.25)), 0.002);
      o.start(t);
      o.stop(stop);
      return;
    }
    case 'sawlead':
    case 'brass':
    case 'pad':
    case 'strings':
    case 'choir': {
      const det = inst === 'pad' ? 11 : inst === 'strings' ? 8 : inst === 'choir' ? 6 : 6;
      const o1 = osc(ac, inst === 'choir' ? 'triangle' : 'sawtooth', f, t, -det);
      const o2 = osc(ac, inst === 'choir' ? 'triangle' : 'sawtooth', f, t, det);
      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.value = inst === 'brass' ? 2 : 0.7;
      const a = inst === 'pad' ? 0.35 : inst === 'strings' ? 0.12 : inst === 'choir' ? 0.18 : inst === 'brass' ? 0.03 : 0.01;
      if (inst === 'brass') {
        lp.frequency.setValueAtTime(500, t);
        lp.frequency.exponentialRampToValueAtTime(Math.min(6000, f * 6), t + 0.09);
        lp.frequency.exponentialRampToValueAtTime(Math.min(4000, f * 3.5), t + 0.4);
      } else {
        lp.frequency.value = inst === 'pad' ? 1500 : inst === 'strings' ? 2600 : inst === 'choir' ? 1800 : 3200;
      }
      o1.connect(lp);
      o2.connect(lp);
      lp.connect(g);
      const peak = inst === 'pad' ? 0.18 : inst === 'strings' ? 0.22 : inst === 'choir' ? 0.4 : 0.26;
      stop = env(g.gain, t, dur * 0.96, v * peak, a, 0.2, 0.8, inst === 'pad' ? 0.6 : 0.15);
      if (inst !== 'pad') {
        vibrato(ac, o1, t, stop, 10);
        vibrato(ac, o2, t, stop, 10);
      }
      out.push(o1, o2);
      break;
    }
    case 'flute':
    case 'whistle': {
      const o = osc(ac, inst === 'flute' ? 'triangle' : 'sine', f, t);
      const o2 = osc(ac, 'sine', f * 2, t);
      const g2 = ac.createGain();
      g2.gain.value = inst === 'flute' ? 0.15 : 0.05;
      o2.connect(g2).connect(g);
      if (inst === 'whistle') {
        o.detune.setValueAtTime(-60, t);
        o.detune.linearRampToValueAtTime(0, t + 0.05);
      }
      stop = env(g.gain, t, dur * 0.95, v * 0.55, 0.04, 0.1, 0.85, 0.08);
      vibrato(ac, o, t, stop, inst === 'whistle' ? 22 : 15, 5.2, 0.12);
      o2.start(t);
      o2.stop(stop);
      out.push(o);
      break;
    }
    case 'bass_tri': {
      const o = osc(ac, 'triangle', f, t);
      stop = env(g.gain, t, dur * 0.9, v * 0.85, 0.004, 0.08, 0.85, 0.05);
      out.push(o);
      break;
    }
    case 'bass_sub': {
      const o = osc(ac, 'sine', f, t);
      const o2 = osc(ac, 'triangle', f * 2, t);
      const g2 = ac.createGain();
      g2.gain.value = 0.25;
      o2.connect(g2).connect(g);
      stop = env(g.gain, t, dur * 0.92, v * 0.95, 0.005, 0.1, 0.85, 0.06);
      o2.start(t);
      o2.stop(stop);
      out.push(o);
      break;
    }
    case 'bass_pulse':
    case 'bass_synth':
    case 'bass_slap':
    case 'bass_upright': {
      const type: OscillatorType | PeriodicWave =
        inst === 'bass_pulse' ? wave(ac, 'pulse', pulseHarmonics(0.25)) : inst === 'bass_upright' ? 'triangle' : inst === 'bass_synth' ? 'square' : 'sawtooth';
      const o = osc(ac, type, f, t);
      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.value = inst === 'bass_slap' ? 5 : inst === 'bass_synth' ? 6 : 1;
      const hi = inst === 'bass_slap' ? 2600 : inst === 'bass_synth' ? 1800 : inst === 'bass_upright' ? 900 : 1100;
      lp.frequency.setValueAtTime(hi, t);
      lp.frequency.exponentialRampToValueAtTime(Math.max(120, f * 2), t + (inst === 'bass_slap' ? 0.12 : 0.22));
      o.connect(lp).connect(g);
      // Sine underneath keeps the low end solid.
      const sub = osc(ac, 'sine', f, t);
      const sg = ac.createGain();
      sg.gain.value = 0.6;
      sub.connect(sg).connect(g);
      const peak = inst === 'bass_upright' ? 0.9 : 0.6;
      stop =
        inst === 'bass_upright'
          ? percEnv(g.gain, t, v * peak, Math.min(0.7, dur + 0.15), 0.006)
          : env(g.gain, t, dur * 0.9, v * peak, 0.004, 0.12, 0.6, 0.05);
      sub.start(t);
      sub.stop(stop);
      o.start(t);
      o.stop(stop);
      return;
    }
  }
  for (const o of out) {
    o.connect(g);
    o.start(t);
    o.stop(stop);
  }
}

/* ---------- Drums ---------- */

function noiseHit(
  ac: BaseAudioContext,
  dest: AudioNode,
  t: number,
  type: BiquadFilterType,
  freq: number,
  q: number,
  peak: number,
  decay: number,
  a = 0.002,
) {
  const src = ac.createBufferSource();
  src.buffer = noise(ac);
  const fl = ac.createBiquadFilter();
  fl.type = type;
  fl.frequency.value = freq;
  fl.Q.value = q;
  const g = ac.createGain();
  const stop = percEnv(g.gain, t, peak, decay, a);
  src.connect(fl).connect(g).connect(dest);
  // Random-ish offset so repeated hits don't sound identical.
  const off = ((t * 7919) % 1) * 0.9;
  src.start(t, off);
  src.stop(stop);
}

function toneHit(ac: BaseAudioContext, dest: AudioNode, t: number, from: number, to: number, glide: number, peak: number, decay: number, type: OscillatorType = 'sine') {
  const o = osc(ac, type, from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + glide);
  const g = ac.createGain();
  const stop = percEnv(g.gain, t, peak, decay, 0.002);
  o.connect(g).connect(dest);
  o.start(t);
  o.stop(stop);
}

export function playDrum(ac: BaseAudioContext, dest: AudioNode, id: DrumId, t: number, vel: number) {
  const v = vel;
  switch (id) {
    case 'kick':
      toneHit(ac, dest, t, 150, 42, 0.1, v * 1, 0.32);
      noiseHit(ac, dest, t, 'highpass', 3000, 0.7, v * 0.12, 0.012);
      break;
    case 'snare':
      toneHit(ac, dest, t, 220, 160, 0.04, v * 0.35, 0.08, 'triangle');
      noiseHit(ac, dest, t, 'bandpass', 2200, 0.7, v * 0.75, 0.16);
      break;
    case 'clap':
      for (const d of [0, 0.011, 0.022]) noiseHit(ac, dest, t + d, 'bandpass', 1300, 1.2, v * 0.55, 0.02);
      noiseHit(ac, dest, t + 0.03, 'bandpass', 1300, 1.2, v * 0.6, 0.14);
      break;
    case 'hat':
      noiseHit(ac, dest, t, 'highpass', 7500, 0.8, v * 0.6, 0.035);
      break;
    case 'ohat':
      noiseHit(ac, dest, t, 'highpass', 7000, 0.8, v * 0.5, 0.22);
      break;
    case 'shaker':
      noiseHit(ac, dest, t, 'bandpass', 6500, 1.4, v * 0.6, 0.06, 0.015);
      break;
    case 'brush':
      noiseHit(ac, dest, t, 'bandpass', 3500, 0.6, v * 0.45, 0.12, 0.02);
      break;
    case 'rim':
      toneHit(ac, dest, t, 1700, 1600, 0.01, v * 0.4, 0.03, 'square');
      noiseHit(ac, dest, t, 'bandpass', 4000, 2, v * 0.3, 0.02);
      break;
    case 'tom':
      toneHit(ac, dest, t, 150, 85, 0.18, v * 0.9, 0.3);
      break;
    case 'tomh':
      toneHit(ac, dest, t, 230, 150, 0.15, v * 0.8, 0.24);
      break;
    case 'doum':
      toneHit(ac, dest, t, 110, 70, 0.12, v * 1, 0.35);
      noiseHit(ac, dest, t, 'lowpass', 600, 0.7, v * 0.25, 0.08);
      break;
    case 'tek':
      toneHit(ac, dest, t, 520, 480, 0.02, v * 0.35, 0.05, 'triangle');
      noiseHit(ac, dest, t, 'bandpass', 3200, 2.5, v * 0.6, 0.05);
      break;
    case 'tick':
      toneHit(ac, dest, t, 3200, 3000, 0.01, v * 0.4, 0.018);
      break;
    case 'crash':
      noiseHit(ac, dest, t, 'highpass', 4200, 0.5, v * 0.55, 1.4, 0.003);
      break;
  }
}

export function playSound(ac: BaseAudioContext, dest: AudioNode, sound: SoundId, midi: number, t: number, dur: number, vel: number) {
  if (isDrum(sound)) playDrum(ac, dest, sound, t, vel);
  else playInstrument(ac, dest, sound, midi, t, dur, vel);
}

/* ---------- Step scheduling ---------- */

export function stepSeconds(track: TrackDef): number {
  return (60 / track.bpm) * (4 / track.stepsPerBar);
}

/** Swing pushes the off-beat 8th (step 2 of each beat) late. */
export function swingOffset(track: TrackDef, step: number): number {
  return step % 4 === 2 ? track.swing * stepSeconds(track) : 0;
}

export function scheduleTrackStep(ac: BaseAudioContext, bus: LayerBus, track: TrackDef, step: number, time: number) {
  const hits = track.steps[step];
  if (!hits || hits.length === 0) return;
  const sd = stepSeconds(track);
  const t = time + swingOffset(track, step);
  for (const h of hits) {
    const voice = track.voices[h.voice];
    playSound(ac, bus.channels[h.voice].input, voice.sound, h.midi, t, h.len * sd, h.vel);
  }
}

/** Seconds for the intro plus `loops` passes of the looping part. */
export function trackSeconds(track: TrackDef, loops = 1): number {
  const bar = stepSeconds(track) * track.stepsPerBar;
  return track.loopStartBar * bar + (track.bars - track.loopStartBar) * bar * loops;
}

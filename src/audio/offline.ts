/**
 * Offline renderer for soundtrack previews (used by scripts/render-music.mjs).
 * Not imported by the game bundle.
 */

import { createLayerBus, scheduleTrackStep, stepSeconds, trackSeconds } from './engine';
import { loopStepIndex } from './scheduler';
import { TRACKS, type TrackId } from './tracks';

export async function renderTrack(id: TrackId, loops = 1, sampleRate = 44100, tail = 2.5): Promise<AudioBuffer> {
  const track = TRACKS[id];
  const seconds = trackSeconds(track, loops) + tail;
  const ac = new OfflineAudioContext(2, Math.ceil(seconds * sampleRate), sampleRate);
  const master = ac.createGain();
  master.gain.value = 0.35 * 0.45 * 2.2;
  const limiter = ac.createDynamicsCompressor();
  limiter.threshold.value = -10;
  limiter.knee.value = 8;
  limiter.ratio.value = 4;
  limiter.attack.value = 0.005;
  limiter.release.value = 0.2;
  master.connect(limiter).connect(ac.destination);
  const bus = createLayerBus(ac, track, master);
  bus.output.gain.value = 1;
  const total = track.bars * track.stepsPerBar;
  const loopStart = track.loopStartBar * track.stepsPerBar;
  const sd = stepSeconds(track);
  const count = Math.round((seconds - tail) / sd);
  for (let i = 0; i < count; i++) scheduleTrackStep(ac, bus, track, loopStepIndex(i, total, loopStart), 0.05 + i * sd);
  return ac.startRendering();
}

export function toWav(buf: AudioBuffer): Uint8Array {
  const ch = buf.numberOfChannels;
  const len = buf.length;
  const out = new DataView(new ArrayBuffer(44 + len * ch * 2));
  const w = (o: number, s: string) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF');
  out.setUint32(4, 36 + len * ch * 2, true);
  w(8, 'WAVE');
  w(12, 'fmt ');
  out.setUint32(16, 16, true);
  out.setUint16(20, 1, true);
  out.setUint16(22, ch, true);
  out.setUint32(24, buf.sampleRate, true);
  out.setUint32(28, buf.sampleRate * ch * 2, true);
  out.setUint16(32, ch * 2, true);
  out.setUint16(34, 16, true);
  w(36, 'data');
  out.setUint32(40, len * ch * 2, true);
  const data = Array.from({ length: ch }, (_, c) => buf.getChannelData(c));
  let o = 44;
  for (let i = 0; i < len; i++) {
    for (let c = 0; c < ch; c++) {
      const s = Math.max(-1, Math.min(1, data[c][i]));
      out.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      o += 2;
    }
  }
  return new Uint8Array(out.buffer);
}

export function stats(buf: AudioBuffer) {
  let peak = 0;
  let sum = 0;
  let n = 0;
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i++) {
      const a = Math.abs(d[i]);
      if (a > peak) peak = a;
      sum += d[i] * d[i];
      n++;
    }
  }
  return { peak, rmsDb: 10 * Math.log10(sum / n), seconds: buf.duration };
}

export { TRACKS };

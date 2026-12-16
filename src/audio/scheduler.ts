/**
 * Pure lookahead sequencer helpers — no AudioContext dependency.
 * A fixed-interval tick schedules notes whose start times fall inside
 * [currentTime, currentTime + scheduleAhead], so timing never drifts with
 * setTimeout jitter.
 */

export interface ScheduleStep {
  /** Absolute audio time when this step should fire. */
  time: number;
  /** Step index within the loop (0 .. loopSteps-1). */
  step: number;
  /** Bar index within the loop (0-based). */
  bar: number;
  /** Step within the current bar (0 .. stepsPerBar-1). */
  beat: number;
}

export interface SequencerClock {
  /** Next step's absolute audio time. */
  nextNoteTime: number;
  /** Absolute step counter (grows forever; modulo for pattern lookup). */
  currentStep: number;
}

export interface SequencerConfig {
  /** Beats (quarter notes) per minute. */
  bpm: number;
  /** Sequencer subdivisions per bar (e.g. 16 = sixteenth notes). */
  stepsPerBar: number;
  /** Total bars in the looping pattern. */
  bars: number;
  /** How far ahead of the playhead to schedule, in seconds. */
  scheduleAhead: number;
  /** Bar the loop returns to (bars before it are a one-time intro). */
  loopStartBar?: number;
}

/** Map an ever-growing step counter onto the pattern, honouring a one-time intro. */
export function loopStepIndex(counter: number, total: number, loopStart = 0): number {
  if (counter < total) return ((counter % total) + total) % total;
  const body = Math.max(1, total - loopStart);
  return loopStart + ((counter - total) % body);
}

/** How many times the loop body has completed after `counter` steps. */
export function loopsCompleted(counter: number, total: number, loopStart = 0): number {
  if (counter < total) return 0;
  const body = Math.max(1, total - loopStart);
  return 1 + Math.floor((counter - total) / body);
}

export function stepDuration(bpm: number, stepsPerBar: number): number {
  // One bar = 4 beats; stepsPerBar subdivisions of that bar.
  const beatsPerStep = 4 / stepsPerBar;
  return (60 / bpm) * beatsPerStep;
}

export function loopSteps(bars: number, stepsPerBar: number): number {
  return bars * stepsPerBar;
}

/**
 * Pull every step that should be scheduled in the current lookahead window.
 * Mutates `clock` so the next call continues without drift.
 */
export function collectUpcomingSteps(clock: SequencerClock, config: SequencerConfig, currentTime: number): ScheduleStep[] {
  const dur = stepDuration(config.bpm, config.stepsPerBar);
  const total = loopSteps(config.bars, config.stepsPerBar);
  const horizon = currentTime + config.scheduleAhead;
  const out: ScheduleStep[] = [];

  while (clock.nextNoteTime < horizon) {
    const step = loopStepIndex(clock.currentStep, total, (config.loopStartBar ?? 0) * config.stepsPerBar);
    const bar = Math.floor(step / config.stepsPerBar);
    const beat = step % config.stepsPerBar;
    out.push({ time: clock.nextNoteTime, step, bar, beat });
    clock.nextNoteTime += dur;
    clock.currentStep += 1;
  }
  return out;
}

/** Align a restarted clock so the next note is slightly ahead of now. */
export function resetClock(currentTime: number, leadIn = 0.05): SequencerClock {
  return { nextNoteTime: currentTime + leadIn, currentStep: 0 };
}

/**
 * Decide how many scheduler ticks are needed to cover `duration` seconds
 * given an interval of `intervalMs`. Useful for tests.
 */
export function ticksToCover(durationSec: number, intervalMs: number, scheduleAhead: number): number {
  const useful = scheduleAhead;
  const perTick = intervalMs / 1000;
  // Each tick advances the scheduled horizon by roughly `perTick` once filled.
  return Math.ceil((durationSec + useful) / perTick) + 1;
}

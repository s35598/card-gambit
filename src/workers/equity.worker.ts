import { EquityJob, type EquityResult, type HoleCards } from '../core/holdem';
import { Rng } from '../core/rng';

export type EquityRequest =
  | { type: 'start'; id: string; players: HoleCards[]; board: number[]; iterations: number; seed: number }
  | { type: 'cancel' };

export type EquityResponse =
  | { type: 'progress'; id: string; result: EquityResult; total: number; done: boolean }
  | { type: 'error'; id: string; message: string };

const BATCH = 20_000;
const ctx = self as unknown as DedicatedWorkerGlobalScope;
let activeId = '';

function post(msg: EquityResponse) {
  ctx.postMessage(msg);
}

ctx.onmessage = (e: MessageEvent<EquityRequest>) => {
  const msg = e.data;
  if (msg.type === 'cancel') {
    activeId = '';
    return;
  }
  const { id } = msg;
  activeId = id;
  let job: EquityJob;
  try {
    job = new EquityJob(msg.players, msg.board, msg.iterations);
  } catch (err) {
    post({ type: 'error', id, message: err instanceof Error ? err.message : String(err) });
    return;
  }
  const rng = new Rng(msg.seed);
  const run = () => {
    if (activeId !== id) return;
    const done = job.step(BATCH, rng);
    post({ type: 'progress', id, result: job.result(), total: job.total, done });
    // Yield between batches so a newer request or a cancel can arrive.
    if (!done) setTimeout(run, 0);
  };
  run();
};

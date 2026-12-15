/// <reference lib="webworker" />
import { drawOdds, suggestDiscards, type DiscardInput, type DrawOddsInput } from '../core/odds';

export type OddsRequest =
  | { id: number; kind: 'draw'; input: DrawOddsInput }
  | { id: number; kind: 'suggest'; input: DiscardInput };

self.onmessage = (e: MessageEvent<OddsRequest>) => {
  const req = e.data;
  const started = performance.now();
  if (req.kind === 'draw') {
    const result = drawOdds(req.input);
    self.postMessage({ id: req.id, kind: req.kind, result, ms: performance.now() - started });
  } else {
    const result = suggestDiscards(req.input, { samples: 200, top: 4 });
    self.postMessage({ id: req.id, kind: req.kind, result, ms: performance.now() - started });
  }
};

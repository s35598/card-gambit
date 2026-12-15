import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FACE_HOLD_MS,
  baselineBossMood,
  baselinePlayerMood,
  bossMoodFromEvent,
  playerMoodFromEvent,
  type BossFaceMood,
  type FaceContext,
  type FaceEvent,
  type PlayerFaceMood,
} from './faceMood';

export function useFaceMood(ctx: FaceContext) {
  const [playerMood, setPlayerMood] = useState<PlayerFaceMood>(() => baselinePlayerMood(ctx));
  const [bossMood, setBossMood] = useState<BossFaceMood>(baselineBossMood);
  const playerTimer = useRef(0);
  const bossTimer = useRef(0);
  const ctxRef = useRef(ctx);
  const reacting = useRef(false);

  useEffect(() => {
    ctxRef.current = ctx;
  }, [ctx]);

  useEffect(
    () => () => {
      if (playerTimer.current) window.clearTimeout(playerTimer.current);
      if (bossTimer.current) window.clearTimeout(bossTimer.current);
    },
    [],
  );

  // When idle (no active reaction), track baseline as boss/hands change.
  useEffect(() => {
    if (reacting.current) return;
    setPlayerMood(baselinePlayerMood(ctx));
  }, [ctx]);

  const react = useCallback((event: FaceEvent) => {
    const nextPlayer = playerMoodFromEvent(event, ctxRef.current);
    setPlayerMood(nextPlayer);
    reacting.current = true;
    if (playerTimer.current) window.clearTimeout(playerTimer.current);
    playerTimer.current = window.setTimeout(() => {
      playerTimer.current = 0;
      reacting.current = false;
      setPlayerMood(baselinePlayerMood(ctxRef.current));
    }, FACE_HOLD_MS);

    if (ctxRef.current.bossActive || event.type === 'boss_intro' || event.type === 'blind_lost') {
      const nextBoss = bossMoodFromEvent(event);
      if (nextBoss) {
        setBossMood(nextBoss);
        if (bossTimer.current) window.clearTimeout(bossTimer.current);
        if (nextBoss !== 'defeated') {
          bossTimer.current = window.setTimeout(() => {
            bossTimer.current = 0;
            setBossMood(baselineBossMood());
          }, FACE_HOLD_MS);
        }
      }
    }
  }, []);

  const resetFaces = useCallback(() => {
    if (playerTimer.current) window.clearTimeout(playerTimer.current);
    if (bossTimer.current) window.clearTimeout(bossTimer.current);
    playerTimer.current = 0;
    bossTimer.current = 0;
    reacting.current = false;
    setPlayerMood(baselinePlayerMood(ctxRef.current));
    setBossMood(baselineBossMood());
  }, []);

  return { playerMood, bossMood, react, resetFaces };
}

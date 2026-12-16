import { useEffect, useState, type CSSProperties } from 'react';
import { BOSSES, bossAssetKey, type BossId, type BossPortraitMood } from '../core/blinds';
import { FacePortrait } from '../ui/FacePortrait';
import { sfx } from '../audio/sfx';
import { bossTimbre, bossVoice, moodReaction, typedChars, type SpeechTurn } from './bossDialogue';
import type { PlayerFaceMood } from './faceMood';
import { t } from '../i18n/lang';

export interface BossLine {
  boss: BossId;
  /** The exchange, shown one turn at a time (boss and player can alternate). */
  turns: SpeechTurn[];
  /** Boss portrait mood while the boss speaks. */
  mood: BossPortraitMood;
  /** Player portrait mood while the player speaks. */
  playerMood?: PlayerFaceMood;
  /** Changes for every new exchange so the bubble re-types. */
  token: number;
}

/** Typewriter speed (ms per character at 1×). */
const TYPE_MS = 30;

/**
 * Speech bubble floating over the table for a mid-fight exchange. It stays
 * until clicked: a click finishes the line, the next click shows the next
 * turn, and after the last turn it closes. Never blocks the cards below.
 */
export function BossSpeech({ line, speed, onDone }: { line: BossLine; speed: number; onDone: () => void }) {
  const [idx, setIdx] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [skipped, setSkipped] = useState(false);
  const [token, setToken] = useState(line.token);
  // New exchange: start over (state reset during render, no effect needed).
  if (token !== line.token) {
    setToken(line.token);
    setIdx(0);
    setElapsed(0);
    setSkipped(false);
  }

  const turn = line.turns[Math.min(idx, line.turns.length - 1)];
  const chars = Array.from(turn?.text ?? '');
  const shown = skipped ? chars.length : typedChars(turn?.text ?? '', elapsed, TYPE_MS);
  const lineDone = shown >= chars.length;
  const last = idx >= line.turns.length - 1;

  useEffect(() => {
    if (lineDone) return;
    const start = performance.now() - elapsed / Math.max(1, speed);
    const tick = window.setInterval(() => setElapsed((performance.now() - start) * Math.max(1, speed)), TYPE_MS);
    return () => window.clearInterval(tick);
    // elapsed is only the resume point.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, token, speed, lineDone]);

  // The fighting boss reacts out loud (laugh, growl, gasp, wail) as its line starts.
  useEffect(() => {
    if (!turn || turn.speaker !== line.boss) return;
    const kind = moodReaction(line.mood);
    if (kind) sfx.bossVoice(kind, bossVoice(turn.speaker), bossTimbre(turn.speaker));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, token]);

  // Typewriter blip on every other visible letter, in the speaker's voice.
  useEffect(() => {
    if (!turn || skipped) return;
    if (shown > 0 && shown < chars.length && shown % 2 === 0 && /\S/.test(chars[shown - 1])) sfx.talk(bossVoice(turn.speaker));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown]);

  if (!turn) return null;
  const def = BOSSES[line.boss];
  const isPlayer = turn.speaker === 'player';
  const speakerDef = isPlayer ? null : BOSSES[turn.speaker as BossId];
  const name = isPlayer ? t('You') : (speakerDef?.name ?? def.name);

  const advance = () => {
    if (!lineDone) {
      setSkipped(true);
      return;
    }
    if (last) {
      onDone();
      return;
    }
    setIdx(idx + 1);
    setElapsed(0);
    setSkipped(false);
  };

  return (
    <button
      type="button"
      className={`boss-speech ${isPlayer ? 'is-player' : ''}`}
      style={{ '--boss': (speakerDef ?? def).color } as CSSProperties}
      onClick={advance}
      aria-label={`${name}: ${turn.text}`}
    >
      {isPlayer ? (
        <FacePortrait kind="player" mood={line.playerMood ?? 'happy'} className="boss-speech-face" />
      ) : (
        <FacePortrait
          kind="boss"
          mood={turn.speaker === line.boss ? line.mood : 'menacing'}
          assetKey={bossAssetKey(turn.speaker as BossId)}
          className="boss-speech-face"
        />
      )}
      <span className="boss-speech-bubble">
        <span className="boss-speech-name pixel">{name}</span>
        <span className="boss-speech-text" aria-hidden>
          {chars.slice(0, shown).join('')}
          <span className="boss-speech-ghost">{chars.slice(shown).join('')}</span>
        </span>
        {lineDone && (
          <span className="boss-speech-next pixel" aria-hidden>
            {last ? '✕' : '▼'}
          </span>
        )}
        {line.turns.length > 1 && (
          <span className="boss-speech-count pixel" aria-hidden>
            {idx + 1}/{line.turns.length}
          </span>
        )}
      </span>
    </button>
  );
}

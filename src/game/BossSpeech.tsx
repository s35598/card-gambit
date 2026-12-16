import { useEffect, useState, type CSSProperties } from 'react';
import { BOSSES, bossAssetKey, type BossId, type BossPortraitMood } from '../core/blinds';
import { FacePortrait } from '../ui/FacePortrait';
import { sfx } from '../audio/sfx';
import { bossVoice, typedChars } from './bossDialogue';

export interface BossLine {
  boss: BossId;
  text: string;
  mood: BossPortraitMood;
  /** Changes for every new line so the bubble re-types. */
  token: number;
}

/** How long a mid-fight line stays up (ms at 1×). */
export const BOSS_LINE_MS = 3600;

/**
 * Small speech bubble with the boss portrait, floating over the table for a
 * taunt or the "you beat me" line. Never blocks input; click to dismiss.
 */
export function BossSpeech({ line, speed, onDone }: { line: BossLine; speed: number; onDone: () => void }) {
  const [elapsed, setElapsed] = useState(0);
  const def = BOSSES[line.boss];

  useEffect(() => {
    const start = performance.now();
    const tick = window.setInterval(() => setElapsed((performance.now() - start) * Math.max(1, speed)), 30);
    const done = window.setTimeout(onDone, BOSS_LINE_MS / Math.max(1, speed));
    return () => {
      window.clearInterval(tick);
      window.clearTimeout(done);
    };
  }, [line.token, speed, onDone]);

  const chars = Array.from(line.text);
  const shown = typedChars(line.text, elapsed);

  // Typewriter blip on every other visible letter, in this boss's voice.
  useEffect(() => {
    const letters = Array.from(line.text);
    if (shown > 0 && shown < letters.length && shown % 2 === 0 && /\S/.test(letters[shown - 1])) sfx.talk(bossVoice(line.boss));
  }, [shown, line.text, line.boss]);
  return (
    <button
      type="button"
      className="boss-speech"
      style={{ '--boss': def.color } as CSSProperties}
      onClick={onDone}
      aria-label={`${def.name}: ${line.text}`}
    >
      <FacePortrait kind="boss" mood={line.mood} assetKey={bossAssetKey(line.boss)} className="boss-speech-face" />
      <span className="boss-speech-bubble">
        <span className="boss-speech-name pixel">{def.name}</span>
        <span className="boss-speech-text" aria-hidden>
          {chars.slice(0, shown).join('')}
          <span className="boss-speech-ghost">{chars.slice(shown).join('')}</span>
        </span>
      </span>
    </button>
  );
}

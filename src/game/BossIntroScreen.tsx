import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { playBossIntroStinger } from '../audio/bossIntroStinger';
import { sfx } from '../audio/sfx';
import { BOSSES, bossAssetKey, bossIntroConfig, bossRuleText, isFinalAnte, portraitMoodFor, type BlindInfo, type BossId } from '../core/blinds';
import { prefersReducedMotion } from '../fx/fx';
import { FacePortrait } from '../ui/FacePortrait';
import {
  bossIntroTiming,
  bossNameLetters,
  metaRevealMs,
  nameRevealEndMs,
  scaleIntroMs,
} from './bossIntro';
import { fmtInt } from './format';
import { bossTimbre, bossVoice, introSpeaker, introText, pickBossIntro, typedChars } from './bossDialogue';
import { dialogueMemory } from './dialogueMemory';
import '../styles/boss-intro.css';
import { t } from '../i18n/lang';

interface BossIntroScreenProps {
  blind: BlindInfo;
  /** Run seed: picks the dialogue script (same seed + ante → same lines). */
  seed: string;
  speed: 1 | 2 | 4;
  onFight: () => void;
}

/** Typewriter speed for the dialogue bubble (ms per character at 1×). */
const TYPE_MS = 28;

/**
 * Full-screen dramatic Boss Intro before a boss round starts.
 * Character bosses then speak a few lines in a speech bubble: a click,
 * Enter or Space finishes the current line, then moves to the next one, and
 * after the last line starts the fight. The Fight button always skips ahead.
 * Bosses without dialogue keep the old behaviour (any click fights).
 */
export function BossIntroScreen({ blind, seed, speed, onFight }: BossIntroScreenProps) {
  const bossId = blind.boss!;
  const def = BOSSES[bossId];
  /** Ante 8: the favourite there is the final showdown (dramatic intro, own script). */
  const final = isFinalAnte(blind.ante);
  const cfg = { ...bossIntroConfig(bossId), ...(final ? { dramatic: true } : {}) };
  const reduced = prefersReducedMotion();
  const timing = useMemo(() => bossIntroTiming(cfg.dramatic), [cfg.dramatic]);
  const letters = useMemo(() => bossNameLetters(def.name), [def.name]);

  // Reduced-motion: show the finished frame immediately (no staged setState in effects).
  const [visibleLetters, setVisibleLetters] = useState(() => (reduced ? letters.length : 0));
  const [showPortrait, setShowPortrait] = useState(reduced);
  const [showMeta, setShowMeta] = useState(reduced);
  const [ready, setReady] = useState(reduced);
  const [shake, setShake] = useState(false);
  const fought = useRef(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  const script = useMemo(() => pickBossIntro(bossId, seed, blind.ante, dialogueMemory), [bossId, seed, blind.ante]);
  const lines = useMemo(() => script.map(introText), [script]);
  const hasLines = lines.length > 0;
  /** Index of the line in the bubble; -1 until the dialogue starts. */
  const [lineIdx, setLineIdx] = useState(() => (reduced && lines.length ? 0 : -1));
  const [typed, setTyped] = useState(() => (reduced && lines.length ? Array.from(lines[0]).length : 0));
  const line = lineIdx >= 0 ? lines[lineIdx] : '';
  /** A guest (e.g. Pornolef on Avdol's intro) can take over the bubble and portrait for a line. */
  const speaker = lineIdx >= 0 && script[lineIdx] ? introSpeaker(script[lineIdx], bossId) : bossId;
  const playerTalks = speaker === 'player';
  const guest = speaker !== bossId && speaker !== 'player' ? BOSSES[speaker] : null;
  /** The boss answers a guest boss's shout with a grin (Avdol's "YES I AM!"). */
  const prev = lineIdx > 0 ? script[lineIdx - 1] : undefined;
  const answersGuest = !!prev && typeof prev !== 'string' && prev.speaker !== 'player';
  const voice = bossVoice(speaker);
  const lineLen = Array.from(line).length;
  const lineDone = typed >= lineLen;
  const talkDone = lines.length === 0 || (lineIdx === lines.length - 1 && lineDone);

  const fight = () => {
    if (fought.current || !ready) return;
    fought.current = true;
    sfx.click();
    onFight();
  };

  /** Click / Enter / Space: finish the line, then the next line, then fight. */
  const advance = () => {
    if (lineIdx >= 0 && !lineDone) {
      setTyped(lineLen);
      return;
    }
    if (lineIdx >= 0 && lineIdx < lines.length - 1) {
      setLineIdx(lineIdx + 1);
      setTyped(reduced ? Array.from(lines[lineIdx + 1]).length : 0);
      return;
    }
    if (talkDone) fight();
  };

  // A laugh as the boss opens its mouth; a guest bursting in (Pornolef) gasps instead.
  useEffect(() => {
    if (lineIdx < 0 || playerTalks) return;
    if (guest) sfx.bossVoice('shock', voice, bossTimbre(speaker));
    else if (lineIdx === 0 || answersGuest) sfx.bossVoice('laugh', voice, bossTimbre(speaker));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lineIdx]);

  // Typewriter for the current line.
  useEffect(() => {
    if (lineIdx < 0 || reduced || lineDone) return;
    const start = performance.now() - typed * TYPE_MS;
    const id = window.setInterval(() => {
      const n = typedChars(line, (performance.now() - start) * Math.max(1, speed), TYPE_MS);
      setTyped(n);
      if (n % 2 === 0 && /\S/.test(Array.from(line)[n - 1] ?? '')) sfx.talk(voice);
      if (n >= lineLen) window.clearInterval(id);
    }, TYPE_MS);
    return () => window.clearInterval(id);
    // typed is the resume point only; re-running on every char would restart the timer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lineIdx, line, lineLen, reduced, speed, voice, lineDone]);

  useEffect(() => {
    const nameHit = scaleIntroMs(timing.nameStartMs, speed, reduced);
    playBossIntroStinger({
      dramatic: cfg.dramatic,
      nameHitMs: nameHit,
      durationSec: reduced ? 0.4 : cfg.dramatic ? 4.2 : 3.2,
    });

    if (reduced) return;

    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => {
      timers.push(window.setTimeout(fn, scaleIntroMs(ms, speed, false)));
    };

    at(timing.impactMs, () => setShake(true));
    at(320, () => setShake(false));
    at(timing.portraitMs, () => setShowPortrait(true));

    // Heavier slam on the first letter beat
    at(timing.nameStartMs, () => sfx.bossSlam());

    letters.forEach((ch, i) => {
      at(timing.nameStartMs + i * timing.letterMs, () => {
        setVisibleLetters(i + 1);
        if (ch.trim()) sfx.thud();
      });
    });

    at(metaRevealMs(timing, letters.length), () => {
      setShowMeta(true);
      // Dialogue starts with the rule / target reveal.
      if (hasLines) {
        setLineIdx((i) => (i < 0 ? 0 : i));
      }
    });
    at(Math.max(timing.readyMs, nameRevealEndMs(timing, letters.length) + 200), () => setReady(true));

    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [cfg.dramatic, letters, reduced, speed, timing, hasLines]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v || !showPortrait || !cfg.introClip || reduced) return;
    v.muted = true;
    v.currentTime = 0;
    void v.play()?.catch(() => {});
  }, [showPortrait, cfg.introClip, reduced]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        if (lineIdx < 0 && !ready) return;
        e.preventDefault();
        if (lines.length > 0) advance();
        else fight();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (typeof document === 'undefined') return null;

  const style = {
    '--boss': cfg.accent,
  } as CSSProperties;

  const showClip = Boolean(cfg.introClip) && !reduced;

  return createPortal(
    <div
      className={`boss-intro ${cfg.dramatic ? 'boss-intro-dramatic' : ''} ${shake ? 'boss-intro-shake' : ''} ${ready ? 'is-ready' : ''}`}
      style={style}
      role="dialog"
      aria-modal
      aria-label={t('{name} boss intro', { name: def.name })}
      onClick={() => {
        if (lines.length > 0) advance();
        else if (ready) fight();
      }}
    >
      <div className="boss-intro-vignette" aria-hidden />
      <div className="boss-intro-scanlines" aria-hidden />
      <div className="boss-intro-pulse" aria-hidden />

      <div className="boss-intro-stage">
        <div className={`boss-intro-visual ${showPortrait ? 'in' : ''} ${playerTalks || guest ? 'has-guest' : ''}`}>
          {showClip ? (
            <video
              ref={videoRef}
              className="boss-intro-clip"
              muted
              playsInline
              preload="auto"
              disablePictureInPicture
              aria-hidden
            >
              <source src={`${import.meta.env.BASE_URL}fx/${cfg.introClip}.webm`} type="video/webm" />
              <source src={`${import.meta.env.BASE_URL}fx/${cfg.introClip}.mp4`} type="video/mp4" />
            </video>
          ) : cfg.portrait || cfg.hasPortrait ? (
            <FacePortrait
              kind="boss"
              mood={answersGuest ? 'laughing' : (cfg.portrait ?? 'menacing')}
              assetKey={cfg.assetKey ?? 'boss'}
              full={!!cfg.fullPortrait}
              className="boss-intro-face"
            />
          ) : (
            <div className="boss-intro-glyph pixel" aria-hidden>
              {cfg.glyph}
            </div>
          )}
          {/* The player or a guest boss takes the stage for their line; the boss's clip keeps running underneath. */}
          {playerTalks ? (
            <FacePortrait kind="player" mood="happy" className="boss-intro-face boss-intro-guest boss-intro-player" />
          ) : guest ? (
            <FacePortrait
              kind="boss"
              mood={portraitMoodFor(speaker as BossId, 'shocked')}
              assetKey={bossAssetKey(speaker as BossId)}
              full={!!guest.fullPortrait}
              className="boss-intro-face boss-intro-guest"
            />
          ) : null}
        </div>

        {lines.length > 0 && (
          <div
            className={`boss-intro-bubble ${lineIdx >= 0 ? 'in' : ''}`}
            role="status"
            aria-live="polite"
            aria-label={lineIdx >= 0 ? `${playerTalks ? t('You') : (guest?.name ?? def.name)}: ${line}` : undefined}
          >
            {(guest || playerTalks) && (
              <span className={`boss-intro-bubble-speaker pixel ${playerTalks ? 'is-player' : ''}`}>
                {playerTalks ? t('You') : guest!.name}
              </span>
            )}
            <span className="boss-intro-bubble-text" aria-hidden>
              {Array.from(line).slice(0, typed).join('')}
              <span className="boss-intro-bubble-ghost">{Array.from(line).slice(typed).join('')}</span>
            </span>
            {lineIdx >= 0 && lineDone && (
              <span className="boss-intro-bubble-next pixel" aria-hidden>
                {talkDone ? '⚔' : '▼'}
              </span>
            )}
            {lines.length > 1 && (
              <span className="boss-intro-bubble-count pixel" aria-hidden>
                {Math.max(1, lineIdx + 1)}/{lines.length}
              </span>
            )}
          </div>
        )}

        <div className="boss-intro-name pixel" aria-label={def.name}>
          {letters.map((ch, i) => (
            <span
              key={`${ch}-${i}`}
              className={`boss-intro-letter ${i < visibleLetters ? 'in' : ''}${ch === ' ' ? ' sp' : ''}`}
            >
              {ch === ' ' ? '\u00a0' : ch}
            </span>
          ))}
        </div>

        <div className={`boss-intro-meta ${showMeta ? 'in' : ''}`}>
          <div className="boss-intro-ante pixel">
            Ante {blind.ante}
            {final && <span className="boss-intro-final"> · {t('Final showdown')}</span>}
          </div>
          <div className="boss-intro-rule">{bossRuleText(blind)}</div>
          <div className="boss-intro-target">
            <span className="t-muted">{t('Score at least')}</span>
            <span className="pixel">{fmtInt(blind.target)}</span>
          </div>
        </div>

        <button
          type="button"
          className={`btn btn-crimson btn-lg boss-intro-fight ${ready ? 'in' : ''}`}
          disabled={!ready}
          autoFocus={ready}
          onClick={(e) => {
            e.stopPropagation();
            fight();
          }}
        >
          {t('Fight · Savaş')}
        </button>
        {ready && (
          <p className="boss-intro-hint t-muted">
            {lines.length > 0 && !talkDone ? t('Click / Enter: next line · Fight: skip') : t('Enter / Space / click anywhere')}
          </p>
        )}
      </div>
    </div>,
    document.body,
  );
}

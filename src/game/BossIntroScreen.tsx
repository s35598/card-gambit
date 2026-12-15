import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { playBossIntroStinger } from '../audio/bossIntroStinger';
import { sfx } from '../audio/sfx';
import { BOSSES, bossIntroConfig, bossRuleText, type BlindInfo } from '../core/blinds';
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
import '../styles/boss-intro.css';

interface BossIntroScreenProps {
  blind: BlindInfo;
  speed: 1 | 2 | 4;
  onFight: () => void;
}

/**
 * Full-screen dramatic Boss Intro before a boss round starts.
 * Skippable after ~1.5s (or immediately under reduced motion) via Fight,
 * Enter / Space, or a click anywhere.
 */
export function BossIntroScreen({ blind, speed, onFight }: BossIntroScreenProps) {
  const bossId = blind.boss!;
  const def = BOSSES[bossId];
  const cfg = bossIntroConfig(bossId);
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

  const fight = () => {
    if (fought.current || !ready) return;
    fought.current = true;
    sfx.click();
    onFight();
  };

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
    at(timing.nameStartMs, () => sfx.total());

    letters.forEach((ch, i) => {
      at(timing.nameStartMs + i * timing.letterMs, () => {
        setVisibleLetters(i + 1);
        if (ch.trim()) sfx.thud();
      });
    });

    at(metaRevealMs(timing, letters.length), () => setShowMeta(true));
    at(Math.max(timing.readyMs, nameRevealEndMs(timing, letters.length) + 200), () => setReady(true));

    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [cfg.dramatic, letters, reduced, speed, timing]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v || !showPortrait || !cfg.introClip || reduced) return;
    v.muted = true;
    v.currentTime = 0;
    void v.play()?.catch(() => {});
  }, [showPortrait, cfg.introClip, reduced]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!ready) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fight();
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
      aria-label={`${def.name} boss intro`}
      onClick={() => {
        if (ready) fight();
      }}
    >
      <div className="boss-intro-vignette" aria-hidden />
      <div className="boss-intro-scanlines" aria-hidden />
      <div className="boss-intro-pulse" aria-hidden />

      <div className="boss-intro-stage">
        <div className={`boss-intro-visual ${showPortrait ? 'in' : ''}`}>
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
              mood={cfg.portrait ?? 'menacing'}
              assetKey={cfg.assetKey ?? 'boss'}
              full={!!cfg.fullPortrait}
              className="boss-intro-face"
            />
          ) : (
            <div className="boss-intro-glyph pixel" aria-hidden>
              {cfg.glyph}
            </div>
          )}
        </div>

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
          <div className="boss-intro-ante pixel">Ante {blind.ante}</div>
          <div className="boss-intro-rule">{bossRuleText(blind)}</div>
          <div className="boss-intro-target">
            <span className="t-muted">Score at least</span>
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
          Fight · Savaş
        </button>
        {ready && <p className="boss-intro-hint t-muted">Enter / Space / click anywhere</p>}
      </div>
    </div>,
    document.body,
  );
}

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { sfx } from '../audio/sfx';
import { tutorialCounter, type TutorialProgress, type TutorialStep } from './tutorial';
import { t } from '../i18n/lang';

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const PAD = 6;

function findTarget(step: TutorialStep): Element | null {
  for (const sel of [step.target, ...(step.alt ?? [])]) {
    for (const el of document.querySelectorAll(sel)) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) return el;
    }
  }
  return null;
}

function sameRect(a: Rect | null, b: Rect | null): boolean {
  if (!a || !b) return a === b;
  return Math.abs(a.top - b.top) < 1 && Math.abs(a.left - b.left) < 1 && Math.abs(a.width - b.width) < 1 && Math.abs(a.height - b.height) < 1;
}

/** Tracks the spotlight target through layout shifts, scrolling and resizes. */
function useTargetRect(step: TutorialStep): Rect | null {
  const [rect, setRect] = useState<Rect | null>(null);
  useEffect(() => {
    let raf = 0;
    let last: Rect | null = null;
    const tick = () => {
      const el = findTarget(step);
      const r = el?.getBoundingClientRect();
      const next = r ? { top: r.top, left: r.left, width: r.width, height: r.height } : null;
      if (!sameRect(last, next)) {
        last = next;
        setRect(next);
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [step]);
  return rect;
}

interface Props {
  step: TutorialStep;
  progress: TutorialProgress;
  onNext: () => void;
  onSkip: () => void;
}

/**
 * First-run coach: dims the table, rings one element and explains it in a
 * pixel speech bubble. The dim layer ignores the pointer so the player can
 * keep playing while it is open.
 */
export function TutorialCoach({ step, progress, onNext, onSkip }: Props) {
  const rect = useTargetRect(step);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const [bubblePos, setBubblePos] = useState<CSSProperties>({ visibility: 'hidden' });
  const { index, total } = tutorialCounter(progress);
  const last = index >= total;

  useLayoutEffect(() => {
    const bubble = bubbleRef.current;
    if (!bubble) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const bw = bubble.offsetWidth;
    const bh = bubble.offsetHeight;
    if (!rect) {
      setBubblePos({ left: Math.max(12, (vw - bw) / 2), top: Math.max(12, (vh - bh) / 2) });
      return;
    }
    const gap = 14;
    const below = rect.top + rect.height + PAD + gap;
    const above = rect.top - PAD - gap - bh;
    let top: number;
    let side: 'below' | 'above' | 'over';
    if (below + bh <= vh - 8) {
      top = below;
      side = 'below';
    } else if (above >= 8) {
      top = above;
      side = 'above';
    } else {
      top = Math.max(8, Math.min(vh - bh - 8, rect.top + rect.height / 2 - bh / 2));
      side = 'over';
    }
    const center = rect.left + rect.width / 2;
    const left = Math.max(8, Math.min(vw - bw - 8, center - bw / 2));
    const arrow = Math.max(18, Math.min(bw - 18, center - left));
    setBubblePos({ left, top, '--coach-arrow': `${arrow}px` } as CSSProperties);
    bubble.dataset.side = side;
  }, [rect, step]);

  const next = () => {
    sfx.click();
    onNext();
  };
  const skip = () => {
    sfx.click();
    onSkip();
  };

  return (
    <div className="coach" role="dialog" aria-modal="false" aria-labelledby="coach-title">
      {rect ? (
        <div
          className="coach-spot"
          aria-hidden
          style={{
            top: rect.top - PAD,
            left: rect.left - PAD,
            width: rect.width + PAD * 2,
            height: rect.height + PAD * 2,
          }}
        />
      ) : (
        <div className="coach-dim" aria-hidden />
      )}
      <div ref={bubbleRef} className="coach-bubble panel" style={bubblePos} key={step.id}>
        <div className="coach-head">
          <span className="coach-eyebrow pixel">
            {t('Tutorial {n}/{total}', { n: index, total })}
          </span>
          <button type="button" className="coach-skip" onClick={skip}>
            {t('Skip')}
          </button>
        </div>
        <h3 id="coach-title" className="coach-title pixel">
          {step.title}
        </h3>
        <p className="coach-body">{step.body}</p>
        <div className="coach-actions">
          <div className="coach-dots" aria-hidden>
            {Array.from({ length: total }, (_, i) => (
              <span key={i} className={i < index ? 'on' : ''} />
            ))}
          </div>
          <button type="button" className="btn btn-gold btn-sm" onClick={next} autoFocus>
            {last ? t('Got it') : t('Next')}
          </button>
        </div>
      </div>
    </div>
  );
}

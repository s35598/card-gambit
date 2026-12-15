import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';

/**
 * One shared floating tooltip for every card in the game. Mouse: shows on
 * hover. Touch: shows on a long press (and swallows the click that follows,
 * so a long press never selects or buys anything); the next tap anywhere
 * closes it. Rendered in a portal so panels with overflow never clip it.
 */

export type TipTone = 'teal' | 'crimson' | 'gold' | 'orange' | 'violet' | 'steel';

interface TipState {
  anchor: HTMLElement;
  content: ReactNode;
  tone: TipTone;
  sticky: boolean;
}

let current: TipState | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function showTip(next: TipState) {
  current = next;
  emit();
}

function hideTip(anchor?: HTMLElement) {
  if (!current || (anchor && current.anchor !== anchor)) return;
  current = null;
  emit();
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

const LONG_PRESS_MS = 380;
const MOVE_CANCEL_PX = 10;

export interface CardTipHandlers {
  onPointerEnter: (e: PointerEvent<HTMLElement>) => void;
  onPointerLeave: (e: PointerEvent<HTMLElement>) => void;
  onPointerDown: (e: PointerEvent<HTMLElement>) => void;
  onPointerMove: (e: PointerEvent<HTMLElement>) => void;
  onPointerUp: () => void;
  onPointerCancel: () => void;
  onClickCapture: (e: MouseEvent<HTMLElement>) => void;
  onContextMenu: (e: MouseEvent<HTMLElement>) => void;
}

/**
 * Returns pointer handlers to spread on a card element. `content` is read
 * when the tip opens; pass `null` to disable the tip.
 */
export function useCardTip(content: (() => ReactNode) | null, tone: TipTone = 'teal'): CardTipHandlers {
  const timer = useRef<number | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const swallowClick = useRef(false);
  const anchorRef = useRef<HTMLElement | null>(null);
  const contentRef = useRef(content);
  const toneRef = useRef(tone);
  useEffect(() => {
    contentRef.current = content;
    toneRef.current = tone;
  });

  const clear = useCallback(() => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    start.current = null;
  }, []);

  useEffect(
    () => () => {
      clear();
      if (anchorRef.current) hideTip(anchorRef.current);
    },
    [clear],
  );

  const open = (el: HTMLElement, sticky: boolean) => {
    const render = contentRef.current;
    if (!render) return;
    anchorRef.current = el;
    showTip({ anchor: el, content: render(), tone: toneRef.current, sticky });
  };

  return {
    onPointerEnter: (e) => {
      if (e.pointerType === 'mouse') open(e.currentTarget, false);
    },
    onPointerLeave: (e) => {
      if (e.pointerType === 'mouse') hideTip(e.currentTarget);
    },
    onPointerDown: (e) => {
      if (e.pointerType === 'mouse') {
        // Clicking re-renders the card (selection lift); keep the tip fresh.
        return;
      }
      clear();
      swallowClick.current = false;
      if (!contentRef.current) return;
      const el = e.currentTarget;
      start.current = { x: e.clientX, y: e.clientY };
      timer.current = window.setTimeout(() => {
        timer.current = null;
        swallowClick.current = true;
        open(el, true);
        navigator.vibrate?.(12);
      }, LONG_PRESS_MS);
    },
    onPointerMove: (e) => {
      if (!start.current) return;
      if (Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > MOVE_CANCEL_PX) clear();
    },
    onPointerUp: clear,
    onPointerCancel: clear,
    onClickCapture: (e) => {
      if (swallowClick.current) {
        swallowClick.current = false;
        e.preventDefault();
        e.stopPropagation();
      }
    },
    onContextMenu: (e) => {
      // Long press on touch opens the browser menu; the tip replaces it.
      if (contentRef.current && (swallowClick.current || timer.current !== null)) e.preventDefault();
    },
  };
}

const MARGIN = 8;
const GAP = 10;

/** Mount once near the app root. */
export function CardTipLayer() {
  const tip = useSyncExternalStore(subscribe, () => current);
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number; below: boolean } | null>(null);

  useLayoutEffect(() => {
    if (!tip || !ref.current) {
      setPos(null);
      return;
    }
    const place = () => {
      if (!ref.current || !tip.anchor.isConnected) {
        hideTip();
        return;
      }
      const a = tip.anchor.getBoundingClientRect();
      const t = ref.current.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      let left = a.left + a.width / 2 - t.width / 2;
      left = Math.max(MARGIN, Math.min(vw - t.width - MARGIN, left));
      const above = a.top - GAP - t.height;
      const below = a.bottom + GAP;
      const fitsAbove = above >= MARGIN;
      const fitsBelow = below + t.height <= vh - MARGIN;
      let top: number;
      let isBelow = false;
      if (fitsAbove) top = above;
      else if (fitsBelow) {
        top = below;
        isBelow = true;
      } else top = Math.max(MARGIN, Math.min(vh - t.height - MARGIN, above));
      setPos({ left, top, below: isBelow });
    };
    place();
    const onScroll = () => hideTip();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [tip]);

  useEffect(() => {
    if (!tip?.sticky) return;
    // Close a long-press tip on the next touch anywhere (after this gesture ends).
    const onDown = () => hideTip();
    const id = window.setTimeout(() => document.addEventListener('pointerdown', onDown, { once: true }), 0);
    return () => {
      window.clearTimeout(id);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [tip]);

  if (!tip) return null;
  return createPortal(
    <div
      ref={ref}
      className={`card-tip tone-${tip.tone} ${pos ? 'shown' : ''} ${pos?.below ? 'below' : ''}`}
      role="tooltip"
      style={pos ? { left: pos.left, top: pos.top } : { left: -9999, top: 0 }}
    >
      {tip.content}
    </div>,
    document.body,
  );
}

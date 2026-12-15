import { useEffect, useRef, useState } from 'react';

/** Smoothly animates a displayed number toward `value`. */
export function useCountUp(value: number, duration = 400): number {
  const [display, setDisplay] = useState(value);
  const fromRef = useRef(value);
  const displayRef = useRef(value);

  useEffect(() => {
    const from = displayRef.current;
    fromRef.current = from;
    if (from === value) return;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = from + (value - from) * eased;
      displayRef.current = t >= 1 ? value : next;
      setDisplay(displayRef.current);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);

  return display;
}

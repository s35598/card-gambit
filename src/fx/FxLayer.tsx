import { useEffect, useRef, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { activeFx, endFx, fxUrl, subscribeFx, type FxInstance } from './fx';
import '../styles/fx.css';

function FxVideo({ fx }: { fx: FxInstance }) {
  const ref = useRef<HTMLVideoElement>(null);
  const { key, n } = fx;

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.muted = true;
    v.currentTime = 0;
    v.play()?.catch(() => endFx(key, n));
  }, [key, n]);

  return (
    <video
      ref={ref}
      className={`fx-video fx-${fx.name}`}
      style={{ left: fx.x - fx.size / 2, top: fx.y - fx.size / 2, width: fx.size, height: fx.size }}
      muted
      playsInline
      preload="auto"
      disablePictureInPicture
      aria-hidden
      tabIndex={-1}
      onEnded={() => endFx(key, n)}
    >
      <source src={fxUrl(fx.name, 'webm')} type="video/webm" />
      <source src={fxUrl(fx.name, 'mp4')} type="video/mp4" onError={() => endFx(key, n)} />
    </video>
  );
}

/** Screen-blended overlay for one-shot effects. Lives on <body> so no transformed ancestor can isolate the blend. */
export function FxLayer() {
  const effects = useSyncExternalStore(subscribeFx, activeFx, activeFx);
  if (typeof document === 'undefined') return null;
  return createPortal(
    <div className="fx-layer" aria-hidden>
      {effects.map((fx) => (
        <FxVideo key={fx.key} fx={fx} />
      ))}
    </div>,
    document.body,
  );
}

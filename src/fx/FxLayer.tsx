import { useEffect, useRef, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { activeFx, endFx, fxUrl, subscribeFx, type FxInstance, type FxLayerName } from './fx';
import '../styles/fx.css';

function FxVideo({ fx }: { fx: FxInstance }) {
  const ref = useRef<HTMLVideoElement>(null);
  const { key, n, hold, box } = fx;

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
      style={box ?? undefined}
      muted
      playsInline
      preload="auto"
      disablePictureInPicture
      aria-hidden
      tabIndex={-1}
      onEnded={hold ? undefined : () => endFx(key, n)}
    >
      <source src={fxUrl(fx.name, 'webm')} type="video/webm" />
      <source src={fxUrl(fx.name, 'mp4')} type="video/mp4" onError={() => endFx(key, n)} />
    </video>
  );
}

const LAYERS: FxLayerName[] = ['under', 'over'];

/** Screen-blended overlays for one-shot effects. They live on <body> so no transformed ancestor can isolate the blend. */
export function FxLayer() {
  const effects = useSyncExternalStore(subscribeFx, activeFx, activeFx);
  if (typeof document === 'undefined') return null;
  return createPortal(
    <>
      {LAYERS.map((layer) => (
        <div key={layer} className={`fx-layer fx-layer-${layer}`} aria-hidden>
          {effects
            .filter((fx) => fx.layer === layer)
            .map((fx) => (
              <FxVideo key={fx.key} fx={fx} />
            ))}
        </div>
      ))}
    </>,
    document.body,
  );
}

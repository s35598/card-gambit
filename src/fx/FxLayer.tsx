import { useEffect, useRef, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { activeFx, endFx, fxUrl, stopFx, subscribeFx, type FxInstance, type FxLayerName } from './fx';
import '../styles/fx.css';

function FxVideo({ fx }: { fx: FxInstance }) {
  const ref = useRef<HTMLVideoElement>(null);
  const { key, n, hold, box, loop, skippable } = fx;

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.muted = true;
    v.loop = loop;
    v.currentTime = 0;
    v.play()?.catch(() => endFx(key, n));
  }, [key, n, loop]);

  return (
    <video
      ref={ref}
      className={`fx-video fx-${fx.name}${skippable ? ' fx-skippable' : ''}`}
      style={box ?? undefined}
      muted
      loop={loop}
      playsInline
      preload="auto"
      disablePictureInPicture
      aria-hidden={!skippable}
      tabIndex={skippable ? 0 : -1}
      title={skippable ? 'Click to skip' : undefined}
      onClick={skippable ? () => stopFx(key) : undefined}
      onKeyDown={
        skippable
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
                e.preventDefault();
                stopFx(key);
              }
            }
          : undefined
      }
      onEnded={hold || loop ? undefined : () => endFx(key, n)}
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

import { useSyncExternalStore } from 'react';
import { isMuted, onMuteChange, setMuted, sfx } from '../audio/sfx';

export function useMuted(): boolean {
  return useSyncExternalStore(onMuteChange, isMuted, () => false);
}

export function MuteButton() {
  const muted = useMuted();
  return (
    <button
      type="button"
      className="btn btn-ghost btn-icon mute-btn"
      onClick={() => {
        setMuted(!muted);
        if (muted) sfx.click();
      }}
      aria-label={muted ? 'Unmute sound' : 'Mute sound'}
      title={muted ? 'Unmute sound' : 'Mute sound'}
    >
      <svg viewBox="0 0 12 12" width="16" height="16" shapeRendering="crispEdges" aria-hidden>
        <path d="M1 4h2l3-3h1v10H6L3 8H1z" fill="currentColor" />
        {muted ? (
          <path d="M8 4h1v1h1V4h1v1h-1v1h1v1h1v1h-1V7h-1v1H9V7H8V6h1V5H8z" fill="var(--crimson-bright)" />
        ) : (
          <path d="M8 4h1v4H8zM10 2h1v8h-1z" fill="currentColor" />
        )}
      </svg>
    </button>
  );
}

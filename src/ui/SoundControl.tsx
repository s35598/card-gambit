import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { getSoundSettings, onSoundChange, setMuted, setVolume, sfx, type SoundSettings } from '../audio/sfx';

export function useSoundSettings(): SoundSettings {
  return useSyncExternalStore(onSoundChange, getSoundSettings, getSoundSettings);
}

function SpeakerIcon({ on, volume }: { on: boolean; volume: number }) {
  return (
    <svg viewBox="0 0 12 12" width="16" height="16" shapeRendering="crispEdges" aria-hidden>
      <path d="M1 4h2l3-3h1v10H6L3 8H1z" fill="currentColor" />
      {!on || volume === 0 ? (
        <path d="M8 4h1v1h1V4h1v1h-1v1h1v1h1v1h-1V7h-1v1H9V7H8V6h1V5H8z" fill="var(--crimson-bright)" />
      ) : (
        <>
          <path d="M8 4h1v4H8z" fill="currentColor" />
          {volume > 0.5 && <path d="M10 2h1v8h-1z" fill="currentColor" />}
        </>
      )}
    </svg>
  );
}

export function SoundControl() {
  const { on, volume } = useSoundSettings();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const pct = Math.round(volume * 100);
  const label = on && volume > 0 ? `Sound on, volume ${pct}%` : 'Sound off';

  return (
    <div className="sound-control" ref={root}>
      <button
        type="button"
        className={`btn btn-ghost btn-icon sound-btn ${open ? 'active' : ''}`}
        onClick={() => setOpen(!open)}
        aria-label={`${label}. Sound settings`}
        aria-expanded={open}
        aria-controls={panelId}
        title={label}
      >
        <SpeakerIcon on={on} volume={volume} />
      </button>
      {open && (
        <div className="sound-panel panel" id={panelId} role="group" aria-label="Sound settings">
          <label className="sound-row">
            <span className="sound-label pixel">Sound</span>
            <button
              type="button"
              role="switch"
              aria-checked={on}
              className={`switch ${on ? 'on' : ''}`}
              onClick={() => {
                setMuted(on);
                if (!on) sfx.click();
              }}
            >
              <span className="switch-knob" />
              <span className="switch-text pixel">{on ? 'On' : 'Off'}</span>
            </button>
          </label>
          <label className="sound-row sound-volume">
            <span className="sound-label pixel">Volume</span>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={pct}
              disabled={!on}
              onChange={(e) => setVolume(Number(e.target.value) / 100)}
              onPointerUp={() => sfx.select()}
              onKeyUp={() => sfx.select()}
              aria-valuetext={`${pct}%`}
              style={{ ['--fill' as string]: `${pct}%` }}
            />
            <span className="sound-pct pixel">{pct}%</span>
          </label>
        </div>
      )}
    </div>
  );
}

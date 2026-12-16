import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { getMusicSettings, onMusicChange, setMusicMuted, setMusicVolume, type MusicSettings } from '../audio/music';
import { getSoundSettings, onSoundChange, setMuted, setVolume, sfx, type SoundSettings } from '../audio/sfx';
import { t } from '../i18n/lang';

export function useSoundSettings(): SoundSettings {
  return useSyncExternalStore(onSoundChange, getSoundSettings, getSoundSettings);
}

export function useMusicSettings(): MusicSettings {
  return useSyncExternalStore(onMusicChange, getMusicSettings, getMusicSettings);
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

function VolumeRow({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  disabled: boolean;
  onChange: (v: number) => void;
}) {
  const pct = Math.round(value * 100);
  return (
    <label className="sound-row sound-volume">
      <span className="sound-label pixel">{label}</span>
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        value={pct}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value) / 100)}
        onPointerEnter={() => sfx.hover()}
        onPointerUp={() => sfx.select()}
        onKeyUp={() => sfx.select()}
        aria-valuetext={`${pct}%`}
        style={{ ['--fill' as string]: `${pct}%` }}
      />
      <span className="sound-pct pixel">{pct}%</span>
    </label>
  );
}

export function SoundControl() {
  const sfxSettings = useSoundSettings();
  const music = useMusicSettings();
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

  const sfxOn = sfxSettings.on;
  const sfxPct = Math.round(sfxSettings.volume * 100);
  const musicOn = !music.muted;
  const anyOn = (sfxOn && sfxSettings.volume > 0) || (musicOn && music.volume > 0);
  const label = anyOn
    ? t('Sound on · SFX {s}% · Music {m}%', { s: sfxPct, m: Math.round(music.volume * 100) })
    : t('Sound off');

  return (
    <div className="sound-control" ref={root}>
      <button
        type="button"
        className={`btn btn-ghost btn-icon sound-btn ${open ? 'active' : ''}`}
        onClick={() => setOpen(!open)}
        aria-label={`${label}. ${t('Sound settings')}`}
        aria-expanded={open}
        aria-controls={panelId}
        title={label}
      >
        <SpeakerIcon on={anyOn} volume={Math.max(sfxSettings.volume, music.volume)} />
      </button>
      {open && (
        <div className="sound-panel panel" id={panelId} role="group" aria-label={t('Sound settings')}>
          <label className="sound-row">
            <span className="sound-label pixel">{t('SFX')}</span>
            <button
              type="button"
              role="switch"
              aria-checked={sfxOn}
              className={`switch ${sfxOn ? 'on' : ''}`}
              onClick={() => {
                setMuted(sfxOn);
                if (!sfxOn) sfx.click();
              }}
            >
              <span className="switch-knob" />
              <span className="switch-text pixel">{sfxOn ? t('On') : t('Off')}</span>
            </button>
          </label>
          <VolumeRow label={t('SFX vol')} value={sfxSettings.volume} disabled={!sfxOn} onChange={setVolume} />

          <label className="sound-row">
            <span className="sound-label pixel">{t('Music')}</span>
            <button
              type="button"
              role="switch"
              aria-checked={musicOn}
              className={`switch ${musicOn ? 'on' : ''}`}
              onClick={() => {
                setMusicMuted(musicOn);
                if (!musicOn) sfx.click();
              }}
            >
              <span className="switch-knob" />
              <span className="switch-text pixel">{musicOn ? t('On') : t('Off')}</span>
            </button>
          </label>
          <VolumeRow label={t('Music vol')} value={music.volume} disabled={!musicOn} onChange={setMusicVolume} />
        </div>
      )}
    </div>
  );
}

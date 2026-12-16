import { ArtImage, ART_PATHS } from '../art/art';
import { EXTRA_MOOD_FALLBACK } from '../core/blinds';
import type { BossFaceMood, PlayerFaceMood } from '../game/faceMood';

interface FacePortraitProps {
  kind: 'player' | 'boss';
  mood: PlayerFaceMood | BossFaceMood;
  /** Face stem under public/art/faces/{assetKey}-{mood}.* (boss only). */
  assetKey?: string;
  /** Prefer the larger `-full` art when present (Boss Intro). */
  full?: boolean;
  label?: string;
  className?: string;
}

/** 64×64 pixel portrait in a framed HUD panel (Doom-style status face). */
export function FacePortrait({
  kind,
  mood,
  assetKey = 'boss',
  full = false,
  label,
  className = '',
}: FacePortraitProps) {
  const regular = kind === 'player' ? ART_PATHS.face(mood) : ART_PATHS.bossFace(mood, assetKey);
  const fullPath = kind === 'boss' && full ? ART_PATHS.bossFace(mood, assetKey, true) : null;
  const glyph = <div className="face-fallback pixel">{kind === 'boss' ? '▣' : ':|'}</div>;
  // Older 4-mood boss packs have no smug / nervous / shocked art: show the nearest mood instead.
  const alt = kind === 'boss' ? EXTRA_MOOD_FALLBACK[mood as keyof typeof EXTRA_MOOD_FALLBACK] : undefined;
  const fallbackGlyph = alt ? <ArtImage path={ART_PATHS.bossFace(alt, assetKey)} alt="" className="face-img" fallback={glyph} /> : glyph;
  return (
    <div className={`face-panel ${kind === 'boss' ? 'face-boss' : 'face-player'} ${full ? 'face-full' : ''} ${className}`}>
      <div className="face-frame">
        {fullPath ? (
          <ArtImage
            path={fullPath}
            alt=""
            className="face-img"
            fallback={<ArtImage path={regular} alt="" className="face-img" fallback={fallbackGlyph} />}
          />
        ) : (
          <ArtImage path={regular} alt="" className="face-img" fallback={fallbackGlyph} />
        )}
      </div>
      {label && <div className="face-label pixel">{label}</div>}
    </div>
  );
}

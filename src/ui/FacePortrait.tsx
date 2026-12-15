import { ArtImage, ART_PATHS } from '../art/art';
import type { BossFaceMood, PlayerFaceMood } from '../game/faceMood';

interface FacePortraitProps {
  kind: 'player' | 'boss';
  mood: PlayerFaceMood | BossFaceMood;
  /** Face stem under public/art/faces/{assetKey}-{mood}.* (boss only). */
  assetKey?: string;
  label?: string;
  className?: string;
}

/** 64×64 pixel portrait in a framed HUD panel (Doom-style status face). */
export function FacePortrait({ kind, mood, assetKey = 'boss', label, className = '' }: FacePortraitProps) {
  const path = kind === 'player' ? ART_PATHS.face(mood) : ART_PATHS.bossFace(mood, assetKey);
  return (
    <div className={`face-panel ${kind === 'boss' ? 'face-boss' : 'face-player'} ${className}`}>
      <div className="face-frame">
        <ArtImage
          path={path}
          alt=""
          className="face-img"
          fallback={<div className="face-fallback pixel">{kind === 'boss' ? '▣' : ':|'}</div>}
        />
      </div>
      {label && <div className="face-label pixel">{label}</div>}
    </div>
  );
}

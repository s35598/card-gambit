import { ArtImage, ART_PATHS } from '../art/art';

export function Logo({ className = '' }: { className?: string }) {
  return (
    <ArtImage
      path={ART_PATHS.logo}
      alt="Card Gambit"
      className={`logo-img ${className}`}
      fallback={
        <span className={`logo-fallback ${className}`} aria-label="Card Gambit">
          <span className="logo-card">CARD</span>
          <span className="logo-gambit">GAMBIT</span>
        </span>
      }
    />
  );
}

import { Logo } from '../ui/Logo';
import { href } from '../router';

export function MenuPage() {
  return (
    <div className="page menu">
      <Logo className="menu-logo" />
      <a className="btn btn-crimson btn-lg" href={href('play')}>
        Play
      </a>
    </div>
  );
}

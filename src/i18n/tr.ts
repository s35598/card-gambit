import { GAME } from './tr/game';
import { HOLDEM } from './tr/holdem';
import { LEARN } from './tr/learn';
import { MENU } from './tr/menu';
import { PAGES } from './tr/pages';
import { SIDEGAMES } from './tr/sidegames';
import { EVENTS_UI } from './tr/events';
import { UI } from './tr/ui';

/** Turkish UI strings keyed by their English source text. */
export const TR_UI: Record<string, string> = {
  ...MENU,
  ...GAME,
  ...UI,
  ...PAGES,
  ...LEARN,
  ...HOLDEM,
  ...SIDEGAMES,
  ...EVENTS_UI,
};

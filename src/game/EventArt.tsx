import type { EventId } from '../core/events';
import { t } from '../i18n/lang';
import { PAL, Sprite, type Grid } from '../ui/pixel';
import { eventArt } from './eventArt';

/**
 * Pixel fallbacks for casino event art. When Eren's painted art is present in
 * src/eventArt/ it is shown instead (see eventArt.ts).
 */

const ICONS: Record<EventId, Grid> = {
  stranger_bet: [
    '....NNNN....',
    '..NNggggNN..',
    '.NgggGGgggN.',
    '.NgGGWgGGgN.',
    'NggGWggGGggN',
    'NggGggggGggN',
    'NggGggggGggN',
    'NggGGggGGggN',
    '.NgGGGGGGgN.',
    '.NggggggggN.',
    '..NNggggNN..',
    '....NNNN....',
  ],
  police_raid: [
    'g....NN....g',
    '.g..NrrN..g.',
    '...NrWrrN...',
    '..NrWrrrRN..',
    'g.NrrrrrRN.g',
    '..NrrrrrRN..',
    '..NrrrrrRN..',
    '.NNNNNNNNNN.',
    '.NSSSSSSSSN.',
    '.NssssssssN.',
    '.NNNNNNNNNN.',
    '............',
  ],
  lucky_table: [
    '.....NN.....',
    '.....Ng.....',
    '....NggN....',
    '....NggN....',
    'NNNNNggNNNNN',
    'NgggggWggggN',
    '.NggggggggN.',
    '..NggggggN..',
    '..NgggNggN..',
    '.NggN..NggN.',
    '.NgN....NgN.',
    '.NN......NN.',
  ],
  bar_fight: [
    '..NNNNNNNN..',
    '.NCCNCCNCCN.',
    '.NCCNCCNCCN.',
    'NNCCNCCNCCN.',
    'NCCNNNNNNNN.',
    'NCCCCCCCCCN.',
    'NCCCCCCCCCN.',
    'NCCCCCCCCN..',
    '.NCCCCCCCN..',
    '..NRRRRRN...',
    '..NRRRRRN...',
    '..NNNNNNN...',
  ],
  street_race: [
    'NN..........',
    'NNWNWNWN....',
    'NNNWNWNWN...',
    'NNWNWNWN....',
    'NNNWNWNWN...',
    'NNWNWNWN....',
    'NN..........',
    'NN..........',
    'NN..........',
    'NN..........',
    'NN..........',
    'NN..........',
  ],
  drunk_tycoon: [
    '...NN..NN...',
    '....NggN....',
    '.....NN.....',
    '...NNNNNN...',
    '..NEEEEEEN..',
    '.NEEEggEEEN.',
    'NEEEgEEgEEEN',
    'NEEEEgEEEEEN',
    'NEEEgEgEEEEN',
    'NEEEEggEEEEN',
    '.NEEEEEEEEN.',
    '..NNNNNNNN..',
  ],
  card_sharp: [
    'NNNNNNNNN...',
    'NWWWWWWWN...',
    'NWNWWWWWNNN.',
    'NWWWNWWWNCN.',
    'NWWNNNWWNCN.',
    'NWNNNNNWNCN.',
    'NWNNNNNWNCN.',
    'NWWWNWWWNCN.',
    'NWWNNNWWNCN.',
    'NWWWWWNWNCN.',
    'NNNNNNNNNCN.',
    '...NNNNNNNN.',
  ],
  bartender: [
    'NNNNNNNNNNNN',
    '.NttttttttN.',
    '..NttWtttN..',
    '...NttttN...',
    '....NttN....',
    '.....NN.....',
    '.....NN.....',
    '.....NN.....',
    '.....NN.....',
    '.....NN.....',
    '...NNNNNN...',
    '..NNNNNNNN..',
  ],
  cup_game: [
    '............',
    '...NNNNNN...',
    '..NRRRRRRN..',
    '..NRWRRRRN..',
    '..NRWRRRRN..',
    '.NRRRRRRRRN.',
    '.NRRRRRRRRN.',
    '.NRRRRRRRRN.',
    'NRRRRRRRRRRN',
    'NNNNNNNNNNNN',
    '.....NWN....',
    '............',
  ],
  russian_roulette: [
    '............',
    '....NNNN....',
    '...NSSSSN...',
    '..NSNSSNSN..',
    '..NSSSSSSN..',
    '..NSNSSNSN..',
    '...NSSSSN...',
    '....NNNN....',
    '............',
    '...NNNNNN...',
    '..NggggggN..',
    '...NNNNNN...',
  ],
  coin_duel: [
    '....NNNN....',
    '..NNggggNN..',
    '.NggGGGGggN.',
    '.NgGggggGgN.',
    'NggGgWWgGggN',
    'NggGgWWgGggN',
    'NggGggggGggN',
    'NggGGGGGGggN',
    '.NggggggggN.',
    '.NggggggggN.',
    '..NNggggNN..',
    '....NNNN....',
  ],
  sakir: [
    '..NNNNNNNN..',
    '.NttttttttN.',
    'NttttttttttN',
    '.NCCCCCCCCN.',
    'NCCWNCCWNCCN',
    'NCCWWCCWWCCN',
    'NCCCCNNCCCCN',
    '.NCCGGGGCCN.',
    '..NCCWWCCN..',
    '...NCCCCN...',
    '....NNNN....',
    '............',
  ],
  job_application: [
    '............',
    '....NNNN....',
    '...N....N...',
    'NNNNNNNNNNNN',
    'NKKKKKKKKKKN',
    'NKKKKggKKKKN',
    'NNNNNggNNNNN',
    'NKKKKKKKKKKN',
    'NKKKKKKKKKKN',
    'NKKKKKKKKKKN',
    'NNNNNNNNNNNN',
    '............',
  ],
};

/** Accent colour of each scene's lamp light. */
const LIGHT: Record<EventId, string> = {
  stranger_bet: '#f7d575',
  police_raid: '#e0485a',
  lucky_table: '#f7d575',
  bar_fight: '#e0485a',
  street_race: '#4cc2b2',
  drunk_tycoon: '#f7d575',
  card_sharp: '#c9a6ff',
  bartender: '#4cc2b2',
  cup_game: '#e0485a',
  russian_roulette: '#f7d575',
  coin_duel: '#c9a6ff',
  sakir: '#4cc2b2',
  job_application: '#62a8ff',
};

export function EventScene({ id, outcome }: { id: EventId; outcome?: 'win' | 'lose' | null }) {
  const art = (outcome ? eventArt(`${id}_${outcome}`) : null) ?? eventArt(id);
  if (art) return <img className="event-scene-img" src={art} alt="" />;
  if (id === 'job_application') return <JobScene outcome={outcome ?? null} />;
  const icon = ICONS[id];
  const light = LIGHT[id];
  return (
    <svg className="event-scene-svg" viewBox="0 0 96 54" shapeRendering="crispEdges" aria-hidden>
      <rect width="96" height="54" fill="#0a2b2b" />
      {/* wallpaper diamonds */}
      {Array.from({ length: 12 }, (_, i) =>
        Array.from({ length: 4 }, (_, j) => (
          <rect key={`${i}-${j}`} x={i * 8 + (j % 2) * 4 + 1} y={j * 8 + 2} width="2" height="2" fill="#124544" />
        )),
      )}
      <rect y="32" width="96" height="3" fill={PAL.D} />
      <rect y="35" width="96" height="19" fill="#1a1d29" />
      {Array.from({ length: 12 }, (_, i) => (
        <rect key={i} x={i * 8} y="35" width="1" height="19" fill="#23283a" />
      ))}
      {/* lamp and light cone */}
      <rect x="47" y="0" width="2" height="6" fill={PAL.N} />
      <rect x="43" y="6" width="10" height="3" fill={PAL.G} />
      <polygon points="44,9 52,9 72,52 24,52" fill={light} opacity="0.14" />
      {/* table */}
      <rect x="22" y="38" width="52" height="6" fill={PAL.K} />
      <rect x="22" y="38" width="52" height="1" fill={PAL.T} />
      <rect x="22" y="44" width="52" height="2" fill={PAL.D} />
      <rect x="26" y="46" width="3" height="7" fill={PAL.D} />
      <rect x="67" y="46" width="3" height="7" fill={PAL.D} />
      <g transform="translate(30 10) scale(3)">
        <Sprite grid={icon} />
      </g>
    </svg>
  );
}

/* ---------- Fighter ---------- */

export type FighterPose = 'neutral' | 'windup' | 'punch' | 'hit' | 'down';

const FIGHTER_BODY: Grid = [
  '.....NNNNNN.....',
  '....NDDDDDDN....',
  '....NCCCCCCN....',
  '....NCNCCNCN....',
  '....NCCCCCCN....',
  '....NCCRRCCN....',
  '.....NCCCCN.....',
  '...NNNNNNNNNN...',
  '..NRRRRRRRRRRN..',
  '.NRRRRRRRRRRRRN.',
  '.NRRRRNRRNRRRRN.',
  '.NRRRRRRRRRRRRN.',
  '.NRRRRRRRRRRRRN.',
  '..NNNNNNNNNNNN..',
  '..NSSSSSSSSSSN..',
  '..NSSSN..NSSSN..',
  '..NSSSN..NSSSN..',
  '..NSSSN..NSSSN..',
  '.NNNNNN..NNNNNN.',
];

const FIST: Grid = ['.NNN.', 'NCCCN', 'NCCCN', 'NCCCN', '.NNN.'];

export function FighterSprite({ pose }: { pose: FighterPose }) {
  const key = pose === 'down' ? 'fighter_down' : pose === 'punch' ? 'fighter_punch' : 'fighter_neutral';
  const art = eventArt(key);
  if (art) return <img className={`fighter-img pose-${pose}`} src={art} alt="" />;
  if (pose === 'down') {
    return (
      <svg className={`fighter-svg pose-${pose}`} viewBox="0 0 32 32" shapeRendering="crispEdges" aria-hidden>
        <g transform="translate(32 13) rotate(90)">
          <Sprite grid={FIGHTER_BODY} x={0} y={8} />
        </g>
        <Sprite grid={['N.N', '.N.', 'N.N']} x={6} y={19} colors={{ N: PAL.g }} />
      </svg>
    );
  }
  const fistY = pose === 'punch' ? 22 : pose === 'windup' ? 6 : 12;
  const leftX = pose === 'punch' ? 11 : 2;
  const rightX = pose === 'windup' ? 26 : 25;
  return (
    <svg className={`fighter-svg pose-${pose}`} viewBox="0 0 32 32" shapeRendering="crispEdges" aria-hidden>
      <Sprite grid={FIGHTER_BODY} x={8} y={6} colors={pose === 'hit' ? { C: '#ffb3b3' } : undefined} />
      <Sprite grid={FIST} x={leftX} y={fistY} />
      <Sprite grid={FIST} x={rightX} y={pose === 'punch' ? 12 : fistY} />
      {pose === 'punch' && <Sprite grid={FIST} x={11} y={fistY} colors={{ C: PAL.W }} />}
    </svg>
  );
}

/* ---------- Race car ---------- */

const CAR: Grid = [
  '.....NNNNNN.......',
  '....NBWWBBBN......',
  '..NNBWWBBBBBNNNN..',
  '.NBBBBBBBBBBBBBBN.',
  'NBBBBBBBBBBBBBBBgN',
  'NNNNNNNNNNNNNNNNNN',
  '..NSSN......NSSN..',
  '...NN........NN...',
];

const CAR_COLORS: Record<string, string> = { red: '#b0222f', blue: '#1d5fc4', green: '#1f7a3c', yellow: '#e0a83a' };

export function CarSprite({ color }: { color: string }) {
  const art = eventArt(`car_${color}`);
  if (art) return <img className="car-img" src={art} alt="" />;
  return (
    <svg className="car-svg" viewBox="0 0 18 8" shapeRendering="crispEdges" aria-hidden>
      <Sprite grid={CAR} colors={{ B: CAR_COLORS[color] ?? PAL.R }} />
    </svg>
  );
}

/* ---------- LinkedOut job post (a parody phone app, no painted art) ---------- */

function JobScene({ outcome }: { outcome: 'win' | 'lose' | null }) {
  return (
    <div className={`job-scene ${outcome ? `job-${outcome}` : ''}`} aria-hidden>
      <div className="job-bar">
        <span className="job-logo pixel">
          Linked<span className="job-logo-box">Out</span>
        </span>
        <span className="job-search">{t('Search jobs, people, regrets')}</span>
        <span className="job-bell pixel">99+</span>
      </div>
      <div className="job-card">
        <div className="job-head">
          <span className="job-company pixel">VG</span>
          <span>
            <b>{t('Senior Chip Stacker')}</b>
            <span className="job-sub">{t('Victor Graves Casino · Back room (on-site) · 312 applicants')}</span>
          </span>
        </div>
        <ul className="job-reqs">
          <li>{t('15+ years of poker experience (age 22 max)')}</li>
          <li>{t('Comfortable losing money in a fast-paced environment')}</li>
          <li>{t('Salary: competitive (we compete to pay less)')}</li>
        </ul>
        <div className="job-foot">
          <span className="job-easy pixel">{t('Easy Apply')}</span>
          <span className="job-hr">{t('Recruiter: "Hi dear, are you open to new challenges?"')}</span>
        </div>
      </div>
      {outcome && <div className={`job-stamp pixel ${outcome}`}>{outcome === 'win' ? t('CONGRATS!') : t('REJECTED')}</div>}
    </div>
  );
}

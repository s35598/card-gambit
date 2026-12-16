import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { sfx } from '../audio/sfx';
import {
  EVENTS,
  eventChoiceBlock,
  eventChoices,
  eventStake,
  RACE_CARS,
  RACE_PAYS,
  raceFinishTime,
  racePosition,
  raceSpeeds,
  type EventChoiceDef,
  type EventChoiceId,
  type CupsInput,
  type EventResult,
  type FightInput,
  type RaceInput,
} from '../core/events';
import type { GameState } from '../core/types';
import { t } from '../i18n/lang';
import { RichText } from '../ui/RichText';
import { CarSprite, EventScene, FighterSprite, type FighterPose } from './EventArt';

export type ChooseEvent = (choice: EventChoiceId, input?: FightInput | RaceInput | CupsInput) => EventResult | null;

export function EventPanel({ state, onChoose, onClose }: { state: GameState; onChoose: ChooseEvent; onClose: () => void }) {
  const ev = state.event!;
  const def = EVENTS[ev.id];
  const result = ev.result ?? null;
  const [mini, setMini] = useState<EventChoiceDef | null>(null);
  const choices = eventChoices(state, ev.id);

  useEffect(() => {
    sfx.eventSting();
  }, [ev.id]);

  const pick = (c: EventChoiceDef) => {
    if (eventChoiceBlock(state, c.id)) return;
    if (c.minigame) {
      setMini(c);
      return;
    }
    const r = onChoose(c.id);
    if (r) (r.good ? sfx.sideWin : sfx.sideLose)();
  };

  const finishMini = (input?: FightInput | RaceInput | CupsInput) => {
    const c = mini!;
    const r = onChoose(c.id, input);
    setMini(null);
    if (r?.fatal) sfx.gameOver();
    else if (r) (r.good ? sfx.sideWin : sfx.sideLose)();
  };

  let body: ReactNode;
  if (result) {
    body = (
      <>
        <div className={`event-result ${result.good ? 'good' : 'bad'} ${result.fatal ? 'fatal' : ''}`}>
          <RichText text={result.text} />
          {result.money !== 0 && (
            <div className="event-money pixel">{result.money > 0 ? `+$${result.money}` : `-$${-result.money}`}</div>
          )}
        </div>
        <button type="button" className={`btn ${result.fatal ? 'btn-crimson' : 'btn-gold'} event-continue`} onClick={onClose}>
          {result.fatal ? t('Rest in peace') : `${t('Continue')} →`}
        </button>
      </>
    );
  } else if (mini?.minigame === 'fight') {
    body = <FightGame ante={state.ante} onDone={(won) => finishMini({ won })} />;
  } else if (mini?.minigame === 'cups') {
    body = <CupGame stake={eventStake(state)} onDone={(cup) => finishMini({ cup })} />;
  } else if (mini?.minigame === 'roulette') {
    body = <RouletteGame onDone={() => finishMini()} onBack={() => setMini(null)} />;
  } else if (mini?.minigame === 'race') {
    body = <RaceGame state={state} onDone={finishMini} onBack={() => setMini(null)} />;
  } else {
    body = (
      <div className="event-choices">
        {choices.map((c) => {
          const block = eventChoiceBlock(state, c.id);
          return (
            <button
              key={c.id}
              type="button"
              className={`btn ${c.minigame ? 'btn-crimson' : c.cost ? 'btn-gold' : 'btn-teal'} event-choice`}
              disabled={!!block}
              title={block ?? undefined}
              onClick={() => pick(c)}
            >
              <span className="event-choice-head">
                <span className="event-choice-label pixel">{c.label}</span>
                {c.badge ? (
                  <span className="event-risk skill pixel">{c.badge}</span>
                ) : c.risk ? (
                  <span className={`event-risk pixel ${c.risk >= 0.3 ? 'high' : ''}`}>{t('Risk {n}%', { n: Math.round(c.risk * 100) })}</span>
                ) : c.minigame ? (
                  <span className="event-risk skill pixel">{t('Skill')}</span>
                ) : null}
              </span>
              <span className="event-choice-text">
                <RichText text={block ?? c.text} />
              </span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className="modal-backdrop event-backdrop">
      <div className="modal panel event-panel" role="dialog" aria-label={def.title}>
        {!mini && (
          <div className={`event-scene ${result?.fatal ? 'fatal' : ''}`}>
            <EventScene id={ev.id} outcome={result ? (result.good ? 'win' : 'lose') : null} />
          </div>
        )}
        <div className="event-kicker pixel">{t('Casino event')}</div>
        <h2 className="event-title pixel">{def.title}</h2>
        {!mini && !result && <p className="event-text">{def.text}</p>}
        {body}
      </div>
    </div>
  );
}

/* ---------- Bar fight ---------- */

type FightPhase = 'ready' | 'idle' | 'windup' | 'punch' | 'open' | 'hit' | 'won' | 'lost';
const FIGHT_HP = 3;
/** After pressing Block, the guard stays up this long and cannot be raised again right away. */
const GUARD_MS = 400;
const GUARD_COOLDOWN_MS = 650;

function FightGame({ ante, onDone }: { ante: number; onDone: (won: boolean) => void }) {
  const [phase, setPhase] = useState<FightPhase>('ready');
  const [me, setMe] = useState(FIGHT_HP);
  const [foe, setFoe] = useState(FIGHT_HP);
  const [flash, setFlash] = useState<string>('');
  const phaseRef = useRef<FightPhase>('ready');
  const guardUntil = useRef(0);
  const guardReady = useRef(0);
  const timer = useRef<number | null>(null);
  const hp = useRef({ me: FIGHT_HP, foe: FIGHT_HP });
  const windupMs = Math.max(440, 680 - ante * 20);
  /** Lets the fight loop schedule its next round without referencing itself. */
  const again = useRef<() => void>(() => {});
  const next = useCallback(() => again.current(), []);

  const go = useCallback((p: FightPhase, ms?: number, next?: () => void) => {
    phaseRef.current = p;
    setPhase(p);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = ms != null && next ? window.setTimeout(next, ms) : null;
  }, []);

  const loop = useCallback(() => {
    const idle = 600 + Math.random() * 900;
    go('idle', idle, () =>
      go('windup', windupMs, () => {
        // The punch lands: blocked if the guard is up right now.
        if (performance.now() <= guardUntil.current) {
          sfx.block();
          setFlash(t('BLOCKED!'));
          go('open', 750, next);
          return;
        }
        sfx.punch();
        hp.current.me -= 1;
        setMe(hp.current.me);
        setFlash(t('OUCH!'));
        if (hp.current.me <= 0) {
          go('lost', 1100, () => onDone(false));
          return;
        }
        go('punch', 420, next);
      }),
    );
  }, [go, next, onDone, windupMs]);

  useEffect(() => {
    again.current = loop;
  }, [loop]);

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
  }, []);

  const block = useCallback(() => {
    const now = performance.now();
    const p = phaseRef.current;
    if (p === 'ready' || p === 'won' || p === 'lost') return;
    if (now < guardReady.current) return;
    guardUntil.current = now + GUARD_MS;
    guardReady.current = now + GUARD_COOLDOWN_MS;
  }, []);

  const punch = useCallback(() => {
    const p = phaseRef.current;
    if (p === 'ready' || p === 'won' || p === 'lost' || p === 'hit' || p === 'punch') return;
    if (p === 'open') {
      sfx.punch();
      hp.current.foe -= 1;
      setFoe(hp.current.foe);
      setFlash(t('POW!'));
      if (hp.current.foe <= 0) {
        go('won', 1200, () => onDone(true));
        return;
      }
      go('hit', 380, loop);
      return;
    }
    // Swinging into his guard: he counters.
    sfx.block();
    hp.current.me -= 1;
    setMe(hp.current.me);
    setFlash(t('COUNTER!'));
    if (hp.current.me <= 0) {
      go('lost', 1100, () => onDone(false));
      return;
    }
    go('punch', 420, loop);
  }, [go, loop, onDone]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === ' ') {
        e.preventDefault();
        block();
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'Enter') {
        e.preventDefault();
        punch();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [block, punch]);

  useEffect(() => {
    if (!flash) return;
    const id = window.setTimeout(() => setFlash(''), 500);
    return () => window.clearTimeout(id);
  }, [flash]);

  const pose: FighterPose =
    phase === 'won' ? 'down' : phase === 'windup' ? 'windup' : phase === 'punch' || phase === 'lost' ? 'punch' : phase === 'hit' ? 'hit' : 'neutral';

  return (
    <div className="fight">
      <div className="fight-bars">
        <HpBar label={t('You')} hp={me} />
        <HpBar label={t('Big guy')} hp={foe} right />
      </div>
      <div className={`fight-ring phase-${phase}`}>
        <div className="fight-foe">
          <FighterSprite pose={pose} />
        </div>
        {phase === 'windup' && <div className="fight-tell pixel">!</div>}
        {phase === 'open' && <div className="fight-open pixel">{t('NOW! HIT HIM!')}</div>}
        {flash && <div className="fight-flash pixel">{flash}</div>}
        {phase === 'won' && <div className="fight-end pixel win">{t('K.O.!')}</div>}
        {phase === 'lost' && <div className="fight-end pixel lose">{t('Knocked out…')}</div>}
      </div>
      {phase === 'ready' ? (
        <>
          <p className="fight-help">{t('When he winds up (!), press BLOCK. After a block he is open: press PUNCH. Punching too early gets you countered.')}</p>
          <button type="button" className="btn btn-crimson fight-start" onClick={loop}>
            {t('Put up your fists')}
          </button>
        </>
      ) : (
        <div className="fight-controls">
          <button type="button" className="btn btn-teal fight-btn" onPointerDown={block} data-sfx="off" disabled={phase === 'won' || phase === 'lost'}>
            🛡 {t('Block')}
          </button>
          <button type="button" className="btn btn-crimson fight-btn" onPointerDown={punch} data-sfx="off" disabled={phase === 'won' || phase === 'lost'}>
            ✊ {t('Punch')}
          </button>
        </div>
      )}
    </div>
  );
}

function HpBar({ label, hp, right }: { label: string; hp: number; right?: boolean }) {
  return (
    <div className={`hp ${right ? 'right' : ''}`}>
      <span className="hp-label pixel">{label}</span>
      <span className="hp-hearts">
        {Array.from({ length: FIGHT_HP }, (_, i) => (
          <span key={i} className={`hp-heart ${i < hp ? 'on' : ''}`}>
            ♥
          </span>
        ))}
      </span>
    </div>
  );
}

/* ---------- Street race ---------- */

function RaceGame({ state, onDone, onBack }: { state: GameState; onDone: (input: RaceInput) => void; onBack: () => void }) {
  const [car, setCar] = useState<number | null>(null);
  const [stage, setStage] = useState<'pick' | 'count' | 'run' | 'done'>('pick');
  const [count, setCount] = useState(3);
  const [progress, setProgress] = useState<number[]>(RACE_CARS.map(() => 0));
  const [finished, setFinished] = useState<number[]>([]);
  const raf = useRef<number | null>(null);
  const stake = eventStake(state);

  useEffect(
    () => () => {
      if (raf.current) cancelAnimationFrame(raf.current);
    },
    [],
  );

  const start = () => {
    if (car === null) return;
    setStage('count');
    setCount(3);
    sfx.select();
    let n = 3;
    const id = window.setInterval(() => {
      n -= 1;
      setCount(n);
      if (n > 0) sfx.select();
      if (n === 0) {
        window.clearInterval(id);
        sfx.engine();
        run(car);
      }
    }, 650);
  };

  const run = (mine: number) => {
    setStage('run');
    const speeds = raceSpeeds(state);
    const finish = speeds.map(raceFinishTime);
    const order = finish.map((tm, i) => ({ tm, i })).sort((a, z) => a.tm - z.tm).map((x) => x.i);
    const end = Math.max(...finish) + 0.4;
    const t0 = performance.now();
    let lastEngine = t0;
    let crossed = 0;
    const frame = (now: number) => {
      const elapsed = (now - t0) / 1000;
      setProgress(speeds.map((v) => racePosition(v, elapsed)));
      const done = order.filter((i) => finish[i] <= elapsed);
      if (done.length !== crossed) {
        crossed = done.length;
        setFinished(done);
        if (crossed === 1) (done[0] === mine ? sfx.sideWin : sfx.reelStop)();
      }
      if (now - lastEngine > 900) {
        sfx.engine();
        lastEngine = now;
      }
      if (elapsed >= end) {
        setStage('done');
        window.setTimeout(() => onDone({ car: mine }), 900);
        return;
      }
      raf.current = requestAnimationFrame(frame);
    };
    raf.current = requestAnimationFrame(frame);
  };

  // Live standings: finished cars in order, then the rest by distance.
  const standings = [...finished, ...progress.map((p, i) => ({ p, i })).filter((x) => !finished.includes(x.i)).sort((a, z) => z.p - a.p).map((x) => x.i)];

  return (
    <div className="race">
      <div className="race-track">
        {RACE_CARS.map((c, i) => (
          <div key={c.id} className={`race-lane ${car === i ? 'mine' : ''}`}>
            <span className="race-lane-n pixel">{stage === 'pick' ? i + 1 : standings.indexOf(i) + 1}</span>
            <div className="race-car" style={{ left: `calc(${progress[i]} * (94% - 16px))`, transform: `translateX(-${progress[i] * 100}%)` }}>
              <CarSprite color={c.id} />
            </div>
            {finished[0] === i && <span className="race-flag pixel">🏁</span>}
          </div>
        ))}
        <div className="race-finish" />
        {stage === 'count' && <div className="race-count pixel">{count > 0 ? count : t('GO!')}</div>}
      </div>

      {stage === 'pick' ? (
        <>
          <p className="race-help">{t('Pick a car for ${n}. Every car has the same chance. The winner pays ×{x}.', { n: stake, x: RACE_PAYS })}</p>
          <div className="race-picks">
            {RACE_CARS.map((c, i) => (
              <button key={c.id} type="button" className={`race-pick ${car === i ? 'on' : ''}`} onClick={() => setCar(i)}>
                <span className="race-pick-car">
                  <CarSprite color={c.id} />
                </span>
                <span className="race-pick-name pixel">{t(c.name)}</span>
                <span className="race-pick-pay">{t('pays ×{n}', { n: RACE_PAYS })}</span>
              </button>
            ))}
          </div>
          <div className="race-actions">
            <button type="button" className="btn btn-ghost" onClick={onBack}>
              {t('Back')}
            </button>
            <button type="button" className="btn btn-gold" disabled={car === null} onClick={start}>
              {t('Start the race')}
            </button>
          </div>
        </>
      ) : (
        <div className="race-status pixel">
          {finished.length > 0
            ? finished[0] === car
              ? t('{car} WINS!', { car: t(RACE_CARS[car!].name) })
              : t('{car} wins…', { car: t(RACE_CARS[finished[0]].name) })
            : stage === 'run'
              ? t('Your car: {car} · place {n}', { car: t(RACE_CARS[car!].name), n: standings.indexOf(car!) + 1 })
              : '\u00a0'}
        </div>
      )}
    </div>
  );
}

/* ---------- Kobayashi's cups (he always wins) ---------- */

type CupStage = 'show' | 'shuffle' | 'pick' | 'reveal' | 'palm';
const CUP_SWAPS = 9;
const CUP_SWAP_MS = 300;

function CupGame({ stake, onDone }: { stake: number; onDone: (cup: number) => void }) {
  const [stage, setStage] = useState<CupStage>('show');
  /** Slot (0..2) each cup stands in. The ball starts under cup 1. */
  const [pos, setPos] = useState([0, 1, 2]);
  const [picked, setPicked] = useState<number | null>(null);
  const timers = useRef<number[]>([]);

  const later = useCallback((ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms));
  }, []);

  useEffect(() => {
    const list = timers.current;
    return () => list.forEach((id) => window.clearTimeout(id));
  }, []);

  useEffect(() => {
    later(1300, () => {
      setStage('shuffle');
      for (let i = 0; i < CUP_SWAPS; i++) {
        later(i * CUP_SWAP_MS, () => {
          sfx.deal(i);
          setPos((p) => {
            const a = Math.floor(Math.random() * 3);
            const b = (a + 1 + Math.floor(Math.random() * 2)) % 3;
            return p.map((slot) => (slot === a ? b : slot === b ? a : slot));
          });
        });
      }
      later(CUP_SWAPS * CUP_SWAP_MS + 250, () => setStage('pick'));
    });
  }, [later]);

  const pick = (cup: number) => {
    if (stage !== 'pick') return;
    setPicked(cup);
    setStage('reveal');
    sfx.select();
    later(1000, () => {
      setStage('palm');
      sfx.sideLose();
    });
    later(2900, () => onDone(cup));
  };

  const lifted = (cup: number) => stage === 'show' ? cup === 1 : stage === 'reveal' ? cup === picked : stage === 'palm';
  const line =
    stage === 'show'
      ? t('"Look! Ball goes under this one. Easy, yes?"')
      : stage === 'shuffle'
        ? t('"Round and round and round… Kobayashi is slow today!"')
        : stage === 'pick'
          ? t('"Point! Any cup! ${n} doubles!"', { n: stake })
          : stage === 'reveal'
            ? t('"Ooh… so close!"')
            : t('"Look at that, the ball is in my hand! Magic! Bad luck, friend!"');

  return (
    <div className={`cups stage-${stage}`}>
      <p className="cups-line">{line}</p>
      <div className="cups-table">
        {[0, 1, 2].map((cup) => (
          <button
            key={cup}
            type="button"
            className={`cup ${lifted(cup) ? 'lifted' : ''} ${picked === cup ? 'picked' : ''}`}
            style={{ left: `calc(${pos[cup]} * 33.333% + 16.666%)` }}
            disabled={stage !== 'pick'}
            onClick={() => pick(cup)}
            aria-label={t('Cup {n}', { n: cup + 1 })}
          >
            <span className="cup-body" />
          </button>
        ))}
        {stage === 'show' && <span className="cup-ball" style={{ left: `calc(${pos[1]} * 33.333% + 16.666%)` }} />}
        {stage === 'palm' && <span className="cups-palm pixel">✋ ●</span>}
      </div>
      <p className="cups-help">{stage === 'pick' ? t('Pick a cup.') : stage === 'shuffle' ? t('Keep your eye on the ball…') : ' '}</p>
    </div>
  );
}

/* ---------- Süleyman Çakır's revolver ---------- */

type RouletteStage = 'load' | 'spin' | 'ready' | 'pull';

function RouletteGame({ onDone, onBack }: { onDone: () => void; onBack: () => void }) {
  const [stage, setStage] = useState<RouletteStage>('load');
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const list = timers.current;
    return () => list.forEach((id) => window.clearTimeout(id));
  }, []);

  const spin = () => {
    setStage('spin');
    sfx.slotSpin();
    timers.current.push(window.setTimeout(() => setStage('ready'), 1500));
  };

  const pull = () => {
    setStage('pull');
    sfx.thud();
    timers.current.push(window.setTimeout(onDone, 1400));
  };

  return (
    <div className={`roulette stage-${stage}`}>
      <div className="roulette-cylinder" aria-hidden>
        <svg viewBox="0 0 60 60">
          <circle cx="30" cy="30" r="27" fill="#3b3f4a" stroke="#14161c" strokeWidth="3" />
          <circle cx="30" cy="30" r="5" fill="#14161c" />
          {Array.from({ length: 6 }, (_, i) => {
            const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
            return <circle key={i} cx={30 + Math.cos(a) * 16} cy={30 + Math.sin(a) * 16} r="6" fill={i === 0 ? '#d9a441' : '#14161c'} />;
          })}
        </svg>
      </div>
      <p className="roulette-line">
        {stage === 'load'
          ? t('"One bullet. Spin it yourself, so you cannot blame me."')
          : stage === 'spin'
            ? t('The cylinder whirs…')
            : stage === 'ready'
              ? t('"Go on. It is all kismet."')
              : t('You squeeze the trigger…')}
      </p>
      <div className="roulette-actions">
        {stage === 'load' && (
          <>
            <button type="button" className="btn btn-ghost" onClick={onBack}>
              {t('Back')}
            </button>
            <button type="button" className="btn btn-gold" onClick={spin}>
              {t('Spin the cylinder')}
            </button>
          </>
        )}
        {stage === 'ready' && (
          <button type="button" className="btn btn-crimson" onClick={pull}>
            {t('Pull the trigger')} (50%)
          </button>
        )}
      </div>
    </div>
  );
}

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { sfx } from '../audio/sfx';
import {
  boostedTimes,
  EVENTS,
  eventChoiceBlock,
  eventChoices,
  eventStake,
  RACE_CARS,
  type EventChoiceDef,
  type EventChoiceId,
  type EventResult,
  type FightInput,
  type RaceInput,
} from '../core/events';
import type { GameState } from '../core/types';
import { t } from '../i18n/lang';
import { RichText } from '../ui/RichText';
import { CarSprite, EventScene, FighterSprite, type FighterPose } from './EventArt';

export type ChooseEvent = (choice: EventChoiceId, input?: FightInput | RaceInput) => EventResult | null;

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

  const finishMini = (input: FightInput | RaceInput) => {
    const c = mini!;
    const r = onChoose(c.id, input);
    setMini(null);
    if (r) (r.good ? sfx.sideWin : sfx.sideLose)();
  };

  let body: ReactNode;
  if (result) {
    body = (
      <>
        <div className={`event-result ${result.good ? 'good' : 'bad'}`}>
          <RichText text={result.text} />
          {result.money !== 0 && (
            <div className="event-money pixel">{result.money > 0 ? `+$${result.money}` : `-$${-result.money}`}</div>
          )}
        </div>
        <button type="button" className="btn btn-gold event-continue" onClick={onClose}>
          {t('Continue')} →
        </button>
      </>
    );
  } else if (mini?.minigame === 'fight') {
    body = <FightGame ante={state.ante} onDone={(won) => finishMini({ won })} />;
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
                {c.minigame ? (
                  <span className="event-risk skill pixel">{t('Skill')}</span>
                ) : c.risk ? (
                  <span className={`event-risk pixel ${c.risk >= 0.3 ? 'high' : ''}`}>{t('Risk {n}%', { n: Math.round(c.risk * 100) })}</span>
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
          <div className="event-scene">
            <EventScene id={ev.id} />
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

const MAX_TAPS = 30;
/** Real milliseconds per second of race time. */
const RACE_MS = 1000;

function RaceGame({ state, onDone, onBack }: { state: GameState; onDone: (input: RaceInput) => void; onBack: () => void }) {
  const [car, setCar] = useState<number | null>(null);
  const [stage, setStage] = useState<'pick' | 'count' | 'run' | 'done'>('pick');
  const [count, setCount] = useState(3);
  const [progress, setProgress] = useState<number[]>(RACE_CARS.map(() => 0));
  const [taps, setTaps] = useState(0);
  const tapsRef = useRef(0);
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
        run();
      }
    }, 650);
  };

  const run = () => {
    setStage('run');
    const t0 = performance.now();
    let lastEngine = t0;
    const frame = (now: number) => {
      const boost = tapsRef.current / MAX_TAPS;
      const times = boostedTimes(state, car!, boost);
      const elapsed = (now - t0) / RACE_MS;
      setProgress(times.map((tm) => Math.min(1, elapsed / tm)));
      if (now - lastEngine > 900) {
        sfx.engine();
        lastEngine = now;
      }
      if (elapsed >= Math.max(...times) + 0.15) {
        setStage('done');
        window.setTimeout(() => onDone({ car: car!, boost }), 700);
        return;
      }
      raf.current = requestAnimationFrame(frame);
    };
    raf.current = requestAnimationFrame(frame);
  };

  const gas = useCallback(() => {
    if (tapsRef.current >= MAX_TAPS) return;
    tapsRef.current += 1;
    setTaps(tapsRef.current);
  }, []);

  useEffect(() => {
    if (stage !== 'run') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'ArrowRight' || e.key === 'Enter') {
        e.preventDefault();
        if (!e.repeat) gas();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stage, gas]);

  return (
    <div className="race">
      <div className="race-track">
        {RACE_CARS.map((c, i) => (
          <div key={c.id} className={`race-lane ${car === i ? 'mine' : ''}`}>
            <span className="race-lane-n pixel">{i + 1}</span>
            <div className="race-car" style={{ left: `calc(${progress[i]} * (94% - 16px))`, transform: `translateX(-${progress[i] * 100}%)` }}>
              <CarSprite color={c.id} />
              {car === i && stage === 'run' && taps > 0 && <span className="race-puff" key={taps} />}
            </div>
          </div>
        ))}
        <div className="race-finish" />
        {stage === 'count' && <div className="race-count pixel">{count > 0 ? count : t('GO!')}</div>}
      </div>

      {stage === 'pick' ? (
        <>
          <p className="race-help">{t('Pick a car for ${n}. Long shots pay more. During the race, mash GAS to push your car a little.', { n: stake })}</p>
          <div className="race-picks">
            {RACE_CARS.map((c, i) => (
              <button key={c.id} type="button" className={`race-pick ${car === i ? 'on' : ''}`} onClick={() => setCar(i)}>
                <span className="race-pick-car">
                  <CarSprite color={c.id} />
                </span>
                <span className="race-pick-name pixel">{t(c.name)}</span>
                <span className="race-pick-pay">{t('pays ×{n}', { n: c.pays })}</span>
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
        <div className="race-controls">
          <div className="race-boost">
            <span className="pixel">{t('Boost')}</span>
            <span className="race-boost-bar">
              <span style={{ width: `${(taps / MAX_TAPS) * 100}%` }} />
            </span>
          </div>
          <button type="button" className="btn btn-crimson race-gas" onPointerDown={gas} data-sfx="off" disabled={stage !== 'run' || taps >= MAX_TAPS}>
            {t('GAS!')}
          </button>
        </div>
      )}
    </div>
  );
}

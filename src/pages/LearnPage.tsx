import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { cardIndex, parseCards } from '../core/cards';
import { HAND_INFO, type HandType } from '../core/hands';
import { callEV, outsProbability, requiredEquity, ruleOf2And4 } from '../core/holdem';
import { Rng } from '../core/rng';
import { MiniCard } from '../ui/MiniCard';
import '../styles/lab.css';

const SECTIONS = [
  { id: 'combinations', title: 'Combinations' },
  { id: 'outs', title: 'Outs' },
  { id: 'rule-of-2-and-4', title: 'The rule of 2 and 4' },
  { id: 'expected-value', title: 'Expected value' },
  { id: 'why', title: 'Why the odds work' },
];

const TOTAL_HANDS = 2_598_960;

const HAND_COUNTS: { type: HandType; count: number; how: string }[] = [
  { type: 'royal_flush', count: 4, how: '4 suits' },
  { type: 'straight_flush', count: 36, how: '10 · 4 − 4 royals' },
  { type: 'four_kind', count: 624, how: '13 ranks · 48 kickers' },
  { type: 'full_house', count: 3_744, how: '13 · C(4,3) · 12 · C(4,2)' },
  { type: 'flush', count: 5_108, how: '4 · C(13,5) − 40 straight flushes' },
  { type: 'straight', count: 10_200, how: '10 · 4⁵ − 40 straight flushes' },
  { type: 'three_kind', count: 54_912, how: '13 · C(4,3) · C(12,2) · 4²' },
  { type: 'two_pair', count: 123_552, how: 'C(13,2) · C(4,2)² · 11 · 4' },
  { type: 'pair', count: 1_098_240, how: '13 · C(4,2) · C(12,3) · 4³' },
  { type: 'high_card', count: 1_302_540, how: '(C(13,5) − 10) · (4⁵ − 4)' },
];

const fmt = (n: number | bigint) => n.toLocaleString('en-US');
const pct = (x: number, digits = 2) => `${(x * 100).toFixed(digits)}%`;
const codes = (s: string) => parseCards(s).map(cardIndex);

function scrollToSection(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function Frac({ top, bottom }: { top: ReactNode; bottom: ReactNode }) {
  return (
    <span className="frac">
      <span className="frac-top">{top}</span>
      <span className="frac-bottom">{bottom}</span>
    </span>
  );
}

function Section({ id, n, title, children }: { id: string; n: number; title: string; children: ReactNode }) {
  return (
    <section id={id} className="panel learn-section">
      <h2>
        <span className="learn-num">{n}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

export default function LearnPage() {
  return (
    <div className="page lab-page learn-page">
      <header className="lab-hero">
        <h1>Probability 101</h1>
        <p className="lab-lede">
          Every number in Card Gambit, from the chance of a flush to the discard the Odds Lab suggests, comes from a
          handful of ideas: counting, conditioning on what you can see, and averaging. Here is the whole toolkit in five
          short sections.
        </p>
      </header>

      <div className="learn-layout">
        <nav className="learn-toc" aria-label="Sections">
          <div className="panel-title">Contents</div>
          <ol>
            {SECTIONS.map((s, i) => (
              <li key={s.id}>
                <button onClick={() => scrollToSection(s.id)}>
                  <span className="learn-toc-num">{i + 1}</span>
                  {s.title}
                </button>
              </li>
            ))}
          </ol>
        </nav>

        <article className="learn-body">
          <Section id="combinations" n={1} title="Combinations">
            <p>
              How many ways can you choose <var>k</var> items from <var>n</var> when order does not matter? Line up all{' '}
              <var>n</var>! orderings of the items, keep the first <var>k</var>, then divide out the <var>k</var>!
              orderings inside the chosen group and the (<var>n</var> − <var>k</var>)! orderings of the rest:
            </p>
            <div className="learn-formula">
              C(n, k) = <Frac top="n!" bottom="k! · (n − k)!" />
            </div>
            <p>
              A poker hand is 5 cards from 52, and a hand is the same hand however you sort it, so there are
            </p>
            <div className="learn-formula">
              C(52, 5) = <Frac top="52 · 51 · 50 · 49 · 48" bottom="5 · 4 · 3 · 2 · 1" /> ={' '}
              <Frac top="311,875,200" bottom="120" /> = <strong className="t-money">2,598,960</strong>
            </div>
            <p>
              Dividing by 5! = 120 removes the 120 orders in which the same five cards could have been dealt. Try a few
              others (hold&apos;em starting hands are C(52, 2), every turn and river pair after the flop is C(47, 2)):
            </p>
            <NcrCalculator />
            <p>
              Counting each hand type is the same trick applied per pattern. A full house picks a rank for the trips (13
              ways), three of its four suits (C(4,3) = 4), a different rank for the pair (12) and two of its suits
              (C(4,2) = 6): 13 · 4 · 12 · 6 = 3,744. Divide each count by 2,598,960 to get its probability:
            </p>
            <HandFrequencyTable />
            <p className="learn-aside">
              Card Gambit&apos;s test suite enumerates all 2,598,960 hands through the game&apos;s evaluator and checks
              that it reproduces this table exactly.
            </p>
          </Section>

          <Section id="outs" n={2} title="Outs">
            <p>
              An <strong>out</strong> is an unseen card that would turn your hand into the winner. Counting outs turns
              &quot;will I hit?&quot; into a counting problem.
            </p>
            <div className="learn-example">
              <div>
                <div className="eq-label">Your hand</div>
                <div className="mini-row">
                  {codes('8H 9H').map((c) => (
                    <MiniCard key={c} card={c} />
                  ))}
                </div>
              </div>
              <div>
                <div className="eq-label">Flop</div>
                <div className="mini-row">
                  {codes('KH 4H 2C').map((c) => (
                    <MiniCard key={c} card={c} />
                  ))}
                </div>
              </div>
              <div className="learn-example-outs">
                <div className="eq-label">9 outs</div>
                <div className="mini-row">
                  {codes('AH QH JH TH 7H 6H 5H 3H 2H').map((c) => (
                    <MiniCard key={c} card={c} />
                  ))}
                </div>
              </div>
            </div>
            <p>
              You hold four hearts, so 13 − 4 = <strong className="t-chips">9 hearts</strong> are left among the 47
              cards you have not seen (52 minus your 2 and the 3 on the board). Any of them completes the flush. Two
              refinements matter in practice:
            </p>
            <ul className="learn-list">
              <li>
                <strong>Don&apos;t double count.</strong> With 8♥ 9♥ on 7♣ T♥ 2♥ you have a flush draw (9 outs) and an
                open-ended straight draw (four 6s and four Js), but 6♥ and J♥ are in both groups: 9 + 8 − 2 = 15 outs.
              </li>
              <li>
                <strong>Discount tainted outs.</strong> A card that completes your hand but gives an opponent a better
                one (a heart that pairs the board when they have a set) is not really an out.
              </li>
            </ul>
            <p>
              The <a href="#/holdem">Equity Lab</a> sidesteps both problems: with every hand face up it simply tries
              each remaining card and keeps the ones that put you ahead.
            </p>
          </Section>

          <Section id="rule-of-2-and-4" n={3} title="The rule of 2 and 4">
            <p>
              At the table nobody computes hypergeometric tails. The shortcut: multiply your outs by{' '}
              <strong className="t-money">4</strong> on the flop (two cards to come) or by{' '}
              <strong className="t-money">2</strong> on the turn (one card to come) to get a rough percentage. A flush
              draw on the flop is about 9 × 4 = 36% to get there by the river; the truth is 34.97%.
            </p>
            <RuleTable />
            <p>
              <strong>Why ×2 is slightly low.</strong> On the turn there are 46 unseen cards, so each out is worth 1/46 ≈
              2.17%, not 2%.
            </p>
            <p>
              <strong>Why ×4 runs high with many outs.</strong> Missing twice has probability (47 − o)/47 · (46 − o)/46,
              so hitting at least once is
            </p>
            <div className="learn-formula">
              P(hit by river) = 1 − <Frac top="(47 − o)(46 − o)" bottom="47 · 46" /> ={' '}
              <Frac top="o · (93 − o)" bottom="2162" />
            </div>
            <p>
              That is about 4.3% per out <em>minus</em> a term that grows with o². The rule adds up the chances for the
              turn and the river as if they were separate events, so it counts twice the runouts where both cards are
              outs. With few outs that overlap is negligible and the extra 0.3% per out wins (the rule is a touch low
              up to 6 outs). From 7 outs up the overlap dominates: at 15 outs the rule says 60% but the truth is 54.1%.
              A common patch is 4o − (o − 8) once you have more than 8 outs.
            </p>
          </Section>

          <Section id="expected-value" n={4} title="Expected value">
            <p>
              The <strong>expected value</strong> of a random payoff X is its probability-weighted average,
            </p>
            <div className="learn-formula">E[X] = Σ p(x) · x</div>
            <p>
              which is what you earn per decision in the long run. Good poker and good Card Gambit play both reduce to
              picking the action with the highest EV, not the one most likely to &quot;work&quot;.
            </p>
            <h3>Pot odds</h3>
            <p>
              There are 100 chips in the pot and you must call 20 on the turn holding a flush draw: 9 outs among 46
              unseen cards, so you hit 9/46 ≈ 19.6% of the time. Calling wins the 100 when you hit and loses the 20 when
              you miss:
            </p>
            <div className="learn-formula">
              EV(call) = <Frac top="9" bottom="46" /> · 100 − <Frac top="37" bottom="46" /> · 20 = 19.57 − 16.09 ={' '}
              <strong className="t-chips">+3.48</strong>
            </div>
            <p>
              Setting EV to zero gives the break-even equity, call / (pot + call) = 20 / 120 ≈ 16.7%. You have more than
              that, so the call is profitable even though you miss four times out of five.
            </p>
            <EvWidget />
            <h3>How the Odds Lab picks discards</h3>
            <p>
              In a Card Gambit run, the Odds Lab panel suggests what to discard. A discard is a gamble with many
              outcomes, and the scoring (chips × mult, boosted by your hand levels and Wild Cards) means the payoffs
              differ wildly, so it compares candidates by expected score:
            </p>
            <pre className="learn-code">
              {`shuffle the remaining deck N times (N = 200)
for each of the 218 ways to discard 1 to 5 cards, D:
    total = 0
    for each shuffle S:
        refill the hand from the top of S
        total += real score of the best hand you could then play
    EV[D] = total / N
compare the best EV[D] with the score of playing right now`}
            </pre>
            <p>
              Every candidate is judged against the <em>same</em> shuffles (a trick called common random numbers), so
              the comparison between two discards isn't swamped by luck. It also counts how often each option would
              clear the blind. That is why it will sometimes keep a made pair instead of chasing a flush: a 35% shot at
              a big hand can be worth less on average than a sure, smaller one.
            </p>
          </Section>

          <Section id="why" n={5} title="Why the odds work out the way they do">
            <h3>Drawing without replacement</h3>
            <p>
              Dealing from a deck is sampling without replacement, which is the <strong>hypergeometric</strong>{' '}
              distribution. With N unseen cards, K of them outs, and n cards to come, the chance of exactly k outs is
            </p>
            <div className="learn-formula">
              P(X = k) = <Frac top="C(K, k) · C(N − K, n − k)" bottom="C(N, n)" />
            </div>
            <p>
              For the flush draw (N = 47, K = 9, n = 2), missing completely is C(38, 2) / C(47, 2) = 703 / 1081 ≈
              65.03%, so you hit by the river 34.97% of the time.
            </p>
            <h3>Not quite independent</h3>
            <p>
              If the turn and river were independent draws with replacement, you would get 1 − (38/47)² ≈ 34.63%.
              The real number is a bit higher because the draws are dependent: a blank on the turn removes a non-out,
              so the river is 9/46 instead of 9/47. Small effect here, but it is why you condition on everything you
              have seen.
            </p>
            <h3>The law of large numbers and Monte Carlo</h3>
            <p>
              When exact counting is too expensive (six players with random hands preflop), simulate: deal the cards N
              times and average. The law of large numbers says the sample mean converges to the true probability, and
              the central limit theorem says how fast. The standard error is
            </p>
            <div className="learn-formula">
              SE = √<span className="overline">p(1 − p) / N</span>
            </div>
            <p>
              so the error shrinks like 1/√N: 100× more samples for one more correct digit. At p ≈ 0.35 that is about
              ±4.8% after 100 trials, ±0.48% after 10,000 and ±0.05% after a million. This is why the Equity Lab shows a
              ± next to its estimate and switches to exact enumeration whenever there are few enough runouts.
            </p>
            <MonteCarloDemo />
          </Section>
        </article>
      </div>
    </div>
  );
}

function binom(n: number, k: number): bigint {
  if (k < 0 || k > n) return 0n;
  const kk = Math.min(k, n - k);
  let result = 1n;
  for (let i = 1; i <= kk; i++) result = (result * BigInt(n - kk + i)) / BigInt(i);
  return result;
}

const NCR_PRESETS: [number, number, string][] = [
  [52, 5, 'Poker hands'],
  [52, 2, 'Starting hands'],
  [47, 2, 'Turn + river'],
  [50, 3, 'Flops you could see'],
  [8, 3, 'Discard 3 of 8'],
];

function NcrCalculator() {
  const [n, setN] = useState(52);
  const [k, setK] = useState(5);
  const kk = Math.min(k, n - k);
  const value = binom(n, k);
  const expansion =
    k <= n && kk >= 1 && kk <= 6
      ? {
          top: Array.from({ length: kk }, (_, i) => n - i).join(' · '),
          bottom: Array.from({ length: kk }, (_, i) => kk - i).join(' · '),
        }
      : null;
  const clamp = (v: string, max: number) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));

  return (
    <div className="learn-widget">
      <div className="learn-widget-title">nCr calculator</div>
      <div className="ncr-inputs">
        <label>
          <span className="eq-label">n</span>
          <input className="input" type="number" min={0} max={200} value={n} onChange={(e) => setN(clamp(e.target.value, 200))} />
        </label>
        <label>
          <span className="eq-label">k</span>
          <input className="input" type="number" min={0} max={200} value={k} onChange={(e) => setK(clamp(e.target.value, 200))} />
        </label>
        <div className="ncr-result">
          <span className="eq-label">C({n}, {k})</span>
          <span className="ncr-value pixel t-money">{fmt(value)}</span>
        </div>
      </div>
      <div className="ncr-expansion">
        {k > n ? (
          'You cannot choose more items than you have, so the answer is 0.'
        ) : expansion ? (
          <>
            = <Frac top={expansion.top} bottom={expansion.bottom} />
            {kk < k && <span className="t-muted"> (C(n, k) = C(n, n − k), so the shorter product is used)</span>}
          </>
        ) : kk === 0 ? (
          'There is exactly one way to choose nothing (or everything).'
        ) : (
          <>
            = <Frac top={`${n}!`} bottom={`${k}! · ${n - k}!`} />
          </>
        )}
      </div>
      <div className="learn-chips">
        {NCR_PRESETS.map(([pn, pk, label]) => (
          <button
            key={label}
            className="btn btn-ghost btn-sm"
            onClick={() => {
              setN(pn);
              setK(pk);
            }}
          >
            {label}: C({pn},{pk})
          </button>
        ))}
      </div>
    </div>
  );
}

function HandFrequencyTable() {
  const maxLog = Math.log10(TOTAL_HANDS);
  return (
    <div className="table-scroll">
      <table className="lab-table learn-hands">
        <thead>
          <tr>
            <th>Hand</th>
            <th>Count</th>
            <th>Probability</th>
            <th>1 in</th>
            <th className="learn-how">How it&apos;s counted</th>
          </tr>
        </thead>
        <tbody>
          {HAND_COUNTS.map(({ type, count, how }) => {
            const p = count / TOTAL_HANDS;
            return (
              <tr key={type}>
                <th scope="row">
                  {HAND_INFO[type].name}
                  <span className="learn-freq-bar" style={{ '--w': `${(Math.log10(count) / maxLog) * 100}%` } as CSSProperties} />
                </th>
                <td>{fmt(count)}</td>
                <td>{p < 0.001 ? `${(p * 100).toPrecision(2)}%` : pct(p)}</td>
                <td>{fmt(Math.round(1 / p))}</td>
                <td className="learn-how">{how}</td>
              </tr>
            );
          })}
          <tr className="learn-total">
            <th scope="row">Total</th>
            <td>{fmt(TOTAL_HANDS)}</td>
            <td>100%</td>
            <td>1</td>
            <td className="learn-how">C(52, 5)</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function RuleTable() {
  const [selected, setSelected] = useState(9);
  const rows = Array.from({ length: 15 }, (_, i) => i + 1);
  const exact1 = outsProbability(selected, 46, 1);
  const exact2 = outsProbability(selected, 47, 2);
  return (
    <div className="learn-widget">
      <div className="learn-widget-title">Estimate vs exact</div>
      <label className="rule-slider">
        <span className="eq-label">Outs: {selected}</span>
        <input type="range" min={1} max={15} value={selected} onChange={(e) => setSelected(Number(e.target.value))} />
      </label>
      <p className="rule-summary">
        With <strong className="t-chips">{selected}</strong> out{selected === 1 ? '' : 's'}: turn to river{' '}
        <strong>{pct(exact1, 1)}</strong> (rule says {selected * 2}%), flop to river <strong>{pct(exact2, 1)}</strong> (rule
        says {selected * 4}%).
      </p>
      <div className="table-scroll">
        <table className="lab-table rule-table">
          <thead>
            <tr>
              <th>Outs</th>
              <th>
                Turn → river
                <small>exact, o / 46</small>
              </th>
              <th>
                × 2<small>estimate</small>
              </th>
              <th>
                Flop → river
                <small>exact, 47 unseen</small>
              </th>
              <th>
                × 4<small>estimate</small>
              </th>
              <th>
                Error<small>× 4 − exact</small>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((o) => {
              const one = outsProbability(o, 46, 1);
              const two = outsProbability(o, 47, 2);
              const err = ruleOf2And4(o, 2) - two;
              return (
                <tr key={o} className={o === selected ? 'is-selected' : ''} onClick={() => setSelected(o)}>
                  <th scope="row">{o}</th>
                  <td>{pct(one, 1)}</td>
                  <td className="t-muted">{o * 2}%</td>
                  <td>{pct(two, 1)}</td>
                  <td className="t-muted">{o * 4}%</td>
                  <td className={err > 0 ? 'err-over' : 'err-under'}>
                    {err > 0 ? '+' : '−'}
                    {Math.abs(err * 100).toFixed(1)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function EvWidget() {
  const [pot, setPot] = useState(100);
  const [call, setCall] = useState(20);
  const [equity, setEquity] = useState(20);
  const eq = equity / 100;
  const ev = callEV(eq, pot, call);
  const need = requiredEquity(pot, call);
  return (
    <div className="learn-widget">
      <div className="learn-widget-title">Call or fold?</div>
      <div className="ev-sliders">
        <label>
          <span className="eq-label">Pot {pot}</span>
          <input type="range" min={10} max={500} step={10} value={pot} onChange={(e) => setPot(Number(e.target.value))} />
        </label>
        <label>
          <span className="eq-label">Call {call}</span>
          <input type="range" min={0} max={300} step={5} value={call} onChange={(e) => setCall(Number(e.target.value))} />
        </label>
        <label>
          <span className="eq-label">Equity {equity}%</span>
          <input type="range" min={0} max={100} value={equity} onChange={(e) => setEquity(Number(e.target.value))} />
        </label>
      </div>
      <p className="ev-readout">
        Break-even equity <strong className="t-money">{pct(need, 1)}</strong> · EV of calling{' '}
        <strong className={ev < 0 ? 't-mult' : 't-chips'}>
          {ev >= 0 ? '+' : '−'}
          {Math.abs(ev).toFixed(1)}
        </strong>{' '}
        chips → <strong className={ev < 0 ? 't-mult' : 't-chips'}>{ev > 0.05 ? 'call' : ev < -0.05 ? 'fold' : 'coin toss'}</strong>
      </p>
    </div>
  );
}

const EXACT_FLUSH = outsProbability(9, 47, 2);
const SIM_CAP = 1_000_000;

interface SimState {
  n: number;
  hits: number;
  points: [number, number][];
}

const EMPTY_SIM: SimState = { n: 0, hits: 0, points: [] };

function runTrials(s: SimState, count: number, rng: Rng): SimState {
  let hits = s.hits;
  const target = Math.min(SIM_CAP, s.n + count);
  for (let i = s.n; i < target; i++) {
    const a = rng.int(47);
    let b = rng.int(46);
    if (b >= a) b++;
    if (a < 9 || b < 9) hits++;
  }
  return { n: target, hits, points: [...s.points, [target, hits / target]] };
}

function MonteCarloDemo() {
  const [sim, setSim] = useState<SimState>(EMPTY_SIM);
  const [running, setRunning] = useState(false);
  const simRef = useRef(sim);
  const rngRef = useRef<Rng | null>(null);
  const active = running && sim.n < SIM_CAP;

  const add = (count: number) => {
    rngRef.current ??= new Rng(Math.floor(Math.random() * 2 ** 32));
    const next = runTrials(simRef.current, count, rngRef.current);
    simRef.current = next;
    setSim(next);
  };

  useEffect(() => {
    if (!active) return;
    let raf = 0;
    const tick = () => {
      rngRef.current ??= new Rng(Math.floor(Math.random() * 2 ** 32));
      const s = simRef.current;
      const next = runTrials(s, Math.max(10, Math.floor(s.n * 0.06)), rngRef.current);
      simRef.current = next;
      setSim(next);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active]);

  const reset = () => {
    simRef.current = EMPTY_SIM;
    setSim(EMPTY_SIM);
    setRunning(false);
  };

  const est = sim.n ? sim.hits / sim.n : 0;
  const se = sim.n ? Math.sqrt((EXACT_FLUSH * (1 - EXACT_FLUSH)) / sim.n) : 0;

  return (
    <div className="learn-widget mc-demo">
      <div className="learn-widget-title">Live demo: estimate the flush draw by simulation</div>
      <p className="mc-intro">
        Each trial deals a turn and river from 47 unseen cards, 9 of them hearts, and records whether at least one
        heart came. Watch the estimate wander, then settle inside the shrinking 95% band around the exact 34.97%.
      </p>
      <div className="mc-controls">
        <button className="btn btn-teal btn-sm" onClick={() => setRunning((r) => !r)} disabled={sim.n >= SIM_CAP}>
          {active ? 'Pause' : sim.n ? 'Resume' : 'Run'}
        </button>
        <button className="btn btn-ghost btn-sm" onClick={() => add(100)} disabled={active || sim.n >= SIM_CAP}>
          +100
        </button>
        <button className="btn btn-ghost btn-sm" onClick={() => add(10_000)} disabled={active || sim.n >= SIM_CAP}>
          +10k
        </button>
        <button className="btn btn-crimson btn-sm" onClick={reset} disabled={!sim.n}>
          Reset
        </button>
      </div>
      <dl className="mc-stats">
        <div>
          <dt>Trials</dt>
          <dd>{fmt(sim.n)}</dd>
        </div>
        <div>
          <dt>Estimate</dt>
          <dd className="t-chips">{sim.n ? pct(est) : '--'}</dd>
        </div>
        <div>
          <dt>Exact</dt>
          <dd className="t-money">{pct(EXACT_FLUSH)}</dd>
        </div>
        <div>
          <dt>Error</dt>
          <dd className={sim.n && Math.abs(est - EXACT_FLUSH) > 1.96 * se ? 't-mult' : ''}>
            {sim.n ? `${est >= EXACT_FLUSH ? '+' : '−'}${Math.abs((est - EXACT_FLUSH) * 100).toFixed(2)}%` : '--'}
          </dd>
        </div>
        <div>
          <dt>95% band</dt>
          <dd>{sim.n ? `±${(1.96 * se * 100).toFixed(2)}%` : '--'}</dd>
        </div>
      </dl>
      <ConvergenceChart points={sim.points} />
    </div>
  );
}

const CHART_W = 600;
const CHART_H = 220;
const PAD = { l: 44, r: 12, t: 12, b: 28 };
const Y_MIN = 0.1;
const Y_MAX = 0.6;
const X_MAX = Math.log10(SIM_CAP);

function ConvergenceChart({ points }: { points: [number, number][] }) {
  const x = (n: number) => PAD.l + (Math.log10(n) / X_MAX) * (CHART_W - PAD.l - PAD.r);
  const y = (p: number) => {
    const clamped = Math.min(Y_MAX, Math.max(Y_MIN, p));
    return PAD.t + ((Y_MAX - clamped) / (Y_MAX - Y_MIN)) * (CHART_H - PAD.t - PAD.b);
  };
  const band: string[] = [];
  const lower: string[] = [];
  for (let e = 0; e <= X_MAX * 20; e++) {
    const n = 10 ** (e / 20);
    const half = 1.96 * Math.sqrt((EXACT_FLUSH * (1 - EXACT_FLUSH)) / n);
    band.push(`${x(n).toFixed(1)},${y(EXACT_FLUSH + half).toFixed(1)}`);
    lower.unshift(`${x(n).toFixed(1)},${y(EXACT_FLUSH - half).toFixed(1)}`);
  }
  const line = points.map(([n, p]) => `${x(n).toFixed(1)},${y(p).toFixed(1)}`).join(' ');
  const last = points[points.length - 1];

  return (
    <svg className="mc-chart" viewBox={`0 0 ${CHART_W} ${CHART_H}`} role="img" aria-label="Estimate converging to 34.97% as trials grow">
      <polygon points={[...band, ...lower].join(' ')} className="mc-band" />
      {[0.2, 0.3, 0.4, 0.5].map((p) => (
        <g key={p}>
          <line x1={PAD.l} x2={CHART_W - PAD.r} y1={y(p)} y2={y(p)} className="mc-grid" />
          <text x={PAD.l - 6} y={y(p) + 4} className="mc-axis" textAnchor="end">
            {p * 100}%
          </text>
        </g>
      ))}
      {[1, 10, 100, 1000, 10_000, 100_000, 1_000_000].map((n) => (
        <text key={n} x={x(n)} y={CHART_H - 8} className="mc-axis" textAnchor="middle">
          {n >= 1_000_000 ? '1M' : n >= 1000 ? `${n / 1000}k` : n}
        </text>
      ))}
      <line x1={PAD.l} x2={CHART_W - PAD.r} y1={y(EXACT_FLUSH)} y2={y(EXACT_FLUSH)} className="mc-exact" />
      {points.length > 1 && <polyline points={line} className="mc-line" />}
      {last && <circle cx={x(last[0])} cy={y(last[1])} r={4} className="mc-dot" />}
    </svg>
  );
}

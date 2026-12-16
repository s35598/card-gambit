import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { cardIndex, parseCards } from '../core/cards';
import { HAND_INFO, type HandType } from '../core/hands';
import { callEV, outsProbability, requiredEquity, ruleOf2And4 } from '../core/holdem';
import { Rng } from '../core/rng';
import { MiniCard } from '../ui/MiniCard';
import { getLang, numberLocale, t } from '../i18n/lang';
import '../styles/lab.css';

const SECTIONS = [
  { id: 'combinations', title: 'Combinations' },
  { id: 'outs', title: 'Outs' },
  { id: 'rule-of-2-and-4', title: 'The rule of 2 and 4' },
  { id: 'expected-value', title: 'Expected value' },
  { id: 'why', title: 'Why the odds work' },
];

const HOW_TR: Partial<Record<HandType, string>> = {
  royal_flush: '4 takım',
  straight_flush: '10 · 4 − 4 royal',
  four_kind: '13 değer · 48 yan kart',
  flush: '4 · C(13,5) − 40 sıralı renk',
  straight: '10 · 4⁵ − 40 sıralı renk',
};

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

const fmt = (n: number | bigint) => n.toLocaleString(numberLocale());
/** Percent in the reader's style: 34.97% / %34,97. */
const pctNum = (v: string) => (getLang() === 'tr' ? `%${v.replace('.', ',')}` : `${v}%`);
const pct = (x: number, digits = 2) => pctNum((x * 100).toFixed(digits));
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
        <h1>{t('Probability 101')}</h1>
        <p className="lab-lede">
          {t(
            "Every number in Card Gambit, from the chance of a flush to the discard the Odds Lab suggests, comes from a handful of ideas: counting, conditioning on what you can see, and averaging. Here is the whole toolkit in five short sections.",
          )}
        </p>
      </header>

      <div className="learn-layout">
        <nav className="learn-toc" aria-label={t('Sections')}>
          <div className="panel-title">{t('Contents')}</div>
          <ol>
            {SECTIONS.map((s, i) => (
              <li key={s.id}>
                <button onClick={() => scrollToSection(s.id)}>
                  <span className="learn-toc-num">{i + 1}</span>
                  {t(s.title)}
                </button>
              </li>
            ))}
          </ol>
        </nav>

        <article className="learn-body">
          {getLang() === 'tr' ? (
            <LearnArticleTr />
          ) : (
            <>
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
            </>
          )}
        </article>
      </div>
    </div>
  );
}

/** Turkish version of the article. The interactive widgets are shared with the English one. */
function LearnArticleTr() {
  return (
    <>
      <Section id="combinations" n={1} title="Kombinasyonlar">
        <p>
          Sıranın önemli olmadığı durumda <var>n</var> nesneden <var>k</var> tanesini kaç farklı şekilde seçebilirsin?
          Nesnelerin <var>n</var>! sıralamasının hepsini diz, ilk <var>k</var> tanesini tut, sonra seçilen grubun kendi
          içindeki <var>k</var>! sıralamayı ve kalanların (<var>n</var> − <var>k</var>)! sıralamasını böl:
        </p>
        <div className="learn-formula">
          C(n, k) = <Frac top="n!" bottom="k! · (n − k)!" />
        </div>
        <p>Bir poker eli 52 karttan 5 karttır ve nasıl dizersen diz aynı eldir, yani toplam</p>
        <div className="learn-formula">
          C(52, 5) = <Frac top="52 · 51 · 50 · 49 · 48" bottom="5 · 4 · 3 · 2 · 1" /> ={' '}
          <Frac top="311.875.200" bottom="120" /> = <strong className="t-money">2.598.960</strong>
        </div>
        <p>
          5! = 120&apos;ye bölmek, aynı beş kartın dağıtılabileceği 120 farklı sırayı ortadan kaldırır. Başkalarını da
          dene (hold&apos;em başlangıç elleri C(52, 2), floptan sonraki her turn ve river ikilisi C(47, 2)):
        </p>
        <NcrCalculator />
        <p>
          Her el türünü saymak, aynı hilenin her desene uygulanmasıdır. Bir ful, üçlü için bir değer seçer (13 yol),
          dört takımdan üçünü seçer (C(4,3) = 4), çift için başka bir değer seçer (12) ve onun iki takımını seçer
          (C(4,2) = 6): 13 · 4 · 12 · 6 = 3.744. Olasılığı bulmak için her sayıyı 2.598.960&apos;a böl:
        </p>
        <HandFrequencyTable />
        <p className="learn-aside">
          Card Gambit&apos;in test paketi 2.598.960 elin hepsini oyunun değerlendiricisinden geçirir ve bu tabloyu
          birebir verdiğini kontrol eder.
        </p>
      </Section>

      <Section id="outs" n={2} title="Outlar">
        <p>
          <strong>Out</strong>, elini kazanan ele çevirecek görünmeyen bir karttır. Outları saymak &quot;tutturacak
          mıyım?&quot; sorusunu bir sayma problemine dönüştürür.
        </p>
        <div className="learn-example">
          <div>
            <div className="eq-label">Elin</div>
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
            <div className="eq-label">9 out</div>
            <div className="mini-row">
              {codes('AH QH JH TH 7H 6H 5H 3H 2H').map((c) => (
                <MiniCard key={c} card={c} />
              ))}
            </div>
          </div>
        </div>
        <p>
          Elinde dört kupa var, yani görmediğin 47 kart arasında (52 eksi senin 2 kartın ve masadaki 3 kart) 13 − 4 ={' '}
          <strong className="t-chips">9 kupa</strong> kaldı. Herhangi biri rengi tamamlar. Pratikte iki ince ayar önemlidir:
        </p>
        <ul className="learn-list">
          <li>
            <strong>İki kez sayma.</strong> 7♣ T♥ 2♥ masasında 8♥ 9♥ ile hem renk beklentin (9 out) hem de açık uçlu kent
            beklentin (dört 6 ve dört J) var, ama 6♥ ve J♥ iki grupta da var: 9 + 8 − 2 = 15 out.
          </li>
          <li>
            <strong>Kirli outları düş.</strong> Elini tamamlayan ama rakibe daha iyi bir el veren kart (rakibin seti varken
            masayı eşleyen bir kupa) aslında out değildir.
          </li>
        </ul>
        <p>
          <a href="#/holdem">Eşitlik Lab</a> iki sorunu da aşar: bütün eller açıkken kalan her kartı tek tek dener ve
          seni öne geçirenleri tutar.
        </p>
      </Section>

      <Section id="rule-of-2-and-4" n={3} title="2 ve 4 kuralı">
        <p>
          Masada kimse hipergeometrik kuyruk hesaplamaz. Kısayol: kabaca bir yüzde için outlarını flopta (iki kart
          gelecek) <strong className="t-money">4</strong> ile, turnde (bir kart gelecek){' '}
          <strong className="t-money">2</strong> ile çarp. Flopta bir renk beklentisi river&apos;a kadar yaklaşık 9 × 4 =
          %36 tutar; gerçek değer %34,97.
        </p>
        <RuleTable />
        <p>
          <strong>×2 neden biraz düşük kalır.</strong> Turnde görünmeyen 46 kart vardır, yani her out %2 değil 1/46 ≈
          %2,17 değerindedir.
        </p>
        <p>
          <strong>×4 çok outla neden fazla çıkar.</strong> İki kez ıskalamanın olasılığı (47 − o)/47 · (46 − o)/46&apos;dır,
          yani en az bir kez tutturmak
        </p>
        <div className="learn-formula">
          P(river&apos;a kadar tutturma) = 1 − <Frac top="(47 − o)(46 − o)" bottom="47 · 46" /> ={' '}
          <Frac top="o · (93 − o)" bottom="2162" />
        </div>
        <p>
          Bu, out başına yaklaşık %4,3 <em>eksi</em> o² ile büyüyen bir terimdir. Kural, turn ve river şanslarını ayrı
          olaylarmış gibi toplar; bu yüzden iki kartın da out olduğu açılışları iki kez sayar. Az outta bu çakışma
          önemsizdir ve out başına fazladan %0,3 baskın çıkar (kural 6 outa kadar biraz düşük kalır). 7 outtan itibaren
          çakışma baskındır: 15 outta kural %60 der ama gerçek %54,1&apos;dir. Yaygın bir düzeltme, 8&apos;den fazla outun
          varsa 4o − (o − 8) kullanmaktır.
        </p>
      </Section>

      <Section id="expected-value" n={4} title="Beklenen değer">
        <p>
          Rastgele bir X kazancının <strong>beklenen değeri</strong>, olasılıkla ağırlıklandırılmış ortalamasıdır:
        </p>
        <div className="learn-formula">E[X] = Σ p(x) · x</div>
        <p>
          Bu, uzun vadede karar başına kazandığın şeydir. İyi poker de iyi Card Gambit oyunu da en çok &quot;tutma&quot;
          ihtimali olan hamleyi değil, beklenen değeri en yüksek hamleyi seçmeye dayanır.
        </p>
        <h3>Pot olasılıkları</h3>
        <p>
          Potta 100 fiş var ve turnde renk beklentisiyle 20 fiş call etmen gerekiyor: görünmeyen 46 kart arasında 9 out,
          yani zamanın 9/46 ≈ %19,6&apos;sında tutturursun. Call ettiğinde tutarsan 100&apos;ü kazanır, ıskalarsan 20&apos;yi
          kaybedersin:
        </p>
        <div className="learn-formula">
          BD(call) = <Frac top="9" bottom="46" /> · 100 − <Frac top="37" bottom="46" /> · 20 = 19,57 − 16,09 ={' '}
          <strong className="t-chips">+3,48</strong>
        </div>
        <p>
          Beklenen değeri sıfıra eşitlemek başa baş eşitliği verir: call / (pot + call) = 20 / 120 ≈ %16,7. Seninki
          bundan fazla, yani beşte dört ıskalasan bile call kârlıdır.
        </p>
        <EvWidget />
        <h3>Olasılık Lab atılacak kartları nasıl seçer</h3>
        <p>
          Card Gambit oyununda Olasılık Lab paneli ne atman gerektiğini önerir. Bir atma, birçok sonucu olan bir
          kumardır ve puanlama (fiş × çarpan, el seviyelerin ve Jokerlerinle güçlenir) kazançları çok farklı kılar; bu
          yüzden adayları beklenen puana göre karşılaştırır:
        </p>
        <pre className="learn-code">
          {`kalan desteyi N kez karıştır (N = 200)
1 ile 5 kart atmanın 218 yolunun her biri D için:
    toplam = 0
    her karışım S için:
        eli S'nin üstünden doldur
        toplam += o zaman oynayabileceğin en iyi elin gerçek puanı
    BD[D] = toplam / N
en iyi BD[D]'yi şimdi oynamanın puanıyla karşılaştır`}
        </pre>
        <p>
          Her aday <em>aynı</em> karışımlara göre değerlendirilir (ortak rastgele sayılar denen bir hile), böylece iki
          atma arasındaki karşılaştırma şansın gürültüsünde kaybolmaz. Ayrıca her seçeneğin körü ne sıklıkla geçeceğini
          de sayar. Bu yüzden bazen renk kovalamak yerine hazır bir çifti tutar: büyük bir el için %35&apos;lik bir şans,
          ortalamada kesin ve daha küçük bir elden daha az değerli olabilir.
        </p>
      </Section>

      <Section id="why" n={5} title="Olasılıklar neden böyle çıkar">
        <h3>Yerine koymadan çekmek</h3>
        <p>
          Desteden kart dağıtmak, yerine koymadan örneklemedir; bu da <strong>hipergeometrik</strong> dağılımdır.
          Görünmeyen N kart, bunların K tanesi out ve gelecek n kart varken tam k out gelme olasılığı
        </p>
        <div className="learn-formula">
          P(X = k) = <Frac top="C(K, k) · C(N − K, n − k)" bottom="C(N, n)" />
        </div>
        <p>
          Renk beklentisi için (N = 47, K = 9, n = 2) tamamen ıskalamak C(38, 2) / C(47, 2) = 703 / 1081 ≈ %65,03&apos;tür,
          yani zamanın %34,97&apos;sinde river&apos;a kadar tutturursun.
        </p>
        <h3>Tam olarak bağımsız değil</h3>
        <p>
          Turn ve river yerine koyarak yapılan bağımsız çekişler olsaydı 1 − (38/47)² ≈ %34,63 bulurdun. Gerçek sayı
          biraz daha yüksektir çünkü çekişler bağımlıdır: turnde gelen boş bir kart bir out olmayanı eksiltir, yani river
          9/47 yerine 9/46 olur. Burada etkisi küçük ama gördüğün her şeye göre koşullandırmanın nedeni budur.
        </p>
        <h3>Büyük sayılar yasası ve Monte Carlo</h3>
        <p>
          Kesin sayma çok pahalı olduğunda (floptan önce rastgele elleri olan altı oyuncu) simüle et: kartları N kez dağıt ve
          ortalamasını al. Büyük sayılar yasası örnek ortalamasının gerçek olasılığa yakınsadığını, merkezi limit
          teoremi de ne kadar hızlı yakınsadığını söyler. Standart hata
        </p>
        <div className="learn-formula">
          SH = √<span className="overline">p(1 − p) / N</span>
        </div>
        <p>
          yani hata 1/√N gibi küçülür: bir doğru basamak daha için 100 kat daha fazla örnek. p ≈ 0,35 iken bu, 100
          denemeden sonra yaklaşık ±%4,8, 10.000 denemeden sonra ±%0,48 ve bir milyon denemeden sonra ±%0,05 eder.
          Eşitlik Lab bu yüzden tahmininin yanında bir ± gösterir ve açılış sayısı yeterince azsa kesin saymaya geçer.
        </p>
        <MonteCarloDemo />
      </Section>
    </>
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
      <div className="learn-widget-title">{t('nCr calculator')}</div>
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
          t('You cannot choose more items than you have, so the answer is 0.')
        ) : expansion ? (
          <>
            = <Frac top={expansion.top} bottom={expansion.bottom} />
            {kk < k && <span className="t-muted"> {t('(C(n, k) = C(n, n − k), so the shorter product is used)')}</span>}
          </>
        ) : kk === 0 ? (
          t('There is exactly one way to choose nothing (or everything).')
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
            {t(label)}: C({pn},{pk})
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
            <th>{t('Hand')}</th>
            <th>{t('Count')}</th>
            <th>{t('Probability')}</th>
            <th>{t('1 in')}</th>
            <th className="learn-how">{t('How it’s counted')}</th>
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
                <td>{p < 0.001 ? pctNum((p * 100).toPrecision(2)) : pct(p)}</td>
                <td>{fmt(Math.round(1 / p))}</td>
                <td className="learn-how">{getLang() === 'tr' ? (HOW_TR[type] ?? how) : how}</td>
              </tr>
            );
          })}
          <tr className="learn-total">
            <th scope="row">{t('Total')}</th>
            <td>{fmt(TOTAL_HANDS)}</td>
            <td>{pctNum('100')}</td>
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
      <div className="learn-widget-title">{t('Estimate vs exact')}</div>
      <label className="rule-slider">
        <span className="eq-label">{t('Outs: {n}', { n: selected })}</span>
        <input type="range" min={1} max={15} value={selected} onChange={(e) => setSelected(Number(e.target.value))} />
      </label>
      <p className="rule-summary">
        {getLang() === 'tr' ? (
          <>
            <strong className="t-chips">{selected}</strong> outla: turndan rivera <strong>{pct(exact1, 1)}</strong> (kural{' '}
            {pctNum(String(selected * 2))} der), floptan rivera <strong>{pct(exact2, 1)}</strong> (kural {pctNum(String(selected * 4))} der).
          </>
        ) : (
          <>
        With <strong className="t-chips">{selected}</strong> out{selected === 1 ? '' : 's'}: turn to river{' '}
        <strong>{pct(exact1, 1)}</strong> (rule says {selected * 2}%), flop to river <strong>{pct(exact2, 1)}</strong> (rule
        says {selected * 4}%).
          </>
        )}
      </p>
      <div className="table-scroll">
        <table className="lab-table rule-table">
          <thead>
            <tr>
              <th>{t('Outs')}</th>
              <th>
                {t('Turn → river')}
                <small>{t('exact, o / 46')}</small>
              </th>
              <th>
                × 2<small>{t('estimate')}</small>
              </th>
              <th>
                {t('Flop → river')}
                <small>{t('exact, 47 unseen')}</small>
              </th>
              <th>
                × 4<small>{t('estimate')}</small>
              </th>
              <th>
                {t('Error')}
                <small>{t('× 4 − exact')}</small>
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
                  <td className="t-muted">{pctNum(String(o * 2))}</td>
                  <td>{pct(two, 1)}</td>
                  <td className="t-muted">{pctNum(String(o * 4))}</td>
                  <td className={err > 0 ? 'err-over' : 'err-under'}>
                    {err > 0 ? '+' : '−'}
                    {getLang() === 'tr' ? Math.abs(err * 100).toFixed(1).replace('.', ',') : Math.abs(err * 100).toFixed(1)}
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
      <div className="learn-widget-title">{t('Call or fold?')}</div>
      <div className="ev-sliders">
        <label>
          <span className="eq-label">{t('Pot {n}', { n: pot })}</span>
          <input type="range" min={10} max={500} step={10} value={pot} onChange={(e) => setPot(Number(e.target.value))} />
        </label>
        <label>
          <span className="eq-label">{t('Call {n}', { n: call })}</span>
          <input type="range" min={0} max={300} step={5} value={call} onChange={(e) => setCall(Number(e.target.value))} />
        </label>
        <label>
          <span className="eq-label">{t('Equity {n}', { n: pctNum(String(equity)) })}</span>
          <input type="range" min={0} max={100} value={equity} onChange={(e) => setEquity(Number(e.target.value))} />
        </label>
      </div>
      <p className="ev-readout">
        {t('Break-even equity')} <strong className="t-money">{pct(need, 1)}</strong> · {t('EV of calling')}{' '}
        <strong className={ev < 0 ? 't-mult' : 't-chips'}>
          {ev >= 0 ? '+' : '−'}
          {Math.abs(ev).toFixed(1)}
        </strong>{' '}
        {t('chips')} → <strong className={ev < 0 ? 't-mult' : 't-chips'}>{ev > 0.05 ? t('call') : ev < -0.05 ? t('fold') : t('coin toss')}</strong>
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
      <div className="learn-widget-title">{t('Live demo: estimate the flush draw by simulation')}</div>
      <p className="mc-intro">
        {t(
          'Each trial deals a turn and river from 47 unseen cards, 9 of them hearts, and records whether at least one heart came. Watch the estimate wander, then settle inside the shrinking 95% band around the exact 34.97%.',
        )}
      </p>
      <div className="mc-controls">
        <button className="btn btn-teal btn-sm" onClick={() => setRunning((r) => !r)} disabled={sim.n >= SIM_CAP}>
          {active ? t('Pause') : sim.n ? t('Resume') : t('Run')}
        </button>
        <button className="btn btn-ghost btn-sm" onClick={() => add(100)} disabled={active || sim.n >= SIM_CAP}>
          +100
        </button>
        <button className="btn btn-ghost btn-sm" onClick={() => add(10_000)} disabled={active || sim.n >= SIM_CAP}>
          +10k
        </button>
        <button className="btn btn-crimson btn-sm" onClick={reset} disabled={!sim.n}>
          {t('Reset')}
        </button>
      </div>
      <dl className="mc-stats">
        <div>
          <dt>{t('Trials')}</dt>
          <dd>{fmt(sim.n)}</dd>
        </div>
        <div>
          <dt>{t('Estimate')}</dt>
          <dd className="t-chips">{sim.n ? pct(est) : '--'}</dd>
        </div>
        <div>
          <dt>{t('Exact')}</dt>
          <dd className="t-money">{pct(EXACT_FLUSH)}</dd>
        </div>
        <div>
          <dt>{t('Error')}</dt>
          <dd className={sim.n && Math.abs(est - EXACT_FLUSH) > 1.96 * se ? 't-mult' : ''}>
            {sim.n ? `${est >= EXACT_FLUSH ? '+' : '−'}${pctNum(Math.abs((est - EXACT_FLUSH) * 100).toFixed(2))}` : '--'}
          </dd>
        </div>
        <div>
          <dt>{t('95% band')}</dt>
          <dd>{sim.n ? `±${pctNum((1.96 * se * 100).toFixed(2))}` : '--'}</dd>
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
    <svg className="mc-chart" viewBox={`0 0 ${CHART_W} ${CHART_H}`} role="img" aria-label={t('Estimate converging to 34.97% as trials grow')}>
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

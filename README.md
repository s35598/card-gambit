# Card Gambit

**A neon roguelike poker deckbuilder that shows you the math behind every draw.**

Play poker hands to beat escalating score targets, stack **60** original Wild
Cards into absurd combos, rip open booster packs, and switch on the **Odds Lab**
to see exactly how likely your next draw is to improve and which discard is
worth the most points.

### ▶ [Play it in your browser](https://s35598.github.io/card-gambit/)

![Gameplay: a level 3 Flush lights up five Wild Cards for 13,696 points](docs/gameplay.gif)

<table>
  <tr>
    <td><img src="docs/menu.webp" alt="Main menu with the Card Gambit logo and a fan of illustrated Wild Cards" /></td>
    <td><img src="docs/round.webp" alt="A round in progress: five hearts selected, the Odds Lab panel open on the left" /></td>
  </tr>
  <tr>
    <td><img src="docs/scoring.webp" alt="Scoring breakdown: chips and mult counting up as Wild Cards trigger" /></td>
    <td><img src="docs/cleared.webp" alt="Blind cleared: rewards, unused hands and interest add up to the cash out" /></td>
  </tr>
  <tr>
    <td><img src="docs/equity-lab.webp" alt="Hold'em Equity Lab: flush draw against top pair on the flop" /></td>
    <td><img src="docs/probability-101.webp" alt="Probability 101 page explaining combinations" /></td>
  </tr>
</table>

<img src="docs/mobile.webp" alt="The game on a phone-sized screen" width="260" align="right" />

## How to play

1. **Pick a blind.** Each ante has a Small Blind, a Big Blind and a **Boss
   Blind** with a nasty rule. Beat all three to move on, and beat the Ante 8
   boss to win the run. You can then keep going in endless mode.
2. **Play poker hands.** You hold 8 cards from a shuffled 52-card deck. Select
   up to 5 and **play** them to score, or **discard** them to draw new ones.
   Hands and discards are limited each round (4 and 3 by default).
3. **Score = Chips × Mult.** The hand type sets the base chips and mult. Every
   card that is part of the hand adds its rank in chips (aces 11, faces 10).
   Wild Cards, card enhancements and hand levels add more on top.
4. **Cash out and shop.** Winning pays the blind reward, $1 per unused hand,
   and **interest** of $1 per $5 you hold (up to $5). Spend it on:
   - **Wild Cards**, which are permanent passive effects (common / uncommon /
     rare / legendary). You can hold 5 and sell them for half price. Their
     order matters for some of them.
   - **Playbooks**, which level up a hand type for more base chips and mult.
     They are weighted toward the hand types you play most this run.
   - **Booster packs** (Joker, Standard, Playbook, Enhancement Kit) in normal
     (1 of 3), jumbo (1 of 5) and mega (2 of 5) sizes, with a pack-rip
     animation and a pick screen.
   - **Ante Specials**: each ante features one highlighted rare Playbook or
     enhancement kit in the shop.
   - **Deck services**, which enhance cards (Etched, Charged, Crystal, Gilded,
     Prism, Iron), shred them out of your deck, or copy them.
5. Lose a blind and the run is over, but every run has a **seed**, so you can
   replay the exact same shuffle, shop and bosses, or share them with a friend.

**Controls:** click or tap cards to select them, and drag to reorder (some Wild
Cards care about order). The **Odds Lab** switch in the sidebar shows live
odds for whatever you have selected. Use **Speed** to make scoring faster.

<br clear="right" />

## Features

- **Complete roguelike loop:** 8 antes plus endless mode, 17 regular boss blinds
  plus The House (The Miser, The Blackout, The Taxman, The Monolith, The Static,
  **Depo Canavarı**, **Doktor**, **Ev Genci**, **Bingöl**, **Mega Depo Canavarı**,
  **JoJo** — Za Warudo freezes the first played card — **Beyefendi Köpek** — two
  hand cards face-down each hand — The Shade, The Contrarian …). Portrait bosses
  are data-driven (`assetKey` + intro/laugh/defeat clips).
- **Doom-style reaction faces:** a pixel player portrait in the HUD reacts to
  hands, burns, discards and bosses; portrait bosses show their own face packs
  on Blind Select, Boss Intro, and in the HUD.
- **60 original Wild Cards** across common / uncommon / rare / legendary
  rarities, with indie pixel portraits. Effects cover chips, mult, ×mult,
  economy, suit/rank/hand-type synergies, retriggers and scaling — from the
  Velvet Oracle and Ashen Phoenix to Felt Legend and Infinity Mirror.
- **Booster packs** in the shop: Joker, Standard playing-card, Playbook and
  Enhancement Kit packs (normal / jumbo / mega), with rarity-weighted contents
  and a pack-opening pick UI.
- **Playbook cards** have a real framed design (colour and icon per hand type,
  level badge) in the shop, packs, tray and tooltips. Shop/pack Playbooks lean
  toward your most-played hand type for the run.
- **Poker hand detection** from High Card to Royal Flush, plus hand levels,
  six card enhancements, deck thinning and copying.
- **Animated scoring:** cards deal into the hand and lift when selected, then
  fly to the play area. Every chip and mult bonus pops up on the card or Wild
  Card that caused it; counters roll up with a mult burst on big multipliers;
  the final total flies into the round score; and big hands shake the screen
  (honours *prefers-reduced-motion*). The whole sequence stays within about
  two seconds at 1×, with a **Speed** setting of 1× / 2× / 4×.
- **Odds Lab:** exact or Monte Carlo probabilities of improving to each hand
  type, plus the best discard by expected score (see below).
- **Hold'em Equity Lab:** 2–6 players, any known or random hole cards, and an
  optional board. It shows live equity from a Web Worker, outs, the rule of 2
  and 4 next to the exact odds, and pot odds with the EV of calling.
- **Probability 101:** an interactive explainer covering combinations, outs,
  the rule of 2 and 4, expected value, and why the numbers work out the way
  they do. It includes an nCr calculator and a live Monte Carlo convergence chart.
- **Seeded runs:** every random event (shuffles, shops, bosses, dice) comes
  from a seeded RNG stream, so the same seed always gives the same run.
- **Autosave:** runs resume after a reload. Personal records are saved too.
- **Achievements & Stats:** about twenty lifetime badges (first boss, Ante 8
  win, each portrait boss, 10k hand, royal / straight flush, five Wild Cards,
  ten packs, endless depth, clean boss clear, fat stacks, …) plus persistent
  stats — runs, wins, best hand, highest ante, bosses beaten, favourite hand
  type, money earned, Wild Cards discovered. Unlocks toast in the corner with
  a short SFX and never block play. Open **Achievements** from the main menu,
  top nav, or the in-run **Badges** sidebar link. Stored in localStorage next
  to records (`card-gambit:achievements:v1`).
- **Boss Intro cinematic:** reaching a boss blind opens a full-screen intro
  before the round — vignette, red pulse, scanline flicker, short screen shake,
  portrait or FX clip (Depo / Doktor / Ev Genci / Bingöl / Mega Depo packs),
  letter-by-letter name slam with thud SFX, then ante / rule / target. A
  procedural boss-intro stinger (drone, riser, heartbeat, hit) ducks under the
  name reveal and crossfades into that boss’s own music theme when you hit
  **Fight · Savaş** (Enter / Space / click after ~1.5s). Speed and
  *prefers-reduced-motion* are respected. The House gets an extra-dramatic
  variant.
- **Procedural chiptune music:** original Web Audio loops (menu, play, a
  generic boss cue, plus distinct per-boss themes) built from square, triangle
  and pulse oscillators plus a noise drum channel. A lookahead sequencer keeps
  timing drift-free. Scenes crossfade (menu → play → boss theme); after the
  blind, music crossfades back to play/shop. The shop reuses the play track
  with a low-pass filter. Each boss entry can set a `musicTheme` id (The Static,
  Depo / Mega Depo, Doktor, Ev Genci, Bingöl, JoJo, Beyefendi Köpek, …); bosses
  without one use the generic boss loop. Themes differ in tempo, mode, rhythm
  and synth voice mix, stay loopable, and share the same master volume / mute
  settings. Music starts only after your first click, pauses when the tab is
  hidden, and has its own mute + volume slider (default ~35%) next to SFX in
  the sound panel — both persist in localStorage. No audio files and no
  copyrighted melodies.
- **Effects and sound:** Wild Cards burst with a particle ring when they
  trigger, and big hands or beaten blinds rain chips across the table.
  Destroyed or sold cards burn away in pixel flames, fitted to the card. When
  a run is lost, a chip stack collapses behind the summary and its scattered
  chips stay put. Playbooks rise with a teal arrow and ring when they level a
  hand, and shop purchases pop three gold coins (the overlay fades out at the
  end so they don't linger). The clips are screen-blended so their black
  background disappears, and they never block input. Gameplay SFX are soft retro chiptune
  sounds (narrow pulse, triangle and LFSR noise voices, frame-stepped volume,
  a gentle low-pass, short echo and limiter) from `src/audio/chiptune.ts`, with
  rising pitch across scoring cards and per-sound cooldowns. Any sound can be
  replaced by dropping a file named after its slot into `src/sfx/` (see
  `src/sfx/README.md`). Defaults: SFX ~70%, music ~35%. Mute/volume persist
  separately; nothing plays before your first click. With
  *prefers-reduced-motion* the clips and heavy motion are skipped.
- **Retro casino style:** CRT glow, pixel fonts, SVG/CSS card faces, hover
  tilt on playing cards and Wild Cards, snappy button press feedback,
  drag-to-reorder, and pixel cards and chips drifting behind the menu
  (a tiny low-resolution canvas). The layout works on phones and desktops.

## How the odds are computed

All odds code is plain TypeScript in [`src/core`](src/core) with unit tests,
and it runs in Web Workers so the UI never stutters.

### Odds Lab: "what can this discard draw?"

When you select cards to discard, the lab asks: *if I throw these away and
refill to a full hand, what is the best hand I'll be holding?*
([`drawOdds`](src/core/odds.ts))

- **Exact when feasible.** Discarding *k* cards with *n* unseen cards left
  gives C(n, k) equally likely refills. Discarding 3 from a fresh deck is
  C(44, 3) = 13,244 refills, and discarding 5 is C(44, 5) = 1,086,008. Up to
  400,000 refills are enumerated exhaustively. A fast evaluator over rank/suit
  arrays classifies each one in well under a microsecond.
- **Monte Carlo otherwise.** 60,000 random refills are drawn with a partial
  Fisher–Yates shuffle, which puts the standard error at about ±0.2 percentage
  points. The panel always says which method it used.
- The result is shown as *P(at least this hand type)* for each type. Wild Cards
  that change the rules, such as Corner Cutter's 4-card flushes and straights,
  are taken into account.

### Odds Lab: "what should I discard?"

Probabilities alone don't answer this question, because a 9% Flush can be worth
less than a sure Pair once your hand levels and Wild Cards are counted. So the
lab compares discards by **expected score**
([`suggestDiscards`](src/core/odds.ts)):

1. Shuffle the remaining deck 200 times.
2. For each of the 218 ways to discard 1–5 of your 8 cards, refill the hand
   from the top of each shuffle and score the best play with the **real
   scoring engine**, including Wild Cards, enhancements, levels and boss rules.
3. Average the scores to get an EV, and count how often each option would
   clear the blind.

Every candidate is judged against the *same* shuffles. This is called common
random numbers, and it cancels most of the luck when comparing two options.
The panel then compares the best discard's EV with the score of playing your
best hand right now.

### Hold'em equity

([`holdem.ts`](src/core/holdem.ts), [`equity.worker.ts`](src/workers/equity.worker.ts))

- Hands are ranked with a 7-card evaluator that packs category and kickers
  into a single comparable number.
- If every hole card is known and there are at most 50,000 possible runouts,
  equity is **exact**. That covers every flop and turn, for example 990
  turn-and-river pairs on the flop. Otherwise the worker runs **Monte Carlo** in
  batches of 20,000 and streams progress, so the numbers visibly converge.
- Ties split the pot, so equity = P(win) + P(tie) / number of players tied.
- Outs are found by trying every possible next card. The page shows exact
  next-card and by-the-river odds next to the rule-of-2-and-4 estimate, and
  pot odds compare the equity you need, call / (pot + call), with what you have.

### How we know it's right

- The evaluators are tested **exhaustively on all 2,598,960 five-card hands**
  and must reproduce the textbook frequencies exactly (for example 1,098,240
  pairs and 4 royal flushes).
- The odds tests check known results: a 9-out flush draw hits 34.97% of the time
  by the river, Monte Carlo agrees with exact enumeration, and Monte Carlo
  lands within one point of the exact AA vs KK preflop equity of 81.26%
  (enumerated over all 1,712,304 boards).
- The game engine tests cover determinism (same seed, same run), boss rules,
  the shop, booster pack odds, Playbook weighting by most-played hand, Wild
  Card effects (including the expansion set) and a greedy bot that plays full
  runs.

## Architecture

```mermaid
flowchart LR
  subgraph core["src/core: framework-free TypeScript (unit tested)"]
    rng["rng.ts<br/>seeded mulberry32 streams"]
    cards["cards.ts · hands.ts<br/>deck, hand types, levels"]
    eval["evaluator.ts<br/>hand detection, fast 5/7-card ranks"]
    scoring["scoring.ts<br/>chips × mult event pipeline"]
    wilds["wildcards.ts<br/>60 Wild Card hooks"]
    blinds["blinds.ts · shop.ts · packs.ts<br/>antes, bosses, packs, shop stock"]
    game["game.ts<br/>immutable state transitions"]
    odds["odds.ts<br/>draw odds, discard EV"]
    holdem["holdem.ts<br/>equity, outs, pot odds"]
  end

  subgraph workers["Web Workers"]
    ow["odds.worker.ts"]
    ew["equity.worker.ts"]
  end

  subgraph ui["React UI (src/game, src/pages, src/ui)"]
    gp["GamePage<br/>table, scoring animation, shop"]
    lab["OddsLab panel"]
    hp["Equity Lab page"]
    lp["Probability 101 page"]
    ap["Achievements & Stats page"]
  end

  rng --> blinds & game & odds
  cards --> eval --> scoring
  wilds --> scoring --> game
  blinds --> game
  eval --> odds & holdem
  scoring --> odds
  game --> gp
  odds --> ow --> lab
  holdem --> ew --> hp
  holdem --> lp
  gp --> save[("localStorage<br/>save · records · settings · achievements")]
  gp --> ach["achievements.ts<br/>unlocks + lifetime stats"]
  ach --> ap
  gp --> sfx["WebAudio sfx<br/>synth + samples"]
  gp --> bgm["WebAudio music<br/>procedural chiptune"]
  gp --> fx["FX layer<br/>screen-blended clips"]
  fxfiles["public/fx<br/>webm/mp4 + ogg/m4a"] --> fx & sfx
  art["public/art<br/>WebP + PNG, index.json"] --> gp & hp
```

- **The engine is pure.** Each action (`playHand`, `discardCards`, `buyItem`,
  …) takes a `GameState` and returns a new one, so it is easy to test, save and
  replay. Scoring returns a list of events (chips, mult, ×mult and money, each
  with a running total), and the UI animates that list step by step.
- **Every random event uses a separate seeded stream**, for example
  `streamRng(seed, 'shop', ante, blind, rerolls)`. Rerolling or skipping a shop
  doesn't shift the next shuffle, so a seed reproduces the run even when two
  players make different choices.
- **The art is optional and keyed by filename.** [`public/art`](public/art)
  holds the illustrations. A build step converts them to WebP (lossless for
  pixel art) and writes an index with content hashes, and any missing image
  falls back to an SVG/CSS placeholder. A whole art set can be swapped by
  overwriting files under the same names. See
  [`public/art/README.md`](public/art/README.md) for the filenames and
  [`public/fx/README.md`](public/fx/README.md) for the effects.
- **Effects never sit in the game tree.** Fixed layers on `<body>` play
  every clip. If a clip lived inside the table, the table's screen-shake
  transform would isolate its blend and show a black box. The game-over
  summary is portalled to `<body>` too, with its dim split from its dialog,
  so the collapsing chips can sit between them.

## Development

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # Vitest unit tests (core + audio sequencer/settings)
npm run lint       # ESLint
npm run typecheck  # tsc -b
npm run build      # optimise art, typecheck, build to dist/
```

The stack is TypeScript, React 19 and Vite, with Vitest, ESLint and
[@dnd-kit](https://dndkit.com/) for drag and drop. GitHub Actions runs lint,
typecheck, tests and build on every push and pull request
([`ci.yml`](.github/workflows/ci.yml)). Every push to `main` is deployed to
GitHub Pages ([`deploy.yml`](.github/workflows/deploy.yml)) with the Vite
base path set to `/<repo-name>/`.

## Credits

Made by Eren Can Kilic. Card Gambit is inspired
by the roguelike deckbuilder genre. All names, card text and artwork are
original. Fonts: [Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P)
and [VT323](https://fonts.google.com/specimen/VT323) (SIL Open Font License).

Licensed under the [MIT License](LICENSE).

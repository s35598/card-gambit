import { t } from '../i18n/lang';
import { ENHANCEMENT_INFO, rankLabel, type Card, type Enhancement } from './cards';
import { HAND_INFO, HAND_TYPES, type HandType } from './hands';
import { streamRng, type Rng } from './rng';
import { mostPlayedHand } from './shopOdds';
import { rollTarot, tarotConsumable, tarotOf, type TarotId } from './tarot';
import { wildSlotsUsed } from './editions';
import type { GameState, WildId } from './types';
import { WILDS, WILD_LIST, type Rarity } from './wildcards';

/**
 * Casino events: short random scenes between blinds. One always follows a
 * beaten boss (new ante); after other blinds there is a small chance. Each
 * event offers two or three choices; two of them run a mini game (bar fight,
 * street race) whose result the UI reports back.
 *
 * Rewards scale with the ante. Losing hurts as much as winning pays, and a
 * loss can push you into debt (negative money), so events are real gambles,
 * not a free economy.
 */

export type EventId =
  | 'stranger_bet'
  | 'police_raid'
  | 'lucky_table'
  | 'bar_fight'
  | 'street_race'
  | 'drunk_tycoon'
  | 'card_sharp'
  | 'bartender'
  | 'cup_game'
  | 'russian_roulette'
  | 'coin_duel'
  | 'sakir'
  | 'job_application';

export type EventChoiceId =
  | 'accept'
  | 'decline'
  | 'run'
  | 'bribe'
  | 'hide'
  | 'extra_hand'
  | 'cash'
  | 'fight'
  | 'leave'
  | 'race'
  | 'watch'
  | 'take'
  | 'ignore'
  | 'deal'
  | 'level'
  | 'tip'
  | 'cups'
  | 'pull'
  | 'pass'
  | 'heads'
  | 'tails'
  | 'refuse'
  | 'buy'
  | 'shoo'
  | 'apply'
  | 'post'
  | 'close_tab';

export type MiniGame = 'fight' | 'race' | 'cups' | 'roulette';

export interface EventChoiceDef {
  id: EventChoiceId;
  label: string;
  text: string;
  /** Money needed to pick this choice (0 = free). */
  cost?: number;
  minigame?: MiniGame;
  /** Chance the choice backfires (0..1); mini games are skill instead. */
  risk?: number;
  /** Badge shown instead of the risk (e.g. the cup game's "Easy money!"). */
  badge?: string;
}

export interface EventDef {
  id: EventId;
  title: string;
  /** Scene text when the event opens. */
  text: string;
  glyph: string;
}

export interface EventResult {
  choice: EventChoiceId;
  /** Money change (already applied). */
  money: number;
  /** Outcome text for the result panel. */
  text: string;
  good: boolean;
  /** Russian roulette lost: closing the panel ends the run. */
  fatal?: boolean;
}

export interface ActiveEvent {
  id: EventId;
  /** Set once a choice was made; the panel then shows it until dismissed. */
  result?: EventResult | null;
}

/** Applied to the next blind's round, then cleared. */
export interface BlindMods {
  hands?: number;
  discards?: number;
}

export const EVENT_IDS: readonly EventId[] = [
  'stranger_bet',
  'police_raid',
  'lucky_table',
  'bar_fight',
  'street_race',
  'drunk_tycoon',
  'card_sharp',
  'bartender',
  'cup_game',
  'russian_roulette',
  'coin_duel',
  'sakir',
  'job_application',
];

/** Chance of an event after a Small or Big Blind (always one after a boss). */
export const EVENT_CHANCE = 0.2;

export const EVENTS: Record<EventId, EventDef> = {
  stranger_bet: {
    id: 'stranger_bet',
    title: 'A Stranger’s Bet',
    text: 'A man in a velvet suit flips a gold coin across his knuckles. "Heads I pay, tails you do. Double or nothing, friend?"',
    glyph: '◎',
  },
  police_raid: {
    id: 'police_raid',
    title: 'Police Raid!',
    text: 'Sirens. Flashlights through the smoke. Somebody yells "COPS!" and every table empties at once.',
    glyph: '🚨',
  },
  lucky_table: {
    id: 'lucky_table',
    title: 'The Lucky Table',
    text: 'One table in the corner hums. The felt is warm, the dealer smiles, and the chips seem to stack themselves.',
    glyph: '✦',
  },
  bar_fight: {
    id: 'bar_fight',
    title: 'Bar Fight',
    text: 'A big guy says you bumped his drink. You did not. He cracks his knuckles anyway. The crowd starts chanting.',
    glyph: '✊',
  },
  street_race: {
    id: 'street_race',
    title: 'Street Race',
    text: 'Out back, four souped-up cars rev under a flickering sign. Bets are open. Pick a car before the flag drops.',
    glyph: '⚑',
  },
  drunk_tycoon: {
    id: 'drunk_tycoon',
    title: 'The Drunk Tycoon',
    text: 'A rich old man stumbles into you, laughing. "You look lucky, kid! Here, take something!" His wallet is wide open.',
    glyph: '$',
  },
  card_sharp: {
    id: 'card_sharp',
    title: 'The Card Sharp',
    text: 'A quiet man with a thick mustache shuffles one-handed. "For a little cash I can make one of your cards… special. Nobody will notice."',
    glyph: '♠',
  },
  bartender: {
    id: 'bartender',
    title: 'On the House',
    text: 'The bartender slides a glass over. "Saw your last hand. Nice. This one is on me — or I can share a trick."',
    glyph: '🍸',
  },
  cup_game: {
    id: 'cup_game',
    title: 'Kobayashi’s Cups',
    text: 'In the alley behind the casino, a grinning man with a towering pompadour slaps three red cups on a folding table. "Ball goes under, cups go round, you point, you win! Kobayashi never lies!"',
    glyph: '◉',
  },
  russian_roulette: {
    id: 'russian_roulette',
    title: 'Süleyman Çakır’s Table',
    text: 'A back room. Smoke, a lamp, prayer beads clicking. Süleyman Çakır puts a revolver and a golden Joker on the felt. "One bullet, six chambers. You walk out with this card… or you do not walk out."',
    glyph: '☠',
  },
  coin_duel: {
    id: 'coin_duel',
    title: 'Call It',
    text: 'A man with a bad haircut and dead eyes sits down across from you. Anton Chigar. He flips a coin, catches it, covers it. "Everything you ever bet led you to this table. Now one more bet. Heads or tails?"',
    glyph: '◐',
  },
  sakir: {
    id: 'sakir',
    title: 'Şakir’s Offer',
    text: 'Şakir slides up, chewing a wafer, hat over one eye. "Psst. I am selling my mom for two wafers. Want her? No? Then for $10 I sell you a card. Maybe it is great. Maybe it is garbage. Şakir does not know either."',
    glyph: '🐶',
  },
  job_application: {
    id: 'job_application',
    title: 'LinkedOut: New Job Alert!',
    text: 'Your phone buzzes mid-game. "Victor Graves Casino is hiring! You appear in 3 searches this week. Easy Apply?" Somewhere, a recruiter is typing "Hi dear".',
    glyph: '💼',
  },
};

/** Şakir's price, every ante. */
export const SAKIR_PRICE = 10;

/**
 * Chance each choice backfires. Even the "safe" ways out can go wrong, so
 * every event is a small gamble.
 */
export const CHOICE_RISK: Partial<Record<EventChoiceId, number>> = {
  accept: 0.5,
  decline: 0.15,
  run: 0.35,
  bribe: 0.15,
  hide: 0.2,
  extra_hand: 0.25,
  cash: 0.2,
  leave: 0.25,
  watch: 0.15,
  take: 0.15,
  ignore: 0.1,
  deal: 0.2,
  level: 0.2,
  tip: 0.15,
  pull: 0.5,
  heads: 0.5,
  tails: 0.5,
  refuse: 0.5,
  buy: 0.4,
  shoo: 0.15,
  apply: 0.55,
  post: 0.5,
  close_tab: 0.1,
};

/** Money scale for rewards and penalties at this ante. */
export function eventScale(ante: number): number {
  return 2 + Math.max(1, ante);
}

export const RACE_CARS = [
  { id: 'red', name: 'Red Comet' },
  { id: 'blue', name: 'Blue Rocket' },
  { id: 'green', name: 'Green Turtle' },
  { id: 'yellow', name: 'Yellow Cab' },
] as const;

/** Every car has the same chance; the winner pays this much back (stake included). */
export const RACE_PAYS = 3.5;
/** The race is split into legs; each car's speed is re-rolled every leg. */
export const RACE_LEG_SECONDS = 0.5;
export const RACE_LEGS = 40;
/** Distance a car covers in one leg at speed 1 (the track is 1 long): ~10 s races. */
const RACE_LEG_DISTANCE = 0.05;

/** Fight: what the mini game reports. */
export interface FightInput {
  won: boolean;
}

/** Cup game: the cup you pointed at (it does not matter). */
export interface CupsInput {
  cup: number;
}

/** Race: picked car (index into RACE_CARS). */
export interface RaceInput {
  car: number;
}

function eventRng(state: GameState, ...parts: (string | number)[]): Rng {
  return streamRng(state.seed, 'event', state.ante, state.blindIndex, state.endless ? 1 : 0, ...parts);
}

/** Stake for the stranger's coin flip and the race. */
export function eventStake(state: GameState): number {
  return Math.max(0, Math.min(state.money, eventScale(state.ante)));
}

export function bribeCost(ante: number): number {
  return 1 + Math.max(1, ante);
}

export function sharpCost(ante: number): number {
  return 3 + Math.floor(Math.max(1, ante) / 2);
}

/** The hand the bartender's trick levels up. */
export function bartenderHand(state: GameState): HandType {
  return mostPlayedHand(state.stats.typeCounts) ?? HAND_TYPES[1] ?? 'pair';
}

export function eventChoices(state: GameState, id: EventId): EventChoiceDef[] {
  return baseChoices(state, id).map((c) =>
    (c.minigame && c.minigame !== 'roulette') || CHOICE_RISK[c.id] == null ? c : { ...c, risk: CHOICE_RISK[c.id] },
  );
}

function baseChoices(state: GameState, id: EventId): EventChoiceDef[] {
  const s = eventScale(state.ante);
  const stake = eventStake(state);
  switch (id) {
    case 'stranger_bet':
      return [
        { id: 'accept', label: t('Flip for ${n}', { n: stake }), text: t('50/50: win ${n} or lose ${n}.', { n: stake }), cost: Math.max(1, stake) },
        { id: 'decline', label: t('Walk away'), text: t('Keep your money. His bodyguard might not like it.') },
      ];
    case 'police_raid':
      return [
        { id: 'run', label: t('Run for it'), text: t('If they catch you, a ${n} fine.', { n: s }) },
        { id: 'bribe', label: t('Bribe ${n}', { n: bribeCost(state.ante) }), text: t('Pay and walk out. Unless the cop is honest.'), cost: bribeCost(state.ante) },
        { id: 'hide', label: t('Hide under a table'), text: t('-1 hand next blind. If they find you, a ${n} fine instead.', { n: s }) },
      ];
    case 'lucky_table':
      return [
        { id: 'extra_hand', label: t('Sit down'), text: t('[k:+1 hand] next blind. If the table is rigged, -1 discard.') },
        { id: 'cash', label: t('Cash a chip'), text: t('Take ${n} now. Unless the chip is fake.', { n: s - 1 }) },
      ];
    case 'bar_fight':
      return [
        { id: 'fight', label: t('Fight!'), text: t('Win: ${n}. Lose: ${k} and a discard next blind.', { n: s + 1, k: 2 }), minigame: 'fight' },
        { id: 'leave', label: t('Back off'), text: t('Slip out the side door. He might throw a bottle.') },
      ];
    case 'street_race':
      return [
        { id: 'race', label: t('Bet ${n} on a car', { n: stake }), text: t('Four cars, same odds. The winner pays ×{n}.', { n: RACE_PAYS }), cost: Math.max(1, stake), minigame: 'race' },
        { id: 'watch', label: t('Just watch'), text: t('Free show. Watch your pockets.') },
      ];
    case 'drunk_tycoon':
      return [
        { id: 'take', label: t('Take a gift'), text: t('Could be a Tarot, could be cash. He is very drunk.') },
        { id: 'ignore', label: t('Help him to a cab'), text: t('Do the decent thing. He is very drunk, though.') },
      ];
    case 'card_sharp':
      return [
        { id: 'deal', label: t('Deal ${n}', { n: sharpCost(state.ante) }), text: t('A random card in your deck gets enhanced. Risky.'), cost: sharpCost(state.ante) },
        { id: 'decline', label: t('No thanks'), text: t('Keep your deck honest. He does not like a no.') },
      ];
    case 'bartender': {
      const hand = bartenderHand(state);
      return [
        { id: 'level', label: t('Learn the trick'), text: t('Level up {hand} by 1. The drink is strong, though.', { hand: HAND_INFO[hand].name }) },
        { id: 'tip', label: t('Take the drink'), text: t('He tips you ${n}. Or hands you the tab.', { n: 3 }) },
      ];
    }
    case 'cup_game':
      return [
        {
          id: 'cups',
          label: t('Bet ${n}', { n: stake }),
          text: t('Find the ball under the cups and he pays double. How hard can it be?'),
          cost: Math.max(1, stake),
          minigame: 'cups',
          badge: t('Easy money!'),
        },
        { id: 'decline', label: t('Walk away'), text: t('Something about that smile. He does not like people who just watch.') },
      ];
    case 'russian_roulette':
      return [
        {
          id: 'pull',
          label: t('Pull the trigger'),
          text: t('Survive: a [k:Legendary Joker] (a free slot if you have none). Lose: [m:your run ends].'),
          minigame: 'roulette',
        },
        { id: 'pass', label: t('Stand up and leave'), text: t('He respects a man who knows when to fold. No risk.') },
      ];
    case 'coin_duel': {
      const bet = coinDuelStake(state);
      return [
        { id: 'heads', label: t('Heads'), text: t('Call it right: +${n}. Wrong: -${k}.', { n: Math.max(bet, s), k: bet }) },
        { id: 'tails', label: t('Tails'), text: t('Call it right: +${n}. Wrong: -${k}.', { n: Math.max(bet, s), k: bet }) },
        { id: 'refuse', label: t('I will not call it'), text: t('He does not accept that. He calls it for you, and a Joker is on the line.') },
      ];
    }
    case 'sakir':
      return [
        { id: 'buy', label: t('Pay ${n}', { n: SAKIR_PRICE }), text: t('A random card: a Joker, a Tarot… or a wafer wrapper.'), cost: SAKIR_PRICE },
        { id: 'shoo', label: t('Neither your mom nor your card'), text: t('Şakir gets offended easily.') },
      ];
    case 'job_application':
      return [
        { id: 'apply', label: t('Easy Apply'), text: t('Could be a salary. Could be an unpaid internship. Could be "we went with other candidates".') },
        { id: 'post', label: t('Post a motivational story'), text: t('"I lost everything at the casino. Here is what it taught me about B2B sales."') },
        { id: 'close_tab', label: t('Close the app'), text: t('Back to the game. Mind your thumb, though.') },
      ];
  }
}

/** Anton Chigar's coin: what is at stake when you call it. */
export function coinDuelStake(state: GameState): number {
  return Math.max(0, Math.min(state.money, 2 * eventScale(state.ante)));
}

/** Where the coin landed (same for a seed and blind, whatever you call). */
export function coinDuelSide(state: GameState): 'heads' | 'tails' {
  return eventRng(state, 'coin_duel', 'coin').chance(0.5) ? 'heads' : 'tails';
}

/** Legendary first, then rare, that the player does not own yet. */
function pickPrizeWild(state: GameState, rng: Rng): WildId | null {
  const owned = new Set(state.wilds.map((w) => w.id));
  for (const rarity of ['legendary', 'rare'] as const) {
    const pool = WILD_LIST.filter((w) => w.rarity === rarity && !owned.has(w.id));
    if (pool.length) return rng.pick(pool).id;
  }
  return null;
}

function giveWild(state: GameState, id: WildId, forceFit: boolean): boolean {
  const full = wildSlotsUsed(state.wilds) >= MAX_EVENT_WILDS;
  if (full && !forceFit) return false;
  state.wilds.push({ uid: `w${state.nextUid++}`, id, counter: 0, ...(full ? { edition: 'negative' as const } : {}) });
  return true;
}

/** Must match MAX_WILDS in game.ts (kept here to avoid an import cycle). */
const MAX_EVENT_WILDS = 5;

/** Picks the event for this blind change, or null. Mutates nothing. */
export function rollEvent(state: GameState, afterBoss: boolean): EventId | null {
  const rng = eventRng(state, 'roll');
  if (!afterBoss && !rng.chance(EVENT_CHANCE)) return null;
  const seen = new Set(state.eventsSeen ?? []);
  let pool = EVENT_IDS.filter((id) => !seen.has(id));
  if (pool.length === 0) pool = [...EVENT_IDS];
  return rng.pick(pool);
}

export function eventChoiceBlock(state: GameState, choice: EventChoiceId): string | null {
  const ev = state.event;
  if (!ev || ev.result) return t('No event right now.');
  const def = eventChoices(state, ev.id).find((c) => c.id === choice);
  if (!def) return t('That is not an option.');
  if (def.cost && state.money < def.cost) return t('You need ${n}.', { n: def.cost });
  return null;
}

const ENHANCEMENTS: Enhancement[] = ['etched', 'charged', 'crystal', 'gilded', 'prism', 'iron'];

/**
 * Applies a choice to an already cloned state (mutates it) and returns the
 * result. `input` carries the mini game outcome for fights and races.
 */
export function applyEventChoice(state: GameState, choice: EventChoiceId, input?: FightInput | RaceInput | CupsInput, maxConsumables = 2): EventResult {
  const ev = state.event!;
  const s = eventScale(state.ante);
  const rng = eventRng(state, ev.id, choice);
  const backfires = rng.chance(CHOICE_RISK[choice] ?? 0);
  const mods: BlindMods = { ...(state.nextBlindMods ?? {}) };
  let money = 0;
  let text = '';
  let good = true;
  let fatal = false;

  // Losses are not capped at what you have: they can put you in debt.
  const pay = (n: number) => {
    state.money += n;
    money += n;
    return n;
  };
  /** Penalty for a "safe" choice that went wrong: half the ante's scale. */
  const smallFine = Math.ceil(s / 2);

  switch (choice) {
    case 'accept': {
      const stake = eventStake(state);
      if (!backfires) {
        pay(stake);
        text = t('Heads! He tips his hat and pays ${n}.', { n: stake });
      } else {
        pay(-stake);
        text = t('Tails. He pockets your ${n} with a wink.', { n: stake });
        good = false;
      }
      break;
    }
    case 'run':
      if (!backfires) text = t('You vault the bar and vanish into the alley. Clean getaway!');
      else {
        const fine = -pay(-s);
        text = t('A cop grabs your collar. Fine: ${n}.', { n: fine });
        good = false;
      }
      break;
    case 'bribe': {
      const cost = bribeCost(state.ante);
      pay(-cost);
      if (!backfires) text = t('The sergeant pockets ${n} and holds the door for you.', { n: cost });
      else {
        mods.hands = (mods.hands ?? 0) - 1;
        text = t('An honest cop! He takes the ${n} as evidence and writes you up: -1 hand next blind.', { n: cost });
      }
      good = false;
      break;
    }
    case 'hide':
      if (!backfires) {
        mods.hands = (mods.hands ?? 0) - 1;
        text = t('Dusty, cramped, but safe. You lose a hand next blind.');
      } else {
        const fine = -pay(-s);
        text = fine ? t('A flashlight finds you under the table. Fine: ${n}.', { n: fine }) : t('A flashlight finds you, but your pockets are empty. They let you go.');
      }
      good = false;
      break;
    case 'extra_hand':
      if (!backfires) text = t('The dealer winks. [k:+1 hand] next blind.');
      else {
        mods.discards = (mods.discards ?? 0) - 1;
        text = t('The table was rigged! The dealer takes a cut: -1 discard next blind.');
        good = false;
      }
      if (!backfires) mods.hands = (mods.hands ?? 0) + 1;
      break;
    case 'cash':
      if (!backfires) {
        pay(s - 1);
        text = t('You cash a warm chip for ${n}.', { n: s - 1 });
      } else {
        const lost = -pay(-(s - 1));
        text = lost ? t('The chip is fake! The cashier fines you ${n}.', { n: lost }) : t('The chip is fake! The cashier tears it up.');
        good = false;
      }
      break;
    case 'fight': {
      const won = !!(input as FightInput | undefined)?.won;
      if (won) {
        pay(s + 1);
        text = t('He hits the floor! The crowd tosses you ${n}.', { n: s + 1 });
      } else {
        const lost = -pay(-(s + 1));
        mods.discards = (mods.discards ?? 0) - 1;
        text = lost ? t('Lights out. You wake up ${n} lighter, with a sore hand: -1 discard next blind.', { n: lost }) : t('Lights out. You wake up with a sore hand: -1 discard next blind.');
        good = false;
      }
      break;
    }
    case 'race': {
      const r = input as RaceInput | undefined;
      const car = Math.max(0, Math.min(RACE_CARS.length - 1, Math.floor(r?.car ?? 0)));
      const stake = eventStake(state);
      const order = raceFinish(state);
      const name = t(RACE_CARS[car].name);
      if (order[0] === car) {
        const win = Math.floor(stake * (RACE_PAYS - 1));
        pay(win);
        text = t('{car} takes the flag! You win ${n}.', { car: name, n: win });
      } else {
        pay(-stake);
        text = t('{winner} wins. {car} comes in #{place}. -${n}.', {
          winner: t(RACE_CARS[order[0]].name),
          car: name,
          place: order.indexOf(car) + 1,
          n: stake,
        });
        good = false;
      }
      break;
    }
    case 'take': {
      if (backfires) {
        const lost = -pay(-s);
        text = lost ? t('Wait… that was YOUR wallet he was waving. -${n}.', { n: lost }) : t('He pats your empty pockets and laughs. Nothing lost.');
        good = lost === 0;
      } else if (rng.chance(0.55) && state.consumables.length < maxConsumables) {
        const id: TarotId = rollTarot(rng);
        state.consumables.push(tarotConsumable(id));
        text = t('He presses a card into your hand: {name}!', { name: tarotOf(tarotConsumable(id))!.name });
      } else {
        pay(s);
        text = t('He stuffs ${n} into your pocket and wanders off singing.', { n: s });
      }
      break;
    }
    case 'deal': {
      const cost = sharpCost(state.ante);
      pay(-cost);
      if (backfires) {
        text = t('Security spots him. He bolts — with your ${n}.', { n: cost });
        good = false;
      } else {
        const plain = state.deck.filter((c) => !c.enhancement);
        const pool = plain.length ? plain : state.deck;
        const card = rng.pick(pool);
        const enh = rng.pick(ENHANCEMENTS);
        card.enhancement = enh;
        text = t('Done. Your {card} is now [k:{enh}].', { card: cardLabel(card), enh: ENHANCEMENT_INFO[enh].name });
      }
      break;
    }
    case 'level': {
      const hand = bartenderHand(state);
      if (!backfires) {
        state.handLevels[hand] += 1;
        text = t('{hand} is now Lv.{n}.', { hand: HAND_INFO[hand].name, n: state.handLevels[hand] });
      } else {
        mods.discards = (mods.discards ?? 0) - 1;
        text = t('That drink was STRONG. You forget the trick and wake up groggy: -1 discard next blind.');
        good = false;
      }
      break;
    }
    case 'tip':
      if (!backfires) {
        pay(3);
        text = t('Smooth. He slips you ${n} under the glass.', { n: 3 });
      } else {
        const lost = -pay(-3);
        text = lost ? t('"On the house" meant YOUR house. You pay the tab: -${n}.', { n: lost }) : t('He hands you the tab, sees your empty wallet and sighs.');
        good = false;
      }
      break;
    case 'decline':
      if (!backfires) text = t('You keep your head down and move on.');
      else if (state.event!.id === 'cup_game') {
        const lost = -pay(-smallFine);
        text = lost
          ? t('"Watching is not free, friend!" Kobayashi charges you ${n} for the show.', { n: lost })
          : t('"Watching is not free!" Kobayashi checks your pockets, finds nothing and sighs.');
        good = false;
      } else if (state.event!.id === 'card_sharp') {
        const enhanced = state.deck.filter((c) => c.enhancement);
        if (enhanced.length) {
          const card = rng.pick(enhanced);
          card.enhancement = undefined;
          text = t('He sulks, then swaps your {card} for a plain copy when you look away.', { card: cardLabel(card) });
        } else {
          const lost = -pay(-smallFine);
          text = lost ? t('He sulks and lifts ${n} from your stack.', { n: lost }) : t('He sulks, but you have nothing worth taking.');
        }
        good = false;
      } else {
        const lost = -pay(-smallFine);
        text = lost ? t('His bodyguard "bumps" you on the way out. -${n}.', { n: lost }) : t('His bodyguard bumps you on the way out. Rude, but free.');
        good = false;
      }
      break;
    case 'leave':
      if (!backfires) text = t('You slip out the side door. Nobody follows.');
      else {
        const lost = -pay(-smallFine);
        text = lost ? t('A bottle hits you on the way out. Doctor’s bill: ${n}.', { n: lost }) : t('A bottle whizzes past your ear. Close one.');
        good = false;
      }
      break;
    case 'watch':
      if (!backfires) text = t('Tires smoke, engines scream. What a show.');
      else {
        const lost = -pay(-smallFine);
        text = lost ? t('Great race. Someone in the crowd lifts ${n} from your pocket.', { n: lost }) : t('A pickpocket tries your pocket, finds nothing.');
        good = false;
      }
      break;
    case 'ignore':
      if (!backfires) text = t('He hugs you and falls asleep in the cab. Good karma.');
      else {
        const lost = -pay(-smallFine);
        text = lost ? t('He throws up on your shoes in the cab. Cleaning: ${n}.', { n: lost }) : t('He throws up on your shoes. Gross, but free.');
        good = false;
      }
      break;
    case 'cups': {
      // The joke: Kobayashi always wins. Whatever cup you point at is empty.
      const stake = eventStake(state);
      pay(-stake);
      text = t('Empty. He lifts the other two: empty too. The ball was in his palm the whole time. "Bad luck, friend!" -${n}.', { n: stake });
      good = false;
      break;
    }
    case 'pull': {
      if (!backfires) {
        const prize = pickPrizeWild(state, rng);
        if (prize && giveWild(state, prize, true)) {
          text = t('Click. Empty chamber. Süleyman Çakır nods slowly and slides the golden card over: {name}!', { name: WILDS[prize].name });
        } else {
          pay(4 * s);
          text = t('Click. Empty chamber. "You already own everything worth having." He pays you ${n} instead.', { n: 4 * s });
        }
      } else {
        const phoenix = state.wilds.find((w) => w.id === 'ashen_phoenix');
        if (phoenix) {
          state.wilds = state.wilds.filter((w) => w !== phoenix);
          state.phoenixSaves += 1;
          text = t('BANG! …and you wake up. The Ashen Phoenix burned to ash in your place.');
        } else {
          text = t('BANG! Süleyman Çakır puts the revolver down and counts his beads. Your run ends here.');
          fatal = true;
        }
        good = false;
      }
      break;
    }
    case 'pass':
      text = t('"Smart man." He goes back to his prayer beads. You walk out with everything you came in with.');
      break;
    case 'heads':
    case 'tails': {
      const side = coinDuelSide(state);
      const bet = coinDuelStake(state);
      const sideName = side === 'heads' ? t('Heads') : t('Tails');
      if (side === choice) {
        const win = pay(Math.max(bet, s));
        text = t('{side}. He looks at the coin for a long time. "You won. It was not you who won." +${n}.', { side: sideName, n: win });
      } else {
        const lost = -pay(-Math.max(bet, s));
        text = lost
          ? t('{side}. "The coin did not choose you." He takes ${n} without a word.', { side: sideName, n: lost })
          : t('{side}. "You have nothing left for the coin to take." He leaves the table.', { side: sideName });
        good = false;
      }
      break;
    }
    case 'refuse': {
      if (!backfires) {
        text = t('He looks at you for a long time, then pockets the coin. "Not today, then." He is gone.');
      } else if (state.wilds.length) {
        const lost = rng.pick(state.wilds);
        state.wilds = state.wilds.filter((w) => w !== lost);
        text = t('"You had to call it." He flips anyway, looks, and tears up your {name}.', { name: WILDS[lost.id].name });
        good = false;
      } else {
        const lost = -pay(-s);
        text = lost ? t('"You had to call it." He flips anyway and takes ${n}.', { n: lost }) : t('"You had to call it." He flips, looks at your empty hands, and leaves.');
        good = false;
      }
      break;
    }
    case 'buy': {
      pay(-SAKIR_PRICE);
      if (backfires) {
        text = rng.chance(0.5)
          ? t('Şakir hands you a card. It is a wafer wrapper. With his mom’s phone number on it.')
          : t('It is a photo of Şakir. Signed. "Very rare," he says, and runs off with your ${n}.', { n: SAKIR_PRICE });
        good = false;
        break;
      }
      const roll = rng.next();
      if (roll < 0.4) {
        if (state.consumables.length < maxConsumables) {
          const id: TarotId = rollTarot(rng);
          state.consumables.push(tarotConsumable(id));
          text = t('Şakir pulls a card out of his hat: {name}! Still a bit sticky.', { name: tarotOf(tarotConsumable(id))!.name });
        } else {
          pay(6);
          text = t('He has a Tarot, but your hands are full. He gives you ${n} back and keeps the wafer.', { n: 6 });
        }
        break;
      }
      const rarity: Rarity = roll < 0.75 ? (rng.chance(0.5) ? 'common' : 'uncommon') : roll < 0.95 ? 'rare' : 'legendary';
      const owned = new Set(state.wilds.map((w) => w.id));
      const pool = WILD_LIST.filter((w) => w.rarity === rarity && !owned.has(w.id));
      const def = pool.length ? rng.pick(pool) : null;
      if (def && giveWild(state, def.id, false)) {
        text =
          rarity === 'legendary' || rarity === 'rare'
            ? t('Şakir does not know what he just sold you: {name}! He is already chewing the wafer.', { name: def.name })
            : t('Şakir hands over a slightly chewed Joker: {name}.', { name: def.name });
      } else {
        pay(6);
        text = t('He has a Joker, but you have no room. He gives you ${n} back and keeps the wafer.', { n: 6 });
      }
      break;
    }
    case 'shoo':
      if (!backfires) text = t('"Your loss! She makes great dolma!" Şakir wanders off to the next table.');
      else {
        const lost = -pay(-smallFine);
        text = lost ? t('Şakir is offended. He "accidentally" eats ${n} of your chips.', { n: lost }) : t('Şakir is offended and sneezes on your cards. Gross, but free.');
        good = false;
      }
      break;
    case 'apply':
      if (!backfires) {
        if (rng.chance(0.55)) {
          const pay1 = pay(s + 2);
          text = t('Hired as Senior Chip Stacker! First (and last) paycheck: ${n}.', { n: pay1 });
        } else {
          mods.hands = (mods.hands ?? 0) + 1;
          text = t('Unpaid internship! They pay in "experience": [k:+1 hand] next blind.');
        }
      } else if (rng.chance(0.5)) {
        text = t('"Thank you for your interest. We decided to move forward with other candidates." Sent 4 seconds after you applied.');
        good = false;
      } else {
        const lost = -pay(-(s + 2));
        text = lost
          ? t('"To see who viewed your profile, try Premium!" You tapped it by accident. -${n}.', { n: lost })
          : t('"Try Premium!" Your card is declined. Even the app feels sorry for you.');
        good = false;
      }
      break;
    case 'post':
      if (!backfires) {
        const won = pay(s);
        text = t('It goes viral! 12,000 reactions, 300 "Agree!" comments and a sponsor who sends ${n}.', { n: won });
      } else {
        const lost = -pay(-s);
        text = t('3 likes: your mom, a bot and Şakir. You pay a "personal branding coach" ${n} to delete it.', { n: lost });
        good = false;
      }
      break;
    case 'close_tab':
      if (!backfires) text = t('You put the phone away. Notifications: 99+. Peace: priceless.');
      else {
        const lost = -pay(-smallFine);
        text = lost
          ? t('Your thumb hit "Open to Work". The whole casino saw it. You tip the dealer ${n} out of shame.', { n: lost })
          : t('Your thumb hit "Open to Work". The whole casino saw it.');
        good = false;
      }
      break;
  }

  if (mods.hands || mods.discards) state.nextBlindMods = mods;
  state.stats.eventsSeen = (state.stats.eventsSeen ?? 0) + 1;
  return fatal ? { choice, money, text, good, fatal } : { choice, money, text, good };
}

function cardLabel(card: Card): string {
  const suits: Record<string, string> = { S: '♠', H: '♥', D: '♦', C: '♣' };
  return `${rankLabel(card.rank)}${suits[card.suit] ?? card.suit}`;
}

/**
 * Each car's speed for every leg of the race (same for a seed and blind).
 * Speeds swing a lot from leg to leg, so the lead changes and the result
 * stays a surprise; all cars are drawn the same way, so each wins 1 in 4.
 */
export function raceSpeeds(state: GameState): number[][] {
  const rng = eventRng(state, 'race');
  return RACE_CARS.map(() => Array.from({ length: RACE_LEGS }, () => 0.45 + rng.next() * 1.1));
}

/** Distance covered (0..1) by a car after `seconds`. */
export function racePosition(speeds: readonly number[], seconds: number): number {
  let dist = 0;
  let t = seconds;
  for (const v of speeds) {
    const leg = Math.min(t, RACE_LEG_SECONDS);
    dist += (v * RACE_LEG_DISTANCE * leg) / RACE_LEG_SECONDS;
    t -= leg;
    if (t <= 0 || dist >= 1) break;
  }
  return Math.min(1, dist);
}

/** Seconds until a car crosses the line. */
export function raceFinishTime(speeds: readonly number[]): number {
  let dist = 0;
  let time = 0;
  for (const v of speeds) {
    const d = v * RACE_LEG_DISTANCE;
    if (dist + d >= 1) return time + ((1 - dist) / d) * RACE_LEG_SECONDS;
    dist += d;
    time += RACE_LEG_SECONDS;
  }
  return time + ((1 - dist) / RACE_LEG_DISTANCE) * RACE_LEG_SECONDS;
}

/** Finish order (car indices), winner first. */
export function raceFinish(state: GameState): number[] {
  const times = raceSpeeds(state).map(raceFinishTime);
  return times.map((tm, i) => ({ tm, i })).sort((a, z) => a.tm - z.tm).map((x) => x.i);
}

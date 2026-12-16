import type { DiceBet, SideGameId, SideGameOutcome } from '../core/sideGames';
import type { EventResult } from '../core/events';
import { EventPanel, type ChooseEvent } from './EventPanel';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { t } from '../i18n/lang';
import { scoreLabel } from '../i18n/terms';
import { syncGameMusic } from '../audio/MusicController';
import { sfx } from '../audio/sfx';
import { preloadArt, ART_PATHS } from '../art/art';
import { shouldBossLaugh, tickBossLaughCooldown } from '../fx/bossCinematic';
import { CARD_BURN_FIT, playFx, prefersReducedMotion, preloadFx, stopFx, type FxName } from '../fx/fx';
import type { Card } from '../core/cards';
import { evaluateHand } from '../core/evaluator';
import { BOSSES, type BlindInfo } from '../core/blinds';
import {
  buyItem,
  cashOut,
  continueEndless,
  currentBlind,
  discardBlockReason,
  discardCards,
  GameError,
  handCards,
  isShortHands,
  leaveShop,
  moveWild,
  newGame,
  playBlockReason,
  playHand,
  reorderHand,
  rerollShop,
  chooseEvent,
  dismissEvent,
  playSideGame,
  sellConsumable,
  sellWild,
  sortHand,
  startRound,
  applyConsumable,
  pickFromPack,
  skipBlind,
  skipPack,
  type PlayReport,
} from '../core/game';
import { HAND_INFO, handBase, type HandType } from '../core/hands';
import { randomSeed } from '../core/rng';
import { TAGS } from '../core/tags';
import type { GameState, ScoreEvent, ScoreResult } from '../core/types';
import { WILD_LIST } from '../core/wildcards';
import { BossIntroScreen } from './BossIntroScreen';
import { BossSpeech, type BossLine } from './BossSpeech';
import { bossDialogue, pickBanter, pickDefeat, pickHurt, pickLastHand } from './bossDialogue';
import { dialogueMemory } from './dialogueMemory';
import { BlindSelect, CashoutScreen, EndScreen } from './screens';
import { HandArea } from './HandArea';
import { OddsLab } from './OddsLab';
import { PlayArea } from './PlayArea';
import { ScoreFly } from './ScoreFly';
import {
  ACHIEVEMENT_BY_ID,
  loadAchievements,
  trackProgress,
  type AchievementId,
} from './achievements';
import { clearGame, loadGame, loadSettings, recordRun, saveGame, saveSettings, takePendingSeed, type Settings } from './save';
import { Shop } from './Shop';
import { Sidebar } from './Sidebar';
import { useFaceMood } from './useFaceMood';
import { useToasts } from './useToasts';
import { WildTray, type TrayGhost } from './WildTray';
import { DeckView, RunInfo } from './Modals';
import { trackSeen } from './collection';
import { TutorialCoach } from './TutorialCoach';
import { advanceTutorial, currentTutorialStep, loadTutorial, saveTutorial, skipTutorial, syncTutorial, type TutorialProgress } from './tutorial';
import '../styles/game.css';
import '../styles/achievements.css';
import '../styles/tutorial.css';
import '../styles/tags.css';

/** Whole scoring sequence budget at 1× (ms). Speed 2×/4× divides waits. */
const SCORING_BUDGET_MS = 2000;
const SCORING_INTRO_MS = 220;
const SCORING_FINALE_MS = 380;

export interface ScoringAnim {
  played: Card[];
  result: ScoreResult;
  step: number;
  chips: number;
  mult: number;
  activeId: string | null;
  popup: { id: string; label: string; kind: ScoreEvent['kind']; key: number } | null;
  total: number | null;
  shattered: string[];
  /** True when mult just jumped hard — triggers a bigger sidebar pop. */
  multPop: boolean;
}

function initialState(): GameState {
  const pending = takePendingSeed();
  if (pending) {
    const s = newGame(pending.seed, pending.deck, pending.difficulty);
    saveGame(s);
    return s;
  }
  const saved = loadGame();
  if (saved) return saved;
  const s = newGame(randomSeed());
  saveGame(s);
  return s;
}

/** A single hand scoring at least this share of the blind counts as a big hand. */
const BIG_HAND_SHARE = 0.5;
/** How long a burned tray card keeps its slot, so neighbors don't slide under the flames. */
const BURN_GHOST_MS = 2200;

/** A hand worth this share of the target makes the player brag and the boss flinch. */
const BOSS_HURT_SHARE = 0.35;
const BOSS_HURTS_PER_ROUND = 2;

const sleep = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

/**
 * Burns away cards that are about to leave the screen; call it before the
 * state change removes their elements. Plays the sound once for the batch and
 * returns whether it played.
 */
function burnCards(targets: { key: string; el: Element | null }[], gain = 1): boolean {
  let sound: boolean | null = null;
  for (const { key, el } of targets) {
    if (!el) continue;
    const played = playFx('card-burn', el, { key: `burn-${key}`, fit: CARD_BURN_FIT, gain: sound === null ? gain : 0 });
    sound ??= played;
  }
  return sound ?? false;
}

const wildEl = (uid: string) => document.querySelector(`[data-wild-uid="${uid}"] .wc`);

export default function GamePage() {
  const [state, setState] = useState<GameState>(initialState);
  const [selected, setSelected] = useState<string[]>([]);
  const [anim, setAnim] = useState<ScoringAnim | null>(null);
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [shake, setShake] = useState<'' | 'shake' | 'shake-hard'>('');
  const [modal, setModal] = useState<'deck' | 'info' | null>(null);
  const [wildBump, setWildBump] = useState<Record<string, number>>({});
  const [ghosts, setGhosts] = useState<TrayGhost[]>([]);
  const { toasts, achievements: achToasts, push, pushAchievement, dismissAchievement } = useToasts();
  const alive = useRef(true);
  /** Hands remaining before a portrait-boss laugh may fire again (0 = allowed). */
  const bossLaughCooldown = useRef(0);
  /** Taunts said this blind, so repeated jabs pick different lines. */
  const bossTaunts = useRef(0);
  /** Strong-hand exchanges this boss round (capped so they stay special). */
  const bossHurts = useRef(0);
  /** The boss already piled on about the player's last hand this round. */
  const bossLastHand = useRef(false);
  const [bossLine, setBossLine] = useState<BossLine | null>(null);
  const clearBossLine = useCallback(() => setBossLine(null), []);
  const busy = anim !== null;

  const [flyScore, setFlyScore] = useState<{ amount: number; token: number } | null>(null);
  /** Full-screen boss cinematic before startRound; null when idle. */
  const [bossIntro, setBossIntro] = useState<BlindInfo | null>(null);
  const faceCtx = useMemo(
    () => ({
      bossActive: !!state.round?.blind.boss && state.phase === 'round',
      handsLeft: state.round?.handsLeft ?? 4,
    }),
    [state.phase, state.round?.blind.boss, state.round?.handsLeft],
  );
  const { playerMood, bossMood, react: reactFace, resetFaces } = useFaceMood(faceCtx);

  useEffect(() => {
    alive.current = true;
    const faceMoods = ['menacing', 'laughing', 'angry', 'defeated'] as const;
    const portraitBosses = Object.values(BOSSES).filter((b) => b.hasPortrait);
    const portraitKeys = [...new Set(portraitBosses.map((b) => b.assetKey ?? 'boss'))];
    const fullKeys = [
      ...new Set(portraitBosses.filter((b) => b.fullPortrait).map((b) => b.assetKey ?? 'boss')),
    ];
    preloadArt([
      ART_PATHS.cardBack,
      ...WILD_LIST.map((w) => ART_PATHS.wildcard(w.art)),
      ...(['neutral', 'happy', 'ecstatic', 'sad', 'angry', 'nervous', 'shocked'] as const).map((m) => ART_PATHS.face(m)),
      ...portraitKeys.flatMap((key) => faceMoods.map((m) => ART_PATHS.bossFace(m, key))),
      ...fullKeys.flatMap((key) => faceMoods.map((m) => ART_PATHS.bossFace(m, key, true))),
    ]);
    preloadFx();
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    syncGameMusic(state);
    trackSeen(state);
  }, [state]);

  const [tutorial, setTutorial] = useState<TutorialProgress>(() => {
    const { stats } = loadAchievements();
    return syncTutorial(loadTutorial(stats.runsPlayed > 0 || stats.handsPlayed > 0), state.phase);
  });
  useEffect(() => saveTutorial(tutorial), [tutorial]);
  const [tutorialPhase, setTutorialPhase] = useState(state.phase);
  if (tutorialPhase !== state.phase) {
    // Adjust during render (React's pattern for state derived from props).
    setTutorialPhase(state.phase);
    setTutorial(syncTutorial(tutorial, state.phase));
  }

  const commit = useCallback((next: GameState) => {
    setState(next);
    saveGame(next);
  }, []);

  const addGhosts = (added: TrayGhost[]) => {
    if (added.length === 0 || prefersReducedMotion()) return;
    setGhosts((cur) => [...cur, ...added]);
    window.setTimeout(() => setGhosts((cur) => cur.filter((g) => !added.includes(g))), BURN_GHOST_MS);
  };

  const updateSettings = (patch: Partial<Settings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    saveSettings(next);
  };

  const guard = (fn: () => void) => {
    try {
      fn();
    } catch (e) {
      if (e instanceof GameError) {
        sfx.error();
        push(e.message, 'error');
      } else {
        throw e;
      }
    }
  };

  const notifyUnlocks = useCallback(
    (ids: AchievementId[]) => {
      for (const id of ids) {
        const def = ACHIEVEMENT_BY_ID[id];
        if (!def) continue;
        // Lead-in lets the hand / win jingle finish first, so the unlock is heard.
        pushAchievement(def, () => sfx.achievement(), 700);
      }
    },
    [pushAchievement],
  );

  const hand = useMemo(() => handCards(state), [state]);

  const toggleSelect = (id: string) => {
    if (busy || state.phase !== 'round') return;
    setSelected((sel) => {
      if (sel.includes(id)) {
        sfx.deselect();
        return sel.filter((x) => x !== id);
      }
      if (sel.length >= 5) {
        sfx.error();
        return sel;
      }
      sfx.select();
      return [...sel, id];
    });
  };

  const runScoring = async (report: PlayReport, played: Card[]) => {
    const speed = settings.speed;
    const reduced = prefersReducedMotion();
    const { result } = report;
    const wait = (ms: number) => sleep(reduced ? Math.min(ms, 40) : ms / speed);
    const n = Math.max(1, result.events.length);
    const eventBudget = Math.max(200, SCORING_BUDGET_MS - SCORING_INTRO_MS - SCORING_FINALE_MS);
    const perEvent = Math.max(45, Math.min(110, eventBudget / n));
    let a: ScoringAnim = {
      played,
      result,
      step: -1,
      chips: result.baseChips,
      mult: result.baseMult,
      activeId: null,
      popup: null,
      total: null,
      shattered: [],
      multPop: false,
    };
    setAnim(a);
    sfx.play();
    await wait(SCORING_INTRO_MS);
    let chipStep = 0;
    let multStep = 0;
    for (let i = 0; i < result.events.length; i++) {
      if (!alive.current) return;
      const ev = result.events[i];
      const id = ev.source.type === 'card' ? ev.source.id : ev.source.type === 'wild' ? ev.source.uid : 'hand';
      if (ev.source.type === 'wild') {
        const uid = ev.source.uid;
        setWildBump((b) => ({ ...b, [uid]: (b[uid] ?? 0) + 1 }));
        playFx('joker-trigger', document.querySelector(`[data-wild-uid="${uid}"]`), {
          key: `wild-${uid}`,
          scale: 2.4,
          gain: 0.5,
        });
      }
      const multJump = ev.mult > a.mult && (ev.kind === 'mult' || ev.kind === 'xmult');
      const bigMult = multJump && (ev.kind === 'xmult' || ev.mult >= a.mult * 1.5 || ev.mult - a.mult >= 8);
      a = {
        ...a,
        step: i,
        chips: ev.chips,
        mult: ev.mult,
        activeId: id,
        popup: { id, label: scoreLabel(ev.label), kind: ev.kind, key: i },
        shattered: ev.kind === 'shatter' ? [...a.shattered, id] : a.shattered,
        multPop: bigMult,
      };
      setAnim(a);
      if (ev.kind === 'chips') sfx.chips(chipStep++);
      else if (ev.kind === 'mult') sfx.mult(multStep++);
      else if (ev.kind === 'xmult') sfx.xmult();
      else if (ev.kind === 'money') sfx.money();
      else if (ev.kind === 'shatter') {
        burnCards([{ key: id, el: document.querySelector(`.play-slot [data-card-id="${id}"]`) }], 0);
        sfx.shatter();
      } else if (ev.kind === 'retrigger') sfx.click();
      else if (ev.kind === 'debuffed') sfx.error();
      await wait(perEvent);
    }
    if (!alive.current) return;
    a = { ...a, activeId: null, popup: null, total: result.total, multPop: false };
    setAnim(a);
    setFlyScore({ amount: result.total, token: Date.now() });
    const target = state.round?.blind.target ?? 1;
    const bigWin =
      (report.outcome === 'won' || result.total >= target * BIG_HAND_SHARE) &&
      playFx('big-win', null, { viewport: true, scale: 0.9, maxSize: 640 });
    if (!bigWin) sfx.total();
    if (!reduced) {
      if (result.total >= target) setShake('shake-hard');
      else if (result.total >= target * 0.35) setShake('shake');
      window.setTimeout(() => setShake(''), 650 / speed);
    }
    if (report.outcome === 'lost') {
      reactFace({ type: 'blind_lost' });
    } else {
      reactFace({
        type: 'hand_scored',
        total: result.total,
        target,
        mult: result.mult,
        baseMult: result.baseMult,
        clearedBlind: report.outcome === 'won',
      });
    }

    const bossId = state.round?.blind.boss;
    const bossDef = bossId ? BOSSES[bossId] : null;
    const talks = !!bossDialogue(bossId);
    if (bossId && bossDef && (bossDef.laughClip || bossDef.defeatClip || talks)) {
      if (report.outcome === 'won') {
        if (bossDef.laughClip) stopFx(bossDef.laughClip);
        if (bossDef.defeatClip) playFx(bossDef.defeatClip as FxName, null, { viewport: true, scale: 0.9, maxSize: 640 });
        const turns = pickDefeat(bossId, state.seed, state.ante, dialogueMemory);
        if (turns.length) setBossLine({ boss: bossId, turns, mood: 'defeated', playerMood: 'ecstatic', token: Date.now() });
      } else if (report.outcome !== 'lost') {
        const laughTick = tickBossLaughCooldown(
          bossLaughCooldown.current,
          shouldBossLaugh({ outcome: report.outcome, total: result.total, target }),
        );
        bossLaughCooldown.current = laughTick.next;
        if (laughTick.play) {
          if (bossDef.laughClip) {
            playFx(bossDef.laughClip as FxName, null, {
              viewport: true,
              scale: 0.85,
              maxSize: 560,
              loop: true,
              skippable: true,
              durationMs: 5000,
            });
          }
          const turns = pickBanter(bossId, state.seed, state.ante, bossTaunts.current++, dialogueMemory);
          if (turns.length) setBossLine({ boss: bossId, turns, mood: 'laughing', playerMood: 'angry', token: Date.now() });
        } else if (talks && target > 0 && result.total / target >= BOSS_HURT_SHARE && bossHurts.current < BOSS_HURTS_PER_ROUND) {
          const turns = pickHurt(bossId, state.seed, state.ante, bossHurts.current++, dialogueMemory);
          if (turns.length) setBossLine({ boss: bossId, turns, mood: 'shocked', playerMood: 'ecstatic', token: Date.now() });
        } else if (talks && !bossLastHand.current && report.state.round?.handsLeft === 1) {
          // Down to the final hand: the boss smells blood, the player stands firm.
          bossLastHand.current = true;
          const turns = pickLastHand(bossId, state.seed, state.ante, dialogueMemory);
          if (turns.length) setBossLine({ boss: bossId, turns, mood: 'smug', playerMood: 'nervous', token: Date.now() });
        }
      } else if (bossDef.laughClip) {
        // The boss ends the run: laugh over the summary (its line is on the end screen).
        playFx(bossDef.laughClip as FxName, null, {
          viewport: true,
          scale: 0.85,
          maxSize: 560,
          loop: true,
          skippable: true,
          durationMs: 5000,
        });
      }
    }

    await wait(SCORING_FINALE_MS);
    if (!alive.current) return;
    const burned = state.wilds.filter((w) => !report.state.wilds.some((x) => x.uid === w.uid));
    if (burned.length) {
      burnCards(burned.map((w) => ({ key: w.uid, el: wildEl(w.uid) })));
      addGhosts(burned.map((inst) => ({ key: inst.uid, index: state.wilds.indexOf(inst), kind: 'wild', inst })));
      if (report.outcome !== 'won') reactFace({ type: 'burn' });
    }
    setAnim(null);
    setState(report.state);
    notifyUnlocks(
      trackProgress({
        type: 'hand',
        before: state,
        after: report.state,
        result: report.result,
        outcome: report.outcome,
      }),
    );
    if (report.spectral) push(t('The Spectral Dealer gives you that hand back!'), 'good');
    if (report.outcome === 'won' && !bigWin) sfx.win();
    else if (report.outcome === 'saved') {
      sfx.levelUp();
      push(report.state.notice ?? t('Saved!'), 'good');
    } else if (report.outcome === 'lost') {
      recordRun(report.state, false);
      notifyUnlocks(trackProgress({ type: 'run_end', state: report.state, won: false }));
    }
  };

  const play = () => {
    if (busy) return;
    const reason = playBlockReason(state, selected);
    if (reason) {
      sfx.error();
      push(reason, 'error');
      return;
    }
    guard(() => {
      const report = playHand(state, selected);
      const set = new Set(selected);
      const played = hand.filter((c) => set.has(c.id));
      saveGame(report.state);
      setSelected([]);
      void runScoring(report, played);
    });
  };

  const discard = () => {
    if (busy) return;
    const reason = discardBlockReason(state, selected);
    if (reason) {
      sfx.error();
      push(reason, 'error');
      return;
    }
    guard(() => {
      commit(discardCards(state, selected));
      setSelected([]);
      sfx.discard();
      reactFace({ type: 'discard' });
    });
  };

  const selectIds = (ids: string[]) => {
    if (busy) return;
    setSelected(ids.slice(0, 5));
    sfx.select();
  };

  const onReorder = (order: string[]) => commit(reorderHand(state, order));
  const onSort = (by: 'rank' | 'suit') => {
    sfx.click();
    commit(sortHand(state, by));
  };

  /** Begin the round. Boss FX clips are handled by BossIntroScreen — do not replay them here. */
  const start = () =>
    guard(() => {
      const next = startRound(state);
      commit(next);
      setSelected([]);
      sfx.shuffle();
      next.round!.hand.forEach((_, i) => sfx.deal(i));
      if (next.round!.blind.boss) {
        bossLaughCooldown.current = 0;
        bossTaunts.current = 0;
        bossHurts.current = 0;
        bossLastHand.current = false;
        reactFace({ type: 'boss_intro' });
      } else {
        resetFaces();
      }
    });

  /** Play button: boss blinds open the intro cinematic first. */
  const requestStart = () => {
    if (busy || bossIntro) return;
    const blind = currentBlind(state);
    if (blind.boss) {
      setBossIntro(blind);
      return;
    }
    start();
  };

  const skip = () =>
    guard(() => {
      if (busy || bossIntro) return;
      const report = skipBlind(state);
      commit(report.state);
      sfx.skip();
      push(report.message, 'good');
    });

  const onChooseEvent: ChooseEvent = (choice, input) => {
    let result: EventResult | null = null;
    guard(() => {
      const report = chooseEvent(state, choice, input);
      commit(report.state);
      result = report.result;
    });
    return result;
  };

  const onCloseEvent = () =>
    guard(() => {
      const next = dismissEvent(state);
      commit(next);
      if (next.phase === 'game_over') {
        recordRun(next, false);
        notifyUnlocks(trackProgress({ type: 'run_end', state: next, won: false }));
      }
    });

  const finishBossIntro = () => {
    if (!bossIntro) return;
    setBossIntro(null);
    start();
  };

  const doCashOut = () =>
    guard(() => {
      const before = state;
      const next = cashOut(state);
      commit(next);
      sfx.money();
      announceShopTags(before, next);
      notifyUnlocks(trackProgress({ type: 'cashout', before, after: next }));
      if (next.phase === 'victory') {
        sfx.win();
        recordRun(next, true);
        notifyUnlocks(trackProgress({ type: 'run_end', state: next, won: true }));
      }
    });

  /** Toast each skip tag that just paid out into the shop. */
  const announceShopTags = (before: GameState, after: GameState) => {
    const was = before.tags ?? [];
    const left = [...(after.tags ?? [])];
    for (const id of was) {
      const at = left.indexOf(id);
      if (at >= 0) left.splice(at, 1);
      else push(t('{name} used!', { name: TAGS[id].name }), 'good');
    }
  };

  const newRun = (seed?: string) => {
    clearGame();
    const next = newGame(seed ?? randomSeed(), state.startDeck ?? 'standard', state.difficulty ?? 'normal');
    commit(next);
    setSelected([]);
    setAnim(null);
    resetFaces();
    sfx.click();
  };

  const onUseConsumable = (index: number) =>
    guard(() => {
      if (busy) return;
      const el = document.querySelector(`[data-consumable-index="${index}"]`);
      const report = applyConsumable(state, index, selected);
      if (report.destroyed.length) {
        burnCards(report.destroyed.map((id) => ({ key: id, el: document.querySelector(`.hand-area [data-card-id="${id}"]`) })));
      }
      commit(report.state);
      if (report.tarot) {
        if (report.tarot.maxCards > 0) setSelected([]);
        playFx('level-up', el, { scale: 2.2, maxSize: 360, gain: 0 });
        sfx.tarot();
        push(report.message, 'good');
        return;
      }
      const type = report.type!;
      if (!playFx('level-up', el, { scale: 2.2, maxSize: 360 })) sfx.levelUp();
      push(t('{hand} leveled up to Lv.{n}!', { hand: HAND_INFO[type].name, n: report.state.handLevels[type] }), 'good');
    });

  const shopActions = {
    buy: (index: number, cardIds?: string[]) =>
      guard(() => {
        const before = state;
        const next = buyItem(state, index, cardIds);
        const item = state.shop?.items[index];
        if (item?.kind === 'service' && item.id === 'shredder' && cardIds) {
          burnCards(cardIds.map((id) => ({ key: id, el: document.querySelector(`.deck-picker [data-card-id="${id}"]`) })));
        }
        const el = document.querySelector(`.shop-grid [data-shop-index="${index}"]`);
        commit(next);
        notifyUnlocks(trackProgress({ type: 'shop', before, after: next }));
        if (!playFx('shop-buy', el, { scale: 0.85, maxSize: 420 })) sfx.buy();
      }),
    playSide: (game: SideGameId, stake: number, bet?: DiceBet): SideGameOutcome | null => {
      let outcome: SideGameOutcome | null = null;
      guard(() => {
        const before = state;
        const report = playSideGame(state, game, stake, bet);
        commit(report.state);
        outcome = report.outcome;
        notifyUnlocks(trackProgress({ type: 'shop', before, after: report.state }));
      });
      return outcome;
    },
    reroll: () =>
      guard(() => {
        commit(rerollShop(state));
        sfx.reroll();
      }),
    leave: () =>
      guard(() => {
        const before = state;
        const next = leaveShop(state);
        commit(next);
        if (next.ante > before.ante) {
          notifyUnlocks(trackProgress({ type: 'ante_reached', state: next }));
        }
        sfx.click();
      }),
    pickPack: (optionIndex: number) =>
      guard(() => {
        const before = state;
        const next = pickFromPack(state, optionIndex);
        commit(next);
        notifyUnlocks(trackProgress({ type: 'shop', before, after: next }));
        sfx.packPick();
      }),
    skipPack: () =>
      guard(() => {
        commit(skipPack(state));
        sfx.click();
      }),
  };

  const onSellWild = (uid: string) =>
    guard(() => {
      const next = sellWild(state, uid);
      const index = state.wilds.findIndex((w) => w.uid === uid);
      if (!burnCards([{ key: uid, el: wildEl(uid) }])) sfx.sell();
      addGhosts([{ key: uid, index, kind: 'wild', inst: state.wilds[index] }]);
      commit(next);
    });
  const onSellConsumable = (index: number) =>
    guard(() => {
      const next = sellConsumable(state, index);
      const key = `playbook-${Date.now()}`;
      if (!burnCards([{ key, el: document.querySelector(`[data-consumable-index="${index}"]`) }])) sfx.sell();
      addGhosts([{ key, index, kind: 'playbook', id: state.consumables[index] }]);
      commit(next);
    });
  const onMoveWild = (from: number, to: number) => commit(moveWild(state, from, to));

  const preview = useMemo(() => {
    if (anim) {
      return {
        type: anim.result.handType as HandType,
        level: anim.result.handLevel,
        chips: anim.chips,
        mult: anim.mult,
        total: anim.total,
      };
    }
    if (state.phase !== 'round' || selected.length === 0) return null;
    const set = new Set(selected);
    const cards = hand.filter((c) => set.has(c.id));
    const type = evaluateHand(cards, { shortHands: isShortHands(state) }).type;
    const level = state.handLevels[type];
    const base = handBase(type, level);
    return { type, level, chips: base.chips, mult: base.mult, total: null };
  }, [anim, state, selected, hand]);

  const playedIds = useMemo(() => new Set(anim?.played.map((c) => c.id) ?? []), [anim]);
  const visibleHand = anim ? hand.filter((c) => !playedIds.has(c.id)) : hand;
  const isOver = state.phase === 'game_over' || state.phase === 'victory';
  const tutorialStep = currentTutorialStep(tutorial, state.phase);

  return (
    <div className={`game phase-${state.phase} ${shake}`}>
      <Sidebar
        state={state}
        preview={preview}
        speed={settings.speed}
        multPop={anim?.multPop ?? false}
        playerMood={playerMood}
        bossMood={bossMood}
        onSpeed={(speed) => updateSettings({ speed })}
        onDeck={() => setModal('deck')}
        onInfo={() => setModal('info')}
        onNewRun={() => newRun()}
        busy={busy}
      />
      {state.phase === 'round' && (
        <OddsLab
          state={state}
          selected={selected}
          enabled={settings.oddsLab}
          busy={busy}
          onToggle={() => updateSettings({ oddsLab: !settings.oddsLab })}
          onSelect={selectIds}
        />
      )}

      <section className="table">
        <WildTray
          state={state}
          bumps={wildBump}
          ghosts={ghosts}
          popup={anim?.popup ?? null}
          canSell={state.phase === 'shop'}
          busy={busy}
          selected={state.phase === 'round' ? selected : []}
          onSellWild={onSellWild}
          onMoveWild={onMoveWild}
          onUseConsumable={onUseConsumable}
          onSellConsumable={onSellConsumable}
        />

        {state.phase === 'blind_select' && <BlindSelect state={state} onStart={requestStart} onSkip={skip} />}
        {state.phase === 'blind_select' && state.event && <EventPanel state={state} onChoose={onChooseEvent} onClose={onCloseEvent} />}
        {state.phase === 'cashout' && <CashoutScreen state={state} onCashOut={doCashOut} />}
        {state.phase === 'shop' && <Shop state={state} actions={{ ...shopActions, sellWild: onSellWild, sellConsumable: onSellConsumable }} />}
        {(state.phase === 'round' || (isOver && state.round)) && (
          <>
            <PlayArea state={state} anim={anim} />
            <HandArea
              state={state}
              cards={visibleHand}
              selected={selected}
              busy={busy || isOver}
              popup={anim?.popup ?? null}
              onToggle={toggleSelect}
              onReorder={onReorder}
              onSort={onSort}
              onPlay={play}
              onDiscard={discard}
              onDeck={() => setModal('deck')}
            />
          </>
        )}
      </section>

      {bossIntro && (
        <BossIntroScreen blind={bossIntro} seed={state.seed} speed={settings.speed} onFight={finishBossIntro} />
      )}

      {isOver && !anim && (
        <EndScreen
          state={state}
          onNewRun={() => newRun()}
          onReplay={() => newRun(state.seed)}
          onEndless={() =>
            guard(() => {
              const next = continueEndless(state);
              commit(next);
              announceShopTags(state, next);
              notifyUnlocks(trackProgress({ type: 'endless_continue', state: next }));
            })
          }
        />
      )}

      {tutorialStep && !bossIntro && !modal && !anim && !isOver && (
        <TutorialCoach
          step={tutorialStep}
          progress={tutorial}
          onNext={() => setTutorial(advanceTutorial(tutorial))}
          onSkip={() => setTutorial(skipTutorial())}
        />
      )}

      {modal === 'deck' && <DeckView state={state} onClose={() => setModal(null)} />}
      {modal === 'info' && <RunInfo state={state} onClose={() => setModal(null)} />}

      {bossLine && <BossSpeech line={bossLine} speed={settings.speed} onDone={clearBossLine} />}

      {flyScore && <ScoreFly amount={flyScore.amount} token={flyScore.token} />}

      <div className="ach-toasts" aria-live="polite">
        {achToasts.map((a) => (
          <div
            key={a.id}
            className="ach-toast"
            style={{ '--ach-color': a.def.color } as React.CSSProperties}
            onClick={() => dismissAchievement(a.id)}
          >
            <div className="ach-toast-glyph" aria-hidden>
              {a.def.glyph}
            </div>
            <div>
              <div className="ach-toast-eyebrow">{t('Achievement')}</div>
              <p className="ach-toast-title">{a.def.title}</p>
              <p className="ach-toast-desc">{a.def.description}</p>
            </div>
            <span className="ach-toast-timer" aria-hidden />
          </div>
        ))}
      </div>

      <div className="toasts" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast toast-${toast.tone}`}>
            {toast.text}
          </div>
        ))}
      </div>
    </div>
  );
}

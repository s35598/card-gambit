import { useState } from 'react';
import {
  blindDisplayName,
  BOSSES,
  blindInfo,
  bossAssetKey,
  bossRule,
  bossRuleText,
  FINAL_ANTE,
  prophecyForHand,
} from '../core/blinds';
import { t } from '../i18n/lang';
import { cardLabel, SUIT_NAME } from '../core/cards';
import { isDailySeed } from '../core/daily';
import { startDeckOf } from '../core/decks';
import { difficultyName } from '../core/difficulty';
import { currentBlind, nextBlind } from '../core/game';
import { HAND_INFO, type HandType } from '../core/hands';
import type { GameState } from '../core/types';
import { WILDS } from '../core/wildcards';
import { href } from '../router';
import { FacePortrait } from '../ui/FacePortrait';
import type { BossFaceMood, PlayerFaceMood } from './faceMood';
import { fmtInt, fmtMult } from './format';
import { useCountUp } from './useCountUp';

interface Preview {
  type: HandType;
  level: number;
  chips: number;
  mult: number;
  total: number | null;
}

interface SidebarProps {
  state: GameState;
  preview: Preview | null;
  speed: 1 | 2 | 4;
  busy: boolean;
  multPop?: boolean;
  playerMood?: PlayerFaceMood;
  bossMood?: BossFaceMood;
  onSpeed: (s: 1 | 2 | 4) => void;
  onDeck: () => void;
  onInfo: () => void;
  onNewRun: () => void;
}

function Counter({ value, className }: { value: number; className?: string }) {
  const shown = useCountUp(value, 500);
  return <span className={className}>{fmtInt(shown)}</span>;
}

export function Sidebar({
  state,
  preview,
  speed,
  busy,
  multPop,
  playerMood = 'neutral',
  bossMood = 'menacing',
  onSpeed,
  onDeck,
  onInfo,
  onNewRun,
}: SidebarProps) {
  const [confirmNew, setConfirmNew] = useState(false);
  const blind = state.round?.blind ?? currentBlind(state);
  const boss = blind.boss ? BOSSES[blind.boss] : null;
  const next = nextBlind(state);
  const round = state.round;
  const score = round?.score ?? 0;
  const progress = Math.min(1, score / blind.target);
  const showBlind = state.phase === 'round' || state.phase === 'cashout' || state.phase === 'game_over';
  const showBossPortrait = !!(boss?.hasPortrait && showBlind && state.phase !== 'shop');
  const cards = new Map(state.deck.map((c) => [c.id, c]));
  const chased =
    round && bossRule(round.blind.boss) === 'bekci' ? (round.chasedIds ?? []).map((id) => cards.get(id)).filter((c) => !!c) : [];
  const rentUp =
    round && bossRule(round.blind.boss) === 'emlakci' ? round.blind.target - blindInfo(state.seed, state.ante, 'boss', state.difficulty).target : 0;
  const freeDiscard = !!(boss?.inventoryCheck && round?.freeDiscardAvailable);
  const lakeSuit = round?.blind.boss === 'bingol' ? round.blind.shadeSuit : undefined;
  const prophecy = round?.blind.boss === 'avdol' ? prophecyForHand(state.seed, state.ante, round.handsPlayed) : null;
  const charismaFade = round?.blind.boss === 'henrik' ? round.playedTypes.length : 0;
  const shelvedWild =
    round?.disabledWildUid && (bossRule(round.blind.boss) === 'the_static' || round.blind.boss === 'mega_depo')
      ? state.wilds.find((w) => w.uid === round.disabledWildUid)
      : undefined;

  return (
    <aside className="sidebar panel">
      {showBlind ? (
        <div className="sb-blind" style={boss ? ({ '--boss': boss.color } as React.CSSProperties) : undefined}>
          <div className={`sb-blind-name ${boss ? 'is-boss' : ''}`}>
            {boss && <span className="sb-boss-glyph">{boss.glyph}</span>}
            {blindDisplayName(blind)}
          </div>
          {boss && <div className="sb-boss-rule">{bossRuleText(blind)}</div>}
          {lakeSuit && (
            <div className="sb-lake pixel">
              {t('{suit} in the lake', { suit: SUIT_NAME[lakeSuit] })}
            </div>
          )}
          {shelvedWild && (
            <div className="sb-shelved pixel">
              {t('Shelved: {name}', { name: WILDS[shelvedWild.id].name })}
            </div>
          )}
          {prophecy && (
            <div className="sb-lake pixel">{t('Prophecy: {hand} scores nothing', { hand: HAND_INFO[prophecy].name })}</div>
          )}
          {charismaFade > 0 && <div className="sb-shelved pixel">{t('Charisma −{n} Mult', { n: charismaFade })}</div>}
          {freeDiscard && <div className="sb-free-discard pixel">{t('Free discard ready')}</div>}
          {chased.length > 0 && (
            <div className="sb-shelved pixel">{t('Chased off: {cards}', { cards: chased.map((c) => cardLabel(c)).join(' ') })}</div>
          )}
          {rentUp > 0 && <div className="sb-shelved pixel">{t('Interest +{n}', { n: fmtInt(rentUp) })}</div>}
          <div className="sb-target">
            <span className="t-muted">{t('Score at least')}</span>
            <span className="sb-target-num pixel">{fmtInt(blind.target)}</span>
            <span className="sb-reward t-money">{t('Reward ${n}', { n: blind.reward })}</span>
          </div>
        </div>
      ) : (
        <div className="sb-blind">
          <div className="sb-blind-name">{state.phase === 'shop' ? t('The Shop') : t('Choose your blind')}</div>
          <div className="t-muted">
            {t('Ante {n} · next up: {name}', { n: next.ante, name: blindDisplayName(next) })}
          </div>
        </div>
      )}

      <div className={`sb-faces ${showBossPortrait ? 'with-boss' : ''}`}>
        <FacePortrait kind="player" mood={playerMood} label={t('You')} />
        {showBossPortrait && (
          <FacePortrait
            kind="boss"
            mood={bossMood}
            assetKey={bossAssetKey(blind.boss)}
            label={boss!.name}
          />
        )}
      </div>

      <div className="sb-score">
        <span className="sb-label">{t('Round score')}</span>
        <Counter value={score} className="sb-score-num pixel" />
        <div className="sb-progress" aria-hidden>
          <div className="sb-progress-fill" style={{ width: `${progress * 100}%` }} />
        </div>
      </div>

      <div className={`sb-hand ${preview ? 'has-hand' : ''}`}>
        <div className="sb-hand-name pixel">
          {preview ? (
            <>
              {HAND_INFO[preview.type].name} <span className="sb-lvl">{t('Lv.')}{preview.level}</span>
            </>
          ) : (
            <span className="t-muted">{t('Select cards')}</span>
          )}
        </div>
        <div className="sb-cm">
          <div className="sb-chips pixel" key={`c${preview?.chips}`}>
            {fmtInt(preview?.chips ?? 0)}
          </div>
          <div className="sb-x pixel">×</div>
          <div className={`sb-mult pixel ${multPop ? 'sb-mult-pop' : ''}`} key={`m${preview?.mult}-${multPop ? 'p' : ''}`}>
            {fmtMult(preview?.mult ?? 0)}
          </div>
        </div>
        {preview?.total != null && <div className="sb-total pixel">= {fmtInt(preview.total)}</div>}
      </div>

      <div className="sb-stats">
        <div className="sb-stat">
          <span className="sb-label">{t('Hands')}</span>
          <span className="sb-val t-chips pixel">{round?.handsLeft ?? '–'}</span>
        </div>
        <div className="sb-stat">
          <span className="sb-label">{t('Discards')}</span>
          <span className="sb-val t-mult pixel">
            {round?.discardsLeft ?? '–'}
            {freeDiscard ? <small>+</small> : null}
          </span>
        </div>
        <div className="sb-stat sb-money">
          <span className="sb-label">{t('Money')}</span>
          <span className={`sb-val t-money pixel${state.money < 0 ? ' t-debt' : ''}`} title={state.money < 0 ? t('In debt: wins pay it off first.') : undefined}>
            {state.money < 0 ? `-$${-state.money}` : `$${state.money}`}
          </span>
        </div>
        <div className="sb-stat">
          <span className="sb-label">Ante</span>
          <span className="sb-val pixel">
            {state.ante}
            <small>/{FINAL_ANTE}</small>
          </span>
        </div>
      </div>

      <div className="sb-buttons">
        <button type="button" className="btn btn-ghost btn-sm" onClick={onInfo}>
          {t('Run info')}
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onDeck}>
          {t('Deck')}
        </button>
        <a className="btn btn-ghost btn-sm" href={href('achievements')}>
          {t('Badges')}
        </a>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => onSpeed(speed === 1 ? 2 : speed === 2 ? 4 : 1)}
          title={t('Animation speed')}
        >
          {t('Speed {n}×', { n: speed })}
        </button>
        {confirmNew ? (
          <button
            type="button"
            className="btn btn-crimson btn-sm"
            disabled={busy}
            onClick={() => {
              setConfirmNew(false);
              onNewRun();
            }}
          >
            {t('Abandon run?')}
          </button>
        ) : (
          <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => setConfirmNew(true)}>
            {t('New run')}
          </button>
        )}
      </div>

      <div className="sb-seed">
        {t('Seed')} <span className="pixel">{state.seed}</span>
        {state.endless && <span className="sb-endless">{t('Endless')}</span>}
        {isDailySeed(state.seed) && <span className="sb-endless">{t('Daily')}</span>}
        <span className="sb-deck t-muted">{startDeckOf(state).name}</span>
        {(state.difficulty ?? 'normal') !== 'normal' && (
          <span className="sb-deck t-muted">{difficultyName(state.difficulty ?? 'normal')}</span>
        )}
      </div>
    </aside>
  );
}

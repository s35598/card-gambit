import type { CSSProperties, ReactNode } from 'react';
import { EDITION_INFO, instSellValue, SEAL_INFO } from '../core/editions';
import { cardChips, ENHANCEMENT_INFO, isFace, rankName, SUIT_NAME, SUIT_SYMBOL, type Card } from '../core/cards';
import { handBase, HAND_INFO } from '../core/hands';
import { PACKS } from '../core/packs';
import { consumableText, playbookType, SERVICES } from '../core/shop';
import { tarotSelectHint, type TarotDef } from '../core/tarot';
import { TAGS, type TagId } from '../core/tags';
import type { ConsumableId, PackId, ServiceId, WildEdition, WildInstance } from '../core/types';
import { wildSellValue, type WildDef } from '../core/wildcards';
import { RichText } from './RichText';

/** Shared look for every card tooltip: title, kind line, rule lines, optional footnote. */
function TipShell({
  title,
  kind,
  kindClass = '',
  children,
  foot,
}: {
  title: string;
  kind: string;
  kindClass?: string;
  children?: ReactNode;
  foot?: ReactNode;
}) {
  return (
    <>
      <div className="tip-title">{title}</div>
      <div className={`tip-kind ${kindClass}`}>{kind}</div>
      {children && <div className="tip-body">{children}</div>}
      {foot && <div className="tip-foot">{foot}</div>}
    </>
  );
}

export interface PlayingCardTipInfo {
  debuffed?: boolean;
  frozen?: boolean;
  faceDown?: boolean;
}

export function PlayingCardTip({ card, debuffed, frozen, faceDown }: { card: Card } & PlayingCardTipInfo) {
  if (faceDown) {
    return (
      <TipShell title="Hidden card" kind="Face down">
        <div className="tip-line">The boss turned this card over. You can still play it.</div>
      </TipShell>
    );
  }
  const enh = card.enhancement ? ENHANCEMENT_INFO[card.enhancement] : null;
  const chips = cardChips(card.rank);
  return (
    <TipShell
      title={`${rankName(card.rank)} of ${SUIT_NAME[card.suit]} ${SUIT_SYMBOL[card.suit]}`}
      kind={enh ? `${enh.name} card` : isFace(card.rank) ? 'Face card' : 'Playing card'}
      kindClass={enh ? `enh-${card.enhancement}` : ''}
    >
      <div className="tip-line">
        <RichText text={`Scores [c:+${chips} Chips]`} />
      </div>
      {enh && (
        <div className="tip-line tip-enh" style={{ '--enh': enh.color } as CSSProperties}>
          <span className="tip-enh-name">{enh.name}:</span> <RichText text={enh.rich} />
        </div>
      )}
      {card.seal && (
        <div className="tip-line tip-enh" style={{ '--enh': SEAL_INFO[card.seal].color } as CSSProperties}>
          <span className="tip-enh-name">{SEAL_INFO[card.seal].name}:</span> <RichText text={SEAL_INFO[card.seal].rich} />
        </div>
      )}
      {frozen && <div className="tip-line tip-warn">Frozen in time: this card will not score this hand.</div>}
      {!frozen && debuffed && <div className="tip-line tip-warn">Debuffed by the boss: scores nothing.</div>}
    </TipShell>
  );
}

const RARITY_LABEL = { common: 'Common', uncommon: 'Uncommon', rare: 'Rare', legendary: 'Legendary' };

/** When a Wild Card does its thing, read from its hooks so it never drifts from the rules. */
export function wildTrigger(def: WildDef): string {
  if (def.onScoredCard) return 'Triggers on each scored card';
  if (def.onHeldCard) return 'Triggers on cards held in hand';
  if (def.pickRetriggers) return 'Triggers when you play a hand';
  if (def.onHand) return 'Triggers when you play a hand';
  return 'Always active';
}

export function WildTip({
  def,
  inst,
  price,
  edition = inst?.edition,
}: {
  def: WildDef;
  inst?: WildInstance;
  price?: number;
  edition?: WildEdition;
}) {
  const status = inst && def.status ? def.status(inst) : null;
  const ed = edition ? EDITION_INFO[edition] : null;
  return (
    <TipShell
      title={def.name}
      kind={`${ed ? `${ed.name} · ` : ''}${RARITY_LABEL[def.rarity]} Wild Card`}
      kindClass={`r-${def.rarity}`}
      foot={
        <>
          <span className="tip-trigger">{wildTrigger(def)}</span>
          <span>{price !== undefined ? `Price $${price}` : `Sells for $${inst ? instSellValue(inst) : wildSellValue(def.id)}`}</span>
        </>
      }
    >
      <div className="tip-line tip-rule">
        <RichText text={def.text} />
      </div>
      {ed && (
        <div className="tip-line tip-enh" style={{ '--enh': ed.color } as CSSProperties}>
          <span className="tip-enh-name">{ed.name}:</span> <RichText text={ed.rich} />
        </div>
      )}
      {status && <div className="tip-line tip-status">{status}</div>}
      <div className="tip-line tip-flavor">“{def.flavor}”</div>
    </TipShell>
  );
}

export function PlaybookTip({ id, level }: { id: ConsumableId; level: number }) {
  const type = playbookType(id);
  const now = handBase(type, level);
  const next = handBase(type, level + 1);
  return (
    <TipShell title={`${HAND_INFO[type].name} Playbook`} kind="Playbook · hand upgrade" kindClass="k-playbook">
      <div className="tip-line tip-rule">
        <RichText text={consumableText(id)} />
      </div>
      <div className="tip-line tip-level">
        Lv.{level} <RichText text={`[c:${now.chips}] × [m:${now.mult}]`} /> → Lv.{level + 1}{' '}
        <RichText text={`[c:${next.chips}] × [m:${next.mult}]`} />
      </div>
    </TipShell>
  );
}

export function TarotTip({ def }: { def: TarotDef }) {
  const hint = tarotSelectHint(def);
  return (
    <TipShell
      title={def.name}
      kind={`Tarot ${def.numeral} · one use`}
      kindClass="k-tarot"
      foot={<span>{def.timing === 'round' ? 'Use during a blind' : 'Use any time'} · sells for $1</span>}
    >
      <div className="tip-line tip-rule">
        <RichText text={def.text} />
      </div>
      {hint && <div className="tip-line tip-status">{hint}, then press Use.</div>}
    </TipShell>
  );
}

export function TagTip({ id }: { id: TagId }) {
  const tag = TAGS[id];
  const when = tag.timing === 'now' ? 'Pays out right away' : tag.timing === 'shop' ? 'Waits for your next shop' : 'Waits for your next blind';
  return (
    <TipShell title={tag.name} kind="Skip tag" kindClass="k-tag" foot={<span>{when}</span>}>
      <div className="tip-line tip-rule">
        <RichText text={tag.text} />
      </div>
    </TipShell>
  );
}

export function PackTip({ id }: { id: PackId }) {
  const pack = PACKS[id];
  return (
    <TipShell title={pack.name} kind={`Booster pack · keep ${pack.picks} of ${pack.options}`} kindClass="k-pack">
      <div className="tip-line">{pack.text}</div>
    </TipShell>
  );
}

export function ServiceTip({ id }: { id: ServiceId }) {
  const s = SERVICES[id];
  const enh = s.enhancement ? ENHANCEMENT_INFO[s.enhancement] : null;
  const seal = s.seal ? SEAL_INFO[s.seal] : null;
  return (
    <TipShell title={s.name} kind="Deck service" kindClass="k-service">
      <div className="tip-line">{s.text}</div>
      {enh && (
        <div className="tip-line tip-enh" style={{ '--enh': enh.color } as CSSProperties}>
          <span className="tip-enh-name">{enh.name}:</span> <RichText text={enh.rich} />
        </div>
      )}
      {seal && (
        <div className="tip-line tip-enh" style={{ '--enh': seal.color } as CSSProperties}>
          <span className="tip-enh-name">{seal.name}:</span> <RichText text={seal.rich} />
        </div>
      )}
    </TipShell>
  );
}

import type { CSSProperties, ReactNode } from 'react';
import { EDITION_INFO, instSellValue, SEAL_INFO } from '../core/editions';
import { cardChips, ENHANCEMENT_INFO, isFace, rankName, SUIT_NAME, SUIT_SYMBOL, type Card, type Enhancement } from '../core/cards';
import { handBase, HAND_INFO } from '../core/hands';
import { PACKS } from '../core/packs';
import { consumableText, playbookType, SERVICE_OFFER_SIZE, SERVICES } from '../core/shop';
import { tarotSelectHint, type TarotDef } from '../core/tarot';
import { TAGS, type TagId } from '../core/tags';
import type { ConsumableId, PackFamily, PackId, ServiceId, WildEdition, WildInstance } from '../core/types';
import { wildSellValue, type WildDef } from '../core/wildcards';
import { RichText } from './RichText';
import { t } from '../i18n/lang';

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
      <TipShell title={t('Hidden card')} kind={t('Face down')}>
        <div className="tip-line tip-rule">{t('The boss turned this card over. You can still play it.')}</div>
      </TipShell>
    );
  }
  const enh = card.enhancement ? ENHANCEMENT_INFO[card.enhancement] : null;
  const chips = cardChips(card.rank);
  return (
    <TipShell
      title={`${t('{rank} of {suit}', { rank: rankName(card.rank), suit: SUIT_NAME[card.suit] })} ${SUIT_SYMBOL[card.suit]}`}
      kind={enh ? t('{name} card', { name: enh.name }) : isFace(card.rank) ? t('Face card') : t('Playing card')}
      kindClass={enh ? `enh-${card.enhancement}` : ''}
    >
      <div className="tip-line tip-rule">
        <RichText text={t('Scores [c:+{n} Chips]', { n: chips })} />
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
      {frozen && <div className="tip-line tip-warn">{t('Frozen in time: this card will not score this hand.')}</div>}
      {!frozen && debuffed && <div className="tip-line tip-warn">{t('Debuffed by the boss: scores nothing.')}</div>}
    </TipShell>
  );
}

const RARITY_LABEL = { common: 'Common', uncommon: 'Uncommon', rare: 'Rare', legendary: 'Legendary' };

/** When a Wild Card does its thing, read from its hooks so it never drifts from the rules. */
export function wildTrigger(def: WildDef): string {
  if (def.onScoredCard) return t('Triggers on each scored card');
  if (def.onHeldCard) return t('Triggers on cards held in hand');
  if (def.pickRetriggers) return t('Triggers when you play a hand');
  if (def.onHand) return t('Triggers when you play a hand');
  return t('Always active');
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
      kind={`${ed ? `${ed.name} · ` : ''}${t('{rarity} Wild Card', { rarity: t(RARITY_LABEL[def.rarity]) })}`}
      kindClass={`r-${def.rarity}`}
      foot={
        <>
          <span className="tip-trigger">{wildTrigger(def)}</span>
          <span>{price !== undefined ? t('Price ${n}', { n: price }) : t('Sells for ${n}', { n: inst ? instSellValue(inst) : wildSellValue(def.id) })}</span>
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
    <TipShell title={t('{hand} Playbook', { hand: HAND_INFO[type].name })} kind={t('Playbook · hand upgrade')} kindClass="k-playbook">
      <div className="tip-line tip-rule">
        <RichText text={consumableText(id)} />
      </div>
      <div className="tip-line tip-level">
        {t('Lv.')}{level} <RichText text={`[c:${now.chips}] × [m:${now.mult}]`} /> → {t('Lv.')}{level + 1}{' '}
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
      kind={t('Tarot {n} · one use', { n: def.numeral })}
      kindClass="k-tarot"
      foot={<span>{def.timing === 'round' ? t('Use during a blind') : t('Use any time')} · {t('sells for ${n}', { n: 1 })}</span>}
    >
      <div className="tip-line tip-rule">
        <RichText text={def.text} />
      </div>
      {hint && <div className="tip-line tip-status">{t('{hint}, then press Use.', { hint })}</div>}
    </TipShell>
  );
}

export function TagTip({ id }: { id: TagId }) {
  const tag = TAGS[id];
  const when =
    tag.timing === 'now'
      ? t('Pays out right away')
      : tag.timing === 'shop'
        ? t('Waits for your next shop')
        : t('Waits for your next blind');
  return (
    <TipShell title={tag.name} kind={t('Skip tag')} kindClass="k-tag" foot={<span>{when}</span>}>
      <div className="tip-line tip-rule">
        <RichText text={tag.text} />
      </div>
    </TipShell>
  );
}

const PACK_CONTENTS: Record<PackFamily, string> = {
  joker: 'random Wild Cards for your tray',
  standard: 'playing cards to add to your deck',
  playbook: 'Playbooks that level up a poker hand',
  enhancement: 'enhanced playing cards ([k:Etched], [k:Charged], [k:Crystal] …) for your deck',
  arcana: 'Tarot cards you use during a blind',
  upgrade: 'upgrades for cards already in your deck ([k:enhancements] or [k:seals])',
};

/** What a booster pack holds, in rules markup. */
export function packContents(id: PackId): string {
  const p = PACKS[id];
  return t('Opens {n} {contents}. Keep [k:{picks}].', { n: p.options, contents: t(PACK_CONTENTS[p.family]), picks: p.picks });
}

/** What a deck service does, in rules markup. */
export function serviceText(id: ServiceId): string {
  const s = SERVICES[id];
  if (s.enhancement) {
    const e = ENHANCEMENT_INFO[s.enhancement];
    return t('{offer} random cards from your deck: pick {n}. It becomes [k:{name}]: {rule}.', {
      offer: SERVICE_OFFER_SIZE,
      n: s.picks,
      name: e.name,
      rule: e.rich,
    });
  }
  if (s.seal) return t('{offer} random cards from your deck: stamp {n}: {rule}.', { offer: SERVICE_OFFER_SIZE, n: s.picks, rule: SEAL_INFO[s.seal].rich });
  return s.text;
}

export function PackTip({ id, price }: { id: PackId; price?: number }) {
  const pack = PACKS[id];
  return (
    <TipShell
      title={pack.name}
      kind={t('Booster pack · keep {picks} of {options}', { picks: pack.picks, options: pack.options })}
      kindClass="k-pack"
      foot={price !== undefined ? <span>{t('Price ${n}', { n: price })}</span> : undefined}
    >
      <div className="tip-line tip-rule">
        <RichText text={packContents(id)} />
      </div>
    </TipShell>
  );
}

export function ServiceTip({ id, price }: { id: ServiceId; price?: number }) {
  const s = SERVICES[id];
  return (
    <TipShell
      title={s.name}
      kind={t('Deck service · applied now')}
      kindClass="k-service"
      foot={price !== undefined ? <span>{t('Price ${n}', { n: price })}</span> : undefined}
    >
      <div className="tip-line tip-rule">
        <RichText text={serviceText(id)} />
      </div>
    </TipShell>
  );
}

export function EnhancementTip({ enhancement }: { enhancement: Enhancement }) {
  const info = ENHANCEMENT_INFO[enhancement];
  return (
    <TipShell title={info.name} kind={t('Enhancement')} kindClass={`enh-${enhancement}`}>
      <div className="tip-line tip-rule">
        <RichText text={info.rich} />
      </div>
    </TipShell>
  );
}

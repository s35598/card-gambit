import { useMemo, useState, type CSSProperties } from 'react';
import { ArtImage, ART_PATHS } from '../art/art';
import { bossAssetKey, bossRuleText, isFavouriteBoss } from '../core/blinds';
import { loadAchievements } from '../game/achievements';
import { bossEntries, collectionProgress, sortWildEntries, wildEntries, type BossEntry, type WildEntry } from '../game/collection';
import { MenuBackdrop } from '../ui/MenuBackdrop';
import { WildCardView } from '../ui/WildCardView';
import '../styles/collection.css';
import { t } from '../i18n/lang';

type Tab = 'wilds' | 'bosses';

const RARITY_LABEL = { common: 'Common', uncommon: 'Uncommon', rare: 'Rare', legendary: 'Legendary' } as const;

function LockedWild({ entry, index }: { entry: WildEntry; index: number }) {
  return (
    <div className={`wc wild r-${entry.def.rarity} coll-wild-locked`} aria-label={t('Unknown {rarity} Wild Card', { rarity: t(RARITY_LABEL[entry.def.rarity]) })}>
      <div className="wc-body">
        <div className="wc-frame">
          <ArtImage path={ART_PATHS.wildcard(entry.def.art)} alt="" className="wc-img coll-silhouette" fallback={<div className="coll-silhouette-fallback" />} />
          <div className="coll-lock-q pixel" aria-hidden>
            ?
          </div>
          <div className="wc-name">#{String(index + 1).padStart(2, '0')}</div>
        </div>
      </div>
    </div>
  );
}

function WildTile({ entry, index }: { entry: WildEntry; index: number }) {
  return (
    <li className={`coll-wild ${entry.seen ? 'is-seen' : 'is-locked'}`}>
      {entry.seen ? <WildCardView def={entry.def} /> : <LockedWild entry={entry} index={index} />}
      <div className="coll-wild-meta">
        <span className={`coll-rarity r-${entry.def.rarity}`}>{t(RARITY_LABEL[entry.def.rarity])}</span>
        {entry.owned && (
          <span className="coll-owned" title={t('You have held this Wild Card')}>
            ✓
          </span>
        )}
      </div>
    </li>
  );
}

function BossArt({ entry }: { entry: BossEntry }) {
  const { def, seen, beaten } = entry;
  if (def.hasPortrait) {
    const mood = beaten > 0 ? 'defeated' : 'menacing';
    return (
      <div className="coll-boss-frame">
        <ArtImage
          path={ART_PATHS.bossFace(mood, bossAssetKey(def.id))}
          alt=""
          className={`coll-boss-img ${seen ? '' : 'coll-silhouette'}`}
          fallback={<span className="coll-boss-glyph">{seen ? def.glyph : '?'}</span>}
        />
        {!seen && (
          <div className="coll-lock-q pixel" aria-hidden>
            ?
          </div>
        )}
      </div>
    );
  }
  return (
    <div className="coll-boss-frame coll-boss-chip">
      <span className="coll-boss-glyph">{seen ? def.glyph : '?'}</span>
    </div>
  );
}

function BossTile({ entry }: { entry: BossEntry }) {
  const { def, seen, beaten } = entry;
  const main = isFavouriteBoss(def.id);
  return (
    <li
      className={`coll-boss panel ${seen ? 'is-seen' : 'is-locked'} ${main ? 'is-final' : ''}`}
      style={{ '--boss': seen ? def.color : '#2a3436' } as CSSProperties}
    >
      <BossArt entry={entry} />
      <div className="coll-boss-text">
        <h3 className="coll-boss-name pixel">{seen ? def.name : '???'}</h3>
        <p className="coll-boss-rule">{seen ? bossRuleText({ boss: def.id }) : main ? t('Not encountered yet.') : t('Appears in Endless mode.')}</p>
        <div className="coll-boss-tags">
          {main ? <span className="coll-tag coll-tag-final">{t('Main line-up')}</span> : <span className="coll-tag">{t('Endless')}</span>}
          {def.hasPortrait && seen && <span className="coll-tag">{t('Character')}</span>}
          {beaten > 0 ? (
            <span className="coll-tag coll-tag-beaten">{t('Beaten ×{n}', { n: beaten })}</span>
          ) : seen ? (
            <span className="coll-tag coll-tag-muted">{t('Undefeated')}</span>
          ) : null}
        </div>
      </div>
    </li>
  );
}

export function CollectionPage() {
  const stats = useMemo(() => loadAchievements().stats, []);
  const [tab, setTab] = useState<Tab>('wilds');
  const [sort, setSort] = useState<'catalogue' | 'rarity'>('catalogue');
  const wilds = useMemo(() => wildEntries(stats), [stats]);
  const sortedWilds = useMemo(() => sortWildEntries(wilds, sort), [wilds, sort]);
  const bosses = useMemo(() => bossEntries(stats), [stats]);
  const progress = useMemo(() => collectionProgress(stats), [stats]);
  const catalogueIndex = useMemo(() => new Map(wilds.map((w, i) => [w.def.id, i])), [wilds]);

  return (
    <div className="page collection-page">
      <MenuBackdrop />
      <header className="coll-hero">
        <h1>{t('Collection')}</h1>
        <p>{t('Every Wild Card and boss you have run into. Spot one in the shop, a pack or on the blind board and it unlocks here.')}</p>
        <div className="coll-progress pixel">
          <span>
            {t('Wilds {n}/{total}', { n: progress.wildsSeen, total: progress.wildsTotal })}
          </span>
          <span>
            {t('Bosses {n}/{total}', { n: progress.bossesSeen, total: progress.bossesTotal })}
          </span>
        </div>
      </header>

      <div className="coll-tabs" role="tablist" aria-label={t('Collection sections')}>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'wilds'}
          className={`btn btn-sm ${tab === 'wilds' ? 'btn-gold' : 'btn-ghost'}`}
          onClick={() => setTab('wilds')}
        >
          {t('Wild Cards')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'bosses'}
          className={`btn btn-sm ${tab === 'bosses' ? 'btn-crimson' : 'btn-ghost'}`}
          onClick={() => setTab('bosses')}
        >
          {t('Bosses')}
        </button>
        {tab === 'wilds' && (
          <button
            type="button"
            className="btn btn-sm btn-ghost coll-sort"
            onClick={() => setSort((s) => (s === 'catalogue' ? 'rarity' : 'catalogue'))}
          >
            {t('Sort: {by}', { by: sort === 'catalogue' ? t('Number') : t('Rarity') })}
          </button>
        )}
      </div>

      {tab === 'wilds' ? (
        <ul className="coll-wild-grid" aria-label={t('Wild Cards')}>
          {sortedWilds.map((e) => (
            <WildTile key={e.def.id} entry={e} index={catalogueIndex.get(e.def.id) ?? 0} />
          ))}
        </ul>
      ) : (
        <ul className="coll-boss-grid" aria-label={t('Bosses')}>
          {bosses.map((e) => (
            <BossTile key={e.def.id} entry={e} />
          ))}
        </ul>
      )}
      <p className="coll-foot t-muted">{t('Hover or long-press an unlocked Wild Card for its full rules.')}</p>
    </div>
  );
}

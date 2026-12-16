import { useMemo, useState, type CSSProperties } from 'react';
import { ArtImage, ART_PATHS } from '../art/art';
import { bossAssetKey } from '../core/blinds';
import { loadAchievements } from '../game/achievements';
import { bossEntries, collectionProgress, sortWildEntries, wildEntries, type BossEntry, type WildEntry } from '../game/collection';
import { MenuBackdrop } from '../ui/MenuBackdrop';
import { WildCardView } from '../ui/WildCardView';
import '../styles/collection.css';

type Tab = 'wilds' | 'bosses';

const RARITY_LABEL = { common: 'Common', uncommon: 'Uncommon', rare: 'Rare', legendary: 'Legendary' } as const;

function LockedWild({ entry, index }: { entry: WildEntry; index: number }) {
  return (
    <div className={`wc wild r-${entry.def.rarity} coll-wild-locked`} aria-label={`Unknown ${RARITY_LABEL[entry.def.rarity]} Wild Card`}>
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
        <span className={`coll-rarity r-${entry.def.rarity}`}>{RARITY_LABEL[entry.def.rarity]}</span>
        {entry.owned && (
          <span className="coll-owned" title="You have held this Wild Card">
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
  const final = def.dramatic || def.id === 'the_house';
  return (
    <li
      className={`coll-boss panel ${seen ? 'is-seen' : 'is-locked'} ${final ? 'is-final' : ''}`}
      style={{ '--boss': seen ? def.color : '#2a3436' } as CSSProperties}
    >
      <BossArt entry={entry} />
      <div className="coll-boss-text">
        <h3 className="coll-boss-name pixel">{seen ? def.name : '???'}</h3>
        <p className="coll-boss-rule">{seen ? def.rule : final ? 'Waits at the end of Ante 8.' : 'Not encountered yet.'}</p>
        <div className="coll-boss-tags">
          {final && <span className="coll-tag coll-tag-final">Final boss</span>}
          {def.hasPortrait && seen && <span className="coll-tag">Character</span>}
          {beaten > 0 ? (
            <span className="coll-tag coll-tag-beaten">Beaten ×{beaten}</span>
          ) : seen ? (
            <span className="coll-tag coll-tag-muted">Undefeated</span>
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
        <h1>Collection</h1>
        <p>Every Wild Card and boss you have run into. Spot one in the shop, a pack or on the blind board and it unlocks here.</p>
        <div className="coll-progress pixel">
          <span>
            Wilds {progress.wildsSeen}/{progress.wildsTotal}
          </span>
          <span>
            Bosses {progress.bossesSeen}/{progress.bossesTotal}
          </span>
        </div>
      </header>

      <div className="coll-tabs" role="tablist" aria-label="Collection sections">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'wilds'}
          className={`btn btn-sm ${tab === 'wilds' ? 'btn-gold' : 'btn-ghost'}`}
          onClick={() => setTab('wilds')}
        >
          Wild Cards
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'bosses'}
          className={`btn btn-sm ${tab === 'bosses' ? 'btn-crimson' : 'btn-ghost'}`}
          onClick={() => setTab('bosses')}
        >
          Bosses
        </button>
        {tab === 'wilds' && (
          <button
            type="button"
            className="btn btn-sm btn-ghost coll-sort"
            onClick={() => setSort((s) => (s === 'catalogue' ? 'rarity' : 'catalogue'))}
          >
            Sort: {sort === 'catalogue' ? 'Number' : 'Rarity'}
          </button>
        )}
      </div>

      {tab === 'wilds' ? (
        <ul className="coll-wild-grid" aria-label="Wild Cards">
          {sortedWilds.map((e) => (
            <WildTile key={e.def.id} entry={e} index={catalogueIndex.get(e.def.id) ?? 0} />
          ))}
        </ul>
      ) : (
        <ul className="coll-boss-grid" aria-label="Bosses">
          {bosses.map((e) => (
            <BossTile key={e.def.id} entry={e} />
          ))}
        </ul>
      )}
      <p className="coll-foot t-muted">Hover or long-press an unlocked Wild Card for its full rules.</p>
    </div>
  );
}

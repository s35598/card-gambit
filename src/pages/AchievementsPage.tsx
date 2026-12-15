import { useMemo } from 'react';
import { WILD_LIST } from '../core/wildcards';
import {
  ACHIEVEMENTS,
  bossBeatenLabel,
  favouriteHandLabel,
  loadAchievements,
  wildDiscoveredCount,
  type AchievementDef,
} from '../game/achievements';
import { fmtInt } from '../game/format';
import { MenuBackdrop } from '../ui/MenuBackdrop';
import '../styles/achievements.css';

function Badge({ def, unlocked }: { def: AchievementDef; unlocked: boolean }) {
  return (
    <article
      className={`ach-badge ${unlocked ? 'is-unlocked' : 'is-locked'}`}
      style={{ '--ach-color': def.color } as React.CSSProperties}
      title={unlocked ? def.description : def.hint}
    >
      {unlocked && <span className="ach-check" aria-hidden>✓</span>}
      <div className="ach-glyph" aria-hidden>
        {unlocked ? def.glyph : '?'}
      </div>
      <h3 className="ach-title">{unlocked ? def.title : '???'}</h3>
      <p className="ach-desc">{unlocked ? def.description : def.hint}</p>
    </article>
  );
}

export function AchievementsPage() {
  const data = useMemo(() => loadAchievements(), []);
  const unlockedCount = ACHIEVEMENTS.filter((a) => data.unlocked[a.id]).length;
  const stats = data.stats;

  return (
    <div className="page achievements-page">
      <MenuBackdrop />
      <header className="ach-hero">
        <h1>Achievements &amp; Stats</h1>
        <p>Badges unlock as you play. Locked ones stay greyed with a hint — nothing blocks the table.</p>
        <div className="ach-progress pixel">
          {unlockedCount} / {ACHIEVEMENTS.length} unlocked
        </div>
      </header>

      <section className="ach-stats" aria-label="Lifetime statistics">
        <div className="panel ach-stat">
          <span className="ach-stat-value">{fmtInt(stats.runsPlayed)}</span>
          <span className="ach-stat-label">Runs played</span>
        </div>
        <div className="panel ach-stat">
          <span className="ach-stat-value">{fmtInt(stats.runsWon)}</span>
          <span className="ach-stat-label">Runs won</span>
        </div>
        <div className="panel ach-stat">
          <span className="ach-stat-value">{fmtInt(stats.bestHandScore)}</span>
          <span className="ach-stat-label">Best hand</span>
        </div>
        <div className="panel ach-stat">
          <span className="ach-stat-value">{fmtInt(stats.highestAnte)}</span>
          <span className="ach-stat-label">Highest ante</span>
        </div>
        <div className="panel ach-stat">
          <span className="ach-stat-value">{bossBeatenLabel(stats)}</span>
          <span className="ach-stat-label">Bosses beaten</span>
        </div>
        <div className="panel ach-stat">
          <span className="ach-stat-value">{favouriteHandLabel(stats)}</span>
          <span className="ach-stat-label">Favourite hand</span>
        </div>
        <div className="panel ach-stat">
          <span className="ach-stat-value">${fmtInt(stats.totalMoneyEarned)}</span>
          <span className="ach-stat-label">Money earned</span>
        </div>
        <div className="panel ach-stat">
          <span className="ach-stat-value">
            {wildDiscoveredCount(stats)}/{WILD_LIST.length}
          </span>
          <span className="ach-stat-label">Wilds found</span>
        </div>
      </section>

      <section className="ach-grid" aria-label="Achievement badges">
        {ACHIEVEMENTS.map((def) => (
          <Badge key={def.id} def={def} unlocked={!!data.unlocked[def.id]} />
        ))}
      </section>
    </div>
  );
}

import { useMemo } from 'react';
import { Link } from 'react-router';
import { skillPath } from '../../app/navigation';
import { describeLoadError, ErrorState, Gp, Panel, SkillIcon, WikiLink } from '../../components';
import { evaluate } from '../../lib/quests';
import { currentBand, hoursBetween, useEfficiencyRates } from '../../lib/rates';
import { skillName } from '../../lib/skills';
import {
  formatHoursShort,
  nearestUnlocks,
  rankMoney,
  type NearUnlock,
  type Player,
} from '../../lib/whatNext';
import { xpForLevel } from '../../lib/xp';
import type { Profile } from '../../state/store';
import shared from '../pages.module.css';
import type { PlannerData } from './usePlanner';

const shortfall = (u: NearUnlock<unknown>) =>
  u.missing.map((s) => `${skillName(s.skill)} ${s.have} → ${s.need}`).join(', ');

function UnlockList<T extends { wikiUrl: string }>({
  items,
  name,
  empty,
}: {
  items: NearUnlock<T>[];
  name: (t: T) => string;
  empty: string;
}) {
  if (items.length === 0) return <p className={shared.note}>{empty}</p>;
  return (
    <ul className={shared.list}>
      {items.map((u) => (
        <li key={name(u.item)} className={shared.listRow}>
          <div className={shared.listMain}>
            <WikiLink href={u.item.wikiUrl}>{name(u.item)}</WikiLink>
            <div className={shared.small}>{shortfall(u)}</div>
          </div>
          <span className={shared.listEnd}>
            {u.levels} level{u.levels === 1 ? '' : 's'}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function GoalsTab({
  data,
  player,
  profile,
}: {
  data: PlannerData;
  player: Player;
  profile: Profile;
}) {
  const rates = useEfficiencyRates(profile.accountType);

  const quests = useMemo(
    () => nearestUnlocks(data.quests, player, (q) => !!player.questsDone[q.name]),
    [data.quests, player],
  );
  const diaries = useMemo(
    () => nearestUnlocks(data.diaries, player, (d) => !!player.diariesDone[d.id]),
    [data.diaries, player],
  );
  const readyQuests = useMemo(
    () =>
      data.quests.filter(
        (q) => evaluate(q, player, !!player.questsDone[q.name]).status === 'available',
      ).length,
    [data.quests, player],
  );

  const grinds = useMemo(() => {
    const out: {
      id: string;
      name: string;
      level: number;
      goal: number;
      hours: number;
      method: string | null;
    }[] = [];
    for (const s of player.skills) {
      if (s.level == null || s.level >= s.goal) continue;
      const bands = rates.bySkill[s.id] ?? [];
      const xp = s.xp ?? xpForLevel(s.level);
      const hours = hoursBetween(bands, xp, xpForLevel(s.goal));
      if (hours == null) continue;
      out.push({
        id: s.id,
        name: s.name,
        level: s.level,
        goal: s.goal,
        hours,
        method: currentBand(bands, xp)?.description ?? null,
      });
    }
    return out.sort((a, b) => b.hours - a.hours).slice(0, 5);
  }, [player, rates.bySkill]);

  const bigMoney = useMemo(
    () =>
      rankMoney(data.planner.moneyMakers, player.levels, 'active')
        .eligible.filter((p) => p.maker.intensity === 'High')
        .slice(0, 5),
    [data, player],
  );

  return (
    <div className={shared.stack}>
      <p className={shared.note}>
        For a long session: quests and diaries you’re close to, your longest grinds, and the
        best-paying high-intensity money makers you can do.
      </p>
      <div className={shared.columns}>
        <Panel title="Quests within reach">
          <p className={shared.small}>
            Every prerequisite quest ticked; only levels to go.{' '}
            {readyQuests > 0 && (
              <>
                {readyQuests} quest{readyQuests === 1 ? ' is' : 's are'} ready to start now:{' '}
                <Link to="/player/quests">see Quests &amp; diaries</Link>.
              </>
            )}
          </p>
          <UnlockList items={quests} name={(q) => q.name} empty="No quest is a few levels away." />
        </Panel>
        <Panel title="Diaries within reach">
          <p className={shared.small}>
            Diary tiers whose quests you’ve ticked, fewest levels first.
          </p>
          <UnlockList
            items={diaries}
            name={(d) => `${d.area} ${d.tier.toLowerCase()}`}
            empty="No diary tier is a few levels away."
          />
        </Panel>
        <Panel title="Longest grinds">
          {rates.error ? (
            <ErrorState
              compact
              headingLevel={3}
              title="Wise Old Man rates didn’t load"
              error={describeLoadError(rates.error)}
            />
          ) : rates.loading ? (
            <p className={shared.note}>Loading rates…</p>
          ) : grinds.length === 0 ? (
            <p className={shared.note}>Every skill with a known level is at its goal.</p>
          ) : (
            <>
              <p className={shared.small}>
                Hours to your goal at Wise Old Man’s maximum-efficiency rates. Real play is slower.
              </p>
              <ul className={shared.list}>
                {grinds.map((g) => (
                  <li key={g.id} className={shared.listRow}>
                    <div className={shared.listMain}>
                      <Link to={skillPath(g.id)} className={shared.rowLink}>
                        <SkillIcon skill={g.id} alt="" />
                        {g.name} {g.level} → {g.goal}
                      </Link>
                      {g.method && <div className={shared.small}>{g.method}</div>}
                    </div>
                    <span className={shared.listEnd}>{formatHoursShort(g.hours)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Panel>
        <Panel title="Big money makers">
          {bigMoney.length === 0 ? (
            <p className={shared.note}>No high-intensity money maker fits your levels yet.</p>
          ) : (
            <ul className={shared.list}>
              {bigMoney.map((p) => (
                <li key={p.maker.name} className={shared.listRow}>
                  <div className={shared.listMain}>
                    <WikiLink href={p.maker.wikiUrl}>{p.maker.name}</WikiLink>
                    {p.maker.category && <div className={shared.small}>{p.maker.category}</div>}
                  </div>
                  <span className={shared.listEnd}>
                    <Gp value={p.maker.gpPerHour} unit />
                    <span className={shared.marker}>/hr</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}

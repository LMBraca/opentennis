/**
 * Round robin view: who is winning, then every match by round.
 *
 * One table per group. It appears with the first result and not before; see
 * lib/standings-view for why an empty group has no standings.
 */

import type { ReactNode } from 'react';
import type { DrawRound } from '@/lib/queries';
import { matchNodeLabels, roundLabel } from '@/lib/draw-text';
import { fill, type Dictionary, type Locale } from '@/lib/i18n/dictionaries';
import { outcomeAbbreviation } from '@/lib/match-result';
import { groupStandings } from '@/lib/standings-view';
import { MatchNode } from './match-node';
import { toNodeSides } from './match-node-sides';
import { StandingsTable } from './standings-table';
import styles from './round-robin-view.module.css';

export function RoundRobinView({
  rounds,
  groups,
  dict,
  locale,
  basePath,
}: {
  readonly rounds: readonly DrawRound[];
  /** Named groups, when the field was split. Empty for a single group. */
  readonly groups: ReadonlyArray<{ readonly id: string; readonly name: string }>;
  readonly dict: Dictionary;
  readonly locale: Locale;
  /** This draw's own path, `/t/slug/cat/seg`. Each match opens under it. */
  readonly basePath: string;
}): ReactNode {
  if (rounds.length === 0) {
    return <p className={styles.empty}>{dict.notGenerated}</p>;
  }

  const groupIds = [...new Set(rounds.map((r) => r.groupId))];

  return (
    <>
    {groupIds.map((groupId) => {
      const standings = groupStandings(rounds.filter((r) => r.groupId === groupId));
      if (standings === null) return null;
      /* Only named when there is more than one to tell apart. */
      const name =
        groupIds.length > 1 ? groups.find((g) => g.id === groupId)?.name : undefined;
      return (
        <StandingsTable
          key={groupId ?? 'group'}
          standings={standings}
          title={name === undefined ? dict.standings : `${dict.standings}, ${name}`}
          dict={dict}
          locale={locale}
        />
      );
    })}
    <div className={styles.rounds}>
      {rounds.map((round) => (
        <section key={round.id} className={styles.round}>
          <h3 className={styles.head}>
            {roundLabel(round.name, dict)}
            <span className={styles.count}>
              {round.matches.length === 1
                ? dict.matchCount1
                : fill(dict.matchCountN, { n: String(round.matches.length) })}
            </span>
          </h3>
          <div className={styles.matches}>
            {round.matches.map((m) => (
              <MatchNode
                key={m.id}
                href={m.status === 'bye' ? undefined : `${basePath}/m/${m.id}`}
                sides={toNodeSides(m, dict)}
                labels={matchNodeLabels(dict)}
                status={m.status as 'pending' | 'bye' | 'live' | 'complete'}
                outcomeLabel={outcomeAbbreviation(m.outcome)}
                setColumns={3}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
    </>
  );
}

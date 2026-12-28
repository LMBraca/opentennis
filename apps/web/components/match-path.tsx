/**
 * Both players' runs through the draw, back to back.
 *
 * The rounds go down the middle and each player's results face inwards, so
 * "who had the harder week" is one glance across instead of two tabs.
 */

import { Fragment, type ReactNode } from 'react';
import Link from 'next/link';
import { roundLabel, sourceText } from '@/lib/draw-text';
import type { Dictionary } from '@/lib/i18n/dictionaries';
import type { PathCell, PathRow } from '@/lib/match-path';
import { outcomeAbbreviation } from '@/lib/match-result';
import type { MatchSideView } from '@/lib/player-queries';
import { LiveDot } from './category-chip';
import { scoreLine } from './match-card';
import { ResultMark } from './result-mark';
import styles from './match-path.module.css';

/** Full names, or what the slot is waiting on. */
export function sideName(side: MatchSideView | null | undefined, dict: Dictionary): string {
  if (side == null) return dict.undecided;
  if (side.isBye) return dict.bye;
  if (side.players.length > 0) return side.players.map((p) => p.fullName).join(' / ');
  return side.name ?? sourceText(side.source, dict) ?? dict.undecided;
}

function Cell({
  cell,
  resting,
  current,
  basePath,
  dict,
}: {
  readonly cell: PathCell | null;
  readonly resting: boolean;
  readonly current: boolean;
  readonly basePath: string;
  readonly dict: Dictionary;
}): ReactNode {
  if (cell === null) {
    return <div className={styles.cell}>{resting && <span className={styles.quiet}>{dict.restRound}</span>}</div>;
  }
  if (cell.match.status === 'bye') {
    return (
      <div className={styles.cell}>
        <span className={styles.quiet}>{dict.bye}</span>
      </div>
    );
  }

  const outcome = outcomeAbbreviation(cell.match.outcome);
  // One piece per set, so a narrow column breaks between sets and never inside one.
  const score = [...scoreLine(cell.match, cell.position).split(' '), outcome ?? ''].filter(Boolean);
  const mark = cell.mark !== null && <ResultMark mark={cell.mark} dict={dict} />;

  /* The scoreboard beside this already has the names and the score. */
  if (current) {
    return <div className={styles.cell}>{cell.mark === 'pending' ? null : mark}</div>;
  }

  return (
    <div className={styles.cell}>
      <Link className={styles.opponent} href={`${basePath}/m/${cell.match.id}`} prefetch={false}>
        {sideName(cell.opponent, dict)}
      </Link>
      {mark}
      {cell.match.status === 'live' ? (
        <span className={styles.score}>
          <LiveDot label={dict.live} />
        </span>
      ) : (
        score.length > 0 && (
          <span className={styles.score}>
            {score.map((part, i) => (
              <Fragment key={i}>
                {i > 0 && ' '}
                <span className={styles.set}>{part}</span>
              </Fragment>
            ))}
          </span>
        )
      )}
    </div>
  );
}

export function MatchPath({
  rows,
  sides,
  basePath,
  dict,
}: {
  readonly rows: readonly PathRow[];
  readonly sides: readonly [MatchSideView | undefined, MatchSideView | undefined];
  /** The draw's own path, `/t/slug/cat/seg`. */
  readonly basePath: string;
  readonly dict: Dictionary;
}): ReactNode {
  return (
    <section className={styles.path}>
      <h2 className={styles.title}>{dict.pathTitle}</h2>
      <div className={styles.heads}>
        <p className={styles.head}>{sideName(sides[0], dict)}</p>
        <p className={styles.head}>{sideName(sides[1], dict)}</p>
      </div>
      <ol className={styles.rounds}>
        {rows.map((row) => (
          <li key={row.key} className={styles.round} data-current={row.current ? 'true' : undefined}>
            <div className={styles.name}>
              <span className={styles.label}>{roundLabel(row.roundName, dict)}</span>
              {row.current && <span className={styles.here}>{dict.thisMatch}</span>}
            </div>
            {([0, 1] as const).map((i) => (
              <Cell
                key={i}
                cell={row.cells[i]}
                resting={row.resting[i]}
                current={row.current}
                basePath={basePath}
                dict={dict}
              />
            ))}
          </li>
        ))}
      </ol>
    </section>
  );
}

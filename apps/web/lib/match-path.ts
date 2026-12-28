/**
 * How the two sides of a match got to it, and what each did next.
 *
 * One row per round, newest first, with both sides on the same row so their
 * runs can be read against each other. Pure, so the alignment rules can be
 * tested without a database.
 */

import type { MatchDetail, MatchSideView } from './player-queries';
import type { ResultMark } from './standings-view';

export interface PathCell {
  readonly match: MatchDetail;
  /** The side of `match` this column's player is on. */
  readonly position: 0 | 1;
  readonly opponent: MatchSideView | null;
  /** Null for a bye: they went through and nobody won anything. */
  readonly mark: ResultMark | null;
}

export interface PathRow {
  readonly key: string;
  /** The stored English name. Render it with `roundLabel`. */
  readonly roundName: string;
  /** This row is the match the page is about. */
  readonly current: boolean;
  readonly cells: readonly [PathCell | null, PathCell | null];
  /** No match this round because their group has an odd number of players. */
  readonly resting: readonly [boolean, boolean];
}

function cellFor(match: MatchDetail, entrantId: string): PathCell | null {
  const mine = match.sides.find((s) => s.entrantId === entrantId);
  if (mine === undefined) return null;
  const mark =
    match.status === 'bye'
      ? null
      : match.status !== 'complete'
        ? 'pending'
        : mine.isWinner
          ? 'won'
          : 'lost';
  return {
    match,
    position: mine.position === 0 ? 0 : 1,
    opponent: match.sides.find((s) => s !== mine) ?? null,
    mark,
  };
}

/**
 * Empty when the only thing to show is the match itself: a first-round match
 * nobody has played has no path, and a panel saying so is noise.
 */
export function matchPath(match: MatchDetail, related: readonly MatchDetail[]): readonly PathRow[] {
  const entrantAt = (position: 0 | 1): string | null =>
    match.sides.find((s) => s.position === position)?.entrantId ?? null;
  const entrants = [entrantAt(0), entrantAt(1)] as const;

  /*
   * Stage before round. A consolation draw and a playoff after groups both
   * number their rounds from zero again. Latest first, and a Map keeps the
   * order it was filled in.
   */
  const rounds = new Map<string, MatchDetail[]>();
  const latestFirst = [...related].sort(
    (a, b) => b.stageOrder - a.stageOrder || b.roundIndex - a.roundIndex,
  );
  for (const m of latestFirst) {
    const key = `${m.stageOrder}:${m.roundIndex}`;
    rounds.set(key, [...(rounds.get(key) ?? []), m]);
  }

  const cellIn = (matches: readonly MatchDetail[], entrantId: string | null): PathCell | null => {
    if (entrantId === null) return null;
    for (const m of matches) {
      const cell = cellFor(m, entrantId);
      if (cell !== null) return cell;
    }
    return null;
  };

  const rows = [...rounds.entries()]
    .map(([key, matches]) => {
      const first = matches[0] as MatchDetail;
      const cells = [cellIn(matches, entrants[0]), cellIn(matches, entrants[1])] as const;
      /*
       * Only when this match is itself in that round robin, which puts both
       * players in one group. Two who meet in a playoff can come from groups
       * of different sizes, and the smaller one simply had fewer rounds.
       */
      const sharedGroup =
        match.stageKind === 'roundRobin' && first.stageOrder === match.stageOrder;
      const rest = (side: 0 | 1): boolean =>
        sharedGroup && entrants[side] !== null && cells[side] === null;
      return {
        key,
        roundName: first.roundName,
        current: matches.some((m) => m.id === match.id),
        cells,
        resting: [rest(0), rest(1)] as const,
      };
    })
    .filter((row) => row.cells[0] !== null || row.cells[1] !== null);

  if (rows.every((row) => row.current)) return [];
  return rows;
}

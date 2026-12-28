/**
 * A round robin group, as the table a player reads.
 *
 * The engine has computed standings and explained its tiebreaks since ENG-10
 * and nothing public ever asked it to: the Open draw showed fifteen match
 * cards and never said who was winning. This is the seam between the stored
 * rows and that engine. Pure, so the ordering rules can be tested without a
 * database.
 */

import {
  computeStandings,
  EngineError,
  rankStandings,
  type MatchOutcome,
  type MatchResultInput,
  type TiebreakRule,
} from '@opentennis/engine';
import type { DrawMatch, DrawRound } from './queries';

export type ResultMark = 'won' | 'lost' | 'pending';

export interface StandingRow {
  readonly entrantId: string;
  readonly name: string;
  readonly seed: number | null;
  /** Shared when the rules could not separate two rows. */
  readonly position: number;
  readonly played: number;
  readonly won: number;
  readonly lost: number;
  readonly points: number;
  readonly setsWon: number;
  readonly setsLost: number;
  /** One mark per match, in round order. */
  readonly history: readonly ResultMark[];
}

/** Why some rows with the same wins are in the order they are in. */
export interface TiebreakNote {
  readonly rule: TiebreakRule;
  /** In finishing order, so for two the one ahead is first. */
  readonly names: readonly string[];
}

export interface GroupStandings {
  readonly rows: readonly StandingRow[];
  readonly notes: readonly TiebreakNote[];
}

const OUTCOMES: readonly string[] = ['completed', 'retirement', 'walkover', 'default'];

function resultOf(match: DrawMatch, round: DrawRound): MatchResultInput | null {
  const a = match.sides.find((s) => s.position === 0)?.entrantId ?? null;
  const b = match.sides.find((s) => s.position === 1)?.entrantId ?? null;
  if (a === null || b === null || match.status !== 'complete') return null;
  return {
    matchId: match.id,
    side0EntrantId: a,
    side1EntrantId: b,
    outcome: (OUTCOMES.includes(match.outcome ?? '') ? match.outcome : 'completed') as MatchOutcome,
    winnerEntrantId: match.winnerEntrantId,
    sets: match.sets,
    format: round.format,
  };
}

/**
 * The table for one group's rounds, or null when there is nothing to rank.
 *
 * Null before the first result: everyone level on zero is not a standing,
 * and asking the tiebreaks to order it would draw lots on an empty group.
 *
 * Null, too, when a stored score does not fit the format it is stored under
 * (the format was changed after results went in). The matches underneath are
 * still right, and a draw page without its table beats a draw page that 500s.
 */
export function groupStandings(rounds: readonly DrawRound[]): GroupStandings | null {
  const ordered = [...rounds].sort((x, y) => x.roundIndex - y.roundIndex);
  const format = ordered[0]?.format;
  if (format === undefined) return null;

  const entrants = new Map<string, { name: string; seed: number | null }>();
  const history = new Map<string, ResultMark[]>();
  const results: MatchResultInput[] = [];

  for (const round of ordered) {
    for (const match of round.matches) {
      if (match.status === 'bye') continue;
      const result = resultOf(match, round);
      if (result !== null) results.push(result);
      for (const side of match.sides) {
        if (side.entrantId === null || side.name === null) continue;
        entrants.set(side.entrantId, { name: side.name, seed: side.seed });
        const marks = history.get(side.entrantId) ?? [];
        marks.push(
          result === null ? 'pending' : match.winnerEntrantId === side.entrantId ? 'won' : 'lost',
        );
        history.set(side.entrantId, marks);
      }
    }
  }
  if (results.length === 0) return null;

  const ids = [...entrants.keys()];
  const nameOf = (id: string): string => entrants.get(id)?.name ?? '';

  try {
    const ranked = rankStandings({
      table: computeStandings({ entrantIds: ids, results, format }),
    });

    /*
     * The engine always returns a full order, drawing lots when the rules run
     * out. A seeded shuffle is a fair way for an organizer to settle a draw;
     * printed as "3rd" and "4th" to a visitor it is a result that never
     * happened. Rows only lots could separate share a position instead.
     */
    const position = new Map(ranked.standings.map((r) => [r.entrantId, r.rank]));
    for (const step of ranked.trace) {
      if (step.rule !== 'lots') continue;
      const shared = Math.min(...step.tiedEntrants.map((id) => position.get(id) ?? Infinity));
      for (const id of step.tiedEntrants) position.set(id, shared);
    }

    return {
      rows: ranked.standings.map((r) => ({
        entrantId: r.entrantId,
        name: nameOf(r.entrantId),
        seed: entrants.get(r.entrantId)?.seed ?? null,
        position: position.get(r.entrantId) ?? r.rank,
        played: r.matchesPlayed,
        won: r.matchesWon,
        lost: r.matchesLost,
        points: r.points,
        setsWon: r.setsWon,
        setsLost: r.setsLost,
        history: history.get(r.entrantId) ?? [],
      })),
      // Named in finishing order, so the sentence reads down the table.
      notes: ranked.trace.map((step) => ({
        rule: step.rule,
        names: ranked.standings
          .filter((r) => step.tiedEntrants.includes(r.entrantId))
          .map((r) => nameOf(r.entrantId)),
      })),
    };
  } catch (error) {
    if (error instanceof EngineError) return null;
    throw error;
  }
}

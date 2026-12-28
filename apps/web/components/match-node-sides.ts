/**
 * A stored match, as the two sides a match node draws.
 *
 * One function for every surface that renders a node. The bracket and the
 * round robin view each had their own copy, and the copies drifted: the
 * round robin one never passed tiebreak points or the outcome, so a 7-6 lost
 * its superscript and a retirement read as a normal win.
 */

import type { DrawMatch } from '@/lib/queries';
import { sourceText } from '@/lib/draw-text';
import type { Dictionary } from '@/lib/i18n/dictionaries';
import type { MatchNodeSide } from './match-node';

/** The parts of a match a node needs. Both draw and match queries fit it. */
export interface NodeMatch {
  readonly winnerEntrantId: string | null;
  readonly sides: ReadonlyArray<
    Pick<DrawMatch['sides'][number], 'position' | 'entrantId' | 'name' | 'seed' | 'source'>
  >;
  readonly sets: DrawMatch['sets'];
}

export function toNodeSides(
  match: NodeMatch,
  dict: Dictionary,
): readonly [MatchNodeSide, MatchNodeSide] {
  const build = (position: 0 | 1): MatchNodeSide => {
    const side = match.sides.find((s) => s.position === position);
    const scores = match.sets.map((s) => (position === 0 ? s.side0Games : s.side1Games));
    const tiebreaks = match.sets.map((s) =>
      position === 0 ? s.side0TiebreakPoints : s.side1TiebreakPoints,
    );
    return {
      name: side?.name ?? null,
      seed: side?.seed ?? null,
      sourceLabel: sourceText(side?.source ?? null, dict),
      scores: scores.length > 0 ? scores : undefined,
      tiebreaks: tiebreaks.length > 0 ? tiebreaks : undefined,
      isWinner: match.winnerEntrantId !== null && side?.entrantId === match.winnerEntrantId,
    };
  };
  return [build(0), build(1)];
}

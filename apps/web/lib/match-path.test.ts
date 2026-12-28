import { describe, expect, it } from 'vitest';
import { matchPath } from './match-path';
import type { MatchDetail, MatchSideView } from './player-queries';

function side(position: number, entrantId: string | null, isWinner = false): MatchSideView {
  return {
    position,
    entrantId,
    name: entrantId,
    seed: null,
    isWinner,
    isBye: false,
    players: [],
    source: null,
  };
}

function match(
  id: string,
  round: number,
  a: string | null,
  b: string | null,
  winner: string | null,
  over: Partial<MatchDetail> = {},
): MatchDetail {
  return {
    id,
    status: winner === null ? 'pending' : 'complete',
    outcome: winner === null ? null : 'completed',
    scheduledAt: null,
    courtName: null,
    roundName: `Round ${round + 1}`,
    roundIndex: round,
    stageKind: 'singleElimination',
    stageOrder: 0,
    tournamentName: 'Copa',
    tournamentSlug: 'copa',
    tournamentStatus: 'inProgress',
    categoryCode: 'A',
    categorySlug: 'a',
    discipline: 'singles',
    division: 'open',
    sides: [side(0, a, winner !== null && a === winner), side(1, b, winner !== null && b === winner)],
    sets: [],
    ...over,
  };
}

describe('matchPath', () => {
  it('says nothing about a match with nothing either side of it', () => {
    const only = match('m', 0, 'ana', 'beto', null);
    expect(matchPath(only, [only])).toEqual([]);
  });

  it('puts both runs on the same rounds, newest first, each from its own side', () => {
    const semi = match('sf', 1, 'ana', 'beto', 'ana');
    const rows = matchPath(semi, [
      match('q1', 0, 'caro', 'ana', 'ana'),
      match('q2', 0, 'beto', 'dani', 'beto'),
      match('f', 2, 'eva', 'ana', null),
      semi,
    ]);
    expect(rows.map((r) => [r.roundName, r.current])).toEqual([
      ['Round 3', false],
      ['Round 2', true],
      ['Round 1', false],
    ]);
    // Beto lost the semifinal, so the final has nothing in his column.
    expect(rows[0]?.cells[0]?.opponent?.name).toBe('eva');
    expect(rows[0]?.cells[0]?.mark).toBe('pending');
    expect(rows[0]?.cells[1]).toBeNull();
    expect(rows[1]?.cells.map((c) => c?.mark)).toEqual(['won', 'lost']);
    // Ana was listed second in her quarterfinal: the score must be read from there.
    expect(rows[2]?.cells[0]?.position).toBe(1);
    expect(rows[2]?.cells.map((c) => c?.opponent?.name)).toEqual(['caro', 'dani']);
  });

  it('files a consolation round after the main draw, not beside it', () => {
    const consolation = match('c', 0, 'ana', 'beto', null, { stageOrder: 1 });
    const rows = matchPath(consolation, [
      match('q1', 0, 'ana', 'caro', 'caro'),
      match('q2', 0, 'beto', 'dani', 'dani'),
      consolation,
    ]);
    expect(rows.map((r) => r.current)).toEqual([true, false]);
    expect(rows[1]?.cells.map((c) => c?.mark)).toEqual(['lost', 'lost']);
  });

  it('marks a bye as neither won nor lost', () => {
    const next = match('r2', 1, 'ana', 'beto', null);
    const rows = matchPath(next, [
      match('r1', 0, 'ana', null, 'ana', { status: 'bye' }),
      match('r1b', 0, 'beto', 'caro', 'beto'),
      next,
    ]);
    expect(rows[1]?.cells[0]?.mark).toBeNull();
  });

  it('calls a gap a rest only inside a round robin', () => {
    const group = { stageKind: 'roundRobin' };
    const now = match('g2', 1, 'ana', 'beto', null, group);
    const rows = matchPath(now, [match('g1', 0, 'ana', 'caro', 'ana', group), now]);
    expect(rows[1]?.resting).toEqual([false, true]);

    const final = match('f', 1, 'ana', 'beto', null);
    const knockout = matchPath(final, [match('s', 0, 'ana', 'caro', 'ana'), final]);
    expect(knockout[1]?.resting).toEqual([false, false]);
  });
});

import { describe, expect, it } from 'vitest';
import { SCORING_PRESETS } from '@opentennis/engine';
import { groupStandings } from './standings-view';
import type { DrawMatch, DrawRound } from './queries';

const NAMES: Record<string, string> = { a: 'Ana', b: 'Beto', c: 'Caro', d: 'Dani' };

type Score = readonly (readonly [number, number])[];

function match(
  a: string,
  b: string,
  score: Score | null,
  over: Partial<DrawMatch> = {},
): DrawMatch {
  const sets = (score ?? []).map(([x, y]) => ({
    side0Games: x,
    side1Games: y,
    side0TiebreakPoints: null,
    side1TiebreakPoints: null,
  }));
  const won0 = sets.filter((s) => s.side0Games > s.side1Games).length;
  return {
    id: `${a}${b}`,
    engineMatchId: `${a}${b}`,
    slotIndex: 0,
    status: score === null ? 'pending' : 'complete',
    outcome: score === null ? null : 'completed',
    winnerEntrantId: score === null ? null : won0 * 2 > sets.length ? a : b,
    sides: [a, b].map((id, position) => ({
      position,
      entrantId: id,
      name: NAMES[id] ?? id,
      seed: null,
      source: null,
    })),
    sets,
    ...over,
  };
}

function round(roundIndex: number, matches: DrawMatch[], over: Partial<DrawRound> = {}): DrawRound {
  return {
    id: `r${roundIndex}`,
    name: `Round ${roundIndex + 1}`,
    roundIndex,
    kind: 'main',
    groupId: 'g1',
    format: SCORING_PRESETS.bestOf3,
    matches,
    ...over,
  };
}

const STRAIGHT: Score = [[6, 1], [6, 1]];

describe('groupStandings', () => {
  it('has nothing to say before the first result', () => {
    expect(groupStandings([])).toBeNull();
    expect(groupStandings([round(0, [match('a', 'b', null)])])).toBeNull();
  });

  it('orders by wins and lists each result in round order', () => {
    const table = groupStandings([
      // Out of order on purpose: the marks follow the round, not the array.
      round(1, [match('a', 'c', STRAIGHT)]),
      round(0, [match('b', 'a', STRAIGHT)]),
      round(2, [match('b', 'c', null)]),
    ]);
    const ana = table?.rows.find((r) => r.name === 'Ana');
    expect(ana).toMatchObject({ played: 2, won: 1, lost: 1, points: 1, history: ['lost', 'won'] });
    expect(table?.rows.find((r) => r.name === 'Caro')).toMatchObject({
      played: 1,
      history: ['lost', 'pending'],
    });
    expect(table?.rows.at(-1)?.name).toBe('Caro');
  });

  it('puts the winner of their own match first and says why', () => {
    // Ana and Beto finish level on two wins; Beto beat Ana.
    const table = groupStandings([
      round(0, [match('b', 'a', STRAIGHT), match('c', 'd', STRAIGHT)]),
      round(1, [match('a', 'c', STRAIGHT), match('b', 'd', STRAIGHT)]),
      round(2, [match('a', 'd', STRAIGHT), match('c', 'b', [[6, 4], [6, 4]])]),
    ]);
    // Three level on two wins, so sets decide first and games after that.
    expect(table?.rows.map((r) => r.won)).toEqual([2, 2, 2, 0]);
    expect(table?.notes.length).toBeGreaterThan(0);

    const pair = groupStandings([
      round(0, [match('b', 'a', STRAIGHT)]),
      round(1, [match('a', 'c', STRAIGHT)]),
      round(2, [match('c', 'b', null)]),
    ]);
    expect(pair?.rows.slice(0, 2).map((r) => r.name)).toEqual(['Beto', 'Ana']);
    expect(pair?.notes).toEqual([{ rule: 'headToHead', names: ['Beto', 'Ana'] }]);
  });

  it('gives rows only a coin toss could separate the same position', () => {
    // A perfect cycle: everyone beats one and loses to one by the same score.
    const table = groupStandings([
      round(0, [match('a', 'b', STRAIGHT)]),
      round(1, [match('b', 'c', STRAIGHT)]),
      round(2, [match('c', 'a', STRAIGHT)]),
    ]);
    expect(table?.rows.map((r) => r.position)).toEqual([1, 1, 1]);
    expect(table?.notes.map((n) => n.rule)).toEqual(['lots']);
  });

  it('counts a walkover as a win without inventing sets', () => {
    const table = groupStandings([
      round(0, [match('a', 'b', [], { outcome: 'walkover', winnerEntrantId: 'a' })]),
    ]);
    expect(table?.rows[0]).toMatchObject({ name: 'Ana', won: 1, setsWon: 0, history: ['won'] });
  });

  it('reads a round with its own scoring under that scoring', () => {
    const table = groupStandings([
      round(0, [match('a', 'b', STRAIGHT)]),
      round(1, [match('a', 'c', [[8, 3]])], { format: SCORING_PRESETS.proSet8 }),
    ]);
    expect(table?.rows[0]).toMatchObject({ name: 'Ana', won: 2, setsWon: 3 });
  });

  it('gives up on the table, not the page, when a score does not fit the format', () => {
    expect(groupStandings([round(0, [match('a', 'b', [[8, 3]])])])).toBeNull();
  });
});

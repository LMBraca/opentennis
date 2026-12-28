import { describe, expect, it } from 'vitest';
import { courtColumns, pickDay, type Placed } from './order-of-play-view';

const DAYS = ['2026-12-26', '2026-12-28', '2026-12-29'];

describe('pickDay', () => {
  it('opens the day that was asked for', () => {
    expect(pickDay(DAYS, '2026-12-26', '2026-12-29')).toBe('2026-12-26');
  });

  it('ignores a day with no matches, or anything else typed into the URL', () => {
    expect(pickDay(DAYS, '2026-12-27', '2026-12-28')).toBe('2026-12-28');
    expect(pickDay(DAYS, 'nonsense', '2026-12-28')).toBe('2026-12-28');
  });

  it('falls to the next day of play, then to the last one', () => {
    expect(pickDay(DAYS, null, '2026-12-27')).toBe('2026-12-28');
    expect(pickDay(DAYS, null, '2027-01-15')).toBe('2026-12-29');
    expect(pickDay([], null, '2026-12-27')).toBeNull();
  });
});

function at(hour: number, courtName: string | null, courtOrder: number | null = null): Placed {
  return { scheduledAt: new Date(Date.UTC(2026, 11, 28, hour)), courtName, courtOrder };
}

describe('courtColumns', () => {
  it('follows the club order of courts and runs each one down the day', () => {
    const columns = courtColumns([
      at(12, 'Estadio', 0),
      at(9, 'Cancha 1', 1),
      at(8, 'Estadio', 0),
      at(8, null),
    ]);
    expect(columns.map((c) => c.court)).toEqual(['Estadio', 'Cancha 1', null]);
    expect(columns[0]?.matches.map((m) => m.scheduledAt.getUTCHours())).toEqual([8, 12]);
  });

  it('counts, rather than spells, when courts share an order', () => {
    const columns = courtColumns([at(8, 'Cancha 10'), at(8, 'Cancha 2'), at(8, 'Cancha 1')]);
    expect(columns.map((c) => c.court)).toEqual(['Cancha 1', 'Cancha 2', 'Cancha 10']);
  });
});

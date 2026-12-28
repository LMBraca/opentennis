/**
 * Laying a day of matches out by court. Pure: no database, no clock.
 */

/** What the layout needs to know about a match. */
export interface Placed {
  readonly scheduledAt: Date;
  readonly courtName: string | null;
  readonly courtOrder: number | null;
}

/**
 * Which day to open on.
 *
 * What was asked for, if it is a day with matches. Otherwise today, or the
 * next day there is play, or the last one once the tournament is over: a
 * link shared on Friday still opens somewhere useful on Monday.
 *
 * `days` are "2026-12-28" keys in ascending order, which compare as text.
 */
export function pickDay(
  days: readonly string[],
  asked: string | null,
  today: string,
): string | null {
  if (asked !== null && days.includes(asked)) return asked;
  return days.find((day) => day >= today) ?? days.at(-1) ?? null;
}

export interface CourtColumn<T> {
  /** Null for matches with a time and no court yet. Always the last column. */
  readonly court: string | null;
  readonly matches: readonly T[];
}

/** One column per court in the club's own order, each running down the day. */
export function courtColumns<T extends Placed>(matches: readonly T[]): readonly CourtColumn<T>[] {
  const byCourt = new Map<string | null, T[]>();
  for (const match of matches) {
    byCourt.set(match.courtName, [...(byCourt.get(match.courtName) ?? []), match]);
  }
  return [...byCourt.entries()]
    .map(([court, list]) => ({
      court,
      order: list[0]?.courtOrder ?? null,
      matches: [...list].sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime()),
    }))
    .sort((a, b) => {
      if (a.court === null || b.court === null) return a.court === null ? 1 : -1;
      return (
        (a.order ?? Infinity) - (b.order ?? Infinity) ||
        // Natural order, so Cancha 10 does not land between 1 and 2.
        a.court.localeCompare(b.court, 'es', { numeric: true })
      );
    })
    .map(({ court, matches: list }) => ({ court, matches: list }));
}

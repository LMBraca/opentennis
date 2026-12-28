/**
 * Who plays when, and where.
 *
 * One read for the two pages that show it: the organizer's printable sheet
 * and the public order of play. They used to be one page, and that page was
 * behind a login, so the question every player asks had an answer only the
 * organizer could see. Two copies of this query would eventually disagree
 * about a court, which is the one thing they must never do.
 */

import 'server-only';
import { and, asc, eq, inArray, isNotNull, ne } from 'drizzle-orm';
import { schema } from '@opentennis/db';
import { db } from './db';
import { fullPlayerName, isDevelopmentFixturePlayer } from './player-name';
import { sourceFor, type DrawMatch, type DrawSide } from './queries';
import { reconcileScheduleDisplay } from './schedule-display';

export interface OrderSide extends DrawSide {
  /** Surnames only, for the printed sheet. */
  readonly shortName: string | null;
}

export interface OrderMatch {
  readonly id: string;
  readonly status: string;
  readonly outcome: string | null;
  readonly winnerEntrantId: string | null;
  readonly scheduledAt: Date;
  readonly courtName: string | null;
  readonly courtOrder: number | null;
  readonly roundName: string;
  readonly categoryCode: string;
  readonly categorySlug: string;
  readonly discipline: string;
  readonly division: string;
  readonly sides: readonly OrderSide[];
  readonly sets: DrawMatch['sets'];
}

export interface OrderOfPlay {
  /** Matches with a time, earliest first. */
  readonly matches: readonly OrderMatch[];
  /**
   * How much of the tournament is NOT here. Showing a partial order of play
   * without saying so is how a player misses a match.
   */
  readonly unscheduledCount: number;
}

/** Whether there is an order of play to link to at all. */
export async function hasOrderOfPlay(tournamentId: string): Promise<boolean> {
  const rows = await db()
    .select({ id: schema.matches.id })
    .from(schema.matches)
    .where(
      and(
        eq(schema.matches.tournamentId, tournamentId),
        isNotNull(schema.matches.scheduledAt),
        ne(schema.matches.status, 'bye'),
      ),
    )
    .limit(1);
  return rows.length > 0;
}

export async function loadOrderOfPlay(tournament: {
  readonly id: string;
  readonly matchMinutes: number;
  readonly minRestMinutes: number;
}): Promise<OrderOfPlay> {
  const [rows, sides, playerRows] = await Promise.all([
    db()
      .select({
        id: schema.matches.id,
        eventId: schema.matches.eventId,
        slotIndex: schema.matches.slotIndex,
        scheduledAt: schema.matches.scheduledAt,
        status: schema.matches.status,
        outcome: schema.matches.outcome,
        winnerEntrantId: schema.matches.winnerEntrantId,
        completedAt: schema.matches.completedAt,
        courtName: schema.courts.name,
        courtOrder: schema.courts.sortOrder,
        roundName: schema.rounds.name,
        groupId: schema.rounds.groupId,
        categoryCode: schema.categories.code,
        categorySlug: schema.categories.slug,
        discipline: schema.events.discipline,
        division: schema.events.division,
      })
      .from(schema.matches)
      .innerJoin(schema.events, eq(schema.events.id, schema.matches.eventId))
      .innerJoin(schema.categories, eq(schema.categories.id, schema.events.categoryId))
      .leftJoin(schema.rounds, eq(schema.rounds.id, schema.matches.roundId))
      .leftJoin(schema.courts, eq(schema.courts.id, schema.matches.courtId))
      .where(eq(schema.matches.tournamentId, tournament.id))
      .orderBy(asc(schema.matches.scheduledAt)),
    db()
      .select({
        id: schema.matchSides.id,
        matchId: schema.matchSides.matchId,
        position: schema.matchSides.position,
        entrantId: schema.matchSides.entrantId,
        sourceKind: schema.matchSides.sourceKind,
        sourceMatchId: schema.matchSides.sourceMatchId,
        sourceGroupId: schema.matchSides.sourceGroupId,
        sourceRank: schema.matchSides.sourceRank,
        sourceGroupName: schema.groups.name,
      })
      .from(schema.matchSides)
      .innerJoin(schema.matches, eq(schema.matches.id, schema.matchSides.matchId))
      .leftJoin(schema.groups, eq(schema.groups.id, schema.matchSides.sourceGroupId))
      .where(eq(schema.matches.tournamentId, tournament.id))
      .orderBy(asc(schema.matchSides.position)),
    db()
      .select({
        entrantId: schema.entrantPlayers.entrantId,
        firstName: schema.players.firstName,
        lastName: schema.players.lastName,
        seed: schema.entrants.seed,
      })
      .from(schema.entrantPlayers)
      .innerJoin(schema.players, eq(schema.players.id, schema.entrantPlayers.playerId))
      .innerJoin(schema.entrants, eq(schema.entrants.id, schema.entrantPlayers.entrantId))
      .innerJoin(schema.events, eq(schema.events.id, schema.entrants.eventId))
      .where(eq(schema.events.tournamentId, tournament.id))
      .orderBy(asc(schema.entrantPlayers.position)),
  ]);

  const presentation = reconcileScheduleDisplay(
    rows,
    sides,
    new Map(
      rows.map((row) => [
        row.eventId,
        { matchMinutes: tournament.matchMinutes, minRestMinutes: tournament.minRestMinutes },
      ]),
    ),
  );
  const presentedRows = rows.map((row) => ({ ...row, ...presentation.matches.get(row.id) }));
  const entrantBySide = new Map(presentation.sides.map((side) => [side.id, side.entrantId]));

  /*
   * Byes are excluded from both numbers: nobody turns up for one, so it
   * needs no time, and counting it would make a complete schedule look
   * incomplete.
   */
  const noCourtMatches = new Set(
    sides.filter((side) => side.sourceKind === 'bye').map((side) => side.matchId),
  );
  const playable = presentedRows.filter(
    (row) => !noCourtMatches.has(row.id) && row.status !== 'bye',
  );
  const listed = playable.flatMap((row) =>
    row.scheduledAt === null ? [] : [{ ...row, scheduledAt: row.scheduledAt }],
  );

  const setRows =
    listed.length === 0
      ? []
      : await db()
          .select({
            matchId: schema.sets.matchId,
            side0Games: schema.sets.side0Games,
            side1Games: schema.sets.side1Games,
            side0TiebreakPoints: schema.sets.side0TiebreakPoints,
            side1TiebreakPoints: schema.sets.side1TiebreakPoints,
          })
          .from(schema.sets)
          .where(
            inArray(
              schema.sets.matchId,
              listed.map((row) => row.id),
            ),
          )
          .orderBy(asc(schema.sets.setIndex));
  const setsBy = new Map<string, DrawMatch['sets'][number][]>();
  for (const { matchId, ...set } of setRows) {
    setsBy.set(matchId, [...(setsBy.get(matchId) ?? []), set]);
  }

  const people = new Map<string, { full: string[]; short: string[]; seed: number | null }>();
  for (const row of playerRows) {
    if (isDevelopmentFixturePlayer(row.firstName, row.lastName)) continue;
    const entry = people.get(row.entrantId) ?? { full: [], short: [], seed: row.seed };
    entry.full.push(fullPlayerName(row.firstName, row.lastName));
    entry.short.push(row.lastName);
    people.set(row.entrantId, entry);
  }

  const roundNameBy = new Map(
    rows.flatMap((row) => (row.roundName === null ? [] : [[row.id, row.roundName] as const])),
  );
  const slotBy = new Map(rows.map((row) => [row.id, row.slotIndex]));
  const groupNameBy = new Map(
    sides.flatMap((side) =>
      side.sourceGroupId === null || side.sourceGroupName === null
        ? []
        : [[side.sourceGroupId, side.sourceGroupName] as const],
    ),
  );

  const sidesBy = new Map<string, OrderSide[]>();
  for (const side of sides) {
    const entrantId = entrantBySide.get(side.id) ?? null;
    const entrant = entrantId === null ? undefined : people.get(entrantId);
    const list = sidesBy.get(side.matchId) ?? [];
    list.push({
      position: side.position,
      entrantId: entrant === undefined ? null : entrantId,
      name: entrant?.full.join(' / ') ?? null,
      shortName: entrant?.short.join(' / ') ?? null,
      seed: entrant?.seed ?? null,
      source: sourceFor(
        side.sourceKind,
        side.sourceMatchId,
        side.sourceRank,
        roundNameBy,
        slotBy,
        groupNameBy,
        side.sourceGroupId,
      ),
    });
    sidesBy.set(side.matchId, list);
  }

  return {
    matches: listed.map((row) => ({
      id: row.id,
      status: row.status,
      outcome: row.outcome,
      winnerEntrantId: row.winnerEntrantId,
      scheduledAt: row.scheduledAt,
      courtName: row.courtName,
      courtOrder: row.courtOrder,
      roundName: row.roundName ?? '',
      categoryCode: row.categoryCode,
      categorySlug: row.categorySlug,
      discipline: row.discipline,
      division: row.division,
      sides: sidesBy.get(row.id) ?? [],
      sets: setsBy.get(row.id) ?? [],
    })),
    unscheduledCount: playable.length - listed.length,
  };
}

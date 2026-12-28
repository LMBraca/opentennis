/**
 * The public order of play: what is on today, and on which court.
 *
 * Laid out by court, unlike the organizer's sheet, which runs by time. A
 * player standing at the club knows which court they were sent to and wants
 * to see what is on it now and what is next; the sheet on the wall is read
 * by somebody looking for their own name.
 *
 * The day is in the URL, so "look at Saturday" can be sent to someone, and
 * the page needs no JavaScript to change it.
 */

import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { and, eq } from 'drizzle-orm';
import { schema } from '@opentennis/db';
import { db, orgId } from '@/lib/db';
import { drawLabel, drawSegment, type Discipline, type Division } from '@/lib/divisions';
import { matchNodeLabels, roundLabel } from '@/lib/draw-text';
import { currentLocale } from '@/lib/i18n/server';
import { dictionary, fill, intlLocale } from '@/lib/i18n/dictionaries';
import { outcomeAbbreviation } from '@/lib/match-result';
import { loadOrderOfPlay, type OrderMatch } from '@/lib/order-of-play';
import { courtColumns, pickDay } from '@/lib/order-of-play-view';
import { listDraws } from '@/lib/queries';
import {
  sentenceCase,
  tournamentDateRange,
  venueDateFormatter,
  venueDayKey,
  venueShortDayFormatter,
  venueTimeFormatter,
} from '@/lib/venue-time';
import { LiveDot } from '@/components/category-chip';
import { DrawSwitcher } from '@/components/draw-switcher';
import { LanguageToggle } from '@/components/language-toggle';
import { LiveUpdates } from '@/components/live-updates';
import { MatchNode } from '@/components/match-node';
import { toNodeSides } from '@/components/match-node-sides';
import { PageHeader, PageBody } from '@/components/page-header';
import { Photo } from '@/components/photo';
import { PlaceLine } from '@/components/place-line';
import styles from './order.module.css';

export const dynamic = 'force-dynamic';

interface Params {
  readonly params: Promise<{ slug: string }>;
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}

async function loadTournament(slug: string) {
  const rows = await db()
    .select({
      id: schema.tournaments.id,
      name: schema.tournaments.name,
      status: schema.tournaments.status,
      visibility: schema.tournaments.visibility,
      startDate: schema.tournaments.startDate,
      endDate: schema.tournaments.endDate,
      matchMinutes: schema.tournaments.matchMinutes,
      minRestMinutes: schema.tournaments.minRestMinutes,
    })
    .from(schema.tournaments)
    .where(and(eq(schema.tournaments.organizationId, orgId()), eq(schema.tournaments.slug, slug)))
    .limit(1);
  const tournament = rows[0];
  // 404 rather than 403, as on /t/:slug: that a draft exists is not public.
  return tournament === undefined || tournament.visibility === 'draft' ? null : tournament;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const dict = dictionary(await currentLocale());
  const tournament = await loadTournament(slug);
  return {
    title:
      tournament === null ? dict.notFoundTitle : `${dict.orderOfPlay} · ${tournament.name}`,
  };
}

export default async function PublicOrderOfPlayPage({ params, searchParams }: Params) {
  const { slug } = await params;
  const asked = (await searchParams)['day'];
  const tournament = await loadTournament(slug);
  if (tournament === null) notFound();

  const locale = await currentLocale();
  const dict = dictionary(locale);
  const intl = intlLocale(locale);
  const [draws, { matches, unscheduledCount }] = await Promise.all([
    listDraws(tournament.id),
    loadOrderOfPlay(tournament),
  ]);

  const byDay = new Map<string, OrderMatch[]>();
  for (const match of matches) {
    const key = venueDayKey(match.scheduledAt);
    byDay.set(key, [...(byDay.get(key) ?? []), match]);
  }
  const days = [...byDay.keys()].sort();
  const today = venueDayKey(new Date());
  const day = pickDay(days, typeof asked === 'string' ? asked : null, today);
  const shown = day === null ? [] : (byDay.get(day) ?? []);
  const first = shown[0];

  const time = venueTimeFormatter(intl);
  const labels = matchNodeLabels(dict);
  const acceptsResults =
    tournament.status === 'published' || tournament.status === 'inProgress';

  return (
    <main className={styles.page}>
      <PageHeader
        place={
          <PlaceLine
            date={tournamentDateRange(tournament.startDate, tournament.endDate, intl)}
            dict={dict}
          />
        }
        back={{ href: `/t/${slug}`, label: tournament.name }}
        title={dict.orderOfPlay}
        actions={<LanguageToggle active={locale} />}
      />

      <div className={styles.switcher}>
        <DrawSwitcher
          tournamentSlug={slug}
          draws={draws}
          activeCategorySlug={null}
          activeDiscipline={null}
          order={{ label: dict.orderOfPlay, active: true }}
          labels={dict}
        />
      </div>

      <PageBody>
        {first === undefined ? (
          <p className={styles.empty}>{dict.scheduleNotPublished}</p>
        ) : (
          <>
            <div className={styles.top}>
              <div className={styles.topText}>
                {days.length > 1 && (
                  <nav className={styles.days} aria-label={dict.days}>
                    {days.map((key) => {
                      const when = byDay.get(key)?.[0]?.scheduledAt ?? first.scheduledAt;
                      const parts = venueShortDayFormatter(intl).formatToParts(when);
                      const part = (type: string): string =>
                        parts.find((p) => p.type === type)?.value ?? '';
                      return (
                        <Link
                          key={key}
                          href={`/t/${slug}/order?day=${key}`}
                          className={styles.dayLink}
                          aria-current={key === day ? 'date' : undefined}
                          aria-label={venueDateFormatter(intl).format(when)}
                        >
                          <span className={styles.weekday}>
                            {key === today ? dict.today : sentenceCase(part('weekday'))}
                          </span>
                          <span className={styles.dayNumber}>{part('day')}</span>
                        </Link>
                      );
                    })}
                  </nav>
                )}

                <div className={styles.head}>
                  <h2 className={styles.date}>
                    {sentenceCase(venueDateFormatter(intl).format(first.scheduledAt))}
                  </h2>
                  {acceptsResults && (
                    <LiveUpdates
                      href={`/api/live/${slug}`}
                      labels={{
                        live: dict.liveAuto,
                        reconnecting: dict.liveReconnecting,
                        stopped: dict.liveStopped,
                      }}
                    />
                  )}
                </div>
              </div>
              <Photo name="courtFromAbove" sizes="34rem" className={styles.photo} />
            </div>

            <div className={styles.courts}>
              {courtColumns(shown).map((column) => (
                <section key={column.court ?? 'none'} className={styles.court}>
                  <h3 className={styles.courtName}>{column.court ?? dict.courtToConfirm}</h3>
                  <ol className={styles.matches}>
                    {column.matches.map((match) => {
                      const segment = drawSegment(
                        match.division as Division,
                        match.discipline as Discipline,
                      );
                      return (
                        <li key={match.id} className={styles.match} data-status={match.status}>
                          <div className={styles.matchHead}>
                            <span className={styles.time}>{time.format(match.scheduledAt)}</span>
                            {match.status === 'live' && <LiveDot label={dict.live} />}
                            {match.status === 'complete' && (
                              <span className={styles.done}>{dict.finished}</span>
                            )}
                          </div>
                          <div className={styles.what}>
                            <span className={styles.draw}>
                              {drawLabel(
                                match.categoryCode,
                                match.division as Division,
                                match.discipline as Discipline,
                                dict,
                              )}
                            </span>
                            {match.roundName !== '' && (
                              <span>{roundLabel(match.roundName, dict)}</span>
                            )}
                          </div>
                          <MatchNode
                            href={`/t/${slug}/${match.categorySlug}/${segment}/m/${match.id}`}
                            sides={toNodeSides(match, dict)}
                            labels={labels}
                            status={match.status as 'pending'}
                            outcomeLabel={outcomeAbbreviation(match.outcome)}
                            setColumns={3}
                          />
                        </li>
                      );
                    })}
                  </ol>
                </section>
              ))}
            </div>

            {unscheduledCount > 0 && (
              <p className={styles.partial}>
                {unscheduledCount === 1
                  ? dict.unscheduled1
                  : fill(dict.unscheduledN, { n: String(unscheduledCount) })}
              </p>
            )}
          </>
        )}
      </PageBody>
    </main>
  );
}

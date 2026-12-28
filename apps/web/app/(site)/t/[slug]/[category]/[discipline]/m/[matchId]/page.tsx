/**
 * PUB-6 — the match page.
 *
 * A bracket node has room for two surnames and a score. This has room for
 * the rest: a scoreboard you can read across a table, when and where it is
 * played, and how both sides got here. It is a ROUTE rather than a dialog so
 * it can be linked — the thing a player sends to the person they just beat.
 */

import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { loadMatchPage, type MatchDetail } from '@/lib/player-queries';
import { drawLabel, drawSegment, parseDrawSegment, type Discipline, type Division } from '@/lib/divisions';
import { currentLocale } from '@/lib/i18n/server';
import { dictionary, intlLocale, type Dictionary, type Locale } from '@/lib/i18n/dictionaries';
import { matchResultSentence, roundLabel } from '@/lib/draw-text';
import { matchPath } from '@/lib/match-path';
import { outcomeAbbreviation } from '@/lib/match-result';
import { sentenceCase, venueDateFormatter, venueTimeFormatter } from '@/lib/venue-time';
import { MatchPath, sideName } from '@/components/match-path';
import { LanguageToggle } from '@/components/language-toggle';
import { LiveUpdates } from '@/components/live-updates';
import { PageHeader, PageBody } from '@/components/page-header';
import { Photo } from '@/components/photo';
import styles from './match.module.css';

export const dynamic = 'force-dynamic';

interface Params {
  readonly params: Promise<{
    slug: string;
    category: string;
    discipline: string;
    matchId: string;
  }>;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { matchId } = await params;
  const data = await loadMatchPage(matchId);
  if (data === null) return { title: dictionary(await currentLocale()).match };
  const names = data.match.sides.map((s) => s.name ?? '—').join(' v ');
  return { title: `${names} · ${data.match.tournamentName}` };
}

function Scoreboard({
  match,
  dict,
  locale,
}: {
  readonly match: MatchDetail;
  readonly dict: Dictionary;
  readonly locale: Locale;
}) {
  const intl = intlLocale(locale);
  const live = match.status === 'live';
  const done = match.status === 'complete';
  const result = matchResultSentence(match, dict) ?? outcomeAbbreviation(match.outcome);

  return (
    <section className={styles.board} aria-label={dict.match}>
      {/*
        When and where, in the order somebody standing at the gate asks. A
        gap says "not decided yet" until the match is over, after which a
        missing time is nobody's problem.
      */}
      <div className={styles.when}>
        {live && (
          <span className={styles.live}>
            <span className={styles.liveDot} aria-hidden="true" />
            {dict.live}
          </span>
        )}
        {match.scheduledAt !== null ? (
          <>
            <span>{sentenceCase(venueDateFormatter(intl).format(match.scheduledAt))}</span>
            <span className={styles.time}>{venueTimeFormatter(intl).format(match.scheduledAt)}</span>
          </>
        ) : (
          !done && !live && <span>{dict.timeToConfirm}</span>
        )}
        {match.courtName !== null ? (
          <span>{match.courtName}</span>
        ) : (
          match.scheduledAt !== null && !done && <span>{dict.courtToConfirm}</span>
        )}
      </div>

      <ol className={styles.sides}>
        {([0, 1] as const).map((position) => {
          const side = match.sides.find((s) => s.position === position);
          return (
            <li
              key={position}
              className={styles.side}
              data-state={
                side?.entrantId == null ? 'undecided' : done && !side.isWinner ? 'lost' : undefined
              }
            >
              <span className={styles.names}>
                {/*
                 * RV-4b. One link per PERSON, not per side, so a doubles
                 * match offers both halves of each pair.
                 */}
                {side === undefined || side.players.length === 0
                  ? sideName(side, dict)
                  : side.players.map((person) => (
                      <Link key={person.id} className={styles.player} href={`/p/${person.id}`}>
                        {person.fullName}
                      </Link>
                    ))}
              </span>
              {side?.seed != null && <span className={styles.seed}>{side.seed}</span>}
              <span className={styles.sets}>
                {match.sets.map((set) => {
                  const mine = position === 0 ? set.side0Games : set.side1Games;
                  const theirs = position === 0 ? set.side1Games : set.side0Games;
                  const tiebreak =
                    position === 0 ? set.side0TiebreakPoints : set.side1TiebreakPoints;
                  return (
                    <span
                      key={set.setIndex}
                      className={styles.set}
                      data-lost={mine < theirs ? 'true' : undefined}
                    >
                      {mine}
                      {tiebreak !== null && <sup className={styles.tiebreak}>{tiebreak}</sup>}
                    </span>
                  );
                })}
              </span>
            </li>
          );
        })}
      </ol>

      {done && result !== null && <p className={styles.result}>{result}</p>}
      {!done && !live && match.status !== 'bye' && match.sets.length === 0 && (
        <p className={styles.result}>{dict.notPlayed}</p>
      )}
    </section>
  );
}

export default async function MatchPage({ params }: Params) {
  const { slug, category, discipline, matchId } = await params;
  const parsed = parseDrawSegment(discipline);
  if (parsed === null) notFound();

  const data = await loadMatchPage(matchId);
  if (data === null) notFound();
  const { match, related } = data;

  const locale = await currentLocale();
  const dict = dictionary(locale);
  const segment = drawSegment(match.division as Division, match.discipline as Discipline);
  const basePath = `/t/${slug}/${category}/${segment}`;
  const label = drawLabel(
    match.categoryCode,
    match.division as Division,
    match.discipline as Discipline,
    dict,
  );
  const path = matchPath(match, related);

  return (
    <main className={styles.page}>
      <PageHeader
        back={{ href: basePath, label: dict.backToDraw }}
        title={label}
        lead={match.roundName === '' ? undefined : roundLabel(match.roundName, dict)}
        actions={<LanguageToggle active={locale} />}
      />

      <PageBody>
        <div className={styles.layout} data-path={path.length > 0 ? 'true' : undefined}>
          <div className={styles.main}>
            <Scoreboard match={match} dict={dict} locale={locale} />
            {/* SCR-8, and only while this score can still move. */}
            {match.status !== 'complete' &&
              match.status !== 'bye' &&
              (match.tournamentStatus === 'published' || match.tournamentStatus === 'inProgress') && (
                <div className={styles.updates}>
                  <LiveUpdates
                    href={`/api/live/${slug}`}
                    labels={{
                      live: dict.liveAuto,
                      reconnecting: dict.liveReconnecting,
                      stopped: dict.liveStopped,
                    }}
                  />
                </div>
              )}
          </div>
          {path.length > 0 && (
            <MatchPath
              rows={path}
              sides={[
                match.sides.find((s) => s.position === 0),
                match.sides.find((s) => s.position === 1),
              ]}
              basePath={basePath}
              dict={dict}
            />
          )}
          <Photo
            name="longShadows"
            sizes="(min-width: 960px) 33rem, 100vw"
            className={styles.photo}
          />
        </div>
      </PageBody>
    </main>
  );
}

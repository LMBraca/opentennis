import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { and, asc, eq } from 'drizzle-orm';
import { schema } from '@opentennis/db';
import { db, orgId } from '@/lib/db';
import { currentLocale } from '@/lib/i18n/server';
import { dictionary } from '@/lib/i18n/dictionaries';
import { LanguageToggle } from '@/components/language-toggle';
import { PageHeader, PageBody } from '@/components/page-header';
import { BesidePhoto } from '@/components/photo';
import { drawLabel, parseDrawSegment, type Discipline, type Division } from '@/lib/divisions';
import { EnterForm } from './enter-form';
import { turnstileSiteKey } from '@/lib/turnstile';
import styles from './enter.module.css';

export const dynamic = 'force-dynamic';

/*
 * OT-16. The document title follows the VISIBLE title, so a closed page is
 * "Inscripciones cerradas" in the tab and in a shared link preview too —
 * it was "Inscripción" on a page whose whole message is that you cannot.
 */
export async function generateMetadata({
  params,
}: {
  readonly params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const dict = dictionary(await currentLocale());
  const [row] = await db()
    .select({ entriesOpen: schema.tournaments.entriesOpen })
    .from(schema.tournaments)
    .where(and(eq(schema.tournaments.organizationId, orgId()), eq(schema.tournaments.slug, slug)))
    .limit(1);
  return { title: row?.entriesOpen === false ? dict.entriesClosed : dict.enterTitle };
}

export default async function EnterPage({
  params,
  searchParams,
}: {
  readonly params: Promise<{ slug: string }>;
  readonly searchParams: Promise<{ c?: string; d?: string; src?: string }>;
}) {
  const { slug } = await params;
  const { c, d, src } = await searchParams;
  const locale = await currentLocale();
  const dict = dictionary(locale);
  const organizationId = orgId();

  const rows = await db()
    .select({
      id: schema.tournaments.id,
      name: schema.tournaments.name,
      entriesOpen: schema.tournaments.entriesOpen,
      visibility: schema.tournaments.visibility,
      startDate: schema.tournaments.startDate,
    })
    .from(schema.tournaments)
    .where(
      and(eq(schema.tournaments.organizationId, organizationId), eq(schema.tournaments.slug, slug)),
    )
    .limit(1);

  const tournament = rows[0];
  if (tournament === undefined) notFound();

  /*
   * Registration does NOT require the tournament to be public.
   *
   * The normal order is: create a draft, open entries, gather entrants,
   * generate the draws, then publish. Gating this page on visibility made the
   * registration link 404 for exactly the tournaments that needed it most --
   * the ones not yet published. `entriesOpen` is the flag that governs this,
   * and it is deliberately independent of visibility.
   *
   * A draft with entries closed has nothing to show anyone, so that still 404s.
   */
  const isDraft = tournament.visibility === 'draft';
  if (isDraft && !tournament.entriesOpen) notFound();

  const events = await db()
    .select({
      id: schema.events.id,
      discipline: schema.events.discipline,
      division: schema.events.division,
      status: schema.events.status,
      code: schema.categories.code,
      categorySlug: schema.categories.slug,
      rank: schema.categories.rank,
    })
    .from(schema.events)
    .innerJoin(schema.categories, eq(schema.categories.id, schema.events.categoryId))
    .where(eq(schema.events.tournamentId, tournament.id))
    .orderBy(asc(schema.categories.rank), asc(schema.events.discipline));

  const open = events.filter((e) => e.status !== 'notRun');

  // A QR printed for one cell pre-selects it (PRD §4.4).
  const preselected =
    open.find((e) => {
      if (e.categorySlug !== c || d === undefined) return false;
      const parsed = parseDrawSegment(d);
      return (
        parsed !== null &&
        parsed.discipline === e.discipline &&
        parsed.division === e.division
      );
    })?.id ?? '';

  return (
    <main className={styles.page}>
      {/*
        OT-16. Closed leads with closed.

        The header used to say "Inscripción" over "Elige tu categoría y
        déjanos tus datos. Paga la inscripción en recepción." on every
        visit, with "Inscripciones cerradas" appearing underneath it. So a
        player arriving from a poster printed weeks earlier was given
        instructions and a payment prompt for something they could not do,
        and had to read to the second block to find that out.
      */}
      <PageHeader
        back={{ href: `/t/${slug}`, label: tournament.name }}
        title={tournament.entriesOpen ? dict.enterTitle : dict.entriesClosed}
        {...(tournament.entriesOpen ? { lead: dict.enterSub } : {})}
        actions={<LanguageToggle active={locale} />}
      />

      <PageBody>
        <BesidePhoto name="racketAndBalls">
          {!tournament.entriesOpen ? (
            // A printed QR outlives the entry window, so this says what happened
            // and points somewhere useful rather than 404ing.
            <div className={styles.closed}>
              {/* The masthead above now carries "Inscripciones cerradas";
                  repeating it here said it twice in two type sizes. */}
              <p className={styles.closedBody}>{dict.entriesClosedBody}</p>
              {!isDraft && (
                <Link href={`/t/${slug}`} className={styles.closedLink}>
                  {dict.viewDraws}
                </Link>
              )}
            </div>
          ) : open.length === 0 ? (
            <p className={styles.closedBody}>{dict.noDraws}</p>
          ) : (
            <EnterForm
              slug={slug}
              dict={dict}
              turnstileSiteKey={turnstileSiteKey()}
              locale={locale}
              preselected={preselected}
              {...(src !== undefined ? { source: src } : {})}
          showDrawsLink={!isDraft}
              draws={open.map((e) => ({
                id: e.id,
                label: drawLabel(
                  e.code,
                  e.division as Division,
                  e.discipline as Discipline,
                  dict,
                ),
                discipline: e.discipline,
              }))}
            />
          )}
        </BesidePhoto>
    </PageBody>
    </main>
  );
}

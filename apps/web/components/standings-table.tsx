/**
 * Who is winning a round robin (PRD §6.3).
 *
 * A real <table>: it is the one thing on this site that is one. The short
 * column heads carry their full word in an <abbr>, which is what a reader
 * hovers and what a screen reader says.
 */

import type { ReactNode } from 'react';
import { fill, intlLocale, type Dictionary, type Locale } from '@/lib/i18n/dictionaries';
import type { GroupStandings, TiebreakNote } from '@/lib/standings-view';
import { ResultMark } from './result-mark';
import styles from './standings-table.module.css';

function noteText(note: TiebreakNote, dict: Dictionary, locale: Locale): string {
  const names = new Intl.ListFormat(intlLocale(locale), { type: 'conjunction' }).format(note.names);
  if (note.rule === 'headToHead' && note.names.length === 2) {
    return fill(dict.tieHeadToHead, { a: note.names[0] ?? '', b: note.names[1] ?? '' });
  }
  if (note.rule === 'headToHead') return fill(dict.tieAmongThem, { names });
  if (note.rule === 'setPct') return fill(dict.tieSets, { names });
  if (note.rule === 'gamePct') return fill(dict.tieGames, { names });
  return fill(dict.tieOpen, { names });
}

export function StandingsTable({
  standings,
  title,
  dict,
  locale,
}: {
  readonly standings: GroupStandings;
  readonly title: string;
  readonly dict: Dictionary;
  readonly locale: Locale;
}): ReactNode {
  return (
    <section className={styles.standings}>
      <h2 className={styles.title}>{title}</h2>
      <table className={styles.table}>
        <thead>
          <tr>
            <th className={styles.position} scope="col">
              <abbr title={dict.position}>{dict.positionShort}</abbr>
            </th>
            <th className={styles.name} scope="col">
              {dict.players}
            </th>
            <th className={styles.number} scope="col">
              <abbr title={dict.played}>{dict.playedShort}</abbr>
            </th>
            <th className={styles.number} scope="col">
              <abbr title={dict.won}>{dict.wonShort}</abbr>
            </th>
            <th className={styles.number} scope="col">
              <abbr title={dict.lost}>{dict.lostShort}</abbr>
            </th>
            <th className={styles.sets} scope="col">
              {dict.sets}
            </th>
            <th className={styles.points} scope="col">
              <abbr title={dict.points}>{dict.pointsShort}</abbr>
            </th>
            <th className={styles.history} scope="col">
              {dict.results}
            </th>
          </tr>
        </thead>
        <tbody>
          {standings.rows.map((row) => (
            <tr key={row.entrantId}>
              <td className={styles.position}>{row.position}</td>
              <th className={styles.name} scope="row">
                {row.name}
                {row.seed !== null && <sup className={styles.seed}>{row.seed}</sup>}
              </th>
              <td className={styles.number}>{row.played}</td>
              <td className={styles.number}>{row.won}</td>
              <td className={styles.number}>{row.lost}</td>
              <td className={styles.sets}>
                {row.setsWon}-{row.setsLost}
              </td>
              <td className={styles.points}>{row.points}</td>
              <td className={styles.history}>
                <span className={styles.marks}>
                  {row.history.map((mark, i) => (
                    <ResultMark key={i} mark={mark} dict={dict} />
                  ))}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {standings.notes.length > 0 && (
        <ul className={styles.notes}>
          {standings.notes.map((note, i) => (
            <li key={i}>{noteText(note, dict, locale)}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

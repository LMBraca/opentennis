/**
 * Won, lost, or still to play, as one letter in a disc.
 *
 * Shared by the standings table and the match page so a win looks the same on
 * both. A letter as well as a fill, because a filled disc against an outlined
 * one is the whole difference to anyone who cannot see the green. Not optic
 * yellow and not red: a loss is a result, and red here means an error.
 */

import type { ReactNode } from 'react';
import type { Dictionary } from '@/lib/i18n/dictionaries';
import type { ResultMark as Mark } from '@/lib/standings-view';
import styles from './result-mark.module.css';

export function ResultMark({
  mark,
  dict,
}: {
  readonly mark: Mark;
  readonly dict: Dictionary;
}): ReactNode {
  const word = mark === 'won' ? dict.markWon : mark === 'lost' ? dict.markLost : dict.markPending;
  return (
    <span className={styles.mark} data-mark={mark} role="img" aria-label={word} title={word}>
      {mark === 'won' ? dict.wonShort : mark === 'lost' ? dict.lostShort : ''}
    </span>
  );
}

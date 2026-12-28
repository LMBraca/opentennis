/**
 * Where this is, and what it is like there: "27–29 de diciembre", then
 * "Mexicali, 20°".
 *
 * The tournaments worth travelling to all say this somewhere near the top.
 * It is the cheapest way for a page to belong to a place rather than to a
 * template.
 *
 * The date comes first because it is known. The temperature arrives a moment
 * later, at the end of the line, where nothing has to move to make room.
 */

import { Suspense } from 'react';
import { fill, type Dictionary } from '@/lib/i18n/dictionaries';
import { mexicaliTemperature } from '@/lib/weather';
import styles from './place-line.module.css';

async function Place({ dict }: { readonly dict: Dictionary }) {
  const celsius = await mexicaliTemperature();
  return celsius === null ? dict.place : fill(dict.placeWithTemperature, { temp: String(celsius) });
}

export function PlaceLine({
  date,
  dict,
}: {
  readonly date?: string | null | undefined;
  readonly dict: Dictionary;
}) {
  return (
    <p className={styles.place}>
      {date != null && date !== '' && <span>{date}</span>}
      <span>
        <Suspense fallback={dict.place}>
          <Place dict={dict} />
        </Suspense>
      </span>
    </p>
  );
}

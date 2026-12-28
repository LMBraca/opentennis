/**
 * The temperature in Mexicali, for the line above a page's title.
 *
 * Decoration, so it can never cost anything: it is read about twice an hour
 * for the whole site, a page waits a second and a half for it at most, and
 * without it the page says "Mexicali" and nobody is told.
 *
 * Asked for from the server and with nothing in the request about who is
 * reading the page.
 */

import 'server-only';
import { unstable_cache } from 'next/cache';
import { after } from 'next/server';
import { isCurrent, parseMetar, type Reading } from './metar';

/** MMML is Mexicali's airport. */
const SOURCE = 'https://aviationweather.gov/api/data/metar?ids=MMML&format=json';
/** The service can take five seconds to answer a question it has not heard lately. */
const TIMEOUT_MS = 10_000;
/** A page does not wait for that. The next visitor gets it. */
const PATIENCE_MS = 1500;
const RETRY_AFTER_MS = 60 * 1000;

/*
 * Throws rather than returning null, because a thrown error is not cached: a
 * failed refresh leaves the last good reading in place instead of replacing
 * it with nothing for half an hour.
 */
const read = unstable_cache(
  async () => {
    const response = await fetch(SOURCE, {
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`weather: ${response.status}`);
    const reading = parseMetar(await response.json());
    if (reading === null) throw new Error('weather: unreadable report');
    return reading;
  },
  ['mexicali-temperature'],
  { revalidate: 1800 },
);

/** While the service is down, ask again once a minute and not on every visit. */
let quietUntil = 0;

/** The read under way, shared by everyone who arrives during it. */
let pending: Promise<Reading | null> | null = null;

export async function mexicaliTemperature(): Promise<number | null> {
  const now = Date.now();
  if (now < quietUntil) return null;

  pending ??= read()
    .catch(() => {
      quietUntil = Date.now() + RETRY_AFTER_MS;
      return null;
    })
    .finally(() => {
      pending = null;
    });
  const reading = pending;
  // Keeps a slow answer coming after this page has gone out without it.
  after(() => reading);

  const inTime = await Promise.race([
    reading,
    new Promise<null>((resolve) => setTimeout(resolve, PATIENCE_MS, null)),
  ]);
  return inTime !== null && isCurrent(inTime, now) ? inTime.celsius : null;
}

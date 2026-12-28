/**
 * Reading the temperature out of an airport weather report.
 *
 * Mexicali's airport files one every hour and the US weather service
 * republishes it as JSON, free and without a key. Pure, so a change in
 * their format shows up in a test and not as "NaN°" in the masthead.
 */

export interface Reading {
  /** Whole degrees Celsius. */
  readonly celsius: number;
  readonly observedAt: number;
}

/** Older than this and it is no longer the temperature, it is history. */
const STALE_AFTER_MS = 3 * 60 * 60 * 1000;

/** The newest report in the response, or null if it is not one we can read. */
export function parseMetar(body: unknown): Reading | null {
  const report: unknown = Array.isArray(body) ? body[0] : null;
  if (typeof report !== 'object' || report === null) return null;
  const { temp, obsTime } = report as { temp?: unknown; obsTime?: unknown };
  if (typeof temp !== 'number' || typeof obsTime !== 'number') return null;
  // Summers here pass 50, so the ceiling is high. A number outside this is a fault, not weather.
  if (!Number.isFinite(temp) || temp < -15 || temp > 60) return null;
  // Adding zero turns a rounded -0 into 0.
  return { celsius: Math.round(temp) + 0, observedAt: obsTime * 1000 };
}

export function isCurrent(reading: Reading, now: number): boolean {
  return now - reading.observedAt < STALE_AFTER_MS;
}

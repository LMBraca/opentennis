/**
 * Which photograph stands in when there is no picture of the thing itself.
 *
 * Kept apart from `photos.ts` so it can be tested without a bundler: that
 * file imports the pictures.
 */

import type { PhotoName } from './photos';

const STAND_INS: readonly PhotoName[] = ['ballOnLine', 'net', 'courtCorner', 'netAndBench'];

/** In a list: neighbours never get the same one. */
export function photoAt(index: number): PhotoName {
  return STAND_INS[index % STAND_INS.length] ?? 'ballOnLine';
}

/** On its own: the same post gets the same one everywhere it appears. */
export function photoFor(id: string): PhotoName {
  let sum = 0;
  for (const char of id) sum += char.codePointAt(0) ?? 0;
  return photoAt(sum);
}

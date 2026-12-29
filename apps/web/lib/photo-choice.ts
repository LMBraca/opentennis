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

/**
 * For a post with no cover, by its place among the newest.
 *
 * The home page and the blog both list newest first, so a post shows the same
 * one on both. It starts two further along than `photoAt` because the home
 * page can list coming tournaments just above the two latest posts.
 */
export function postPhotoAt(index: number): PhotoName {
  return photoAt(index + 2);
}

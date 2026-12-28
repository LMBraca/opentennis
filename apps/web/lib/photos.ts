/**
 * The site's own photographs.
 *
 * Generic tennis pictures, free to use (docs/photos.md has the source of each
 * one). They stand in for the club's own: replace a file in public/photos
 * with one of the same name and every page that uses it follows.
 *
 * Imported rather than named by URL, so the build knows each one's size and
 * can show a blurred version while it loads.
 */

import ballOnLine from '@/public/photos/ball-on-line.jpg';
import courtCorner from '@/public/photos/court-corner.jpg';
import courtFromAbove from '@/public/photos/court-from-above.jpg';
import desertCourt from '@/public/photos/desert-court.jpg';
import longShadows from '@/public/photos/long-shadows.jpg';
import net from '@/public/photos/net.jpg';
import netAndBench from '@/public/photos/net-and-bench.jpg';
import racketAndBalls from '@/public/photos/racket-and-balls.jpg';
import umpireChair from '@/public/photos/umpire-chair.jpg';

export const PHOTOS = {
  ballOnLine,
  courtCorner,
  courtFromAbove,
  desertCourt,
  longShadows,
  net,
  netAndBench,
  racketAndBalls,
  umpireChair,
} as const;

export type PhotoName = keyof typeof PHOTOS;

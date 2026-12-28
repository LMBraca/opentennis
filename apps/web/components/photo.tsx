/**
 * One of the site's own photographs, filling whatever box it is put in.
 *
 * The box decides the shape and the picture is cropped to it, so a photo can
 * be swapped for one of another shape without touching a page. Decoration:
 * the alt is empty because nothing on the page is only said by the picture.
 */

import type { ReactNode } from 'react';
import Image from 'next/image';
import { PHOTOS, type PhotoName } from '@/lib/photos';
import styles from './photo.module.css';

export function Photo({
  name,
  sizes,
  className,
  eager = false,
}: {
  readonly name: PhotoName;
  /** How wide it is on screen, so a phone downloads a phone's worth. */
  readonly sizes: string;
  readonly className?: string | undefined;
  /** For the one at the top of a page. The rest wait until they are near. */
  readonly eager?: boolean;
}): ReactNode {
  return (
    <span className={[styles.box, className].filter(Boolean).join(' ')}>
      <Image
        src={PHOTOS[name]}
        alt=""
        sizes={sizes}
        placeholder="blur"
        priority={eager}
        className={styles.image}
      />
    </span>
  );
}

/** A narrow column of text or a form, with a photograph in the room it leaves. */
export function BesidePhoto({
  name,
  children,
}: {
  readonly name: PhotoName;
  readonly children: ReactNode;
}): ReactNode {
  return (
    <div className={styles.beside}>
      <div className={styles.column}>{children}</div>
      <Photo name={name} sizes="(min-width: 900px) 30rem, 100vw" className={styles.side} />
    </div>
  );
}

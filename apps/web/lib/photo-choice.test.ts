import { describe, expect, it } from 'vitest';
import { photoAt, postPhotoAt } from './photo-choice';

describe('photoAt', () => {
  it('never puts the same photograph on two rows in a row', () => {
    for (let i = 0; i < 12; i += 1) expect(photoAt(i)).not.toBe(photoAt(i + 1));
  });
});

describe('postPhotoAt', () => {
  it('never puts the same photograph on two posts in a row', () => {
    for (let i = 0; i < 12; i += 1) expect(postPhotoAt(i)).not.toBe(postPhotoAt(i + 1));
  });

  it('does not repeat the first two tournaments on the first two posts', () => {
    const shown = [photoAt(0), photoAt(1), postPhotoAt(0), postPhotoAt(1)];
    expect(new Set(shown).size).toBe(4);
  });
});

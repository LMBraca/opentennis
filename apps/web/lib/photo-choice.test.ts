import { describe, expect, it } from 'vitest';
import { photoAt, photoFor } from './photo-choice';

describe('photoAt', () => {
  it('never puts the same photograph on two rows in a row', () => {
    for (let i = 0; i < 12; i += 1) expect(photoAt(i)).not.toBe(photoAt(i + 1));
  });
});

describe('photoFor', () => {
  it('gives a post the same photograph every time', () => {
    const id = '538ed715-6731-451e-a34e-21e8b78e3604';
    expect(photoFor(id)).toBe(photoFor(id));
  });

  it('does not give every post the same one', () => {
    expect(new Set(['a', 'b', 'c', 'd'].map(photoFor)).size).toBe(4);
  });
});

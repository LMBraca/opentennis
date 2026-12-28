import { describe, expect, it } from 'vitest';
import { isCurrent, parseMetar } from './metar';

/** The fields we read, from a real response for MMML. */
const REPORT = { icaoId: 'MMML', obsTime: 1798490580, temp: 20, dewp: 4, name: 'Mexicali Intl' };

describe('parseMetar', () => {
  it('reads the temperature and when it was taken', () => {
    expect(parseMetar([REPORT])).toEqual({ celsius: 20, observedAt: 1798490580000 });
  });

  it('rounds, and never prints minus zero', () => {
    expect(parseMetar([{ ...REPORT, temp: 41.6 }])?.celsius).toBe(42);
    expect(Object.is(parseMetar([{ ...REPORT, temp: -0.3 }])?.celsius, 0)).toBe(true);
  });

  it('gives up on anything it does not recognise', () => {
    for (const body of [null, {}, [], [null], 'error', [{ ...REPORT, temp: '20' }]]) {
      expect(parseMetar(body)).toBeNull();
    }
    expect(parseMetar([{ ...REPORT, temp: 999 }])).toBeNull();
    expect(parseMetar([{ temp: 20 }])).toBeNull();
  });
});

describe('isCurrent', () => {
  it('drops a reading once the airport has gone quiet for three hours', () => {
    const reading = { celsius: 20, observedAt: 0 };
    expect(isCurrent(reading, 2 * 60 * 60 * 1000)).toBe(true);
    expect(isCurrent(reading, 3 * 60 * 60 * 1000)).toBe(false);
  });
});

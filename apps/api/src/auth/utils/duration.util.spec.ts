import { describe, expect, it } from 'vitest';

import { parseDurationMs } from './duration.util.js';

describe('parseDurationMs', () => {
  it.each([
    ['1s', 1_000],
    ['30s', 30_000],
    ['1m', 60_000],
    ['15m', 900_000],
    ['1h', 3_600_000],
    ['24h', 86_400_000],
    ['1d', 86_400_000],
    ['7d', 604_800_000],
    ['0s', 0],
    ['01h', 3_600_000],
  ])('should parse %s into %i milliseconds', (value, expected) => {
    expect(parseDurationMs(value)).toBe(expected);
  });

  it.each([
    '',
    '10',
    '10ms',
    '10S',
    '10M',
    '1w',
    '1.5h',
    '-1d',
    ' 1h',
    '1h ',
    'abc',
  ])('should reject invalid duration: %s', (value) => {
    expect(() => parseDurationMs(value)).toThrow(
      `Invalid duration format: ${value}`,
    );
  });
});

import { describe, expect, it } from 'vitest';
import { axisTicks } from './axis-ticks';

describe('axisTicks', () => {
  it.each([
    [208_000, [0, 100_000, 200_000, 300_000]],
    [60_000, [0, 20_000, 40_000, 60_000]],
    [70_000, [0, 25_000, 50_000, 75_000]],
    [999, [0, 500, 1_000]],
    [0, [0, 50, 100]],
  ])('usa números redondos para %i', (max, ticks) => {
    expect(axisTicks(max)).toEqual(ticks);
  });

  it('sempre cobre o maior valor com no máximo três intervalos', () => {
    for (let max = 1; max < 100_000_000; max = Math.ceil(max * 1.37)) {
      const ticks = axisTicks(max);

      expect(ticks.length).toBeLessThanOrEqual(4);
      expect(ticks.at(-1)).toBeGreaterThanOrEqual(max);
      expect(ticks.every(Number.isInteger)).toBe(true);
    }
  });
});

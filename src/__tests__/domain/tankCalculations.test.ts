import { describe, expect, it } from 'vitest';
import { calculateTankLevel } from '../../domain/tankCalculations';

const cfg = {
  tankEmptyDistanceCm: 120,
  tankFullDistanceCm: 20,
  tankCapacityLiters: 200,
};

describe('calculateTankLevel', () => {
  it('computes 75% and 150 L for 45 cm distance in 20..120 cm tank', () => {
    const res = calculateTankLevel(45, cfg);
    expect(res).toMatchObject({
      levelPercent: 75,
      volumeLiters: 150,
      liquidHeightCm: 75,
      isBlindZone: false,
      isValidConfig: true,
    });
  });

  it('clamps to 100% and flags blind zone when distanceCm < tankFullDistanceCm', () => {
    const res = calculateTankLevel(12, cfg);
    expect(res.levelPercent).toBe(100);
    expect(res.volumeLiters).toBe(200);
    expect(res.liquidHeightCm).toBe(100);
    expect(res.isBlindZone).toBe(true);
    expect(res.isValidConfig).toBe(true);
  });

  it('clamps to 0% when distanceCm >= tankEmptyDistanceCm', () => {
    const res = calculateTankLevel(140, cfg);
    expect(res.levelPercent).toBe(0);
    expect(res.volumeLiters).toBe(0);
    expect(res.liquidHeightCm).toBe(0);
    expect(res.isBlindZone).toBe(false);
    expect(res.isValidConfig).toBe(true);
  });

  it('returns safe fallback without NaN/Infinity on inverted config or invalid distance', () => {
    const badCfg = calculateTankLevel(50, {
      tankEmptyDistanceCm: 20,
      tankFullDistanceCm: 120,
      tankCapacityLiters: 200,
    });
    expect(badCfg.isValidConfig).toBe(false);
    expect(Number.isFinite(badCfg.levelPercent)).toBe(true);
    expect(badCfg.levelPercent).toBe(0);
    expect(badCfg.volumeLiters).toBe(0);

    const zeroCap = calculateTankLevel(50, {
      tankEmptyDistanceCm: 120,
      tankFullDistanceCm: 20,
      tankCapacityLiters: 0,
    });
    expect(zeroCap.isValidConfig).toBe(false);

    const negFull = calculateTankLevel(50, {
      tankEmptyDistanceCm: 120,
      tankFullDistanceCm: -5,
      tankCapacityLiters: 200,
    });
    expect(negFull.isValidConfig).toBe(false);

    const badDist = calculateTankLevel(Number.NaN, cfg);
    expect(badDist.isValidConfig).toBe(true);
    expect(badDist.levelPercent).toBe(0);
    expect(badDist.volumeLiters).toBe(0);

    const negDist = calculateTankLevel(-5, cfg);
    expect(negDist.levelPercent).toBe(100);
    expect(negDist.isBlindZone).toBe(true);
  });
});

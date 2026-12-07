import type { SystemConfig, TankLevelResult } from '../types/monitoring';

export type TankDimensionConfig = Pick<
  SystemConfig,
  'tankEmptyDistanceCm' | 'tankFullDistanceCm' | 'tankCapacityLiters'
>;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function calculateTankLevel(
  distanceCm: number,
  config: TankDimensionConfig,
): TankLevelResult {
  const { tankEmptyDistanceCm, tankFullDistanceCm, tankCapacityLiters } = config;
  const effectiveHeightCm = tankEmptyDistanceCm - tankFullDistanceCm;

  const configIsFinite =
    Number.isFinite(tankEmptyDistanceCm) &&
    Number.isFinite(tankFullDistanceCm) &&
    Number.isFinite(tankCapacityLiters);

  if (
    !configIsFinite ||
    tankFullDistanceCm < 0 ||
    effectiveHeightCm <= 0 ||
    tankCapacityLiters <= 0
  ) {
    return {
      levelPercent: 0,
      volumeLiters: 0,
      liquidHeightCm: 0,
      isBlindZone: false,
      isValidConfig: false,
    };
  }

  if (!Number.isFinite(distanceCm)) {
    return {
      levelPercent: 0,
      volumeLiters: 0,
      liquidHeightCm: 0,
      isBlindZone: false,
      isValidConfig: true,
    };
  }

  const isBlindZone = distanceCm < tankFullDistanceCm;
  const liquidHeightCm = clamp(tankEmptyDistanceCm - distanceCm, 0, effectiveHeightCm);
  const rawPercent = (liquidHeightCm / effectiveHeightCm) * 100;
  const levelPercent = roundTo(clamp(rawPercent, 0, 100), 1);
  const volumeLiters = roundTo((levelPercent / 100) * tankCapacityLiters, 1);

  return {
    levelPercent,
    volumeLiters,
    liquidHeightCm: roundTo(liquidHeightCm, 1),
    isBlindZone,
    isValidConfig: true,
  };
}

import { describe, expect, it } from 'vitest';
import {
  assertValidCreateBatchInput,
  assertValidFirebaseUid,
  assertValidHarvestBatchInput,
  validateSystemConfig,
} from '../../domain/validators';

describe('validators', () => {
  it('sanitizes and validates Firebase Auth UIDs against RTDB path injection', () => {
    expect(assertValidFirebaseUid('  uid_haryo_01-ABC  ')).toBe('uid_haryo_01-ABC');
    expect(() => assertValidFirebaseUid('')).toThrow(/UID Firebase tidak valid/i);
    expect(() => assertValidFirebaseUid('uid/nested')).toThrow(/UID Firebase tidak valid/i);
    expect(() => assertValidFirebaseUid('user.name')).toThrow(/UID Firebase tidak valid/i);
    expect(() => assertValidFirebaseUid('uid$1#2[3]')).toThrow(/UID Firebase tidak valid/i);
  });

  it('rejects NaN dates and empty material descriptions in batch creation & harvest', () => {
    expect(() =>
      assertValidCreateBatchInput({
        code: 'PDT-2026-010',
        type: 'solid',
        startDate: 1_796_000_000_000,
        targetHarvestDate: 1_797_000_000_000,
        inputMaterialDesc: '   ',
        inputAmount: 80,
        inputUnit: 'kg',
        createdBy: 'uid_op',
      }),
    ).toThrow(/Deskripsi bahan masuk/i);

    expect(() =>
      assertValidCreateBatchInput({
        code: 'PDT-2026-010',
        type: 'solid',
        startDate: Number.NaN,
        targetHarvestDate: Number.NaN,
        inputMaterialDesc: 'Sampah organik',
        inputAmount: 80,
        inputUnit: 'kg',
        createdBy: 'uid_op',
      }),
    ).toThrow(/Target tanggal panen/i);

    expect(() =>
      assertValidHarvestBatchInput(
        { harvestYield: 40, actualHarvestDate: Number.NaN },
        1_796_000_000_000,
      ),
    ).toThrow(/Tanggal panen aktual/i);
  });

  it('validates system config bounds including staleTimeoutSec >= 10 and non-finite guards', () => {
    expect(
      validateSystemConfig({
        moistureThreshold: 50,
        phMin: 6,
        phMax: 8,
        tankEmptyDistanceCm: 120,
        tankFullDistanceCm: 20,
        tankCapacityLiters: 200,
        staleTimeoutSec: 5,
      }),
    ).toMatch(/minimal 10 detik/i);

    expect(
      validateSystemConfig({
        moistureThreshold: Number.NaN,
        phMin: 6,
        phMax: 8,
        tankEmptyDistanceCm: 120,
        tankFullDistanceCm: 20,
        tankCapacityLiters: 200,
        staleTimeoutSec: 60,
      }),
    ).toMatch(/Kelembapan/i);
  });
});

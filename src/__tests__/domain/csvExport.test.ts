import { describe, expect, it } from 'vitest';
import {
  downsampleLogs,
  filterLogsByRange,
  generateSensorLogsCsv,
} from '../../domain/csvExport';
import type { Batch, SensorLog, SystemConfig } from '../../types/monitoring';

const config: SystemConfig = {
  moistureThreshold: 50,
  phMin: 6.0,
  phMax: 8.0,
  tankEmptyDistanceCm: 120,
  tankFullDistanceCm: 20,
  tankCapacityLiters: 200,
  staleTimeoutSec: 60,
};

function makeLog(idx: number, overrides?: Partial<SensorLog>): SensorLog {
  return {
    id: `log_${idx}`,
    timestamp: 1_796_500_000_000 + idx * 60_000,
    source: idx % 2 === 0 ? 'manual' : 'periodic',
    solid: {
      nitrogen: 145,
      phosphorus: 62,
      potassium: 180,
      temperature: 36.4,
      moisture: 54,
    },
    liquid: {
      ph: 6.8,
      tds: 950,
      distanceCm: 45,
    },
    power: {
      voltageV: 221.5,
      currentA: 1.42,
      powerW: 314.5,
      energyKwh: 12.64,
    },
    actuators: {
      shredder: false,
      waterPump: false,
      mixerRunning: false,
      dosingPhUp: false,
      dosingPhDown: false,
    },
    ...overrides,
  };
}

describe('generateSensorLogsCsv', () => {
  it('prepends UTF-8 BOM and exports complete columns including tank level and actuator statuses', () => {
    const csv = generateSensorLogsCsv([makeLog(1)], config);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    const lines = csv.slice(1).split('\r\n');
    expect(lines[0]).toContain('Waktu (WIB)');
    expect(lines[0]).toContain('Level Tangki (%)');
    expect(lines[0]).toContain('Volume Tangki (L)');
    expect(lines[0]).toContain('Motor Pencacah');
    expect(lines[0]).toContain('Dosing pH UP');
    expect(lines[1]).toContain('75');
    expect(lines[1]).toContain('150');
  });

  it('neutralizes CSV formula injection and escapes quotes/commas/newlines per RFC 4180', () => {
    const riskyBatch: Batch = {
      id: 'b_risk',
      code: '=CMD|"/C calc"!A0',
      type: 'solid',
      status: 'active',
      startDate: 1_796_490_000_000,
      targetHarvestDate: 1_797_000_000_000,
      actualHarvestDate: null,
      inputMaterialDesc: '-bau, "kuat"\n+1@x',
      inputAmount: 80,
      inputUnit: 'kg',
      harvestYield: null,
      harvestUnit: 'kg',
      createdBy: 'Operator TPST 1',
      notes: [],
    };

    const csv = generateSensorLogsCsv([makeLog(1)], config, riskyBatch);
    expect(csv).toContain('"\'=CMD|""/C calc""!A0"');
    expect(csv).toContain('"\'-bau, ""kuat""\n+1@x"');
  });

  it('neutralizes CSV formula injection bypassed with leading spaces or leading newline', () => {
    const spaceFormulaBatch: Batch = {
      id: 'b_space',
      code: '  =SUM(A1:A2)',
      type: 'solid',
      status: 'active',
      startDate: 1_796_490_000_000,
      targetHarvestDate: 1_797_000_000_000,
      actualHarvestDate: null,
      inputMaterialDesc: '\n+1+1',
      inputAmount: 80,
      inputUnit: 'kg',
      harvestYield: null,
      harvestUnit: 'kg',
      createdBy: 'uid_op',
      notes: [],
    };
    const csv = generateSensorLogsCsv([makeLog(1)], config, spaceFormulaBatch);
    expect(csv).toContain("'  =SUM(A1:A2)");
    expect(csv).toContain('"\'\n+1+1"');
  });
});

describe('filterLogsByRange and downsampleLogs', () => {
  it('caps filtered results to maxRecords (default 2000) within [startMs, endMs]', () => {
    const many = Array.from({ length: 2500 }, (_, i) => makeLog(i));
    const filtered = filterLogsByRange(many, many[0].timestamp, many[2499].timestamp);
    expect(filtered.length).toBe(2000);
    expect(filtered[filtered.length - 1].id).toBe('log_2499');
  });

  it('downsamples dense series to <= maxPoints while preserving start, end, and pH/moisture extremes', () => {
    const dense = Array.from({ length: 1500 }, (_, i) => {
      if (i === 400) {
        return makeLog(i, { liquid: { ph: 4.2, tds: 950, distanceCm: 45 } });
      }
      if (i === 950) {
        return makeLog(i, { liquid: { ph: 9.5, tds: 950, distanceCm: 45 } });
      }
      if (i === 700) {
        return makeLog(i, {
          solid: { nitrogen: 145, phosphorus: 62, potassium: 180, temperature: 36, moisture: 28 },
        });
      }
      return makeLog(i);
    });

    const sampled = downsampleLogs(dense, 300);
    expect(sampled.length).toBeLessThanOrEqual(300);
    expect(sampled[0].id).toBe('log_0');
    expect(sampled[sampled.length - 1].id).toBe('log_1499');
    expect(sampled.some((l) => l.liquid.ph === 4.2)).toBe(true);
    expect(sampled.some((l) => l.liquid.ph === 9.5)).toBe(true);
    expect(sampled.some((l) => l.solid.moisture === 28)).toBe(true);

    // Edge case: maxPoints = 2 must return first and last point (not [0, 1])
    const endpoints = downsampleLogs(dense, 2);
    expect(endpoints.map((l) => l.id)).toEqual(['log_0', 'log_1499']);
  });
});

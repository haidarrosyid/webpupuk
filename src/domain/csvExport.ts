import type { Batch, SensorLog, SystemConfig } from '../types/monitoring';
import { formatWibDateTime } from '../utils/dateFormatting';
import { calculateTankLevel } from './tankCalculations';

const FORMULA_TRIGGER_RE = /^[\t\r\n]|^\s*[=+\-@]/;

export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) {
    return '';
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : '';
  }
  if (typeof value === 'boolean') {
    return value ? 'ON' : 'OFF';
  }

  let text = String(value);
  if (FORMULA_TRIGGER_RE.test(text)) {
    text = `'${text}`;
  }

  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function filterLogsByRange(
  logs: SensorLog[],
  startMs: number,
  endMs: number,
  maxRecords = 2000,
): SensorLog[] {
  const filtered = logs
    .filter((log) => log.timestamp >= startMs && log.timestamp <= endMs)
    .sort((a, b) => a.timestamp - b.timestamp);

  if (filtered.length <= maxRecords) {
    return filtered;
  }
  return filtered.slice(filtered.length - maxRecords);
}

export function downsampleLogs(logs: SensorLog[], maxPoints: number): SensorLog[] {
  const sorted = [...logs].sort((a, b) => a.timestamp - b.timestamp);
  if (maxPoints <= 0) {
    return [];
  }
  if (sorted.length <= maxPoints) {
    return sorted;
  }
  if (maxPoints === 1) {
    return [sorted[0]];
  }
  if (maxPoints === 2) {
    return [sorted[0], sorted[sorted.length - 1]];
  }

  const lastIndex = sorted.length - 1;
  const selected = new Set<number>([0, lastIndex]);
  const innerCount = sorted.length - 2;
  const numBuckets = Math.max(1, Math.floor((maxPoints - 2) / 6));
  const bucketSize = innerCount / numBuckets;

  for (let b = 0; b < numBuckets; b++) {
    const start = 1 + Math.floor(b * bucketSize);
    const end = Math.min(lastIndex, 1 + Math.floor((b + 1) * bucketSize));
    if (start >= end) continue;

    let minPhIdx = start;
    let maxPhIdx = start;
    let minMoistIdx = start;
    let maxMoistIdx = start;
    let minDistIdx = start;
    let maxPowerIdx = start;

    for (let i = start + 1; i < end; i++) {
      const cur = sorted[i];
      if (cur.liquid.ph < sorted[minPhIdx].liquid.ph) minPhIdx = i;
      if (cur.liquid.ph > sorted[maxPhIdx].liquid.ph) maxPhIdx = i;
      if (cur.solid.moisture < sorted[minMoistIdx].solid.moisture) minMoistIdx = i;
      if (cur.solid.moisture > sorted[maxMoistIdx].solid.moisture) maxMoistIdx = i;
      if (cur.liquid.distanceCm < sorted[minDistIdx].liquid.distanceCm) minDistIdx = i;
      if (cur.power.powerW > sorted[maxPowerIdx].power.powerW) maxPowerIdx = i;
    }

    selected.add(minPhIdx);
    selected.add(maxPhIdx);
    selected.add(minMoistIdx);
    selected.add(maxMoistIdx);
    selected.add(minDistIdx);
    selected.add(maxPowerIdx);
  }

  return Array.from(selected)
    .sort((a, b) => a - b)
    .slice(0, maxPoints)
    .map((idx) => sorted[idx]);
}

function formatWibTimestamp(timestampMs: number): string {
  return `${formatWibDateTime(timestampMs)} WIB`;
}

function formatSourceLabel(source: SensorLog['source']): string {
  if (source === 'manual') return 'Manual';
  if (source === 'auto') return 'Otomatis';
  return 'Berkala';
}

export function generateSensorLogsCsv(
  logs: SensorLog[],
  config: SystemConfig,
  batch?: Batch,
): string {
  const headers = [
    'Waktu (WIB)',
    'Sumber',
    'Nitrogen (mg/kg)',
    'Fosfor (mg/kg)',
    'Kalium (mg/kg)',
    'Suhu Padat (C)',
    'Kelembapan Padat (%)',
    'pH Cair',
    'TDS Cair (ppm)',
    'Jarak Ultrasonik (cm)',
    'Level Tangki (%)',
    'Volume Tangki (L)',
    'Tegangan (V)',
    'Arus (A)',
    'Daya (W)',
    'Energi (kWh)',
    'Motor Pencacah',
    'Pompa Air',
    'Motor Pengaduk',
    'Dosing pH UP',
    'Dosing pH DOWN',
    ...(batch ? ['Kode Batch', 'Jenis Batch', 'Bahan Masuk'] : []),
  ];

  const rows: string[] = [headers.map((h) => escapeCsvCell(h)).join(',')];

  for (const log of logs) {
    const tank = calculateTankLevel(log.liquid.distanceCm, config);
    const cells: Array<string | number | boolean> = [
      formatWibTimestamp(log.timestamp),
      formatSourceLabel(log.source),
      log.solid.nitrogen,
      log.solid.phosphorus,
      log.solid.potassium,
      log.solid.temperature,
      log.solid.moisture,
      log.liquid.ph,
      log.liquid.tds,
      log.liquid.distanceCm,
      tank.levelPercent,
      tank.volumeLiters,
      log.power.voltageV,
      log.power.currentA,
      log.power.powerW,
      log.power.energyKwh,
      log.actuators.shredder,
      log.actuators.waterPump,
      log.actuators.mixerRunning,
      log.actuators.dosingPhUp,
      log.actuators.dosingPhDown,
      ...(batch
        ? [
            batch.code,
            batch.type === 'solid' ? 'Pupuk Padat' : 'Pupuk Cair',
            batch.inputMaterialDesc,
          ]
        : []),
    ];

    rows.push(cells.map((c) => escapeCsvCell(c)).join(','));
  }

  return `\uFEFF${rows.join('\r\n')}`;
}

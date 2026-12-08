import type {
  ActuatorCommandPatch,
  CreateBatchInput,
  HarvestBatchInput,
  SystemConfig,
} from '../types/monitoring';

export function validateSystemConfig(config: SystemConfig): string | null {
  if (
    !Number.isFinite(config.moistureThreshold) ||
    config.moistureThreshold < 0 ||
    config.moistureThreshold > 100
  ) {
    return 'Ambang Batas Kelembapan harus berada antara 0% hingga 100%.';
  }
  if (
    !Number.isFinite(config.phMin) ||
    !Number.isFinite(config.phMax) ||
    config.phMin < 0 ||
    config.phMax > 14 ||
    config.phMin >= config.phMax
  ) {
    return 'Rentang pH harus antara 0 hingga 14 dengan pH Minimum lebih kecil dari pH Maksimum.';
  }
  if (!Number.isFinite(config.tankFullDistanceCm) || config.tankFullDistanceCm < 0) {
    return 'Jarak tangki penuh (blind zone) tidak boleh negatif.';
  }
  if (
    !Number.isFinite(config.tankEmptyDistanceCm) ||
    config.tankEmptyDistanceCm <= config.tankFullDistanceCm
  ) {
    return 'Jarak tangki kosong harus lebih besar dari jarak tangki penuh (blind zone).';
  }
  if (!Number.isFinite(config.tankCapacityLiters) || config.tankCapacityLiters <= 0) {
    return 'Kapasitas tangki harus lebih dari 0 liter.';
  }
  if (!Number.isFinite(config.staleTimeoutSec) || config.staleTimeoutSec < 10) {
    return 'Batas timeout offline/usang minimal 10 detik.';
  }
  return null;
}

export function assertValidSystemConfig(config: SystemConfig): void {
  const error = validateSystemConfig(config);
  if (error) {
    throw new Error(error);
  }
}

const FIREBASE_UID_RE = /^[A-Za-z0-9_-]{1,128}$/;

export function assertValidFirebaseUid(uid: string): string {
  const trimmed = uid.trim();
  if (!FIREBASE_UID_RE.test(trimmed)) {
    throw new Error(
      'UID Firebase tidak valid. Gunakan hanya huruf, angka, tanda hubung (-), atau garis bawah (_) tanpa spasi atau simbol path.',
    );
  }
  return trimmed;
}

export function assertValidCreateBatchInput(input: CreateBatchInput): void {
  if (!input.code.trim()) {
    throw new Error('Kode Batch Produksi wajib diisi.');
  }
  if (!input.inputMaterialDesc.trim()) {
    throw new Error('Deskripsi bahan masuk wajib diisi.');
  }
  if (!Number.isFinite(input.inputAmount) || input.inputAmount <= 0) {
    throw new Error('Jumlah bahan masuk harus lebih dari 0.');
  }
  if (
    !Number.isFinite(input.startDate) ||
    !Number.isFinite(input.targetHarvestDate) ||
    input.startDate <= 0 ||
    input.targetHarvestDate <= input.startDate
  ) {
    throw new Error('Target tanggal panen harus lebih besar dari tanggal mulai.');
  }
}

export function assertValidHarvestBatchInput(
  input: HarvestBatchInput,
  batchStartDate: number,
): void {
  if (!Number.isFinite(input.harvestYield) || input.harvestYield < 0) {
    throw new Error('Jumlah hasil panen tidak valid.');
  }
  if (
    !Number.isFinite(input.actualHarvestDate) ||
    !Number.isFinite(batchStartDate) ||
    input.actualHarvestDate < batchStartDate
  ) {
    throw new Error('Tanggal panen aktual tidak boleh lebih awal dari tanggal mulai batch.');
  }
}

export function resolveCommandDomainKeys(patch: ActuatorCommandPatch): string[] {
  const keys: string[] = [];
  if (patch.shredder !== undefined) keys.push('shredder');
  if (patch.mixerMode !== undefined || patch.mixerManualRun !== undefined) keys.push('mixer');
  return keys.length > 0 ? keys : ['actuator'];
}

import { BookOpen, X } from 'lucide-react';
import { useRef } from 'react';
import { useDialogFocusTrap } from '../../hooks/useDialogFocusTrap';

export interface OperatorGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export function OperatorGuideModal({ open, onClose }: OperatorGuideModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useDialogFocusTrap({
    open,
    dialogRef,
    initialFocusRef: closeBtnRef,
    onClose,
  });

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-shell-bg/60 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="operator-guide-title"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-brand-700/30 bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="operator-guide-title" className="text-lg font-bold text-[#0F1F16]">
                Panduan Singkat Operator TPST (SOP 1 Halaman)
              </h2>
              <p className="text-xs text-slate-600">
                Acuan operasional cepat untuk pemantauan sensor, keselamatan aktuator, dan panen
                Batch Produksi.
              </p>
            </div>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Tutup panduan"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-surface-input text-slate-700 hover:bg-slate-50 active:bg-slate-100"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 space-y-3.5 text-sm leading-relaxed">
          <section className="rounded-xl border border-brand-500/30 bg-brand-50/70 p-4">
            <h3 className="font-bold text-brand-800">1. Arti Warna Status Perangkat dan Sensor</h3>
            <p className="mt-1 text-slate-700">
              <strong>Hijau (ESP32 READY):</strong> perangkat online dan siap menerima perintah.{' '}
              <strong>Kuning (Pembacaan Usang, default &gt; 60 dtk):</strong> perangkat masih terhubung, klik{' '}
              <em>Baca Sensor Manual</em> untuk menyegarkan angka; kontrol manual tetap dapat
              digunakan. <strong>Merah (Perangkat Offline):</strong> cek WiFi dan panel daya ESP32;
              tombol manual dikunci otomatis kecuali tombol <em>Emergency Stop</em>.
            </p>
          </section>

          <section className="rounded-xl border border-amber-300 bg-amber-50/80 p-4">
            <h3 className="font-bold text-amber-900">
              2. Keselamatan Motor Pencacah dan Emergency Stop
            </h3>
            <p className="mt-1 text-slate-700">
              Pastikan area hopper <strong>Motor Pencacah</strong> bebas dari tangan Operator TPST
              dan benda keras sebelum menyetujui <em>Konfirmasi Pengaman</em>. Bila terjadi kendala
              darurat, tekan tombol merah <strong>Emergency Stop</strong> kapan saja (aktif walau
              perangkat offline). Setelah kondisi lapangan aman, klik <em>Reset Emergency Stop</em>{' '}
              dan pastikan motor manual tetap dalam posisi mati sebelum dinyalakan kembali.
            </p>
          </section>

          <section className="rounded-xl border border-hydro-200 bg-hydro-50/80 p-4">
            <h3 className="font-bold text-hydro-900">
              3. Manajemen Batch Produksi Paralel dan Export CSV Excel
            </h3>
            <p className="mt-1 text-slate-700">
              Gunakan menu <strong>Batch Produksi</strong> untuk menjalankan maksimal 1 batch{' '}
              <strong>Pupuk Padat</strong> dan 1 batch <strong>Pupuk Cair</strong> secara paralel
              (aturan all-in / all-out). Tambahkan <strong>Catatan Batch</strong> harian, klik{' '}
              <em>Selesaikan &amp; Catat Panen</em> saat matang, lalu buka{' '}
              <strong>Riwayat &amp; Laporan</strong> untuk mengunduh laporan <em>Export CSV</em>{' '}
              yang langsung rapi dibuka di Microsoft Excel.
            </p>
          </section>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl bg-brand-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-800 active:bg-shell-bg"
          >
            Tutup Panduan
          </button>
        </div>
      </div>
    </div>
  );
}

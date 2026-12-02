import { useState, type FormEvent } from 'react';
import { AlertCircle, Loader2, X } from 'lucide-react';
import { saveWeeklyReflection } from '../services/firestoreService';
import type { UserProfile, WeeklyReflection } from '../types';

interface ReflectionModalProps {
  profile: UserProfile;
  editingReflection?: WeeklyReflection | null;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export function ReflectionModal({
  profile,
  editingReflection,
  onClose,
  onSuccess,
}: ReflectionModalProps) {
  const isEdit = Boolean(editingReflection);

  const [weekRange, setWeekRange] = useState(
    editingReflection?.weekRange || 'Minggu ke-3, November 2026',
  );
  const [highlights, setHighlights] = useState(editingReflection?.highlights || '');
  const [challenges, setChallenges] = useState(editingReflection?.challenges || '');
  const [solutions, setSolutions] = useState(editingReflection?.solutions || '');
  const [kasih, setKasih] = useState(editingReflection?.kasih || '');
  const [integritas, setIntegritas] = useState(editingReflection?.integritas || '');
  const [pelayananTulus, setPelayananTulus] = useState(editingReflection?.pelayananTulus || '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (weekRange.trim().length < 3) {
      setError('Periode minggu wajib diisi.');
      return;
    }
    if (highlights.trim().length < 5) {
      setError('Pencapaian / kegiatan mingguan minimal 5 karakter.');
      return;
    }

    setSubmitting(true);
    try {
      await saveWeeklyReflection({
        id: editingReflection?.id,
        weekRange,
        highlights,
        challenges,
        solutions,
        kasih,
        integritas,
        pelayananTulus,
        profile,
      });
      onSuccess(
        isEdit
          ? 'Refleksi mingguan berhasil diperbarui.'
          : 'Refleksi mingguan berhasil dikirim untuk diperiksa Kepala Sekolah.',
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan refleksi mingguan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reflection-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[92vh] overflow-y-auto shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 sticky top-0 bg-white z-10">
          <div>
            <h2 id="reflection-modal-title" className="text-lg font-bold text-slate-900">
              {isEdit ? 'Edit Refleksi Mingguan' : 'Tulis Refleksi Mingguan Baru'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Refleksi kegiatan, pencapaian, dan evaluasi diri guru/karyawan SD Bopkri Gondolayu.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Tutup jendela refleksi"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-4">
          {isEdit && editingReflection?.reviewNote && (
            <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-900 space-y-1">
              <p className="font-semibold text-xs text-amber-800">
                Catatan Respon dari {editingReflection.reviewerName || 'Kepala Sekolah'}:
              </p>
              <p className="leading-relaxed">{editingReflection.reviewNote}</p>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700" htmlFor="week-range">
              Periode Minggu / Tanggal
            </label>
            <input
              id="week-range"
              type="text"
              required
              maxLength={100}
              disabled={submitting}
              value={weekRange}
              onChange={(e) => setWeekRange(e.target.value)}
              placeholder="Contoh: Minggu ke-3 (16 - 21 November 2026)"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700" htmlFor="ref-highlights">
              1. Pencapaian & Kegiatan Utama Minggu Ini
            </label>
            <textarea
              id="ref-highlights"
              rows={3}
              required
              maxLength={2000}
              disabled={submitting}
              value={highlights}
              onChange={(e) => setHighlights(e.target.value)}
              placeholder="Tuliskan materi pembelajaran yang telah disampaikan, kegiatan ekstrakurikuler, atau tugas administrasi yang diselesaikan..."
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700" htmlFor="ref-challenges">
              2. Kendala / Tantangan yang Dihadapi (opsional)
            </label>
            <textarea
              id="ref-challenges"
              rows={2}
              maxLength={2000}
              disabled={submitting}
              value={challenges}
              onChange={(e) => setChallenges(e.target.value)}
              placeholder="Tuliskan kendala saat KBM, fasilitas, atau koordinasi..."
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700" htmlFor="ref-solutions">
              3. Rencana Tindak Lanjut / Solusi (opsional)
            </label>
            <textarea
              id="ref-solutions"
              rows={2}
              maxLength={2000}
              disabled={submitting}
              value={solutions}
              onChange={(e) => setSolutions(e.target.value)}
              placeholder="Langkah perbaikan atau strategi minggu depan..."
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700" htmlFor="ref-kasih">
              4. Penerapan Nilai Kasih
            </label>
            <textarea
              id="ref-kasih"
              rows={2}
              maxLength={2000}
              disabled={submitting}
              value={kasih}
              onChange={(e) => setKasih(e.target.value)}
              placeholder="Tuliskan wujud penerapan nilai Kasih terhadap peserta didik, rekan kerja, maupun orang tua..."
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700" htmlFor="ref-integritas">
              5. Penerapan Nilai Integritas
            </label>
            <textarea
              id="ref-integritas"
              rows={2}
              maxLength={2000}
              disabled={submitting}
              value={integritas}
              onChange={(e) => setIntegritas(e.target.value)}
              placeholder="Tuliskan wujud kejujuran, kedisiplinan, dan tanggung jawab dalam melaksanakan tugas..."
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700" htmlFor="ref-pelayanan-tulus">
              6. Penerapan Nilai Pelayanan yang Tulus
            </label>
            <textarea
              id="ref-pelayanan-tulus"
              rows={2}
              maxLength={2000}
              disabled={submitting}
              value={pelayananTulus}
              onChange={(e) => setPelayananTulus(e.target.value)}
              placeholder="Tuliskan praktik pelayanan yang tulus, ramah, dan sepenuh hati di lingkungan sekolah..."
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
            />
          </div>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 px-5 py-2 bg-[#1E3A5F] text-white text-sm font-semibold rounded-lg hover:bg-[#162C49] transition-colors disabled:opacity-60"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{isEdit ? 'Simpan Perubahan Refleksi' : 'Kirim Refleksi Mingguan'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

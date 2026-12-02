import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  FileText,
  Loader2,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { collection, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../firebase';
import {
  deleteWeeklyReflection,
  markReflectionPrinted,
  reviewWeeklyReflection,
} from '../services/firestoreService';
import {
  REFLECTION_STATUS_LABELS,
  type ReflectionStatus,
  type UserProfile,
  type WeeklyReflection,
} from '../types';
import { formatDateTime, formatDateShort } from '../utils/formatters';
import { ReflectionModal } from './ReflectionModal';

interface ReflectionsViewProps {
  profile: UserProfile;
  onFeedback: (msg: string) => void;
}

export function ReflectionsView({ profile, onFeedback }: ReflectionsViewProps) {
  const [reflections, setReflections] = useState<WeeklyReflection[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ReflectionStatus>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRef, setEditingRef] = useState<WeeklyReflection | null>(null);
  const [inspectingRef, setInspectingRef] = useState<WeeklyReflection | null>(null);

  // Review state in inspect modal
  const [reviewStatus, setReviewStatus] = useState<Extract<ReflectionStatus, 'diterima' | 'revisi' | 'ditolak'>>('diterima');
  const [reviewNote, setReviewNote] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  // Delete state
  const [deletingRef, setDeletingRef] = useState<WeeklyReflection | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const isTeacher = profile.role === 'guru';
  const isPrincipalOrAdmin = profile.role === 'kepala_sekolah' || profile.role === 'super_admin';
  const isTu = profile.role === 'tu';

  useEffect(() => {
    let refQuery;
    if (isTeacher) {
      refQuery = query(
        collection(db, 'reflections'),
        where('userId', '==', profile.uid),
      );
    } else if (isTu) {
      refQuery = query(
        collection(db, 'reflections'),
        where('status', '==', 'diterima'),
      );
    } else {
      refQuery = query(collection(db, 'reflections'), orderBy('createdAt', 'desc'));
    }

    const unsub = onSnapshot(
      refQuery,
      (snap) => {
        const items = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<WeeklyReflection, 'id'>),
        }));
        // Sort descending by updated/created
        items.sort((a, b) => {
          const tA = a.createdAt?.toMillis?.() ?? 0;
          const tB = b.createdAt?.toMillis?.() ?? 0;
          return tB - tA;
        });
        setReflections(items);
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'reflections');
      },
    );

    return () => unsub();
  }, [profile, isTeacher, isTu]);

  const filteredReflections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reflections.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (q) {
        const hay = [
          item.weekRange,
          item.userName,
          item.userJabatan,
          item.highlights,
          item.challenges,
          item.solutions,
          item.kasih || '',
          item.integritas || '',
          item.pelayananTulus || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [reflections, searchQuery, statusFilter]);

  const handleReviewSubmit = async (refItem: WeeklyReflection) => {
    setReviewError(null);
    if ((reviewStatus === 'revisi' || reviewStatus === 'ditolak') && reviewNote.trim().length < 3) {
      setReviewError('Mohon tuliskan catatan alasan revisi atau penolakan (minimal 3 karakter).');
      return;
    }

    setReviewBusy(true);
    try {
      await reviewWeeklyReflection(refItem.id, reviewStatus, reviewNote, profile);
      onFeedback(`Refleksi mingguan ${refItem.userName} telah ${reviewStatus}.`);
      setInspectingRef(null);
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Gagal menyimpan respon refleksi.');
    } finally {
      setReviewBusy(false);
    }
  };

  const handlePrint = async (refItem: WeeklyReflection) => {
    if (isTu && !refItem.isPrinted) {
      try {
        await markReflectionPrinted(refItem.id, profile);
        onFeedback(`Status cetak refleksi ${refItem.userName} berhasil dicatat.`);
      } catch (err) {
        console.error(err);
      }
    }
    setTimeout(() => {
      window.print();
    }, 150);
  };

  const handleDeleteConfirm = async () => {
    if (!deletingRef) return;
    setDeleteBusy(true);
    try {
      await deleteWeeklyReflection(deletingRef.id);
      onFeedback('Refleksi mingguan berhasil dihapus.');
      setDeletingRef(null);
    } finally {
      setDeleteBusy(false);
    }
  };

  const renderStatusBadge = (status: ReflectionStatus) => {
    switch (status) {
      case 'diterima':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>{REFLECTION_STATUS_LABELS.diterima}</span>
          </span>
        );
      case 'revisi':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 whitespace-nowrap">
            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
            <span>{REFLECTION_STATUS_LABELS.revisi}</span>
          </span>
        );
      case 'ditolak':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 whitespace-nowrap">
            <XCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{REFLECTION_STATUS_LABELS.ditolak}</span>
          </span>
        );
      case 'menunggu':
      default:
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 whitespace-nowrap">
            <Clock className="w-3.5 h-3.5 shrink-0 text-slate-500" />
            <span>{REFLECTION_STATUS_LABELS.menunggu}</span>
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Write Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Refleksi Mingguan Guru & Karyawan
          </h2>
          <p className="text-sm text-slate-600">
            Catatan pencapaian, evaluasi, dan kendala mingguan yang diperiksa Kepala Sekolah dan dicetak TU.
          </p>
        </div>

        {(isTeacher || profile.role === 'super_admin') && (
          <button
            type="button"
            onClick={() => {
              setEditingRef(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#1E3A5F] text-white text-sm font-semibold rounded-lg hover:bg-[#162C49] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Tulis Refleksi Baru</span>
          </button>
        )}
      </div>

      {/* Main Table Card */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
            {(
              [
                { id: 'all', label: 'Semua Status' },
                { id: 'menunggu', label: 'Menunggu' },
                { id: 'revisi', label: 'Perlu Revisi' },
                { id: 'diterima', label: 'Diterima' },
                { id: 'ditolak', label: 'Ditolak' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari periode, nama, isi refleksi..."
              className="w-full sm:w-64 pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center text-sm text-slate-500">Memuat data refleksi...</div>
        ) : filteredReflections.length === 0 ? (
          <div className="p-14 text-center space-y-3">
            <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
              <FileText className="w-5 h-5" />
            </div>
            <div className="space-y-1 max-w-sm mx-auto">
              <p className="text-sm font-semibold text-slate-900">Belum ada refleksi mingguan</p>
              <p className="text-xs text-slate-500 leading-relaxed">
                {isTeacher
                  ? 'Mulai tulis refleksi mingguan Anda agar dapat diperiksa oleh Kepala Sekolah.'
                  : 'Belum ada refleksi yang sesuai dengan filter atau pencarian.'}
              </p>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Periode & Pengirim</th>
                  <th className="py-3 px-4">Pencapaian Utama</th>
                  <th className="py-3 px-4">Status Respon</th>
                  <th className="py-3 px-4 text-right">Tanggal</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredReflections.map((item) => {
                  const canEdit =
                    item.userId === profile.uid &&
                    (item.status === 'menunggu' || item.status === 'revisi');
                  const canDelete =
                    item.userId === profile.uid &&
                    (item.status === 'menunggu' || item.status === 'ditolak');

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="space-y-0.5">
                          <button
                            type="button"
                            onClick={() => {
                              setInspectingRef(item);
                              setReviewStatus(item.status === 'diterima' ? 'diterima' : 'diterima');
                              setReviewNote(item.reviewNote || '');
                            }}
                            className="font-semibold text-slate-900 hover:text-[#1E3A5F] text-left block"
                          >
                            {item.weekRange}
                          </button>
                          <p className="text-xs text-slate-500">
                            {item.userName} ({item.userJabatan})
                          </p>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 max-w-md">
                        <p className="text-xs text-slate-700 line-clamp-2">{item.highlights}</p>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="space-y-0.5">
                          {renderStatusBadge(item.status)}
                          {item.isPrinted && (
                            <p className="text-[11px] text-emerald-700 font-medium">Tercetak TU</p>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {formatDateShort(item.createdAt)}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingRef(item);
                                setModalOpen(true);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              Edit
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              setInspectingRef(item);
                              setReviewStatus(item.status === 'revisi' ? 'revisi' : 'diterima');
                              setReviewNote(item.reviewNote || '');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            {isPrincipalOrAdmin ? 'Periksa' : isTu ? 'Cetak' : 'Lihat'}
                          </button>

                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => setDeletingRef(item)}
                              aria-label="Hapus refleksi"
                              className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Write/Edit */}
      {modalOpen && (
        <ReflectionModal
          profile={profile}
          editingReflection={editingRef}
          onClose={() => {
            setModalOpen(false);
            setEditingRef(null);
          }}
          onSuccess={(msg) => onFeedback(msg)}
        />
      )}

      {/* Inspect / Review / Print Modal */}
      {inspectingRef && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-3xl max-h-[92vh] flex flex-col shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-white">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Detail Refleksi — {inspectingRef.weekRange}
                </h3>
                <p className="text-xs text-slate-500">
                  Oleh {inspectingRef.userName} ({inspectingRef.userJabatan}) · {formatDateTime(inspectingRef.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectingRef(null)}
                aria-label="Tutup pratinjau"
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-slate-50">
              {/* Printable Area */}
              <div id="printable-reflection-area" className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <div className="hidden print:block border-b-2 border-slate-900 pb-3 mb-4">
                  <p className="text-xs font-semibold text-slate-600 uppercase">Yayasan Bopkri Yogyakarta</p>
                  <h1 className="text-lg font-bold text-slate-900">SD BOPKRI GONDOLAYU</h1>
                  <p className="text-xs text-slate-600">Lembar Hasil Refleksi Mingguan Guru & Karyawan</p>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs text-slate-700 border-b border-slate-100 pb-3">
                  <p><strong>Nama:</strong> {inspectingRef.userName}</p>
                  <p><strong>Jabatan:</strong> {inspectingRef.userJabatan}</p>
                  <p><strong>Periode:</strong> {inspectingRef.weekRange}</p>
                  <p><strong>Status:</strong> {REFLECTION_STATUS_LABELS[inspectingRef.status]}</p>
                </div>

                <div className="space-y-4 text-sm text-slate-800">
                  <div className="space-y-1.5">
                    <h4 className="font-semibold text-xs text-slate-500 uppercase tracking-wider">
                      1. Pencapaian & Kegiatan Utama
                    </h4>
                    <p className="bg-slate-50 p-3.5 rounded-lg border border-slate-200 whitespace-pre-wrap leading-relaxed">
                      {inspectingRef.highlights}
                    </p>
                  </div>

                  {inspectingRef.challenges && (
                    <div className="space-y-1.5">
                      <h4 className="font-semibold text-xs text-slate-500 uppercase tracking-wider">
                        2. Kendala / Tantangan
                      </h4>
                      <p className="bg-slate-50 p-3.5 rounded-lg border border-slate-200 whitespace-pre-wrap leading-relaxed">
                        {inspectingRef.challenges}
                      </p>
                    </div>
                  )}

                  {inspectingRef.solutions && (
                    <div className="space-y-1.5">
                      <h4 className="font-semibold text-xs text-slate-500 uppercase tracking-wider">
                        3. Rencana Tindak Lanjut / Solusi
                      </h4>
                      <p className="bg-slate-50 p-3.5 rounded-lg border border-slate-200 whitespace-pre-wrap leading-relaxed">
                        {inspectingRef.solutions}
                      </p>
                    </div>
                  )}

                  {inspectingRef.kasih && (
                    <div className="space-y-1.5">
                      <h4 className="font-semibold text-xs text-slate-500 uppercase tracking-wider">
                        4. Penerapan Nilai Kasih
                      </h4>
                      <p className="bg-slate-50 p-3.5 rounded-lg border border-slate-200 whitespace-pre-wrap leading-relaxed">
                        {inspectingRef.kasih}
                      </p>
                    </div>
                  )}

                  {inspectingRef.integritas && (
                    <div className="space-y-1.5">
                      <h4 className="font-semibold text-xs text-slate-500 uppercase tracking-wider">
                        5. Penerapan Nilai Integritas
                      </h4>
                      <p className="bg-slate-50 p-3.5 rounded-lg border border-slate-200 whitespace-pre-wrap leading-relaxed">
                        {inspectingRef.integritas}
                      </p>
                    </div>
                  )}

                  {inspectingRef.pelayananTulus && (
                    <div className="space-y-1.5">
                      <h4 className="font-semibold text-xs text-slate-500 uppercase tracking-wider">
                        6. Penerapan Nilai Pelayanan yang Tulus
                      </h4>
                      <p className="bg-slate-50 p-3.5 rounded-lg border border-slate-200 whitespace-pre-wrap leading-relaxed">
                        {inspectingRef.pelayananTulus}
                      </p>
                    </div>
                  )}
                </div>

                {inspectingRef.reviewNote && (
                  <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 space-y-1">
                    <p className="text-xs font-semibold text-amber-800">
                      Respon Kepala Sekolah ({inspectingRef.reviewerName || 'Kepala Sekolah'}):
                    </p>
                    <p className="text-sm text-amber-950 leading-relaxed">{inspectingRef.reviewNote}</p>
                  </div>
                )}
              </div>

              {/* Principal Review Controls */}
              {isPrincipalOrAdmin && (
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                  <h4 className="text-sm font-semibold text-slate-900">Respon Kepala Sekolah</h4>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setReviewStatus('diterima')}
                      className={`flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                        reviewStatus === 'diterima'
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Terima
                    </button>
                    <button
                      type="button"
                      onClick={() => setReviewStatus('revisi')}
                      className={`flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                        reviewStatus === 'revisi'
                          ? 'bg-amber-600 text-white border-amber-600'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Revisi
                    </button>
                    <button
                      type="button"
                      onClick={() => setReviewStatus('ditolak')}
                      className={`flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                        reviewStatus === 'ditolak'
                          ? 'bg-red-600 text-white border-red-600'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Tolak
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700">
                      Catatan Respon {reviewStatus !== 'diterima' ? '(wajib diisi)' : '(opsional)'}
                    </label>
                    <textarea
                      rows={3}
                      maxLength={1000}
                      value={reviewNote}
                      onChange={(e) => setReviewNote(e.target.value)}
                      placeholder="Tuliskan catatan atau umpan balik untuk guru..."
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                    />
                  </div>

                  {reviewError && (
                    <div className="p-3 bg-red-50 border border-red-200 text-xs text-red-700 rounded-lg">
                      {reviewError}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={reviewBusy}
                    onClick={() => void handleReviewSubmit(inspectingRef)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#1E3A5F] text-white text-sm font-semibold rounded-lg hover:bg-[#162C49] disabled:opacity-60"
                  >
                    {reviewBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                    Simpan Respon Kepala Sekolah
                  </button>
                </div>
              )}

              {/* TU Print Controls */}
              {(isTu || isPrincipalOrAdmin) && inspectingRef.status === 'diterima' && (
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                  <h4 className="text-sm font-semibold text-slate-900">Pencetakan Tata Usaha (PDF)</h4>
                  <p className="text-xs text-slate-600">
                    Refleksi ini telah diterima oleh Kepala Sekolah dan siap dicetak atau disimpan sebagai berkas PDF.
                  </p>
                  <button
                    type="button"
                    onClick={() => void handlePrint(inspectingRef)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#1E3A5F] text-white text-sm font-semibold rounded-lg hover:bg-[#162C49]"
                  >
                    <Printer className="w-4 h-4" />
                    Cetak / Simpan PDF Refleksi
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {deletingRef && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">Hapus Refleksi Mingguan?</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Catatan refleksi untuk periode <span className="font-semibold">{deletingRef.weekRange}</span> akan dihapus permanen.
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deleteBusy}
                onClick={() => setDeletingRef(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleteBusy}
                onClick={() => void handleDeleteConfirm()}
                className="px-4 py-2 text-xs font-semibold text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-60"
              >
                {deleteBusy ? 'Menghapus...' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

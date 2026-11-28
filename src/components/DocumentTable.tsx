import { useMemo, useState } from 'react';
import {
  Eye,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileUp,
  Printer,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { deleteDocumentAndChunks } from '../services/firestoreService';
import {
  DOCUMENT_CATEGORIES,
  type DocumentStatus,
  type SchoolDocument,
  type UserProfile,
} from '../types';
import { formatDateTime, formatFileSize } from '../utils/formatters';
import { DocumentStatusLabel, PrintStatusLabel } from './DocumentStatusBadge';

interface DocumentTableProps {
  documents: SchoolDocument[];
  loading: boolean;
  profile: UserProfile;
  mode: 'my_docs' | 'review_queue' | 'tu_print' | 'all_overview';
  onInspect: (doc: SchoolDocument) => void;
  onRevise?: (doc: SchoolDocument) => void;
  onUploadClick?: () => void;
  onDeleteSuccess?: (message: string) => void;
}

export function DocumentTable({
  documents,
  loading,
  profile,
  mode,
  onInspect,
  onRevise,
  onUploadClick,
  onDeleteSuccess,
}: DocumentTableProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | DocumentStatus>('all');
  const [printFilter, setPrintFilter] = useState<'all' | 'unprinted' | 'printed'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [deletingDoc, setDeletingDoc] = useState<SchoolDocument | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const filteredDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return documents.filter((item) => {
      if (mode === 'tu_print') {
        if (item.status !== 'disetujui') return false;
        if (printFilter === 'unprinted' && item.isPrinted) return false;
        if (printFilter === 'printed' && !item.isPrinted) return false;
      } else if (statusFilter !== 'all' && item.status !== statusFilter) {
        return false;
      }

      if (categoryFilter !== 'all' && item.category !== categoryFilter) {
        return false;
      }

      if (q) {
        const haystack = [
          item.title,
          item.fileName,
          item.uploaderName,
          item.category,
          item.academicYear,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [documents, mode, searchQuery, statusFilter, printFilter, categoryFilter]);

  const confirmDelete = async () => {
    if (!deletingDoc) return;
    setDeletingBusy(true);
    try {
      await deleteDocumentAndChunks(deletingDoc.id, deletingDoc.chunkCount);
      onDeleteSuccess?.(`Dokumen "${deletingDoc.title}" berhasil dihapus.`);
      setDeletingDoc(null);
    } finally {
      setDeletingBusy(false);
    }
  };

  const renderFileIcon = (fileType: string) => {
    if (['jpg', 'jpeg', 'png'].includes(fileType)) {
      return <FileImage className="w-4 h-4 text-sky-700 shrink-0" />;
    }
    if (['xls', 'xlsx'].includes(fileType)) {
      return <FileSpreadsheet className="w-4 h-4 text-emerald-700 shrink-0" />;
    }
    return <FileText className="w-4 h-4 text-[#1E3A5F] shrink-0" />;
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      {/* Toolbar */}
      <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        {/* Segmented Filter Tabs */}
        {mode === 'tu_print' ? (
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
            {(
              [
                { id: 'all', label: 'Semua Disetujui' },
                { id: 'unprinted', label: 'Siap Dicetak' },
                { id: 'printed', label: 'Sudah Dicetak' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPrintFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  printFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'menunggu', label: 'Menunggu' },
                { id: 'revisi', label: 'Perlu Revisi' },
                { id: 'disetujui', label: 'Disetujui' },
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
        )}

        {/* Search & Category */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari judul, guru, berkas..."
              className="w-full sm:w-56 pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter kategori dokumen"
            className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
          >
            <option value="all">Semua Kategori</option>
            {DOCUMENT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Table Content */}
      {loading ? (
        <div className="divide-y divide-slate-100">
          {[1, 2, 3, 4].map((row) => (
            <div key={row} className="px-5 py-4 flex items-center justify-between gap-4 animate-pulse">
              <div className="space-y-2 flex-1">
                <div className="h-4 bg-slate-200 rounded w-1/3" />
                <div className="h-3 bg-slate-100 rounded w-1/2" />
              </div>
              <div className="h-4 bg-slate-200 rounded w-24" />
              <div className="h-7 bg-slate-100 rounded w-20" />
            </div>
          ))}
        </div>
      ) : filteredDocs.length === 0 ? (
        <div className="px-6 py-14 text-center space-y-3">
          <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
            <FileText className="w-5 h-5" />
          </div>
          <div className="space-y-1 max-w-sm mx-auto">
            <p className="text-sm font-semibold text-slate-900">
              Belum ada dokumen yang sesuai
            </p>
            <p className="text-xs text-slate-500 leading-relaxed">
              {mode === 'tu_print'
                ? 'Dokumen yang telah disetujui oleh Kepala Sekolah akan otomatis tampil di antrean cetak TU.'
                : 'Belum ada dokumen pada filter ini. Unggah dokumen baru atau sesuaikan kata kunci pencarian.'}
            </p>
          </div>
          {onUploadClick && (profile.role === 'guru' || profile.role === 'super_admin') && (
            <button
              type="button"
              onClick={onUploadClick}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#1E3A5F] text-white text-xs font-semibold rounded-lg hover:bg-[#162C49] transition-colors"
            >
              <FileUp className="w-3.5 h-3.5" />
              Unggah Dokumen Pertama
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Dokumen & Berkas</th>
                <th className="py-3 px-4">Pengirim</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Catatan / Cetak</th>
                <th className="py-3 px-4 text-right">Pembaruan</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredDocs.map((item) => {
                const canDelete =
                  profile.role === 'super_admin' ||
                  (item.uploaderId === profile.uid &&
                    (item.status === 'menunggu' || item.status === 'ditolak'));
                const canTeacherRevise =
                  item.status === 'revisi' &&
                  (item.uploaderId === profile.uid || profile.role === 'super_admin') &&
                  Boolean(onRevise);

                return (
                  <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 max-w-xs">
                      <div className="flex items-start gap-2.5">
                        <div className="mt-0.5">{renderFileIcon(item.fileType)}</div>
                        <div className="min-w-0 space-y-0.5">
                          <button
                            type="button"
                            onClick={() => onInspect(item)}
                            className="font-semibold text-slate-900 hover:text-[#1E3A5F] text-left truncate block max-w-[260px]"
                          >
                            {item.title}
                          </button>
                          <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                            <span>{item.category}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums uppercase">
                              {item.fileType}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {formatFileSize(item.fileSize)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">v{item.version}</span>
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="space-y-0.5">
                        <p className="text-xs font-medium text-slate-900 whitespace-nowrap">
                          {item.uploaderName}
                        </p>
                        <p className="text-xs text-slate-500 whitespace-nowrap">
                          {item.uploaderJabatan}
                        </p>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <DocumentStatusLabel status={item.status} />
                    </td>

                    <td className="py-3.5 px-4 max-w-[240px]">
                      {item.status === 'disetujui' ? (
                        <div className="space-y-0.5">
                          <PrintStatusLabel isPrinted={item.isPrinted} />
                          {item.isPrinted && item.printedByName && (
                            <p className="text-xs text-slate-500 truncate">
                              Oleh {item.printedByName}
                            </p>
                          )}
                        </div>
                      ) : item.reviewNote ? (
                        <p className="text-xs text-slate-600 line-clamp-2" title={item.reviewNote}>
                          {item.reviewNote}
                        </p>
                      ) : (
                        <span className="text-xs text-slate-400">Belum ada catatan</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {formatDateTime(item.updatedAt)}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {canTeacherRevise && onRevise && (
                          <button
                            type="button"
                            onClick={() => onRevise(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg hover:bg-amber-100 transition-colors whitespace-nowrap"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Revisi
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onInspect(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
                        >
                          {mode === 'tu_print' ? (
                            <>
                              <Printer className="w-3.5 h-3.5" />
                              Cetak
                            </>
                          ) : mode === 'review_queue' ? (
                            <>
                              <Eye className="w-3.5 h-3.5" />
                              Periksa
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5" />
                              Lihat
                            </>
                          )}
                        </button>

                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => setDeletingDoc(item)}
                            aria-label={`Hapus ${item.title}`}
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

      {/* Delete Confirmation Dialog */}
      {deletingDoc && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">Hapus Dokumen Digital?</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Dokumen <span className="font-semibold text-slate-900">{deletingDoc.title}</span>{' '}
              beserta berkas lampirannya akan dihapus permanen dari sistem cloud.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deletingBusy}
                onClick={() => setDeletingDoc(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deletingBusy}
                onClick={() => void confirmDelete()}
                className="px-4 py-2 text-xs font-semibold text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-60"
              >
                {deletingBusy ? 'Menghapus...' : 'Ya, Hapus Dokumen'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

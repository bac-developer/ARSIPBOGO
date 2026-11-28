import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  Printer,
  RotateCcw,
  X,
  XCircle,
} from 'lucide-react';
import {
  fetchDocumentDataUrl,
  markDocumentPrinted,
  reviewDocument,
} from '../services/firestoreService';
import type { DocumentStatus, SchoolDocument, UserProfile } from '../types';
import {
  dataUrlToBlobUrl,
  formatDateTime,
  formatFileSize,
  isImageFileType,
  isPdfFileType,
  triggerFileDownload,
} from '../utils/formatters';
import { DocumentStatusLabel, PrintStatusLabel } from './DocumentStatusBadge';

interface DocumentInspectModalProps {
  documentItem: SchoolDocument;
  profile: UserProfile;
  onClose: () => void;
  onActionSuccess: (message: string) => void;
}

export function DocumentInspectModal({
  documentItem,
  profile,
  onClose,
  onActionSuccess,
}: DocumentInspectModalProps) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loadingFile, setLoadingFile] = useState(true);
  const [fileError, setFileError] = useState<string | null>(null);

  const [reviewDecision, setReviewDecision] =
    useState<Extract<DocumentStatus, 'disetujui' | 'revisi' | 'ditolak'>>('disetujui');
  const [reviewNote, setReviewNote] = useState(documentItem.reviewNote || '');
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const canReview =
    (profile.role === 'kepala_sekolah' || profile.role === 'super_admin') &&
    (documentItem.status === 'menunggu' ||
      documentItem.status === 'revisi' ||
      profile.role === 'super_admin');

  const canPrint =
    (profile.role === 'tu' || profile.role === 'super_admin') &&
    documentItem.status === 'disetujui';

  useEffect(() => {
    let active = true;
    let createdBlobUrl: string | null = null;

    async function loadFile() {
      setLoadingFile(true);
      setFileError(null);
      try {
        const fetched = await fetchDocumentDataUrl(documentItem.id);
        if (!active) return;
        setDataUrl(fetched);
        if (isPdfFileType(documentItem.fileType)) {
          createdBlobUrl = dataUrlToBlobUrl(fetched);
          setBlobUrl(createdBlobUrl);
        }
      } catch (err) {
        if (!active) return;
        setFileError(err instanceof Error ? err.message : 'Gagal memuat isi dokumen.');
      } finally {
        if (active) setLoadingFile(false);
      }
    }

    void loadFile();

    return () => {
      active = false;
      if (createdBlobUrl) {
        URL.revokeObjectURL(createdBlobUrl);
      }
    };
  }, [documentItem.id, documentItem.fileType]);

  const handleDownload = () => {
    if (!dataUrl) return;
    triggerFileDownload(dataUrl, documentItem.fileName);
  };

  const handleReviewSubmit = async () => {
    setActionError(null);
    if ((reviewDecision === 'revisi' || reviewDecision === 'ditolak') && reviewNote.trim().length < 3) {
      setActionError('Mohon tuliskan catatan alasan revisi atau penolakan (minimal 3 karakter).');
      return;
    }

    setActionBusy(true);
    try {
      await reviewDocument(documentItem.id, reviewDecision, reviewNote, profile);
      const label =
        reviewDecision === 'disetujui'
          ? 'disetujui'
          : reviewDecision === 'revisi'
            ? 'dikembalikan untuk revisi'
            : 'ditolak';
      onActionSuccess(`Dokumen "${documentItem.title}" telah ${label}.`);
      onClose();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal menyimpan hasil pemeriksaan.');
    } finally {
      setActionBusy(false);
    }
  };

  const handlePrintAndRecord = async () => {
    setActionError(null);
    setActionBusy(true);
    try {
      await markDocumentPrinted(documentItem.id, profile);
      onActionSuccess(`Dokumen "${documentItem.title}" dicetak dan dicatat pada arsip TU.`);
      setTimeout(() => {
        window.print();
      }, 150);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal mencatat status cetak.');
    } finally {
      setActionBusy(false);
    }
  };

  const isImage = isImageFileType(documentItem.fileType);
  const isPdf = isPdfFileType(documentItem.fileType);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="inspect-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-5xl max-h-[94vh] flex flex-col shadow-xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-200 bg-white">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-3">
              <h2
                id="inspect-modal-title"
                className="text-lg font-bold text-slate-900 truncate max-w-2xl"
              >
                {documentItem.title}
              </h2>
              <DocumentStatusLabel status={documentItem.status} />
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>{documentItem.uploaderName}</span>
              <span aria-hidden="true">·</span>
              <span>{documentItem.uploaderJabatan}</span>
              <span aria-hidden="true">·</span>
              <span>{documentItem.category}</span>
              <span aria-hidden="true">·</span>
              <span>{documentItem.academicYear}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">v{documentItem.version}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{formatFileSize(documentItem.fileSize)}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {dataUrl && (
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Unduh Berkas
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pratinjau dokumen"
              className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto grid lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
          {/* Left: File Preview & Printable Area */}
          <div className="lg:col-span-7 p-6 bg-slate-50 flex flex-col gap-4">
            {loadingFile ? (
              <div className="flex-1 min-h-[360px] flex flex-col items-center justify-center gap-3 text-slate-500">
                <Loader2 className="w-7 h-7 animate-spin text-[#1E3A5F]" />
                <p className="text-sm">Memuat berkas dari penyimpanan cloud...</p>
              </div>
            ) : fileError ? (
              <div className="flex-1 min-h-[320px] flex flex-col items-center justify-center gap-2 text-red-600 p-6 text-center">
                <AlertCircle className="w-7 h-7" />
                <p className="text-sm font-medium">{fileError}</p>
              </div>
            ) : (
              <div id="printable-document-area" className="space-y-4">
                {/* Official Print Header (visible on print & TU review) */}
                <div className="hidden print:block border-b-2 border-slate-900 pb-4 mb-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                        Yayasan Bopkri Yogyakarta
                      </p>
                      <h1 className="text-xl font-bold text-slate-900">SD BOPKRI GONDOLAYU</h1>
                      <p className="text-xs text-slate-600">
                        Lembar Verifikasi & Cetak Arsip Dokumen Digital Sekolah
                      </p>
                    </div>
                    <div className="text-right text-xs font-mono tabular-nums text-slate-700">
                      <p>ID: {documentItem.id}</p>
                      <p>Versi: v{documentItem.version}</p>
                    </div>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-2 text-xs text-slate-800 border-t border-slate-300 pt-3">
                    <p>
                      <strong>Judul:</strong> {documentItem.title}
                    </p>
                    <p>
                      <strong>Kategori:</strong> {documentItem.category}
                    </p>
                    <p>
                      <strong>Pengirim:</strong> {documentItem.uploaderName} ({documentItem.uploaderJabatan})
                    </p>
                    <p>
                      <strong>Tahun Ajaran:</strong> {documentItem.academicYear}
                    </p>
                    <p>
                      <strong>Disetujui Oleh:</strong> {documentItem.reviewerName || 'Kepala Sekolah'}
                    </p>
                    <p>
                      <strong>Tanggal Persetujuan:</strong> {formatDateTime(documentItem.reviewedAt)}
                    </p>
                  </div>
                </div>

                {isImage && dataUrl ? (
                  <div className="bg-white border border-slate-200 rounded-lg p-3 flex items-center justify-center">
                    <img
                      src={dataUrl}
                      alt={documentItem.title}
                      referrerPolicy="no-referrer"
                      className="max-h-[480px] w-auto object-contain rounded"
                    />
                  </div>
                ) : isPdf && blobUrl ? (
                  <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                    <iframe
                      title={documentItem.title}
                      src={blobUrl}
                      className="w-full h-[480px]"
                    />
                  </div>
                ) : (
                  <div className="bg-white border border-slate-200 rounded-lg p-8 flex flex-col items-center justify-center text-center gap-4 min-h-[340px]">
                    <div className="w-14 h-14 rounded-xl bg-slate-100 text-[#1E3A5F] flex items-center justify-center">
                      {['xls', 'xlsx'].includes(documentItem.fileType) ? (
                        <FileSpreadsheet className="w-7 h-7" />
                      ) : (
                        <FileText className="w-7 h-7" />
                      )}
                    </div>
                    <div className="space-y-1.5 max-w-sm">
                      <p className="text-sm font-semibold text-slate-900 break-all">
                        {documentItem.fileName}
                      </p>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        Berkas {documentItem.fileType.toUpperCase()} ({formatFileSize(documentItem.fileSize)}) siap diunduh untuk dibuka di Microsoft Word/Excel atau dicetak beserta lembar pengesahan resmi.
                      </p>
                    </div>
                    {dataUrl && (
                      <button
                        type="button"
                        onClick={handleDownload}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-[#1E3A5F] text-white text-xs font-semibold rounded-lg hover:bg-[#162C49] transition-colors print:hidden"
                      >
                        <Download className="w-4 h-4" />
                        Unduh Berkas Asli ({documentItem.fileType.toUpperCase()})
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right: Metadata, Review Decision & Print Controls */}
          <div className="lg:col-span-5 p-6 bg-white space-y-6">
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">Detail Dokumen</h3>
              <dl className="space-y-2.5 text-sm">
                <div className="flex justify-between gap-4 py-1.5 border-b border-slate-100">
                  <dt className="text-slate-500">Nama Berkas</dt>
                  <dd className="text-slate-900 font-medium text-right break-all">
                    {documentItem.fileName}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-1.5 border-b border-slate-100">
                  <dt className="text-slate-500">Waktu Unggah</dt>
                  <dd className="text-slate-900 font-mono text-xs tabular-nums">
                    {formatDateTime(documentItem.createdAt)}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-1.5 border-b border-slate-100">
                  <dt className="text-slate-500">Pembaruan Terakhir</dt>
                  <dd className="text-slate-900 font-mono text-xs tabular-nums">
                    {formatDateTime(documentItem.updatedAt)}
                  </dd>
                </div>
                {documentItem.status === 'disetujui' && (
                  <div className="flex justify-between items-center gap-4 py-1.5 border-b border-slate-100">
                    <dt className="text-slate-500">Status Cetak TU</dt>
                    <dd>
                      <PrintStatusLabel isPrinted={documentItem.isPrinted} />
                    </dd>
                  </div>
                )}
              </dl>
              {documentItem.description && (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 leading-relaxed">
                  <span className="font-semibold text-slate-800 block mb-1">
                    Keterangan Pengunggah:
                  </span>
                  {documentItem.description}
                </div>
              )}
            </div>

            {documentItem.reviewerName && (
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-semibold text-slate-800">
                    Pemeriksa: {documentItem.reviewerName}
                  </span>
                  <span className="font-mono tabular-nums">
                    {formatDateTime(documentItem.reviewedAt)}
                  </span>
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {documentItem.reviewNote || 'Tidak ada catatan tambahan.'}
                </p>
              </div>
            )}

            {documentItem.isPrinted && (
              <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 space-y-1">
                <p className="font-semibold">Tercetak oleh Tata Usaha</p>
                <p>
                  Dicetak oleh {documentItem.printedByName} pada{' '}
                  <span className="font-mono tabular-nums">
                    {formatDateTime(documentItem.printedAt)}
                  </span>
                </p>
              </div>
            )}

            {actionError && (
              <div className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{actionError}</span>
              </div>
            )}

            {/* Kepala Sekolah Inspection Controls */}
            {canReview && (
              <div className="pt-4 border-t border-slate-200 space-y-4">
                <h3 className="text-sm font-semibold text-slate-900">
                  Keputusan Pemeriksaan Kepala Sekolah
                </h3>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setReviewDecision('disetujui')}
                    className={`flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                      reviewDecision === 'disetujui'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Setujui
                  </button>
                  <button
                    type="button"
                    onClick={() => setReviewDecision('revisi')}
                    className={`flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                      reviewDecision === 'revisi'
                        ? 'bg-amber-600 text-white border-amber-600'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Revisi
                  </button>
                  <button
                    type="button"
                    onClick={() => setReviewDecision('ditolak')}
                    className={`flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                      reviewDecision === 'ditolak'
                        ? 'bg-red-600 text-white border-red-600'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Tolak
                  </button>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700" htmlFor="review-note">
                    Catatan Pemeriksaan{' '}
                    {reviewDecision !== 'disetujui' ? '(wajib diisi)' : '(opsional)'}
                  </label>
                  <textarea
                    id="review-note"
                    rows={3}
                    maxLength={800}
                    value={reviewNote}
                    onChange={(e) => setReviewNote(e.target.value)}
                    placeholder={
                      reviewDecision === 'revisi'
                        ? 'Jelaskan bagian dokumen yang perlu diperbaiki oleh guru...'
                        : reviewDecision === 'ditolak'
                          ? 'Jelaskan alasan penolakan dokumen...'
                          : 'Catatan persetujuan (opsional)...'
                    }
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                  />
                </div>

                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => void handleReviewSubmit()}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#1E3A5F] text-white text-sm font-semibold rounded-lg hover:bg-[#162C49] transition-colors disabled:opacity-60"
                >
                  {actionBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                  Simpan Keputusan Pemeriksaan
                </button>
              </div>
            )}

            {/* TU Print Controls */}
            {canPrint && (
              <div className="pt-4 border-t border-slate-200 space-y-3">
                <h3 className="text-sm font-semibold text-slate-900">
                  Pencetakan Tata Usaha (TU)
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Dokumen ini telah disetujui oleh Kepala Sekolah. Klik tombol di bawah untuk
                  mencetak lembar pengesahan / dokumen dan mencatat status cetak secara otomatis.
                </p>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => void handlePrintAndRecord()}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#1E3A5F] text-white text-sm font-semibold rounded-lg hover:bg-[#162C49] transition-colors disabled:opacity-60"
                  >
                    {actionBusy ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Printer className="w-4 h-4" />
                    )}
                    Cetak & Tandai Tercetak
                  </button>
                  {isPdf && blobUrl && (
                    <a
                      href={blobUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-white border border-slate-300 text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors"
                    >
                      Buka PDF Penuh
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

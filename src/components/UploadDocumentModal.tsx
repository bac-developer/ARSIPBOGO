import { useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, FileText, FileUp, Loader2, Trash2, X } from 'lucide-react';
import { reviseDocument, uploadNewDocument } from '../services/firestoreService';
import {
  DOCUMENT_CATEGORIES,
  type AllowedFileType,
  type DocumentCategory,
  type SchoolDocument,
  type UserProfile,
} from '../types';
import { formatFileSize, validateSelectedFile } from '../utils/formatters';

interface UploadDocumentModalProps {
  profile: UserProfile;
  revisingDoc?: SchoolDocument | null;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

interface QueuedUploadItem {
  localId: string;
  file: File;
  fileType: AllowedFileType;
  title: string;
  category: DocumentCategory;
  status: 'pending' | 'uploading' | 'done' | 'error';
  errorMessage?: string;
}

function defaultTitleFromFilename(fileName: string): string {
  const baseName = fileName.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
  if (baseName.length >= 3) return baseName.slice(0, 150);
  return `${baseName || 'Dokumen'} Sekolah`.slice(0, 150);
}

export function UploadDocumentModal({
  profile,
  revisingDoc,
  onClose,
  onSuccess,
}: UploadDocumentModalProps) {
  const isRevision = Boolean(revisingDoc);

  // Shared / revision metadata
  const [title, setTitle] = useState(revisingDoc?.title || '');
  const [category, setCategory] = useState<DocumentCategory>(
    revisingDoc?.category || DOCUMENT_CATEGORIES[0],
  );
  const [academicYear, setAcademicYear] = useState(
    revisingDoc?.academicYear || '2026/2027 - Ganjil',
  );
  const [description, setDescription] = useState(revisingDoc?.description || '');

  // Revision single-file state
  const [revisionFile, setRevisionFile] = useState<File | null>(null);
  const [revisionFileType, setRevisionFileType] = useState<AllowedFileType | undefined>(undefined);

  // Multi-file upload queue state
  const [queuedItems, setQueuedItems] = useState<QueuedUploadItem[]>([]);

  const [dragging, setDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgressText, setUploadProgressText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFilesSelected = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError(null);

    if (isRevision) {
      const file = fileList[0];
      const check = validateSelectedFile(file);
      if (!check.valid || !check.ext) {
        setRevisionFile(null);
        setRevisionFileType(undefined);
        setError(check.error || 'Berkas tidak valid.');
        return;
      }
      setRevisionFile(file);
      setRevisionFileType(check.ext);
      return;
    }

    const errors: string[] = [];
    const added: QueuedUploadItem[] = [];

    Array.from(fileList).forEach((file, idx) => {
      const check = validateSelectedFile(file);
      if (!check.valid || !check.ext) {
        errors.push(`${file.name}: ${check.error || 'Berkas tidak valid.'}`);
        return;
      }
      added.push({
        localId: `${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 7)}`,
        file,
        fileType: check.ext,
        title: defaultTitleFromFilename(file.name),
        category,
        status: 'pending',
      });
    });

    if (added.length > 0) {
      setQueuedItems((prev) => [...prev, ...added]);
    }
    if (errors.length > 0) {
      setError(errors.join(' '));
    }
  };

  const handleFileInput = (e: ChangeEvent<HTMLInputElement>) => {
    handleFilesSelected(e.target.files);
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setDragging(false);
    handleFilesSelected(e.dataTransfer.files);
  };

  const handleDefaultCategoryChange = (nextCategory: DocumentCategory) => {
    setCategory(nextCategory);
    if (!isRevision) {
      setQueuedItems((prev) =>
        prev.map((item) =>
          item.status === 'pending' && item.category === category
            ? { ...item, category: nextCategory }
            : item,
        ),
      );
    }
  };

  const updateQueueItem = (
    localId: string,
    patch: Partial<Pick<QueuedUploadItem, 'title' | 'category'>>,
  ) => {
    setQueuedItems((prev) =>
      prev.map((item) => (item.localId === localId ? { ...item, ...patch } : item)),
    );
  };

  const removeQueueItem = (localId: string) => {
    setQueuedItems((prev) => prev.filter((item) => item.localId !== localId));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (academicYear.trim().length < 4) {
      setError('Tahun ajaran wajib diisi (contoh: 2026/2027 - Ganjil).');
      return;
    }

    if (isRevision && revisingDoc) {
      if (title.trim().length < 3) {
        setError('Judul dokumen minimal 3 karakter.');
        return;
      }

      setSubmitting(true);
      try {
        await reviseDocument({
          existingDocId: revisingDoc.id,
          existingVersion: revisingDoc.version,
          existingChunkCount: revisingDoc.chunkCount,
          title,
          category,
          academicYear,
          description,
          file: revisionFile,
          fileType: revisionFileType,
          uploader: profile,
        });
        onSuccess(`Revisi dokumen "${title.trim()}" berhasil dikirim untuk diperiksa kembali.`);
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal mengirim revisi dokumen.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Multi-file upload flow
    const pendingItems = queuedItems.filter((item) => item.status !== 'done');
    if (pendingItems.length === 0) {
      setError('Silakan pilih minimal satu berkas dokumen yang akan diunggah.');
      return;
    }

    const invalidTitle = pendingItems.find((item) => item.title.trim().length < 3);
    if (invalidTitle) {
      setError(`Judul dokumen untuk "${invalidTitle.file.name}" minimal 3 karakter.`);
      return;
    }

    setSubmitting(true);
    let successCount = 0;
    let firstError: string | null = null;

    for (let i = 0; i < pendingItems.length; i++) {
      const current = pendingItems[i];
      setUploadProgressText(`Mengunggah ${i + 1} dari ${pendingItems.length} dokumen...`);
      setQueuedItems((prev) =>
        prev.map((item) =>
          item.localId === current.localId
            ? { ...item, status: 'uploading', errorMessage: undefined }
            : item,
        ),
      );

      try {
        await uploadNewDocument({
          title: current.title,
          category: current.category,
          academicYear,
          description,
          file: current.file,
          fileType: current.fileType,
          uploader: profile,
        });
        successCount += 1;
        setQueuedItems((prev) =>
          prev.map((item) =>
            item.localId === current.localId ? { ...item, status: 'done' } : item,
          ),
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal mengunggah berkas.';
        if (!firstError) firstError = msg;
        setQueuedItems((prev) =>
          prev.map((item) =>
            item.localId === current.localId
              ? { ...item, status: 'error', errorMessage: msg }
              : item,
          ),
        );
      }
    }

    setUploadProgressText(null);
    setSubmitting(false);

    if (successCount === pendingItems.length) {
      onSuccess(
        successCount === 1
          ? `Dokumen "${pendingItems[0].title.trim()}" berhasil diunggah ke penyimpanan cloud.`
          : `${successCount} dokumen berhasil diunggah sekaligus ke penyimpanan cloud.`,
      );
      onClose();
    } else if (successCount > 0) {
      setError(
        `${successCount} dokumen berhasil diunggah, namun sebagian gagal: ${firstError || 'Periksa daftar di bawah.'}`,
      );
    } else {
      setError(firstError || 'Gagal mengunggah dokumen.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[92vh] overflow-y-auto shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 sticky top-0 bg-white z-10">
          <div>
            <h2 id="upload-modal-title" className="text-lg font-bold text-slate-900">
              {isRevision
                ? `Unggah Revisi Dokumen (v${(revisingDoc?.version || 1) + 1})`
                : 'Unggah Dokumen Digital'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isRevision
                ? 'Perbarui berkas atau keterangan sesuai catatan revisi Kepala Sekolah.'
                : 'Dapat mengunggah 1 atau beberapa berkas sekaligus (Word, PDF, Excel, JPG, JPEG, PNG, maks. 5 MB/berkas).'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Tutup jendela unggah"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-4">
          {isRevision && revisingDoc?.reviewNote && (
            <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-900 space-y-1">
              <p className="font-semibold text-xs text-amber-800">
                Catatan Revisi dari {revisingDoc.reviewerName || 'Kepala Sekolah'}:
              </p>
              <p className="leading-relaxed">{revisingDoc.reviewNote}</p>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {isRevision && (
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-700" htmlFor="doc-title">
                Judul Dokumen
              </label>
              <input
                id="doc-title"
                type="text"
                required
                minLength={3}
                maxLength={150}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: TOR Kegiatan Tengah Semester"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-700" htmlFor="doc-category">
                {isRevision ? 'Jenis / Kategori Dokumen' : 'Jenis Dokumen Default'}
              </label>
              <select
                id="doc-category"
                value={category}
                onChange={(e) => handleDefaultCategoryChange(e.target.value as DocumentCategory)}
                disabled={submitting}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
              >
                {DOCUMENT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-700" htmlFor="doc-year">
                Tahun Ajaran / Semester
              </label>
              <input
                id="doc-year"
                type="text"
                required
                minLength={4}
                maxLength={30}
                disabled={submitting}
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                placeholder="2026/2027 - Ganjil"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700" htmlFor="doc-desc">
              Keterangan Tambahan
            </label>
            <textarea
              id="doc-desc"
              rows={2}
              maxLength={600}
              disabled={submitting}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Catatan singkat untuk Kepala Sekolah atau TU (opsional)..."
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
            />
          </div>

          {/* Dropzone */}
          <div className="space-y-1.5">
            <span className="block text-sm font-medium text-slate-700">
              {isRevision
                ? 'Berkas Revisi (opsional jika hanya ubah keterangan)'
                : 'Pilih Satu atau Beberapa Berkas Dokumen'}
            </span>
            <label
              htmlFor="doc-file-input"
              onDragOver={(e) => {
                e.preventDefault();
                if (!submitting) setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              className={`flex flex-col items-center justify-center gap-2 p-5 border-2 border-dashed rounded-xl transition-colors ${
                submitting
                  ? 'border-slate-200 bg-slate-50 cursor-not-allowed opacity-70'
                  : dragging
                    ? 'border-[#1E3A5F] bg-blue-50/40 cursor-pointer'
                    : 'border-slate-300 bg-slate-50 hover:bg-slate-100/70 cursor-pointer'
              }`}
            >
              <FileUp className="w-6 h-6 text-[#1E3A5F]" />
              {isRevision && revisionFile ? (
                <div className="text-center space-y-1">
                  <p className="text-sm font-semibold text-slate-900 break-all">
                    {revisionFile.name}
                  </p>
                  <p className="text-xs font-mono text-slate-600 tabular-nums">
                    {revisionFileType?.toUpperCase()} · {formatFileSize(revisionFile.size)}
                  </p>
                </div>
              ) : (
                <div className="text-center space-y-1">
                  <p className="text-sm font-medium text-slate-700">
                    {isRevision
                      ? 'Klik untuk memilih berkas revisi atau seret ke sini'
                      : queuedItems.length > 0
                        ? 'Klik atau seret berkas lain untuk menambah antrean unggah'
                        : 'Klik untuk memilih 1 atau beberapa berkas, atau seret ke area ini'}
                  </p>
                  <p className="text-xs text-slate-500">
                    {isRevision
                      ? `Berkas saat ini: ${revisingDoc?.fileName}`
                      : 'Word, PDF, Excel, JPG, JPEG, atau PNG (maks. 5 MB per berkas)'}
                  </p>
                </div>
              )}
              <input
                id="doc-file-input"
                type="file"
                multiple={!isRevision}
                disabled={submitting}
                accept=".doc,.docx,.pdf,.xls,.xlsx,.jpg,.jpeg,.png"
                onChange={handleFileInput}
                className="sr-only"
              />
            </label>
          </div>

          {/* Multi-file Queued Items List */}
          {!isRevision && queuedItems.length > 0 && (
            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700">
                  Daftar Berkas Siap Diunggah ({queuedItems.length})
                </span>
                {uploadProgressText && (
                  <span className="font-medium text-[#1E3A5F]">{uploadProgressText}</span>
                )}
              </div>

              <div className="border border-slate-200 rounded-xl divide-y divide-slate-200 max-h-64 overflow-y-auto">
                {queuedItems.map((item, idx) => (
                  <div key={item.localId} className="p-3.5 bg-white space-y-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-xs text-slate-400 tabular-nums shrink-0">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <FileText className="w-4 h-4 text-[#1E3A5F] shrink-0" />
                        <span className="text-xs font-medium text-slate-700 truncate">
                          {item.file.name}
                        </span>
                        <span className="text-xs font-mono text-slate-400 tabular-nums shrink-0">
                          {formatFileSize(item.file.size)}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {item.status === 'uploading' && (
                          <Loader2 className="w-4 h-4 animate-spin text-[#1E3A5F]" />
                        )}
                        {item.status === 'done' && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Terkirim
                          </span>
                        )}
                        {item.status !== 'done' && !submitting && (
                          <button
                            type="button"
                            onClick={() => removeQueueItem(item.localId)}
                            aria-label={`Hapus ${item.file.name} dari daftar`}
                            className="p-1 text-slate-400 hover:text-red-600 rounded transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                      <div className="sm:col-span-7">
                        <input
                          type="text"
                          required
                          minLength={3}
                          maxLength={150}
                          disabled={submitting || item.status === 'done'}
                          value={item.title}
                          onChange={(e) =>
                            updateQueueItem(item.localId, { title: e.target.value })
                          }
                          aria-label={`Judul untuk ${item.file.name}`}
                          placeholder="Judul dokumen"
                          className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                        />
                      </div>
                      <div className="sm:col-span-5">
                        <select
                          disabled={submitting || item.status === 'done'}
                          value={item.category}
                          onChange={(e) =>
                            updateQueueItem(item.localId, {
                              category: e.target.value as DocumentCategory,
                            })
                          }
                          aria-label={`Jenis dokumen untuk ${item.file.name}`}
                          className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                        >
                          {DOCUMENT_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {item.errorMessage && (
                      <p className="text-xs text-red-600">{item.errorMessage}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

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
              <span>
                {isRevision
                  ? 'Kirim Revisi Dokumen'
                  : queuedItems.length > 1
                    ? `Unggah ${queuedItems.filter((i) => i.status !== 'done').length} Dokumen`
                    : 'Unggah & Kirim Dokumen'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

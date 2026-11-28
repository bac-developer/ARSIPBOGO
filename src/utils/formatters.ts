import type { Timestamp } from 'firebase/firestore';
import {
  ALLOWED_FILE_EXTENSIONS,
  CHUNK_CHAR_LIMIT,
  MAX_FILE_SIZE_BYTES,
  type AllowedFileType,
} from '../types';

export function formatDateTime(ts?: Timestamp | null): string {
  if (!ts) return 'Baru saja';
  try {
    const date = ts.toDate();
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return '-';
  }
}

export function formatDateShort(ts?: Timestamp | null): string {
  if (!ts) return '-';
  try {
    const date = ts.toDate();
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(date);
  } catch {
    return '-';
  }
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function extractFileExtension(fileName: string): AllowedFileType | null {
  const parts = fileName.trim().toLowerCase().split('.');
  if (parts.length < 2) return null;
  const ext = parts[parts.length - 1] as AllowedFileType;
  return ALLOWED_FILE_EXTENSIONS.includes(ext) ? ext : null;
}

export function validateSelectedFile(file: File): {
  valid: boolean;
  ext?: AllowedFileType;
  error?: string;
} {
  const ext = extractFileExtension(file.name);
  if (!ext) {
    return {
      valid: false,
      error:
        'Format berkas tidak didukung. Gunakan Word (.doc, .docx), PDF (.pdf), Excel (.xls, .xlsx), atau Gambar (.jpg, .jpeg, .png).',
    };
  }
  if (file.size <= 0) {
    return { valid: false, error: 'Berkas kosong dan tidak dapat diunggah.' };
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: `Ukuran berkas (${formatFileSize(file.size)}) melebihi batas maksimal 5 MB.`,
    };
  }
  return { valid: true, ext };
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Gagal membaca berkas.'));
      }
    };
    reader.onerror = () => reject(new Error('Gagal membaca berkas dari perangkat.'));
    reader.readAsDataURL(file);
  });
}

export function splitStringIntoChunks(dataUrl: string): string[] {
  const chunks: string[] = [];
  for (let i = 0; i < dataUrl.length; i += CHUNK_CHAR_LIMIT) {
    chunks.push(dataUrl.slice(i, i + CHUNK_CHAR_LIMIT));
  }
  return chunks;
}

export function dataUrlToBlobUrl(dataUrl: string): string {
  const [header, base64] = dataUrl.split(',');
  if (!header || !base64) return dataUrl;
  const mimeMatch = header.match(/data:([^;]+);base64/);
  const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mime });
  return URL.createObjectURL(blob);
}

export function triggerFileDownload(dataUrl: string, fileName: string): void {
  const blobUrl = dataUrlToBlobUrl(dataUrl);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
}

export function isImageFileType(fileType: string): boolean {
  return ['jpg', 'jpeg', 'png'].includes(fileType.toLowerCase());
}

export function isPdfFileType(fileType: string): boolean {
  return fileType.toLowerCase() === 'pdf';
}

export function sanitizeId(input: string): string {
  return input.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
}

export function translateAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';
  const message = error instanceof Error ? error.message : String(error);

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email atau kata sandi tidak sesuai. Periksa kembali kredensial Anda.';
    case 'auth/email-already-in-use':
      return 'Email tersebut sudah terdaftar. Silakan masuk atau gunakan email lain.';
    case 'auth/weak-password':
      return 'Kata sandi terlalu lemah. Gunakan minimal 6 karakter.';
    case 'auth/invalid-email':
      return 'Format alamat email tidak valid.';
    case 'auth/popup-closed-by-user':
      return 'Jendela masuk Google ditutup sebelum selesai.';
    case 'auth/popup-blocked':
      return 'Pop-up diblokir oleh peramban. Izinkan pop-up untuk masuk dengan Google.';
    case 'auth/too-many-requests':
      return 'Terlalu banyak percobaan. Silakan tunggu beberapa menit lalu coba lagi.';
    case 'auth/operation-not-allowed':
      return 'Metode login Email/Kata Sandi belum diaktifkan di Firebase Console. Gunakan Masuk dengan Google atau aktifkan penyedia Email/Password di Firebase Authentication.';
    default:
      if (message.includes('operation-not-allowed')) {
        return 'Metode login Email/Kata Sandi belum diaktifkan di Firebase Console. Gunakan Masuk dengan Google atau aktifkan penyedia Email/Password di Firebase Authentication.';
      }
      return message || 'Terjadi kendala saat autentikasi. Silakan coba lagi.';
  }
}

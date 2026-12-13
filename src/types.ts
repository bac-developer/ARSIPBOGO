import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'guru' | 'kepala_sekolah' | 'tu' | 'super_admin';

export type DocumentStatus = 'menunggu' | 'revisi' | 'disetujui' | 'ditolak';

export type AllowedFileType = 'pdf' | 'doc' | 'docx' | 'xls' | 'xlsx' | 'jpg' | 'jpeg' | 'png';

export type DocumentCategory =
  | 'TOR (Term of Reference)'
  | 'LPJ'
  | 'Soal'
  | 'RKT/ RKS'
  | 'Nilai PH'
  | 'Nilai EPB'
  | 'Modul Ajar / RPP'
  | 'Silabus / ATP'
  | 'Soal & Evaluasi'
  | 'Laporan Kegiatan'
  | 'Administrasi Kelas'
  | 'Surat & SK'
  | 'Lainnya';

export const DOCUMENT_CATEGORIES: DocumentCategory[] = [
  'TOR (Term of Reference)',
  'LPJ',
  'Soal',
  'RKT/ RKS',
  'Nilai PH',
  'Nilai EPB',
  'Modul Ajar / RPP',
  'Silabus / ATP',
  'Soal & Evaluasi',
  'Laporan Kegiatan',
  'Administrasi Kelas',
  'Surat & SK',
  'Lainnya',
];

export const ALLOWED_FILE_EXTENSIONS: AllowedFileType[] = [
  'pdf',
  'doc',
  'docx',
  'xls',
  'xlsx',
  'jpg',
  'jpeg',
  'png',
];

export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const CHUNK_CHAR_LIMIT = 650000;

export const ROLE_LABELS: Record<UserRole, string> = {
  guru: 'Guru / Karyawan',
  kepala_sekolah: 'Kepala Sekolah',
  tu: 'TU / Administrasi',
  super_admin: 'Super Admin',
};

export const STATUS_LABELS: Record<DocumentStatus, string> = {
  menunggu: 'Menunggu Pemeriksaan',
  revisi: 'Perlu Revisi',
  disetujui: 'Disetujui',
  ditolak: 'Ditolak',
};

export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  nip: string;
  jabatan: string;
  isActive: boolean;
  approvalStatus?: ApprovalStatus;
  inviteId?: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface PendingUserInvite {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  nip: string;
  jabatan: string;
  createdBy: string;
  createdAt: Timestamp | null;
}

export interface SchoolDocument {
  id: string;
  title: string;
  category: DocumentCategory;
  academicYear: string;
  description: string;
  fileName: string;
  fileType: AllowedFileType;
  mimeType: string;
  fileSize: number;
  chunkCount: number;
  version: number;
  uploaderId: string;
  uploaderName: string;
  uploaderJabatan: string;
  status: DocumentStatus;
  reviewNote: string;
  reviewerId: string;
  reviewerName: string;
  reviewedAt?: Timestamp | null;
  isPrinted: boolean;
  printedById: string;
  printedByName: string;
  printedAt?: Timestamp | null;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface AdminNotification {
  id: string;
  documentId: string;
  documentTitle: string;
  documentCategory: string;
  fileType: string;
  senderId: string;
  senderName: string;
  eventType: 'dokumen_baru' | 'revisi_dikirim';
  message: string;
  isRead: boolean;
  createdAt: Timestamp | null;
}

export type ReflectionStatus = 'menunggu' | 'revisi' | 'diterima' | 'ditolak';

export interface WeeklyReflection {
  id: string;
  userId: string;
  userName: string;
  userJabatan: string;
  weekRange: string;
  highlights: string;
  challenges: string;
  solutions: string;
  kasih?: string;
  integritas?: string;
  pelayananTulus?: string;
  status: ReflectionStatus;
  reviewNote: string;
  reviewerId: string;
  reviewerName: string;
  reviewedAt?: Timestamp | null;
  isPrinted: boolean;
  printedById: string;
  printedByName: string;
  printedAt?: Timestamp | null;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export const REFLECTION_STATUS_LABELS: Record<ReflectionStatus, string> = {
  menunggu: 'Menunggu Pemeriksaan',
  revisi: 'Perlu Revisi',
  diterima: 'Diterima',
  ditolak: 'Ditolak',
};

export const BOOTSTRAPPED_ADMIN_EMAIL = 'bogotaacademiccenter@gmail.com';

import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { OperationType, createAuthUserAsAdmin, db, handleFirestoreError } from '../firebase';
import type {
  AllowedFileType,
  ApprovalStatus,
  DocumentCategory,
  DocumentStatus,
  UserProfile,
  UserRole,
} from '../types';
import { readFileAsDataUrl, splitStringIntoChunks } from '../utils/formatters';

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`;
}

export interface UploadDocumentPayload {
  title: string;
  category: DocumentCategory;
  academicYear: string;
  description: string;
  file: File;
  fileType: AllowedFileType;
  uploader: UserProfile;
}

export async function uploadNewDocument(payload: UploadDocumentPayload): Promise<string> {
  const docId = generateId('doc');
  const notifId = generateId('notif');
  const dataUrl = await readFileAsDataUrl(payload.file);
  const chunks = splitStringIntoChunks(dataUrl);

  if (chunks.length > 10) {
    throw new Error('Ukuran berkas setelah pengkodean melebihi batas penyimpanan (maks 5 MB).');
  }

  const batch = writeBatch(db);
  const docRef = doc(db, 'documents', docId);

  batch.set(docRef, {
    title: payload.title.trim().slice(0, 150),
    category: payload.category,
    academicYear: payload.academicYear.trim().slice(0, 30),
    description: payload.description.trim().slice(0, 600),
    fileName: payload.file.name.trim().slice(0, 200),
    fileType: payload.fileType,
    mimeType: (payload.file.type || 'application/octet-stream').slice(0, 120),
    fileSize: payload.file.size,
    chunkCount: chunks.length,
    version: 1,
    uploaderId: payload.uploader.uid,
    uploaderName: payload.uploader.name.slice(0, 100),
    uploaderJabatan: (payload.uploader.jabatan || 'Guru / Karyawan').slice(0, 80),
    status: 'menunggu',
    reviewNote: '',
    reviewerId: '',
    reviewerName: '',
    isPrinted: false,
    printedById: '',
    printedByName: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  chunks.forEach((chunkData, index) => {
    const chunkRef = doc(db, 'documents', docId, 'chunks', `chunk_${index}`);
    batch.set(chunkRef, {
      index,
      data: chunkData,
      uploaderId: payload.uploader.uid,
    });
  });

  const notifRef = doc(db, 'notifications', notifId);
  batch.set(notifRef, {
    documentId: docId,
    documentTitle: payload.title.trim().slice(0, 150),
    documentCategory: payload.category,
    fileType: payload.fileType,
    senderId: payload.uploader.uid,
    senderName: payload.uploader.name.slice(0, 100),
    eventType: 'dokumen_baru',
    message: `${payload.uploader.name} mengunggah dokumen baru "${payload.title.trim().slice(0, 90)}"`,
    isRead: false,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return docId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `documents/${docId}`);
  }
}

export interface ReviseDocumentPayload {
  existingDocId: string;
  existingVersion: number;
  existingChunkCount: number;
  title: string;
  category: DocumentCategory;
  academicYear: string;
  description: string;
  file?: File | null;
  fileType?: AllowedFileType;
  uploader: UserProfile;
}

export async function reviseDocument(payload: ReviseDocumentPayload): Promise<void> {
  const docId = payload.existingDocId;
  const notifId = generateId('notif');
  const batch = writeBatch(db);
  const docRef = doc(db, 'documents', docId);

  const updateFields: Record<string, unknown> = {
    title: payload.title.trim().slice(0, 150),
    category: payload.category,
    academicYear: payload.academicYear.trim().slice(0, 30),
    description: payload.description.trim().slice(0, 600),
    version: payload.existingVersion + 1,
    status: 'menunggu',
    isPrinted: false,
    printedById: '',
    printedByName: '',
    updatedAt: serverTimestamp(),
  };

  if (payload.file && payload.fileType) {
    const dataUrl = await readFileAsDataUrl(payload.file);
    const chunks = splitStringIntoChunks(dataUrl);
    if (chunks.length > 10) {
      throw new Error('Ukuran berkas revisi melebihi batas penyimpanan (maks 5 MB).');
    }

    for (let i = 0; i < payload.existingChunkCount; i++) {
      batch.delete(doc(db, 'documents', docId, 'chunks', `chunk_${i}`));
    }

    chunks.forEach((chunkData, index) => {
      batch.set(doc(db, 'documents', docId, 'chunks', `chunk_${index}`), {
        index,
        data: chunkData,
        uploaderId: payload.uploader.uid,
      });
    });

    updateFields.fileName = payload.file.name.trim().slice(0, 200);
    updateFields.fileType = payload.fileType;
    updateFields.mimeType = (payload.file.type || 'application/octet-stream').slice(0, 120);
    updateFields.fileSize = payload.file.size;
    updateFields.chunkCount = chunks.length;
  }

  batch.update(docRef, updateFields);

  batch.set(doc(db, 'notifications', notifId), {
    documentId: docId,
    documentTitle: payload.title.trim().slice(0, 150),
    documentCategory: payload.category,
    fileType: payload.fileType || 'pdf',
    senderId: payload.uploader.uid,
    senderName: payload.uploader.name.slice(0, 100),
    eventType: 'revisi_dikirim',
    message: `${payload.uploader.name} mengirim ulang revisi v${payload.existingVersion + 1} untuk "${payload.title.trim().slice(0, 80)}"`,
    isRead: false,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `documents/${docId}`);
  }
}

export async function fetchDocumentDataUrl(docId: string): Promise<string> {
  const chunksPath = `documents/${docId}/chunks`;
  try {
    const q = query(collection(db, chunksPath), orderBy('index', 'asc'));
    const snap = await getDocs(q);
    if (snap.empty) {
      throw new Error('Berkas dokumen tidak ditemukan di penyimpanan cloud.');
    }
    const ordered = snap.docs
      .map((d) => d.data() as { index: number; data: string })
      .sort((a, b) => a.index - b.index);
    return ordered.map((item) => item.data).join('');
  } catch (error) {
    if (error instanceof Error && error.message.includes('tidak ditemukan')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.LIST, chunksPath);
  }
}

export async function reviewDocument(
  docId: string,
  status: Extract<DocumentStatus, 'disetujui' | 'revisi' | 'ditolak'>,
  reviewNote: string,
  reviewer: UserProfile,
): Promise<void> {
  const path = `documents/${docId}`;
  try {
    await updateDoc(doc(db, 'documents', docId), {
      status,
      reviewNote: reviewNote.trim().slice(0, 800),
      reviewerId: reviewer.uid,
      reviewerName: reviewer.name.slice(0, 100),
      reviewedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markDocumentPrinted(docId: string, printer: UserProfile): Promise<void> {
  const path = `documents/${docId}`;
  try {
    await updateDoc(doc(db, 'documents', docId), {
      isPrinted: true,
      printedById: printer.uid,
      printedByName: printer.name.slice(0, 100),
      printedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteDocumentAndChunks(docId: string, chunkCount: number): Promise<void> {
  const batch = writeBatch(db);
  for (let i = 0; i < chunkCount; i++) {
    batch.delete(doc(db, 'documents', docId, 'chunks', `chunk_${i}`));
  }
  batch.delete(doc(db, 'documents', docId));
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `documents/${docId}`);
  }
}

export async function markNotificationRead(notifId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notifId), { isRead: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notifId}`);
  }
}

export async function markAllNotificationsRead(notifIds: string[]): Promise<void> {
  if (notifIds.length === 0) return;
  const batch = writeBatch(db);
  notifIds.forEach((id) => {
    batch.update(doc(db, 'notifications', id), { isRead: true });
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'notifications');
  }
}

export async function createUserAccountAsAdmin(params: {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  nip: string;
  jabatan: string;
}): Promise<{ uid: string; verificationSent: boolean }> {
  const { uid, verificationSent } = await createAuthUserAsAdmin(
    params.email.trim().toLowerCase(),
    params.password,
    params.name.trim(),
  );

  try {
    await setDoc(doc(db, 'users', uid), {
      uid,
      name: params.name.trim().slice(0, 100),
      email: params.email.trim().toLowerCase().slice(0, 150),
      role: params.role,
      nip: params.nip.trim().slice(0, 40),
      jabatan: params.jabatan.trim().slice(0, 80),
      isActive: true,
      approvalStatus: 'approved',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { uid, verificationSent };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${uid}`);
  }
}

export async function createPendingGoogleInvite(params: {
  name: string;
  email: string;
  role: UserRole;
  nip: string;
  jabatan: string;
  adminUid: string;
}): Promise<string> {
  const inviteId = generateId('inv');
  try {
    await setDoc(doc(db, 'pending_users', inviteId), {
      email: params.email.trim().toLowerCase().slice(0, 150),
      name: params.name.trim().slice(0, 100),
      role: params.role,
      nip: params.nip.trim().slice(0, 40),
      jabatan: params.jabatan.trim().slice(0, 80),
      createdBy: params.adminUid,
      createdAt: serverTimestamp(),
    });
    return inviteId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `pending_users/${inviteId}`);
  }
}

export async function updateUserProfileAsAdmin(
  uid: string,
  updates: {
    name: string;
    role: UserRole;
    nip: string;
    jabatan: string;
    isActive: boolean;
    approvalStatus?: ApprovalStatus;
  },
): Promise<void> {
  try {
    const payload: Record<string, unknown> = {
      name: updates.name.trim().slice(0, 100),
      role: updates.role,
      nip: updates.nip.trim().slice(0, 40),
      jabatan: updates.jabatan.trim().slice(0, 80),
      isActive: updates.isActive,
      updatedAt: serverTimestamp(),
    };
    if (updates.isActive) {
      payload.approvalStatus = 'approved';
    } else if (updates.approvalStatus) {
      payload.approvalStatus = updates.approvalStatus;
    }
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function approveUserAccess(uid: string, role: UserRole): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      role,
      isActive: true,
      approvalStatus: 'approved',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function rejectUserAccess(uid: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      isActive: false,
      approvalStatus: 'rejected',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function deleteUserProfileAsAdmin(uid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }
}

export async function deletePendingInvite(inviteId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'pending_users', inviteId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `pending_users/${inviteId}`);
  }
}

export interface SaveReflectionPayload {
  id?: string;
  weekRange: string;
  highlights: string;
  challenges: string;
  solutions: string;
  kasih: string;
  integritas: string;
  pelayananTulus: string;
  profile: UserProfile;
}

export async function saveWeeklyReflection(payload: SaveReflectionPayload): Promise<string> {
  const isUpdate = Boolean(payload.id);
  const reflectionId = payload.id || generateId('ref');
  const refPath = `reflections/${reflectionId}`;

  const reflectionData: Record<string, unknown> = {
    userId: payload.profile.uid,
    userName: payload.profile.name.slice(0, 100),
    userJabatan: (payload.profile.jabatan || 'Guru / Karyawan').slice(0, 80),
    weekRange: payload.weekRange.trim().slice(0, 100),
    highlights: payload.highlights.trim().slice(0, 2000),
    challenges: payload.challenges.trim().slice(0, 2000),
    solutions: payload.solutions.trim().slice(0, 2000),
    kasih: payload.kasih.trim().slice(0, 2000),
    integritas: payload.integritas.trim().slice(0, 2000),
    pelayananTulus: payload.pelayananTulus.trim().slice(0, 2000),
    status: 'menunggu',
    reviewNote: '',
    reviewerId: '',
    reviewerName: '',
    isPrinted: false,
    printedById: '',
    printedByName: '',
    updatedAt: serverTimestamp(),
  };

  if (!isUpdate) {
    reflectionData.createdAt = serverTimestamp();
  }

  try {
    if (isUpdate) {
      await updateDoc(doc(db, refPath), reflectionData);
    } else {
      await setDoc(doc(db, refPath), reflectionData);
    }
    return reflectionId;
  } catch (error) {
    handleFirestoreError(error, isUpdate ? OperationType.UPDATE : OperationType.WRITE, refPath);
  }
}

export async function reviewWeeklyReflection(
  reflectionId: string,
  status: 'diterima' | 'revisi' | 'ditolak',
  reviewNote: string,
  reviewer: UserProfile,
): Promise<void> {
  const path = `reflections/${reflectionId}`;
  try {
    await updateDoc(doc(db, path), {
      status,
      reviewNote: reviewNote.trim().slice(0, 1000),
      reviewerId: reviewer.uid,
      reviewerName: reviewer.name.slice(0, 100),
      reviewedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markReflectionPrinted(reflectionId: string, printer: UserProfile): Promise<void> {
  const path = `reflections/${reflectionId}`;
  try {
    await updateDoc(doc(db, path), {
      isPrinted: true,
      printedById: printer.uid,
      printedByName: printer.name.slice(0, 100),
      printedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteWeeklyReflection(reflectionId: string): Promise<void> {
  const path = `reflections/${reflectionId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}


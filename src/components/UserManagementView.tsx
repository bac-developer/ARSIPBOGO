import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Edit3,
  Loader2,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../firebase';
import {
  approveUserAccess,
  createPendingGoogleInvite,
  createUserAccountAsAdmin,
  deletePendingInvite,
  deleteUserProfileAsAdmin,
  rejectUserAccess,
  updateUserProfileAsAdmin,
} from '../services/firestoreService';
import {
  ROLE_LABELS,
  type PendingUserInvite,
  type UserProfile,
  type UserRole,
} from '../types';
import { formatDateShort, translateAuthError } from '../utils/formatters';

interface UserManagementViewProps {
  currentProfile: UserProfile;
  onFeedback: (msg: string) => void;
}

function isUserPendingApproval(u: UserProfile): boolean {
  if (u.isActive) return false;
  if (u.approvalStatus === 'pending') return true;
  if (u.approvalStatus === 'rejected') return false;
  if (!u.approvalStatus && u.createdAt && u.updatedAt) {
    return Math.abs(u.updatedAt.toMillis() - u.createdAt.toMillis()) < 5000;
  }
  return false;
}

export function UserManagementView({ currentProfile, onFeedback }: UserManagementViewProps) {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [invites, setInvites] = useState<PendingUserInvite[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'pending' | UserRole>('all');
  const [pendingRoles, setPendingRoles] = useState<Record<string, UserRole>>({});
  const [approvalBusyUid, setApprovalBusyUid] = useState<string | null>(null);

  // Add user modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [addMethod, setAddMethod] = useState<'email_password' | 'google_invite'>('email_password');
  const [addName, setAddName] = useState('');
  const [addEmail, setAddEmail] = useState('');
  const [addPassword, setAddPassword] = useState('');
  const [addRole, setAddRole] = useState<UserRole>('guru');
  const [addNip, setAddNip] = useState('');
  const [addJabatan, setAddJabatan] = useState('Guru Kelas');
  const [addBusy, setAddBusy] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  // Edit user modal state
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('guru');
  const [editNip, setEditNip] = useState('');
  const [editJabatan, setEditJabatan] = useState('');
  const [editActive, setEditActive] = useState(true);
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Delete confirmation state
  const [deleteTarget, setDeleteTarget] = useState<
    { kind: 'user'; user: UserProfile } | { kind: 'invite'; invite: PendingUserInvite } | null
  >(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  useEffect(() => {
    const usersQuery = query(collection(db, 'users'), orderBy('createdAt', 'desc'));
    const unsubUsers = onSnapshot(
      usersQuery,
      (snap) => {
        setUsers(snap.docs.map((d) => d.data() as UserProfile));
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'users');
      },
    );

    const invitesQuery = query(collection(db, 'pending_users'), orderBy('createdAt', 'desc'));
    const unsubInvites = onSnapshot(
      invitesQuery,
      (snap) => {
        setInvites(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<PendingUserInvite, 'id'>),
          })),
        );
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'pending_users');
      },
    );

    return () => {
      unsubUsers();
      unsubInvites();
    };
  }, []);

  const pendingUsers = useMemo(
    () => users.filter((u) => isUserPendingApproval(u)),
    [users],
  );

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter === 'pending') {
        if (!isUserPendingApproval(u)) return false;
      } else if (roleFilter !== 'all' && u.role !== roleFilter) {
        return false;
      }
      if (q) {
        const hay = [u.name, u.email, u.nip, u.jabatan, ROLE_LABELS[u.role]].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [users, searchQuery, roleFilter]);

  const openEditModal = (u: UserProfile) => {
    setEditingUser(u);
    setEditName(u.name);
    setEditRole(u.role);
    setEditNip(u.nip);
    setEditJabatan(u.jabatan);
    setEditActive(u.isActive);
    setEditError(null);
  };

  const resetAddForm = () => {
    setAddName('');
    setAddEmail('');
    setAddPassword('');
    setAddRole('guru');
    setAddNip('');
    setAddJabatan('Guru Kelas');
    setAddError(null);
  };

  const handleAddSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAddError(null);

    if (addName.trim().length < 2) {
      setAddError('Nama pengguna minimal 2 karakter.');
      return;
    }
    if (!addEmail.trim().includes('@')) {
      setAddError('Format email tidak valid.');
      return;
    }
    if (addMethod === 'email_password' && addPassword.length < 6) {
      setAddError('Kata sandi minimal 6 karakter.');
      return;
    }

    setAddBusy(true);
    try {
      if (addMethod === 'email_password') {
        const result = await createUserAccountAsAdmin({
          name: addName,
          email: addEmail,
          password: addPassword,
          role: addRole,
          nip: addNip,
          jabatan: addJabatan,
        });
        onFeedback(
          result.verificationSent
            ? `Akun ${addName.trim()} berhasil dibuat. Email verifikasi telah dikirim ke ${addEmail.trim()}.`
            : `Akun ${addName.trim()} berhasil dibuat.`,
        );
      } else {
        await createPendingGoogleInvite({
          name: addName,
          email: addEmail,
          role: addRole,
          nip: addNip,
          jabatan: addJabatan,
          adminUid: currentProfile.uid,
        });
        onFeedback(
          `Pradaftar Google untuk ${addEmail.trim()} (${ROLE_LABELS[addRole]}) berhasil disimpan.`,
        );
      }
      resetAddForm();
      setShowAddModal(false);
    } catch (err) {
      setAddError(translateAuthError(err));
    } finally {
      setAddBusy(false);
    }
  };

  const handleEditSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setEditError(null);

    if (editName.trim().length < 2) {
      setEditError('Nama pengguna minimal 2 karakter.');
      return;
    }

    setEditBusy(true);
    try {
      await updateUserProfileAsAdmin(editingUser.uid, {
        name: editName,
        role: editRole,
        nip: editNip,
        jabatan: editJabatan,
        isActive: editActive,
      });
      onFeedback(`Data pengguna ${editName.trim()} berhasil diperbarui.`);
      setEditingUser(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Gagal memperbarui data pengguna.');
    } finally {
      setEditBusy(false);
    }
  };

  const handleApproveUser = async (u: UserProfile) => {
    const selectedRole = pendingRoles[u.uid] || u.role || 'guru';
    setApprovalBusyUid(u.uid);
    try {
      await approveUserAccess(u.uid, selectedRole);
      onFeedback(
        `Akses ${u.name} disetujui sebagai ${ROLE_LABELS[selectedRole]}. Pengguna kini dapat mengakses fitur portal.`,
      );
    } finally {
      setApprovalBusyUid(null);
    }
  };

  const handleRejectUser = async (u: UserProfile) => {
    setApprovalBusyUid(u.uid);
    try {
      await rejectUserAccess(u.uid);
      onFeedback(`Permintaan akses untuk ${u.name} telah ditolak.`);
    } finally {
      setApprovalBusyUid(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    try {
      if (deleteTarget.kind === 'user') {
        await deleteUserProfileAsAdmin(deleteTarget.user.uid);
        onFeedback(`Akun ${deleteTarget.user.name} berhasil dihapus dari daftar pengguna.`);
      } else {
        await deletePendingInvite(deleteTarget.invite.id);
        onFeedback(`Pradaftar ${deleteTarget.invite.email} berhasil dibatalkan.`);
      }
      setDeleteTarget(null);
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-slate-900">Manajemen Pengguna & Peran</h2>
          <p className="text-sm text-slate-600">
            Kelola akun Guru/Karyawan, Kepala Sekolah, TU/Administrasi, dan Super Admin.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            resetAddForm();
            setShowAddModal(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#1E3A5F] text-white text-sm font-semibold rounded-lg hover:bg-[#162C49] transition-colors whitespace-nowrap shrink-0"
        >
          <UserPlus className="w-4 h-4" />
          Tambah Pengguna
        </button>
      </div>

      {/* Pending User Approvals Queue */}
      {pendingUsers.length > 0 && (
        <div className="bg-amber-50/70 border border-amber-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-amber-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Clock className="w-4 h-4 text-amber-700 shrink-0" />
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Permintaan Persetujuan Akun Baru ({pendingUsers.length})
                </h3>
                <p className="text-xs text-slate-600">
                  Pilih peran dan setujui akun agar pengguna dapat mengakses seluruh fitur portal.
                </p>
              </div>
            </div>
          </div>

          <div className="divide-y divide-amber-200/70 bg-white">
            {pendingUsers.map((u) => {
              const selectedRole = pendingRoles[u.uid] || u.role || 'guru';
              const busy = approvalBusyUid === u.uid;
              return (
                <div
                  key={u.uid}
                  className="px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{u.name}</p>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                      <span>{u.email}</span>
                      <span aria-hidden="true">·</span>
                      <span>{u.jabatan || 'Guru / Karyawan'}</span>
                      {u.nip && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">NIP: {u.nip}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>Daftar {formatDateShort(u.createdAt)}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <select
                      aria-label={`Pilih peran untuk ${u.name}`}
                      disabled={busy}
                      value={selectedRole}
                      onChange={(e) =>
                        setPendingRoles((prev) => ({
                          ...prev,
                          [u.uid]: e.target.value as UserRole,
                        }))
                      }
                      className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                    >
                      <option value="guru">Guru / Karyawan</option>
                      <option value="kepala_sekolah">Kepala Sekolah</option>
                      <option value="tu">TU / Administrasi</option>
                      <option value="super_admin">Super Admin</option>
                    </select>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleApproveUser(u)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 transition-colors disabled:opacity-60"
                    >
                      {busy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <UserCheck className="w-3.5 h-3.5" />
                      )}
                      Setujui Akses
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleRejectUser(u)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50 transition-colors disabled:opacity-60"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Tolak
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Users Table Card */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
            {(
              [
                { id: 'all', label: 'Semua' },
                {
                  id: 'pending',
                  label:
                    pendingUsers.length > 0
                      ? `Menunggu Persetujuan (${pendingUsers.length})`
                      : 'Menunggu Persetujuan',
                },
                { id: 'guru', label: 'Guru / Karyawan' },
                { id: 'kepala_sekolah', label: 'Kepala Sekolah' },
                { id: 'tu', label: 'TU / Administrasi' },
                { id: 'super_admin', label: 'Super Admin' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRoleFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  roleFilter === tab.id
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
              placeholder="Cari nama, email, NIP..."
              className="w-full sm:w-64 pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Memuat daftar pengguna...</div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Users className="w-7 h-7 text-slate-400 mx-auto" />
            <p className="text-sm font-semibold text-slate-900">Tidak ada pengguna ditemukan</p>
            <p className="text-xs text-slate-500">Ubah filter peran atau tambahkan pengguna baru.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Nama & Email</th>
                  <th className="py-3 px-4">NIP / Jabatan</th>
                  <th className="py-3 px-4">Peran Akses</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Terdaftar</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredUsers.map((u) => {
                  const isSelf = u.uid === currentProfile.uid;
                  return (
                    <tr key={u.uid} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="space-y-0.5">
                          <p className="font-semibold text-slate-900">
                            {u.name} {isSelf && <span className="text-xs text-slate-500">(Anda)</span>}
                          </p>
                          <p className="text-xs text-slate-500">{u.email}</p>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="space-y-0.5 text-xs">
                          <p className="text-slate-900 font-medium">{u.jabatan || '-'}</p>
                          <p className="text-slate-500 font-mono tabular-nums">
                            {u.nip ? `NIP/NIY: ${u.nip}` : 'NIP belum diisi'}
                          </p>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs font-semibold text-slate-800 whitespace-nowrap">
                        {ROLE_LABELS[u.role]}
                      </td>
                      <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                        {u.isActive ? (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Aktif
                          </span>
                        ) : isUserPendingApproval(u) ? (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700">
                            <Clock className="w-3.5 h-3.5" />
                            Menunggu Persetujuan
                          </span>
                        ) : u.approvalStatus === 'rejected' ? (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-red-700">
                            <XCircle className="w-3.5 h-3.5" />
                            Ditolak
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-red-700">
                            <AlertCircle className="w-3.5 h-3.5" />
                            Nonaktif
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {formatDateShort(u.createdAt)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(u)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            Edit
                          </button>
                          {!isSelf && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget({ kind: 'user', user: u })}
                              aria-label={`Hapus ${u.name}`}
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

      {/* Pending Google Pre-Registrations */}
      {invites.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70">
            <h3 className="text-sm font-semibold text-slate-900">
              Pradaftar Akun Google (Menunggu Login Pertama)
            </h3>
          </div>
          <div className="divide-y divide-slate-100">
            {invites.map((inv) => (
              <div
                key={inv.id}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-slate-900">{inv.name}</p>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span>{inv.email}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-slate-700">{ROLE_LABELS[inv.role]}</span>
                    {inv.jabatan && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{inv.jabatan}</span>
                      </>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteTarget({ kind: 'invite', invite: inv })}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 transition-colors w-fit"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Batalkan Pradaftar
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add User Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h3 className="text-lg font-bold text-slate-900">Tambah Akun Pengguna</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleAddSubmit(e)} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setAddMethod('email_password')}
                  className={`py-2 px-3 text-xs font-medium rounded-md transition-colors ${
                    addMethod === 'email_password'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Akun Email & Kata Sandi
                </button>
                <button
                  type="button"
                  onClick={() => setAddMethod('google_invite')}
                  className={`py-2 px-3 text-xs font-medium rounded-md transition-colors ${
                    addMethod === 'google_invite'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Pradaftar Akun Google
                </button>
              </div>

              <p className="text-xs text-slate-500 leading-relaxed">
                {addMethod === 'email_password'
                  ? 'Membuat akun login baru langsung di Firebase Authentication beserta profil perannya.'
                  : 'Mendaftarkan email Google staf terlebih dahulu. Saat staf login dengan Google, peran otomatis aktif.'}
              </p>

              {addError && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{addError}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">Nama Lengkap</label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={addName}
                  onChange={(e) => setAddName(e.target.value)}
                  placeholder="Contoh: Yohanes Budi Santoso, S.Pd."
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">Alamat Email</label>
                <input
                  type="email"
                  required
                  maxLength={150}
                  value={addEmail}
                  onChange={(e) => setAddEmail(e.target.value)}
                  placeholder="nama@gmail.com"
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                />
              </div>

              {addMethod === 'email_password' && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Kata Sandi Awal
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={addPassword}
                    onChange={(e) => setAddPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">Peran Akses</label>
                  <select
                    value={addRole}
                    onChange={(e) => setAddRole(e.target.value as UserRole)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                  >
                    <option value="guru">Guru / Karyawan</option>
                    <option value="kepala_sekolah">Kepala Sekolah</option>
                    <option value="tu">TU / Administrasi</option>
                    <option value="super_admin">Super Admin</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">NIP / NIY</label>
                  <input
                    type="text"
                    maxLength={40}
                    value={addNip}
                    onChange={(e) => setAddNip(e.target.value)}
                    placeholder="Opsional"
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">Jabatan / Unit</label>
                <input
                  type="text"
                  maxLength={80}
                  value={addJabatan}
                  onChange={(e) => setAddJabatan(e.target.value)}
                  placeholder="Contoh: Guru Kelas V / Kepala Sekolah / Staf TU"
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={addBusy}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A5F] rounded-lg hover:bg-[#162C49] disabled:opacity-60"
                >
                  {addBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Simpan Pengguna
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {editingUser && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <div>
                <h3 className="text-base font-bold text-slate-900">Edit Data Pengguna</h3>
                <p className="text-xs text-slate-500">{editingUser.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleEditSubmit(e)} className="p-6 space-y-4">
              {editError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {editError}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">Nama Lengkap</label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">Peran Akses</label>
                  <select
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value as UserRole)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                  >
                    <option value="guru">Guru / Karyawan</option>
                    <option value="kepala_sekolah">Kepala Sekolah</option>
                    <option value="tu">TU / Administrasi</option>
                    <option value="super_admin">Super Admin</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">NIP / NIY</label>
                  <input
                    type="text"
                    maxLength={40}
                    value={editNip}
                    onChange={(e) => setEditNip(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">Jabatan / Unit</label>
                <input
                  type="text"
                  maxLength={80}
                  value={editJabatan}
                  onChange={(e) => setEditJabatan(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                />
              </div>

              {editingUser.uid !== currentProfile.uid && (
                <label className="flex items-center gap-2.5 pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editActive}
                    onChange={(e) => setEditActive(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-[#1E3A5F] focus:ring-[#1E3A5F]"
                  />
                  <span className="text-sm text-slate-700">Akun aktif (diizinkan masuk portal)</span>
                </label>
              )}

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={editBusy}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A5F] rounded-lg hover:bg-[#162C49] disabled:opacity-60"
                >
                  {editBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete User Confirmation */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">
              {deleteTarget.kind === 'user' ? 'Hapus Akun Pengguna?' : 'Batalkan Pradaftar Akun?'}
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              {deleteTarget.kind === 'user'
                ? `Pengguna ${deleteTarget.user.name} (${deleteTarget.user.email}) akan kehilangan akses ke sistem dokumen digital.`
                : `Pradaftar untuk ${deleteTarget.invite.email} akan dihapus.`}
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deleteBusy}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleteBusy}
                onClick={() => void handleConfirmDelete()}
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

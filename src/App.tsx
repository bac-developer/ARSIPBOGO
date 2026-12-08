import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  FileUp,
  LayoutDashboard,
  LogOut,
  Menu,
  Printer,
  RotateCcw,
  Users,
  X,
} from 'lucide-react';
import { collection, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import logoBogota from './assets/images/logo-bogota.png';
import { AuthScreen } from './components/AuthScreen';
import { DocumentInspectModal } from './components/DocumentInspectModal';
import { DocumentTable } from './components/DocumentTable';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ManualBookView } from './components/ManualBookView';
import { NotificationDrawer } from './components/NotificationDrawer';
import { ReflectionsView } from './components/ReflectionsView';
import { UploadDocumentModal } from './components/UploadDocumentModal';
import { UserManagementView } from './components/UserManagementView';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { OperationType, db, handleFirestoreError } from './firebase';
import {
  ROLE_LABELS,
  type AdminNotification,
  type SchoolDocument,
  type UserProfile,
  type UserRole,
} from './types';

type ActiveTab =
  | 'overview'
  | 'my_docs'
  | 'reflections'
  | 'review_queue'
  | 'tu_print'
  | 'users'
  | 'manual';

const TAB_LABELS: Record<ActiveTab, string> = {
  overview: 'Ringkasan Sistem',
  my_docs: 'Dokumen Saya',
  reflections: 'Refleksi Mingguan',
  review_queue: 'Verifikasi Kepala Sekolah',
  tu_print: 'Dashboard Cetak TU',
  users: 'Manajemen Pengguna',
  manual: 'Manual Book',
};

function getDefaultTabForRole(role: UserRole): ActiveTab {
  switch (role) {
    case 'kepala_sekolah':
      return 'review_queue';
    case 'tu':
      return 'tu_print';
    case 'super_admin':
      return 'overview';
    case 'guru':
    default:
      return 'my_docs';
  }
}

function sortDocsByUpdatedDesc(docs: SchoolDocument[]): SchoolDocument[] {
  return [...docs].sort((a, b) => {
    const tA = a.updatedAt?.toMillis?.() ?? 0;
    const tB = b.updatedAt?.toMillis?.() ?? 0;
    return tB - tA;
  });
}

function DashboardShell() {
  const { firebaseUser, profile, loading, isProfileMissing, logout } = useAuth();

  const [activeTab, setActiveTab] = useState<ActiveTab>('my_docs');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [documents, setDocuments] = useState<SchoolDocument[]>([]);
  const [docsLoading, setDocsLoading] = useState(true);

  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [notifDrawerOpen, setNotifDrawerOpen] = useState(false);
  const [realtimeToast, setRealtimeToast] = useState<AdminNotification | null>(null);
  const [actionToast, setActionToast] = useState<string | null>(null);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [revisingDoc, setRevisingDoc] = useState<SchoolDocument | null>(null);
  const [inspectingDoc, setInspectingDoc] = useState<SchoolDocument | null>(null);
  const [pendingUsersCount, setPendingUsersCount] = useState(0);

  const initialTabSetForUidRef = useRef<string | null>(null);
  const initialNotifsLoadedRef = useRef(false);

  useEffect(() => {
    if (profile && initialTabSetForUidRef.current !== profile.uid) {
      initialTabSetForUidRef.current = profile.uid;
      setActiveTab(getDefaultTabForRole(profile.role));
    }
    if (!profile) {
      initialTabSetForUidRef.current = null;
      initialNotifsLoadedRef.current = false;
    }
  }, [profile]);

  // Real-time document listener scoped by user role
  useEffect(() => {
    if (!firebaseUser || !profile || !profile.isActive) {
      setDocuments([]);
      setDocsLoading(false);
      return;
    }

    setDocsLoading(true);
    let docsQuery;
    if (profile.role === 'guru') {
      docsQuery = query(
        collection(db, 'documents'),
        where('uploaderId', '==', profile.uid),
      );
    } else if (profile.role === 'tu') {
      docsQuery = query(
        collection(db, 'documents'),
        where('status', '==', 'disetujui'),
      );
    } else {
      docsQuery = query(collection(db, 'documents'), orderBy('updatedAt', 'desc'));
    }

    const unsub = onSnapshot(
      docsQuery,
      (snap) => {
        const items = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SchoolDocument, 'id'>),
        }));
        setDocuments(sortDocsByUpdatedDesc(items));
        setDocsLoading(false);
      },
      (error) => {
        setDocsLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'documents');
      },
    );

    return () => unsub();
  }, [firebaseUser, profile]);

  // Real-time notification listener for Super Admin & Kepala Sekolah
  useEffect(() => {
    if (
      !firebaseUser ||
      !profile ||
      !profile.isActive ||
      (profile.role !== 'super_admin' && profile.role !== 'kepala_sekolah')
    ) {
      setNotifications([]);
      return;
    }

    initialNotifsLoadedRef.current = false;
    const notifQuery = query(collection(db, 'notifications'), orderBy('createdAt', 'desc'));

    const unsub = onSnapshot(
      notifQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AdminNotification, 'id'>),
        }));

        if (initialNotifsLoadedRef.current && profile.role === 'super_admin') {
          const newAdded = snap
            .docChanges()
            .filter((change) => change.type === 'added')
            .map((change) => ({
              id: change.doc.id,
              ...(change.doc.data() as Omit<AdminNotification, 'id'>),
            }))
            .find((item) => !item.isRead);

          if (newAdded) {
            setRealtimeToast(newAdded);
          }
        }

        initialNotifsLoadedRef.current = true;
        setNotifications(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'notifications');
      },
    );

    return () => unsub();
  }, [firebaseUser, profile]);

  // Real-time pending user approval count for Super Admin
  useEffect(() => {
    if (!firebaseUser || !profile || !profile.isActive || profile.role !== 'super_admin') {
      setPendingUsersCount(0);
      return;
    }

    const pendingQuery = query(collection(db, 'users'), where('isActive', '==', false));
    const unsub = onSnapshot(
      pendingQuery,
      (snap) => {
        const count = snap.docs.filter((d) => {
          const data = d.data() as UserProfile;
          if (data.approvalStatus === 'pending') return true;
          if (data.approvalStatus === 'rejected') return false;
          if (!data.approvalStatus && data.createdAt && data.updatedAt) {
            return Math.abs(data.updatedAt.toMillis() - data.createdAt.toMillis()) < 5000;
          }
          return false;
        }).length;
        setPendingUsersCount(count);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'users');
      },
    );

    return () => unsub();
  }, [firebaseUser, profile]);

  // Auto-dismiss feedback toast
  useEffect(() => {
    if (!actionToast) return;
    const timer = setTimeout(() => setActionToast(null), 5000);
    return () => clearTimeout(timer);
  }, [actionToast]);

  useEffect(() => {
    if (!realtimeToast) return;
    const timer = setTimeout(() => setRealtimeToast(null), 8000);
    return () => clearTimeout(timer);
  }, [realtimeToast]);

  const myDocuments = useMemo(() => {
    if (!profile) return [];
    return documents.filter((d) => d.uploaderId === profile.uid);
  }, [documents, profile]);

  const approvedDocuments = useMemo(
    () => documents.filter((d) => d.status === 'disetujui'),
    [documents],
  );

  const unreadNotifCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications],
  );

  const stats = useMemo(() => {
    const source = activeTab === 'my_docs' ? myDocuments : documents;
    return {
      total: source.length,
      menunggu: source.filter((d) => d.status === 'menunggu').length,
      revisi: source.filter((d) => d.status === 'revisi').length,
      disetujui: source.filter((d) => d.status === 'disetujui').length,
      ditolak: source.filter((d) => d.status === 'ditolak').length,
      siapCetak: approvedDocuments.filter((d) => !d.isPrinted).length,
      sudahDicetak: approvedDocuments.filter((d) => d.isPrinted).length,
    };
  }, [activeTab, myDocuments, documents, approvedDocuments]);

  const activeInspectingDoc = useMemo(() => {
    if (!inspectingDoc) return null;
    return documents.find((d) => d.id === inspectingDoc.id) ?? inspectingDoc;
  }, [documents, inspectingDoc]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-[#1E3A5F] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-medium text-slate-600">
            Menghubungkan ke sistem arsip SD Bopkri Gondolayu...
          </p>
        </div>
      </div>
    );
  }

  if (!firebaseUser || isProfileMissing || !profile || !profile.isActive) {
    return <AuthScreen />;
  }

  const navItems: { id: ActiveTab; label: string; icon: typeof LayoutDashboard }[] = [];
  if (profile.role === 'super_admin') {
    navItems.push({ id: 'overview', label: 'Ringkasan Sistem', icon: LayoutDashboard });
  }
  if (profile.role === 'guru' || profile.role === 'super_admin') {
    navItems.push({ id: 'my_docs', label: 'Dokumen Saya', icon: FileText });
  }
  navItems.push({ id: 'reflections', label: 'Refleksi Mingguan', icon: RotateCcw });
  if (profile.role === 'kepala_sekolah' || profile.role === 'super_admin') {
    navItems.push({ id: 'review_queue', label: 'Verifikasi Kepala Sekolah', icon: ClipboardCheck });
  }
  if (profile.role === 'tu' || profile.role === 'super_admin') {
    navItems.push({ id: 'tu_print', label: 'Dashboard Cetak TU', icon: Printer });
  }
  if (profile.role === 'super_admin') {
    navItems.push({ id: 'users', label: 'Manajemen Pengguna', icon: Users });
  }
  navItems.push({ id: 'manual', label: 'Manual Book', icon: BookOpen });

  const handleOpenDocumentById = (documentId: string) => {
    const found = documents.find((d) => d.id === documentId);
    if (found) {
      setInspectingDoc(found);
    } else {
      setActionToast('Dokumen tersebut tidak lagi tersedia.');
    }
  };

  const canUpload = profile.role === 'guru' || profile.role === 'super_admin';
  const canSeeNotifBell = profile.role === 'super_admin' || profile.role === 'kepala_sekolah';

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      {/* Brand Block */}
      <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-3">
        <img
          src={logoBogota}
          alt="Logo SD Bopkri Gondolayu"
          referrerPolicy="no-referrer"
          className="w-10 h-10 object-contain shrink-0"
        />
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#1E3A5F] truncate">Portal Dokumen Digital</p>
          <h1 className="text-sm font-bold text-slate-900 tracking-tight truncate">
            SD Bopkri Gondolayu
          </h1>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Menu Utama">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#1E3A5F] text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate flex-1 text-left">{item.label}</span>
              {item.id === 'users' && pendingUsersCount > 0 && (
                <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 tabular-nums shrink-0">
                  {pendingUsersCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* User Account Footer */}
      <div className="p-4 border-t border-slate-200 space-y-3 bg-slate-50/70">
        <div className="space-y-0.5 min-w-0">
          <p className="text-sm font-semibold text-slate-900 truncate">{profile.name}</p>
          <p className="text-xs text-slate-600 truncate">
            {ROLE_LABELS[profile.role]}
            {profile.jabatan ? ` · ${profile.jabatan}` : ''}
          </p>
          <p className="text-xs text-slate-400 truncate">{profile.email}</p>
        </div>

        <button
          type="button"
          onClick={() => void logout()}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          Keluar dari Akun
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[264px] shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[82vw] h-full z-10">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 whitespace-nowrap">
                SD Bopkri Gondolayu
              </span>
              <span className="hidden sm:inline text-slate-300" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-slate-900 truncate">
                {TAB_LABELS[activeTab]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {canSeeNotifBell && (
              <button
                type="button"
                onClick={() => setNotifDrawerOpen(true)}
                aria-label="Buka notifikasi dokumen masuk"
                className="relative inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Bell className="w-4 h-4 text-[#1E3A5F]" />
                <span className="hidden sm:inline">Notifikasi</span>
                {unreadNotifCount > 0 && (
                  <span className="font-mono text-xs font-bold text-white bg-red-600 px-1.5 py-0.5 rounded tabular-nums">
                    {unreadNotifCount}
                  </span>
                )}
              </button>
            )}

            {canUpload && activeTab !== 'users' && (
              <button
                type="button"
                onClick={() => {
                  setRevisingDoc(null);
                  setUploadOpen(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#1E3A5F] text-white text-xs sm:text-sm font-semibold rounded-lg hover:bg-[#162C49] transition-colors whitespace-nowrap shrink-0"
              >
                <FileUp className="w-4 h-4" />
                <span>Unggah Dokumen</span>
              </button>
            )}
          </div>
        </header>

        {/* Main Workspace Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto space-y-6">
          {activeTab === 'users' && profile.role === 'super_admin' ? (
            <UserManagementView
              currentProfile={profile}
              onFeedback={(msg) => setActionToast(msg)}
            />
          ) : activeTab === 'reflections' ? (
            <ReflectionsView
              profile={profile}
              onFeedback={(msg) => setActionToast(msg)}
            />
          ) : activeTab === 'manual' ? (
            <ManualBookView profile={profile} />
          ) : (
            <>
              {/* Page Title */}
              <div className="space-y-1">
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                  {TAB_LABELS[activeTab]}
                </h2>
                <p className="text-sm text-slate-600">
                  {activeTab === 'my_docs' &&
                    'Unggah dokumen digital dan pantau status pemeriksaan Kepala Sekolah secara real-time.'}
                  {activeTab === 'review_queue' &&
                    'Periksa kelengkapan dokumen guru serta berikan keputusan Disetujui, Revisi, atau Ditolak.'}
                  {activeTab === 'tu_print' &&
                    'Daftar dokumen resmi yang telah disetujui Kepala Sekolah dan siap dicetak oleh Tata Usaha.'}
                  {activeTab === 'overview' &&
                    'Pantauan seluruh alur pengumpulan, pemeriksaan, dan pencetakan dokumen SD Bopkri Gondolayu.'}
                </p>
              </div>

              {profile.role === 'super_admin' && pendingUsersCount > 0 && activeTab === 'overview' && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-amber-950">
                      Ada {pendingUsersCount} pengguna baru menunggu persetujuan Super Admin
                    </p>
                    <p className="text-xs text-amber-800">
                      Setujui pendaftaran atau login Google pertama kali agar pengguna dapat mengakses fitur portal.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('users')}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#1E3A5F] text-white text-xs font-semibold rounded-lg hover:bg-[#162C49] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Users className="w-3.5 h-3.5" />
                    Tinjau & Setujui Pengguna
                  </button>
                </div>
              )}

              {/* Role-Aware KPI Strip */}
              {activeTab === 'tu_print' ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
                    <p className="text-xs font-medium text-slate-500">Total Dokumen Disetujui</p>
                    <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
                      {approvedDocuments.length}
                    </p>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
                    <p className="text-xs font-medium text-amber-700">Menunggu Dicetak</p>
                    <p className="text-2xl font-bold font-mono tabular-nums text-amber-700">
                      {stats.siapCetak}
                    </p>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
                    <p className="text-xs font-medium text-emerald-700">Sudah Dicetak TU</p>
                    <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700">
                      {stats.sudahDicetak}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
                    <p className="text-xs font-medium text-slate-500">Total Dokumen</p>
                    <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
                      {stats.total}
                    </p>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
                    <p className="text-xs font-medium text-slate-600">Menunggu Pemeriksaan</p>
                    <p className="text-2xl font-bold font-mono tabular-nums text-[#1E3A5F]">
                      {stats.menunggu}
                    </p>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
                    <p className="text-xs font-medium text-amber-700">Perlu Revisi</p>
                    <p className="text-2xl font-bold font-mono tabular-nums text-amber-700">
                      {stats.revisi}
                    </p>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
                    <p className="text-xs font-medium text-emerald-700">Disetujui Kepala Sekolah</p>
                    <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700">
                      {stats.disetujui}
                    </p>
                  </div>
                </div>
              )}

              {/* Primary Document Table */}
              <DocumentTable
                documents={activeTab === 'my_docs' ? myDocuments : documents}
                loading={docsLoading}
                profile={profile}
                mode={
                  activeTab === 'my_docs'
                    ? 'my_docs'
                    : activeTab === 'review_queue'
                      ? 'review_queue'
                      : activeTab === 'tu_print'
                        ? 'tu_print'
                        : 'all_overview'
                }
                onInspect={(docItem) => setInspectingDoc(docItem)}
                onRevise={(docItem) => {
                  setRevisingDoc(docItem);
                  setUploadOpen(true);
                }}
                onUploadClick={
                  canUpload
                    ? () => {
                        setRevisingDoc(null);
                        setUploadOpen(true);
                      }
                    : undefined
                }
                onDeleteSuccess={(msg) => setActionToast(msg)}
              />
            </>
          )}
        </main>
      </div>

      {/* Upload / Revise Modal */}
      {uploadOpen && (
        <UploadDocumentModal
          profile={profile}
          revisingDoc={revisingDoc}
          onClose={() => {
            setUploadOpen(false);
            setRevisingDoc(null);
          }}
          onSuccess={(msg) => setActionToast(msg)}
        />
      )}

      {/* Inspect / Review / Print Modal */}
      {activeInspectingDoc && (
        <DocumentInspectModal
          documentItem={activeInspectingDoc}
          profile={profile}
          onClose={() => setInspectingDoc(null)}
          onActionSuccess={(msg) => setActionToast(msg)}
        />
      )}

      {/* Real-time Notification Drawer */}
      <NotificationDrawer
        open={notifDrawerOpen}
        notifications={notifications}
        onClose={() => setNotifDrawerOpen(false)}
        onSelectDocument={handleOpenDocumentById}
      />

      {/* Stacked Toast Container */}
      {(actionToast || (realtimeToast && profile.role === 'super_admin')) && (
        <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-3 items-end max-w-md">
          {realtimeToast && profile.role === 'super_admin' && (
            <div className="w-full bg-white border border-slate-200 rounded-xl p-4 shadow-xl flex items-start gap-3">
              <div className="p-2 rounded-lg bg-[#1E3A5F] text-white shrink-0">
                {realtimeToast.eventType === 'revisi_dikirim' ? (
                  <RotateCcw className="w-4 h-4" />
                ) : (
                  <Bell className="w-4 h-4" />
                )}
              </div>
              <div className="flex-1 min-w-0 space-y-1">
                <p className="text-xs font-semibold text-[#1E3A5F]">
                  {realtimeToast.eventType === 'revisi_dikirim'
                    ? 'Revisi Dokumen Masuk (Real-Time)'
                    : 'Dokumen Baru Masuk (Real-Time)'}
                </p>
                <p className="text-sm font-medium text-slate-900 leading-snug">
                  {realtimeToast.message}
                </p>
                <div className="pt-1 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      const docId = realtimeToast.documentId;
                      setRealtimeToast(null);
                      handleOpenDocumentById(docId);
                    }}
                    className="text-xs font-semibold text-[#1E3A5F] hover:underline"
                  >
                    Buka Dokumen
                  </button>
                  <button
                    type="button"
                    onClick={() => setRealtimeToast(null)}
                    className="text-xs text-slate-500 hover:text-slate-700"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            </div>
          )}

          {actionToast && (
            <div className="bg-slate-900 text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-3 text-sm">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="flex-1 leading-snug">{actionToast}</span>
              <button
                type="button"
                onClick={() => setActionToast(null)}
                aria-label="Tutup pemberitahuan"
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <DashboardShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}

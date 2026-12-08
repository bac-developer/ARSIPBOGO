import { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ClipboardCheck,
  Clock,
  FileUp,
  Loader2,
  LogOut,
  Printer,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import logoBogota from '../assets/images/logo-bogota.png';
import { useAuth } from '../contexts/AuthContext';
import { translateAuthError } from '../utils/formatters';

const ROLE_SUMMARIES = [
  {
    id: 'guru',
    title: 'Guru / Karyawan',
    subtitle: 'Unggah dokumen & tulis refleksi mingguan',
    icon: FileUp,
  },
  {
    id: 'kepala_sekolah',
    title: 'Kepala Sekolah',
    subtitle: 'Periksa dokumen & respon refleksi',
    icon: ClipboardCheck,
  },
  {
    id: 'tu',
    title: 'TU / Administrasi',
    subtitle: 'Cetak dokumen sah & PDF refleksi',
    icon: Printer,
  },
  {
    id: 'super_admin',
    title: 'Super Admin',
    subtitle: 'Persetujuan akun & kelola semua akses',
    icon: ShieldCheck,
  },
];

function SchoolEmblem({ size = 'lg' }: { size?: 'sm' | 'lg' }) {
  const [logoError, setLogoError] = useState(false);

  if (size === 'sm') {
    return (
      <div className="w-12 h-12 rounded-full bg-white border border-slate-200 p-1 flex items-center justify-center shrink-0">
        {logoError ? (
          <span className="text-[10px] font-bold text-[#1E3A5F]">BOGOTA</span>
        ) : (
          <img
            src={logoBogota}
            alt="Logo SD Bopkri Gondolayu Yogyakarta"
            referrerPolicy="no-referrer"
            onError={() => setLogoError(true)}
            className="w-full h-full object-contain"
          />
        )}
      </div>
    );
  }

  return (
    <div className="w-32 h-32 sm:w-36 sm:h-36 rounded-full bg-white p-2.5 shadow-md ring-4 ring-white/15 flex items-center justify-center shrink-0">
      {logoError ? (
        <div className="w-full h-full rounded-full bg-slate-100 flex flex-col items-center justify-center text-[#0F2942]">
          <ShieldCheck className="w-9 h-9 text-[#1E3A5F]" />
          <span className="text-[11px] font-bold tracking-tight mt-1">BOGOTA</span>
        </div>
      ) : (
        <img
          src={logoBogota}
          alt="Logo SD Bopkri Gondolayu Yogyakarta"
          referrerPolicy="no-referrer"
          onError={() => setLogoError(true)}
          className="w-full h-full object-contain"
        />
      )}
    </div>
  );
}

export function AuthScreen() {
  const { firebaseUser, profile, isProfileMissing, loginWithGoogle, logout } = useAuth();

  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Blocked / pending approval / rejected / deactivated account view
  if (firebaseUser && profile && !profile.isActive) {
    const isRejected = profile.approvalStatus === 'rejected';
    const isLegacyPending =
      !profile.approvalStatus &&
      Boolean(
        profile.createdAt &&
          profile.updatedAt &&
          Math.abs(profile.updatedAt.toMillis() - profile.createdAt.toMillis()) < 5000,
      );
    const isPendingApproval = profile.approvalStatus === 'pending' || isLegacyPending;

    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:24px_24px] opacity-40"
        />
        <div className="relative z-10 max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 space-y-5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div
              className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                isRejected ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-700'
              }`}
            >
              {isPendingApproval ? (
                <Clock className="w-6 h-6" />
              ) : (
                <ShieldAlert className="w-6 h-6" />
              )}
            </div>
            <SchoolEmblem size="sm" />
          </div>

          <div className="space-y-2">
            <h1 className="text-xl font-bold text-slate-900">
              {isPendingApproval
                ? 'Menunggu Persetujuan Super Admin'
                : isRejected
                  ? 'Pendaftaran Belum Disetujui'
                  : 'Akun Dinonaktifkan'}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              {isPendingApproval ? (
                <>
                  Akun Google Anda (
                  <span className="font-semibold text-slate-900">{profile.email}</span>) telah
                  tercatat dan sedang menunggu persetujuan dari Super Admin SD Bopkri Gondolayu.
                  Seluruh fitur portal akan otomatis terbuka setelah Super Admin menyetujui dan
                  menetapkan peran akses Anda.
                </>
              ) : isRejected ? (
                <>
                  Permintaan akses untuk akun{' '}
                  <span className="font-semibold text-slate-900">{profile.email}</span> belum dapat
                  disetujui oleh Super Admin. Silakan hubungi administrator sekolah untuk informasi
                  lebih lanjut.
                </>
              ) : (
                <>
                  Akun Anda ({profile.email}) saat ini berstatus nonaktif. Silakan hubungi Super
                  Admin atau Kepala Sekolah SD Bopkri Gondolayu untuk mengaktifkan kembali akses
                  Anda.
                </>
              )}
            </p>
          </div>

          {isPendingApproval && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-1.5 text-xs text-slate-600">
              <div className="flex justify-between gap-3">
                <span className="text-slate-500">Nama</span>
                <span className="font-medium text-slate-900 text-right">{profile.name}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500">Jabatan</span>
                <span className="font-medium text-slate-900 text-right">
                  {profile.jabatan || '-'}
                </span>
              </div>
              {profile.nip && (
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">NIP / NIY</span>
                  <span className="font-mono text-slate-900 text-right">{profile.nip}</span>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => void logout()}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-900 text-white text-sm font-medium rounded-xl hover:bg-slate-800 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Keluar / Gunakan Akun Google Lain
          </button>
        </div>
      </div>
    );
  }

  if (firebaseUser && isProfileMissing) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:24px_24px] opacity-40"
        />
        <div className="relative z-10 max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 space-y-5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div className="w-12 h-12 rounded-xl bg-red-50 text-red-600 flex items-center justify-center">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <SchoolEmblem size="sm" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-bold text-slate-900">Akses Akun Dicabut</h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Data profil untuk akun {firebaseUser.email} tidak ditemukan atau telah dihapus oleh
              Super Admin. Hubungi administrator sekolah jika ini merupakan kekeliruan.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-900 text-white text-sm font-medium rounded-xl hover:bg-slate-800 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Kembali ke Halaman Masuk
          </button>
        </div>
      </div>
    );
  }

  const handleGoogleLogin = async () => {
    setError(null);
    setGoogleLoading(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      setError(translateAuthError(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex items-center justify-center p-4 sm:p-8 lg:p-12 relative overflow-hidden">
      {/* Subtle Background Dot Grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:24px_24px] opacity-40"
      />

      {/* Centered Elegant Split Portal Card */}
      <main className="relative z-10 w-full max-w-5xl bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* Left Identity Column */}
        <section className="lg:col-span-5 bg-gradient-to-br from-[#0F2942] via-[#133857] to-[#0B4F3C] text-white p-8 sm:p-10 lg:p-12 flex flex-col items-center justify-center text-center">
          <SchoolEmblem size="lg" />

          <h1 className="mt-7 text-2xl sm:text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
            Portal Dokumen Digital
          </h1>
          <p className="mt-2 text-sm font-semibold tracking-wide text-emerald-100">
            SD BOPKRI GONDOLAYU YOGYAKARTA
          </p>
          <p className="mt-3 text-xs text-slate-200/85 max-w-xs leading-relaxed">
            Sistem Pengumpulan Dokumen, Verifikasi Kepala Sekolah, dan Refleksi Mingguan Guru &
            Karyawan
          </p>
        </section>

        {/* Right Sign-In Column */}
        <section className="lg:col-span-7 p-6 sm:p-10 lg:p-12 flex flex-col justify-center">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
              Masuk ke Portal Sekolah
            </h2>
            <p className="mt-1.5 text-sm text-slate-500">
              Gunakan akun Google Anda untuk mengakses arsip dokumen dan refleksi mingguan.
            </p>
          </div>

          <div className="mt-7">
            <p className="text-xs font-semibold text-slate-700 mb-3">
              Akses Peran di Portal
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {ROLE_SUMMARIES.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 flex items-start gap-3"
                  >
                    <span className="mt-0.5 w-8 h-8 rounded-lg bg-white border border-slate-200 text-[#1E3A5F] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-900 truncate">{item.title}</p>
                      <p className="text-xs text-slate-500 mt-0.5 leading-snug">{item.subtitle}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="mt-7 space-y-3">
            <button
              type="button"
              onClick={() => void handleGoogleLogin()}
              disabled={googleLoading}
              className="w-full h-12 px-6 inline-flex items-center justify-center gap-3 text-sm font-semibold text-white bg-[#1E3A5F] hover:bg-[#162C49] active:scale-[0.99] disabled:opacity-60 rounded-xl transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] focus-visible:ring-offset-2 whitespace-nowrap"
            >
              {googleLoading ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              ) : (
                <span className="w-6 h-6 rounded-md bg-white flex items-center justify-center shrink-0">
                  <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                    />
                  </svg>
                </span>
              )}
              <span>
                {googleLoading ? 'Menghubungkan akun Google...' : 'Masuk dengan Akun Google'}
              </span>
              {!googleLoading && <ArrowRight className="w-4 h-4 shrink-0" />}
            </button>

            <p className="text-xs text-slate-500 text-center leading-relaxed">
              Pengguna yang masuk pertama kali memerlukan persetujuan Super Admin sebelum mengakses
              seluruh fitur.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}

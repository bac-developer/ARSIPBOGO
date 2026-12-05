import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Loader2,
  LogOut,
  MailCheck,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { translateAuthError } from '../utils/formatters';

const CAMPUS_IMAGE_URL = '/src/assets/images/school_campus_gondolayu_1795879303060.jpg';

export function AuthScreen() {
  const {
    firebaseUser,
    profile,
    needsEmailVerification,
    isProfileMissing,
    loginWithEmail,
    registerWithEmail,
    loginWithGoogle,
    logout,
    resendVerificationEmail,
    refreshVerificationStatus,
  } = useAuth();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [nip, setNip] = useState('');
  const [jabatan, setJabatan] = useState('Guru Kelas');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [imageFailed, setImageFailed] = useState(false);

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
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 space-y-5">
          <div
            className={`w-12 h-12 rounded-xl flex items-center justify-center ${
              isRejected
                ? 'bg-red-50 text-red-600'
                : 'bg-amber-50 text-amber-700'
            }`}
          >
            {isPendingApproval ? (
              <Clock className="w-6 h-6" />
            ) : (
              <ShieldAlert className="w-6 h-6" />
            )}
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
                  Akun Anda (<span className="font-semibold text-slate-900">{profile.email}</span>)
                  telah berhasil terdaftar dan sedang menunggu persetujuan dari Super Admin SD Bopkri
                  Gondolayu. Seluruh fitur portal akan otomatis terbuka setelah Super Admin menyetujui
                  dan menetapkan peran akses Anda.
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
                  Admin atau Kepala Sekolah SD Bopkri Gondolayu untuk mengaktifkan kembali akses Anda.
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
                <span className="font-medium text-slate-900 text-right">{profile.jabatan || '-'}</span>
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
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Keluar / Gunakan Akun Lain
          </button>
        </div>
      </div>
    );
  }

  if (firebaseUser && isProfileMissing) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 space-y-5">
          <div className="w-12 h-12 rounded-xl bg-red-50 text-red-600 flex items-center justify-center">
            <ShieldAlert className="w-6 h-6" />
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
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Kembali ke Halaman Masuk
          </button>
        </div>
      </div>
    );
  }

  // Email verification gate for newly registered email/password users
  if (firebaseUser && needsEmailVerification) {
    const handleResend = async () => {
      setSubmitting(true);
      setError(null);
      setInfoMessage(null);
      try {
        await resendVerificationEmail();
        setInfoMessage('Tautan verifikasi baru telah dikirim ke kotak masuk email Anda.');
      } catch (err) {
        setError(translateAuthError(err));
      } finally {
        setSubmitting(false);
      }
    };

    const handleCheckVerified = async () => {
      setSubmitting(true);
      setError(null);
      setInfoMessage(null);
      try {
        const verified = await refreshVerificationStatus();
        if (!verified) {
          setError(
            'Email Anda belum terverifikasi. Klik tautan pada email yang kami kirim, lalu tekan tombol ini lagi.',
          );
        }
      } catch (err) {
        setError(translateAuthError(err));
      } finally {
        setSubmitting(false);
      }
    };

    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-8 space-y-6">
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-[#1E3A5F] flex items-center justify-center">
            <MailCheck className="w-6 h-6" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-bold text-slate-900">Verifikasi Email Diperlukan</h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Kami telah mengirimkan tautan verifikasi ke{' '}
              <span className="font-semibold text-slate-900">{firebaseUser.email}</span>. Untuk
              keamanan sistem arsip sekolah, silakan verifikasi email terlebih dahulu sebelum
              mengakses dashboard.
            </p>
          </div>

          {error && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {infoMessage && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{infoMessage}</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleCheckVerified()}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#1E3A5F] text-white text-sm font-medium rounded-lg hover:bg-[#162C49] transition-colors disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4" />
              )}
              Saya Sudah Verifikasi
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleResend()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-white border border-slate-300 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50 transition-colors disabled:opacity-60"
            >
              Kirim Ulang Email
            </button>
          </div>

          <div className="pt-4 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
            <span>Ingin gunakan akun Google atau email lain?</span>
            <button
              type="button"
              onClick={() => void logout()}
              className="font-medium text-[#1E3A5F] hover:underline"
            >
              Keluar
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    if (!email.trim() || !password) {
      setError('Email dan kata sandi wajib diisi.');
      return;
    }

    if (mode === 'register') {
      if (name.trim().length < 2) {
        setError('Nama lengkap minimal 2 karakter.');
        return;
      }
      if (password.length < 6) {
        setError('Kata sandi minimal 6 karakter.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await loginWithEmail(email, password);
      } else {
        await registerWithEmail({ name, email, password, nip, jabatan });
      }
    } catch (err) {
      setError(translateAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    setInfoMessage(null);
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
    <div className="min-h-screen bg-slate-50 grid lg:grid-cols-12 items-stretch">
      {/* Left Column: School Editorial Showcase */}
      <div className="relative lg:col-span-5 hidden lg:flex flex-col justify-between overflow-hidden bg-slate-900">
        {!imageFailed ? (
          <img
            src={CAMPUS_IMAGE_URL}
            alt="Lingkungan SD Bopkri Gondolayu Yogyakarta"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#1E3A5F] via-slate-900 to-slate-950" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/92 via-slate-950/55 to-slate-950/25" />

        <div className="relative z-10 p-10 flex flex-col justify-between h-full text-white">
          <div className="space-y-1">
            <p className="text-xs font-medium tracking-wider text-amber-300">
              Yayasan Bopkri Yogyakarta
            </p>
            <h2 className="text-xl font-bold tracking-tight text-white">
              SD Bopkri Gondolayu
            </h2>
          </div>

          <div className="space-y-6 max-w-md">
            <div className="space-y-3">
              <h1 className="text-3xl font-bold leading-tight text-white [text-wrap:balance]">
                Portal Pengumpulan & Verifikasi Dokumen Digital
              </h1>
              <p className="text-sm text-slate-200 leading-relaxed">
                Platform terpadu bagi guru, Kepala Sekolah, dan Tata Usaha untuk mengelola
                perangkat ajar, laporan, dan dokumen resmi sekolah secara real-time.
              </p>
            </div>

            <div className="pt-5 border-t border-white/20 space-y-3 text-sm text-slate-200">
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-xs text-amber-300 tabular-nums">01</span>
                <span>Guru mengunggah berkas Word, PDF, Excel, atau gambar secara aman.</span>
              </div>
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-xs text-amber-300 tabular-nums">02</span>
                <span>Kepala Sekolah memeriksa dengan status Disetujui, Revisi, atau Ditolak.</span>
              </div>
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-xs text-amber-300 tabular-nums">03</span>
                <span>TU mencetak dokumen terverifikasi langsung dari antrean cetak resmi.</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Column: Authentication Panel */}
      <div className="lg:col-span-7 flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-16 bg-white">
        <div className="w-full max-w-md mx-auto space-y-7">
          {/* Mobile Brand Header */}
          <div className="lg:hidden space-y-1 pb-4 border-b border-slate-200">
            <p className="text-xs font-medium text-[#1E3A5F]">Portal Arsip Digital</p>
            <h1 className="text-2xl font-bold text-slate-900">SD Bopkri Gondolayu</h1>
          </div>

          <div className="space-y-1.5">
            <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
              {mode === 'login' ? 'Masuk ke Sistem Dokumen' : 'Daftar Akun Guru & Karyawan'}
            </h2>
            <p className="text-sm text-slate-600">
              {mode === 'login'
                ? 'Gunakan akun Google sekolah atau email terdaftar Anda.'
                : 'Lengkapi data diri untuk membuat akun baru pada portal sekolah.'}
            </p>
          </div>

          {/* Segmented Mode Switcher */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'register'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Daftar Akun
            </button>
          </div>

          {/* Google Sign-In */}
          <button
            type="button"
            disabled={googleLoading || submitting}
            onClick={() => void handleGoogleLogin()}
            className="w-full flex items-center justify-center gap-3 px-4 py-2.5 bg-white border border-slate-300 rounded-lg text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors disabled:opacity-60"
          >
            {googleLoading ? (
              <Loader2 className="w-4 h-4 animate-spin text-slate-600" />
            ) : (
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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
            )}
            <span>Masuk dengan Google</span>
          </button>

          <div className="relative flex items-center">
            <div className="flex-grow border-t border-slate-200" />
            <span className="shrink-0 mx-3 text-xs text-slate-400">
              atau gunakan email dan kata sandi
            </span>
            <div className="flex-grow border-t border-slate-200" />
          </div>

          {error && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            {mode === 'register' && (
              <>
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-slate-700" htmlFor="reg-name">
                    Nama Lengkap & Gelar
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    required
                    maxLength={100}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: Maria Dwi Lestari, S.Pd."
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <label className="block text-sm font-medium text-slate-700" htmlFor="reg-nip">
                      NIP / NIY
                    </label>
                    <input
                      id="reg-nip"
                      type="text"
                      maxLength={40}
                      value={nip}
                      onChange={(e) => setNip(e.target.value)}
                      placeholder="Opsional"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      className="block text-sm font-medium text-slate-700"
                      htmlFor="reg-jabatan"
                    >
                      Jabatan / Kelas
                    </label>
                    <input
                      id="reg-jabatan"
                      type="text"
                      maxLength={80}
                      value={jabatan}
                      onChange={(e) => setJabatan(e.target.value)}
                      placeholder="Contoh: Guru Kelas IV"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                    />
                  </div>
                </div>
              </>
            )}

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-700" htmlFor="auth-email">
                Alamat Email
              </label>
              <input
                id="auth-email"
                type="email"
                required
                maxLength={150}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@sdbopkrigondolayu.sch.id"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-700" htmlFor="auth-password">
                Kata Sandi
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || googleLoading}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#1E3A5F] text-white text-sm font-semibold rounded-lg hover:bg-[#162C49] transition-colors disabled:opacity-60"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{mode === 'login' ? 'Masuk ke Portal' : 'Daftar Akun Baru'}</span>
            </button>
          </form>

          <p className="text-xs text-slate-500 leading-relaxed">
            Setiap pengguna yang mendaftar atau masuk dengan Google untuk pertama kali memerlukan{' '}
            <span className="font-medium text-slate-700">persetujuan Super Admin</span> sebelum dapat
            mengakses seluruh fitur portal.
          </p>
        </div>
      </div>
    </div>
  );
}

import { useState } from 'react';
import {
  Bell,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  FileUp,
  Info,
  Printer,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { ROLE_LABELS, type UserProfile } from '../types';

type ManualSection = 'all' | 'guru' | 'kepala_sekolah' | 'tu';

interface ManualBookViewProps {
  profile: UserProfile;
}

function getInitialSection(role: UserProfile['role']): ManualSection {
  if (role === 'guru') return 'guru';
  if (role === 'kepala_sekolah') return 'kepala_sekolah';
  if (role === 'tu') return 'tu';
  return 'all';
}

interface StepItem {
  num: string;
  title: string;
  detail: string;
}

function StepList({ steps }: { steps: StepItem[] }) {
  return (
    <div className="space-y-3">
      {steps.map((step) => (
        <div
          key={step.num}
          className="flex items-start gap-3.5 p-3.5 rounded-lg bg-slate-50 border border-slate-200/80"
        >
          <span className="font-mono text-xs font-bold text-[#1E3A5F] bg-white border border-slate-200 px-2 py-1 rounded-md tabular-nums shrink-0">
            {step.num}
          </span>
          <div className="space-y-0.5">
            <h4 className="text-sm font-semibold text-slate-900">{step.title}</h4>
            <p className="text-xs text-slate-600 leading-relaxed">{step.detail}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

export function ManualBookView({ profile }: ManualBookViewProps) {
  const [selectedSection, setSelectedSection] = useState<ManualSection>(() =>
    getInitialSection(profile.role),
  );

  const showGuru = selectedSection === 'all' || selectedSection === 'guru';
  const showKepala = selectedSection === 'all' || selectedSection === 'kepala_sekolah';
  const showTu = selectedSection === 'all' || selectedSection === 'tu';

  const handlePrintManual = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Header & Print CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#1E3A5F]">
            <BookOpen className="w-4 h-4" />
            <span>Panduan Operasional Portal</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Manual Book Penggunaan Aplikasi
          </h2>
          <p className="text-sm text-slate-600">
            Petunjuk penggunaan Portal Dokumen & Refleksi Mingguan SD Bopkri Gondolayu untuk Guru,
            Kepala Sekolah, dan Tata Usaha (TU).
          </p>
        </div>

        <button
          type="button"
          onClick={handlePrintManual}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#1E3A5F] text-white text-sm font-semibold rounded-lg hover:bg-[#162C49] transition-colors whitespace-nowrap shrink-0"
        >
          <Printer className="w-4 h-4" />
          <span>Cetak / Simpan PDF Manual</span>
        </button>
      </div>

      {/* Role Switcher Tabs */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
          {(
            [
              { id: 'all', label: 'Semua Panduan' },
              { id: 'guru', label: 'Guru / Karyawan' },
              { id: 'kepala_sekolah', label: 'Kepala Sekolah' },
              { id: 'tu', label: 'TU / Administrasi' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedSection(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                selectedSection === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <p className="text-xs text-slate-500">
          Peran Anda saat ini:{' '}
          <span className="font-semibold text-slate-800">{ROLE_LABELS[profile.role]}</span>
        </p>
      </div>

      {/* Printable Manual Content */}
      <div id="printable-manual-area" className="space-y-6">
        {/* Print-only letterhead */}
        <div className="hidden print:block border-b-2 border-slate-900 pb-3 mb-4">
          <p className="text-xs font-semibold text-slate-600 uppercase">Yayasan Bopkri Yogyakarta</p>
          <h1 className="text-lg font-bold text-slate-900">
            MANUAL BOOK PORTAL DOKUMEN DIGITAL — SD BOPKRI GONDOLAYU
          </h1>
          <p className="text-xs text-slate-600">
            Panduan Pengguna untuk Guru / Karyawan, Kepala Sekolah, dan TU / Administrasi
          </p>
        </div>

        {/* Section 1: General Login & Super Admin Approval */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-100 text-[#1E3A5F] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                1. Ketentuan Masuk & Persetujuan Akun (Semua Pengguna)
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Berlaku untuk seluruh Guru/Karyawan, Kepala Sekolah, dan Staf TU sebelum menggunakan
                fitur portal.
              </p>
            </div>
          </div>

          <StepList
            steps={[
              {
                num: '01',
                title: 'Masuk Menggunakan Akun Google',
                detail:
                  'Buka halaman portal lalu klik tombol "Masuk dengan Akun Google". Pilih akun Google aktif Anda pada jendela pop-up (pastikan pop-up browser diizinkan).',
              },
              {
                num: '02',
                title: 'Menunggu Persetujuan Super Admin (Login Pertama Kali)',
                detail:
                  'Jika email Google Anda belum dipradaftarkan oleh Super Admin, layar akan menampilkan status "Menunggu Persetujuan Super Admin". Pada tahap ini seluruh fitur portal masih dikunci demi keamanan arsip sekolah.',
              },
              {
                num: '03',
                title: 'Aktivasi Otomatis Setelah Disetujui',
                detail:
                  'Setelah Super Admin menyetujui akun dan menetapkan peran Anda (Guru/Karyawan, Kepala Sekolah, atau TU/Administrasi), dashboard akan otomatis terbuka tanpa perlu login ulang.',
              },
            ]}
          />
        </section>

        {/* Section 2: Teacher Guide */}
        {showGuru && (
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex items-start gap-3 border-b border-slate-100 pb-4">
              <div className="w-9 h-9 rounded-lg bg-[#1E3A5F] text-white flex items-center justify-center shrink-0">
                <FileUp className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  2. Panduan Pengguna: Guru / Karyawan
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Menu utama: <span className="font-semibold text-slate-800">Dokumen Saya</span> &{' '}
                  <span className="font-semibold text-slate-800">Refleksi Mingguan</span>
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#1E3A5F]" />
                A. Mengunggah Dokumen Digital (Bisa Banyak Berkas Sekaligus)
              </h4>
              <StepList
                steps={[
                  {
                    num: '01',
                    title: 'Buka Formulir Unggah Dokumen',
                    detail:
                      'Klik tombol "Unggah Dokumen" di pojok kanan atas atau pada halaman Dokumen Saya.',
                  },
                  {
                    num: '02',
                    title: 'Pilih Satu atau Banyak Berkas',
                    detail:
                      'Seret atau pilih satu maupun beberapa berkas sekaligus. Format yang didukung: Word (.doc, .docx), PDF (.pdf), Excel (.xls, .xlsx), dan Gambar (.jpg, .jpeg, .png) dengan batas maksimal 5 MB per berkas.',
                  },
                  {
                    num: '03',
                    title: 'Lengkapi Jenis Dokumen & Tahun Ajaran',
                    detail:
                      'Pilih jenis dokumen yang sesuai: TOR (Term of Reference), LPJ, Soal, RKT/ RKS, Nilai PH, Nilai EPB, Modul Ajar / RPP, Silabus / ATP, Soal & Evaluasi, Laporan Kegiatan, Administrasi Kelas, Surat & SK, atau Lainnya. Anda dapat menyesuaikan judul dan kategori masing-masing berkas di antrean unggahan, lalu klik "Unggah & Kirim".',
                  },
                ]}
              />
            </div>

            <div className="space-y-3">
              <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-[#1E3A5F]" />
                B. Memantau Status & Mengirim Revisi Dokumen
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 space-y-1">
                  <p className="font-semibold text-slate-900">Menunggu Pemeriksaan</p>
                  <p className="text-slate-600 leading-relaxed">
                    Dokumen telah terkirim ke cloud dan menunggu pemeriksaan Kepala Sekolah. Guru
                    masih dapat menghapus dokumen pada status ini jika salah unggah.
                  </p>
                </div>
                <div className="p-3.5 rounded-lg border border-amber-200 bg-amber-50/70 space-y-1">
                  <p className="font-semibold text-amber-900">Perlu Revisi</p>
                  <p className="text-amber-900/80 leading-relaxed">
                    Baca catatan perbaikan dari Kepala Sekolah, lalu klik tombol "Revisi" untuk
                    memperbaiki keterangan atau mengunggah berkas versi terbaru (v2, v3, dst.).
                  </p>
                </div>
                <div className="p-3.5 rounded-lg border border-emerald-200 bg-emerald-50/70 space-y-1">
                  <p className="font-semibold text-emerald-900">Disetujui</p>
                  <p className="text-emerald-900/80 leading-relaxed">
                    Dokumen telah disahkan Kepala Sekolah dan otomatis muncul pada Dashboard Cetak
                    TU.
                  </p>
                </div>
                <div className="p-3.5 rounded-lg border border-red-200 bg-red-50/70 space-y-1">
                  <p className="font-semibold text-red-900">Ditolak</p>
                  <p className="text-red-900/80 leading-relaxed">
                    Dokumen ditolak disertai catatan alasan dari Kepala Sekolah. Anda dapat mengunggah
                    ulang dokumen baru yang sesuai.
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#1E3A5F]" />
                C. Menulis & Mengelola Refleksi Mingguan
              </h4>
              <StepList
                steps={[
                  {
                    num: '01',
                    title: 'Buka Menu Refleksi Mingguan',
                    detail:
                      'Pilih menu "Refleksi Mingguan" pada bilah navigasi kiri, lalu klik "Tulis Refleksi Baru". Seluruh refleksi tersimpan aman di akun pribadi Anda.',
                  },
                  {
                    num: '02',
                    title: 'Isi 6 Poin Refleksi Mingguan',
                    detail:
                      'Tuliskan Periode Minggu/Tanggal beserta: (1) Pencapaian & Kegiatan Utama Minggu Ini, (2) Kendala / Tantangan yang Dihadapi, (3) Rencana Tindak Lanjut / Solusi, (4) Penerapan Nilai Kasih, (5) Penerapan Nilai Integritas, dan (6) Penerapan Nilai Pelayanan yang Tulus.',
                  },
                  {
                    num: '03',
                    title: 'Edit Saat Diperlukan Revisi',
                    detail:
                      'Jika Kepala Sekolah memberikan status "Perlu Revisi", klik tombol "Edit" pada baris refleksi terkait untuk memperbarui isi refleksi berdasarkan catatan Kepala Sekolah.',
                  },
                ]}
              />
            </div>
          </section>
        )}

        {/* Section 3: Principal Guide */}
        {showKepala && (
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex items-start gap-3 border-b border-slate-100 pb-4">
              <div className="w-9 h-9 rounded-lg bg-[#1E3A5F] text-white flex items-center justify-center shrink-0">
                <ClipboardCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  3. Panduan Pengguna: Kepala Sekolah
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Menu utama:{' '}
                  <span className="font-semibold text-slate-800">Verifikasi Kepala Sekolah</span>{' '}
                  & <span className="font-semibold text-slate-800">Refleksi Mingguan</span>
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4 text-[#1E3A5F]" />
                A. Memeriksa & Memverifikasi Dokumen Guru
              </h4>
              <StepList
                steps={[
                  {
                    num: '01',
                    title: 'Pantau Antrean Dokumen Masuk',
                    detail:
                      'Buka menu "Verifikasi Kepala Sekolah". Gunakan tab filter status (Menunggu, Perlu Revisi, Disetujui, Ditolak) atau filter kategori/pencarian untuk menemukan dokumen.',
                  },
                  {
                    num: '02',
                    title: 'Pratinjau & Unduh Berkas',
                    detail:
                      'Klik tombol "Periksa" pada baris dokumen. Berkas PDF dan Gambar dapat langsung dilihat pratinjaunya di layar, sedangkan berkas Word/Excel dapat diunduh untuk diperiksa.',
                  },
                  {
                    num: '03',
                    title: 'Berikan Keputusan Pemeriksaan',
                    detail:
                      'Pilih "Disetujui" (otomatis diteruskan ke TU untuk dicetak), "Revisi" (wajib menuliskan catatan perbaikan untuk guru), atau "Tolak" (wajib menuliskan alasan penolakan). Klik "Simpan Keputusan" agar status guru langsung terbarui secara real-time.',
                  },
                ]}
              />
            </div>

            <div className="space-y-3">
              <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#1E3A5F]" />
                B. Merespon Refleksi Mingguan & Notifikasi
              </h4>
              <StepList
                steps={[
                  {
                    num: '01',
                    title: 'Periksa Refleksi Guru & Karyawan',
                    detail:
                      'Buka menu "Refleksi Mingguan" lalu klik "Periksa" pada refleksi guru/karyawan untuk membaca ke-6 poin refleksi termasuk penerapan nilai Kasih, Integritas, dan Pelayanan yang Tulus.',
                  },
                  {
                    num: '02',
                    title: 'Simpan Respon Kepala Sekolah',
                    detail:
                      'Pilih status "Terima" (refleksi otomatis tersedia untuk dicetak PDF oleh TU), "Revisi", atau "Tolak" beserta catatan umpan balik, lalu klik "Simpan Respon Kepala Sekolah".',
                  },
                  {
                    num: '03',
                    title: 'Gunakan Lonceng Notifikasi',
                    detail:
                      'Klik tombol "Notifikasi" di bilah atas kanan untuk melihat daftar dokumen baru maupun unggahan revisi terbaru yang dikirim oleh guru.',
                  },
                ]}
              />
            </div>
          </section>
        )}

        {/* Section 4: Administration / TU Guide */}
        {showTu && (
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex items-start gap-3 border-b border-slate-100 pb-4">
              <div className="w-9 h-9 rounded-lg bg-[#1E3A5F] text-white flex items-center justify-center shrink-0">
                <Printer className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  4. Panduan Pengguna: TU / Administrasi
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Menu utama:{' '}
                  <span className="font-semibold text-slate-800">Dashboard Cetak TU</span> &{' '}
                  <span className="font-semibold text-slate-800">Refleksi Mingguan</span>
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Printer className="w-4 h-4 text-[#1E3A5F]" />
                A. Mencetak Dokumen Resmi yang Disetujui
              </h4>
              <StepList
                steps={[
                  {
                    num: '01',
                    title: 'Akses Antrean Cetak Resmi',
                    detail:
                      'Pada menu "Dashboard Cetak TU", sistem hanya menampilkan dokumen yang telah berstatus "Disetujui" oleh Kepala Sekolah. Gunakan ringkasan di atas untuk memantau dokumen yang "Menunggu Dicetak" dan "Sudah Dicetak TU".',
                  },
                  {
                    num: '02',
                    title: 'Buka Pratinjau & Cetak Dokumen',
                    detail:
                      'Klik "Lihat" atau "Cetak" pada baris dokumen. Untuk format PDF atau Gambar, klik tombol cetak untuk mencetak langsung; untuk format Word/Excel, unduh berkas lalu cetak dari aplikasi pengolah dokumen.',
                  },
                  {
                    num: '03',
                    title: 'Pencatatan Status Cetak Otomatis',
                    detail:
                      'Saat TU mencetak atau menandai dokumen telah dicetak, status otomatis berubah menjadi "Sudah Dicetak TU" lengkap dengan nama petugas TU dan waktu pencetakan agar tidak terjadi pencetakan ganda.',
                  },
                ]}
              />
            </div>

            <div className="space-y-3">
              <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#1E3A5F]" />
                B. Mencetak Refleksi Mingguan ke Format PDF
              </h4>
              <StepList
                steps={[
                  {
                    num: '01',
                    title: 'Pilih Refleksi Berstatus Diterima',
                    detail:
                      'Buka menu "Refleksi Mingguan". Sistem secara otomatis menyaring agar TU hanya melihat refleksi yang sudah berstatus "Diterima" oleh Kepala Sekolah.',
                  },
                  {
                    num: '02',
                    title: 'Cetak / Simpan sebagai PDF',
                    detail:
                      'Klik "Cetak" pada baris refleksi guru yang diinginkan, lalu klik tombol "Cetak / Simpan PDF Refleksi". Pada dialog cetak browser, pilih tujuan "Save as PDF" (Simpan sebagai PDF) untuk menghasilkan lembar arsip resmi SD Bopkri Gondolayu.',
                  },
                ]}
              />
            </div>
          </section>
        )}

        {/* Section 5: Quick Lifecycle & Technical Specs */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-100 text-[#1E3A5F] flex items-center justify-center shrink-0">
              <Info className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Ringkasan Alur Kerja & Ketentuan Berkas
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Referensi cepat koordinasi antar peran di SD Bopkri Gondolayu.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                  <th className="py-2.5 px-3">Tahap</th>
                  <th className="py-2.5 px-3">Penanggung Jawab</th>
                  <th className="py-2.5 px-3">Tindakan di Aplikasi</th>
                  <th className="py-2.5 px-3">Hasil / Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                <tr>
                  <td className="py-2.5 px-3 font-mono font-semibold text-[#1E3A5F]">01</td>
                  <td className="py-2.5 px-3 font-medium">Guru / Karyawan</td>
                  <td className="py-2.5 px-3">Unggah dokumen (maks 5 MB/file) atau tulis refleksi 6 poin</td>
                  <td className="py-2.5 px-3">Menunggu Pemeriksaan</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-mono font-semibold text-[#1E3A5F]">02</td>
                  <td className="py-2.5 px-3 font-medium">Kepala Sekolah</td>
                  <td className="py-2.5 px-3">Memeriksa isi dokumen/refleksi dan memilih keputusan</td>
                  <td className="py-2.5 px-3">Disetujui / Diterima, Revisi, atau Ditolak</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-mono font-semibold text-[#1E3A5F]">03</td>
                  <td className="py-2.5 px-3 font-medium">Guru / Karyawan</td>
                  <td className="py-2.5 px-3">Mengunggah ulang dokumen atau mengedit refleksi jika diminta revisi</td>
                  <td className="py-2.5 px-3">Kembali ke antrean Kepala Sekolah</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-mono font-semibold text-[#1E3A5F]">04</td>
                  <td className="py-2.5 px-3 font-medium">TU / Administrasi</td>
                  <td className="py-2.5 px-3">Mencetak dokumen Disetujui & menyimpan PDF refleksi Diterima</td>
                  <td className="py-2.5 px-3">Tercetak Resmi TU</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}

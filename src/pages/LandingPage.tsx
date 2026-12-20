import { useState } from 'react';
import {
  ArrowRight,
  Building2,
  CalendarClock,
  ClipboardCheck,
  Database,
  FileSpreadsheet,
  Menu,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import type { UserRole } from '../types/database';
import { isSupabaseConfigured, PLANNED_SUPABASE_TABLES, ROLE_META } from '../lib/supabase';
import { BrandMark, GeometricDivider, OctagramMotif } from '../components/common/BrandMark';
import { SafeImage } from '../components/common/SafeImage';
import { LegalModal, type LegalTopic } from '../components/common/LegalModal';

const HERO_IMAGE = '/src/assets/images/sihadir_hero_madrasah_1797757684114.jpg';
const BENEFITS_IMAGE = '/src/assets/images/sihadir_benefits_hallway_1797757683347.jpg';

interface LandingPageProps {
  onNavigateLogin: () => void;
  onNavigateRegister: () => void;
  onOpenDashboardPreview: (role: UserRole) => void;
  onOpenSupabaseGuide: () => void;
}

const FEATURES = [
  {
    index: '01',
    icon: Building2,
    title: 'Multi-Sekolah dalam Satu Platform',
    description:
      'Setiap sekolah atau madrasah memiliki ruang kerja terpisah, identitas lembaga, tahun ajaran, dan jam masuk sendiri.',
    span: 'md:col-span-2',
  },
  {
    index: '02',
    icon: ClipboardCheck,
    title: 'Absensi Harian & Per Mapel',
    description:
      'Pencatatan status hadir, izin, sakit, dan alpa disusun ringkas agar guru dapat menuntaskan presensi tanpa menyita waktu belajar.',
    span: 'md:col-span-1',
  },
  {
    index: '03',
    icon: CalendarClock,
    title: 'Jadwal & Batas Keterlambatan',
    description:
      'Penyesuaian jadwal pelajaran mingguan dan ambang waktu masuk sesuai kebijakan akademik masing-masing lembaga.',
    span: 'md:col-span-1',
  },
  {
    index: '04',
    icon: FileSpreadsheet,
    title: 'Rekap Kehadiran Terstruktur',
    description:
      'Ringkasan per kelas, per siswa, maupun rentang semester siap diekspor untuk laporan tata usaha dan wali murid.',
    span: 'md:col-span-2',
  },
  {
    index: '05',
    icon: Users,
    title: 'Akses Berbasis Empat Peran',
    description:
      'Hak akses terpisah antara Super Admin, Admin Sekolah, Guru, dan Siswa dengan tampilan kerja yang sesuai tugas.',
    span: 'md:col-span-1',
  },
  {
    index: '06',
    icon: ShieldCheck,
    title: 'Arsitektur Siap Supabase RLS',
    description:
      'Struktur tipe TypeScript, klien Supabase, dan skema PostgreSQL Row Level Security telah disiapkan untuk isolasi antar tenant.',
    span: 'md:col-span-2',
  },
];

const BENEFITS = [
  {
    number: '01',
    audience: 'Yayasan & Kepala Sekolah',
    detail:
      'Memantau tingkat kedisiplinan beberapa unit pendidikan sekaligus dalam satu standar pencatatan yang rapi.',
  },
  {
    number: '02',
    audience: 'Tata Usaha & Admin Sekolah',
    detail:
      'Mengurangi rekap manual berulang pada akhir bulan serta menyatukan arsip siswa, guru, kelas, dan jadwal.',
  },
  {
    number: '03',
    audience: 'Guru & Wali Kelas',
    detail:
      'Mengisi presensi dengan alur cepat di ruang kelas maupun memeriksa riwayat ketidakhadiran siswa binaan.',
  },
  {
    number: '04',
    audience: 'Siswa & Wali Murid',
    detail:
      'Mengetahui riwayat kehadiran pribadi dan jadwal aktif secara jelas dan transparan.',
  },
];

const ROLE_ORDER: UserRole[] = ['super_admin', 'school_admin', 'teacher', 'student'];

export function LandingPage({
  onNavigateLogin,
  onNavigateRegister,
  onOpenDashboardPreview,
  onOpenSupabaseGuide,
}: LandingPageProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeRoleTab, setActiveRoleTab] = useState<UserRole>('school_admin');
  const [legalTopic, setLegalTopic] = useState<LegalTopic>(null);

  const selectedRoleMeta = ROLE_META[activeRoleTab];

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#FAF8F3] text-[#17231E] flex flex-col">
      {/* Top Bar Contract: exactly 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 bg-[#FAF8F3]/95 backdrop-blur-sm border-b border-[#E4DFD3]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#beranda"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D5C46] rounded-md"
            aria-label="SIHADIR Beranda"
          >
            <BrandMark size="md" tone="dark" />
          </a>

          <nav
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#52615A]"
            aria-label="Navigasi utama"
          >
            <button
              type="button"
              onClick={() => scrollToSection('fitur')}
              className="hover:text-[#0D5C46] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Fitur
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('manfaat')}
              className="hover:text-[#0D5C46] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Manfaat
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('peran')}
              className="hover:text-[#0D5C46] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Peran
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('integrasi')}
              className="hover:text-[#0D5C46] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Integrasi
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onNavigateLogin}
              className="hidden sm:inline-flex items-center justify-center px-5 py-2 text-sm font-medium text-[#FAF8F3] bg-[#0D5C46] hover:bg-[#094132] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-2 rounded-lg text-[#17231E] hover:bg-[#F2EFE7] transition-colors cursor-pointer"
              aria-label={mobileMenuOpen ? 'Tutup menu' : 'Buka menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile navigation panel */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-[#FAF8F3] border-t border-[#E4DFD3] px-5 py-4 space-y-2">
            {[
              { id: 'fitur', label: 'Fitur' },
              { id: 'manfaat', label: 'Manfaat' },
              { id: 'peran', label: 'Peran' },
              { id: 'integrasi', label: 'Integrasi' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className="block w-full text-left py-2.5 text-sm font-medium text-[#17231E] hover:text-[#0D5C46] border-b border-[#E4DFD3]/70 cursor-pointer"
              >
                {item.label}
              </button>
            ))}
            <div className="pt-2 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigateLogin();
                }}
                className="w-full py-2.5 text-sm font-medium text-[#FAF8F3] bg-[#0D5C46] rounded-lg cursor-pointer"
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigateRegister();
                }}
                className="w-full py-2.5 text-sm font-medium text-[#0D5C46] border border-[#0D5C46] rounded-lg cursor-pointer"
              >
                Daftar Sekolah
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section id="beranda" className="relative overflow-hidden">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 pt-10 pb-14 lg:pt-16 lg:pb-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center">
                <p className="text-xs font-medium tracking-wide text-[#8C6D2E] mb-4">
                  Platform Absensi Digital Multi-Lembaga
                </p>

                <h1 className="text-[clamp(2.1rem,3.8vw,3.5rem)] font-bold leading-[1.12] tracking-[-0.025em] text-[#17231E] max-w-xl">
                  Sistem Informasi Kehadiran Sekolah dan Madrasah
                </h1>

                <p className="mt-5 text-[15px] sm:text-base leading-[1.7] text-[#52615A] max-w-lg">
                  SIHADIR menyatukan pencatatan presensi siswa, guru, kelas, dan jadwal pelajaran
                  untuk banyak sekolah dan madrasah dalam satu platform yang tertib, tenang, dan
                  siap dihubungkan ke Supabase.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={onNavigateRegister}
                    className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium text-[#FAF8F3] bg-[#0D5C46] hover:bg-[#094132] rounded-lg transition-colors cursor-pointer"
                  >
                    Daftar Sekolah
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onNavigateLogin}
                    className="inline-flex items-center justify-center px-6 py-3 text-sm font-medium text-[#0D5C46] bg-transparent border border-[#0D5C46]/35 hover:border-[#0D5C46] hover:bg-[#E7F0EC]/60 rounded-lg transition-colors cursor-pointer"
                  >
                    Masuk ke Akun
                  </button>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#52615A]">
                  <button
                    type="button"
                    onClick={() => onOpenDashboardPreview('school_admin')}
                    className="text-[#0D5C46] font-medium underline underline-offset-4 decoration-[#C4A15A] hover:text-[#094132] transition-colors cursor-pointer"
                  >
                    Lihat Pratinjau Dashboard
                  </button>
                  <span aria-hidden="true">·</span>
                  <span>
                    Status backend:{' '}
                    {isSupabaseConfigured ? 'Supabase terkonfigurasi' : 'Belum terhubung'}
                  </span>
                </div>
              </div>

              <div className="lg:col-span-6 relative">
                <div className="relative h-full min-h-[280px] sm:min-h-[380px] lg:min-h-[440px] rounded-2xl overflow-hidden border border-[#E4DFD3] bg-[#0D5C46]">
                  <SafeImage
                    src={HERO_IMAGE}
                    alt="Halaman dalam sekolah dan madrasah modern bernuansa hijau zamrud dan putih gading"
                    className="w-full h-full object-cover"
                    fallbackLabel="SIHADIR — Arsitektur Madrasah Modern"
                  />
                  <div
                    className="absolute inset-0 bg-gradient-to-t from-[#094132]/70 via-[#094132]/15 to-transparent pointer-events-none"
                    aria-hidden="true"
                  />
                  <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4 text-[#FAF8F3]">
                    <div>
                      <p className="text-xs text-[#E4DFD3]">Dirancang untuk</p>
                      <p className="text-sm font-medium mt-0.5">
                        MI · MTs · MA · SD · SMP · SMA · SMK · Pesantren
                      </p>
                    </div>
                    <OctagramMotif className="w-12 h-12 text-[#C4A15A]/75 shrink-0 hidden sm:block" />
                  </div>
                </div>
              </div>
            </div>

            {/* Full-width quiet architectural strip below hero */}
            <div className="mt-12 pt-8 border-t border-[#E4DFD3] grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
              <div>
                <p className="text-sm font-semibold text-[#17231E]">Arsitektur Multi-Sekolah</p>
                <p className="text-xs text-[#52615A] mt-1 leading-relaxed">
                  Pemisahan data tegas per lembaga melalui identitas school_id.
                </p>
              </div>
              <div>
                <p className="text-sm font-semibold text-[#17231E]">Empat Peran Terintegrasi</p>
                <p className="text-xs text-[#52615A] mt-1 leading-relaxed">
                  Super Admin, Admin Sekolah, Guru, dan Siswa dalam satu alur.
                </p>
              </div>
              <div>
                <p className="text-sm font-semibold text-[#17231E]">Siap Terhubung Supabase</p>
                <p className="text-xs text-[#52615A] mt-1 leading-relaxed">
                  Tanpa data fiktif; siap menerima data nyata setelah konfigurasi.
                </p>
              </div>
              <div>
                <p className="text-sm font-semibold text-[#17231E]">Responsif Lintas Perangkat</p>
                <p className="text-xs text-[#52615A] mt-1 leading-relaxed">
                  Nyaman digunakan di komputer tata usaha, tablet, maupun ponsel.
                </p>
              </div>
            </div>
          </div>
        </section>

        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <GeometricDivider />
        </div>

        {/* Fitur Unggulan */}
        <section id="fitur" className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-24">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-wide text-[#8C6D2E]">Fitur Unggulan</p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight text-[#17231E]">
              Pondasi absensi digital yang tertib untuk operasional harian
            </h2>
            <p className="mt-3 text-[15px] text-[#52615A] leading-relaxed">
              Setiap modul dirancang sederhana agar staf tata usaha, kepala madrasah, dan guru
              dapat berfokus pada pendampingan belajar, bukan kerumitan teknis.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-5">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <article
                  key={feat.index}
                  className={`${feat.span} bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl p-6 flex flex-col justify-between transition-colors hover:border-[#C4A15A]/70`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-4 mb-5">
                      <span className="font-mono text-xs text-[#8C6D2E] tabular-nums">
                        {feat.index}.
                      </span>
                      <Icon className="w-5 h-5 text-[#0D5C46]" strokeWidth={1.7} />
                    </div>
                    <h3 className="text-lg font-semibold text-[#17231E] tracking-tight">
                      {feat.title}
                    </h3>
                    <p className="mt-2 text-sm text-[#52615A] leading-relaxed">
                      {feat.description}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Manfaat Aplikasi */}
        <section id="manfaat" className="bg-[#F2EFE7]/75 border-y border-[#E4DFD3]">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-24">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
              <div className="lg:col-span-5">
                <div className="h-full min-h-[280px] rounded-2xl overflow-hidden border border-[#E4DFD3] bg-[#FFFFFF]">
                  <SafeImage
                    src={BENEFITS_IMAGE}
                    alt="Koridor sekolah Islam modern dengan kisi cahaya geometris"
                    className="w-full h-full object-cover"
                    fallbackLabel="Ruang Belajar Tertib dan Modern"
                  />
                </div>
              </div>

              <div className="lg:col-span-7 flex flex-col justify-center">
                <p className="text-xs font-medium tracking-wide text-[#8C6D2E]">
                  Manfaat Aplikasi
                </p>
                <h2 className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight text-[#17231E]">
                  Menyelaraskan kedisiplinan di setiap lini lembaga pendidikan
                </h2>

                <div className="mt-8 divide-y divide-[#E4DFD3] border-y border-[#E4DFD3]">
                  {BENEFITS.map((item) => (
                    <div
                      key={item.number}
                      className="py-5 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-4 items-baseline"
                    >
                      <span className="sm:col-span-1 font-mono text-xs text-[#8C6D2E] tabular-nums">
                        {item.number}
                      </span>
                      <h3 className="sm:col-span-4 text-sm font-semibold text-[#17231E]">
                        {item.audience}
                      </h3>
                      <p className="sm:col-span-7 text-sm text-[#52615A] leading-relaxed">
                        {item.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Peran Pengguna */}
        <section id="peran" className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-24">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-xl">
              <p className="text-xs font-medium tracking-wide text-[#8C6D2E]">
                Rancangan Empat Peran
              </p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight text-[#17231E]">
                Satu aplikasi, empat sudut pandang dashboard
              </h2>
            </div>

            {/* Interactive Segmented Role Selector */}
            <div
              className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F2EFE7] border border-[#E4DFD3] rounded-lg"
              role="tablist"
              aria-label="Pilih peran dashboard"
            >
              {ROLE_ORDER.map((role) => {
                const isActive = activeRoleTab === role;
                return (
                  <button
                    key={role}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveRoleTab(role)}
                    className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-[#0D5C46] text-[#FAF8F3]'
                        : 'text-[#52615A] hover:text-[#17231E]'
                    }`}
                  >
                    {ROLE_META[role].label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-8 bg-[#FFFFFF] border border-[#E4DFD3] rounded-2xl p-6 sm:p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5">
              <p className="text-xs text-[#8C6D2E] font-medium">
                {selectedRoleMeta.shortLabel}
              </p>
              <h3 className="mt-1.5 text-2xl font-semibold text-[#17231E]">
                Dashboard {selectedRoleMeta.label}
              </h3>
              <p className="mt-3 text-sm text-[#52615A] leading-relaxed">
                {selectedRoleMeta.summary}
              </p>
              <button
                type="button"
                onClick={() => onOpenDashboardPreview(activeRoleTab)}
                className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-[#FAF8F3] bg-[#0D5C46] hover:bg-[#094132] rounded-lg transition-colors cursor-pointer"
              >
                Pratinjau {selectedRoleMeta.label}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="lg:col-span-7 divide-y divide-[#E4DFD3] border-t lg:border-t-0 lg:border-l border-[#E4DFD3] lg:pl-8 pt-6 lg:pt-0">
              {selectedRoleMeta.responsibilities.map((resp, idx) => (
                <div key={resp} className="py-3.5 first:pt-0 last:pb-0 flex items-baseline gap-4">
                  <span className="font-mono text-xs text-[#8C6D2E] tabular-nums shrink-0">
                    0{idx + 1}
                  </span>
                  <span className="text-sm text-[#17231E]">{resp}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Kesiapan Backend Supabase */}
        <section id="integrasi" className="bg-[#0D5C46] text-[#FAF8F3] islamic-lattice-dark">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              <div className="lg:col-span-5">
                <p className="text-xs font-medium tracking-wide text-[#D6B875]">
                  Kesiapan Backend
                </p>
                <h2 className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight text-[#FAF8F3]">
                  Struktur bersih siap dihubungkan ke Supabase
                </h2>
                <p className="mt-3 text-sm text-[#FAF8F3]/80 leading-relaxed">
                  Pada tahap pertama ini, SIHADIR tidak menggunakan data fiktif. Seluruh tabel,
                  tipe TypeScript, dan skema keamanan Row Level Security (RLS) telah disiapkan
                  agar koneksi ke Supabase berjalan tertib.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={onOpenSupabaseGuide}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#FAF8F3] text-[#094132] hover:bg-[#F2EFE7] rounded-lg transition-colors cursor-pointer"
                  >
                    <Database className="w-4 h-4" />
                    Buka Panduan Supabase
                  </button>
                  <button
                    type="button"
                    onClick={onNavigateRegister}
                    className="inline-flex items-center justify-center px-5 py-2.5 text-sm font-medium text-[#FAF8F3] border border-[#FAF8F3]/35 hover:border-[#FAF8F3] rounded-lg transition-colors cursor-pointer"
                  >
                    Form Daftar Sekolah
                  </button>
                </div>
              </div>

              <div className="lg:col-span-7 bg-[#094132]/70 border border-[#FAF8F3]/15 rounded-xl p-6">
                <div className="flex items-center justify-between pb-3 border-b border-[#FAF8F3]/15 text-xs text-[#D6B875]">
                  <span>Tabel PostgreSQL Disiapkan</span>
                  <span>
                    Status: {isSupabaseConfigured ? 'Terkonfigurasi' : 'Menunggu Koneksi'}
                  </span>
                </div>
                <div className="divide-y divide-[#FAF8F3]/10">
                  {PLANNED_SUPABASE_TABLES.slice(0, 6).map((t) => (
                    <div
                      key={t.name}
                      className="py-3 flex flex-col sm:flex-row sm:items-baseline justify-between gap-1"
                    >
                      <span className="font-mono text-xs text-[#FAF8F3]">{t.name}</span>
                      <span className="text-xs text-[#FAF8F3]/70 sm:text-right">{t.purpose}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer Profesional */}
      <footer className="bg-[#FAF8F3] border-t border-[#E4DFD3]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-[#E4DFD3]">
            <div className="md:col-span-5">
              <BrandMark size="md" tone="dark" />
              <p className="mt-3 text-sm text-[#52615A] max-w-sm leading-relaxed">
                Sistem Informasi Kehadiran Sekolah dan Madrasah. Platform presensi digital
                multi-lembaga yang tertib, aman, dan transparan.
              </p>
            </div>

            <div className="md:col-span-3 space-y-2.5 text-sm">
              <p className="font-semibold text-[#17231E]">Navigasi</p>
              <ul className="space-y-2 text-[#52615A]">
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection('fitur')}
                    className="hover:text-[#0D5C46] transition-colors cursor-pointer"
                  >
                    Fitur Unggulan
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection('manfaat')}
                    className="hover:text-[#0D5C46] transition-colors cursor-pointer"
                  >
                    Manfaat Aplikasi
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection('peran')}
                    className="hover:text-[#0D5C46] transition-colors cursor-pointer"
                  >
                    Dashboard Empat Peran
                  </button>
                </li>
              </ul>
            </div>

            <div className="md:col-span-4 space-y-2.5 text-sm">
              <p className="font-semibold text-[#17231E]">Akses Portal</p>
              <ul className="space-y-2 text-[#52615A]">
                <li>
                  <button
                    type="button"
                    onClick={onNavigateLogin}
                    className="hover:text-[#0D5C46] transition-colors cursor-pointer"
                  >
                    Masuk ke Akun
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={onNavigateRegister}
                    className="hover:text-[#0D5C46] transition-colors cursor-pointer"
                  >
                    Daftar Sekolah / Madrasah
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={onOpenSupabaseGuide}
                    className="hover:text-[#0D5C46] transition-colors cursor-pointer"
                  >
                    Panduan Koneksi Supabase
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#52615A]">
            <p>© {new Date().getFullYear()} SIHADIR · Sistem Informasi Kehadiran Sekolah dan Madrasah</p>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setLegalTopic('privacy')}
                className="hover:text-[#0D5C46] transition-colors cursor-pointer"
              >
                Kebijakan Privasi
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setLegalTopic('terms')}
                className="hover:text-[#0D5C46] transition-colors cursor-pointer"
              >
                Ketentuan Layanan
              </button>
            </div>
          </div>
        </div>
      </footer>

      <LegalModal topic={legalTopic} onClose={() => setLegalTopic(null)} />
    </div>
  );
}

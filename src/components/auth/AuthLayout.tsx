import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { BrandMark, OctagramMotif } from '../common/BrandMark';
import { SafeImage } from '../common/SafeImage';

const AUTH_IMAGE = '/src/assets/images/sihadir_auth_arch_1797757683515.jpg';

interface AuthLayoutProps {
  onBackHome: () => void;
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function AuthLayout({ onBackHome, title, subtitle, children }: AuthLayoutProps) {
  return (
    <div className="min-h-screen bg-[#FAF8F3] text-[#17231E] grid grid-cols-1 lg:grid-cols-12">
      {/* Architectural Left Panel (Desktop) */}
      <aside className="hidden lg:flex lg:col-span-5 relative bg-[#094132] overflow-hidden flex-col justify-between p-10">
        <SafeImage
          src={AUTH_IMAGE}
          alt="Lengkungan arsitektur Islami bernuansa putih gading dan hijau zamrud"
          className="absolute inset-0 w-full h-full object-cover opacity-55"
          fallbackLabel="SIHADIR — Portal Kehadiran"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#094132]/92 via-[#094132]/45 to-[#094132]/72"
          aria-hidden="true"
        />

        <div className="relative z-10 flex items-center justify-between">
          <button
            type="button"
            onClick={onBackHome}
            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D6B875] rounded-md cursor-pointer"
          >
            <BrandMark size="md" tone="light" />
          </button>
          <OctagramMotif className="w-10 h-10 text-[#D6B875]/60" />
        </div>

        <div className="relative z-10 max-w-sm">
          <p className="text-xs font-medium tracking-wide text-[#D6B875] mb-2">
            Ekosistem Multi-Sekolah &amp; Madrasah
          </p>
          <h2 className="text-2xl font-semibold leading-snug text-[#FAF8F3]">
            Ketertiban pencatatan kehadiran dalam satu ruang kerja yang tenang.
          </h2>
          <p className="mt-3 text-sm text-[#FAF8F3]/80 leading-relaxed">
            SIHADIR memisahkan data tiap lembaga secara tegas menggunakan arsitektur Supabase Row
            Level Security.
          </p>
        </div>

        <p className="relative z-10 text-xs text-[#FAF8F3]/65">
          Sistem Informasi Kehadiran Sekolah dan Madrasah
        </p>
      </aside>

      {/* Form Panel */}
      <main className="lg:col-span-7 flex flex-col min-h-screen">
        <header className="flex items-center justify-between px-5 sm:px-10 h-16 border-b border-[#E4DFD3] lg:border-b-0">
          <div className="lg:hidden">
            <button
              type="button"
              onClick={onBackHome}
              className="cursor-pointer"
            >
              <BrandMark size="sm" tone="dark" />
            </button>
          </div>
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#52615A] hover:text-[#0D5C46] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Beranda
          </button>
        </header>

        <div className="flex-1 flex items-center justify-center px-5 sm:px-10 py-10">
          <div className="w-full max-w-md">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#17231E]">
              {title}
            </h1>
            <p className="mt-2 text-sm text-[#52615A] leading-relaxed">{subtitle}</p>
            <div className="mt-7">{children}</div>
          </div>
        </div>
      </main>
    </div>
  );
}

import { X } from 'lucide-react';

export type LegalTopic = 'privacy' | 'terms' | null;

interface LegalModalProps {
  topic: LegalTopic;
  onClose: () => void;
}

export function LegalModal({ topic, onClose }: LegalModalProps) {
  if (!topic) return null;

  const isPrivacy = topic === 'privacy';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#17231E]/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-[#FAF8F3] border border-[#E4DFD3] rounded-xl shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4DFD3]">
          <h2 className="text-lg font-semibold text-[#17231E]">
            {isPrivacy ? 'Kebijakan Privasi SIHADIR' : 'Ketentuan Layanan SIHADIR'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[#52615A] hover:bg-[#F2EFE7] transition-colors cursor-pointer"
            aria-label="Tutup dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="px-6 py-5 space-y-4 text-sm text-[#52615A] leading-relaxed">
          {isPrivacy ? (
            <>
              <p>
                SIHADIR dirancang sebagai platform multi-sekolah dengan pemisahan data tegas
                antar lembaga melalui kebijakan Row Level Security (RLS) pada database Supabase.
              </p>
              <p>
                Pada tahap pratinjau desain ini, belum ada data pribadi sekolah, guru, maupun siswa
                yang dikumpulkan atau dikirimkan ke server eksternal.
              </p>
              <p>
                Setelah backend terhubung oleh pengelola masing-masing, seluruh autentikasi dan
                riwayat kehadiran dikelola sepenuhnya pada instansi Supabase yang ditentukan.
              </p>
            </>
          ) : (
            <>
              <p>
                SIHADIR disediakan untuk mendukung ketertiban administrasi kehadiran di lingkungan
                sekolah umum, madrasah (MI, MTs, MA), dan pondok pesantren.
              </p>
              <p>
                Setiap lembaga bertanggung jawab atas keabsahan data peserta didik, pendidik, serta
                pengelolaan hak akses akun administrator dan guru setelah backend aktif.
              </p>
              <p>
                Antarmuka pratinjau saat ini menampilkan kerangka operasional tanpa data fiktif
                agar transparan sebelum integrasi basis data dijalankan.
              </p>
            </>
          )}
        </div>
        <div className="px-6 py-3.5 bg-[#F2EFE7] border-t border-[#E4DFD3] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium bg-[#0D5C46] text-[#FAF8F3] hover:bg-[#094132] rounded-lg transition-colors cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}

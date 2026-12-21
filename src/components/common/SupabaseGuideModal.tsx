import { useState } from 'react';
import { Check, Copy, Database, RefreshCw, X } from 'lucide-react';
import { fetchSchools, isSupabaseConfigured, PLANNED_SUPABASE_TABLES } from '../../lib/supabase';
import {
  ENV_SNIPPET,
  SUPABASE_ACCOUNT_INVITES_MIGRATION_SQL,
  SUPABASE_ATTENDANCE_MIGRATION_SQL,
  SUPABASE_SCHEMA_SQL,
  SUPABASE_SCHOOL_MIGRATION_SQL,
  SUPABASE_SECURITY_PATCH_SQL,
  SUPABASE_SYSTEM_SETTINGS_MIGRATION_SQL,
} from '../../lib/schemaText';

interface SupabaseGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export function SupabaseGuideModal({ open, onClose }: SupabaseGuideModalProps) {
  const [copiedTarget, setCopiedTarget] = useState<
    'env' | 'sql' | 'patch' | 'migration' | 'attendance' | 'invites' | 'settings' | null
  >(null);
  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<string | null>(null);

  if (!open) return null;

  const handleCopy = async (
    text: string,
    target: 'env' | 'sql' | 'patch' | 'migration' | 'attendance' | 'invites' | 'settings'
  ) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTarget(target);
      window.setTimeout(() => setCopiedTarget(null), 2000);
    } catch {
      setCopiedTarget(null);
    }
  };

  const handleTestConnection = async () => {
    setChecking(true);
    setCheckResult(null);
    const res = await fetchSchools();
    setChecking(false);
    if (!res.connected) {
      setCheckResult('Variabel VITE_SUPABASE_URL atau VITE_SUPABASE_ANON_KEY belum terbaca.');
    } else if (res.error) {
      setCheckResult(res.error);
    } else {
      setCheckResult('Koneksi aktif dan tabel database SIHADIR sudah siap digunakan.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#17231E]/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="supabase-guide-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[88vh] overflow-y-auto bg-[#FAF8F3] border border-[#E4DFD3] rounded-xl shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 flex items-start justify-between gap-4 px-6 py-5 bg-[#FAF8F3] border-b border-[#E4DFD3] z-10">
          <div>
            <h2
              id="supabase-guide-title"
              className="text-xl font-semibold text-[#17231E] tracking-tight"
            >
              Panduan Integrasi Supabase
            </h2>
            <p className="text-sm text-[#52615A] mt-1">
              Status saat ini:{' '}
              <span className="font-medium text-[#8C6D2E]">
                {isSupabaseConfigured ? 'Konfigurasi terdeteksi' : 'Belum terhubung'}
              </span>
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {isSupabaseConfigured && (
              <button
                type="button"
                onClick={handleTestConnection}
                disabled={checking}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0D5C46] border border-[#0D5C46]/35 hover:border-[#0D5C46] rounded-lg cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
                Tes Koneksi
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-[#52615A] hover:text-[#17231E] hover:bg-[#F2EFE7] transition-colors cursor-pointer"
              aria-label="Tutup panduan"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {checkResult && (
            <div
              role="status"
              className="p-3.5 rounded-lg bg-[#F3ECDA]/75 border border-[#C4A15A]/45 text-xs text-[#17231E] leading-relaxed"
            >
              {checkResult}
            </div>
          )}
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-[#17231E]">
              01. Tambahkan Variabel Environment
            </h3>
            <p className="text-sm text-[#52615A] leading-relaxed">
              Buat proyek baru di Supabase, lalu salin URL proyek dan Anon Public Key ke file{' '}
              <code className="font-mono text-xs bg-[#F2EFE7] px-1.5 py-0.5 rounded text-[#0D5C46]">
                .env
              </code>{' '}
              di akar proyek.
            </p>
            <div className="relative bg-[#17231E] text-[#FAF8F3] rounded-lg p-4 font-mono text-xs leading-relaxed overflow-x-auto">
              <pre className="pr-16">{ENV_SNIPPET}</pre>
              <button
                type="button"
                onClick={() => handleCopy(ENV_SNIPPET, 'env')}
                className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/20 text-[#FAF8F3] text-xs font-sans transition-colors cursor-pointer"
              >
                {copiedTarget === 'env' ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Tersalin
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Salin
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-[#17231E]">
              02. Jalankan Skema Multi-Sekolah
            </h3>
            <p className="text-sm text-[#52615A] leading-relaxed">
              Skema lengkap tersedia di berkas{' '}
              <code className="font-mono text-xs bg-[#F2EFE7] px-1.5 py-0.5 rounded text-[#0D5C46]">
                supabase/schema.sql
              </code>{' '}
              dan sudah dilengkapi isolasi Row Level Security (RLS) berbasis{' '}
              <code className="font-mono text-xs bg-[#F2EFE7] px-1.5 py-0.5 rounded text-[#0D5C46]">
                school_id
              </code>
              .
            </p>
            <div className="relative bg-[#17231E] text-[#FAF8F3] rounded-lg p-4 font-mono text-xs leading-relaxed max-h-60 overflow-auto">
              <pre className="pr-16">{SUPABASE_SCHEMA_SQL}</pre>
              <button
                type="button"
                onClick={() => handleCopy(SUPABASE_SCHEMA_SQL, 'sql')}
                className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/20 text-[#FAF8F3] text-xs font-sans transition-colors cursor-pointer"
              >
                {copiedTarget === 'sql' ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Tersalin
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Salin SQL
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[#17231E] flex items-center gap-2">
              <Database className="w-4 h-4 text-[#0D5C46]" />
              02b. Patch Izin Akses & Pengamanan Peran (Non-Destruktif)
            </h3>
            <p className="text-xs text-[#52615A] leading-relaxed">
              Apabila skema utama sudah dijalankan, jalankan isi{' '}
              <code className="font-mono text-xs bg-[#F2EFE7] px-1.5 py-0.5 rounded text-[#0D5C46]">
                supabase/security_patch.sql
              </code>{' '}
              di SQL Editor (mode <strong>Database</strong>) tanpa menghapus tabel atau data yang ada.
            </p>
            <div className="relative bg-[#17231E] text-[#FAF8F3] rounded-lg p-4 font-mono text-xs leading-relaxed max-h-44 overflow-auto">
              <pre className="pr-24">{SUPABASE_SECURITY_PATCH_SQL}</pre>
              <button
                type="button"
                onClick={() => handleCopy(SUPABASE_SECURITY_PATCH_SQL, 'patch')}
                className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/20 text-[#FAF8F3] text-xs font-sans transition-colors cursor-pointer"
              >
                {copiedTarget === 'patch' ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Tersalin
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Salin Patch
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[#17231E] flex items-center gap-2">
              <Database className="w-4 h-4 text-[#0D5C46]" />
              02c. Migrasi Kolom Manajemen Data Sekolah (Non-Destruktif)
            </h3>
            <p className="text-xs text-[#52615A] leading-relaxed">
              Tambahkan kolom jenis kelamin &amp; status kepegawaian guru serta NISN opsional, tanggal lahir, dan alamat siswa lewat{' '}
              <code className="font-mono text-xs bg-[#F2EFE7] px-1.5 py-0.5 rounded text-[#0D5C46]">
                supabase/school_management_migration.sql
              </code>{' '}
              (mode <strong>Database</strong>).
            </p>
            <div className="relative bg-[#17231E] text-[#FAF8F3] rounded-lg p-4 font-mono text-xs leading-relaxed max-h-40 overflow-auto">
              <pre className="pr-24">{SUPABASE_SCHOOL_MIGRATION_SQL}</pre>
              <button
                type="button"
                onClick={() => handleCopy(SUPABASE_SCHOOL_MIGRATION_SQL, 'migration')}
                className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/20 text-[#FAF8F3] text-xs font-sans transition-colors cursor-pointer"
              >
                {copiedTarget === 'migration' ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Tersalin
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Salin Migrasi
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[#17231E] flex items-center gap-2">
              <Database className="w-4 h-4 text-[#0D5C46]" />
              02d. Migrasi Jadwal Anti-Bentrok &amp; Absensi Guru (Non-Destruktif)
            </h3>
            <p className="text-xs text-[#52615A] leading-relaxed">
              Buat tabel <code className="font-mono text-xs bg-[#F2EFE7] px-1.5 py-0.5 rounded text-[#0D5C46]">teacher_attendance_records</code> beserta RLS dan trigger anti-bentrok jadwal lewat{' '}
              <code className="font-mono text-xs bg-[#F2EFE7] px-1.5 py-0.5 rounded text-[#0D5C46]">
                supabase/attendance_migration.sql
              </code>{' '}
              (mode <strong>Database</strong>).
            </p>
            <div className="relative bg-[#17231E] text-[#FAF8F3] rounded-lg p-4 font-mono text-xs leading-relaxed max-h-40 overflow-auto">
              <pre className="pr-24">{SUPABASE_ATTENDANCE_MIGRATION_SQL}</pre>
              <button
                type="button"
                onClick={() => handleCopy(SUPABASE_ATTENDANCE_MIGRATION_SQL, 'attendance')}
                className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/20 text-[#FAF8F3] text-xs font-sans transition-colors cursor-pointer"
              >
                {copiedTarget === 'attendance' ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Tersalin
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Salin Migrasi
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[#17231E] flex items-center gap-2">
              <Database className="w-4 h-4 text-[#0D5C46]" />
              02e. Migrasi Aktivasi Akun Mandiri Guru &amp; Siswa (Non-Destruktif)
            </h3>
            <p className="text-xs text-[#52615A] leading-relaxed">
              Aktifkan kode undangan sekali pakai agar Admin Sekolah dapat membuat akses login unik untuk Guru &amp; Siswa lewat{' '}
              <code className="font-mono text-xs bg-[#F2EFE7] px-1.5 py-0.5 rounded text-[#0D5C46]">
                supabase/account_invites_migration.sql
              </code>{' '}
              (mode <strong>Database</strong>).
            </p>
            <div className="relative bg-[#17231E] text-[#FAF8F3] rounded-lg p-4 font-mono text-xs leading-relaxed max-h-40 overflow-auto">
              <pre className="pr-24">{SUPABASE_ACCOUNT_INVITES_MIGRATION_SQL}</pre>
              <button
                type="button"
                onClick={() => handleCopy(SUPABASE_ACCOUNT_INVITES_MIGRATION_SQL, 'invites')}
                className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/20 text-[#FAF8F3] text-xs font-sans transition-colors cursor-pointer"
              >
                {copiedTarget === 'invites' ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Tersalin
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Salin Migrasi
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[#17231E] flex items-center gap-2">
              <Database className="w-4 h-4 text-[#0D5C46]" />
              02f. Migrasi Tahun Ajaran, Semester, Pengumuman &amp; Status Akun (Non-Destruktif)
            </h3>
            <p className="text-xs text-[#52615A] leading-relaxed">
              Tambahkan identitas/logo sekolah, tabel tahun ajaran, semester, pengumuman, status baca, dan status aktif akun lewat{' '}
              <code className="font-mono text-xs bg-[#F2EFE7] px-1.5 py-0.5 rounded text-[#0D5C46]">
                supabase/system_settings_migration.sql
              </code>{' '}
              (mode <strong>Database</strong>).
            </p>
            <div className="relative bg-[#17231E] text-[#FAF8F3] rounded-lg p-4 font-mono text-xs leading-relaxed max-h-40 overflow-auto">
              <pre className="pr-24">{SUPABASE_SYSTEM_SETTINGS_MIGRATION_SQL}</pre>
              <button
                type="button"
                onClick={() => handleCopy(SUPABASE_SYSTEM_SETTINGS_MIGRATION_SQL, 'settings')}
                className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/20 text-[#FAF8F3] text-xs font-sans transition-colors cursor-pointer"
              >
                {copiedTarget === 'settings' ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Tersalin
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Salin Migrasi
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[#17231E] flex items-center gap-2">
              <Database className="w-4 h-4 text-[#0D5C46]" />
              03. Struktur Tabel yang Telah Disiapkan
            </h3>
            <div className="border-t border-[#E4DFD3] divide-y divide-[#E4DFD3]">
              {PLANNED_SUPABASE_TABLES.map((tbl) => (
                <div
                  key={tbl.name}
                  className="py-2.5 flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 text-sm"
                >
                  <span className="font-mono text-xs font-medium text-[#0D5C46]">{tbl.name}</span>
                  <span className="text-[#52615A] text-xs sm:text-right">{tbl.purpose}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="px-6 py-4 bg-[#F2EFE7] border-t border-[#E4DFD3] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 text-sm font-medium text-[#FAF8F3] bg-[#0D5C46] hover:bg-[#094132] rounded-lg transition-colors cursor-pointer"
          >
            Mengerti
          </button>
        </div>
      </div>
    </div>
  );
}

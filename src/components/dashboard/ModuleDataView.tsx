import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Database,
  Download,
  Inbox,
  Plus,
  Search,
} from 'lucide-react';
import type { Profile } from '../../types/database';
import {
  fetchAttendanceRecords,
  fetchProfiles,
  fetchSchedules,
  fetchSchools,
  isSupabaseConfigured,
  PLANNED_SUPABASE_TABLES,
} from '../../lib/supabase';
import { ENV_SNIPPET, SUPABASE_SCHEMA_SQL } from '../../lib/schemaText';
import { MODULE_TABLE_SPECS, type NavItemConfig } from './navigationConfig';
import { QuickEntityModal } from './QuickEntityModal';
import { SchoolProfileView } from './SchoolProfileView';
import { TeachersManagerView } from './TeachersManagerView';
import { ClassesManagerView } from './ClassesManagerView';
import { StudentsManagerView } from './StudentsManagerView';

interface ModuleDataViewProps {
  section: NavItemConfig;
  profile: Profile | null;
  onOpenSupabaseGuide: () => void;
}

const DAY_NAMES: Record<number, string> = {
  1: 'Senin',
  2: 'Selasa',
  3: 'Rabu',
  4: 'Kamis',
  5: 'Jumat',
  6: 'Sabtu',
};

export function ModuleDataView({
  section,
  profile,
  onOpenSupabaseGuide,
}: ModuleDataViewProps) {
  if (section.id === 'settings') {
    return (
      <SchoolProfileView profile={profile} onOpenSupabaseGuide={onOpenSupabaseGuide} />
    );
  }

  if (section.id === 'teachers') {
    return (
      <TeachersManagerView profile={profile} onOpenSupabaseGuide={onOpenSupabaseGuide} />
    );
  }

  if (section.id === 'classes' || section.id === 'my-classes') {
    return (
      <ClassesManagerView profile={profile} onOpenSupabaseGuide={onOpenSupabaseGuide} />
    );
  }

  if (section.id === 'students') {
    return (
      <StudentsManagerView profile={profile} onOpenSupabaseGuide={onOpenSupabaseGuide} />
    );
  }

  if (section.id === 'leave-request') {
    return <LeaveRequestView onOpenSupabaseGuide={onOpenSupabaseGuide} />;
  }

  if (section.id === 'integration') {
    return <IntegrationStatusView />;
  }

  if (section.id === 'profile') {
    return <ProfileView profile={profile} onOpenSupabaseGuide={onOpenSupabaseGuide} />;
  }

  return (
    <StandardTableModuleView
      section={section}
      profile={profile}
      onOpenSupabaseGuide={onOpenSupabaseGuide}
    />
  );
}

function StandardTableModuleView({
  section,
  profile,
  onOpenSupabaseGuide,
}: {
  section: NavItemConfig;
  profile: Profile | null;
  onOpenSupabaseGuide: () => void;
}) {
  const spec = MODULE_TABLE_SPECS[section.id] ?? MODULE_TABLE_SPECS.attendance;
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<string>(spec.filters?.[0] ?? 'Semua');
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [modalEntity, setModalEntity] = useState<string | null>(null);
  const [rows, setRows] = useState<string[][]>([]);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    if (!isSupabaseConfigured || !profile) {
      setRows([]);
      return;
    }

    let cancelled = false;
    const load = async () => {
      if (section.id === 'schools') {
        const res = await fetchSchools();
        if (!cancelled && res.data) {
          setRows(
            res.data.map((s) => [
              s.name,
              s.npsn ?? '—',
              s.npyp ?? '—',
              s.contact_name,
              s.admin_email,
              s.account_status,
              s.registered_at.slice(0, 10),
            ])
          );
        }
      } else if (section.id === 'admins') {
        const res = await fetchProfiles();
        if (!cancelled && res.data) {
          setRows(
            res.data.map((p) => [
              p.full_name,
              p.email,
              p.school_id ?? 'Platform',
              p.role,
              p.created_at.slice(0, 10),
            ])
          );
        }
      } else if (section.id === 'schedules' && profile.school_id) {
        const res = await fetchSchedules(profile.school_id);
        if (!cancelled && res.data) {
          setRows(
            res.data.map((sc) => [
              DAY_NAMES[sc.day_of_week] ?? String(sc.day_of_week),
              sc.start_time.slice(0, 5),
              sc.end_time.slice(0, 5),
              sc.classroom_id,
              sc.teacher_id,
              sc.subject_or_activity,
            ])
          );
        }
      } else if ((section.id === 'attendance' || section.id === 'history') && profile.school_id) {
        const res = await fetchAttendanceRecords(profile.school_id);
        if (!cancelled && res.data) {
          setRows(
            res.data.map((a) => [
              a.attendance_date,
              a.student_id,
              a.classroom_id,
              a.status,
              a.notes ?? '—',
              a.recorded_by ?? '—',
              a.recorded_at.slice(0, 16).replace('T', ' '),
            ])
          );
        }
      } else {
        setRows([]);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [section.id, profile, reloadTick]);

  const filteredRows = rows.filter((cells) => {
    const q = searchQuery.trim().toLowerCase();
    const matchSearch = !q || cells.some((c) => c.toLowerCase().includes(q));
    const matchFilter =
      activeFilter === 'Semua' ||
      activeFilter === spec.filters?.[0] ||
      cells.some((c) => c.toLowerCase() === activeFilter.toLowerCase());
    return matchSearch && matchFilter;
  });

  const supportsFormModal = [
    'teachers',
    'classes',
    'students',
    'schedules',
    'attendance',
    'schools',
  ].includes(section.id);

  const handleActionClick = (actionName: string) => {
    if (supportsFormModal && actionName !== 'Ekspor Rekap CSV') {
      setModalEntity(section.id);
      return;
    }
    setActionNotice(
      `Tindakan "${actionName}" membutuhkan koneksi database aktif (tabel ${
        section.supabaseTable ?? 'terkait'
      }). Belum ada perubahan yang disimpan.`
    );
  };

  return (
    <div className="space-y-5">
      {/* Toolbar: Search + Interactive Filter Tabs + Actions */}
      <div className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl p-4 sm:p-5 flex flex-col gap-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 text-[#78867F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={spec.searchPlaceholder}
              aria-label={spec.searchPlaceholder}
              className="w-full pl-10 pr-4 py-2 text-sm bg-[#FAF8F3] border border-[#E4DFD3] focus:border-[#0D5C46] rounded-lg text-[#17231E] placeholder:text-[#78867F] focus:outline-none focus:ring-2 focus:ring-[#0D5C46]/25"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {section.id === 'reports' && (
              <button
                type="button"
                onClick={() => handleActionClick('Ekspor Rekap CSV')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#0D5C46] border border-[#0D5C46]/35 hover:border-[#0D5C46] hover:bg-[#E7F0EC]/60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Ekspor CSV
              </button>
            )}
            {spec.primaryActionLabel && (
              <button
                type="button"
                onClick={() => handleActionClick(spec.primaryActionLabel!)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#FAF8F3] bg-[#0D5C46] hover:bg-[#094132] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {spec.primaryActionLabel}
              </button>
            )}
          </div>
        </div>
        <QuickEntityModal
          entityId={modalEntity}
          profile={profile}
          onClose={() => setModalEntity(null)}
          onSaved={() => setReloadTick((t) => t + 1)}
          onOpenSupabaseGuide={onOpenSupabaseGuide}
        />

        {spec.filters && (
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F2EFE7] border border-[#E4DFD3] rounded-lg w-fit">
            {spec.filters.map((filter) => (
              <button
                key={filter}
                type="button"
                onClick={() => setActiveFilter(filter)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeFilter === filter
                    ? 'bg-[#FFFFFF] text-[#0D5C46] shadow-xs'
                    : 'text-[#52615A] hover:text-[#17231E]'
                }`}
              >
                {filter}
              </button>
            ))}
          </div>
        )}

        {actionNotice && (
          <div
            role="status"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3.5 rounded-lg bg-[#F3ECDA]/70 border border-[#C4A15A]/45 text-xs text-[#5B4519]"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-[#8C6D2E] shrink-0 mt-0.5" />
              <span>{actionNotice}</span>
            </div>
            <button
              type="button"
              onClick={onOpenSupabaseGuide}
              className="font-semibold text-[#0D5C46] underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-center"
            >
              Panduan Supabase
            </button>
          </div>
        )}
      </div>

      {/* Data Table with Authentic Column Structure & Honest Empty State */}
      <div className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F2EFE7]/75 border-b border-[#E4DFD3]">
                {spec.columns.map((col) => (
                  <th
                    key={col}
                    scope="col"
                    className="px-5 py-3.5 text-xs font-semibold text-[#52615A] whitespace-nowrap"
                  >
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredRows.length > 0 ? (
                filteredRows.map((cells, rIdx) => (
                  <tr
                    key={`${section.id}-${rIdx}`}
                    className="border-b border-[#E4DFD3]/70 last:border-b-0 hover:bg-[#FAF8F3] transition-colors"
                  >
                    {cells.map((val, cIdx) => (
                      <td
                        key={`${rIdx}-${cIdx}`}
                        className="px-5 py-3 text-sm text-[#17231E] whitespace-nowrap"
                      >
                        {val}
                      </td>
                    ))}
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={spec.columns.length} className="px-6 py-16 text-center">
                    <div className="max-w-sm mx-auto flex flex-col items-center">
                      <div className="w-12 h-12 rounded-full bg-[#F2EFE7] border border-[#E4DFD3] flex items-center justify-center text-[#0D5C46] mb-4">
                        <Inbox className="w-5 h-5" strokeWidth={1.6} />
                      </div>
                      <h3 className="text-base font-semibold text-[#17231E]">
                        {spec.emptyTitle}
                      </h3>
                      <p className="mt-1.5 text-xs text-[#52615A] leading-relaxed">
                        {spec.emptyDescription}
                      </p>
                      {(searchQuery || (spec.filters && activeFilter !== spec.filters[0])) && (
                        <p className="mt-2 text-xs text-[#8C6D2E]">
                          Filter aktif:{' '}
                          {searchQuery ? `"${searchQuery}"` : ''}
                          {searchQuery && activeFilter ? ' · ' : ''}
                          {activeFilter}
                        </p>
                      )}
                      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={onOpenSupabaseGuide}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#FAF8F3] bg-[#0D5C46] hover:bg-[#094132] rounded-lg transition-colors cursor-pointer"
                        >
                          <Database className="w-3.5 h-3.5" />
                          Hubungkan Supabase
                        </button>
                        {searchQuery && (
                          <button
                            type="button"
                            onClick={() => {
                              setSearchQuery('');
                              if (spec.filters?.[0]) setActiveFilter(spec.filters[0]);
                            }}
                            className="px-4 py-2 text-xs font-medium text-[#52615A] hover:text-[#17231E] border border-[#E4DFD3] rounded-lg cursor-pointer"
                          >
                            Reset Filter
                          </button>
                        )}
                      </div>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3 bg-[#FAF8F3] border-t border-[#E4DFD3] flex flex-wrap items-center justify-between gap-2 text-xs text-[#52615A]">
          <span>
            Sumber tabel:{' '}
            <code className="font-mono text-[#0D5C46]">{section.supabaseTable ?? '—'}</code>
          </span>
          <span className="tabular-nums">
            Status: {isSupabaseConfigured ? 'Siap memuat' : 'Backend belum terhubung'}
          </span>
        </div>
      </div>
    </div>
  );
}

function LeaveRequestView({ onOpenSupabaseGuide }: { onOpenSupabaseGuide: () => void }) {
  const [date, setDate] = useState('');
  const [type, setType] = useState<'izin' | 'sakit'>('izin');
  const [notes, setNotes] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!date || !notes.trim()) {
      setFeedback('Tanggal dan alasan permohonan wajib diisi.');
      return;
    }
    setFeedback(
      'Pengajuan izin belum dapat dikirim karena backend Supabase belum terhubung.'
    );
  };

  return (
    <div className="max-w-2xl">
      <form
        onSubmit={handleSubmit}
        noValidate
        className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl p-6 space-y-4"
      >
        <div className="pb-3 border-b border-[#E4DFD3]">
          <h2 className="text-base font-semibold text-[#17231E]">Formulir Izin / Sakit</h2>
          <p className="text-xs text-[#52615A] mt-0.5">
            Permohonan akan diteruskan ke wali kelas setelah sistem terhubung ke Supabase.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="leave-date" className="block text-sm font-medium text-[#17231E] mb-1">
              Tanggal
            </label>
            <input
              id="leave-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F3] border border-[#E4DFD3] focus:border-[#0D5C46] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D5C46]/25"
            />
          </div>
          <div>
            <label htmlFor="leave-type" className="block text-sm font-medium text-[#17231E] mb-1">
              Jenis Keterangan
            </label>
            <select
              id="leave-type"
              value={type}
              onChange={(e) => setType(e.target.value as 'izin' | 'sakit')}
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F3] border border-[#E4DFD3] focus:border-[#0D5C46] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D5C46]/25"
            >
              <option value="izin">Izin</option>
              <option value="sakit">Sakit</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="leave-notes" className="block text-sm font-medium text-[#17231E] mb-1">
            Alasan / Keterangan
          </label>
          <textarea
            id="leave-notes"
            rows={4}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Tuliskan keterangan singkat untuk wali kelas..."
            className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F3] border border-[#E4DFD3] focus:border-[#0D5C46] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D5C46]/25"
          />
        </div>

        {feedback && (
          <div
            role="status"
            className="p-3.5 rounded-lg bg-[#F3ECDA]/70 border border-[#C4A15A]/45 text-xs text-[#5B4519]"
          >
            {feedback}
          </div>
        )}

        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            onClick={onOpenSupabaseGuide}
            className="text-xs font-medium text-[#0D5C46] underline underline-offset-4 cursor-pointer"
          >
            Status koneksi backend
          </button>
          <button
            type="submit"
            className="px-5 py-2.5 text-sm font-medium text-[#FAF8F3] bg-[#0D5C46] hover:bg-[#094132] rounded-lg transition-colors cursor-pointer"
          >
            Kirim Pengajuan
          </button>
        </div>
      </form>
    </div>
  );
}

function ProfileView({
  profile,
  onOpenSupabaseGuide,
}: {
  profile: Profile | null;
  onOpenSupabaseGuide: () => void;
}) {
  return (
    <div className="max-w-2xl bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl p-6 space-y-4">
      <h2 className="text-base font-semibold text-[#17231E]">Profil Pengguna</h2>
      {!profile && (
        <p className="text-sm text-[#52615A] leading-relaxed">
          Data profil pribadi belum tersedia karena autentikasi belum aktif. Tidak ada nama
          atau identitas buatan yang ditampilkan.
        </p>
      )}
      <div className="divide-y divide-[#E4DFD3] border-y border-[#E4DFD3] text-sm">
        {[
          { label: 'Nama Lengkap', value: profile?.full_name ?? '—' },
          { label: 'Email', value: profile?.email ?? '—' },
          { label: 'ID Sekolah', value: profile?.school_id ?? '—' },
          { label: 'Nomor Telepon', value: profile?.phone ?? '—' },
        ].map((row) => (
          <div key={row.label} className="py-3 flex items-center justify-between gap-4">
            <span className="text-[#52615A]">{row.label}</span>
            <span className="font-mono text-[#17231E] truncate">{row.value}</span>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={onOpenSupabaseGuide}
        className="px-4 py-2 text-xs font-medium text-[#0D5C46] border border-[#0D5C46]/35 hover:border-[#0D5C46] rounded-lg transition-colors cursor-pointer"
      >
        Lihat Panduan Integrasi Supabase
      </button>
    </div>
  );
}

function IntegrationStatusView() {
  const [copied, setCopied] = useState<'env' | 'sql' | null>(null);

  const copyText = async (text: string, key: 'env' | 'sql') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      window.setTimeout(() => setCopied(null), 1800);
    } catch {
      setCopied(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
        <div>
          <p className="text-xs text-[#52615A]">Status Koneksi</p>
          <p className="mt-1.5 text-lg font-semibold text-[#8C6D2E]">
            {isSupabaseConfigured ? 'Terkonfigurasi' : 'Belum Terhubung'}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#52615A]">Klien SDK</p>
          <p className="mt-1.5 text-lg font-semibold font-mono text-[#0D5C46]">
            @supabase/supabase-js
          </p>
        </div>
        <div>
          <p className="text-xs text-[#52615A]">Rancangan Tabel</p>
          <p className="mt-1.5 text-lg font-semibold font-mono tabular-nums text-[#17231E]">
            {PLANNED_SUPABASE_TABLES.length} Tabel
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#17231E]">Variabel Environment</h3>
            <button
              type="button"
              onClick={() => copyText(ENV_SNIPPET, 'env')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0D5C46] cursor-pointer"
            >
              {copied === 'env' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied === 'env' ? 'Tersalin' : 'Salin'}
            </button>
          </div>
          <pre className="p-4 rounded-lg bg-[#17231E] text-[#FAF8F3] font-mono text-xs overflow-x-auto leading-relaxed">
            {ENV_SNIPPET}
          </pre>
        </div>

        <div className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#17231E]">Cuplikan Skema SQL</h3>
            <button
              type="button"
              onClick={() => copyText(SUPABASE_SCHEMA_SQL, 'sql')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0D5C46] cursor-pointer"
            >
              {copied === 'sql' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied === 'sql' ? 'Tersalin' : 'Salin SQL'}
            </button>
          </div>
          <pre className="p-4 rounded-lg bg-[#17231E] text-[#FAF8F3] font-mono text-xs max-h-48 overflow-auto leading-relaxed">
            {SUPABASE_SCHEMA_SQL}
          </pre>
        </div>
      </div>

      <div className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E4DFD3]">
          <h3 className="text-sm font-semibold text-[#17231E]">Daftar Tabel Disiapkan</h3>
        </div>
        <div className="divide-y divide-[#E4DFD3]">
          {PLANNED_SUPABASE_TABLES.map((tbl) => (
            <div
              key={tbl.name}
              className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-sm"
            >
              <span className="font-mono text-xs font-medium text-[#0D5C46]">{tbl.name}</span>
              <span className="text-xs text-[#52615A] sm:text-right">{tbl.purpose}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

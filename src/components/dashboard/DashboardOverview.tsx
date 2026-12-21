import { useEffect, useState } from 'react';
import { ArrowRight, Bell, Building2, Clock3, Database, Inbox } from 'lucide-react';
import type {
  AnnouncementRecord,
  AttendanceRecord,
  DashboardCounts,
  Profile,
  RecentActivityItem,
  School,
  UserRole,
} from '../../types/database';
import {
  fetchAnnouncements,
  fetchAttendanceRecords,
  fetchDashboardCounts,
  fetchReadAnnouncementIds,
  fetchRecentActivities,
  fetchSchoolById,
  fetchSchools,
  isSafeLogoUrl,
  isSupabaseConfigured,
  ROLE_META,
} from '../../lib/supabase';
import { ROLE_KPIS, ROLE_NAV_ITEMS } from './navigationConfig';
import {
  AttendanceChartPlaceholder,
  type AttendanceSeriesPoint,
  type RangeKey,
} from './AttendanceChartPlaceholder';

interface DashboardOverviewProps {
  role: UserRole;
  profile: Profile | null;
  onSelectSection: (sectionId: string) => void;
  onOpenSupabaseGuide: () => void;
}

function buildSeriesFromRecords(
  records: AttendanceRecord[],
  range: RangeKey
): AttendanceSeriesPoint[] {
  if (records.length === 0) return [];
  const buckets = new Map<string, AttendanceSeriesPoint>();
  const sliceLen = range === '7d' ? 10 : range === '30d' ? 10 : 7;

  for (const r of records) {
    const key = r.attendance_date.slice(0, sliceLen);
    if (!buckets.has(key)) {
      buckets.set(key, { label: key, hadir: 0, izin: 0, sakit: 0, alpa: 0 });
    }
    const pt = buckets.get(key)!;
    pt[r.status] += 1;
  }

  return Array.from(buckets.values())
    .sort((a, b) => a.label.localeCompare(b.label))
    .slice(range === '7d' ? -7 : range === '30d' ? -12 : -6);
}

export function DashboardOverview({
  role,
  profile,
  onSelectSection,
  onOpenSupabaseGuide,
}: DashboardOverviewProps) {
  const [counts, setCounts] = useState<DashboardCounts | null>(null);
  const [recentRecords, setRecentRecords] = useState<AttendanceRecord[]>([]);
  const [recentActivities, setRecentActivities] = useState<RecentActivityItem[]>([]);
  const [schoolsList, setSchoolsList] = useState<School[]>([]);
  const [activeSchool, setActiveSchool] = useState<School | null>(null);
  const [announcements, setAnnouncements] = useState<AnnouncementRecord[]>([]);
  const [readIds, setReadIds] = useState<Set<string>>(new Set());
  const [range, setRange] = useState<RangeKey>('7d');

  useEffect(() => {
    if (!isSupabaseConfigured || !profile) {
      setCounts(null);
      setRecentRecords([]);
      setRecentActivities([]);
      setSchoolsList([]);
      setActiveSchool(null);
      setAnnouncements([]);
      setReadIds(new Set());
      return;
    }

    let cancelled = false;
    const scopeSchoolId = role === 'super_admin' ? null : profile.school_id;

    void fetchDashboardCounts(scopeSchoolId).then((res) => {
      if (!cancelled && res.data) setCounts(res.data);
    });

    void fetchRecentActivities(scopeSchoolId).then((res) => {
      if (!cancelled && res.data) setRecentActivities(res.data);
    });

    void fetchAnnouncements(scopeSchoolId).then((res) => {
      if (cancelled) return;
      if (res.data) {
        const filtered =
          role === 'super_admin' || role === 'school_admin'
            ? res.data
            : res.data.filter(
                (a) =>
                  a.status === 'published' &&
                  (a.audience === 'all' ||
                    (role === 'teacher' && a.audience === 'teachers') ||
                    (role === 'student' && a.audience === 'students'))
              );
        setAnnouncements(filtered);
      } else {
        setAnnouncements([]);
      }
    });

    void fetchReadAnnouncementIds(profile.id).then((res) => {
      if (!cancelled && res.data) setReadIds(new Set(res.data));
    });

    if (role === 'super_admin') {
      setActiveSchool(null);
      void fetchSchools().then((res) => {
        if (!cancelled && res.data) setSchoolsList(res.data.slice(0, 5));
      });
    } else if (profile.school_id) {
      void fetchSchoolById(profile.school_id).then((res) => {
        if (!cancelled && res.data) setActiveSchool(res.data);
      });
      void fetchAttendanceRecords(profile.school_id).then((res) => {
        if (!cancelled && res.data) setRecentRecords(res.data);
      });
    }

    return () => {
      cancelled = true;
    };
  }, [role, profile]);

  const unreadCount = announcements.filter(
    (a) => a.status === 'published' && !readIds.has(a.id)
  ).length;

  const kpis = ROLE_KPIS[role];
  const quickLinks = ROLE_NAV_ITEMS[role].filter((item) => item.id !== 'overview').slice(0, 4);

  const getKpiDisplay = (index: number): { value: string; helper: string } => {
    if (!counts) return { value: '—', helper: kpis[index].helper };
    if (role === 'super_admin') {
      const vals = [
        counts.schoolsCount.toString(),
        counts.teachersCount.toString(),
        counts.studentsCount.toString(),
        counts.attendanceRate !== null ? `${counts.attendanceRate}%` : '—',
      ];
      return { value: vals[index] ?? '—', helper: 'Data langsung dari database' };
    }
    if (role === 'school_admin') {
      const vals = [
        counts.teachersCount.toString(),
        counts.studentsCount.toString(),
        counts.classroomsCount.toString(),
        counts.attendanceRate !== null ? `${counts.attendanceRate}%` : '—',
      ];
      return { value: vals[index] ?? '—', helper: 'Data langsung dari database' };
    }
    if (role === 'student') {
      const b = counts.attendanceBreakdown;
      const vals = [b.hadir, b.izin, b.sakit, b.alpa].map(String);
      return { value: vals[index] ?? '—', helper: 'Data langsung dari database' };
    }
    const vals = [
      counts.classroomsCount.toString(),
      '—',
      counts.studentsCount.toString(),
      Object.values(counts.attendanceBreakdown).reduce((a, b) => a + b, 0).toString(),
    ];
    return { value: vals[index] ?? '—', helper: 'Data langsung dari database' };
  };

  const chartSeries = buildSeriesFromRecords(recentRecords, range);

  const chartTitle =
    role === 'super_admin'
      ? 'Grafik Aktivitas Kehadiran Lintas Lembaga'
      : role === 'student'
        ? 'Grafik Kehadiran Pribadi'
        : 'Grafik Kehadiran';

  const chartSubtitle =
    role === 'super_admin'
      ? 'Agregat tren kehadiran harian dari seluruh sekolah dan madrasah terdaftar.'
      : role === 'student'
        ? 'Persentase kehadiran berdasarkan riwayat presensi mata pelajaran Anda.'
        : 'Distribusi status hadir, izin, sakit, dan alpa pada periode terpilih.';

  return (
    <div className="space-y-6">
      {!isSupabaseConfigured && (
        <div className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Database className="w-5 h-5 text-[#8C6D2E] shrink-0 mt-0.5" strokeWidth={1.7} />
            <div>
              <p className="text-sm font-semibold text-[#17231E]">
                Backend database belum terhubung
              </p>
              <p className="text-xs text-[#52615A] mt-0.5 leading-relaxed">
                Tampilan ini merupakan pratinjau struktur dashboard{' '}
                <span className="font-medium text-[#17231E]">{ROLE_META[role].label}</span>.
                Angka statistik, grafik, dan aktivitas tidak diisi data buatan.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenSupabaseGuide}
            className="px-4 py-2 text-xs font-medium text-[#0D5C46] border border-[#0D5C46]/35 hover:border-[#0D5C46] hover:bg-[#E7F0EC]/60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Panduan Koneksi
          </button>
        </div>
      )}

      {activeSchool && role !== 'super_admin' && (
        <section className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            {isSafeLogoUrl(activeSchool.logo_url) ? (
              <img
                src={activeSchool.logo_url!}
                alt={`Logo ${activeSchool.name}`}
                className="w-11 h-11 rounded-lg object-contain border border-[#E4DFD3] bg-[#FAF8F3] p-1 shrink-0"
              />
            ) : (
              <div className="w-11 h-11 rounded-lg bg-[#E7F0EC] border border-[#0D5C46]/20 flex items-center justify-center text-[#0D5C46] shrink-0">
                <Building2 className="w-5 h-5" strokeWidth={1.7} />
              </div>
            )}
            <div className="min-w-0">
              <p className="text-sm sm:text-base font-semibold text-[#17231E] truncate">
                {activeSchool.name}
              </p>
              <p className="text-xs text-[#52615A] mt-0.5 truncate">
                {[
                  activeSchool.level,
                  activeSchool.npsn ? `NPSN ${activeSchool.npsn}` : null,
                  activeSchool.npyp ? `NPYP ${activeSchool.npyp}` : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs shrink-0">
            <div>
              <p className="text-[#78867F]">Tahun Ajaran Aktif</p>
              <p className="font-mono font-semibold text-[#0D5C46]">
                {activeSchool.academic_year || 'Belum diatur'}
              </p>
            </div>
            <div>
              <p className="text-[#78867F]">Semester Aktif</p>
              <p className="font-semibold text-[#17231E]">
                {activeSchool.active_semester ? `Semester ${activeSchool.active_semester}` : 'Belum diatur'}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* 4 KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((kpi, idx) => {
          const display = getKpiDisplay(idx);
          return (
            <div
              key={kpi.label}
              className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl p-5 flex flex-col justify-between"
            >
              <p className="text-xs font-medium text-[#52615A]">{kpi.label}</p>
              <p className="mt-3 text-3xl font-semibold font-mono tabular-nums text-[#17231E]">
                {display.value}
              </p>
              <p className="mt-2 text-xs text-[#8C6D2E]">{display.helper}</p>
            </div>
          );
        })}
      </div>

      {/* Main Split: Chart + Latest Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div className="xl:col-span-8">
          <AttendanceChartPlaceholder
            title={chartTitle}
            subtitle={chartSubtitle}
            data={chartSeries}
            onRangeChange={setRange}
          />
        </div>

        <section className="xl:col-span-4 bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#E4DFD3]">
            <div>
              <h2 className="text-base font-semibold text-[#17231E]">Aktivitas Terbaru</h2>
              <p className="text-xs text-[#52615A] mt-0.5">
                Catatan pencatatan dan pembaruan terkini
              </p>
            </div>
            <Clock3 className="w-4 h-4 text-[#0D5C46] shrink-0" strokeWidth={1.7} />
          </div>

          {recentActivities.length > 0 ? (
            <div className="divide-y divide-[#E4DFD3] mt-1">
              {recentActivities.slice(0, 6).map((item) => (
                <div key={item.id} className="py-3 flex items-baseline justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-medium text-[#17231E]">{item.title}</p>
                    <p className="text-[#52615A] truncate">{item.subtitle}</p>
                  </div>
                  <span className="font-mono tabular-nums text-[#78867F] shrink-0">
                    {item.timestamp.slice(0, 10)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center py-10 text-center">
              <div className="w-11 h-11 rounded-full bg-[#F2EFE7] border border-[#E4DFD3] flex items-center justify-center text-[#52615A] mb-3">
                <Inbox className="w-5 h-5" strokeWidth={1.6} />
              </div>
              <p className="text-sm font-semibold text-[#17231E]">Belum ada aktivitas</p>
              <p className="text-xs text-[#52615A] mt-1 max-w-[230px] leading-relaxed">
                Penambahan guru, kelas, siswa, pembaruan sekolah, dan presensi akan muncul otomatis
                dari database.
              </p>
            </div>
          )}
        </section>
      </div>

      {/* Contextual Panel per Role */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl p-5 sm:p-6">
          <div className="flex items-baseline justify-between gap-3 pb-3.5 border-b border-[#E4DFD3]">
            <h2 className="text-base font-semibold text-[#17231E]">
              {role === 'super_admin'
                ? 'Daftar Sekolah Terdaftar'
                : role === 'teacher'
                  ? 'Identitas Guru & Kelas Ditugaskan'
                  : 'Rekap Kehadiran'}
            </h2>
            <button
              type="button"
              onClick={() =>
                onSelectSection(
                  role === 'super_admin'
                    ? 'schools'
                    : role === 'teacher'
                      ? 'my-classes'
                      : role === 'student'
                        ? 'history'
                        : 'reports'
                )
              }
              className="text-xs font-medium text-[#0D5C46] hover:underline underline-offset-2 cursor-pointer"
            >
              Lihat selengkapnya
            </button>
          </div>
          {role === 'super_admin' && schoolsList.length > 0 ? (
            <div className="divide-y divide-[#E4DFD3] mt-1">
              {schoolsList.map((s) => (
                <div key={s.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#17231E] truncate">{s.name}</p>
                    <p className="text-[#52615A] font-mono tabular-nums">
                      {[
                        s.npsn ? `NPSN ${s.npsn}` : null,
                        s.npyp ? `NPYP ${s.npyp}` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ') || 'Tanpa NPSN/NPYP'}
                    </p>
                  </div>
                  <span className="capitalize text-[#0D5C46] font-medium shrink-0">
                    {s.account_status}
                  </span>
                </div>
              ))}
            </div>
          ) : role === 'teacher' ? (
            <div className="mt-4 divide-y divide-[#E4DFD3] text-sm">
              {[
                { label: 'Nama Guru', value: profile?.full_name ?? '—' },
                { label: 'Email', value: profile?.email ?? '—' },
                { label: 'Status Akun', value: profile ? 'Aktif' : 'Belum terhubung' },
                {
                  label: 'Jumlah Kelas Terdata',
                  value: counts ? String(counts.classroomsCount) : 'Data belum tersedia',
                },
              ].map((item) => (
                <div key={item.label} className="py-2.5 flex items-center justify-between gap-2">
                  <span className="text-[#52615A] text-xs">{item.label}</span>
                  <span className="text-xs font-medium text-[#17231E]">{item.value}</span>
                </div>
              ))}
            </div>
          ) : counts ? (
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              {(
                [
                  { label: 'Hadir', value: counts.attendanceBreakdown.hadir },
                  { label: 'Izin', value: counts.attendanceBreakdown.izin },
                  { label: 'Sakit', value: counts.attendanceBreakdown.sakit },
                  { label: 'Alpa', value: counts.attendanceBreakdown.alpa },
                ] as const
              ).map((stat) => (
                <div key={stat.label} className="py-3 rounded-lg bg-[#FAF8F3] border border-[#E4DFD3]">
                  <p className="text-xs text-[#52615A]">{stat.label}</p>
                  <p className="text-lg font-semibold font-mono tabular-nums text-[#17231E] mt-1">
                    {stat.value}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center">
              <p className="text-sm font-medium text-[#17231E]">Data belum tersedia</p>
              <p className="text-xs text-[#52615A] mt-1">
                {role === 'super_admin'
                  ? 'Daftar sekolah dan status akun akan dimuat dari tabel schools.'
                  : 'Ringkasan Hadir, Izin, Sakit, dan Alpa akan dihitung otomatis dari tabel attendance_records.'}
              </p>
            </div>
          )}
        </section>

        <section className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-[#E4DFD3]">
            <div className="flex items-center gap-2 min-w-0">
              <Bell className="w-4 h-4 text-[#0D5C46] shrink-0" strokeWidth={1.7} />
              <h2 className="text-base font-semibold text-[#17231E] truncate">
                Pengumuman Terbaru
              </h2>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-[#0D5C46] text-[#FAF8F3] text-[11px] font-mono tabular-nums shrink-0">
                  {unreadCount} baru
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => onSelectSection('announcements')}
              className="text-xs font-medium text-[#0D5C46] hover:underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Lihat semua
            </button>
          </div>
          {announcements.length > 0 ? (
            <div className="divide-y divide-[#E4DFD3] mt-1">
              {announcements.slice(0, 3).map((item) => {
                const isUnread = item.status === 'published' && !readIds.has(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectSection('announcements')}
                    className="w-full text-left py-3 hover:bg-[#FAF8F3] -mx-2 px-2 rounded-lg transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[#17231E] flex items-center gap-2 truncate">
                        {isUnread && (
                          <span className="w-2 h-2 rounded-full bg-[#C4A15A] shrink-0" aria-label="Belum dibaca" />
                        )}
                        <span className="truncate">{item.title}</span>
                      </p>
                      <span className="font-mono text-[11px] text-[#78867F] shrink-0">
                        {item.published_at.slice(0, 10)}
                      </span>
                    </div>
                    <p className="text-xs text-[#52615A] mt-1 line-clamp-2">{item.body}</p>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="py-8 text-center">
              <p className="text-sm font-medium text-[#17231E]">Belum ada pengumuman</p>
              <p className="text-xs text-[#52615A] mt-1">
                Pengumuman untuk guru, siswa, atau seluruh sekolah akan tampil otomatis di sini.
              </p>
            </div>
          )}
        </section>
      </div>

      {/* Akses Cepat Modul */}
      <section className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl p-5 sm:p-6">
        <div className="flex items-baseline justify-between gap-4 pb-4 border-b border-[#E4DFD3]">
          <h2 className="text-base font-semibold text-[#17231E]">Akses Cepat Menu</h2>
          <span className="text-xs text-[#52615A]">{ROLE_META[role].label}</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E4DFD3] mt-1">
          {quickLinks.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                className="group text-left py-4 sm:py-3 sm:px-4 first:sm:pl-0 last:sm:pr-0 hover:bg-[#FAF8F3] transition-colors flex items-start justify-between gap-3 cursor-pointer"
              >
                <div>
                  <Icon className="w-4 h-4 text-[#0D5C46] mb-2" strokeWidth={1.7} />
                  <p className="text-sm font-semibold text-[#17231E] group-hover:text-[#0D5C46] transition-colors">
                    {item.label}
                  </p>
                  <p className="text-xs text-[#52615A] mt-1 line-clamp-2">{item.description}</p>
                </div>
                <ArrowRight className="w-4 h-4 text-[#78867F] group-hover:text-[#0D5C46] shrink-0 mt-0.5 transition-colors" />
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

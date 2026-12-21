import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Download,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Inbox,
  Printer,
  Search,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  AcademicYearRecord,
  Profile,
  School,
  SemesterRecord,
} from '../../types/database';
import {
  fetchAcademicYears,
  fetchReportDataset,
  fetchSchools,
  fetchSemesters,
  isSafeLogoUrl,
  isSupabaseConfigured,
  type ReportDataset,
} from '../../lib/supabase';
import {
  buildClassRecap,
  buildSchoolRecap,
  buildStudentRecap,
  buildSummaryStats,
  buildTeacherRecap,
  buildTrendSeries,
  deduplicateStudentAttendance,
  deduplicateTeacherAttendance,
  filterByDateRange,
  formatIdDate,
  formatIdDateTime,
  formatPct,
  getPeriodDateRange,
  type PeriodPreset,
  type TrendGranularity,
} from '../../lib/attendanceAnalytics';
import {
  exportReportToCsv,
  exportReportToExcel,
  exportReportToPdf,
  type ReportExportOptions,
} from '../../lib/reportExports';

interface ReportsModuleViewProps {
  profile: Profile | null;
}

type RecapTab = 'overview' | 'students' | 'teachers' | 'reports';
type ReportType = 'siswa' | 'guru' | 'kelas' | 'sekolah';

const PERIOD_LABELS: { id: PeriodPreset; label: string }[] = [
  { id: 'hari', label: 'Hari Ini' },
  { id: 'minggu', label: 'Minggu Ini' },
  { id: 'bulan', label: 'Bulan Ini' },
  { id: 'semester', label: 'Semester' },
  { id: 'semua', label: 'Semua' },
  { id: 'kustom', label: 'Kustom' },
];

const EMPTY_DATASET: ReportDataset = {
  schools: [],
  teachers: [],
  classrooms: [],
  students: [],
  schedules: [],
  attendanceRecords: [],
  teacherAttendanceRecords: [],
  teacherAttendanceError: null,
};

export function ReportsModuleView({ profile }: ReportsModuleViewProps) {
  const isSuperAdmin = profile?.role === 'super_admin';
  const isStudent = profile?.role === 'student';

  const [activeTab, setActiveTab] = useState<RecapTab>(isStudent ? 'students' : 'overview');
  const [schoolsList, setSchoolsList] = useState<School[]>([]);
  const [selectedSchoolId, setSelectedSchoolId] = useState<string>(
    isSuperAdmin ? 'ALL' : profile?.school_id ?? ''
  );

  const [dataset, setDataset] = useState<ReportDataset>(EMPTY_DATASET);
  const [academicYears, setAcademicYears] = useState<AcademicYearRecord[]>([]);
  const [semesters, setSemesters] = useState<SemesterRecord[]>([]);
  const [selectedSemesterId, setSelectedSemesterId] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filter bersama
  const [periodPreset, setPeriodPreset] = useState<PeriodPreset>('bulan');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [trendGranularity, setTrendGranularity] = useState<TrendGranularity>('harian');
  const [classFilter, setClassFilter] = useState('ALL');
  const [studentSearch, setStudentSearch] = useState('');
  const [teacherSearch, setTeacherSearch] = useState('');
  const [teacherStatusFilter, setTeacherStatusFilter] = useState('ALL');
  const [studentSubView, setStudentSubView] = useState<'siswa' | 'kelas' | 'detail'>('siswa');
  const [reportType, setReportType] = useState<ReportType>(isStudent ? 'siswa' : 'siswa');

  useEffect(() => {
    if (!isSupabaseConfigured || !isSuperAdmin) return;
    void fetchSchools().then((res) => {
      if (res.data) setSchoolsList(res.data);
    });
  }, [isSuperAdmin]);

  useEffect(() => {
    if (!isSupabaseConfigured || !profile) {
      setDataset(EMPTY_DATASET);
      return;
    }
    const targetSchool = isSuperAdmin
      ? selectedSchoolId === 'ALL'
        ? null
        : selectedSchoolId
      : profile.school_id;

    if (!isSuperAdmin && !targetSchool) {
      setDataset(EMPTY_DATASET);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setErrorMsg(null);
    void fetchReportDataset(targetSchool).then((res) => {
      if (cancelled) return;
      setLoading(false);
      if (res.error) {
        setErrorMsg(res.error);
        setDataset(EMPTY_DATASET);
      } else {
        setDataset(res.data ?? EMPTY_DATASET);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [profile, isSuperAdmin, selectedSchoolId]);

  // Reset filter kelas & semester historis saat ganti sekolah
  useEffect(() => {
    setClassFilter('ALL');
    setSelectedSemesterId('');
  }, [selectedSchoolId]);

  // Muat daftar tahun ajaran & semester tersimpan untuk filter historis (fallback aman jika 02f belum dijalankan)
  useEffect(() => {
    if (!isSupabaseConfigured || !profile) {
      setAcademicYears([]);
      setSemesters([]);
      return;
    }
    const targetSchool = isSuperAdmin
      ? selectedSchoolId === 'ALL'
        ? null
        : selectedSchoolId
      : profile.school_id;
    if (!targetSchool) {
      setAcademicYears([]);
      setSemesters([]);
      return;
    }
    let cancelled = false;
    void Promise.all([fetchAcademicYears(targetSchool), fetchSemesters(targetSchool)]).then(
      ([yrRes, smRes]) => {
        if (cancelled) return;
        setAcademicYears(yrRes.data ?? []);
        setSemesters(smRes.data ?? []);
      }
    );
    return () => {
      cancelled = true;
    };
  }, [profile, isSuperAdmin, selectedSchoolId]);

  const yearLabelMap = useMemo(
    () => new Map(academicYears.map((y) => [y.id, y.name])),
    [academicYears]
  );

  const selectedSemester = useMemo(
    () => semesters.find((s) => s.id === selectedSemesterId) ?? null,
    [semesters, selectedSemesterId]
  );

  const periodRange = useMemo(() => {
    if (selectedSemester && (selectedSemester.start_date || selectedSemester.end_date)) {
      const yName = yearLabelMap.get(selectedSemester.academic_year_id);
      const from = selectedSemester.start_date ?? '';
      const to = selectedSemester.end_date ?? '';
      const rangeText =
        from && to
          ? `${formatIdDate(from)} – ${formatIdDate(to)}`
          : from
            ? `Sejak ${formatIdDate(from)}`
            : `Hingga ${formatIdDate(to)}`;
      return {
        from,
        to,
        label: `Semester ${selectedSemester.name}${yName ? ` · TA ${yName}` : ''} (${rangeText})`,
      };
    }
    return getPeriodDateRange(periodPreset, customFrom, customTo);
  }, [selectedSemester, yearLabelMap, periodPreset, customFrom, customTo]);

  // Deduplikasi ketat di sisi klien agar angka tidak pernah ganda
  const uniqueStudentAtt = useMemo(
    () => deduplicateStudentAttendance(dataset.attendanceRecords),
    [dataset.attendanceRecords]
  );
  const uniqueTeacherAtt = useMemo(
    () => deduplicateTeacherAttendance(dataset.teacherAttendanceRecords),
    [dataset.teacherAttendanceRecords]
  );

  const periodStudentAtt = useMemo(
    () => filterByDateRange(uniqueStudentAtt, periodRange.from, periodRange.to),
    [uniqueStudentAtt, periodRange.from, periodRange.to]
  );

  const scopedStudentAtt = useMemo(
    () =>
      classFilter === 'ALL'
        ? periodStudentAtt
        : periodStudentAtt.filter((r) => r.classroom_id === classFilter),
    [periodStudentAtt, classFilter]
  );

  const summary = useMemo(() => buildSummaryStats(scopedStudentAtt), [scopedStudentAtt]);
  const trendData = useMemo(
    () => buildTrendSeries(scopedStudentAtt, trendGranularity),
    [scopedStudentAtt, trendGranularity]
  );

  const studentRecapAll = useMemo(() => {
    const filteredStudents =
      classFilter === 'ALL'
        ? dataset.students
        : dataset.students.filter((s) => s.classroom_id === classFilter);
    return buildStudentRecap(filteredStudents, dataset.classrooms, scopedStudentAtt);
  }, [dataset.students, dataset.classrooms, classFilter, scopedStudentAtt]);

  const studentRecap = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return studentRecapAll;
    return studentRecapAll.filter(
      (row) => row.fullName.toLowerCase().includes(q) || row.nis.toLowerCase().includes(q)
    );
  }, [studentRecapAll, studentSearch]);

  const classRecap = useMemo(() => {
    const filteredClasses =
      classFilter === 'ALL'
        ? dataset.classrooms
        : dataset.classrooms.filter((c) => c.id === classFilter);
    return buildClassRecap(filteredClasses, dataset.students, scopedStudentAtt);
  }, [dataset.classrooms, dataset.students, classFilter, scopedStudentAtt]);

  const teacherAttFiltered = useMemo(() => {
    const byDate = filterByDateRange(uniqueTeacherAtt, periodRange.from, periodRange.to);
    const teacherNameMap = new Map(dataset.teachers.map((t) => [t.id, t.full_name]));
    const q = teacherSearch.trim().toLowerCase();
    return byDate.filter((r) => {
      if (teacherStatusFilter !== 'ALL' && r.status !== teacherStatusFilter) return false;
      if (q) {
        const name = (teacherNameMap.get(r.teacher_id) ?? '').toLowerCase();
        if (!name.includes(q)) return false;
      }
      return true;
    });
  }, [uniqueTeacherAtt, periodRange.from, periodRange.to, teacherStatusFilter, teacherSearch, dataset.teachers]);

  const teacherRecap = useMemo(() => {
    const q = teacherSearch.trim().toLowerCase();
    const list = buildTeacherRecap(dataset.teachers, teacherAttFiltered);
    if (!q) return list;
    return list.filter((t) => t.fullName.toLowerCase().includes(q));
  }, [dataset.teachers, teacherAttFiltered, teacherSearch]);

  const schoolRecap = useMemo(
    () =>
      buildSchoolRecap(
        dataset.schools,
        dataset.students,
        dataset.teachers,
        periodStudentAtt
      ),
    [dataset.schools, dataset.students, dataset.teachers, periodStudentAtt]
  );

  const studentMap = useMemo(
    () => new Map(dataset.students.map((s) => [s.id, s.full_name])),
    [dataset.students]
  );
  const classMap = useMemo(
    () => new Map(dataset.classrooms.map((c) => [c.id, c.name])),
    [dataset.classrooms]
  );
  const teacherMap = useMemo(
    () => new Map(dataset.teachers.map((t) => [t.id, t.full_name])),
    [dataset.teachers]
  );
  const scheduleMap = useMemo(
    () => new Map(dataset.schedules.map((sc) => [sc.id, sc])),
    [dataset.schedules]
  );

  const activeSchool = useMemo(() => {
    if (isSuperAdmin && selectedSchoolId === 'ALL') return null;
    if (dataset.schools.length > 0) return dataset.schools[0];
    return null;
  }, [isSuperAdmin, selectedSchoolId, dataset.schools]);

  // Susun konfigurasi laporan sesuai tab/pilihan aktif agar preview & PDF/Excel/Print 100% sinkron
  const reportExportConfig = useMemo<ReportExportOptions>(() => {
    const schoolName = activeSchool ? activeSchool.name : 'SIHADIR — Seluruh Sekolah';
    const schoolSubtitle = activeSchool
      ? [
          `Jenjang: ${activeSchool.level}`,
          activeSchool.npsn ? `NPSN: ${activeSchool.npsn}` : null,
          activeSchool.npyp ? `NPYP: ${activeSchool.npyp}` : null,
          activeSchool.phone ? `Telp: ${activeSchool.phone}` : null,
          activeSchool.email ? `Email: ${activeSchool.email}` : null,
        ]
          .filter(Boolean)
          .join(' · ')
      : `Rekapitulasi Lintas Lembaga (${dataset.schools.length} sekolah)`;
    const schoolAddress = activeSchool?.address ?? '';
    const logoUrl =
      activeSchool && isSafeLogoUrl(activeSchool.logo_url) ? activeSchool.logo_url! : undefined;
    const principalName =
      activeSchool?.principal_name?.trim() ||
      activeSchool?.contact_name ||
      'Administrator Platform';

    const effectiveType: ReportType = isStudent ? 'siswa' : reportType;
    const periodSlug = selectedSemester
      ? `sem-${selectedSemester.name.toLowerCase()}`
      : periodPreset === 'kustom'
        ? 'kustom'
        : periodPreset;

    if (effectiveType === 'guru') {
      const totalH = teacherRecap.reduce((s, r) => s + r.hadir, 0);
      const totalI = teacherRecap.reduce((s, r) => s + r.izin, 0);
      const totalS = teacherRecap.reduce((s, r) => s + r.sakit, 0);
      const totalTH = teacherRecap.reduce((s, r) => s + r.tidakHadir, 0);
      const totalAll = totalH + totalI + totalS + totalTH;
      const pct = totalAll > 0 ? `${((totalH / totalAll) * 100).toFixed(1)}%` : '—';
      return {
        filenameBase: `laporan-absensi-guru-${periodSlug}`,
        title: 'Laporan Kehadiran Guru',
        schoolName,
        schoolSubtitle,
        schoolAddress,
        logoUrl,
        periodLabel: periodRange.label,
        principalName,
        summaryItems: [
          { label: 'Total Guru', value: String(teacherRecap.length) },
          { label: 'Hadir', value: String(totalH) },
          { label: 'Izin', value: String(totalI) },
          { label: 'Sakit', value: String(totalS) },
          { label: 'Tidak Hadir', value: String(totalTH) },
          { label: '% Hadir', value: pct },
        ],
        headers: ['NIP / NUPTK', 'Nama Guru', 'Hadir', 'Izin', 'Sakit', 'Tidak Hadir', 'Total', '% Hadir'],
        rows: teacherRecap.map((r) => [
          r.nip,
          r.fullName,
          r.hadir,
          r.izin,
          r.sakit,
          r.tidakHadir,
          r.total,
          formatPct(r.hadirPct),
        ]),
        detailSheet: {
          name: 'Detail Absensi Guru',
          headers: ['Tanggal', 'Nama Guru', 'Status', 'Catatan', 'Waktu Catat'],
          rows: teacherAttFiltered.map((r) => [
            r.attendance_date,
            teacherMap.get(r.teacher_id) ?? '—',
            r.status.replace('_', ' '),
            r.notes ?? '',
            formatIdDateTime(r.recorded_at),
          ]),
        },
      };
    }

    if (effectiveType === 'kelas') {
      return {
        filenameBase: `laporan-absensi-kelas-${periodSlug}`,
        title: 'Laporan Kehadiran per Kelas',
        schoolName,
        schoolSubtitle,
        schoolAddress,
        logoUrl,
        periodLabel: periodRange.label,
        principalName,
        summaryItems: [
          { label: 'Total Kelas', value: String(classRecap.length) },
          { label: 'Hadir', value: String(summary.hadir) },
          { label: 'Izin', value: String(summary.izin) },
          { label: 'Sakit', value: String(summary.sakit) },
          { label: 'Alpa', value: String(summary.alpa) },
          { label: '% Hadir', value: formatPct(summary.hadirPct) },
        ],
        headers: [
          'Kelas',
          'Tingkat',
          'Thn Ajaran',
          'Jml Siswa',
          'Hadir',
          'Izin',
          'Sakit',
          'Alpa',
          'Total',
          '% Hadir',
        ],
        rows: classRecap.map((r) => [
          r.className,
          r.gradeLevel,
          r.academicYear,
          r.studentCount,
          r.hadir,
          r.izin,
          r.sakit,
          r.alpa,
          r.total,
          formatPct(r.hadirPct),
        ]),
      };
    }

    if (effectiveType === 'sekolah') {
      return {
        filenameBase: `laporan-absensi-sekolah-${periodSlug}`,
        title: isSuperAdmin && selectedSchoolId === 'ALL'
          ? 'Laporan Kehadiran Keseluruhan Sekolah'
          : 'Laporan Kehadiran Sekolah',
        schoolName,
        schoolSubtitle,
        schoolAddress,
        logoUrl,
        periodLabel: periodRange.label,
        principalName,
        summaryItems: [
          { label: 'Sekolah', value: String(schoolRecap.length) },
          { label: 'Siswa', value: String(dataset.students.length) },
          { label: 'Guru', value: String(dataset.teachers.length) },
          { label: 'Hadir', value: String(summary.hadir) },
          { label: 'Total', value: String(summary.total) },
          { label: '% Hadir', value: formatPct(summary.hadirPct) },
        ],
        headers: [
          'Sekolah',
          'Jenjang',
          'NPSN',
          'Siswa',
          'Guru',
          'Hadir',
          'Izin',
          'Sakit',
          'Alpa',
          'Total',
          '% Hadir',
        ],
        rows: schoolRecap.map((r) => [
          r.schoolName,
          r.level,
          r.npsn,
          r.studentCount,
          r.teacherCount,
          r.hadir,
          r.izin,
          r.sakit,
          r.alpa,
          r.total,
          formatPct(r.hadirPct),
        ]),
      };
    }

    return {
      filenameBase: `laporan-absensi-siswa-${periodSlug}`,
      title: isStudent ? 'Laporan Riwayat Kehadiran Pribadi' : 'Laporan Kehadiran Siswa',
      schoolName,
      schoolSubtitle,
      schoolAddress,
      logoUrl,
      periodLabel: periodRange.label,
      principalName,
      summaryItems: [
        { label: 'Siswa', value: String(studentRecap.length) },
        { label: 'Hadir', value: String(summary.hadir) },
        { label: 'Izin', value: String(summary.izin) },
        { label: 'Sakit', value: String(summary.sakit) },
        { label: 'Alpa', value: String(summary.alpa) },
        { label: '% Hadir', value: formatPct(summary.hadirPct) },
      ],
      headers: [
        'NIS',
        'Nama Siswa',
        'Kelas',
        'Hadir',
        'Izin',
        'Sakit',
        'Alpa',
        'Total',
        '% Hadir',
      ],
      rows: studentRecap.map((r) => [
        r.nis,
        r.fullName,
        r.className,
        r.hadir,
        r.izin,
        r.sakit,
        r.alpa,
        r.total,
        formatPct(r.hadirPct),
      ]),
      detailSheet: {
        name: 'Detail Absensi',
        headers: ['Tanggal', 'Siswa', 'Kelas', 'Mapel', 'Guru', 'Status', 'Catatan'],
        rows: scopedStudentAtt.map((r) => {
          const sc = r.schedule_id ? scheduleMap.get(r.schedule_id) : undefined;
          return [
            r.attendance_date,
            studentMap.get(r.student_id) ?? '—',
            classMap.get(r.classroom_id) ?? '—',
            sc?.subject_or_activity ?? '',
            sc ? teacherMap.get(sc.teacher_id) ?? '' : '',
            r.status,
            r.notes ?? '',
          ];
        }),
      },
    };
  }, [
    activeSchool,
    isSuperAdmin,
    selectedSchoolId,
    dataset.schools.length,
    dataset.students.length,
    dataset.teachers.length,
    isStudent,
    reportType,
    periodPreset,
    periodRange.label,
    teacherRecap,
    teacherAttFiltered,
    teacherMap,
    classRecap,
    schoolRecap,
    studentRecap,
    summary,
    scopedStudentAtt,
    selectedSemester,
    scheduleMap,
    studentMap,
    classMap,
  ]);

  const availableTabs: { id: RecapTab; label: string }[] = isStudent
    ? [
        { id: 'students', label: 'Riwayat & Rekap Saya' },
        { id: 'reports', label: 'Laporan & Ekspor' },
      ]
    : [
        { id: 'overview', label: 'Ringkasan & Grafik' },
        { id: 'students', label: 'Rekap Siswa & Kelas' },
        { id: 'teachers', label: 'Rekap Guru' },
        { id: 'reports', label: 'Laporan & Ekspor' },
      ];

  const availableReportTypes: { id: ReportType; label: string }[] = isStudent
    ? [{ id: 'siswa', label: 'Kehadiran Pribadi' }]
    : [
        { id: 'siswa', label: 'Kehadiran Siswa' },
        { id: 'guru', label: 'Kehadiran Guru' },
        { id: 'kelas', label: 'Per Kelas' },
        { id: 'sekolah', label: isSuperAdmin ? 'Keseluruhan Sekolah' : 'Ringkasan Sekolah' },
      ];

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-5">
      {/* Header khusus saat mencetak lewat browser */}
      <div className="hidden print:block border-b-2 border-[#0D5C46] pb-3 mb-4">
        <div className="flex items-center gap-3">
          {reportExportConfig.logoUrl && (
            <img
              src={reportExportConfig.logoUrl}
              alt={`Logo ${reportExportConfig.schoolName}`}
              className="w-12 h-12 object-contain shrink-0"
            />
          )}
          <div>
            <h2 className="text-xl font-bold text-[#17231E] uppercase">
              {reportExportConfig.schoolName}
            </h2>
            <p className="text-xs text-[#52615A]">{reportExportConfig.schoolSubtitle}</p>
            {reportExportConfig.schoolAddress && (
              <p className="text-xs text-[#52615A]">{reportExportConfig.schoolAddress}</p>
            )}
          </div>
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-4">
          <h3 className="text-base font-semibold text-[#0D5C46]">{reportExportConfig.title}</h3>
          <span className="text-xs text-[#52615A]">Periode: {reportExportConfig.periodLabel}</span>
        </div>
      </div>

      {/* Tab Navigation + Filter Bar (disembunyikan saat print) */}
      <div className="print:hidden bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F2EFE7] border border-[#E4DFD3] rounded-lg w-fit">
            {availableTabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === t.id
                    ? 'bg-[#FFFFFF] text-[#0D5C46] shadow-xs'
                    : 'text-[#52615A] hover:text-[#17231E]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {isSuperAdmin && schoolsList.length > 0 && (
            <select
              value={selectedSchoolId}
              onChange={(e) => setSelectedSchoolId(e.target.value)}
              aria-label="Pilih cakupan sekolah"
              className="px-3 py-2 text-xs sm:text-sm bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
            >
              <option value="ALL">Semua Sekolah ({schoolsList.length})</option>
              {schoolsList.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {PERIOD_LABELS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setSelectedSemesterId('');
                  setPeriodPreset(p.id);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                  !selectedSemesterId && periodPreset === p.id
                    ? 'bg-[#0D5C46] text-[#FAF8F3] border-[#0D5C46]'
                    : 'bg-[#FAF8F3] text-[#52615A] border-[#E4DFD3] hover:border-[#0D5C46]'
                }`}
              >
                {p.label}
              </button>
            ))}
            {semesters.length > 0 && (
              <select
                value={selectedSemesterId}
                onChange={(e) => setSelectedSemesterId(e.target.value)}
                aria-label="Filter semester tersimpan"
                className="px-3 py-1.5 text-xs font-medium bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg text-[#17231E] focus:border-[#0D5C46] focus:outline-none"
              >
                <option value="">Semester Tersimpan (Historis)...</option>
                {semesters.map((sm) => {
                  const yName = yearLabelMap.get(sm.academic_year_id) ?? '—';
                  return (
                    <option key={sm.id} value={sm.id}>
                      Semester {sm.name} · {yName}
                      {sm.is_active ? ' (Aktif)' : ''}
                    </option>
                  );
                })}
              </select>
            )}
          </div>

          <span className="text-xs text-[#52615A]">
            {loading ? 'Memuat data...' : `Periode: ${periodRange.label}`}
          </span>
        </div>

        {periodPreset === 'kustom' && !selectedSemesterId && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-md">
            <label className="text-xs text-[#52615A] space-y-1 block">
              <span>Dari Tanggal</span>
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
              />
            </label>
            <label className="text-xs text-[#52615A] space-y-1 block">
              <span>Sampai Tanggal</span>
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
              />
            </label>
          </div>
        )}

        {errorMsg && (
          <div className="p-3.5 rounded-lg bg-[#FEF3F2] border border-[#FECDCA] text-xs text-[#B42318]">
            {errorMsg}
          </div>
        )}
      </div>

      {/* TAB 1: DASHBOARD REKAPITULASI & GRAFIK */}
      {activeTab === 'overview' && !isStudent && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Jumlah Siswa', value: String(dataset.students.length), icon: GraduationCap },
              { label: 'Jumlah Guru', value: String(dataset.teachers.length), icon: Users },
              { label: 'Total Catatan', value: String(summary.total), icon: BarChart3 },
              { label: 'Persentase Hadir', value: formatPct(summary.hadirPct), accent: true },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className={`rounded-xl border p-4 sm:p-5 ${
                  kpi.accent
                    ? 'bg-[#094132] text-[#FAF8F3] border-[#0D5C46]'
                    : 'bg-[#FFFFFF] text-[#17231E] border-[#E4DFD3]'
                }`}
              >
                <p className={`text-xs ${kpi.accent ? 'text-[#D6B875]' : 'text-[#52615A]'}`}>
                  {kpi.label}
                </p>
                <p className="mt-1.5 text-2xl sm:text-3xl font-semibold font-mono tabular-nums">
                  {kpi.value}
                </p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Hadir', value: summary.hadir, pct: summary.hadirPct, cls: 'text-[#094132]' },
              { label: 'Izin', value: summary.izin, pct: summary.izinPct, cls: 'text-[#8C6D2E]' },
              { label: 'Sakit', value: summary.sakit, pct: summary.sakitPct, cls: 'text-[#5B4519]' },
              { label: 'Alpa', value: summary.alpa, pct: summary.alpaPct, cls: 'text-[#B42318]' },
            ].map((item) => (
              <div key={item.label} className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs text-[#52615A]">{item.label}</span>
                  <span className="text-xs font-mono text-[#78867F]">{formatPct(item.pct)}</span>
                </div>
                <p className={`mt-1 text-2xl font-semibold font-mono tabular-nums ${item.cls}`}>
                  {item.value}
                </p>
              </div>
            ))}
          </div>

          <div className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl p-4 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#17231E]">Grafik Kehadiran</h2>
                <p className="text-xs text-[#52615A] mt-0.5">
                  Dihitung dari catatan absensi asli Supabase (sudah bebas duplikat).
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 bg-[#F2EFE7] border border-[#E4DFD3] rounded-lg w-fit">
                {(['harian', 'mingguan', 'bulanan'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setTrendGranularity(g)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize cursor-pointer ${
                      trendGranularity === g
                        ? 'bg-[#FFFFFF] text-[#0D5C46] shadow-xs'
                        : 'text-[#52615A] hover:text-[#17231E]'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            {trendData.length > 0 ? (
              <div className="w-full h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={trendData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E4DFD3" />
                    <XAxis dataKey="label" tick={{ fill: '#52615A', fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fill: '#52615A', fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FAF8F3',
                        borderColor: '#E4DFD3',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="hadir" name="Hadir" stackId="a" fill="#0D5C46" radius={[0, 0, 0, 0]} />
                    <Bar dataKey="izin" name="Izin" stackId="a" fill="#C4A15A" />
                    <Bar dataKey="sakit" name="Sakit" stackId="a" fill="#8C6D2E" />
                    <Bar dataKey="alpa" name="Alpa" stackId="a" fill="#B42318" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="py-12 text-center border border-dashed border-[#E4DFD3] rounded-xl bg-[#FAF8F3]">
                <Inbox className="w-6 h-6 mx-auto text-[#78867F] mb-2" />
                <p className="text-sm font-medium text-[#17231E]">
                  Belum ada data kehadiran pada periode ini
                </p>
                <p className="text-xs text-[#52615A] mt-1">
                  Grafik akan muncul otomatis setelah guru mencatat absensi.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: REKAPITULASI SISWA & KELAS */}
      {activeTab === 'students' && (
        <div className="space-y-4">
          <div className="print:hidden bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              {!isStudent && (
                <div className="relative flex-1 min-w-[200px] max-w-sm">
                  <Search className="w-4 h-4 text-[#78867F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    placeholder="Cari nama atau NIS siswa..."
                    className="w-full pl-9 pr-3 py-2 text-sm bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                  />
                </div>
              )}
              {!isStudent && (
                <select
                  value={classFilter}
                  onChange={(e) => setClassFilter(e.target.value)}
                  aria-label="Filter kelas"
                  className="px-3 py-2 text-sm bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                >
                  <option value="ALL">Semua Kelas</option>
                  {dataset.classrooms.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {!isStudent && (
              <div className="flex items-center gap-1 p-1 bg-[#F2EFE7] border border-[#E4DFD3] rounded-lg w-fit">
                {(
                  [
                    { id: 'siswa', label: 'Per Siswa' },
                    { id: 'kelas', label: 'Per Kelas' },
                    { id: 'detail', label: 'Detail' },
                  ] as const
                ).map((sv) => (
                  <button
                    key={sv.id}
                    type="button"
                    onClick={() => setStudentSubView(sv.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                      studentSubView === sv.id
                        ? 'bg-[#FFFFFF] text-[#0D5C46] shadow-xs'
                        : 'text-[#52615A]'
                    }`}
                  >
                    {sv.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {!isStudent && studentSubView === 'kelas' ? (
            <div className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F2EFE7]/75 border-b border-[#E4DFD3] text-xs font-semibold text-[#52615A]">
                      <th className="px-4 py-3 whitespace-nowrap">Kelas</th>
                      <th className="px-4 py-3 whitespace-nowrap">Tingkat</th>
                      <th className="px-4 py-3 whitespace-nowrap">Thn. Ajaran</th>
                      <th className="px-4 py-3 text-right whitespace-nowrap">Siswa</th>
                      <th className="px-4 py-3 text-right whitespace-nowrap">Hadir</th>
                      <th className="px-4 py-3 text-right whitespace-nowrap">Izin</th>
                      <th className="px-4 py-3 text-right whitespace-nowrap">Sakit</th>
                      <th className="px-4 py-3 text-right whitespace-nowrap">Alpa</th>
                      <th className="px-4 py-3 text-right whitespace-nowrap">% Hadir</th>
                    </tr>
                  </thead>
                  <tbody>
                    {classRecap.length > 0 ? (
                      classRecap.map((r) => (
                        <tr key={r.classId} className="border-b border-[#E4DFD3]/70 last:border-b-0 text-sm">
                          <td className="px-4 py-3 font-medium text-[#17231E] whitespace-nowrap">{r.className}</td>
                          <td className="px-4 py-3 text-xs text-[#52615A] whitespace-nowrap">{r.gradeLevel}</td>
                          <td className="px-4 py-3 text-xs text-[#52615A] whitespace-nowrap">{r.academicYear}</td>
                          <td className="px-4 py-3 text-right font-mono text-xs">{r.studentCount}</td>
                          <td className="px-4 py-3 text-right font-mono text-xs text-[#094132]">{r.hadir}</td>
                          <td className="px-4 py-3 text-right font-mono text-xs text-[#8C6D2E]">{r.izin}</td>
                          <td className="px-4 py-3 text-right font-mono text-xs text-[#5B4519]">{r.sakit}</td>
                          <td className="px-4 py-3 text-right font-mono text-xs text-[#B42318]">{r.alpa}</td>
                          <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-[#0D5C46]">
                            {formatPct(r.hadirPct)}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={9} className="px-6 py-12 text-center text-sm text-[#52615A]">
                          Belum ada data kelas.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : !isStudent && studentSubView === 'siswa' ? (
            <div className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F2EFE7]/75 border-b border-[#E4DFD3] text-xs font-semibold text-[#52615A]">
                      <th className="px-4 py-3 whitespace-nowrap">NIS</th>
                      <th className="px-4 py-3 whitespace-nowrap">Nama Siswa</th>
                      <th className="px-4 py-3 whitespace-nowrap">Kelas</th>
                      <th className="px-4 py-3 text-right whitespace-nowrap">Hadir</th>
                      <th className="px-4 py-3 text-right whitespace-nowrap">Izin</th>
                      <th className="px-4 py-3 text-right whitespace-nowrap">Sakit</th>
                      <th className="px-4 py-3 text-right whitespace-nowrap">Alpa</th>
                      <th className="px-4 py-3 text-right whitespace-nowrap">Total</th>
                      <th className="px-4 py-3 text-right whitespace-nowrap">% Hadir</th>
                      <th className="px-4 py-3 text-right whitespace-nowrap">% Alpa</th>
                    </tr>
                  </thead>
                  <tbody>
                    {studentRecap.length > 0 ? (
                      studentRecap.map((r) => (
                        <tr key={r.studentId} className="border-b border-[#E4DFD3]/70 last:border-b-0 text-sm">
                          <td className="px-4 py-3 font-mono text-xs text-[#52615A] whitespace-nowrap">{r.nis}</td>
                          <td className="px-4 py-3 font-medium text-[#17231E] whitespace-nowrap">{r.fullName}</td>
                          <td className="px-4 py-3 text-xs text-[#52615A] whitespace-nowrap">{r.className}</td>
                          <td className="px-4 py-3 text-right font-mono text-xs text-[#094132]">{r.hadir}</td>
                          <td className="px-4 py-3 text-right font-mono text-xs text-[#8C6D2E]">{r.izin}</td>
                          <td className="px-4 py-3 text-right font-mono text-xs text-[#5B4519]">{r.sakit}</td>
                          <td className="px-4 py-3 text-right font-mono text-xs text-[#B42318]">{r.alpa}</td>
                          <td className="px-4 py-3 text-right font-mono text-xs">{r.total}</td>
                          <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-[#0D5C46]">
                            {formatPct(r.hadirPct)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs text-[#B42318]">
                            {formatPct(r.alpaPct)}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={10} className="px-6 py-12 text-center text-sm text-[#52615A]">
                          {loading ? 'Memuat rekap siswa...' : 'Belum ada data siswa yang cocok dengan filter.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            /* Detail riwayat (juga dipakai langsung untuk role student) */
            <div className="space-y-4">
              {isStudent && (
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  {[
                    { label: 'Total', value: summary.total },
                    { label: 'Hadir', value: summary.hadir },
                    { label: 'Izin', value: summary.izin },
                    { label: 'Sakit', value: summary.sakit },
                    { label: '% Hadir', value: formatPct(summary.hadirPct) },
                  ].map((item) => (
                    <div key={item.label} className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl p-4">
                      <p className="text-xs text-[#52615A]">{item.label}</p>
                      <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-[#17231E]">
                        {item.value}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              <div className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F2EFE7]/75 border-b border-[#E4DFD3] text-xs font-semibold text-[#52615A]">
                        <th className="px-4 py-3 whitespace-nowrap">Tanggal</th>
                        <th className="px-4 py-3 whitespace-nowrap">Siswa</th>
                        <th className="px-4 py-3 whitespace-nowrap">Kelas</th>
                        <th className="px-4 py-3 whitespace-nowrap">Mata Pelajaran</th>
                        <th className="px-4 py-3 whitespace-nowrap">Guru</th>
                        <th className="px-4 py-3 whitespace-nowrap">Status</th>
                        <th className="px-4 py-3 whitespace-nowrap">Catatan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {scopedStudentAtt.length > 0 ? (
                        scopedStudentAtt.map((rec) => {
                          const sc = rec.schedule_id ? scheduleMap.get(rec.schedule_id) : undefined;
                          return (
                            <tr key={rec.id} className="border-b border-[#E4DFD3]/70 last:border-b-0 text-sm">
                              <td className="px-4 py-3 font-mono text-xs text-[#52615A] whitespace-nowrap">
                                {formatIdDate(rec.attendance_date)}
                              </td>
                              <td className="px-4 py-3 font-medium text-[#17231E] whitespace-nowrap">
                                {studentMap.get(rec.student_id) ?? '—'}
                              </td>
                              <td className="px-4 py-3 text-xs text-[#52615A] whitespace-nowrap">
                                {classMap.get(rec.classroom_id) ?? '—'}
                              </td>
                              <td className="px-4 py-3 text-xs text-[#52615A] whitespace-nowrap">
                                {sc?.subject_or_activity ?? '—'}
                              </td>
                              <td className="px-4 py-3 text-xs text-[#52615A] whitespace-nowrap">
                                {sc ? teacherMap.get(sc.teacher_id) ?? '—' : '—'}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap">
                                <span
                                  className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${
                                    rec.status === 'hadir'
                                      ? 'bg-[#E7F0EC] text-[#094132]'
                                      : rec.status === 'alpa'
                                        ? 'bg-[#FEF3F2] text-[#B42318]'
                                        : 'bg-[#F3ECDA] text-[#5B4519]'
                                  }`}
                                >
                                  {rec.status}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-xs text-[#52615A] max-w-[200px] truncate">
                                {rec.notes ?? '—'}
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={7} className="px-6 py-12 text-center text-sm text-[#52615A]">
                            Belum ada catatan kehadiran pada periode ini.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: REKAPITULASI ABSENSI GURU */}
      {activeTab === 'teachers' && !isStudent && (
        <div className="space-y-4">
          {dataset.teacherAttendanceError && (
            <div className="p-3.5 rounded-xl bg-[#F3ECDA]/70 border border-[#C4A15A]/45 text-xs text-[#5B4519]">
              Data absensi guru belum aktif pada database saat ini ({dataset.teacherAttendanceError}). Rekap ini akan otomatis terisi setelah pembaruan database akhir dijalankan.
            </div>
          )}

          <div className="print:hidden bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl p-4 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-[#78867F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={teacherSearch}
                onChange={(e) => setTeacherSearch(e.target.value)}
                placeholder="Cari nama guru..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
              />
            </div>
            <select
              value={teacherStatusFilter}
              onChange={(e) => setTeacherStatusFilter(e.target.value)}
              aria-label="Filter status kehadiran guru"
              className="px-3 py-2 text-sm bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
            >
              <option value="ALL">Semua Status</option>
              <option value="hadir">Hadir</option>
              <option value="izin">Izin</option>
              <option value="sakit">Sakit</option>
              <option value="tidak_hadir">Tidak Hadir</option>
            </select>
          </div>

          <div className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E4DFD3] bg-[#FAF8F3]">
              <h3 className="text-sm font-semibold text-[#17231E]">Ringkasan Kehadiran per Guru</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F2EFE7]/75 border-b border-[#E4DFD3] text-xs font-semibold text-[#52615A]">
                    <th className="px-4 py-3 whitespace-nowrap">NIP / NUPTK</th>
                    <th className="px-4 py-3 whitespace-nowrap">Nama Guru</th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">Hadir</th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">Izin</th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">Sakit</th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">Tidak Hadir</th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">Total</th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">% Hadir</th>
                  </tr>
                </thead>
                <tbody>
                  {teacherRecap.length > 0 ? (
                    teacherRecap.map((r) => (
                      <tr key={r.teacherId} className="border-b border-[#E4DFD3]/70 last:border-b-0 text-sm">
                        <td className="px-4 py-3 font-mono text-xs text-[#52615A] whitespace-nowrap">{r.nip}</td>
                        <td className="px-4 py-3 font-medium text-[#17231E] whitespace-nowrap">{r.fullName}</td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-[#094132]">{r.hadir}</td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-[#8C6D2E]">{r.izin}</td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-[#5B4519]">{r.sakit}</td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-[#B42318]">{r.tidakHadir}</td>
                        <td className="px-4 py-3 text-right font-mono text-xs">{r.total}</td>
                        <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-[#0D5C46]">
                          {formatPct(r.hadirPct)}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={8} className="px-6 py-12 text-center text-sm text-[#52615A]">
                        Belum ada data guru.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E4DFD3] bg-[#FAF8F3]">
              <h3 className="text-sm font-semibold text-[#17231E]">Riwayat Kehadiran Guru</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F2EFE7]/75 border-b border-[#E4DFD3] text-xs font-semibold text-[#52615A]">
                    <th className="px-4 py-3 whitespace-nowrap">Tanggal</th>
                    <th className="px-4 py-3 whitespace-nowrap">Nama Guru</th>
                    <th className="px-4 py-3 whitespace-nowrap">Status</th>
                    <th className="px-4 py-3 whitespace-nowrap">Catatan</th>
                    <th className="px-4 py-3 whitespace-nowrap">Waktu Catat</th>
                  </tr>
                </thead>
                <tbody>
                  {teacherAttFiltered.length > 0 ? (
                    teacherAttFiltered.map((r) => (
                      <tr key={r.id} className="border-b border-[#E4DFD3]/70 last:border-b-0 text-sm">
                        <td className="px-4 py-3 font-mono text-xs text-[#52615A] whitespace-nowrap">
                          {formatIdDate(r.attendance_date)}
                        </td>
                        <td className="px-4 py-3 font-medium text-[#17231E] whitespace-nowrap">
                          {teacherMap.get(r.teacher_id) ?? '—'}
                        </td>
                        <td className="px-4 py-3 capitalize text-xs whitespace-nowrap">
                          {r.status.replace('_', ' ')}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#52615A] max-w-[220px] truncate">
                          {r.notes ?? '—'}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-[#78867F] whitespace-nowrap">
                          {formatIdDateTime(r.recorded_at)}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} className="px-6 py-10 text-center text-sm text-[#52615A]">
                        Belum ada riwayat absensi guru pada periode ini.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: LAPORAN, EKSPOR PDF / EXCEL & CETAK */}
      {activeTab === 'reports' && (
        <div className="space-y-4">
          <div className="print:hidden bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {availableReportTypes.map((rt) => (
                  <button
                    key={rt.id}
                    type="button"
                    onClick={() => setReportType(rt.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                      reportType === rt.id
                        ? 'bg-[#E7F0EC] text-[#0D5C46] border-[#0D5C46]/40'
                        : 'bg-[#FAF8F3] text-[#52615A] border-[#E4DFD3]'
                    }`}
                  >
                    {rt.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={reportExportConfig.rows.length === 0}
                  onClick={() => exportReportToPdf(reportExportConfig)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#FAF8F3] bg-[#0D5C46] hover:bg-[#094132] disabled:opacity-50 rounded-lg cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Unduh PDF
                </button>
                <button
                  type="button"
                  disabled={reportExportConfig.rows.length === 0}
                  onClick={() => exportReportToExcel(reportExportConfig)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0D5C46] bg-[#FFFFFF] border border-[#0D5C46]/40 hover:bg-[#E7F0EC]/60 disabled:opacity-50 rounded-lg cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  Unduh Excel
                </button>
                <button
                  type="button"
                  disabled={reportExportConfig.rows.length === 0}
                  onClick={() => exportReportToCsv(reportExportConfig)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#52615A] bg-[#FFFFFF] border border-[#E4DFD3] hover:border-[#0D5C46] disabled:opacity-50 rounded-lg cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  CSV
                </button>
                <button
                  type="button"
                  disabled={reportExportConfig.rows.length === 0}
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#17231E] bg-[#F2EFE7] hover:bg-[#E4DFD3] disabled:opacity-50 rounded-lg cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Cetak
                </button>
              </div>
            </div>

            {!isStudent && (reportType === 'siswa' || reportType === 'kelas') && (
              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={classFilter}
                  onChange={(e) => setClassFilter(e.target.value)}
                  aria-label="Filter kelas laporan"
                  className="px-3 py-2 text-sm bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                >
                  <option value="ALL">Semua Kelas</option>
                  {dataset.classrooms.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Preview Laporan (Identik dengan hasil PDF, Excel & Cetak) */}
          <div className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl overflow-hidden print:border-0">
            <div className="p-4 sm:p-5 border-b border-[#E4DFD3] bg-[#FAF8F3] flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 print:bg-white">
              <div className="flex items-center gap-3 min-w-0">
                {reportExportConfig.logoUrl && (
                  <img
                    src={reportExportConfig.logoUrl}
                    alt={`Logo ${reportExportConfig.schoolName}`}
                    className="w-10 h-10 object-contain rounded-lg border border-[#E4DFD3] bg-[#FFFFFF] p-0.5 shrink-0"
                  />
                )}
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-[#17231E]">
                    {reportExportConfig.title}
                  </h3>
                  <p className="text-xs text-[#52615A] mt-0.5 truncate">
                    {reportExportConfig.schoolName} · {reportExportConfig.periodLabel}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-3 text-xs">
                {reportExportConfig.summaryItems.map((si) => (
                  <span key={si.label} className="text-[#52615A]">
                    {si.label}: <strong className="font-mono text-[#17231E]">{si.value}</strong>
                  </span>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#0D5C46] text-[#FAF8F3] text-xs font-semibold">
                    {reportExportConfig.headers.map((h) => (
                      <th key={h} className="px-4 py-3 whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {reportExportConfig.rows.length > 0 ? (
                    reportExportConfig.rows.map((row, idx) => (
                      <tr
                        key={`rpt-${idx}`}
                        className="border-b border-[#E4DFD3]/70 last:border-b-0 even:bg-[#FAF8F3]/60 text-sm"
                      >
                        {row.map((cell, ci) => (
                          <td
                            key={`rpt-${idx}-${ci}`}
                            className={`px-4 py-2.5 whitespace-nowrap ${
                              typeof cell === 'number' ? 'font-mono text-xs tabular-nums' : 'text-xs text-[#17231E]'
                            }`}
                          >
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={reportExportConfig.headers.length}
                        className="px-6 py-12 text-center text-sm text-[#52615A]"
                      >
                        Belum ada data yang sesuai untuk dibuatkan laporan pada periode ini.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Blok tanda tangan khusus cetak */}
            <div className="hidden print:flex justify-end px-8 pt-10 pb-4">
              <div className="text-left text-xs text-[#17231E] w-56">
                <p>Dicetak tanggal: {new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'long', year: 'numeric' }).format(new Date())}</p>
                <p className="mt-1">Mengetahui,</p>
                <p>Kepala Sekolah / Madrasah</p>
                <div className="h-14 border-b border-[#52615A] mt-4" />
                <p className="mt-1 font-semibold">{reportExportConfig.principalName}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

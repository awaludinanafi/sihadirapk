import { useEffect, useState } from 'react';
import { Download, Inbox } from 'lucide-react';
import type {
  AttendanceRecord,
  Classroom,
  Profile,
  School,
  Student,
  SubjectSchedule,
  Teacher,
} from '../../types/database';
import {
  fetchAttendanceRecords,
  fetchClassrooms,
  fetchSchedules,
  fetchSchools,
  fetchStudents,
  fetchTeachers,
  isSupabaseConfigured,
} from '../../lib/supabase';
import { formatIdDateTime } from '../../lib/attendanceAnalytics';

interface AttendanceHistoryViewProps {
  profile: Profile | null;
}

export function AttendanceHistoryView({ profile }: AttendanceHistoryViewProps) {
  const isSuperAdmin = profile?.role === 'super_admin';

  const [schoolsList, setSchoolsList] = useState<School[]>([]);
  const [schoolId, setSchoolId] = useState<string>(profile?.school_id ?? '');
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<Classroom[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [schedules, setSchedules] = useState<SubjectSchedule[]>([]);
  const [loading, setLoading] = useState(false);

  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [classFilter, setClassFilter] = useState('ALL');
  const [teacherFilter, setTeacherFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  useEffect(() => {
    if (!isSupabaseConfigured || !isSuperAdmin) return;
    void fetchSchools().then((res) => {
      if (res.data && res.data.length > 0) {
        setSchoolsList(res.data);
        setSchoolId((prev) => prev || res.data![0].id);
      }
    });
  }, [isSuperAdmin]);

  useEffect(() => {
    if (!isSupabaseConfigured || !profile || !schoolId) {
      setRecords([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    Promise.all([
      fetchAttendanceRecords(schoolId),
      fetchStudents(schoolId),
      fetchClassrooms(schoolId),
      fetchTeachers(schoolId),
      fetchSchedules(schoolId),
    ]).then(([aRes, stRes, cRes, tRes, scRes]) => {
      if (cancelled) return;
      setLoading(false);
      if (aRes.data) setRecords(aRes.data);
      if (stRes.data) setStudents(stRes.data);
      if (cRes.data) setClasses(cRes.data);
      if (tRes.data) setTeachers(tRes.data);
      if (scRes.data) setSchedules(scRes.data);
    });
    return () => {
      cancelled = true;
    };
  }, [profile, schoolId]);

  const studentMap = new Map(students.map((s) => [s.id, s.full_name]));
  const classMap = new Map(classes.map((c) => [c.id, c.name]));
  const teacherMap = new Map(teachers.map((t) => [t.id, t.full_name]));
  const scheduleMap = new Map(schedules.map((sc) => [sc.id, sc]));

  const filtered = records.filter((rec) => {
    if (dateFrom && rec.attendance_date < dateFrom) return false;
    if (dateTo && rec.attendance_date > dateTo) return false;
    if (classFilter !== 'ALL' && rec.classroom_id !== classFilter) return false;
    if (statusFilter !== 'ALL' && rec.status !== statusFilter) return false;
    if (teacherFilter !== 'ALL') {
      const sc = rec.schedule_id ? scheduleMap.get(rec.schedule_id) : undefined;
      if (!sc || sc.teacher_id !== teacherFilter) return false;
    }
    return true;
  });

  const totals = {
    hadir: filtered.filter((r) => r.status === 'hadir').length,
    izin: filtered.filter((r) => r.status === 'izin').length,
    sakit: filtered.filter((r) => r.status === 'sakit').length,
    alpa: filtered.filter((r) => r.status === 'alpa').length,
  };
  const totalCount = filtered.length;
  const pct = totalCount > 0 ? Math.round((totals.hadir / totalCount) * 1000) / 10 : null;

  const handleExportCsv = () => {
    if (filtered.length === 0) return;
    const header = ['Tanggal', 'Siswa', 'Kelas', 'Mata Pelajaran', 'Guru', 'Status', 'Catatan', 'Waktu Catat'];
    const lines = filtered.map((r) => {
      const sc = r.schedule_id ? scheduleMap.get(r.schedule_id) : undefined;
      return [
        r.attendance_date,
        studentMap.get(r.student_id) ?? r.student_id,
        classMap.get(r.classroom_id) ?? r.classroom_id,
        sc?.subject_or_activity ?? '',
        sc ? teacherMap.get(sc.teacher_id) ?? '' : '',
        r.status,
        r.notes ?? '',
        r.recorded_at,
      ]
        .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
        .join(',');
    });
    const csv = [header.join(','), ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `riwayat-absensi-sihadir.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: 'Total Catatan', value: totalCount },
          { label: 'Hadir', value: totals.hadir },
          { label: 'Izin', value: totals.izin },
          { label: 'Sakit', value: totals.sakit },
          { label: 'Alpa', value: totals.alpa },
        ].map((item) => (
          <div key={item.label} className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl p-4">
            <p className="text-xs text-[#52615A]">{item.label}</p>
            <p className="mt-1 text-2xl font-semibold font-mono tabular-nums text-[#17231E]">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {isSuperAdmin && schoolsList.length > 0 && (
              <select
                value={schoolId}
                onChange={(e) => setSchoolId(e.target.value)}
                aria-label="Pilih sekolah"
                className="px-3 py-2 text-sm bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
              >
                {schoolsList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            )}
            <span className="text-xs font-medium text-[#0D5C46]">
              {pct !== null ? `Persentase hadir: ${pct}%` : 'Belum ada catatan terfilter'}
            </span>
          </div>
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0D5C46] border border-[#0D5C46]/35 hover:bg-[#E7F0EC]/60 disabled:opacity-50 rounded-lg cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Ekspor CSV
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            aria-label="Dari tanggal"
            className="px-3 py-2 text-sm font-mono bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            aria-label="Sampai tanggal"
            className="px-3 py-2 text-sm font-mono bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
          />
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            aria-label="Filter kelas"
            className="px-3 py-2 text-sm bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
          >
            <option value="ALL">Semua Kelas</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={teacherFilter}
            onChange={(e) => setTeacherFilter(e.target.value)}
            aria-label="Filter guru"
            className="px-3 py-2 text-sm bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
          >
            <option value="ALL">Semua Guru</option>
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.full_name}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter status"
            className="px-3 py-2 text-sm bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
          >
            <option value="ALL">Semua Status</option>
            <option value="hadir">Hadir</option>
            <option value="izin">Izin</option>
            <option value="sakit">Sakit</option>
            <option value="alpa">Alpa</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F2EFE7]/75 border-b border-[#E4DFD3] text-xs font-semibold text-[#52615A]">
                <th className="px-4 py-3.5 whitespace-nowrap">Tanggal</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Siswa</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Kelas</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Mata Pelajaran</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Guru</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Status</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Catatan</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Waktu Catat</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length > 0 ? (
                filtered.map((rec) => {
                  const sc = rec.schedule_id ? scheduleMap.get(rec.schedule_id) : undefined;
                  return (
                    <tr
                      key={rec.id}
                      className="border-b border-[#E4DFD3]/70 last:border-b-0 hover:bg-[#FAF8F3] text-sm"
                    >
                      <td className="px-4 py-3 font-mono text-xs text-[#52615A] whitespace-nowrap">
                        {rec.attendance_date}
                      </td>
                      <td className="px-4 py-3 font-medium text-[#17231E] whitespace-nowrap">
                        {studentMap.get(rec.student_id) ?? '—'}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#17231E] whitespace-nowrap">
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
                      <td className="px-4 py-3 text-xs text-[#52615A] max-w-[180px] truncate">
                        {rec.notes ?? '—'}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-[#78867F] whitespace-nowrap">
                        {formatIdDateTime(rec.recorded_at)}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={8} className="px-6 py-14 text-center">
                    <div className="max-w-sm mx-auto flex flex-col items-center">
                      <div className="w-11 h-11 rounded-full bg-[#F2EFE7] border border-[#E4DFD3] flex items-center justify-center text-[#0D5C46] mb-3">
                        <Inbox className="w-5 h-5" strokeWidth={1.6} />
                      </div>
                      <p className="text-sm font-semibold text-[#17231E]">
                        {loading ? 'Memuat riwayat...' : 'Belum ada riwayat absensi'}
                      </p>
                      <p className="mt-1 text-xs text-[#52615A]">
                        Catatan kehadiran siswa akan tampil otomatis sesuai hak akses dan filter pilihan Anda.
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

import type {
  AttendanceRecord,
  Classroom,
  School,
  Student,
  Teacher,
  TeacherAttendanceRecord,
} from '../types/database';

export type PeriodPreset = 'hari' | 'minggu' | 'bulan' | 'semester' | 'semua' | 'kustom';
export type TrendGranularity = 'harian' | 'mingguan' | 'bulanan';

export interface SummaryStats {
  hadir: number;
  izin: number;
  sakit: number;
  alpa: number;
  total: number;
  hadirPct: number | null;
  izinPct: number | null;
  sakitPct: number | null;
  alpaPct: number | null;
}

export interface TrendPoint {
  key: string;
  label: string;
  hadir: number;
  izin: number;
  sakit: number;
  alpa: number;
  total: number;
  rate: number | null;
}

export interface StudentRecapRow extends SummaryStats {
  studentId: string;
  nis: string;
  fullName: string;
  classId: string | null;
  className: string;
}

export interface ClassRecapRow extends SummaryStats {
  classId: string;
  className: string;
  gradeLevel: string;
  academicYear: string;
  studentCount: number;
}

export interface TeacherRecapRow {
  teacherId: string;
  nip: string;
  fullName: string;
  email: string;
  hadir: number;
  izin: number;
  sakit: number;
  tidakHadir: number;
  total: number;
  hadirPct: number | null;
}

export interface SchoolRecapRow extends SummaryStats {
  schoolId: string;
  schoolName: string;
  level: string;
  npsn: string;
  studentCount: number;
  teacherCount: number;
}

function roundOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

export function calcPct(part: number, total: number): number | null {
  if (total <= 0) return null;
  return roundOneDecimal((part / total) * 100);
}

export function formatPct(val: number | null): string {
  return val === null ? '—' : `${val.toFixed(1)}%`;
}

export function toIsoDateLocal(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getPeriodDateRange(
  preset: PeriodPreset,
  customFrom: string,
  customTo: string,
  now: Date = new Date()
): { from: string; to: string; label: string } {
  const todayStr = toIsoDateLocal(now);

  if (preset === 'hari') {
    return {
      from: todayStr,
      to: todayStr,
      label: `Hari Ini (${formatIdDate(todayStr)})`,
    };
  }

  if (preset === 'minggu') {
    const start = new Date(now);
    start.setDate(now.getDate() - 6);
    const from = toIsoDateLocal(start);
    return {
      from,
      to: todayStr,
      label: `7 Hari Terakhir (${formatIdDate(from)} – ${formatIdDate(todayStr)})`,
    };
  }

  if (preset === 'bulan') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    const from = toIsoDateLocal(start);
    const to = toIsoDateLocal(end);
    const monthLabel = new Intl.DateTimeFormat('id-ID', {
      month: 'long',
      year: 'numeric',
    }).format(now);
    return { from, to, label: `Bulan ${monthLabel}` };
  }

  if (preset === 'semester') {
    const isGenap = now.getMonth() < 6;
    const year = now.getFullYear();
    const from = isGenap ? `${year}-01-01` : `${year}-07-01`;
    const to = isGenap ? `${year}-06-30` : `${year}-12-31`;
    return {
      from,
      to,
      label: `Semester ${isGenap ? 'Genap' : 'Ganjil'} ${year}`,
    };
  }

  if (preset === 'kustom') {
    if (customFrom && customTo) {
      return {
        from: customFrom,
        to: customTo,
        label: `${formatIdDate(customFrom)} – ${formatIdDate(customTo)}`,
      };
    }
    if (customFrom) {
      return { from: customFrom, to: '', label: `Sejak ${formatIdDate(customFrom)}` };
    }
    if (customTo) {
      return { from: '', to: customTo, label: `Sampai ${formatIdDate(customTo)}` };
    }
    return { from: '', to: '', label: 'Semua Periode' };
  }

  return { from: '', to: '', label: 'Semua Periode' };
}

export function formatIdDate(isoDate: string): string {
  if (!isoDate) return '—';
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const dateObj = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(dateObj);
}

export function formatIdTime(isoTimestamp: string): string {
  if (!isoTimestamp) return '—';
  const d = new Date(isoTimestamp);
  if (Number.isNaN(d.getTime())) return isoTimestamp.slice(11, 16) || '—';
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
    .format(d)
    .replace('.', ':');
}

export function formatIdDateTime(isoTimestamp: string): string {
  if (!isoTimestamp) return '—';
  const d = new Date(isoTimestamp);
  if (Number.isNaN(d.getTime())) return isoTimestamp.slice(0, 16).replace('T', ' ');
  return `${toIsoDateLocal(d)} ${formatIdTime(isoTimestamp)}`;
}

/**
 * Deduplikasi catatan absensi siswa agar perhitungan tidak menghitung ganda
 * per (school_id, student_id, attendance_date, schedule_id).
 */
export function deduplicateStudentAttendance(records: AttendanceRecord[]): AttendanceRecord[] {
  const byKey = new Map<string, AttendanceRecord>();
  for (const rec of records) {
    const key = `${rec.school_id}|${rec.student_id}|${rec.attendance_date}|${rec.schedule_id ?? 'NONE'}`;
    const existing = byKey.get(key);
    if (!existing || rec.recorded_at > existing.recorded_at) {
      byKey.set(key, rec);
    }
  }
  return Array.from(byKey.values()).sort((a, b) => {
    const dCmp = b.attendance_date.localeCompare(a.attendance_date);
    return dCmp !== 0 ? dCmp : b.recorded_at.localeCompare(a.recorded_at);
  });
}

/**
 * Deduplikasi catatan absensi guru per (school_id, teacher_id, attendance_date).
 */
export function deduplicateTeacherAttendance(
  records: TeacherAttendanceRecord[]
): TeacherAttendanceRecord[] {
  const byKey = new Map<string, TeacherAttendanceRecord>();
  for (const rec of records) {
    const key = `${rec.school_id}|${rec.teacher_id}|${rec.attendance_date}`;
    const existing = byKey.get(key);
    if (!existing || rec.recorded_at > existing.recorded_at) {
      byKey.set(key, rec);
    }
  }
  return Array.from(byKey.values()).sort((a, b) => {
    const dCmp = b.attendance_date.localeCompare(a.attendance_date);
    return dCmp !== 0 ? dCmp : b.recorded_at.localeCompare(a.recorded_at);
  });
}

export function filterByDateRange<T extends { attendance_date: string }>(
  records: T[],
  from: string,
  to: string
): T[] {
  return records.filter((r) => {
    if (from && r.attendance_date < from) return false;
    if (to && r.attendance_date > to) return false;
    return true;
  });
}

export function buildSummaryStats(records: AttendanceRecord[]): SummaryStats {
  let hadir = 0;
  let izin = 0;
  let sakit = 0;
  let alpa = 0;
  for (const r of records) {
    if (r.status === 'hadir') hadir += 1;
    else if (r.status === 'izin') izin += 1;
    else if (r.status === 'sakit') sakit += 1;
    else if (r.status === 'alpa') alpa += 1;
  }
  const total = hadir + izin + sakit + alpa;
  return {
    hadir,
    izin,
    sakit,
    alpa,
    total,
    hadirPct: calcPct(hadir, total),
    izinPct: calcPct(izin, total),
    sakitPct: calcPct(sakit, total),
    alpaPct: calcPct(alpa, total),
  };
}

function getIsoWeekKey(isoDate: string): { key: string; label: string } {
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dayNum = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((dt.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  const wStr = String(weekNo).padStart(2, '0');
  return {
    key: `${dt.getUTCFullYear()}-W${wStr}`,
    label: `Mgg ${weekNo} (${dt.getUTCFullYear()})`,
  };
}

function getMonthKey(isoDate: string): { key: string; label: string } {
  const [y, m] = isoDate.slice(0, 10).split('-').map(Number);
  const dt = new Date(y, m - 1, 1);
  return {
    key: `${y}-${String(m).padStart(2, '0')}`,
    label: new Intl.DateTimeFormat('id-ID', { month: 'short', year: '2-digit' }).format(dt),
  };
}

export function buildTrendSeries(
  records: AttendanceRecord[],
  granularity: TrendGranularity
): TrendPoint[] {
  const buckets = new Map<string, TrendPoint>();

  for (const r of records) {
    let key: string;
    let label: string;
    if (granularity === 'harian') {
      key = r.attendance_date;
      const [, m, d] = r.attendance_date.split('-');
      label = `${d}/${m}`;
    } else if (granularity === 'mingguan') {
      const wk = getIsoWeekKey(r.attendance_date);
      key = wk.key;
      label = wk.label;
    } else {
      const mo = getMonthKey(r.attendance_date);
      key = mo.key;
      label = mo.label;
    }

    let point = buckets.get(key);
    if (!point) {
      point = { key, label, hadir: 0, izin: 0, sakit: 0, alpa: 0, total: 0, rate: null };
      buckets.set(key, point);
    }
    if (r.status === 'hadir') point.hadir += 1;
    else if (r.status === 'izin') point.izin += 1;
    else if (r.status === 'sakit') point.sakit += 1;
    else if (r.status === 'alpa') point.alpa += 1;
    point.total += 1;
  }

  const sorted = Array.from(buckets.values()).sort((a, b) => a.key.localeCompare(b.key));
  for (const p of sorted) {
    p.rate = calcPct(p.hadir, p.total);
  }
  return sorted;
}

export function buildStudentRecap(
  students: Student[],
  classes: Classroom[],
  records: AttendanceRecord[]
): StudentRecapRow[] {
  const classMap = new Map(classes.map((c) => [c.id, c.name]));
  const grouped = new Map<string, AttendanceRecord[]>();
  for (const r of records) {
    const arr = grouped.get(r.student_id) ?? [];
    arr.push(r);
    grouped.set(r.student_id, arr);
  }

  return students
    .map((s) => {
      const stats = buildSummaryStats(grouped.get(s.id) ?? []);
      return {
        studentId: s.id,
        nis: s.nis_nisn,
        fullName: s.full_name,
        classId: s.classroom_id,
        className: s.classroom_id ? classMap.get(s.classroom_id) ?? '—' : 'Belum ditentukan',
        ...stats,
      };
    })
    .sort((a, b) => a.fullName.localeCompare(b.fullName));
}

export function buildClassRecap(
  classes: Classroom[],
  students: Student[],
  records: AttendanceRecord[]
): ClassRecapRow[] {
  const studentCounts = new Map<string, number>();
  for (const s of students) {
    if (s.classroom_id) {
      studentCounts.set(s.classroom_id, (studentCounts.get(s.classroom_id) ?? 0) + 1);
    }
  }

  const grouped = new Map<string, AttendanceRecord[]>();
  for (const r of records) {
    const arr = grouped.get(r.classroom_id) ?? [];
    arr.push(r);
    grouped.set(r.classroom_id, arr);
  }

  return classes
    .map((c) => {
      const stats = buildSummaryStats(grouped.get(c.id) ?? []);
      return {
        classId: c.id,
        className: c.name,
        gradeLevel: c.grade_level,
        academicYear: c.academic_year,
        studentCount: studentCounts.get(c.id) ?? 0,
        ...stats,
      };
    })
    .sort((a, b) => a.className.localeCompare(b.className));
}

export function buildTeacherRecap(
  teachers: Teacher[],
  records: TeacherAttendanceRecord[]
): TeacherRecapRow[] {
  const grouped = new Map<string, TeacherAttendanceRecord[]>();
  for (const r of records) {
    const arr = grouped.get(r.teacher_id) ?? [];
    arr.push(r);
    grouped.set(r.teacher_id, arr);
  }

  return teachers
    .map((t) => {
      const rows = grouped.get(t.id) ?? [];
      let hadir = 0;
      let izin = 0;
      let sakit = 0;
      let tidakHadir = 0;
      for (const r of rows) {
        if (r.status === 'hadir') hadir += 1;
        else if (r.status === 'izin') izin += 1;
        else if (r.status === 'sakit') sakit += 1;
        else if (r.status === 'tidak_hadir') tidakHadir += 1;
      }
      const total = hadir + izin + sakit + tidakHadir;
      return {
        teacherId: t.id,
        nip: t.nip_nuptk ?? '—',
        fullName: t.full_name,
        email: t.email,
        hadir,
        izin,
        sakit,
        tidakHadir,
        total,
        hadirPct: calcPct(hadir, total),
      };
    })
    .sort((a, b) => a.fullName.localeCompare(b.fullName));
}

export function buildSchoolRecap(
  schools: School[],
  students: Student[],
  teachers: Teacher[],
  records: AttendanceRecord[]
): SchoolRecapRow[] {
  const studentCounts = new Map<string, number>();
  for (const s of students) {
    studentCounts.set(s.school_id, (studentCounts.get(s.school_id) ?? 0) + 1);
  }
  const teacherCounts = new Map<string, number>();
  for (const t of teachers) {
    teacherCounts.set(t.school_id, (teacherCounts.get(t.school_id) ?? 0) + 1);
  }
  const grouped = new Map<string, AttendanceRecord[]>();
  for (const r of records) {
    const arr = grouped.get(r.school_id) ?? [];
    arr.push(r);
    grouped.set(r.school_id, arr);
  }

  return schools
    .map((sc) => {
      const stats = buildSummaryStats(grouped.get(sc.id) ?? []);
      return {
        schoolId: sc.id,
        schoolName: sc.name,
        level: sc.level,
        npsn: sc.npsn ?? '—',
        studentCount: studentCounts.get(sc.id) ?? 0,
        teacherCount: teacherCounts.get(sc.id) ?? 0,
        ...stats,
      };
    })
    .sort((a, b) => a.schoolName.localeCompare(b.schoolName));
}

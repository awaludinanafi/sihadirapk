import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import type {
  AttendanceRecord,
  AttendanceStatus,
  Classroom,
  DashboardCounts,
  RecentActivityItem,
  School,
  SchoolLevel,
  ServiceResult,
  Student,
  SubjectSchedule,
  Teacher,
  UserRole,
} from '../types/database';

const rawSupabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const supabaseUrl = rawSupabaseUrl
  .replace(/\/rest\/v1\/?$/i, '')
  .replace(/\/+$/, '');
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

/**
 * Bernilai true hanya apabila VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY
 * telah dikonfigurasi secara valid pada environment.
 */
export const isSupabaseConfigured: boolean = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    supabaseUrl.startsWith('http') &&
    !supabaseUrl.includes('MY_SUPABASE')
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export const SUPABASE_SCHEMA_MISSING_MESSAGE =
  'Koneksi ke Supabase berhasil, namun tabel atau fungsi database belum dibuat. Jalankan seluruh isi file supabase/schema.sql pada SQL Editor di dashboard Supabase Anda, lalu klik Run.';

export function formatSupabaseError(message: string): string {
  const lower = message.toLowerCase();
  if (
    message.includes('PGRST205') ||
    message.includes('PGRST202') ||
    message.includes('Could not find the table') ||
    message.includes('Could not find the function')
  ) {
    return SUPABASE_SCHEMA_MISSING_MESSAGE;
  }
  if (message.includes('PGRST204') || lower.includes('column') && lower.includes('schema cache')) {
    return 'Kolom tambahan manajemen data sekolah belum tersedia pada database. Jalankan isi file supabase/school_management_migration.sql di Supabase SQL Editor (mode Database), lalu ulangi.';
  }
  if (lower.includes('invalid login credentials')) {
    return 'Email atau password salah, atau akun belum terdaftar.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Email akun ini belum dikonfirmasi. Buka tautan verifikasi di kotak masuk email Anda atau nonaktifkan opsi Confirm email di pengaturan Supabase Auth.';
  }
  if (lower.includes('already registered') || lower.includes('user already exists')) {
    return 'Email ini sudah terdaftar. Gunakan email lain atau masuk melalui halaman Login.';
  }
  if (lower.includes('schools_npsn_key') || (lower.includes('duplicate key') && lower.includes('npsn'))) {
    return 'NPSN ini sudah terdaftar pada sekolah lain. Periksa kembali nomor NPSN atau kosongkan jika opsional.';
  }
  if (lower.includes('schools_admin_email_key')) {
    return 'Email admin ini sudah terhubung ke sekolah lain. Silakan masuk melalui halaman Login.';
  }
  if (lower.includes('teachers_school_id_email_key')) {
    return 'Email guru ini sudah terdaftar pada sekolah Anda.';
  }
  if (lower.includes('classrooms_school_id_name_academic_year_key')) {
    return 'Kelas dengan nama dan tahun ajaran yang sama sudah ada.';
  }
  if (lower.includes('students_school_id_nis_nisn_key')) {
    return 'NIS siswa ini sudah terdaftar pada sekolah Anda.';
  }
  if (lower.includes('students_nisn_check')) {
    return 'Format NISN harus terdiri dari 10 digit angka (atau kosongkan jika opsional).';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Terlalu banyak percobaan dalam waktu singkat. Tunggu beberapa saat lalu coba kembali.';
  }
  if (lower.includes('permission denied') || message.includes('42501')) {
    return 'Akses ditolak oleh kebijakan keamanan database. Pastikan Anda sudah masuk dengan peran yang sesuai.';
  }
  return message;
}

export const SUPABASE_UNCONNECTED_MESSAGE =
  'Backend database belum terhubung pada lingkungan ini. Hubungkan kredensial Supabase (VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY) untuk mengaktifkan penyimpanan dan autentikasi nyata.';

export interface SupabaseTableInfo {
  name: string;
  purpose: string;
  tenantScoped: boolean;
}

export const PLANNED_SUPABASE_TABLES: SupabaseTableInfo[] = [
  {
    name: 'schools',
    purpose: 'ID, nama, NPSN (opsional), NPYP (opsional), alamat, penanggung jawab, email admin, status akun, tanggal daftar.',
    tenantScoped: false,
  },
  {
    name: 'profiles',
    purpose: 'Akun pengguna terhubung Auth dengan peran akses dan proteksi anti-eskalasi role.',
    tenantScoped: true,
  },
  {
    name: 'teachers',
    purpose: 'Data guru, NIP/NUPTK (opsional), email, nomor telepon, dan status aktif.',
    tenantScoped: true,
  },
  {
    name: 'classrooms',
    purpose: 'Rombongan belajar, tingkat kelas, dan tahun ajaran.',
    tenantScoped: true,
  },
  {
    name: 'students',
    purpose: 'Data siswa, NIS/NISN, jenis kelamin, relasi kelas, dan status aktif.',
    tenantScoped: true,
  },
  {
    name: 'schedules',
    purpose: 'Jadwal pelajaran/kegiatan per hari, jam mulai-selesai, kelas, dan guru pengampu.',
    tenantScoped: true,
  },
  {
    name: 'attendance_records',
    purpose: 'Catatan absensi Hadir/Izin/Sakit/Alpa, keterangan, pencatat, dan waktu pencatatan.',
    tenantScoped: true,
  },
];

export const ROLE_META: Record<
  UserRole,
  {
    label: string;
    shortLabel: string;
    summary: string;
    responsibilities: string[];
  }
> = {
  super_admin: {
    label: 'Super Admin',
    shortLabel: 'Platform',
    summary: 'Mengelola dan memantau seluruh sekolah dan madrasah yang terdaftar dalam SIHADIR.',
    responsibilities: [
      'Pantau jumlah sekolah terdaftar serta total guru dan siswa lintas lembaga',
      'Tinjau statistik kehadiran antar sekolah secara terpusat',
      'Verifikasi NPSN, NPYP (bila ada), serta status akun sekolah',
      'Kelola akses administrator utama tiap institusi dengan isolasi RLS',
    ],
  },
  school_admin: {
    label: 'Admin Sekolah',
    shortLabel: 'Tata Usaha',
    summary: 'Mengelola data sekolah, guru, kelas, siswa, jadwal, dan absensi di sekolahnya sendiri.',
    responsibilities: [
      'Pantau jumlah guru, siswa, kelas, rekap, dan persentase kehadiran',
      'Kelola data guru (NIP/NUPTK opsional), kelas, dan siswa (NIS/NISN)',
      'Susun jadwal pelajaran harian serta pantau aktivitas absensi terbaru',
      'Perbarui identitas lembaga, NPSN, NPYP opsional, dan jam masuk',
    ],
  },
  teacher: {
    label: 'Guru',
    shortLabel: 'Pendidik',
    summary: 'Melihat jadwal mengajar dan mengelola kehadiran siswa sesuai kelas yang menjadi tanggung jawab.',
    responsibilities: [
      'Lihat identitas guru, jadwal mengajar, dan kelas yang ditugaskan',
      'Akses daftar siswa pada kelas atau jadwal yang diampu',
      'Catat kehadiran Hadir, Izin, Sakit, atau Alpa beserta keterangan',
      'Tinjau riwayat kehadiran kelas dengan pencatatan waktu otomatis',
    ],
  },
  student: {
    label: 'Siswa',
    shortLabel: 'Peserta Didik',
    summary: 'Memberikan transparansi catatan kehadiran pribadi dan jadwal pelajaran aktif.',
    responsibilities: [
      'Pantau ringkasan kehadiran pribadi secara langsung',
      'Lihat riwayat presensi harian per mata pelajaran',
      'Cek jadwal pelajaran harian dari perangkat mana saja',
      'Ajukan permohonan izin atau surat sakit ke wali kelas',
    ],
  },
};

export async function getCurrentSession(): Promise<Session | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session ?? null;
}

export async function signOutSupabase(): Promise<void> {
  if (!supabase) return;
  await supabase.auth.signOut();
}

export async function signInWithSupabase(
  email: string,
  password: string
): Promise<ServiceResult<{ userId: string }>> {
  if (!supabase) {
    return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  }

  const normalizedEmail = email.trim().toLowerCase();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: normalizedEmail,
    password,
  });
  if (error) {
    return { connected: true, data: null, error: formatSupabaseError(error.message) };
  }

  return {
    connected: true,
    data: data.user ? { userId: data.user.id } : null,
    error: null,
  };
}

export async function requestPasswordReset(email: string): Promise<ServiceResult<boolean>> {
  if (!supabase) {
    return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  }

  const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
    redirectTo: `${window.location.origin}/#/lupa-password`,
  });
  if (error) {
    return { connected: true, data: null, error: formatSupabaseError(error.message) };
  }
  return { connected: true, data: true, error: null };
}

export async function updateUserPassword(newPassword: string): Promise<ServiceResult<boolean>> {
  if (!supabase) {
    return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  }
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) {
    return { connected: true, data: null, error: formatSupabaseError(error.message) };
  }
  return { connected: true, data: true, error: null };
}

export async function registerSchoolAccount(payload: {
  schoolName: string;
  npsn?: string | null;
  npyp?: string | null;
  level: SchoolLevel;
  address: string;
  adminName: string;
  email: string;
  password: string;
}): Promise<ServiceResult<{ userId: string; schoolId?: string; hasSession: boolean }>> {
  if (!supabase) {
    return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  }

  const normalizedEmail = payload.email.trim().toLowerCase();
  const normalizedNpsn = payload.npsn?.trim() || null;
  const normalizedNpyp = payload.npyp?.trim() || null;

  const { data, error } = await supabase.auth.signUp({
    email: normalizedEmail,
    password: payload.password,
    options: {
      data: {
        full_name: payload.adminName.trim(),
        pending_school_name: payload.schoolName.trim(),
        pending_npsn: normalizedNpsn,
        pending_npyp: normalizedNpyp,
        pending_school_level: payload.level,
        pending_address: payload.address.trim(),
      },
    },
  });

  if (error) {
    return { connected: true, data: null, error: formatSupabaseError(error.message) };
  }

  // Supabase mengembalikan identities kosong jika email sudah terdaftar saat Confirm Email aktif
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    return {
      connected: true,
      data: null,
      error: 'Email ini sudah terdaftar. Gunakan email lain atau masuk melalui halaman Login.',
    };
  }

  let schoolId: string | undefined;
  const hasSession = Boolean(data.session);
  if (data.session) {
    const rpcRes = await supabase.rpc('register_school_onboarding', {
      p_school_name: payload.schoolName.trim(),
      p_npsn: normalizedNpsn,
      p_npyp: normalizedNpyp,
      p_level: payload.level,
      p_address: payload.address.trim(),
      p_contact_name: payload.adminName.trim(),
    });
    if (rpcRes.error) {
      if (rpcRes.error.code === '23505' || rpcRes.error.code === '23514') {
        await supabase.auth.signOut();
      }
      return { connected: true, data: null, error: formatSupabaseError(rpcRes.error.message) };
    }
    schoolId = rpcRes.data as string;
  }

  return {
    connected: true,
    data: data.user ? { userId: data.user.id, schoolId, hasSession } : null,
    error: null,
  };
}

export async function fetchSchools(): Promise<ServiceResult<School[]>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { data, error } = await supabase
    .from('schools')
    .select('*')
    .order('registered_at', { ascending: false });
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return { connected: true, data: data as School[], error: null };
}

export async function fetchSchoolById(schoolId: string): Promise<ServiceResult<School>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { data, error } = await supabase
    .from('schools')
    .select('*')
    .eq('id', schoolId)
    .maybeSingle();
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return { connected: true, data: (data as School | null) ?? null, error: null };
}

export async function fetchTeachers(schoolId: string): Promise<ServiceResult<Teacher[]>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { data, error } = await supabase
    .from('teachers')
    .select('*')
    .eq('school_id', schoolId)
    .order('full_name', { ascending: true });
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return { connected: true, data: data as Teacher[], error: null };
}

export async function createTeacher(
  input: Omit<Teacher, 'id' | 'created_at' | 'profile_id'>
): Promise<ServiceResult<Teacher>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { data, error } = await supabase.from('teachers').insert(input).select().single();
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return { connected: true, data: data as Teacher, error: null };
}

export async function updateTeacher(
  teacherId: string,
  input: Partial<
    Pick<
      Teacher,
      | 'nip_nuptk'
      | 'full_name'
      | 'email'
      | 'phone'
      | 'subject_specialty'
      | 'gender'
      | 'employment_status'
      | 'is_active'
    >
  >
): Promise<ServiceResult<Teacher>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { data, error } = await supabase
    .from('teachers')
    .update(input)
    .eq('id', teacherId)
    .select()
    .single();
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return { connected: true, data: data as Teacher, error: null };
}

export async function deleteTeacher(teacherId: string): Promise<ServiceResult<boolean>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { error } = await supabase.from('teachers').delete().eq('id', teacherId);
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return { connected: true, data: true, error: null };
}

export async function fetchClassrooms(schoolId: string): Promise<ServiceResult<Classroom[]>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { data, error } = await supabase
    .from('classrooms')
    .select('*')
    .eq('school_id', schoolId)
    .order('name', { ascending: true });
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return { connected: true, data: data as Classroom[], error: null };
}

export async function createClassroom(
  input: Omit<Classroom, 'id' | 'created_at'>
): Promise<ServiceResult<Classroom>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { data, error } = await supabase.from('classrooms').insert(input).select().single();
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return { connected: true, data: data as Classroom, error: null };
}

export async function updateClassroom(
  classroomId: string,
  input: Partial<Pick<Classroom, 'name' | 'grade_level' | 'homeroom_teacher_id' | 'academic_year' | 'capacity'>>
): Promise<ServiceResult<Classroom>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { data, error } = await supabase
    .from('classrooms')
    .update(input)
    .eq('id', classroomId)
    .select()
    .single();
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return { connected: true, data: data as Classroom, error: null };
}

export async function deleteClassroom(classroomId: string): Promise<ServiceResult<boolean>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { error } = await supabase.from('classrooms').delete().eq('id', classroomId);
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return { connected: true, data: true, error: null };
}

export async function fetchStudents(schoolId: string): Promise<ServiceResult<Student[]>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { data, error } = await supabase
    .from('students')
    .select('*')
    .eq('school_id', schoolId)
    .order('full_name', { ascending: true });
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return { connected: true, data: data as Student[], error: null };
}

export async function createStudent(
  input: Omit<Student, 'id' | 'created_at' | 'profile_id'>
): Promise<ServiceResult<Student>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { data, error } = await supabase.from('students').insert(input).select().single();
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return { connected: true, data: data as Student, error: null };
}

export async function updateStudent(
  studentId: string,
  input: Partial<
    Pick<
      Student,
      | 'classroom_id'
      | 'nis_nisn'
      | 'nisn'
      | 'full_name'
      | 'gender'
      | 'birth_date'
      | 'address'
      | 'guardian_name'
      | 'guardian_phone'
      | 'is_active'
    >
  >
): Promise<ServiceResult<Student>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { data, error } = await supabase
    .from('students')
    .update(input)
    .eq('id', studentId)
    .select()
    .single();
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return { connected: true, data: data as Student, error: null };
}

export async function deleteStudent(studentId: string): Promise<ServiceResult<boolean>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { error } = await supabase.from('students').delete().eq('id', studentId);
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return { connected: true, data: true, error: null };
}

export async function fetchSchedules(schoolId: string): Promise<ServiceResult<SubjectSchedule[]>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { data, error } = await supabase
    .from('schedules')
    .select('*')
    .eq('school_id', schoolId)
    .order('day_of_week', { ascending: true })
    .order('start_time', { ascending: true });
  if (error) return { connected: true, data: null, error: error.message };
  return { connected: true, data: data as SubjectSchedule[], error: null };
}

export async function createSchedule(
  input: Omit<SubjectSchedule, 'id' | 'created_at'>
): Promise<ServiceResult<SubjectSchedule>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { data, error } = await supabase.from('schedules').insert(input).select().single();
  if (error) return { connected: true, data: null, error: error.message };
  return { connected: true, data: data as SubjectSchedule, error: null };
}

export async function fetchAttendanceRecords(
  schoolId: string
): Promise<ServiceResult<AttendanceRecord[]>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { data, error } = await supabase
    .from('attendance_records')
    .select('*')
    .eq('school_id', schoolId)
    .order('recorded_at', { ascending: false });
  if (error) return { connected: true, data: null, error: error.message };
  return { connected: true, data: data as AttendanceRecord[], error: null };
}

export async function recordAttendance(
  input: Omit<AttendanceRecord, 'id' | 'recorded_at'>
): Promise<ServiceResult<AttendanceRecord>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { data, error } = await supabase
    .from('attendance_records')
    .upsert(input, { onConflict: 'school_id,student_id,attendance_date,schedule_id' })
    .select()
    .single();
  if (error) return { connected: true, data: null, error: error.message };
  return { connected: true, data: data as AttendanceRecord, error: null };
}

export async function fetchDashboardCounts(
  schoolId: string | null
): Promise<ServiceResult<DashboardCounts>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };

  const schoolsQ = supabase.from('schools').select('id', { count: 'exact', head: true });
  const teachersQ = schoolId
    ? supabase.from('teachers').select('id', { count: 'exact', head: true }).eq('school_id', schoolId)
    : supabase.from('teachers').select('id', { count: 'exact', head: true });
  const studentsQ = schoolId
    ? supabase.from('students').select('id', { count: 'exact', head: true }).eq('school_id', schoolId)
    : supabase.from('students').select('id', { count: 'exact', head: true });
  const classesQ = schoolId
    ? supabase.from('classrooms').select('id', { count: 'exact', head: true }).eq('school_id', schoolId)
    : supabase.from('classrooms').select('id', { count: 'exact', head: true });
  const attendanceQ = schoolId
    ? supabase.from('attendance_records').select('status').eq('school_id', schoolId)
    : supabase.from('attendance_records').select('status');

  const [sRes, tRes, stRes, cRes, aRes] = await Promise.all([
    schoolsQ,
    teachersQ,
    studentsQ,
    classesQ,
    attendanceQ,
  ]);

  const error = sRes.error || tRes.error || stRes.error || cRes.error || aRes.error;
  if (error) return { connected: true, data: null, error: error.message };

  const breakdown: Record<AttendanceStatus, number> = { hadir: 0, izin: 0, sakit: 0, alpa: 0 };
  for (const row of (aRes.data ?? []) as { status: AttendanceStatus }[]) {
    if (row.status in breakdown) breakdown[row.status] += 1;
  }
  const total = breakdown.hadir + breakdown.izin + breakdown.sakit + breakdown.alpa;
  const attendanceRate = total > 0 ? Math.round((breakdown.hadir / total) * 1000) / 10 : null;

  return {
    connected: true,
    data: {
      schoolsCount: sRes.count ?? 0,
      teachersCount: tRes.count ?? 0,
      studentsCount: stRes.count ?? 0,
      classroomsCount: cRes.count ?? 0,
      attendanceBreakdown: breakdown,
      attendanceRate,
    },
    error: null,
  };
}

export async function fetchUserProfile(
  userId: string
): Promise<ServiceResult<import('../types/database').Profile>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return { connected: true, data: (data as import('../types/database').Profile | null) ?? null, error: null };
}

export async function fetchProfiles(): Promise<
  ServiceResult<import('../types/database').Profile[]>
> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) return { connected: true, data: null, error: error.message };
  return { connected: true, data: data as import('../types/database').Profile[], error: null };
}

export async function updateSchoolSettings(
  schoolId: string,
  payload: Partial<
    Pick<
      School,
      | 'name'
      | 'level'
      | 'npsn'
      | 'npyp'
      | 'address'
      | 'contact_name'
      | 'academic_year'
      | 'check_in_start'
      | 'late_threshold'
    >
  >
): Promise<ServiceResult<School>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { data, error } = await supabase
    .from('schools')
    .update({ ...payload, updated_at: new Date().toISOString() })
    .eq('id', schoolId)
    .select()
    .single();
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return { connected: true, data: data as School, error: null };
}

export async function fetchRecentActivities(
  schoolId: string | null
): Promise<ServiceResult<RecentActivityItem[]>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };

  const schoolsQ = schoolId
    ? supabase.from('schools').select('id,name,updated_at').eq('id', schoolId).limit(3)
    : supabase.from('schools').select('id,name,updated_at').order('updated_at', { ascending: false }).limit(5);
  const teachersQ = schoolId
    ? supabase.from('teachers').select('id,full_name,created_at').eq('school_id', schoolId).order('created_at', { ascending: false }).limit(5)
    : supabase.from('teachers').select('id,full_name,created_at').order('created_at', { ascending: false }).limit(5);
  const classesQ = schoolId
    ? supabase.from('classrooms').select('id,name,academic_year,created_at').eq('school_id', schoolId).order('created_at', { ascending: false }).limit(5)
    : supabase.from('classrooms').select('id,name,academic_year,created_at').order('created_at', { ascending: false }).limit(5);
  const studentsQ = schoolId
    ? supabase.from('students').select('id,full_name,created_at').eq('school_id', schoolId).order('created_at', { ascending: false }).limit(5)
    : supabase.from('students').select('id,full_name,created_at').order('created_at', { ascending: false }).limit(5);
  const attendanceQ = schoolId
    ? supabase.from('attendance_records').select('id,status,notes,recorded_at').eq('school_id', schoolId).order('recorded_at', { ascending: false }).limit(5)
    : supabase.from('attendance_records').select('id,status,notes,recorded_at').order('recorded_at', { ascending: false }).limit(5);

  const [sRes, tRes, cRes, stRes, aRes] = await Promise.all([
    schoolsQ,
    teachersQ,
    classesQ,
    studentsQ,
    attendanceQ,
  ]);

  const items: RecentActivityItem[] = [];
  for (const s of (sRes.data ?? []) as { id: string; name: string; updated_at: string }[]) {
    items.push({
      id: `school-${s.id}`,
      category: 'sekolah',
      title: 'Profil sekolah diperbarui',
      subtitle: s.name,
      timestamp: s.updated_at,
    });
  }
  for (const t of (tRes.data ?? []) as { id: string; full_name: string; created_at: string }[]) {
    items.push({
      id: `teacher-${t.id}`,
      category: 'guru',
      title: 'Guru ditambahkan',
      subtitle: t.full_name,
      timestamp: t.created_at,
    });
  }
  for (const c of (cRes.data ?? []) as { id: string; name: string; academic_year: string; created_at: string }[]) {
    items.push({
      id: `class-${c.id}`,
      category: 'kelas',
      title: 'Kelas ditambahkan',
      subtitle: `${c.name} · ${c.academic_year}`,
      timestamp: c.created_at,
    });
  }
  for (const st of (stRes.data ?? []) as { id: string; full_name: string; created_at: string }[]) {
    items.push({
      id: `student-${st.id}`,
      category: 'siswa',
      title: 'Siswa ditambahkan',
      subtitle: st.full_name,
      timestamp: st.created_at,
    });
  }
  for (const a of (aRes.data ?? []) as { id: string; status: string; notes: string | null; recorded_at: string }[]) {
    items.push({
      id: `att-${a.id}`,
      category: 'absensi',
      title: `Presensi: ${a.status}`,
      subtitle: a.notes || 'Catatan kehadiran',
      timestamp: a.recorded_at,
    });
  }

  items.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  return { connected: true, data: items.slice(0, 8), error: null };
}

export async function toggleTeacherActive(
  teacherId: string,
  isActive: boolean
): Promise<ServiceResult<Teacher>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { data, error } = await supabase
    .from('teachers')
    .update({ is_active: isActive })
    .eq('id', teacherId)
    .select()
    .single();
  if (error) return { connected: true, data: null, error: error.message };
  return { connected: true, data: data as Teacher, error: null };
}

export async function toggleStudentActive(
  studentId: string,
  isActive: boolean
): Promise<ServiceResult<Student>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { data, error } = await supabase
    .from('students')
    .update({ is_active: isActive })
    .eq('id', studentId)
    .select()
    .single();
  if (error) return { connected: true, data: null, error: error.message };
  return { connected: true, data: data as Student, error: null };
}


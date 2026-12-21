import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import type {
  AcademicYearRecord,
  AccountInviteMeta,
  ActivatedAccountResult,
  AnnouncementAudience,
  AnnouncementRecord,
  AnnouncementStatus,
  AttendanceRecord,
  AttendanceStatus,
  Classroom,
  CreatedAccountInvite,
  DashboardCounts,
  RecentActivityItem,
  School,
  SchoolLevel,
  SemesterRecord,
  ServiceResult,
  Student,
  SubjectSchedule,
  Teacher,
  TeacherAttendanceRecord,
  TeacherAttendanceStatus,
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
  if (message.includes('teacher_attendance_records') && message.includes('PGRST205')) {
    return 'Tabel absensi guru (teacher_attendance_records) belum dibuat. Jalankan isi file supabase/attendance_migration.sql di Supabase SQL Editor (mode Database), lalu ulangi.';
  }
  if (
    (message.includes('create_member_invite') ||
      message.includes('list_school_invites') ||
      message.includes('revoke_member_invite') ||
      message.includes('activate_member_account')) &&
    (message.includes('PGRST202') || message.includes('Could not find the function'))
  ) {
    return 'Fitur kode aktivasi akun Guru & Siswa belum diaktifkan pada database. Jalankan isi file supabase/account_invites_migration.sql di Supabase SQL Editor (mode Database), lalu ulangi.';
  }
  if (
    (message.includes('academic_years') ||
      message.includes('semesters') ||
      message.includes('announcements') ||
      message.includes('announcement_reads') ||
      message.includes('set_active_academic_year') ||
      message.includes('set_active_semester') ||
      message.includes('set_account_active_status')) &&
    (message.includes('PGRST205') || message.includes('PGRST202') || message.includes('Could not find'))
  ) {
    return 'Tabel pengaturan sistem, tahun ajaran, semester, atau pengumuman belum diaktifkan di database (menunggu pembaruan SQL akhir: supabase/system_settings_migration.sql).';
  }
  if (
    message.includes('PGRST205') ||
    message.includes('PGRST202') ||
    message.includes('Could not find the table') ||
    message.includes('Could not find the function')
  ) {
    return SUPABASE_SCHEMA_MISSING_MESSAGE;
  }
  if (message.includes('PGRST204') || (lower.includes('column') && lower.includes('schema cache'))) {
    return 'Kolom tambahan database belum tersedia. Jalankan migrasi SQL terkait di Panduan Supabase (mode Database), lalu ulangi.';
  }
  if (lower.includes('jadwal bentrok') || lower.includes('jam selesai harus lebih besar')) {
    return message;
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
      | 'email'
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
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return { connected: true, data: data as SubjectSchedule[], error: null };
}

export async function createSchedule(
  input: Omit<SubjectSchedule, 'id' | 'created_at'>
): Promise<ServiceResult<SubjectSchedule>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { data, error } = await supabase.from('schedules').insert(input).select().single();
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return { connected: true, data: data as SubjectSchedule, error: null };
}

export async function updateSchedule(
  scheduleId: string,
  input: Partial<
    Pick<
      SubjectSchedule,
      'classroom_id' | 'teacher_id' | 'day_of_week' | 'start_time' | 'end_time' | 'subject_or_activity' | 'room_label'
    >
  >
): Promise<ServiceResult<SubjectSchedule>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { data, error } = await supabase
    .from('schedules')
    .update(input)
    .eq('id', scheduleId)
    .select()
    .single();
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return { connected: true, data: data as SubjectSchedule, error: null };
}

export async function deleteSchedule(scheduleId: string): Promise<ServiceResult<boolean>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { error } = await supabase.from('schedules').delete().eq('id', scheduleId);
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return { connected: true, data: true, error: null };
}

export async function fetchAttendanceRecords(
  schoolId: string
): Promise<ServiceResult<AttendanceRecord[]>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { data, error } = await supabase
    .from('attendance_records')
    .select('*')
    .eq('school_id', schoolId)
    .order('attendance_date', { ascending: false })
    .order('recorded_at', { ascending: false });
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return { connected: true, data: data as AttendanceRecord[], error: null };
}

export async function recordAttendance(
  input: Omit<AttendanceRecord, 'id' | 'recorded_at'>
): Promise<ServiceResult<AttendanceRecord>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const nowIso = new Date().toISOString();

  if (input.schedule_id === null) {
    const existingRes = await supabase
      .from('attendance_records')
      .select('id')
      .eq('school_id', input.school_id)
      .eq('student_id', input.student_id)
      .eq('attendance_date', input.attendance_date)
      .is('schedule_id', null)
      .maybeSingle();

    if (existingRes.error) {
      return { connected: true, data: null, error: formatSupabaseError(existingRes.error.message) };
    }
    if (existingRes.data?.id) {
      const { data, error } = await supabase
        .from('attendance_records')
        .update({
          classroom_id: input.classroom_id,
          status: input.status,
          notes: input.notes,
          recorded_by: input.recorded_by,
          recorded_at: nowIso,
        })
        .eq('id', existingRes.data.id)
        .select()
        .single();
      if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
      return { connected: true, data: data as AttendanceRecord, error: null };
    }
    const { data, error } = await supabase
      .from('attendance_records')
      .insert({ ...input, recorded_at: nowIso })
      .select()
      .single();
    if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
    return { connected: true, data: data as AttendanceRecord, error: null };
  }

  const { data, error } = await supabase
    .from('attendance_records')
    .upsert({ ...input, recorded_at: nowIso }, { onConflict: 'school_id,student_id,attendance_date,schedule_id' })
    .select()
    .single();
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return { connected: true, data: data as AttendanceRecord, error: null };
}

export async function upsertAttendanceBatch(
  rows: Omit<AttendanceRecord, 'id' | 'recorded_at'>[]
): Promise<ServiceResult<AttendanceRecord[]>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  if (rows.length === 0) return { connected: true, data: [], error: null };
  const nowIso = new Date().toISOString();

  const withSchedule = rows.filter((r) => r.schedule_id !== null);
  const withoutSchedule = rows.filter((r) => r.schedule_id === null);
  const results: AttendanceRecord[] = [];

  if (withSchedule.length > 0) {
    const payload = withSchedule.map((r) => ({ ...r, recorded_at: nowIso }));
    const { data, error } = await supabase
      .from('attendance_records')
      .upsert(payload, { onConflict: 'school_id,student_id,attendance_date,schedule_id' })
      .select();
    if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
    results.push(...((data as AttendanceRecord[]) ?? []));
  }

  // Untuk baris tanpa jadwal (schedule_id IS NULL), hindari duplikasi karena ON CONFLICT PostgreSQL mengabaikan NULL
  for (const row of withoutSchedule) {
    const res = await recordAttendance(row);
    if (res.error) return { connected: true, data: null, error: res.error };
    if (res.data) results.push(res.data);
  }

  return { connected: true, data: results, error: null };
}

export async function fetchTeacherAttendanceRecords(
  schoolId: string
): Promise<ServiceResult<TeacherAttendanceRecord[]>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { data, error } = await supabase
    .from('teacher_attendance_records')
    .select('*')
    .eq('school_id', schoolId)
    .order('attendance_date', { ascending: false })
    .order('recorded_at', { ascending: false });
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return { connected: true, data: data as TeacherAttendanceRecord[], error: null };
}

export async function upsertTeacherAttendance(input: {
  school_id: string;
  teacher_id: string;
  attendance_date: string;
  status: TeacherAttendanceStatus;
  notes: string | null;
  recorded_by: string | null;
}): Promise<ServiceResult<TeacherAttendanceRecord>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { data, error } = await supabase
    .from('teacher_attendance_records')
    .upsert(
      { ...input, recorded_at: new Date().toISOString() },
      { onConflict: 'school_id,teacher_id,attendance_date' }
    )
    .select()
    .single();
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return { connected: true, data: data as TeacherAttendanceRecord, error: null };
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
      | 'active_semester'
      | 'phone'
      | 'email'
      | 'logo_url'
      | 'principal_name'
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

export async function listSchoolInvites(
  schoolId: string
): Promise<ServiceResult<AccountInviteMeta[]>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { data, error } = await supabase.rpc('list_school_invites', { p_school_id: schoolId });
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return { connected: true, data: (data as AccountInviteMeta[]) ?? [], error: null };
}

export async function createMemberInvite(input: {
  role: 'teacher' | 'student';
  targetId: string;
  email?: string | null;
}): Promise<ServiceResult<CreatedAccountInvite>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { data, error } = await supabase.rpc('create_member_invite', {
    p_role: input.role,
    p_target_id: input.targetId,
    p_email: input.email?.trim().toLowerCase() || null,
  });
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return { connected: true, data: data as CreatedAccountInvite, error: null };
}

export async function revokeMemberInvite(input: {
  role: 'teacher' | 'student';
  targetId: string;
}): Promise<ServiceResult<boolean>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { error } = await supabase.rpc('revoke_member_invite', {
    p_role: input.role,
    p_target_id: input.targetId,
  });
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return { connected: true, data: true, error: null };
}

export async function activateMemberAccountWithCode(
  inviteCode: string
): Promise<ServiceResult<ActivatedAccountResult>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { data, error } = await supabase.rpc('activate_member_account', {
    p_invite_code: inviteCode,
  });
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return { connected: true, data: data as ActivatedAccountResult, error: null };
}

export async function registerOrClaimInvitedAccount(payload: {
  email: string;
  password: string;
  inviteCode: string;
  existingAccount: boolean;
}): Promise<
  ServiceResult<{
    userId: string;
    hasSession: boolean;
    activated?: ActivatedAccountResult;
  }>
> {
  if (!supabase) {
    return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  }

  const normalizedEmail = payload.email.trim().toLowerCase();
  const normalizedCode = payload.inviteCode.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (normalizedCode.length !== 12) {
    return {
      connected: true,
      data: null,
      error: 'Kode aktivasi harus terdiri dari 12 karakter (contoh: XXXX-XXXX-XXXX).',
    };
  }

  let userId: string | undefined;
  let hasSession = false;

  if (payload.existingAccount) {
    const signInRes = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password: payload.password,
    });
    if (signInRes.error) {
      return { connected: true, data: null, error: formatSupabaseError(signInRes.error.message) };
    }
    userId = signInRes.data.user?.id;
    hasSession = Boolean(signInRes.data.session);
  } else {
    const signUpRes = await supabase.auth.signUp({
      email: normalizedEmail,
      password: payload.password,
      options: {
        data: {
          pending_invite_code: normalizedCode,
        },
      },
    });
    if (signUpRes.error) {
      return { connected: true, data: null, error: formatSupabaseError(signUpRes.error.message) };
    }
    if (
      signUpRes.data.user &&
      Array.isArray(signUpRes.data.user.identities) &&
      signUpRes.data.user.identities.length === 0
    ) {
      return {
        connected: true,
        data: null,
        error:
          'Email ini sudah terdaftar. Pilih opsi "Sudah punya akun" di atas untuk langsung mengaktifkan dengan kode.',
      };
    }
    userId = signUpRes.data.user?.id;
    hasSession = Boolean(signUpRes.data.session);
  }

  if (!userId) {
    return { connected: true, data: null, error: 'Gagal memproses akun autentikasi.' };
  }

  if (!hasSession) {
    return { connected: true, data: { userId, hasSession: false }, error: null };
  }

  const claimRes = await activateMemberAccountWithCode(normalizedCode);
  if (claimRes.error || !claimRes.data) {
    await supabase.auth.signOut();
    const baseErr = claimRes.error ?? 'Kode aktivasi tidak valid.';
    return {
      connected: true,
      data: null,
      error: payload.existingAccount
        ? baseErr
        : `${baseErr} Jika Anda memperbaiki kode, pilih tab "Sudah Punya Akun" agar tidak perlu daftar ulang.`,
    };
  }

  await supabase.auth.updateUser({ data: { pending_invite_code: null } });

  return {
    connected: true,
    data: { userId, hasSession: true, activated: claimRes.data },
    error: null,
  };
}

export interface ReportDataset {
  schools: School[];
  teachers: Teacher[];
  classrooms: Classroom[];
  students: Student[];
  schedules: SubjectSchedule[];
  attendanceRecords: AttendanceRecord[];
  teacherAttendanceRecords: TeacherAttendanceRecord[];
  teacherAttendanceError: string | null;
}

export async function fetchReportDataset(
  schoolId: string | null
): Promise<ServiceResult<ReportDataset>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };

  const schoolsQ = schoolId
    ? supabase.from('schools').select('*').eq('id', schoolId)
    : supabase.from('schools').select('*').order('name', { ascending: true });
  const teachersQ = schoolId
    ? supabase.from('teachers').select('*').eq('school_id', schoolId).order('full_name', { ascending: true })
    : supabase.from('teachers').select('*').order('full_name', { ascending: true });
  const classroomsQ = schoolId
    ? supabase.from('classrooms').select('*').eq('school_id', schoolId).order('name', { ascending: true })
    : supabase.from('classrooms').select('*').order('name', { ascending: true });
  const studentsQ = schoolId
    ? supabase.from('students').select('*').eq('school_id', schoolId).order('full_name', { ascending: true })
    : supabase.from('students').select('*').order('full_name', { ascending: true });
  const schedulesQ = schoolId
    ? supabase.from('schedules').select('*').eq('school_id', schoolId).order('day_of_week', { ascending: true })
    : supabase.from('schedules').select('*').order('day_of_week', { ascending: true });
  const attendanceQ = schoolId
    ? supabase
        .from('attendance_records')
        .select('*')
        .eq('school_id', schoolId)
        .order('attendance_date', { ascending: false })
        .order('recorded_at', { ascending: false })
    : supabase
        .from('attendance_records')
        .select('*')
        .order('attendance_date', { ascending: false })
        .order('recorded_at', { ascending: false });
  const teacherAttQ = schoolId
    ? supabase
        .from('teacher_attendance_records')
        .select('*')
        .eq('school_id', schoolId)
        .order('attendance_date', { ascending: false })
        .order('recorded_at', { ascending: false })
    : supabase
        .from('teacher_attendance_records')
        .select('*')
        .order('attendance_date', { ascending: false })
        .order('recorded_at', { ascending: false });

  const [sRes, tRes, cRes, stRes, scRes, aRes, taRes] = await Promise.all([
    schoolsQ,
    teachersQ,
    classroomsQ,
    studentsQ,
    schedulesQ,
    attendanceQ,
    teacherAttQ,
  ]);

  const fatalError = sRes.error || tRes.error || cRes.error || stRes.error || scRes.error || aRes.error;
  if (fatalError) {
    return { connected: true, data: null, error: formatSupabaseError(fatalError.message) };
  }

  return {
    connected: true,
    data: {
      schools: (sRes.data as School[]) ?? [],
      teachers: (tRes.data as Teacher[]) ?? [],
      classrooms: (cRes.data as Classroom[]) ?? [],
      students: (stRes.data as Student[]) ?? [],
      schedules: (scRes.data as SubjectSchedule[]) ?? [],
      attendanceRecords: (aRes.data as AttendanceRecord[]) ?? [],
      teacherAttendanceRecords: taRes.error ? [] : ((taRes.data as TeacherAttendanceRecord[]) ?? []),
      teacherAttendanceError: taRes.error ? formatSupabaseError(taRes.error.message) : null,
    },
    error: null,
  };
}

export function isSafeLogoUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  return /^(https:\/\/|data:image\/(png|jpeg|webp);base64,)/i.test(url.trim());
}

export async function fetchAcademicYears(
  schoolId: string
): Promise<ServiceResult<AcademicYearRecord[]>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { data, error } = await supabase
    .from('academic_years')
    .select('*')
    .eq('school_id', schoolId)
    .order('name', { ascending: false });
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return { connected: true, data: (data as AcademicYearRecord[]) ?? [], error: null };
}

export async function saveAcademicYear(input: {
  id?: string;
  school_id: string;
  name: string;
  start_date: string | null;
  end_date: string | null;
}): Promise<ServiceResult<AcademicYearRecord>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const q = input.id
    ? supabase
        .from('academic_years')
        .update({ name: input.name, start_date: input.start_date, end_date: input.end_date })
        .eq('id', input.id)
        .select()
        .single()
    : supabase
        .from('academic_years')
        .insert({
          school_id: input.school_id,
          name: input.name,
          start_date: input.start_date,
          end_date: input.end_date,
          is_active: false,
        })
        .select()
        .single();
  const { data, error } = await q;
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return { connected: true, data: data as AcademicYearRecord, error: null };
}

export async function activateAcademicYear(
  schoolId: string,
  yearId: string
): Promise<ServiceResult<boolean>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { error } = await supabase.rpc('set_active_academic_year', {
    p_school_id: schoolId,
    p_year_id: yearId,
  });
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return { connected: true, data: true, error: null };
}

export async function fetchSemesters(
  schoolId: string
): Promise<ServiceResult<SemesterRecord[]>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { data, error } = await supabase
    .from('semesters')
    .select('*')
    .eq('school_id', schoolId)
    .order('created_at', { ascending: false });
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return { connected: true, data: (data as SemesterRecord[]) ?? [], error: null };
}

export async function saveSemester(input: {
  id?: string;
  school_id: string;
  academic_year_id: string;
  name: 'Ganjil' | 'Genap';
  start_date: string | null;
  end_date: string | null;
}): Promise<ServiceResult<SemesterRecord>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const q = input.id
    ? supabase
        .from('semesters')
        .update({ name: input.name, start_date: input.start_date, end_date: input.end_date })
        .eq('id', input.id)
        .select()
        .single()
    : supabase
        .from('semesters')
        .insert({
          school_id: input.school_id,
          academic_year_id: input.academic_year_id,
          name: input.name,
          start_date: input.start_date,
          end_date: input.end_date,
          is_active: false,
        })
        .select()
        .single();
  const { data, error } = await q;
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return { connected: true, data: data as SemesterRecord, error: null };
}

export async function activateSemester(
  schoolId: string,
  semesterId: string
): Promise<ServiceResult<boolean>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { error } = await supabase.rpc('set_active_semester', {
    p_school_id: schoolId,
    p_semester_id: semesterId,
  });
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return { connected: true, data: true, error: null };
}

export async function fetchAnnouncements(
  schoolId: string | null
): Promise<ServiceResult<AnnouncementRecord[]>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const q = schoolId
    ? supabase
        .from('announcements')
        .select('*')
        .eq('school_id', schoolId)
        .order('published_at', { ascending: false })
    : supabase
        .from('announcements')
        .select('*')
        .order('published_at', { ascending: false });
  const { data, error } = await q;
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return { connected: true, data: (data as AnnouncementRecord[]) ?? [], error: null };
}

export async function saveAnnouncement(input: {
  id?: string;
  school_id: string;
  title: string;
  body: string;
  audience: AnnouncementAudience;
  status: AnnouncementStatus;
  published_at: string;
  created_by: string | null;
}): Promise<ServiceResult<AnnouncementRecord>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const q = input.id
    ? supabase
        .from('announcements')
        .update({
          title: input.title,
          body: input.body,
          audience: input.audience,
          status: input.status,
          published_at: input.published_at,
        })
        .eq('id', input.id)
        .select()
        .single()
    : supabase
        .from('announcements')
        .insert({
          school_id: input.school_id,
          title: input.title,
          body: input.body,
          audience: input.audience,
          status: input.status,
          published_at: input.published_at,
          created_by: input.created_by,
        })
        .select()
        .single();
  const { data, error } = await q;
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return { connected: true, data: data as AnnouncementRecord, error: null };
}

export async function deleteAnnouncement(id: string): Promise<ServiceResult<boolean>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { error } = await supabase.from('announcements').delete().eq('id', id);
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return { connected: true, data: true, error: null };
}

export async function fetchReadAnnouncementIds(
  profileId: string
): Promise<ServiceResult<string[]>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { data, error } = await supabase
    .from('announcement_reads')
    .select('announcement_id')
    .eq('profile_id', profileId);
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return {
    connected: true,
    data: ((data as { announcement_id: string }[]) ?? []).map((r) => r.announcement_id),
    error: null,
  };
}

export async function markAnnouncementRead(
  announcementId: string,
  profileId: string
): Promise<ServiceResult<boolean>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { error } = await supabase
    .from('announcement_reads')
    .upsert(
      { announcement_id: announcementId, profile_id: profileId, read_at: new Date().toISOString() },
      { onConflict: 'announcement_id,profile_id' }
    );
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return { connected: true, data: true, error: null };
}

export async function updateOwnProfileInfo(
  profileId: string,
  input: { full_name: string; phone: string | null }
): Promise<ServiceResult<import('../types/database').Profile>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { data, error } = await supabase
    .from('profiles')
    .update({ full_name: input.full_name, phone: input.phone })
    .eq('id', profileId)
    .select()
    .single();
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return { connected: true, data: data as import('../types/database').Profile, error: null };
}

export async function setAccountActiveStatus(
  profileId: string,
  isActive: boolean
): Promise<ServiceResult<boolean>> {
  if (!supabase) return { connected: false, data: null, error: SUPABASE_UNCONNECTED_MESSAGE };
  const { error } = await supabase.rpc('set_account_active_status', {
    p_profile_id: profileId,
    p_is_active: isActive,
  });
  if (error) return { connected: true, data: null, error: formatSupabaseError(error.message) };
  return { connected: true, data: true, error: null };
}





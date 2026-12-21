export type UserRole = 'super_admin' | 'school_admin' | 'teacher' | 'student';

export type SchoolLevel = 'MI' | 'MTs' | 'MA' | 'SD' | 'SMP' | 'SMA' | 'SMK' | 'Pesantren';

export type AccountStatus = 'pending' | 'active' | 'suspended';

export type AttendanceStatus = 'hadir' | 'izin' | 'sakit' | 'alpa';

export interface School {
  id: string;
  name: string;
  npsn: string | null;
  npyp: string | null;
  level: SchoolLevel;
  address: string;
  contact_name: string;
  admin_email: string;
  account_status: AccountStatus;
  academic_year: string;
  active_semester?: 'Ganjil' | 'Genap';
  phone?: string | null;
  email?: string | null;
  logo_url?: string | null;
  principal_name?: string | null;
  check_in_start: string;
  late_threshold: string;
  registered_at: string;
  updated_at: string;
}

export interface Profile {
  id: string;
  school_id: string | null;
  full_name: string;
  email: string;
  role: UserRole;
  phone: string | null;
  avatar_url: string | null;
  is_active?: boolean;
  created_at: string;
}

export interface Teacher {
  id: string;
  school_id: string;
  profile_id: string | null;
  nip_nuptk: string | null;
  full_name: string;
  email: string;
  phone: string | null;
  subject_specialty: string | null;
  gender: 'L' | 'P' | null;
  employment_status: string | null;
  is_active: boolean;
  created_at: string;
}

export interface Classroom {
  id: string;
  school_id: string;
  name: string;
  grade_level: string;
  homeroom_teacher_id: string | null;
  academic_year: string;
  capacity: number | null;
  created_at: string;
}

export interface Student {
  id: string;
  school_id: string;
  classroom_id: string | null;
  profile_id: string | null;
  nis_nisn: string;
  nisn: string | null;
  email?: string | null;
  full_name: string;
  gender: 'L' | 'P';
  birth_date: string | null;
  address: string | null;
  guardian_name: string | null;
  guardian_phone: string | null;
  is_active: boolean;
  created_at: string;
}

export interface SubjectSchedule {
  id: string;
  school_id: string;
  classroom_id: string;
  teacher_id: string;
  day_of_week: 1 | 2 | 3 | 4 | 5 | 6;
  start_time: string;
  end_time: string;
  subject_or_activity: string;
  room_label: string | null;
  created_at: string;
}

export interface AttendanceRecord {
  id: string;
  school_id: string;
  student_id: string;
  classroom_id: string;
  schedule_id: string | null;
  attendance_date: string;
  status: AttendanceStatus;
  notes: string | null;
  recorded_by: string | null;
  recorded_at: string;
}

export type TeacherAttendanceStatus = 'hadir' | 'izin' | 'sakit' | 'tidak_hadir';

export interface TeacherAttendanceRecord {
  id: string;
  school_id: string;
  teacher_id: string;
  attendance_date: string;
  status: TeacherAttendanceStatus;
  notes: string | null;
  recorded_by: string | null;
  recorded_at: string;
}

export interface AuditActivity {
  id: string;
  school_id: string | null;
  actor_name: string;
  actor_role: UserRole;
  action_label: string;
  target_label: string;
  created_at: string;
}

export interface RecentActivityItem {
  id: string;
  category: 'sekolah' | 'guru' | 'kelas' | 'siswa' | 'absensi';
  title: string;
  subtitle: string;
  timestamp: string;
}

export interface ServiceResult<T> {
  connected: boolean;
  data: T | null;
  error: string | null;
}

export interface DashboardCounts {
  schoolsCount: number;
  teachersCount: number;
  studentsCount: number;
  classroomsCount: number;
  attendanceBreakdown: Record<AttendanceStatus, number>;
  attendanceRate: number | null;
}

export interface AccountInviteMeta {
  id: string;
  target_role: 'teacher' | 'student';
  teacher_id: string | null;
  student_id: string | null;
  target_email: string | null;
  expires_at: string;
  used_at: string | null;
  created_at: string;
}

export interface CreatedAccountInvite {
  invite_id: string;
  code: string;
  target_role: 'teacher' | 'student';
  target_email: string | null;
  full_name: string;
  expires_at: string;
}

export interface ActivatedAccountResult {
  role: UserRole;
  school_id: string;
  full_name: string;
  target_id: string;
}

export interface AcademicYearRecord {
  id: string;
  school_id: string;
  name: string;
  start_date: string | null;
  end_date: string | null;
  is_active: boolean;
  created_at: string;
}

export interface SemesterRecord {
  id: string;
  school_id: string;
  academic_year_id: string;
  name: 'Ganjil' | 'Genap';
  start_date: string | null;
  end_date: string | null;
  is_active: boolean;
  created_at: string;
}

export type AnnouncementAudience = 'all' | 'teachers' | 'students';
export type AnnouncementStatus = 'draft' | 'published';

export interface AnnouncementRecord {
  id: string;
  school_id: string;
  title: string;
  body: string;
  audience: AnnouncementAudience;
  status: AnnouncementStatus;
  published_at: string;
  created_by: string | null;
  created_at: string;
}



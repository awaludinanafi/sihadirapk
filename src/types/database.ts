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

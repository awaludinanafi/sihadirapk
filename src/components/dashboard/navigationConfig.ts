import {
  Activity,
  Bell,
  BookOpen,
  Building2,
  CalendarDays,
  CheckSquare,
  ClipboardList,
  Clock,
  Database,
  FileBarChart2,
  FilePlus2,
  GraduationCap,
  LayoutDashboard,
  Settings,
  Shield,
  UserCircle2,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { UserRole } from '../../types/database';

export interface NavItemConfig {
  id: string;
  label: string;
  icon: LucideIcon;
  sectionTitle: string;
  description: string;
  supabaseTable?: string;
}

export const ROLE_NAV_ITEMS: Record<UserRole, NavItemConfig[]> = {
  super_admin: [
    {
      id: 'overview',
      label: 'Dashboard',
      icon: LayoutDashboard,
      sectionTitle: 'Ringkasan Platform',
      description: 'Pantau seluruh sekolah dan madrasah yang tergabung dalam ekosistem SIHADIR.',
      supabaseTable: 'schools',
    },
    {
      id: 'schools',
      label: 'Data Sekolah',
      icon: Building2,
      sectionTitle: 'Daftar Sekolah & Madrasah',
      description: 'Kelola pendaftaran, verifikasi NPSN, dan status aktif tiap lembaga.',
      supabaseTable: 'schools',
    },
    {
      id: 'admins',
      label: 'Admin Lembaga',
      icon: Shield,
      sectionTitle: 'Manajemen Admin Sekolah',
      description: 'Daftar penanggung jawab dan hak akses administrator tiap institusi.',
      supabaseTable: 'profiles',
    },
    {
      id: 'reports',
      label: 'Rekap & Laporan',
      icon: FileBarChart2,
      sectionTitle: 'Rekapitulasi & Laporan Lintas Sekolah',
      description: 'Pantau statistik kehadiran, grafik tren, serta unduh laporan PDF dan Excel.',
      supabaseTable: 'attendance_records',
    },
    {
      id: 'audit',
      label: 'Log Aktivitas',
      icon: Activity,
      sectionTitle: 'Audit Aktivitas Lintas Lembaga',
      description: 'Riwayat perubahan pengaturan dan akses autentikasi di seluruh platform.',
      supabaseTable: 'audit_logs',
    },
    {
      id: 'announcements',
      label: 'Pengumuman',
      icon: Bell,
      sectionTitle: 'Pengumuman & Notifikasi',
      description: 'Kelola pengumuman untuk guru dan siswa di seluruh sekolah.',
      supabaseTable: 'announcements',
    },
    {
      id: 'profile',
      label: 'Akun Saya',
      icon: UserCircle2,
      sectionTitle: 'Pengaturan Akun',
      description: 'Perbarui informasi profil dan kata sandi akun Anda.',
      supabaseTable: 'profiles',
    },
    {
      id: 'integration',
      label: 'Koneksi Supabase',
      icon: Database,
      sectionTitle: 'Konfigurasi & Status Supabase',
      description: 'Periksa kesiapan variabel environment, tabel PostgreSQL, dan aturan RLS.',
    },
  ],
  school_admin: [
    {
      id: 'overview',
      label: 'Dashboard',
      icon: LayoutDashboard,
      sectionTitle: 'Dashboard Kehadiran',
      description: 'Ringkasan statistik kehadiran, tren mingguan, dan aktivitas terbaru sekolah.',
      supabaseTable: 'attendance_records',
    },
    {
      id: 'students',
      label: 'Data Siswa',
      icon: GraduationCap,
      sectionTitle: 'Data Siswa',
      description: 'Kelola daftar peserta didik, NIS/NISN, pembagian kelas, dan kontak wali.',
      supabaseTable: 'students',
    },
    {
      id: 'teachers',
      label: 'Data Guru',
      icon: Users,
      sectionTitle: 'Data Guru',
      description: 'Kelola daftar pendidik, NIP, bidang studi, serta penugasan wali kelas.',
      supabaseTable: 'teachers',
    },
    {
      id: 'classes',
      label: 'Data Kelas',
      icon: BookOpen,
      sectionTitle: 'Data Kelas',
      description: 'Atur rombongan belajar, tingkat kelas, tahun ajaran, dan kapasitas ruang.',
      supabaseTable: 'classrooms',
    },
    {
      id: 'schedules',
      label: 'Jadwal Pelajaran',
      icon: CalendarDays,
      sectionTitle: 'Jadwal Pelajaran',
      description: 'Susun jadwal harian mata pelajaran untuk tiap kelas dan guru pengampu.',
      supabaseTable: 'schedules',
    },
    {
      id: 'attendance',
      label: 'Absensi',
      icon: CheckSquare,
      sectionTitle: 'Absensi',
      description: 'Catat dan tinjau status kehadiran harian (Hadir, Izin, Sakit, Alpa).',
      supabaseTable: 'attendance_records',
    },
    {
      id: 'reports',
      label: 'Rekap Kehadiran',
      icon: FileBarChart2,
      sectionTitle: 'Rekap Kehadiran',
      description: 'Ringkasan presensi per kelas, per siswa, maupun rentang bulan dan semester.',
      supabaseTable: 'attendance_records',
    },
    {
      id: 'announcements',
      label: 'Pengumuman',
      icon: Bell,
      sectionTitle: 'Pengumuman & Notifikasi',
      description: 'Buat dan kirim pengumuman resmi untuk guru dan siswa sekolah Anda.',
      supabaseTable: 'announcements',
    },
    {
      id: 'settings',
      label: 'Pengaturan Sekolah',
      icon: Settings,
      sectionTitle: 'Pengaturan Sekolah & Sistem',
      description: 'Identitas lembaga, logo, tahun ajaran, semester aktif, dan status akun.',
      supabaseTable: 'schools',
    },
    {
      id: 'profile',
      label: 'Akun Saya',
      icon: UserCircle2,
      sectionTitle: 'Pengaturan Akun',
      description: 'Perbarui nama, telepon, dan kata sandi akun Anda.',
      supabaseTable: 'profiles',
    },
  ],
  teacher: [
    {
      id: 'overview',
      label: 'Dashboard',
      icon: LayoutDashboard,
      sectionTitle: 'Dashboard Guru',
      description: 'Ringkasan kelas yang diampu, jadwal mengajar hari ini, dan catatan kehadiran.',
      supabaseTable: 'attendance_records',
    },
    {
      id: 'my-classes',
      label: 'Kelas Diampu',
      icon: BookOpen,
      sectionTitle: 'Kelas yang Diampu',
      description: 'Daftar rombongan belajar dan peran wali kelas pada tahun ajaran berjalan.',
      supabaseTable: 'classrooms',
    },
    {
      id: 'attendance',
      label: 'Input Absensi',
      icon: CheckSquare,
      sectionTitle: 'Input Absensi Kelas',
      description: 'Pencatatan presensi siswa secara ringkas sesuai mata pelajaran aktif.',
      supabaseTable: 'attendance_records',
    },
    {
      id: 'schedules',
      label: 'Jadwal Mengajar',
      icon: Clock,
      sectionTitle: 'Jadwal Mengajar',
      description: 'Susunan jam pelajaran mingguan dan ruang kelas yang menjadi tanggung jawab.',
      supabaseTable: 'schedules',
    },
    {
      id: 'reports',
      label: 'Riwayat Kehadiran',
      icon: ClipboardList,
      sectionTitle: 'Riwayat Kehadiran Kelas',
      description: 'Pantau rekap hadir, izin, sakit, dan alpa siswa pada kelas binaan.',
      supabaseTable: 'attendance_records',
    },
    {
      id: 'announcements',
      label: 'Pengumuman',
      icon: Bell,
      sectionTitle: 'Pengumuman Sekolah',
      description: 'Lihat pemberitahuan resmi sekolah yang ditujukan kepada guru.',
      supabaseTable: 'announcements',
    },
    {
      id: 'profile',
      label: 'Akun Saya',
      icon: UserCircle2,
      sectionTitle: 'Pengaturan Akun Pendidik',
      description: 'Informasi akun guru dan penggantian kata sandi.',
      supabaseTable: 'profiles',
    },
  ],
  student: [
    {
      id: 'overview',
      label: 'Dashboard',
      icon: LayoutDashboard,
      sectionTitle: 'Dashboard Siswa',
      description: 'Ringkasan kehadiran pribadi, jadwal hari ini, dan status izin terkini.',
      supabaseTable: 'attendance_records',
    },
    {
      id: 'history',
      label: 'Riwayat Absensi',
      icon: ClipboardList,
      sectionTitle: 'Riwayat Kehadiran Pribadi',
      description: 'Daftar lengkap pencatatan hadir, izin, sakit, dan alpa Anda.',
      supabaseTable: 'attendance_records',
    },
    {
      id: 'schedules',
      label: 'Jadwal Pelajaran',
      icon: CalendarDays,
      sectionTitle: 'Jadwal Pelajaran Kelas',
      description: 'Jadwal mingguan mata pelajaran berdasarkan kelas terdaftar.',
      supabaseTable: 'schedules',
    },
    {
      id: 'leave-request',
      label: 'Ajukan Izin',
      icon: FilePlus2,
      sectionTitle: 'Pengajuan Izin & Sakit',
      description: 'Kirim keterangan ketidakhadiran kepada wali kelas atau admin sekolah.',
      supabaseTable: 'attendance_records',
    },
    {
      id: 'announcements',
      label: 'Pengumuman',
      icon: Bell,
      sectionTitle: 'Pengumuman Sekolah',
      description: 'Lihat pengumuman terbaru dari sekolah Anda.',
      supabaseTable: 'announcements',
    },
    {
      id: 'profile',
      label: 'Akun Saya',
      icon: UserCircle2,
      sectionTitle: 'Pengaturan Akun Siswa',
      description: 'Informasi profil dan penggantian kata sandi akun.',
      supabaseTable: 'profiles',
    },
  ],
};

export interface KpiDefinition {
  label: string;
  helper: string;
}

export const ROLE_KPIS: Record<UserRole, KpiDefinition[]> = {
  super_admin: [
    { label: 'Sekolah Terdaftar', helper: 'Menunggu data database' },
    { label: 'Total Guru Keseluruhan', helper: 'Menunggu data database' },
    { label: 'Total Siswa Keseluruhan', helper: 'Menunggu data database' },
    { label: 'Rata-rata Kehadiran', helper: 'Menunggu data database' },
  ],
  school_admin: [
    { label: 'Jumlah Guru', helper: 'Data belum tersedia' },
    { label: 'Jumlah Siswa', helper: 'Data belum tersedia' },
    { label: 'Jumlah Kelas', helper: 'Data belum tersedia' },
    { label: 'Persentase Kehadiran', helper: 'Data belum tersedia' },
  ],
  teacher: [
    { label: 'Kelas Ditugaskan', helper: 'Data belum tersedia' },
    { label: 'Jadwal Mengajar', helper: 'Data belum tersedia' },
    { label: 'Siswa Diampu', helper: 'Data belum tersedia' },
    { label: 'Absensi Tercatat', helper: 'Data belum tersedia' },
  ],
  student: [
    { label: 'Total Hadir', helper: 'Data belum tersedia' },
    { label: 'Izin', helper: 'Data belum tersedia' },
    { label: 'Sakit', helper: 'Data belum tersedia' },
    { label: 'Alpa', helper: 'Data belum tersedia' },
  ],
};

export interface ModuleTableSpec {
  columns: string[];
  emptyTitle: string;
  emptyDescription: string;
  primaryActionLabel?: string;
  filters?: string[];
  searchPlaceholder: string;
}

export const MODULE_TABLE_SPECS: Record<string, ModuleTableSpec> = {
  schools: {
    columns: [
      'Nama Sekolah',
      'NPSN',
      'NPYP',
      'Penanggung Jawab',
      'Email Admin',
      'Status Akun',
      'Tanggal Daftar',
    ],
    emptyTitle: 'Belum ada data sekolah yang dimuat',
    emptyDescription:
      'Daftar sekolah dan madrasah akan tampil otomatis setelah database terhubung.',
    primaryActionLabel: 'Tambah Sekolah',
    filters: ['Semua', 'Aktif', 'Menunggu', 'Ditangguhkan'],
    searchPlaceholder: 'Cari nama sekolah, NPSN, atau NPYP...',
  },
  admins: {
    columns: ['Nama Admin', 'Email', 'Sekolah', 'Peran', 'Tanggal Dibuat'],
    emptyTitle: 'Belum ada data admin lembaga',
    emptyDescription:
      'Akun administrator sekolah akan ditampilkan dari tabel profiles setelah autentikasi aktif.',
    primaryActionLabel: 'Undang Admin',
    searchPlaceholder: 'Cari nama atau email admin...',
  },
  audit: {
    columns: ['Waktu', 'Pelaku', 'Peran', 'Aktivitas', 'Objek'],
    emptyTitle: 'Belum ada log aktivitas tercatat',
    emptyDescription:
      'Riwayat aktivitas lintas lembaga akan tercatat otomatis saat database berjalan.',
    searchPlaceholder: 'Cari aktivitas atau pelaku...',
  },
  students: {
    columns: ['NIS / NISN', 'Nama Siswa', 'Kelas', 'Jenis Kelamin', 'Status Aktif'],
    emptyTitle: 'Data siswa belum tersedia',
    emptyDescription:
      'Hubungkan database untuk memuat, mencari, dan menambah data peserta didik per kelas.',
    primaryActionLabel: 'Tambah Siswa',
    filters: ['Semua', 'Aktif', 'Nonaktif'],
    searchPlaceholder: 'Cari nama atau NIS/NISN siswa...',
  },
  teachers: {
    columns: ['NIP / NUPTK', 'Nama Guru', 'Email', 'Nomor Telepon', 'Status Aktif'],
    emptyTitle: 'Data guru belum tersedia',
    emptyDescription:
      'Hubungkan database untuk mengelola data pendidik di sekolah atau madrasah Anda.',
    primaryActionLabel: 'Tambah Guru',
    filters: ['Semua', 'Aktif', 'Nonaktif'],
    searchPlaceholder: 'Cari nama guru, NIP/NUPTK, atau email...',
  },
  classes: {
    columns: ['Nama Kelas', 'Tingkat', 'Tahun Ajaran', 'Wali Kelas', 'Kapasitas'],
    emptyTitle: 'Data kelas belum tersedia',
    emptyDescription:
      'Rombongan belajar akan muncul dari tabel classrooms setelah database terhubung.',
    primaryActionLabel: 'Tambah Kelas',
    searchPlaceholder: 'Cari nama kelas atau tingkat...',
  },
  'my-classes': {
    columns: ['Nama Kelas', 'Tingkat', 'Mata Pelajaran', 'Jumlah Siswa', 'Tahun Ajaran'],
    emptyTitle: 'Belum ada kelas yang ditugaskan',
    emptyDescription:
      'Daftar kelas yang Anda ampu akan tampil otomatis setelah akun guru terhubung.',
    searchPlaceholder: 'Cari kelas atau mata pelajaran...',
  },
  schedules: {
    columns: [
      'Hari',
      'Jam Mulai',
      'Jam Selesai',
      'Kelas',
      'Guru',
      'Mata Pelajaran / Kegiatan',
    ],
    emptyTitle: 'Jadwal pelajaran belum tersedia',
    emptyDescription:
      'Data jadwal mingguan akan dimuat dari tabel schedules setelah database terhubung.',
    primaryActionLabel: 'Tambah Jadwal',
    filters: ['Semua', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'],
    searchPlaceholder: 'Cari mata pelajaran, guru, atau kelas...',
  },
  attendance: {
    columns: [
      'Tanggal',
      'Siswa',
      'Kelas',
      'Status Kehadiran',
      'Keterangan',
      'Dicatat Oleh',
      'Waktu Pencatatan',
    ],
    emptyTitle: 'Data absensi belum tersedia',
    emptyDescription:
      'Pencatatan kehadiran Hadir, Izin, Sakit, atau Alpa akan tersimpan pada tabel attendance_records setelah database terhubung.',
    primaryActionLabel: 'Catat Absensi',
    filters: ['Semua', 'Hadir', 'Izin', 'Sakit', 'Alpa'],
    searchPlaceholder: 'Cari nama siswa atau kelas...',
  },
  reports: {
    columns: ['Periode', 'Kelas', 'Hadir', 'Izin', 'Sakit', 'Alpa', 'Persentase'],
    emptyTitle: 'Rekap kehadiran belum tersedia',
    emptyDescription:
      'Ringkasan bulanan dan semester akan dihitung dari catatan nyata tanpa angka fiktif.',
    filters: ['7 Hari', 'Bulan Ini', 'Semester'],
    searchPlaceholder: 'Cari nama kelas...',
  },
  history: {
    columns: ['Tanggal', 'Mata Pelajaran', 'Status Kehadiran', 'Keterangan', 'Waktu Pencatatan'],
    emptyTitle: 'Riwayat kehadiran belum tersedia',
    emptyDescription:
      'Catatan presensi pribadi Anda akan tampil secara berurutan setelah database terhubung.',
    filters: ['Semua', 'Hadir', 'Izin', 'Sakit', 'Alpa'],
    searchPlaceholder: 'Cari mata pelajaran atau tanggal...',
  },
};

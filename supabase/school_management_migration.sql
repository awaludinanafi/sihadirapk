-- SIHADIR: Migrasi Aditif Modul Manajemen Data Sekolah (Aman / Tidak Menghapus Tabel atau Data)
-- Jalankan di Supabase SQL Editor (mode Database / PostgreSQL, BUKAN Logs).

-- 1. Kolom tambahan tabel teachers: jenis kelamin & status kepegawaian
alter table public.teachers
  add column if not exists gender text check (gender is null or gender in ('L', 'P'));

alter table public.teachers
  add column if not exists employment_status text;

-- 2. Kolom tambahan tabel students: NISN opsional (10 digit), tanggal lahir, alamat
alter table public.students
  add column if not exists nisn text check (nisn is null or nisn ~ '^[0-9]{10}$');

alter table public.students
  add column if not exists birth_date date;

alter table public.students
  add column if not exists address text;

-- 3. Segarkan cache schema PostgREST
notify pgrst, 'reload schema';

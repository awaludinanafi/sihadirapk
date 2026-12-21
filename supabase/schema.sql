-- SIHADIR (Sistem Informasi Kehadiran Sekolah dan Madrasah)
-- Skema Database Relasional Multi-Tenant untuk PostgreSQL / Supabase
-- Mencakup Primary Key, Foreign Key, Validasi Unik, Indeks, dan Row Level Security (RLS)

create extension if not exists "pgcrypto";

create type public.user_role as enum ('super_admin', 'school_admin', 'teacher', 'student');
create type public.school_level as enum ('MI', 'MTs', 'MA', 'SD', 'SMP', 'SMA', 'SMK', 'Pesantren');
create type public.account_status as enum ('pending', 'active', 'suspended');
create type public.attendance_status as enum ('hadir', 'izin', 'sakit', 'alpa');

-- 1. Tabel sekolah
create table public.schools (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) >= 3),
  npsn text null unique check (npsn is null or npsn ~ '^[0-9]{8}$'), -- Opsional
  npyp text null check (npyp is null or char_length(trim(npyp)) >= 4), -- Opsional; berbeda dari NPSN
  check (npsn is null or npyp is null or npsn <> npyp),
  level public.school_level not null default 'MTs',
  address text not null check (char_length(trim(address)) >= 5),
  contact_name text not null check (char_length(trim(contact_name)) >= 2),
  admin_email text not null unique check (admin_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  account_status public.account_status not null default 'active',
  academic_year text not null default '2026/2027',
  check_in_start time not null default '06:30:00',
  late_threshold time not null default '07:15:00',
  registered_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Tabel profil pengguna (terhubung dengan Auth, bukan menyimpan password plaintext)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  school_id uuid references public.schools(id) on delete set null,
  full_name text not null,
  email text not null unique,
  role public.user_role not null default 'teacher',
  phone text,
  avatar_url text,
  created_at timestamptz not null default now()
);

-- 2. Tabel guru
create table public.teachers (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  profile_id uuid references public.profiles(id) on delete set null,
  nip_nuptk text null,
  full_name text not null check (char_length(trim(full_name)) >= 2),
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text,
  subject_specialty text,
  gender text check (gender is null or gender in ('L', 'P')),
  employment_status text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (school_id, email)
);

-- 3. Tabel kelas
create table public.classrooms (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  name text not null check (char_length(trim(name)) >= 1),
  grade_level text not null,
  homeroom_teacher_id uuid references public.teachers(id) on delete set null,
  academic_year text not null,
  capacity integer check (capacity is null or capacity > 0),
  created_at timestamptz not null default now(),
  unique (school_id, name, academic_year)
);

-- 4. Tabel siswa
create table public.students (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  classroom_id uuid references public.classrooms(id) on delete set null,
  profile_id uuid references public.profiles(id) on delete set null,
  nis_nisn text not null,
  nisn text null check (nisn is null or nisn ~ '^[0-9]{10}$'),
  full_name text not null check (char_length(trim(full_name)) >= 2),
  gender text not null check (gender in ('L', 'P')),
  birth_date date null,
  address text null,
  guardian_name text,
  guardian_phone text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (school_id, nis_nisn)
);

-- 5. Tabel jadwal
create table public.schedules (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  classroom_id uuid not null references public.classrooms(id) on delete cascade,
  teacher_id uuid not null references public.teachers(id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 1 and 6),
  start_time time not null,
  end_time time not null,
  subject_or_activity text not null,
  room_label text,
  created_at timestamptz not null default now(),
  check (end_time > start_time)
);

-- 6. Tabel absensi
create table public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  classroom_id uuid not null references public.classrooms(id) on delete cascade,
  schedule_id uuid references public.schedules(id) on delete set null,
  attendance_date date not null default current_date,
  status public.attendance_status not null,
  notes text,
  recorded_by uuid references public.profiles(id) on delete set null,
  recorded_at timestamptz not null default now(),
  unique (school_id, student_id, attendance_date, schedule_id)
);

-- Indeks performa multi-sekolah
create index idx_teachers_school on public.teachers(school_id);
create index idx_classrooms_school on public.classrooms(school_id);
create index idx_students_school_class on public.students(school_id, classroom_id);
create index idx_schedules_school_teacher on public.schedules(school_id, teacher_id, day_of_week);
create index idx_attendance_school_date on public.attendance_records(school_id, attendance_date desc);
create unique index if not exists idx_attendance_unique_no_schedule
  on public.attendance_records(school_id, student_id, attendance_date)
  where schedule_id is null;

-- Aktifkan Row Level Security (RLS) pada seluruh tabel
alter table public.schools enable row level security;
alter table public.profiles enable row level security;
alter table public.teachers enable row level security;
alter table public.classrooms enable row level security;
alter table public.students enable row level security;
alter table public.schedules enable row level security;
alter table public.attendance_records enable row level security;

-- Helper fungsi konteks pengguna saat ini
create or replace function public.current_user_school_id()
returns uuid language sql stable security definer set search_path = public as $$
  select school_id from public.profiles where id = auth.uid()
$$;

create or replace function public.current_user_role()
returns public.user_role language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

-- Proteksi eskalasi hak akses: pengguna TIDAK dapat mengubah role, school_id, atau email sendiri
create or replace function public.prevent_role_self_elevation()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user not in ('postgres', 'supabase_admin') and coalesce(public.current_user_role()::text, '') <> 'super_admin' then
    if new.role is distinct from old.role
       or new.school_id is distinct from old.school_id
       or new.email is distinct from old.email then
      raise exception 'Perubahan peran, sekolah, atau email akun hanya dapat dilakukan oleh pengelola berwenang.';
    end if;
  end if;
  return new;
end;
$$;

create trigger trg_prevent_role_self_elevation
  before update on public.profiles
  for each row execute function public.prevent_role_self_elevation();

-- Kebijakan RLS: profiles
create policy "Baca profil sendiri atau oleh super admin / admin sekolah"
  on public.profiles for select
  using (
    id = auth.uid()
    or public.current_user_role() = 'super_admin'
    or (public.current_user_role() = 'school_admin' and school_id = public.current_user_school_id())
  );

create policy "Ubah profil sendiri tanpa menaikkan peran"
  on public.profiles for update
  using (
    id = auth.uid()
    or public.current_user_role() = 'super_admin'
  );

-- Kebijakan RLS: schools
create policy "Super Admin kelola semua sekolah; Admin baca sekolah sendiri"
  on public.schools for select
  using (
    public.current_user_role() = 'super_admin'
    or id = public.current_user_school_id()
  );

create policy "Admin sekolah ubah identitas sekolah sendiri"
  on public.schools for update
  using (
    public.current_user_role() = 'super_admin'
    or (public.current_user_role() = 'school_admin' and id = public.current_user_school_id())
  );

-- Proteksi kolom sensitif pada schools agar admin sekolah tidak dapat mengubah status verifikasi atau email admin
create or replace function public.prevent_school_restricted_field_changes()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user not in ('postgres', 'supabase_admin')
     and coalesce(public.current_user_role()::text, '') <> 'super_admin' then
    if new.account_status is distinct from old.account_status
       or new.admin_email is distinct from old.admin_email
       or new.id is distinct from old.id then
      raise exception 'Perubahan status akun sekolah atau email administrator hanya dapat dilakukan oleh Super Admin.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_school_restricted_field_changes on public.schools;
create trigger trg_prevent_school_restricted_field_changes
  before update on public.schools
  for each row execute function public.prevent_school_restricted_field_changes();

-- Kebijakan RLS: teachers
create policy "Akses data guru sesuai sekolah"
  on public.teachers for select
  using (
    public.current_user_role() = 'super_admin'
    or school_id = public.current_user_school_id()
  );

create policy "Admin sekolah kelola data guru"
  on public.teachers for all
  using (
    public.current_user_role() = 'super_admin'
    or (public.current_user_role() = 'school_admin' and school_id = public.current_user_school_id())
  )
  with check (
    public.current_user_role() = 'super_admin'
    or (public.current_user_role() = 'school_admin' and school_id = public.current_user_school_id())
  );

-- Kebijakan RLS: classrooms
create policy "Akses data kelas sesuai sekolah"
  on public.classrooms for select
  using (
    public.current_user_role() = 'super_admin'
    or school_id = public.current_user_school_id()
  );

create policy "Admin sekolah kelola data kelas"
  on public.classrooms for all
  using (
    public.current_user_role() = 'super_admin'
    or (public.current_user_role() = 'school_admin' and school_id = public.current_user_school_id())
  )
  with check (
    public.current_user_role() = 'super_admin'
    or (public.current_user_role() = 'school_admin' and school_id = public.current_user_school_id())
  );

-- Kebijakan RLS: students
create policy "Akses data siswa sesuai sekolah dan peran"
  on public.students for select
  using (
    public.current_user_role() = 'super_admin'
    or (
      school_id = public.current_user_school_id()
      and (
        public.current_user_role() in ('school_admin', 'teacher')
        or profile_id = auth.uid()
      )
    )
  );

create policy "Admin sekolah kelola data siswa"
  on public.students for all
  using (
    public.current_user_role() = 'super_admin'
    or (public.current_user_role() = 'school_admin' and school_id = public.current_user_school_id())
  )
  with check (
    public.current_user_role() = 'super_admin'
    or (public.current_user_role() = 'school_admin' and school_id = public.current_user_school_id())
  );

-- Kebijakan RLS: schedules
create policy "Akses jadwal sesuai sekolah"
  on public.schedules for select
  using (
    public.current_user_role() = 'super_admin'
    or school_id = public.current_user_school_id()
  );

create policy "Admin sekolah kelola jadwal"
  on public.schedules for all
  using (
    public.current_user_role() = 'super_admin'
    or (public.current_user_role() = 'school_admin' and school_id = public.current_user_school_id())
  )
  with check (
    public.current_user_role() = 'super_admin'
    or (public.current_user_role() = 'school_admin' and school_id = public.current_user_school_id())
  );

-- Kebijakan RLS: attendance_records
create policy "Baca absensi sesuai peran dan sekolah"
  on public.attendance_records for select
  using (
    public.current_user_role() = 'super_admin'
    or (
      school_id = public.current_user_school_id()
      and (
        public.current_user_role() = 'school_admin'
        or (
          public.current_user_role() = 'teacher'
          and (
            recorded_by = auth.uid()
            or exists (
              select 1 from public.schedules s
              join public.teachers t on t.id = s.teacher_id
              where s.classroom_id = attendance_records.classroom_id
                and t.profile_id = auth.uid()
            )
          )
        )
        or (
          public.current_user_role() = 'student'
          and exists (
            select 1 from public.students st
            where st.id = attendance_records.student_id
              and st.profile_id = auth.uid()
          )
        )
      )
    )
  );

create policy "Catat absensi oleh admin sekolah atau guru sekolah terkait"
  on public.attendance_records for insert
  with check (
    school_id = public.current_user_school_id()
    and public.current_user_role() in ('school_admin', 'teacher')
    and exists (
      select 1 from public.students st
      where st.id = attendance_records.student_id
        and st.school_id = attendance_records.school_id
        and (st.classroom_id is null or st.classroom_id = attendance_records.classroom_id)
    )
    and (
      public.current_user_role() = 'school_admin'
      or (
        exists (
          select 1 from public.schedules s
          join public.teachers t on t.id = s.teacher_id
          where s.school_id = attendance_records.school_id
            and s.classroom_id = attendance_records.classroom_id
            and t.profile_id = auth.uid()
            and (attendance_records.schedule_id is null or s.id = attendance_records.schedule_id)
        )
      )
    )
  );

create policy "Perbarui absensi oleh admin sekolah atau pencatat"
  on public.attendance_records for update
  using (
    school_id = public.current_user_school_id()
    and (
      public.current_user_role() = 'school_admin'
      or (public.current_user_role() = 'teacher' and recorded_by = auth.uid())
    )
  )
  with check (
    school_id = public.current_user_school_id()
    and exists (
      select 1 from public.students st
      where st.id = attendance_records.student_id
        and st.school_id = attendance_records.school_id
        and (st.classroom_id is null or st.classroom_id = attendance_records.classroom_id)
    )
    and (
      public.current_user_role() = 'school_admin'
      or (public.current_user_role() = 'teacher' and recorded_by = auth.uid())
    )
  );

-- RPC Atomik untuk pendaftaran sekolah baru setelah Auth signUp
create or replace function public.register_school_onboarding(
  p_school_name text,
  p_npsn text default null,
  p_npyp text default null,
  p_level public.school_level default 'MTs',
  p_address text default '',
  p_contact_name text default ''
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_user_id uuid := auth.uid();
  v_email text;
  v_existing_profile public.profiles%rowtype;
  v_school_id uuid;
  v_npsn text := nullif(trim(coalesce(p_npsn, '')), '');
  v_npyp text := nullif(trim(coalesce(p_npyp, '')), '');
begin
  if v_user_id is null then
    raise exception 'Pengguna harus terautentikasi untuk mendaftarkan sekolah.';
  end if;

  if v_npsn is not null and v_npsn !~ '^[0-9]{8}$' then
    raise exception 'Format NPSN harus terdiri dari 8 digit angka.';
  end if;

  if v_npyp is not null and char_length(v_npyp) < 4 then
    raise exception 'Format NPYP minimal 4 karakter.';
  end if;

  if v_npsn is not null and v_npyp is not null and v_npsn = v_npyp then
    raise exception 'NPYP harus berbeda dari NPSN.';
  end if;

  select * into v_existing_profile from public.profiles where id = v_user_id;
  if found then
    if v_existing_profile.role = 'super_admin' then
      raise exception 'Akun Super Admin tidak dapat dialihkan melalui pendaftaran sekolah publik.';
    end if;
    if v_existing_profile.school_id is not null then
      return v_existing_profile.school_id;
    end if;
  end if;

  select lower(email) into v_email from auth.users where id = v_user_id;

  insert into public.schools (name, npsn, npyp, level, address, contact_name, admin_email, account_status)
  values (
    trim(p_school_name),
    v_npsn,
    v_npyp,
    p_level,
    trim(p_address),
    trim(p_contact_name),
    v_email,
    'active'
  )
  returning id into v_school_id;

  insert into public.profiles (id, school_id, full_name, email, role)
  values (v_user_id, v_school_id, trim(p_contact_name), v_email, 'school_admin')
  on conflict (id) do update
    set school_id = excluded.school_id,
        full_name = excluded.full_name,
        role = 'school_admin'
    where public.profiles.school_id is null
      and public.profiles.role <> 'super_admin';

  return v_school_id;
end;
$$;

grant usage on schema public to authenticated;
grant select, insert, update, delete on table
  public.schools,
  public.profiles,
  public.teachers,
  public.classrooms,
  public.students,
  public.schedules,
  public.attendance_records
to authenticated;
revoke all on table
  public.schools,
  public.profiles,
  public.teachers,
  public.classrooms,
  public.students,
  public.schedules,
  public.attendance_records
from anon;

revoke execute on function public.register_school_onboarding(text, text, text, public.school_level, text, text) from public, anon;
grant execute on function public.register_school_onboarding(text, text, text, public.school_level, text, text) to authenticated;

notify pgrst, 'reload schema';

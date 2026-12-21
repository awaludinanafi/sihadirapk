-- SIHADIR: Migrasi Pengaturan Sistem, Tahun Ajaran, Semester, dan Notifikasi
-- Bersifat idempoten dan non-destruktif (tidak menghapus tabel atau data yang ada).
-- Jalankan di Supabase SQL Editor (mode Database / PostgreSQL, BUKAN Logs).

-- 1. Tambah kolom identitas lengkap & semester aktif pada tabel schools
alter table public.schools
  add column if not exists phone text null,
  add column if not exists email text null,
  add column if not exists logo_url text null,
  add column if not exists principal_name text null,
  add column if not exists active_semester text not null default 'Ganjil';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'schools_email_format_check') then
    alter table public.schools
      add constraint schools_email_format_check
      check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'schools_logo_url_safe_check') then
    alter table public.schools
      add constraint schools_logo_url_safe_check
      check (logo_url is null or logo_url ~* '^(https://|data:image/(png|jpeg|webp);base64,)');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'schools_active_semester_check') then
    alter table public.schools
      add constraint schools_active_semester_check
      check (active_semester in ('Ganjil', 'Genap'));
  end if;
end $$;

-- 2. Tambah status aktif akun pada tabel profiles
alter table public.profiles
  add column if not exists is_active boolean not null default true;

-- Perbarui helper RLS agar akun yang dinonaktifkan (is_active = false) tidak memiliki akses data
create or replace function public.current_user_school_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select school_id from public.profiles
  where id = auth.uid() and coalesce(is_active, true) = true
$$;

create or replace function public.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles
  where id = auth.uid() and coalesce(is_active, true) = true
$$;

-- Perketat trigger agar pengguna tidak dapat mengubah role, school_id, email, maupun is_active sendiri
create or replace function public.prevent_role_self_elevation()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user not in ('postgres', 'supabase_admin')
     and coalesce(public.current_user_role()::text, '') <> 'super_admin' then
    if new.role is distinct from old.role
       or new.school_id is distinct from old.school_id
       or new.email is distinct from old.email
       or new.is_active is distinct from old.is_active then
      raise exception 'Perubahan peran, sekolah, email, atau status aktif akun hanya dapat dilakukan oleh pengelola berwenang.';
    end if;
  end if;
  return new;
end;
$$;

-- 3. Tabel Tahun Ajaran
create table if not exists public.academic_years (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  name text not null check (name ~ '^[0-9]{4}/[0-9]{4}$'),
  start_date date null,
  end_date date null,
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  unique (school_id, name),
  check (start_date is null or end_date is null or end_date >= start_date)
);

create unique index if not exists idx_academic_years_one_active
  on public.academic_years(school_id)
  where is_active = true;

-- 4. Tabel Semester (terhubung dengan Tahun Ajaran)
create table if not exists public.semesters (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  academic_year_id uuid not null references public.academic_years(id) on delete cascade,
  name text not null check (name in ('Ganjil', 'Genap')),
  start_date date null,
  end_date date null,
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  unique (academic_year_id, name),
  check (start_date is null or end_date is null or end_date >= start_date)
);

create unique index if not exists idx_semesters_one_active
  on public.semesters(school_id)
  where is_active = true;

-- 5. Tabel Pengumuman & Notifikasi
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  title text not null check (char_length(trim(title)) >= 2),
  body text not null check (char_length(trim(body)) >= 2),
  audience text not null default 'all' check (audience in ('all', 'teachers', 'students')),
  status text not null default 'published' check (status in ('draft', 'published')),
  published_at timestamptz not null default now(),
  created_by uuid null references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_announcements_school_pub
  on public.announcements(school_id, published_at desc);

-- 6. Tabel penanda sudah dibaca per pengguna
create table if not exists public.announcement_reads (
  announcement_id uuid not null references public.announcements(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (announcement_id, profile_id)
);

-- Aktifkan RLS
alter table public.academic_years enable row level security;
alter table public.semesters enable row level security;
alter table public.announcements enable row level security;
alter table public.announcement_reads enable row level security;

-- Kebijakan RLS: academic_years
drop policy if exists "Baca tahun ajaran sesuai sekolah" on public.academic_years;
create policy "Baca tahun ajaran sesuai sekolah"
  on public.academic_years for select
  using (
    public.current_user_role() = 'super_admin'
    or school_id = public.current_user_school_id()
  );

drop policy if exists "Kelola tahun ajaran oleh admin" on public.academic_years;
create policy "Kelola tahun ajaran oleh admin"
  on public.academic_years for all
  using (
    public.current_user_role() = 'super_admin'
    or (public.current_user_role() = 'school_admin' and school_id = public.current_user_school_id())
  )
  with check (
    public.current_user_role() = 'super_admin'
    or (public.current_user_role() = 'school_admin' and school_id = public.current_user_school_id())
  );

-- Kebijakan RLS: semesters
drop policy if exists "Baca semester sesuai sekolah" on public.semesters;
create policy "Baca semester sesuai sekolah"
  on public.semesters for select
  using (
    public.current_user_role() = 'super_admin'
    or school_id = public.current_user_school_id()
  );

drop policy if exists "Kelola semester oleh admin" on public.semesters;
create policy "Kelola semester oleh admin"
  on public.semesters for all
  using (
    public.current_user_role() = 'super_admin'
    or (public.current_user_role() = 'school_admin' and school_id = public.current_user_school_id())
  )
  with check (
    public.current_user_role() = 'super_admin'
    or (public.current_user_role() = 'school_admin' and school_id = public.current_user_school_id())
  );

-- Kebijakan RLS: announcements
drop policy if exists "Baca pengumuman sesuai peran dan sekolah" on public.announcements;
create policy "Baca pengumuman sesuai peran dan sekolah"
  on public.announcements for select
  using (
    public.current_user_role() = 'super_admin'
    or (
      school_id = public.current_user_school_id()
      and (
        public.current_user_role() = 'school_admin'
        or (
          status = 'published'
          and (
            (public.current_user_role() = 'teacher' and audience in ('all', 'teachers'))
            or (public.current_user_role() = 'student' and audience in ('all', 'students'))
          )
        )
      )
    )
  );

drop policy if exists "Kelola pengumuman oleh admin" on public.announcements;
create policy "Kelola pengumuman oleh admin"
  on public.announcements for all
  using (
    public.current_user_role() = 'super_admin'
    or (public.current_user_role() = 'school_admin' and school_id = public.current_user_school_id())
  )
  with check (
    public.current_user_role() = 'super_admin'
    or (public.current_user_role() = 'school_admin' and school_id = public.current_user_school_id())
  );

-- Kebijakan RLS: announcement_reads
drop policy if exists "Akses status baca pengumuman sendiri" on public.announcement_reads;
create policy "Akses status baca pengumuman sendiri"
  on public.announcement_reads for all
  using (profile_id = auth.uid())
  with check (
    profile_id = auth.uid()
    and exists (
      select 1 from public.announcements a
      where a.id = announcement_id
        and (
          public.current_user_role() = 'super_admin'
          or a.school_id = public.current_user_school_id()
        )
    )
  );

-- 7. RPC Atomik: Aktifkan Tahun Ajaran
create or replace function public.set_active_academic_year(
  p_school_id uuid,
  p_year_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller_role public.user_role := public.current_user_role();
  v_caller_school uuid := public.current_user_school_id();
  v_year_name text;
begin
  if auth.uid() is null then
    raise exception 'Anda harus masuk terlebih dahulu.';
  end if;
  if v_caller_role not in ('super_admin', 'school_admin') then
    raise exception 'Hanya Admin Sekolah atau Super Admin yang dapat mengubah tahun ajaran aktif.';
  end if;
  if v_caller_role = 'school_admin' and p_school_id is distinct from v_caller_school then
    raise exception 'Akses ditolak untuk sekolah lain.';
  end if;

  select name into v_year_name
  from public.academic_years
  where id = p_year_id and school_id = p_school_id;

  if not found then
    raise exception 'Tahun ajaran tidak ditemukan.';
  end if;

  update public.academic_years
  set is_active = false
  where school_id = p_school_id and is_active = true;

  update public.academic_years
  set is_active = true
  where id = p_year_id;

  update public.schools
  set academic_year = v_year_name,
      updated_at = now()
  where id = p_school_id;

  return true;
end;
$$;

-- 8. RPC Atomik: Aktifkan Semester (otomatis menyelaraskan tahun ajaran aktif)
create or replace function public.set_active_semester(
  p_school_id uuid,
  p_semester_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller_role public.user_role := public.current_user_role();
  v_caller_school uuid := public.current_user_school_id();
  v_sem_name text;
  v_year_id uuid;
  v_year_name text;
begin
  if auth.uid() is null then
    raise exception 'Anda harus masuk terlebih dahulu.';
  end if;
  if v_caller_role not in ('super_admin', 'school_admin') then
    raise exception 'Hanya Admin Sekolah atau Super Admin yang dapat mengubah semester aktif.';
  end if;
  if v_caller_role = 'school_admin' and p_school_id is distinct from v_caller_school then
    raise exception 'Akses ditolak untuk sekolah lain.';
  end if;

  select s.name, s.academic_year_id, y.name
    into v_sem_name, v_year_id, v_year_name
  from public.semesters s
  join public.academic_years y on y.id = s.academic_year_id
  where s.id = p_semester_id and s.school_id = p_school_id;

  if not found then
    raise exception 'Semester tidak ditemukan.';
  end if;

  update public.semesters set is_active = false where school_id = p_school_id and is_active = true;
  update public.semesters set is_active = true where id = p_semester_id;

  update public.academic_years set is_active = false where school_id = p_school_id and is_active = true;
  update public.academic_years set is_active = true where id = v_year_id;

  update public.schools
  set academic_year = v_year_name,
      active_semester = v_sem_name,
      updated_at = now()
  where id = p_school_id;

  return true;
end;
$$;

-- 9. RPC: Aktifkan / Nonaktifkan akun anggota oleh Admin Sekolah / Super Admin (tidak mengubah role)
create or replace function public.set_account_active_status(
  p_profile_id uuid,
  p_is_active boolean
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller_id uuid := auth.uid();
  v_caller_role public.user_role := public.current_user_role();
  v_caller_school uuid := public.current_user_school_id();
  v_target public.profiles%rowtype;
begin
  if v_caller_id is null then
    raise exception 'Anda harus masuk terlebih dahulu.';
  end if;
  if v_caller_role not in ('super_admin', 'school_admin') then
    raise exception 'Hanya pengelola berwenang yang dapat mengubah status akun.';
  end if;
  if p_profile_id = v_caller_id then
    raise exception 'Anda tidak dapat menonaktifkan akun Anda sendiri.';
  end if;

  select * into v_target from public.profiles where id = p_profile_id;
  if not found then
    raise exception 'Profil akun tidak ditemukan.';
  end if;
  if v_target.role = 'super_admin' then
    raise exception 'Status akun Super Admin tidak dapat diubah dari menu ini.';
  end if;
  if v_caller_role = 'school_admin' then
    if v_target.school_id is distinct from v_caller_school or v_target.role = 'school_admin' then
      raise exception 'Admin Sekolah hanya dapat mengatur akun guru dan siswa di sekolahnya.';
    end if;
  end if;

  update public.profiles
  set is_active = p_is_active
  where id = p_profile_id;

  return true;
end;
$$;

-- Hak akses tabel & RPC
grant select, insert, update, delete on table
  public.academic_years,
  public.semesters,
  public.announcements,
  public.announcement_reads
to authenticated;
revoke all on table
  public.academic_years,
  public.semesters,
  public.announcements,
  public.announcement_reads
from anon;

revoke execute on function public.set_active_academic_year(uuid, uuid) from public, anon;
grant execute on function public.set_active_academic_year(uuid, uuid) to authenticated;

revoke execute on function public.set_active_semester(uuid, uuid) from public, anon;
grant execute on function public.set_active_semester(uuid, uuid) to authenticated;

revoke execute on function public.set_account_active_status(uuid, boolean) from public, anon;
grant execute on function public.set_account_active_status(uuid, boolean) to authenticated;

notify pgrst, 'reload schema';

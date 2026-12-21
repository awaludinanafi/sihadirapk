-- SIHADIR: Patch Pengamanan & Hak Akses Peran (Idempoten / Tidak Menghapus Tabel atau Data)
-- Jalankan file ini di Supabase SQL Editor (mode Database / PostgreSQL, BUKAN Logs).

-- 1. Pastikan hak akses dasar schema & tabel tersedia untuk pengguna terautentikasi
--    (Pembatasan baris tetap dikendalikan ketat oleh Row Level Security / RLS di bawah)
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

-- Pastikan peran anon tidak dapat membaca atau mengubah tabel aplikasi secara langsung
revoke all on table
  public.schools,
  public.profiles,
  public.teachers,
  public.classrooms,
  public.students,
  public.schedules,
  public.attendance_records
from anon;

-- 2. Amankan search_path pada seluruh fungsi SECURITY DEFINER
create or replace function public.current_user_school_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select school_id from public.profiles where id = auth.uid()
$$;

create or replace function public.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid()
$$;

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
       or new.email is distinct from old.email then
      raise exception 'Perubahan peran, sekolah, atau email akun hanya dapat dilakukan oleh pengelola berwenang.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_role_self_elevation on public.profiles;
create trigger trg_prevent_role_self_elevation
  before update on public.profiles
  for each row execute function public.prevent_role_self_elevation();

-- 3. Perketat fungsi pendaftaran sekolah agar tidak dapat menimpa akun/peran yang sudah ada
create or replace function public.register_school_onboarding(
  p_school_name text,
  p_npsn text default null,
  p_npyp text default null,
  p_level public.school_level default 'MTs',
  p_address text default '',
  p_contact_name text default ''
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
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

revoke execute on function public.register_school_onboarding(text, text, text, public.school_level, text, text) from public, anon;
grant execute on function public.register_school_onboarding(text, text, text, public.school_level, text, text) to authenticated;

-- 4. Perketat RLS SELECT pada students & attendance_records agar guru & siswa sesuai kewenangan
drop policy if exists "Akses data siswa sesuai sekolah" on public.students;
drop policy if exists "Akses data siswa sesuai sekolah dan peran" on public.students;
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

drop policy if exists "Baca absensi sesuai peran dan sekolah" on public.attendance_records;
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

-- Proteksi kolom sensitif pada schools agar admin sekolah tidak dapat mengubah status atau email admin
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

drop policy if exists "Catat absensi oleh admin sekolah atau guru sekolah terkait" on public.attendance_records;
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
      or exists (
        select 1 from public.schedules s
        join public.teachers t on t.id = s.teacher_id
        where s.school_id = attendance_records.school_id
          and s.classroom_id = attendance_records.classroom_id
          and t.profile_id = auth.uid()
          and (attendance_records.schedule_id is null or s.id = attendance_records.schedule_id)
      )
    )
  );

drop policy if exists "Perbarui absensi oleh admin sekolah atau pencatat" on public.attendance_records;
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

-- 5. Bootstrap Super Admin (HANYA dijalankan manual oleh pemilik sistem di SQL Editor)
--    Langkah: buat akun pemilik terlebih dahulu di Authentication -> Users (atau halaman Daftar/Login),
--    lalu hapus komentar "--" di bawah dan ganti alamat emailnya:
--
-- insert into public.profiles (id, school_id, full_name, email, role)
-- select id, null, coalesce(raw_user_meta_data->>'full_name', 'Super Admin SIHADIR'), lower(email), 'super_admin'
-- from auth.users
-- where lower(email) = 'EMAIL_PEMILIK@domain.com'
-- on conflict (id) do update
--   set role = 'super_admin',
--       school_id = null;

notify pgrst, 'reload schema';

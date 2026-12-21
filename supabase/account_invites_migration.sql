-- SIHADIR: Migrasi Aktivasi Akun Mandiri Guru & Siswa (Idempoten / Non-Destruktif)
-- Jalankan file ini di Supabase SQL Editor (mode Database / PostgreSQL, BUKAN Logs).
-- Memungkinkan Admin Sekolah membuat kode aktivasi sekali pakai untuk Guru & Siswa
-- sehingga masing-masing dapat login dengan email & password sendiri tanpa akses SQL Editor.

create extension if not exists "pgcrypto";

-- 1. Tambah kolom email opsional pada tabel students (agar admin dapat menentukan email login siswa)
alter table public.students
  add column if not exists email text null;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'students_email_format_check'
  ) then
    alter table public.students
      add constraint students_email_format_check
      check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$');
  end if;
end $$;

create unique index if not exists idx_students_school_email_unique
  on public.students (school_id, lower(email))
  where email is not null;

-- 2. Tabel undangan/kode aktivasi akun (kode asli TIDAK PERNAH disimpan; hanya hash SHA-256)
create table if not exists public.account_invites (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  target_role public.user_role not null check (target_role in ('teacher', 'student')),
  teacher_id uuid null references public.teachers(id) on delete cascade,
  student_id uuid null references public.students(id) on delete cascade,
  target_email text null,
  code_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz null,
  created_by uuid null references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  check (
    (target_role = 'teacher' and teacher_id is not null and student_id is null)
    or (target_role = 'student' and student_id is not null and teacher_id is null)
  )
);

create index if not exists idx_account_invites_school on public.account_invites(school_id);
create index if not exists idx_account_invites_teacher on public.account_invites(teacher_id) where used_at is null;
create index if not exists idx_account_invites_student on public.account_invites(student_id) where used_at is null;

alter table public.account_invites enable row level security;

-- Tolak akses langsung tabel dari anon & authenticated; seluruh akses melalui RPC tervalidasi
revoke all on table public.account_invites from public, anon, authenticated;

-- 3. RPC: Admin Sekolah / Super Admin membuat (atau mereset) kode aktivasi 1x pakai (berlaku 7 hari)
create or replace function public.create_member_invite(
  p_role text,
  p_target_id uuid,
  p_email text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_caller_id uuid := auth.uid();
  v_caller_role public.user_role;
  v_caller_school_id uuid;
  v_school_id uuid;
  v_target_email text;
  v_full_name text;
  v_profile_id uuid;
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_bytes bytea;
  v_raw_code text := '';
  v_formatted_code text;
  v_code_hash text;
  v_expires_at timestamptz := now() + interval '7 days';
  v_invite_id uuid;
  v_i integer;
begin
  if v_caller_id is null then
    raise exception 'Anda harus masuk terlebih dahulu.';
  end if;

  select role, school_id into v_caller_role, v_caller_school_id
  from public.profiles
  where id = v_caller_id;

  if v_caller_role is null or v_caller_role not in ('super_admin', 'school_admin') then
    raise exception 'Hanya Admin Sekolah atau Super Admin yang dapat membuat kode aktivasi.';
  end if;

  if p_role = 'teacher' then
    select school_id, lower(email), full_name, profile_id
      into v_school_id, v_target_email, v_full_name, v_profile_id
    from public.teachers
    where id = p_target_id;

    if not found then
      raise exception 'Data guru tidak ditemukan.';
    end if;

    if v_caller_role = 'school_admin' and v_school_id is distinct from v_caller_school_id then
      raise exception 'Anda hanya dapat membuat kode untuk guru di sekolah Anda sendiri.';
    end if;

    if v_profile_id is not null then
      raise exception 'Akun login guru ini sudah aktif.';
    end if;

    delete from public.account_invites
    where teacher_id = p_target_id and used_at is null;

  elsif p_role = 'student' then
    select school_id, lower(email), full_name, profile_id
      into v_school_id, v_target_email, v_full_name, v_profile_id
    from public.students
    where id = p_target_id;

    if not found then
      raise exception 'Data siswa tidak ditemukan.';
    end if;

    if v_caller_role = 'school_admin' and v_school_id is distinct from v_caller_school_id then
      raise exception 'Anda hanya dapat membuat kode untuk siswa di sekolah Anda sendiri.';
    end if;

    if v_profile_id is not null then
      raise exception 'Akun login siswa ini sudah aktif.';
    end if;

    if nullif(trim(coalesce(p_email, '')), '') is not null then
      v_target_email := lower(trim(p_email));
      if v_target_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
        raise exception 'Format email siswa tidak valid.';
      end if;
      update public.students
      set email = v_target_email
      where id = p_target_id;
    end if;

    delete from public.account_invites
    where student_id = p_target_id and used_at is null;

  else
    raise exception 'Peran undangan tidak valid. Hanya teacher atau student yang didukung.';
  end if;

  -- Buat 12 karakter acak aman (XXXX-XXXX-XXXX)
  v_bytes := gen_random_bytes(12);
  for v_i in 0..11 loop
    v_raw_code := v_raw_code || substr(v_alphabet, (get_byte(v_bytes, v_i) % length(v_alphabet)) + 1, 1);
  end loop;

  v_formatted_code := substr(v_raw_code, 1, 4) || '-' || substr(v_raw_code, 5, 4) || '-' || substr(v_raw_code, 9, 4);
  v_code_hash := encode(digest(v_raw_code, 'sha256'), 'hex');

  insert into public.account_invites (
    school_id,
    target_role,
    teacher_id,
    student_id,
    target_email,
    code_hash,
    expires_at,
    created_by
  )
  values (
    v_school_id,
    p_role::public.user_role,
    case when p_role = 'teacher' then p_target_id else null end,
    case when p_role = 'student' then p_target_id else null end,
    v_target_email,
    v_code_hash,
    v_expires_at,
    v_caller_id
  )
  returning id into v_invite_id;

  return jsonb_build_object(
    'invite_id', v_invite_id,
    'code', v_formatted_code,
    'target_role', p_role,
    'target_email', v_target_email,
    'full_name', v_full_name,
    'expires_at', v_expires_at
  );
end;
$$;

-- 4. RPC: Daftar status undangan aktif (tanpa code_hash) untuk sekolah tertentu
create or replace function public.list_school_invites(p_school_id uuid)
returns table (
  id uuid,
  target_role public.user_role,
  teacher_id uuid,
  student_id uuid,
  target_email text,
  expires_at timestamptz,
  used_at timestamptz,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller_id uuid := auth.uid();
  v_caller_role public.user_role;
  v_caller_school_id uuid;
begin
  if v_caller_id is null then
    raise exception 'Anda harus masuk terlebih dahulu.';
  end if;

  select p.role, p.school_id into v_caller_role, v_caller_school_id
  from public.profiles p
  where p.id = v_caller_id;

  if v_caller_role is null or v_caller_role not in ('super_admin', 'school_admin') then
    return;
  end if;

  if v_caller_role = 'school_admin' and p_school_id is distinct from v_caller_school_id then
    raise exception 'Akses ditolak untuk sekolah lain.';
  end if;

  return query
  select
    ai.id,
    ai.target_role,
    ai.teacher_id,
    ai.student_id,
    ai.target_email,
    ai.expires_at,
    ai.used_at,
    ai.created_at
  from public.account_invites ai
  where ai.school_id = p_school_id
    and ai.used_at is null
    and ai.expires_at > now()
  order by ai.created_at desc;
end;
$$;

-- 5. RPC: Batalkan kode aktivasi yang belum terpakai
create or replace function public.revoke_member_invite(
  p_role text,
  p_target_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller_id uuid := auth.uid();
  v_caller_role public.user_role;
  v_caller_school_id uuid;
begin
  if v_caller_id is null then
    raise exception 'Anda harus masuk terlebih dahulu.';
  end if;

  select role, school_id into v_caller_role, v_caller_school_id
  from public.profiles
  where id = v_caller_id;

  if v_caller_role is null or v_caller_role not in ('super_admin', 'school_admin') then
    raise exception 'Hanya Admin Sekolah atau Super Admin yang dapat membatalkan kode.';
  end if;

  if p_role = 'teacher' then
    delete from public.account_invites
    where teacher_id = p_target_id
      and used_at is null
      and (v_caller_role = 'super_admin' or school_id = v_caller_school_id);
  elsif p_role = 'student' then
    delete from public.account_invites
    where student_id = p_target_id
      and used_at is null
      and (v_caller_role = 'super_admin' or school_id = v_caller_school_id);
  else
    raise exception 'Peran undangan tidak valid.';
  end if;

  return true;
end;
$$;

-- 6. RPC: Klaim & aktifkan akun Guru/Siswa dengan kode sekali pakai setelah Auth login/signUp
create or replace function public.activate_member_account(p_invite_code text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user_id uuid := auth.uid();
  v_auth_email text;
  v_norm_code text;
  v_code_hash text;
  v_invite public.account_invites%rowtype;
  v_existing_profile public.profiles%rowtype;
  v_full_name text;
begin
  if v_user_id is null then
    raise exception 'Sesi autentikasi tidak ditemukan. Silakan ulangi proses aktivasi.';
  end if;

  select lower(email) into v_auth_email from auth.users where id = v_user_id;
  if v_auth_email is null then
    raise exception 'Email akun tidak ditemukan.';
  end if;

  v_norm_code := upper(regexp_replace(coalesce(p_invite_code, ''), '[^A-Za-z0-9]', '', 'g'));
  if char_length(v_norm_code) <> 12 then
    raise exception 'Format kode aktivasi harus terdiri dari 12 karakter (contoh: XXXX-XXXX-XXXX).';
  end if;

  v_code_hash := encode(digest(v_norm_code, 'sha256'), 'hex');

  select * into v_invite
  from public.account_invites
  where code_hash = v_code_hash
  for update;

  if not found then
    raise exception 'Kode aktivasi tidak ditemukan atau sudah pernah digunakan.';
  end if;

  if v_invite.used_at is not null then
    raise exception 'Kode aktivasi ini sudah pernah digunakan.';
  end if;

  if v_invite.expires_at <= now() then
    raise exception 'Kode aktivasi sudah kedaluwarsa. Minta Admin Sekolah membuat kode baru.';
  end if;

  -- Proteksi: jangan menimpa akun Super Admin, Admin Sekolah, atau akun sekolah lain
  select * into v_existing_profile from public.profiles where id = v_user_id;
  if found then
    if v_existing_profile.role in ('super_admin', 'school_admin') then
      raise exception 'Akun ini sudah terdaftar sebagai pengelola dan tidak dapat diubah menjadi guru atau siswa.';
    end if;
    if v_existing_profile.school_id is not null and v_existing_profile.school_id <> v_invite.school_id then
      raise exception 'Akun email ini sudah terhubung dengan sekolah lain.';
    end if;
  end if;

  -- Pastikan email cocok bila Admin Sekolah telah menetapkan email tujuan
  if v_invite.target_email is not null and lower(v_auth_email) <> lower(v_invite.target_email) then
    raise exception 'Email yang Anda gunakan tidak sesuai dengan email undangan yang terdaftar (%).', v_invite.target_email;
  end if;

  if v_invite.target_role = 'teacher' then
    select full_name into v_full_name
    from public.teachers
    where id = v_invite.teacher_id and profile_id is null;

    if not found then
      raise exception 'Data guru tidak ditemukan atau sudah terhubung ke akun lain.';
    end if;

    insert into public.profiles (id, school_id, full_name, email, role)
    values (v_user_id, v_invite.school_id, v_full_name, v_auth_email, 'teacher')
    on conflict (id) do update
      set school_id = excluded.school_id,
          full_name = excluded.full_name,
          email = excluded.email,
          role = 'teacher'
      where public.profiles.role not in ('super_admin', 'school_admin');

    update public.teachers
    set profile_id = v_user_id
    where id = v_invite.teacher_id;

  elsif v_invite.target_role = 'student' then
    select full_name into v_full_name
    from public.students
    where id = v_invite.student_id and profile_id is null;

    if not found then
      raise exception 'Data siswa tidak ditemukan atau sudah terhubung ke akun lain.';
    end if;

    insert into public.profiles (id, school_id, full_name, email, role)
    values (v_user_id, v_invite.school_id, v_full_name, v_auth_email, 'student')
    on conflict (id) do update
      set school_id = excluded.school_id,
          full_name = excluded.full_name,
          email = excluded.email,
          role = 'student'
      where public.profiles.role not in ('super_admin', 'school_admin');

    update public.students
    set profile_id = v_user_id,
        email = coalesce(email, v_auth_email)
    where id = v_invite.student_id;
  end if;

  -- Tandai kode telah terpakai & hapus hash asli agar tidak dapat dipakai ulang
  update public.account_invites
  set used_at = now(),
      code_hash = 'CONSUMED-' || gen_random_uuid()::text
  where id = v_invite.id;

  return jsonb_build_object(
    'role', v_invite.target_role,
    'school_id', v_invite.school_id,
    'full_name', v_full_name,
    'target_id', coalesce(v_invite.teacher_id, v_invite.student_id)
  );
end;
$$;

revoke execute on function public.create_member_invite(text, uuid, text) from public, anon;
grant execute on function public.create_member_invite(text, uuid, text) to authenticated;

revoke execute on function public.list_school_invites(uuid) from public, anon;
grant execute on function public.list_school_invites(uuid) to authenticated;

revoke execute on function public.revoke_member_invite(text, uuid) from public, anon;
grant execute on function public.revoke_member_invite(text, uuid) to authenticated;

revoke execute on function public.activate_member_account(text) from public, anon;
grant execute on function public.activate_member_account(text) to authenticated;

notify pgrst, 'reload schema';

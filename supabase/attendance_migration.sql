-- SIHADIR: Migrasi Aditif Modul Jadwal Pelajaran & Absensi Guru (Aman / Non-Destruktif)
-- Jalankan di Supabase SQL Editor (mode Database / PostgreSQL, BUKAN Logs).

-- 1. Enum & tabel absensi guru
do $$
begin
  if not exists (select 1 from pg_type where typname = 'teacher_attendance_status') then
    create type public.teacher_attendance_status as enum ('hadir', 'izin', 'sakit', 'tidak_hadir');
  end if;
end $$;

create table if not exists public.teacher_attendance_records (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  teacher_id uuid not null references public.teachers(id) on delete cascade,
  attendance_date date not null default current_date,
  status public.teacher_attendance_status not null,
  notes text,
  recorded_by uuid references public.profiles(id) on delete set null,
  recorded_at timestamptz not null default now(),
  unique (school_id, teacher_id, attendance_date)
);

create index if not exists idx_teacher_attendance_school_date
  on public.teacher_attendance_records(school_id, attendance_date desc);

-- Cegah duplikasi absensi siswa ketika schedule_id bernilai NULL
create unique index if not exists idx_attendance_unique_no_schedule
  on public.attendance_records(school_id, student_id, attendance_date)
  where schedule_id is null;

alter table public.teacher_attendance_records enable row level security;

grant select, insert, update, delete on table public.teacher_attendance_records to authenticated;
revoke all on table public.teacher_attendance_records from anon;

drop policy if exists "Baca absensi guru sesuai peran dan sekolah" on public.teacher_attendance_records;
create policy "Baca absensi guru sesuai peran dan sekolah"
  on public.teacher_attendance_records for select
  using (
    public.current_user_role() = 'super_admin'
    or (
      school_id = public.current_user_school_id()
      and (
        public.current_user_role() = 'school_admin'
        or exists (
          select 1 from public.teachers t
          where t.id = teacher_attendance_records.teacher_id
            and (
              t.profile_id = auth.uid()
              or lower(t.email) = lower(coalesce((select email from public.profiles where id = auth.uid()), ''))
            )
        )
      )
    )
  );

drop policy if exists "Catat absensi guru oleh admin atau guru sendiri" on public.teacher_attendance_records;
create policy "Catat absensi guru oleh admin atau guru sendiri"
  on public.teacher_attendance_records for insert
  with check (
    school_id = public.current_user_school_id()
    and (
      public.current_user_role() = 'school_admin'
      or (
        public.current_user_role() = 'teacher'
        and exists (
          select 1 from public.teachers t
          where t.id = teacher_attendance_records.teacher_id
            and (
              t.profile_id = auth.uid()
              or lower(t.email) = lower(coalesce((select email from public.profiles where id = auth.uid()), ''))
            )
        )
      )
    )
  );

drop policy if exists "Ubah absensi guru oleh admin atau guru sendiri" on public.teacher_attendance_records;
create policy "Ubah absensi guru oleh admin atau guru sendiri"
  on public.teacher_attendance_records for update
  using (
    school_id = public.current_user_school_id()
    and (
      public.current_user_role() = 'school_admin'
      or (
        public.current_user_role() = 'teacher'
        and exists (
          select 1 from public.teachers t
          where t.id = teacher_attendance_records.teacher_id
            and (
              t.profile_id = auth.uid()
              or lower(t.email) = lower(coalesce((select email from public.profiles where id = auth.uid()), ''))
            )
        )
      )
    )
  );

-- 2. Trigger validasi anti-bentrok jadwal di level PostgreSQL (kelas & guru sama pada jam bertabrakan)
create or replace function public.prevent_schedule_conflict()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_conflict_subject text;
begin
  if new.end_time <= new.start_time then
    raise exception 'Jam selesai harus lebih besar dari jam mulai.';
  end if;

  select subject_or_activity into v_conflict_subject
  from public.schedules
  where school_id = new.school_id
    and day_of_week = new.day_of_week
    and id is distinct from new.id
    and new.start_time < end_time
    and new.end_time > start_time
    and (classroom_id = new.classroom_id or teacher_id = new.teacher_id)
  limit 1;

  if found then
    raise exception 'Jadwal bentrok dengan mata pelajaran "%" pada hari dan jam yang sama.', v_conflict_subject;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_prevent_schedule_conflict on public.schedules;
create trigger trg_prevent_schedule_conflict
  before insert or update on public.schedules
  for each row execute function public.prevent_schedule_conflict();

notify pgrst, 'reload schema';

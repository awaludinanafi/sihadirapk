import { useEffect, useState } from 'react';
import { Check, CheckCheck, Clock, Inbox, Save } from 'lucide-react';
import type {
  AttendanceRecord,
  AttendanceStatus,
  Classroom,
  Profile,
  School,
  Student,
  SubjectSchedule,
  Teacher,
  TeacherAttendanceRecord,
  TeacherAttendanceStatus,
} from '../../types/database';
import {
  fetchAttendanceRecords,
  fetchClassrooms,
  fetchSchedules,
  fetchSchools,
  fetchStudents,
  fetchTeacherAttendanceRecords,
  fetchTeachers,
  isSupabaseConfigured,
  upsertAttendanceBatch,
  upsertTeacherAttendance,
} from '../../lib/supabase';
import { formatIdTime } from '../../lib/attendanceAnalytics';

interface AttendanceManagerViewProps {
  profile: Profile | null;
  onOpenSupabaseGuide: () => void;
}

const STUDENT_STATUS_OPTIONS: { value: AttendanceStatus; label: string; activeClass: string }[] = [
  { value: 'hadir', label: 'Hadir', activeClass: 'bg-[#0D5C46] text-[#FAF8F3] border-[#0D5C46]' },
  { value: 'izin', label: 'Izin', activeClass: 'bg-[#C4A15A] text-[#17231E] border-[#C4A15A]' },
  { value: 'sakit', label: 'Sakit', activeClass: 'bg-[#1D4ED8] text-[#FFFFFF] border-[#1D4ED8]' },
  { value: 'alpa', label: 'Alpa', activeClass: 'bg-[#B42318] text-[#FFFFFF] border-[#B42318]' },
];

const TEACHER_STATUS_OPTIONS: { value: TeacherAttendanceStatus; label: string; activeClass: string }[] = [
  { value: 'hadir', label: 'Hadir', activeClass: 'bg-[#0D5C46] text-[#FAF8F3] border-[#0D5C46]' },
  { value: 'izin', label: 'Izin', activeClass: 'bg-[#C4A15A] text-[#17231E] border-[#C4A15A]' },
  { value: 'sakit', label: 'Sakit', activeClass: 'bg-[#1D4ED8] text-[#FFFFFF] border-[#1D4ED8]' },
  { value: 'tidak_hadir', label: 'Tidak Hadir', activeClass: 'bg-[#B42318] text-[#FFFFFF] border-[#B42318]' },
];

const DAY_LABELS: Record<number, string> = {
  1: 'Senin',
  2: 'Selasa',
  3: 'Rabu',
  4: 'Kamis',
  5: 'Jumat',
  6: 'Sabtu',
};

function todayISO(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

export function AttendanceManagerView({ profile, onOpenSupabaseGuide }: AttendanceManagerViewProps) {
  const isAdmin = Boolean(
    profile && (profile.role === 'school_admin' || profile.role === 'super_admin')
  );
  const isSuperAdmin = profile?.role === 'super_admin';

  const [activeTab, setActiveTab] = useState<'students' | 'teachers'>('students');
  const [schoolsList, setSchoolsList] = useState<School[]>([]);
  const [schoolId, setSchoolId] = useState<string>(profile?.school_id ?? '');

  const [date, setDate] = useState<string>(todayISO);
  const [classes, setClasses] = useState<Classroom[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [schedules, setSchedules] = useState<SubjectSchedule[]>([]);
  const [savedStudentAtt, setSavedStudentAtt] = useState<AttendanceRecord[]>([]);
  const [savedTeacherAtt, setSavedTeacherAtt] = useState<TeacherAttendanceRecord[]>([]);

  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedScheduleId, setSelectedScheduleId] = useState('');

  // Draft map keyed by student_id
  const [drafts, setDrafts] = useState<Record<string, { status: AttendanceStatus; notes: string }>>({});
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success' | 'info'; message: string } | null>(null);

  // Teacher self-attendance state
  const [myStatus, setMyStatus] = useState<TeacherAttendanceStatus>('hadir');
  const [myNotes, setMyNotes] = useState('');
  const [teacherAttError, setTeacherAttError] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured || !isSuperAdmin) return;
    void fetchSchools().then((res) => {
      if (res.data && res.data.length > 0) {
        setSchoolsList(res.data);
        setSchoolId((prev) => prev || res.data![0].id);
      }
    });
  }, [isSuperAdmin]);

  const loadSchoolData = async (targetSchoolId: string) => {
    const [cRes, tRes, stRes, scRes, attRes, tAttRes] = await Promise.all([
      fetchClassrooms(targetSchoolId),
      fetchTeachers(targetSchoolId),
      fetchStudents(targetSchoolId),
      fetchSchedules(targetSchoolId),
      fetchAttendanceRecords(targetSchoolId),
      fetchTeacherAttendanceRecords(targetSchoolId),
    ]);
    if (cRes.data) {
      setClasses(cRes.data);
      setSelectedClassId((prev) =>
        prev && cRes.data!.some((c) => c.id === prev) ? prev : cRes.data![0]?.id || ''
      );
    }
    if (tRes.data) setTeachers(tRes.data);
    if (stRes.data) setStudents(stRes.data);
    if (scRes.data) setSchedules(scRes.data);
    if (attRes.data) setSavedStudentAtt(attRes.data);
    if (tAttRes.error) {
      setTeacherAttError(tAttRes.error);
      setSavedTeacherAtt([]);
    } else {
      setTeacherAttError(null);
      setSavedTeacherAtt(tAttRes.data ?? []);
    }
  };

  useEffect(() => {
    if (!isSupabaseConfigured || !profile || !schoolId) return;
    void loadSchoolData(schoolId);
  }, [profile, schoolId]);

  const classSchedules = schedules.filter((sc) => sc.classroom_id === selectedClassId);

  // Sync selected schedule when class changes
  useEffect(() => {
    if (classSchedules.length === 0) {
      setSelectedScheduleId('');
      return;
    }
    if (!classSchedules.some((s) => s.id === selectedScheduleId)) {
      setSelectedScheduleId(classSchedules[0].id);
    }
  }, [selectedClassId, schedules]);

  const classStudents = students.filter(
    (s) => s.classroom_id === selectedClassId && s.is_active
  );

  // Pre-fill drafts from already saved attendance records so duplicates are prevented
  useEffect(() => {
    const next: Record<string, { status: AttendanceStatus; notes: string }> = {};
    for (const st of classStudents) {
      const existing = savedStudentAtt.find(
        (rec) =>
          rec.student_id === st.id &&
          rec.attendance_date === date &&
          rec.classroom_id === selectedClassId &&
          (selectedScheduleId ? rec.schedule_id === selectedScheduleId : rec.schedule_id === null)
      );
      next[st.id] = {
        status: existing?.status ?? 'hadir',
        notes: existing?.notes ?? '',
      };
    }
    setDrafts(next);
  }, [selectedClassId, selectedScheduleId, date, savedStudentAtt, students]);

  const existingCountForSlot = savedStudentAtt.filter(
    (rec) =>
      rec.attendance_date === date &&
      rec.classroom_id === selectedClassId &&
      (selectedScheduleId ? rec.schedule_id === selectedScheduleId : rec.schedule_id === null)
  ).length;

  const setStudentDraft = (studentId: string, patch: Partial<{ status: AttendanceStatus; notes: string }>) => {
    setDrafts((prev) => ({
      ...prev,
      [studentId]: {
        status: prev[studentId]?.status ?? 'hadir',
        notes: prev[studentId]?.notes ?? '',
        ...patch,
      },
    }));
  };

  const markAllPresent = () => {
    const next: Record<string, { status: AttendanceStatus; notes: string }> = {};
    for (const st of classStudents) {
      next[st.id] = { status: 'hadir', notes: drafts[st.id]?.notes ?? '' };
    }
    setDrafts(next);
  };

  const handleSaveStudentAttendance = async () => {
    setFeedback(null);
    if (!profile || !schoolId) {
      setFeedback({ type: 'error', message: 'Sesi pengguna atau sekolah belum terhubung.' });
      return;
    }
    if (!selectedClassId) {
      setFeedback({ type: 'error', message: 'Pilih kelas terlebih dahulu.' });
      return;
    }
    if (!selectedScheduleId) {
      setFeedback({
        type: 'error',
        message: 'Pilih jadwal pelajaran terlebih dahulu agar tidak terjadi pencatatan ganda.',
      });
      return;
    }
    if (classStudents.length === 0) {
      setFeedback({ type: 'error', message: 'Tidak ada siswa aktif pada kelas ini.' });
      return;
    }

    setSaving(true);
    const rows = classStudents.map((st) => ({
      school_id: schoolId,
      student_id: st.id,
      classroom_id: selectedClassId,
      schedule_id: selectedScheduleId,
      attendance_date: date,
      status: drafts[st.id]?.status ?? 'hadir',
      notes: drafts[st.id]?.notes.trim() || null,
      recorded_by: profile.id,
    }));

    const res = await upsertAttendanceBatch(rows);
    setSaving(false);

    if (res.error) {
      setFeedback({ type: 'error', message: res.error });
      return;
    }

    const updated = await fetchAttendanceRecords(schoolId);
    if (updated.data) setSavedStudentAtt(updated.data);
    setFeedback({
      type: 'success',
      message: `Absensi ${rows.length} siswa untuk tanggal ${date} berhasil disimpan.`,
    });
  };

  // Teacher self-attendance lookup
  const myTeacherRecord = teachers.find(
    (t) =>
      profile &&
      (t.profile_id === profile.id || t.email.toLowerCase() === profile.email.toLowerCase())
  );
  const existingMyAtt = myTeacherRecord
    ? savedTeacherAtt.find((r) => r.teacher_id === myTeacherRecord.id && r.attendance_date === date)
    : undefined;

  useEffect(() => {
    if (existingMyAtt) {
      setMyStatus(existingMyAtt.status);
      setMyNotes(existingMyAtt.notes ?? '');
    } else {
      setMyStatus('hadir');
      setMyNotes('');
    }
  }, [existingMyAtt?.id, date]);

  const handleSaveTeacherAttendance = async (targetTeacherId: string, status: TeacherAttendanceStatus, notes: string) => {
    setFeedback(null);
    if (!profile || !schoolId) return;
    setSaving(true);
    const res = await upsertTeacherAttendance({
      school_id: schoolId,
      teacher_id: targetTeacherId,
      attendance_date: date,
      status,
      notes: notes.trim() || null,
      recorded_by: profile.id,
    });
    setSaving(false);
    if (res.error) {
      setFeedback({ type: 'error', message: res.error });
      return;
    }
    const updated = await fetchTeacherAttendanceRecords(schoolId);
    if (updated.data) setSavedTeacherAtt(updated.data);
    setFeedback({
      type: 'success',
      message: `Kehadiran guru tanggal ${date} berhasil disimpan.`,
    });
  };

  const teacherNameMap = new Map(teachers.map((t) => [t.id, t.full_name]));

  return (
    <div className="space-y-5">
      {/* Mode Switch + Date & School */}
      <div className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#F2EFE7] border border-[#E4DFD3] rounded-lg w-fit">
            <button
              type="button"
              onClick={() => {
                setActiveTab('students');
                setFeedback(null);
              }}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                activeTab === 'students'
                  ? 'bg-[#FFFFFF] text-[#0D5C46] shadow-xs'
                  : 'text-[#52615A] hover:text-[#17231E]'
              }`}
            >
              Absensi Siswa
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('teachers');
                setFeedback(null);
              }}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                activeTab === 'teachers'
                  ? 'bg-[#FFFFFF] text-[#0D5C46] shadow-xs'
                  : 'text-[#52615A] hover:text-[#17231E]'
              }`}
            >
              Absensi Guru
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isSuperAdmin && schoolsList.length > 0 && (
              <select
                value={schoolId}
                onChange={(e) => setSchoolId(e.target.value)}
                aria-label="Pilih sekolah"
                className="px-3 py-2 text-sm bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
              >
                {schoolsList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            )}
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              aria-label="Tanggal absensi"
              className="px-3.5 py-2 text-sm font-mono bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
            />
          </div>
        </div>

        {activeTab === 'students' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#52615A] mb-1">Kelas</label>
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
              >
                <option value="">Pilih kelas...</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.academic_year})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#52615A] mb-1">
                Jadwal Pelajaran
              </label>
              <select
                value={selectedScheduleId}
                onChange={(e) => setSelectedScheduleId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
              >
                <option value="">Pilih jadwal...</option>
                {classSchedules.map((sc) => (
                  <option key={sc.id} value={sc.id}>
                    {DAY_LABELS[sc.day_of_week]} · {sc.start_time.slice(0, 5)}–{sc.end_time.slice(0, 5)} ·{' '}
                    {sc.subject_or_activity} ({teacherNameMap.get(sc.teacher_id) ?? '—'})
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {feedback && (
          <div
            role="status"
            className={`p-3.5 rounded-lg text-xs leading-relaxed border flex items-center gap-2 ${
              feedback.type === 'error'
                ? 'bg-[#FEF3F2] border-[#FECDCA] text-[#B42318]'
                : feedback.type === 'success'
                  ? 'bg-[#E7F0EC] border-[#0D5C46]/30 text-[#094132]'
                  : 'bg-[#F3ECDA]/70 border-[#C4A15A]/45 text-[#5B4519]'
            }`}
          >
            {feedback.type === 'success' && <Check className="w-4 h-4 shrink-0" />}
            <span>{feedback.message}</span>
          </div>
        )}
      </div>

      {/* Tab 1: Student Attendance */}
      {activeTab === 'students' && (
        <div className="space-y-4">
          {classStudents.length > 0 && selectedScheduleId && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="text-xs text-[#52615A] flex items-center gap-2">
                <Clock className="w-3.5 h-3.5 text-[#0D5C46]" />
                {existingCountForSlot > 0 ? (
                  <span className="text-[#094132] font-medium">
                    {existingCountForSlot} data sudah tersimpan untuk jadwal &amp; tanggal ini (menyimpan ulang akan memperbarui).
                  </span>
                ) : (
                  <span>{classStudents.length} siswa siap diabsen.</span>
                )}
              </div>
              <button
                type="button"
                onClick={markAllPresent}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0D5C46] border border-[#0D5C46]/35 hover:bg-[#E7F0EC]/60 rounded-lg cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Semua Hadir
              </button>
            </div>
          )}

          {classStudents.length > 0 ? (
            <div className="space-y-3">
              {classStudents.map((st, idx) => {
                const current = drafts[st.id] ?? { status: 'hadir' as AttendanceStatus, notes: '' };
                return (
                  <div
                    key={st.id}
                    className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl p-4 flex flex-col gap-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#17231E]">
                          {idx + 1}. {st.full_name}
                        </p>
                        <p className="text-xs font-mono text-[#78867F] mt-0.5">
                          NIS: {st.nis_nisn} · {st.gender === 'L' ? 'Laki-laki' : 'Perempuan'}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-2">
                      {STUDENT_STATUS_OPTIONS.map((opt) => {
                        const active = current.status === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setStudentDraft(st.id, { status: opt.value })}
                            className={`py-2.5 px-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                              active
                                ? opt.activeClass
                                : 'bg-[#FAF8F3] text-[#52615A] border-[#E4DFD3] hover:border-[#0D5C46]/40'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>

                    <input
                      type="text"
                      value={current.notes}
                      onChange={(e) => setStudentDraft(st.id, { notes: e.target.value })}
                      placeholder="Catatan tambahan (opsional)..."
                      className="w-full px-3 py-2 text-xs bg-[#FAF8F3] border border-[#E4DFD3] focus:border-[#0D5C46] rounded-lg focus:outline-none"
                    />
                  </div>
                );
              })}

              <div className="sticky bottom-4 z-10 pt-2">
                <button
                  type="button"
                  disabled={saving || !selectedScheduleId}
                  onClick={() => void handleSaveStudentAttendance()}
                  className="w-full sm:w-auto sm:ml-auto flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-semibold text-[#FAF8F3] bg-[#0D5C46] hover:bg-[#094132] disabled:opacity-60 rounded-xl shadow-lg cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  {saving ? 'Menyimpan Absensi...' : 'Simpan Absensi'}
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl px-6 py-14 text-center">
              <div className="max-w-sm mx-auto flex flex-col items-center">
                <div className="w-11 h-11 rounded-full bg-[#F2EFE7] border border-[#E4DFD3] flex items-center justify-center text-[#0D5C46] mb-3">
                  <Inbox className="w-5 h-5" strokeWidth={1.6} />
                </div>
                <p className="text-sm font-semibold text-[#17231E]">Belum ada siswa pada kelas ini</p>
                <p className="mt-1 text-xs text-[#52615A]">
                  Pilih kelas yang memiliki siswa aktif, atau tambahkan siswa dan jadwal pelajaran terlebih dahulu.
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Teacher Attendance */}
      {activeTab === 'teachers' && (
        <div className="space-y-4">
          {teacherAttError && (
            <div className="p-4 rounded-xl bg-[#FEF3F2] border border-[#FECDCA] text-xs text-[#B42318] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span>{teacherAttError}</span>
              <button
                type="button"
                onClick={onOpenSupabaseGuide}
                className="font-semibold underline underline-offset-2 shrink-0 cursor-pointer"
              >
                Buka Panduan Migrasi
              </button>
            </div>
          )}

          {/* Self check-in card for teacher */}
          {myTeacherRecord && (
            <div className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-[#17231E]">Kehadiran Saya</h3>
                  <p className="text-xs text-[#52615A] mt-0.5">
                    {myTeacherRecord.full_name} · Tanggal {date}
                  </p>
                </div>
                {existingMyAtt && (
                  <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-[#E7F0EC] text-[#094132]">
                    Tercatat {formatIdTime(existingMyAtt.recorded_at)}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {TEACHER_STATUS_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setMyStatus(opt.value)}
                    className={`py-2.5 px-3 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                      myStatus === opt.value
                        ? opt.activeClass
                        : 'bg-[#FAF8F3] text-[#52615A] border-[#E4DFD3]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={myNotes}
                onChange={(e) => setMyNotes(e.target.value)}
                placeholder="Catatan kehadiran (opsional)..."
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
              />
              <button
                type="button"
                disabled={saving || Boolean(teacherAttError)}
                onClick={() => void handleSaveTeacherAttendance(myTeacherRecord.id, myStatus, myNotes)}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#FAF8F3] bg-[#0D5C46] hover:bg-[#094132] disabled:opacity-60 rounded-lg cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Menyimpan...' : 'Simpan Kehadiran Saya'}
              </button>
            </div>
          )}

          {/* Admin view: all teachers attendance for selected date */}
          {isAdmin && (
            <div className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E4DFD3] flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#17231E]">
                  Daftar Kehadiran Guru · {date}
                </h3>
                <span className="text-xs text-[#52615A] tabular-nums">{teachers.length} guru</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F2EFE7]/75 border-b border-[#E4DFD3] text-xs font-semibold text-[#52615A]">
                      <th className="px-4 py-3 whitespace-nowrap">Nama Guru</th>
                      <th className="px-4 py-3 whitespace-nowrap">Status</th>
                      <th className="px-4 py-3 whitespace-nowrap">Waktu Catat</th>
                      <th className="px-4 py-3 whitespace-nowrap">Catatan</th>
                      <th className="px-4 py-3 text-right whitespace-nowrap">Catat Cepat</th>
                    </tr>
                  </thead>
                  <tbody>
                    {teachers.length > 0 ? (
                      teachers.map((t) => {
                        const rec = savedTeacherAtt.find(
                          (r) => r.teacher_id === t.id && r.attendance_date === date
                        );
                        return (
                          <tr
                            key={t.id}
                            className="border-b border-[#E4DFD3]/70 last:border-b-0 text-sm hover:bg-[#FAF8F3]"
                          >
                            <td className="px-4 py-3 font-medium text-[#17231E] whitespace-nowrap">
                              {t.full_name}
                            </td>
                            <td className="px-4 py-3 text-xs whitespace-nowrap">
                              {rec ? (
                                <span className="px-2.5 py-0.5 rounded-full font-medium bg-[#E7F0EC] text-[#094132] capitalize">
                                  {rec.status.replace('_', ' ')}
                                </span>
                              ) : (
                                <span className="text-[#78867F]">Belum tercatat</span>
                              )}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-[#52615A] whitespace-nowrap">
                              {rec ? formatIdTime(rec.recorded_at) : '—'}
                            </td>
                            <td className="px-4 py-3 text-xs text-[#52615A] max-w-[200px] truncate">
                              {rec?.notes ?? '—'}
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap">
                              <div className="inline-flex gap-1">
                                {TEACHER_STATUS_OPTIONS.map((opt) => (
                                  <button
                                    key={opt.value}
                                    type="button"
                                    disabled={saving || Boolean(teacherAttError)}
                                    onClick={() =>
                                      void handleSaveTeacherAttendance(
                                        t.id,
                                        opt.value,
                                        rec?.notes ?? ''
                                      )
                                    }
                                    className={`px-2 py-1 text-[11px] font-medium rounded border cursor-pointer disabled:opacity-50 ${
                                      rec?.status === opt.value
                                        ? opt.activeClass
                                        : 'bg-[#FAF8F3] text-[#52615A] border-[#E4DFD3] hover:border-[#0D5C46]'
                                    }`}
                                  >
                                    {opt.label === 'Tidak Hadir' ? 'TH' : opt.label[0]}
                                  </button>
                                ))}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={5} className="px-6 py-10 text-center text-xs text-[#52615A]">
                          Belum ada data guru terdaftar.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {!isAdmin && !myTeacherRecord && (
            <div className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl p-8 text-center text-xs text-[#52615A]">
              Akun Anda belum terhubung dengan baris guru pada tabel <code className="font-mono text-[#0D5C46]">teachers</code>. Minta Admin Sekolah mencocokkan email guru Anda.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

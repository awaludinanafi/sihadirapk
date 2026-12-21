import { useEffect, useState, type FormEvent } from 'react';
import { Inbox, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import type { Classroom, Profile, School, SubjectSchedule, Teacher } from '../../types/database';
import {
  createSchedule,
  deleteSchedule,
  fetchClassrooms,
  fetchSchedules,
  fetchSchools,
  fetchTeachers,
  isSupabaseConfigured,
  updateSchedule,
} from '../../lib/supabase';

interface SchedulesManagerViewProps {
  profile: Profile | null;
  onOpenSupabaseGuide: () => void;
}

const DAYS: { value: 1 | 2 | 3 | 4 | 5 | 6; label: string }[] = [
  { value: 1, label: 'Senin' },
  { value: 2, label: 'Selasa' },
  { value: 3, label: 'Rabu' },
  { value: 4, label: 'Kamis' },
  { value: 5, label: 'Jumat' },
  { value: 6, label: 'Sabtu' },
];

const DAY_LABELS: Record<number, string> = Object.fromEntries(DAYS.map((d) => [d.value, d.label]));

function toMinutes(timeStr: string): number {
  const [h, m] = timeStr.slice(0, 5).split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function SchedulesManagerView({ profile, onOpenSupabaseGuide }: SchedulesManagerViewProps) {
  const canManage = Boolean(
    profile && (profile.role === 'school_admin' || profile.role === 'super_admin')
  );
  const isSuperAdmin = profile?.role === 'super_admin';

  const [schoolsList, setSchoolsList] = useState<School[]>([]);
  const [schoolId, setSchoolId] = useState<string>(profile?.school_id ?? '');
  const [schedules, setSchedules] = useState<SubjectSchedule[]>([]);
  const [classes, setClasses] = useState<Classroom[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [dayFilter, setDayFilter] = useState<string>('ALL');
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [teacherFilter, setTeacherFilter] = useState<string>('ALL');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SubjectSchedule | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<SubjectSchedule | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [dayOfWeek, setDayOfWeek] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);
  const [startTime, setStartTime] = useState('07:30');
  const [endTime, setEndTime] = useState('09:00');
  const [subject, setSubject] = useState('');
  const [classroomId, setClassroomId] = useState('');
  const [teacherId, setTeacherId] = useState('');
  const [roomLabel, setRoomLabel] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured || !isSuperAdmin) return;
    void fetchSchools().then((res) => {
      if (res.data && res.data.length > 0) {
        setSchoolsList(res.data);
        setSchoolId((prev) => prev || res.data![0].id);
      }
    });
  }, [isSuperAdmin]);

  const loadAll = async (targetSchoolId: string) => {
    setLoading(true);
    setErrorMsg(null);
    const [scRes, cRes, tRes] = await Promise.all([
      fetchSchedules(targetSchoolId),
      fetchClassrooms(targetSchoolId),
      fetchTeachers(targetSchoolId),
    ]);
    setLoading(false);
    if (scRes.error) setErrorMsg(scRes.error);
    else setSchedules(scRes.data ?? []);
    if (cRes.data) setClasses(cRes.data);
    if (tRes.data) setTeachers(tRes.data);
  };

  useEffect(() => {
    setClassFilter('ALL');
    setTeacherFilter('ALL');
    setEditing(null);
    setConfirmDelete(null);
    setModalOpen(false);
    if (!isSupabaseConfigured || !profile || !schoolId) {
      setSchedules([]);
      setClasses([]);
      setTeachers([]);
      return;
    }
    void loadAll(schoolId);
  }, [profile, schoolId]);

  const classMap = new Map(classes.map((c) => [c.id, c.name]));
  const teacherMap = new Map(teachers.map((t) => [t.id, t.full_name]));

  const openCreate = () => {
    setEditing(null);
    setDayOfWeek(1);
    setStartTime('07:30');
    setEndTime('09:00');
    setSubject('');
    setClassroomId(classes[0]?.id ?? '');
    setTeacherId(teachers[0]?.id ?? '');
    setRoomLabel('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (sc: SubjectSchedule) => {
    setEditing(sc);
    setDayOfWeek(sc.day_of_week);
    setStartTime(sc.start_time.slice(0, 5));
    setEndTime(sc.end_time.slice(0, 5));
    setSubject(sc.subject_or_activity);
    setClassroomId(sc.classroom_id);
    setTeacherId(sc.teacher_id);
    setRoomLabel(sc.room_label ?? '');
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSuccessMsg(null);

    if (!schoolId) {
      setFormError('Pilih atau hubungkan sekolah terlebih dahulu.');
      return;
    }
    if (!subject.trim()) {
      setFormError('Mata pelajaran atau kegiatan wajib diisi.');
      return;
    }
    if (!classroomId) {
      setFormError('Pilih kelas yang sudah tersimpan terlebih dahulu.');
      return;
    }
    if (!teacherId) {
      setFormError('Pilih guru pengampu yang sudah tersimpan terlebih dahulu.');
      return;
    }
    const newStart = toMinutes(startTime);
    const newEnd = toMinutes(endTime);
    if (newEnd <= newStart) {
      setFormError('Jam selesai harus lebih besar daripada jam mulai.');
      return;
    }

    // Validasi anti-bentrok di sisi klien sebelum kirim ke Supabase
    const conflict = schedules.find((existing) => {
      if (editing && existing.id === editing.id) return false;
      if (existing.day_of_week !== dayOfWeek) return false;
      const exStart = toMinutes(existing.start_time);
      const exEnd = toMinutes(existing.end_time);
      const overlaps = newStart < exEnd && newEnd > exStart;
      if (!overlaps) return false;
      return existing.classroom_id === classroomId || existing.teacher_id === teacherId;
    });

    if (conflict) {
      const reason =
        conflict.classroom_id === classroomId && conflict.teacher_id === teacherId
          ? `kelas ${classMap.get(conflict.classroom_id) ?? ''} dan guru ${teacherMap.get(conflict.teacher_id) ?? ''}`
          : conflict.classroom_id === classroomId
            ? `kelas ${classMap.get(conflict.classroom_id) ?? ''}`
            : `guru ${teacherMap.get(conflict.teacher_id) ?? ''}`;
      setFormError(
        `Jadwal bentrok pada ${reason} dengan "${conflict.subject_or_activity}" (${conflict.start_time.slice(0, 5)}–${conflict.end_time.slice(0, 5)}).`
      );
      return;
    }

    setSubmitting(true);
    const payload = {
      classroom_id: classroomId,
      teacher_id: teacherId,
      day_of_week: dayOfWeek,
      start_time: startTime,
      end_time: endTime,
      subject_or_activity: subject.trim(),
      room_label: roomLabel.trim() || null,
    };

    const res = editing
      ? await updateSchedule(editing.id, payload)
      : await createSchedule({ school_id: schoolId, ...payload });
    setSubmitting(false);

    if (res.error) {
      setFormError(res.error);
      return;
    }

    setModalOpen(false);
    setSuccessMsg(
      editing
        ? `Jadwal "${payload.subject_or_activity}" berhasil diperbarui.`
        : `Jadwal "${payload.subject_or_activity}" berhasil ditambahkan.`
    );
    await loadAll(schoolId);
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setSubmitting(true);
    const res = await deleteSchedule(confirmDelete.id);
    setSubmitting(false);
    if (res.error) {
      setErrorMsg(res.error);
      setConfirmDelete(null);
      return;
    }
    setSuccessMsg(`Jadwal "${confirmDelete.subject_or_activity}" telah dihapus.`);
    setConfirmDelete(null);
    await loadAll(schoolId);
  };

  // Guru yang login disorot agar jadwal mengajarnya mudah dibaca
  const myTeacherId =
    profile?.role === 'teacher'
      ? teachers.find(
          (t) => t.profile_id === profile.id || t.email.toLowerCase() === profile.email.toLowerCase()
        )?.id
      : undefined;

  const filtered = schedules.filter((sc) => {
    const q = searchQuery.trim().toLowerCase();
    const className = classMap.get(sc.classroom_id) ?? '';
    const teacherName = teacherMap.get(sc.teacher_id) ?? '';
    const matchQ =
      !q ||
      sc.subject_or_activity.toLowerCase().includes(q) ||
      className.toLowerCase().includes(q) ||
      teacherName.toLowerCase().includes(q) ||
      (sc.room_label ?? '').toLowerCase().includes(q);
    const matchDay = dayFilter === 'ALL' || String(sc.day_of_week) === dayFilter;
    const matchClass = classFilter === 'ALL' || sc.classroom_id === classFilter;
    const matchTeacher =
      teacherFilter === 'ALL'
        ? true
        : teacherFilter === 'MINE'
          ? Boolean(myTeacherId && sc.teacher_id === myTeacherId)
          : sc.teacher_id === teacherFilter;
    return matchQ && matchDay && matchClass && matchTeacher;
  });

  return (
    <div className="space-y-5">
      <div className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row gap-3 flex-1">
            {isSuperAdmin && schoolsList.length > 0 && (
              <select
                value={schoolId}
                onChange={(e) => setSchoolId(e.target.value)}
                aria-label="Pilih sekolah"
                className="px-3.5 py-2 text-sm bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
              >
                {schoolsList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            )}
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#78867F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari mata pelajaran, kelas, guru, ruang..."
                className="w-full pl-10 pr-4 py-2 text-sm bg-[#FAF8F3] border border-[#E4DFD3] focus:border-[#0D5C46] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D5C46]/25"
              />
            </div>
          </div>
          {canManage && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-[#FAF8F3] bg-[#0D5C46] hover:bg-[#094132] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Jadwal
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select
            value={dayFilter}
            onChange={(e) => setDayFilter(e.target.value)}
            aria-label="Filter hari"
            className="px-3.5 py-2 text-sm bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
          >
            <option value="ALL">Semua Hari</option>
            {DAYS.map((d) => (
              <option key={d.value} value={String(d.value)}>
                {d.label}
              </option>
            ))}
          </select>

          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            aria-label="Filter kelas"
            className="px-3.5 py-2 text-sm bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
          >
            <option value="ALL">Semua Kelas</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.academic_year})
              </option>
            ))}
          </select>

          <select
            value={teacherFilter}
            onChange={(e) => setTeacherFilter(e.target.value)}
            aria-label="Filter guru"
            className="px-3.5 py-2 text-sm bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
          >
            <option value="ALL">Semua Guru</option>
            {myTeacherId && <option value="MINE">Jadwal Saya</option>}
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.full_name}
              </option>
            ))}
          </select>
        </div>

        <div className="text-xs text-[#52615A] tabular-nums">
          {loading ? 'Memuat...' : `${filtered.length} jadwal`}
        </div>

        {errorMsg && (
          <div className="p-3.5 rounded-lg bg-[#FEF3F2] border border-[#FECDCA] text-xs text-[#B42318] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={onOpenSupabaseGuide}
              className="font-semibold underline underline-offset-2 shrink-0 cursor-pointer"
            >
              Panduan Migrasi
            </button>
          </div>
        )}
        {successMsg && (
          <div className="p-3.5 rounded-lg bg-[#E7F0EC] border border-[#0D5C46]/30 text-xs text-[#094132]">
            {successMsg}
          </div>
        )}
      </div>

      <div className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F2EFE7]/75 border-b border-[#E4DFD3] text-xs font-semibold text-[#52615A]">
                <th className="px-4 py-3.5 whitespace-nowrap">Hari</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Jam</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Mata Pelajaran</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Kelas</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Guru Pengampu</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Ruang</th>
                {canManage && <th className="px-4 py-3.5 text-right whitespace-nowrap">Aksi</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.length > 0 ? (
                filtered.map((sc) => (
                  <tr
                    key={sc.id}
                    className="border-b border-[#E4DFD3]/70 last:border-b-0 hover:bg-[#FAF8F3] text-sm"
                  >
                    <td className="px-4 py-3 font-medium text-[#17231E] whitespace-nowrap">
                      {DAY_LABELS[sc.day_of_week] ?? sc.day_of_week}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#0D5C46] tabular-nums whitespace-nowrap">
                      {sc.start_time.slice(0, 5)}–{sc.end_time.slice(0, 5)}
                    </td>
                    <td className="px-4 py-3 font-medium text-[#17231E] whitespace-nowrap">
                      {sc.subject_or_activity}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#17231E] whitespace-nowrap">
                      {classMap.get(sc.classroom_id) ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#52615A] whitespace-nowrap">
                      {teacherMap.get(sc.teacher_id) ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#52615A] whitespace-nowrap">
                      {sc.room_label ?? '—'}
                    </td>
                    {canManage && (
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(sc)}
                            className="p-1.5 rounded-md text-[#0D5C46] hover:bg-[#E7F0EC] cursor-pointer"
                            aria-label={`Edit jadwal ${sc.subject_or_activity}`}
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(sc)}
                            className="p-1.5 rounded-md text-[#B42318] hover:bg-[#FEF3F2] cursor-pointer"
                            aria-label={`Hapus jadwal ${sc.subject_or_activity}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={canManage ? 7 : 6} className="px-6 py-14 text-center">
                    <div className="max-w-sm mx-auto flex flex-col items-center">
                      <div className="w-11 h-11 rounded-full bg-[#F2EFE7] border border-[#E4DFD3] flex items-center justify-center text-[#0D5C46] mb-3">
                        <Inbox className="w-5 h-5" strokeWidth={1.6} />
                      </div>
                      <p className="text-sm font-semibold text-[#17231E]">
                        {loading ? 'Memuat jadwal...' : 'Belum ada jadwal pelajaran'}
                      </p>
                      <p className="mt-1 text-xs text-[#52615A]">
                        {canManage
                          ? 'Pastikan data kelas dan guru sudah tersedia, lalu klik "Tambah Jadwal".'
                          : 'Jadwal pelajaran sekolah Anda akan tampil di sini.'}
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#17231E]/55 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-[#FAF8F3] border border-[#E4DFD3] rounded-xl shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4DFD3]">
              <h2 className="text-lg font-semibold text-[#17231E]">
                {editing ? 'Edit Jadwal Pelajaran' : 'Tambah Jadwal Pelajaran'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-lg text-[#52615A] hover:bg-[#F2EFE7] cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-[#17231E] mb-1">
                  Mata Pelajaran / Kegiatan
                </label>
                <input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Contoh: Matematika / Fiqih / Bahasa Arab"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-sm font-medium text-[#17231E] mb-1">Hari</label>
                  <select
                    value={dayOfWeek}
                    onChange={(e) => setDayOfWeek(Number(e.target.value) as 1 | 2 | 3 | 4 | 5 | 6)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                  >
                    {DAYS.map((d) => (
                      <option key={d.value} value={d.value}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#17231E] mb-1">Jam Mulai</label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#17231E] mb-1">Jam Selesai</label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-sm font-medium text-[#17231E] mb-1">Kelas</label>
                  <select
                    value={classroomId}
                    onChange={(e) => setClassroomId(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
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
                  <label className="block text-sm font-medium text-[#17231E] mb-1">
                    Guru Pengampu
                  </label>
                  <select
                    value={teacherId}
                    onChange={(e) => setTeacherId(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                  >
                    <option value="">Pilih guru...</option>
                    {teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.full_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-[#17231E] mb-1">
                  Ruang <span className="text-xs font-normal text-[#78867F]">(opsional)</span>
                </label>
                <input
                  value={roomLabel}
                  onChange={(e) => setRoomLabel(e.target.value)}
                  placeholder="Contoh: Ruang 101 / Lab Komputer"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                />
              </div>
              {formError && (
                <div className="p-3 rounded-lg bg-[#FEF3F2] border border-[#FECDCA] text-xs text-[#B42318]">
                  {formError}
                </div>
              )}
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-[#52615A] border border-[#E4DFD3] rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-sm font-medium text-[#FAF8F3] bg-[#0D5C46] hover:bg-[#094132] disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  {submitting ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Tambah Jadwal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#17231E]/55 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setConfirmDelete(null)}
        >
          <div
            className="w-full max-w-md bg-[#FAF8F3] border border-[#E4DFD3] rounded-xl shadow-xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-semibold text-[#17231E]">Hapus Jadwal Pelajaran?</h3>
            <p className="text-sm text-[#52615A] leading-relaxed">
              Jadwal <strong className="text-[#17231E]">{confirmDelete.subject_or_activity}</strong>{' '}
              ({DAY_LABELS[confirmDelete.day_of_week]}, {confirmDelete.start_time.slice(0, 5)}–
              {confirmDelete.end_time.slice(0, 5)}) akan dihapus.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 text-sm font-medium text-[#52615A] border border-[#E4DFD3] rounded-lg cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleDelete()}
                className="px-4 py-2 text-sm font-medium text-[#FFFFFF] bg-[#B42318] hover:bg-[#912018] disabled:opacity-60 rounded-lg cursor-pointer"
              >
                {submitting ? 'Menghapus...' : 'Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

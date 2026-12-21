import { useEffect, useState, type FormEvent } from 'react';
import { Inbox, KeyRound, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import type { AccountInviteMeta, Classroom, Profile, School, Student } from '../../types/database';
import {
  createStudent,
  deleteStudent,
  fetchClassrooms,
  fetchSchools,
  fetchStudents,
  isSupabaseConfigured,
  listSchoolInvites,
  updateStudent,
} from '../../lib/supabase';
import { AccountInviteModal } from './AccountInviteModal';

interface StudentsManagerViewProps {
  profile: Profile | null;
  onOpenSupabaseGuide: () => void;
}

export function StudentsManagerView({ profile, onOpenSupabaseGuide }: StudentsManagerViewProps) {
  const canManage = Boolean(
    profile && (profile.role === 'school_admin' || profile.role === 'super_admin')
  );
  const isSuperAdmin = profile?.role === 'super_admin';

  const [schoolsList, setSchoolsList] = useState<School[]>([]);
  const [schoolId, setSchoolId] = useState<string>(profile?.school_id ?? '');
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<Classroom[]>([]);
  const [invitesMap, setInvitesMap] = useState<Record<string, AccountInviteMeta>>({});
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Semua' | 'Aktif' | 'Nonaktif'>('Semua');
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Student | null>(null);
  const [inviteTarget, setInviteTarget] = useState<Student | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [nis, setNis] = useState('');
  const [nisn, setNisn] = useState('');
  const [studentEmail, setStudentEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [gender, setGender] = useState<'L' | 'P'>('L');
  const [birthDate, setBirthDate] = useState('');
  const [address, setAddress] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [classroomId, setClassroomId] = useState('');
  const [isActive, setIsActive] = useState(true);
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

  const loadInvites = async (targetSchoolId: string) => {
    if (!canManage || !targetSchoolId) return;
    const invRes = await listSchoolInvites(targetSchoolId);
    const next: Record<string, AccountInviteMeta> = {};
    for (const inv of invRes.data ?? []) {
      if (inv.target_role === 'student' && inv.student_id) {
        next[inv.student_id] = inv;
      }
    }
    setInvitesMap(next);
  };

  const loadAll = async (targetSchoolId: string) => {
    setLoading(true);
    setErrorMsg(null);
    const [stRes, cRes] = await Promise.all([
      fetchStudents(targetSchoolId),
      fetchClassrooms(targetSchoolId),
    ]);
    setLoading(false);
    if (stRes.error) setErrorMsg(stRes.error);
    else setStudents(stRes.data ?? []);
    if (cRes.data) setClasses(cRes.data);
    await loadInvites(targetSchoolId);
  };

  useEffect(() => {
    setClassFilter('ALL');
    setEditing(null);
    setConfirmDelete(null);
    setModalOpen(false);
    setInviteTarget(null);
    if (!isSupabaseConfigured || !profile || !schoolId) {
      setStudents([]);
      setClasses([]);
      setInvitesMap({});
      return;
    }
    void loadAll(schoolId);
  }, [profile, schoolId]);

  const classNameMap = new Map(classes.map((c) => [c.id, c.name]));

  const openCreate = () => {
    setEditing(null);
    setNis('');
    setNisn('');
    setStudentEmail('');
    setFullName('');
    setGender('L');
    setBirthDate('');
    setAddress('');
    setGuardianName('');
    setGuardianPhone('');
    setClassroomId('');
    setIsActive(true);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (s: Student) => {
    setEditing(s);
    setNis(s.nis_nisn);
    setNisn(s.nisn ?? '');
    setStudentEmail(s.email ?? '');
    setFullName(s.full_name);
    setGender(s.gender);
    setBirthDate(s.birth_date ?? '');
    setAddress(s.address ?? '');
    setGuardianName(s.guardian_name ?? '');
    setGuardianPhone(s.guardian_phone ?? '');
    setClassroomId(s.classroom_id ?? '');
    setIsActive(s.is_active);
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
    if (!nis.trim()) {
      setFormError('NIS siswa wajib diisi.');
      return;
    }
    const trimmedNisn = nisn.trim();
    if (trimmedNisn && !/^\d{10}$/.test(trimmedNisn)) {
      setFormError('NISN harus terdiri dari 10 digit angka apabila diisi.');
      return;
    }
    if (fullName.trim().length < 2) {
      setFormError('Nama lengkap siswa wajib diisi (minimal 2 karakter).');
      return;
    }
    const trimmedEmail = studentEmail.trim().toLowerCase();
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setFormError('Format email login siswa belum sesuai.');
      return;
    }

    setSubmitting(true);
    const payload: Parameters<typeof updateStudent>[1] & {
      nis_nisn: string;
      nisn: string | null;
      full_name: string;
      gender: 'L' | 'P';
      birth_date: string | null;
      address: string | null;
      guardian_name: string | null;
      guardian_phone: string | null;
      classroom_id: string | null;
      is_active: boolean;
    } = {
      nis_nisn: nis.trim(),
      nisn: trimmedNisn || null,
      full_name: fullName.trim(),
      gender,
      birth_date: birthDate || null,
      address: address.trim() || null,
      guardian_name: guardianName.trim() || null,
      guardian_phone: guardianPhone.trim() || null,
      classroom_id: classroomId || null,
      is_active: isActive,
    };
    if (trimmedEmail || (editing && editing.email)) {
      payload.email = trimmedEmail || null;
    }

    const res = editing
      ? await updateStudent(editing.id, payload)
      : await createStudent({ school_id: schoolId, ...payload });
    setSubmitting(false);

    if (res.error) {
      setFormError(res.error);
      return;
    }

    setModalOpen(false);
    setSuccessMsg(
      editing ? `Data siswa "${payload.full_name}" diperbarui.` : `Siswa "${payload.full_name}" berhasil ditambahkan.`
    );
    await loadAll(schoolId);
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setSubmitting(true);
    const res = await deleteStudent(confirmDelete.id);
    setSubmitting(false);
    if (res.error) {
      setErrorMsg(res.error);
      setConfirmDelete(null);
      return;
    }
    setSuccessMsg(`Data siswa "${confirmDelete.full_name}" telah dihapus.`);
    setConfirmDelete(null);
    await loadAll(schoolId);
  };

  const filtered = students.filter((s) => {
    const q = searchQuery.trim().toLowerCase();
    const matchQ =
      !q ||
      s.full_name.toLowerCase().includes(q) ||
      s.nis_nisn.toLowerCase().includes(q) ||
      (s.nisn ?? '').toLowerCase().includes(q) ||
      (s.guardian_name ?? '').toLowerCase().includes(q);
    const matchS =
      statusFilter === 'Semua' ||
      (statusFilter === 'Aktif' && s.is_active) ||
      (statusFilter === 'Nonaktif' && !s.is_active);
    const matchC = classFilter === 'ALL' || (s.classroom_id ?? 'NONE') === classFilter;
    return matchQ && matchS && matchC;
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
                placeholder="Cari nama siswa, NIS, NISN, atau wali..."
                className="w-full pl-10 pr-4 py-2 text-sm bg-[#FAF8F3] border border-[#E4DFD3] focus:border-[#0D5C46] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D5C46]/25"
              />
            </div>
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              aria-label="Filter kelas"
              className="px-3.5 py-2 text-sm bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
            >
              <option value="ALL">Semua Kelas</option>
              <option value="NONE">Belum Ada Kelas</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          {canManage && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-[#FAF8F3] bg-[#0D5C46] hover:bg-[#094132] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Siswa
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 p-1 bg-[#F2EFE7] border border-[#E4DFD3] rounded-lg w-fit">
            {(['Semua', 'Aktif', 'Nonaktif'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  statusFilter === tab
                    ? 'bg-[#FFFFFF] text-[#0D5C46] shadow-xs'
                    : 'text-[#52615A] hover:text-[#17231E]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
          <span className="text-xs text-[#52615A] tabular-nums">
            {loading ? 'Memuat...' : `${filtered.length} siswa`}
          </span>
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
                <th className="px-4 py-3.5 whitespace-nowrap">NIS</th>
                <th className="px-4 py-3.5 whitespace-nowrap">NISN</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Nama Lengkap</th>
                <th className="px-4 py-3.5 whitespace-nowrap">L/P</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Kelas</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Tgl. Lahir</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Orang Tua / Wali</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Status</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Akun Login</th>
                {canManage && <th className="px-4 py-3.5 text-right whitespace-nowrap">Aksi</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.length > 0 ? (
                filtered.map((s) => (
                  <tr
                    key={s.id}
                    className="border-b border-[#E4DFD3]/70 last:border-b-0 hover:bg-[#FAF8F3] text-sm"
                  >
                    <td className="px-4 py-3 font-mono text-xs text-[#52615A] whitespace-nowrap">
                      {s.nis_nisn}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#52615A] whitespace-nowrap">
                      {s.nisn ?? '—'}
                    </td>
                    <td className="px-4 py-3 font-medium text-[#17231E] whitespace-nowrap">
                      {s.full_name}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#52615A] whitespace-nowrap">{s.gender}</td>
                    <td className="px-4 py-3 text-xs text-[#17231E] whitespace-nowrap">
                      {s.classroom_id ? classNameMap.get(s.classroom_id) ?? '—' : 'Belum ditentukan'}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#52615A] whitespace-nowrap">
                      {s.birth_date ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#52615A] whitespace-nowrap">
                      {s.guardian_name ?? '—'}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          s.is_active
                            ? 'bg-[#E7F0EC] text-[#094132]'
                            : 'bg-[#F2EFE7] text-[#52615A]'
                        }`}
                      >
                        {s.is_active ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {s.profile_id ? (
                        <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#E7F0EC] text-[#094132]">
                          Aktif
                        </span>
                      ) : invitesMap[s.id] ? (
                        <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#F3ECDA] text-[#8C6D2E]">
                          Menunggu
                        </span>
                      ) : (
                        <span className="text-xs text-[#78867F]">Belum aktif</span>
                      )}
                    </td>
                    {canManage && (
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {!s.profile_id && (
                            <button
                              type="button"
                              onClick={() => setInviteTarget(s)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-[#8C6D2E] hover:bg-[#F3ECDA] cursor-pointer"
                              aria-label={`Buat kode aktivasi ${s.full_name}`}
                              title="Buat Kode Aktivasi Login Siswa"
                            >
                              <KeyRound className="w-3.5 h-3.5" />
                              <span className="hidden lg:inline">Kode</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEdit(s)}
                            className="p-1.5 rounded-md text-[#0D5C46] hover:bg-[#E7F0EC] cursor-pointer"
                            aria-label={`Edit ${s.full_name}`}
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(s)}
                            className="p-1.5 rounded-md text-[#B42318] hover:bg-[#FEF3F2] cursor-pointer"
                            aria-label={`Hapus ${s.full_name}`}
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
                  <td colSpan={canManage ? 10 : 9} className="px-6 py-14 text-center">
                    <div className="max-w-sm mx-auto flex flex-col items-center">
                      <div className="w-11 h-11 rounded-full bg-[#F2EFE7] border border-[#E4DFD3] flex items-center justify-center text-[#0D5C46] mb-3">
                        <Inbox className="w-5 h-5" strokeWidth={1.6} />
                      </div>
                      <p className="text-sm font-semibold text-[#17231E]">
                        {loading ? 'Memuat data siswa...' : 'Belum ada data siswa'}
                      </p>
                      <p className="mt-1 text-xs text-[#52615A]">
                        {canManage
                          ? 'Klik "Tambah Siswa" untuk menyimpan peserta didik dan menghubungkannya ke kelas.'
                          : 'Daftar siswa sesuai kewenangan akses Anda akan tampil di sini.'}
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
                {editing ? 'Edit Data Siswa' : 'Tambah Data Siswa'}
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-sm font-medium text-[#17231E] mb-1">NIS</label>
                  <input
                    value={nis}
                    onChange={(e) => setNis(e.target.value)}
                    placeholder="Nomor induk sekolah"
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#17231E] mb-1">
                    NISN (Opsional)
                  </label>
                  <input
                    value={nisn}
                    inputMode="numeric"
                    maxLength={10}
                    onChange={(e) => setNisn(e.target.value.replace(/\D/g, ''))}
                    placeholder="10 digit angka"
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-[#17231E] mb-1">Nama Lengkap</label>
                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nama lengkap siswa"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#17231E] mb-1">
                  Email Login Siswa{' '}
                  <span className="text-xs font-normal text-[#78867F]">(opsional)</span>
                </label>
                <input
                  type="email"
                  value={studentEmail}
                  onChange={(e) => setStudentEmail(e.target.value)}
                  placeholder="siswa@email.com (atau kosongkan)"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-sm font-medium text-[#17231E] mb-1">Jenis Kelamin</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as 'L' | 'P')}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                  >
                    <option value="L">Laki-laki</option>
                    <option value="P">Perempuan</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#17231E] mb-1">
                    Tanggal Lahir <span className="text-xs font-normal text-[#78867F]">(opsional)</span>
                  </label>
                  <input
                    type="date"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-[#17231E] mb-1">
                  Alamat <span className="text-xs font-normal text-[#78867F]">(opsional)</span>
                </label>
                <textarea
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Alamat tempat tinggal siswa"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-sm font-medium text-[#17231E] mb-1">
                    Orang Tua / Wali <span className="text-xs font-normal text-[#78867F]">(opsional)</span>
                  </label>
                  <input
                    value={guardianName}
                    onChange={(e) => setGuardianName(e.target.value)}
                    placeholder="Nama orang tua/wali"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#17231E] mb-1">
                    No. HP Wali <span className="text-xs font-normal text-[#78867F]">(opsional)</span>
                  </label>
                  <input
                    value={guardianPhone}
                    onChange={(e) => setGuardianPhone(e.target.value)}
                    placeholder="08xxxxxxxxxx"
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
                    <option value="">Belum ditentukan</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.academic_year})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#17231E] mb-1">Status Aktif</label>
                  <select
                    value={isActive ? 'active' : 'inactive'}
                    onChange={(e) => setIsActive(e.target.value === 'active')}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                  >
                    <option value="active">Aktif</option>
                    <option value="inactive">Nonaktif</option>
                  </select>
                </div>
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
                  {submitting ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Tambah Siswa'}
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
            <h3 className="text-base font-semibold text-[#17231E]">Hapus Data Siswa?</h3>
            <p className="text-sm text-[#52615A] leading-relaxed">
              Apakah Anda yakin ingin menghapus data siswa{' '}
              <strong className="text-[#17231E]">{confirmDelete.full_name}</strong>?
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

      {inviteTarget && (
        <AccountInviteModal
          key={inviteTarget.id}
          open={true}
          role="student"
          targetId={inviteTarget.id}
          fullName={inviteTarget.full_name}
          defaultEmail={inviteTarget.email ?? null}
          existingInvite={invitesMap[inviteTarget.id] ?? null}
          onClose={() => setInviteTarget(null)}
          onChanged={() => void loadInvites(schoolId)}
          onOpenSupabaseGuide={onOpenSupabaseGuide}
        />
      )}
    </div>
  );
}

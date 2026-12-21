import { useEffect, useState, type FormEvent } from 'react';
import { Inbox, KeyRound, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import type { AccountInviteMeta, Profile, School, Teacher } from '../../types/database';
import {
  createTeacher,
  deleteTeacher,
  fetchSchools,
  fetchTeachers,
  isSupabaseConfigured,
  listSchoolInvites,
  updateTeacher,
} from '../../lib/supabase';
import { AccountInviteModal } from './AccountInviteModal';

interface TeachersManagerViewProps {
  profile: Profile | null;
  onOpenSupabaseGuide: () => void;
}

const EMPLOYMENT_STATUSES = ['PNS', 'PPPK', 'GTY', 'GTT', 'Tetap', 'Honorer'];

export function TeachersManagerView({ profile, onOpenSupabaseGuide }: TeachersManagerViewProps) {
  const canManage = Boolean(
    profile && (profile.role === 'school_admin' || profile.role === 'super_admin')
  );
  const isSuperAdmin = profile?.role === 'super_admin';

  const [schoolsList, setSchoolsList] = useState<School[]>([]);
  const [schoolId, setSchoolId] = useState<string>(profile?.school_id ?? '');
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [invitesMap, setInvitesMap] = useState<Record<string, AccountInviteMeta>>({});
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Semua' | 'Aktif' | 'Nonaktif'>('Semua');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Teacher | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Teacher | null>(null);
  const [inviteTarget, setInviteTarget] = useState<Teacher | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [fullName, setFullName] = useState('');
  const [nipNuptk, setNipNuptk] = useState('');
  const [gender, setGender] = useState<'L' | 'P' | ''>('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [employmentStatus, setEmploymentStatus] = useState('');
  const [subjectSpecialty, setSubjectSpecialty] = useState('');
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
    if (!invRes.data) {
      setInvitesMap({});
      return;
    }
    const next: Record<string, AccountInviteMeta> = {};
    for (const inv of invRes.data) {
      if (inv.target_role === 'teacher' && inv.teacher_id) {
        next[inv.teacher_id] = inv;
      }
    }
    setInvitesMap(next);
  };

  useEffect(() => {
    setEditing(null);
    setConfirmDelete(null);
    setModalOpen(false);
    setInviteTarget(null);
    if (!isSupabaseConfigured || !profile || !schoolId) {
      setTeachers([]);
      setInvitesMap({});
      return;
    }
    let cancelled = false;
    setLoading(true);
    setErrorMsg(null);
    void fetchTeachers(schoolId).then((res) => {
      if (cancelled) return;
      setLoading(false);
      if (res.error) setErrorMsg(res.error);
      else setTeachers(res.data ?? []);
    });
    if (canManage) {
      void listSchoolInvites(schoolId).then((invRes) => {
        if (cancelled) return;
        const next: Record<string, AccountInviteMeta> = {};
        for (const inv of invRes.data ?? []) {
          if (inv.target_role === 'teacher' && inv.teacher_id) {
            next[inv.teacher_id] = inv;
          }
        }
        setInvitesMap(next);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [profile, schoolId, canManage]);

  const reload = async () => {
    if (!schoolId) return;
    const res = await fetchTeachers(schoolId);
    if (res.error) setErrorMsg(res.error);
    else setTeachers(res.data ?? []);
    await loadInvites(schoolId);
  };

  const openCreate = () => {
    setEditing(null);
    setFullName('');
    setNipNuptk('');
    setGender('');
    setEmail('');
    setPhone('');
    setEmploymentStatus('');
    setSubjectSpecialty('');
    setIsActive(true);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (t: Teacher) => {
    setEditing(t);
    setFullName(t.full_name);
    setNipNuptk(t.nip_nuptk ?? '');
    setGender(t.gender ?? '');
    setEmail(t.email);
    setPhone(t.phone ?? '');
    setEmploymentStatus(t.employment_status ?? '');
    setSubjectSpecialty(t.subject_specialty ?? '');
    setIsActive(t.is_active);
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
    if (fullName.trim().length < 2) {
      setFormError('Nama lengkap guru wajib diisi (minimal 2 karakter).');
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFormError('Format email guru belum sesuai.');
      return;
    }

    setSubmitting(true);
    const payload = {
      full_name: fullName.trim(),
      nip_nuptk: nipNuptk.trim() || null,
      gender: gender === 'L' || gender === 'P' ? gender : null,
      email: email.trim().toLowerCase(),
      phone: phone.trim() || null,
      employment_status: employmentStatus || null,
      subject_specialty: subjectSpecialty.trim() || null,
      is_active: isActive,
    };

    const res = editing
      ? await updateTeacher(editing.id, payload)
      : await createTeacher({ school_id: schoolId, ...payload });
    setSubmitting(false);

    if (res.error) {
      setFormError(res.error);
      return;
    }

    setModalOpen(false);
    setSuccessMsg(
      editing ? `Data guru "${payload.full_name}" diperbarui.` : `Guru "${payload.full_name}" berhasil ditambahkan.`
    );
    await reload();
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setSubmitting(true);
    const res = await deleteTeacher(confirmDelete.id);
    setSubmitting(false);
    if (res.error) {
      setErrorMsg(res.error);
      setConfirmDelete(null);
      return;
    }
    setSuccessMsg(`Data guru "${confirmDelete.full_name}" telah dihapus.`);
    setConfirmDelete(null);
    await reload();
  };

  const filtered = teachers.filter((t) => {
    const q = searchQuery.trim().toLowerCase();
    const matchQ =
      !q ||
      t.full_name.toLowerCase().includes(q) ||
      (t.nip_nuptk ?? '').toLowerCase().includes(q) ||
      t.email.toLowerCase().includes(q) ||
      (t.employment_status ?? '').toLowerCase().includes(q);
    const matchS =
      statusFilter === 'Semua' ||
      (statusFilter === 'Aktif' && t.is_active) ||
      (statusFilter === 'Nonaktif' && !t.is_active);
    return matchQ && matchS;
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
                placeholder="Cari nama guru, NIP/NUPTK, email, status..."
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
              Tambah Guru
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
            {loading ? 'Memuat...' : `${filtered.length} guru`}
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
                <th className="px-4 py-3.5 whitespace-nowrap">NIP / NUPTK</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Nama Guru</th>
                <th className="px-4 py-3.5 whitespace-nowrap">L/P</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Email</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Telepon</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Kepegawaian</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Status</th>
                <th className="px-4 py-3.5 whitespace-nowrap">Akun Login</th>
                {canManage && <th className="px-4 py-3.5 text-right whitespace-nowrap">Aksi</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.length > 0 ? (
                filtered.map((t) => (
                  <tr
                    key={t.id}
                    className="border-b border-[#E4DFD3]/70 last:border-b-0 hover:bg-[#FAF8F3] text-sm"
                  >
                    <td className="px-4 py-3 font-mono text-xs text-[#52615A] whitespace-nowrap">
                      {t.nip_nuptk ?? '—'}
                    </td>
                    <td className="px-4 py-3 font-medium text-[#17231E] whitespace-nowrap">
                      {t.full_name}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#52615A] whitespace-nowrap">
                      {t.gender === 'L' ? 'L' : t.gender === 'P' ? 'P' : '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#52615A] whitespace-nowrap">{t.email}</td>
                    <td className="px-4 py-3 font-mono text-xs text-[#52615A] whitespace-nowrap">
                      {t.phone ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#17231E] whitespace-nowrap">
                      {t.employment_status ?? '—'}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          t.is_active
                            ? 'bg-[#E7F0EC] text-[#094132]'
                            : 'bg-[#F2EFE7] text-[#52615A]'
                        }`}
                      >
                        {t.is_active ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {t.profile_id ? (
                        <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#E7F0EC] text-[#094132]">
                          Aktif
                        </span>
                      ) : invitesMap[t.id] ? (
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
                          {!t.profile_id && (
                            <button
                              type="button"
                              onClick={() => setInviteTarget(t)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-[#8C6D2E] hover:bg-[#F3ECDA] cursor-pointer"
                              aria-label={`Buat kode aktivasi ${t.full_name}`}
                              title="Buat Kode Aktivasi Login Guru"
                            >
                              <KeyRound className="w-3.5 h-3.5" />
                              <span className="hidden lg:inline">Kode</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEdit(t)}
                            className="p-1.5 rounded-md text-[#0D5C46] hover:bg-[#E7F0EC] cursor-pointer"
                            aria-label={`Edit ${t.full_name}`}
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(t)}
                            className="p-1.5 rounded-md text-[#B42318] hover:bg-[#FEF3F2] cursor-pointer"
                            aria-label={`Hapus ${t.full_name}`}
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
                  <td colSpan={canManage ? 9 : 8} className="px-6 py-14 text-center">
                    <div className="max-w-sm mx-auto flex flex-col items-center">
                      <div className="w-11 h-11 rounded-full bg-[#F2EFE7] border border-[#E4DFD3] flex items-center justify-center text-[#0D5C46] mb-3">
                        <Inbox className="w-5 h-5" strokeWidth={1.6} />
                      </div>
                      <p className="text-sm font-semibold text-[#17231E]">
                        {loading ? 'Memuat data guru...' : 'Belum ada data guru'}
                      </p>
                      <p className="mt-1 text-xs text-[#52615A]">
                        {canManage
                          ? 'Klik "Tambah Guru" untuk menyimpan data pendidik ke Supabase.'
                          : 'Data pendidik sekolah Anda akan muncul di sini.'}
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
                {editing ? 'Edit Data Guru' : 'Tambah Data Guru'}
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
                <label className="block text-sm font-medium text-[#17231E] mb-1">Nama Lengkap</label>
                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nama lengkap guru"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-sm font-medium text-[#17231E] mb-1">
                    NIP / NUPTK <span className="text-xs font-normal text-[#78867F]">(opsional)</span>
                  </label>
                  <input
                    value={nipNuptk}
                    onChange={(e) => setNipNuptk(e.target.value)}
                    placeholder="Kosongkan bila tidak ada"
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#17231E] mb-1">Jenis Kelamin</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as 'L' | 'P' | '')}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                  >
                    <option value="">Pilih...</option>
                    <option value="L">Laki-laki</option>
                    <option value="P">Perempuan</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-sm font-medium text-[#17231E] mb-1">Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="guru@sekolah.sch.id"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#17231E] mb-1">Nomor Telepon</label>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="08xxxxxxxxxx"
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-sm font-medium text-[#17231E] mb-1">
                    Status Kepegawaian
                  </label>
                  <select
                    value={employmentStatus}
                    onChange={(e) => setEmploymentStatus(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                  >
                    <option value="">Pilih...</option>
                    {EMPLOYMENT_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#17231E] mb-1">
                    Status Aktif
                  </label>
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
                  {submitting ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Tambah Guru'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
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
            <h3 className="text-base font-semibold text-[#17231E]">Hapus Data Guru?</h3>
            <p className="text-sm text-[#52615A] leading-relaxed">
              Apakah Anda yakin ingin menghapus data{' '}
              <strong className="text-[#17231E]">{confirmDelete.full_name}</strong>? Tindakan ini tidak
              dapat dibatalkan.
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
          role="teacher"
          targetId={inviteTarget.id}
          fullName={inviteTarget.full_name}
          defaultEmail={inviteTarget.email}
          existingInvite={invitesMap[inviteTarget.id] ?? null}
          onClose={() => setInviteTarget(null)}
          onChanged={() => void loadInvites(schoolId)}
          onOpenSupabaseGuide={onOpenSupabaseGuide}
        />
      )}
    </div>
  );
}

import { useEffect, useState, type FormEvent } from 'react';
import { Building2, RefreshCw } from 'lucide-react';
import type { Profile, School, SchoolLevel } from '../../types/database';
import {
  fetchSchoolById,
  fetchSchools,
  isSupabaseConfigured,
  SUPABASE_UNCONNECTED_MESSAGE,
  updateSchoolSettings,
} from '../../lib/supabase';

interface SchoolProfileViewProps {
  profile: Profile | null;
  onOpenSupabaseGuide: () => void;
}

const LEVELS: SchoolLevel[] = ['MI', 'MTs', 'MA', 'SD', 'SMP', 'SMA', 'SMK', 'Pesantren'];

export function SchoolProfileView({ profile, onOpenSupabaseGuide }: SchoolProfileViewProps) {
  const canEdit = Boolean(profile && (profile.role === 'school_admin' || profile.role === 'super_admin'));
  const isSuperAdmin = profile?.role === 'super_admin';

  const [schoolsList, setSchoolsList] = useState<School[]>([]);
  const [selectedSchoolId, setSelectedSchoolId] = useState<string>(profile?.school_id ?? '');
  const [school, setSchool] = useState<School | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [schoolName, setSchoolName] = useState('');
  const [level, setLevel] = useState<SchoolLevel>('MTs');
  const [npsn, setNpsn] = useState('');
  const [npyp, setNpyp] = useState('');
  const [address, setAddress] = useState('');
  const [contactName, setContactName] = useState('');
  const [academicYear, setAcademicYear] = useState('2026/2027');
  const [checkInStart, setCheckInStart] = useState('06:30');
  const [lateThreshold, setLateThreshold] = useState('07:15');
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success' | 'info'; message: string } | null>(null);

  const applySchool = (s: School) => {
    setSchool(s);
    setSchoolName(s.name);
    setLevel(s.level);
    setNpsn(s.npsn ?? '');
    setNpyp(s.npyp ?? '');
    setAddress(s.address);
    setContactName(s.contact_name);
    setAcademicYear(s.academic_year);
    setCheckInStart(s.check_in_start.slice(0, 5));
    setLateThreshold(s.late_threshold.slice(0, 5));
  };

  useEffect(() => {
    if (!isSupabaseConfigured || !profile) return;
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setFeedback(null);
      if (isSuperAdmin) {
        const listRes = await fetchSchools();
        if (cancelled) return;
        if (listRes.error) {
          setFeedback({ type: 'error', message: listRes.error });
        } else if (listRes.data && listRes.data.length > 0) {
          setSchoolsList(listRes.data);
          const target =
            listRes.data.find((x) => x.id === selectedSchoolId) ?? listRes.data[0];
          setSelectedSchoolId(target.id);
          applySchool(target);
        }
      } else if (profile.school_id) {
        const res = await fetchSchoolById(profile.school_id);
        if (cancelled) return;
        if (res.error) {
          setFeedback({ type: 'error', message: res.error });
        } else if (res.data) {
          setSelectedSchoolId(res.data.id);
          applySchool(res.data);
        }
      }
      if (!cancelled) setLoading(false);
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [profile, isSuperAdmin]);

  const handleSelectSchool = async (id: string) => {
    setSelectedSchoolId(id);
    setFeedback(null);
    const local = schoolsList.find((s) => s.id === id);
    if (local) {
      applySchool(local);
      return;
    }
    const res = await fetchSchoolById(id);
    if (res.data) applySchool(res.data);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!canEdit) {
      setFeedback({ type: 'error', message: 'Hanya Admin Sekolah atau Super Admin yang dapat mengubah profil sekolah.' });
      return;
    }
    if (!schoolName.trim() || schoolName.trim().length < 3) {
      setFeedback({ type: 'error', message: 'Nama sekolah atau madrasah wajib diisi (minimal 3 karakter).' });
      return;
    }
    const trimmedNpsn = npsn.trim();
    const trimmedNpyp = npyp.trim();
    if (trimmedNpsn && !/^\d{8}$/.test(trimmedNpsn)) {
      setFeedback({ type: 'error', message: 'NPSN harus terdiri dari 8 digit angka apabila diisi.' });
      return;
    }
    if (trimmedNpyp && trimmedNpyp.length < 4) {
      setFeedback({ type: 'error', message: 'NPYP minimal 4 karakter apabila diisi.' });
      return;
    }
    if (trimmedNpsn && trimmedNpyp && trimmedNpyp === trimmedNpsn) {
      setFeedback({ type: 'error', message: 'NPYP merupakan identitas berbeda dan tidak boleh sama dengan NPSN.' });
      return;
    }
    if (!address.trim() || address.trim().length < 5) {
      setFeedback({ type: 'error', message: 'Alamat lengkap sekolah wajib diisi (minimal 5 karakter).' });
      return;
    }
    if (!contactName.trim() || contactName.trim().length < 2) {
      setFeedback({ type: 'error', message: 'Nama penanggung jawab wajib diisi.' });
      return;
    }
    if (!isSupabaseConfigured || !selectedSchoolId) {
      setFeedback({ type: 'info', message: SUPABASE_UNCONNECTED_MESSAGE });
      return;
    }

    setSaving(true);
    const res = await updateSchoolSettings(selectedSchoolId, {
      name: schoolName.trim(),
      level,
      npsn: trimmedNpsn || null,
      npyp: trimmedNpyp || null,
      address: address.trim(),
      contact_name: contactName.trim(),
      academic_year: academicYear.trim() || '2026/2027',
      check_in_start: checkInStart,
      late_threshold: lateThreshold,
    });
    setSaving(false);

    if (res.error || !res.data) {
      setFeedback({ type: 'error', message: res.error ?? 'Gagal memperbarui profil sekolah.' });
      return;
    }

    applySchool(res.data);
    if (isSuperAdmin) {
      setSchoolsList((prev) => prev.map((s) => (s.id === res.data!.id ? res.data! : s)));
    }
    setFeedback({ type: 'success', message: 'Profil sekolah berhasil diperbarui pada database Supabase.' });
  };

  return (
    <div className="max-w-3xl space-y-5">
      {isSuperAdmin && schoolsList.length > 0 && (
        <div className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="text-xs font-medium text-[#52615A]">Pilih sekolah yang dikelola:</span>
          <select
            value={selectedSchoolId}
            onChange={(e) => void handleSelectSchool(e.target.value)}
            className="px-3.5 py-2 text-sm bg-[#FAF8F3] border border-[#E4DFD3] focus:border-[#0D5C46] rounded-lg focus:outline-none"
          >
            {schoolsList.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.level})
              </option>
            ))}
          </select>
        </div>
      )}

      {school && (
        <div className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#E7F0EC] text-[#0D5C46] flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" strokeWidth={1.7} />
            </div>
            <div className="min-w-0">
              <p className="text-base font-semibold text-[#17231E] truncate">{school.name}</p>
              <p className="text-xs text-[#52615A] mt-0.5 font-mono tabular-nums">
                {school.level} · {school.npsn ? `NPSN ${school.npsn}` : 'NPSN —'} ·{' '}
                {school.npyp ? `NPYP ${school.npyp}` : 'NPYP —'}
              </p>
              <p className="text-xs text-[#78867F] mt-0.5 truncate">
                Admin: {school.admin_email} · Terdaftar {school.registered_at.slice(0, 10)}
              </p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-medium bg-[#E7F0EC] text-[#094132] capitalize shrink-0 self-start sm:self-center">
            {school.account_status}
          </span>
        </div>
      )}

      <form
        onSubmit={handleSave}
        noValidate
        className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl p-5 sm:p-6 space-y-5"
      >
        <div className="pb-4 border-b border-[#E4DFD3] flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#17231E]">Identitas Lembaga</h2>
            <p className="text-xs text-[#52615A] mt-0.5">
              NPSN dan NPYP bersifat opsional secara terpisah dan boleh dikosongkan.
            </p>
          </div>
          {loading && <RefreshCw className="w-4 h-4 text-[#0D5C46] animate-spin shrink-0 mt-1" />}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="set-name" className="block text-sm font-medium text-[#17231E] mb-1">
              Nama Sekolah / Madrasah
            </label>
            <input
              id="set-name"
              type="text"
              disabled={!canEdit}
              value={schoolName}
              onChange={(e) => setSchoolName(e.target.value)}
              placeholder={loading ? 'Memuat...' : 'Nama resmi sekolah'}
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F3] border border-[#E4DFD3] focus:border-[#0D5C46] disabled:opacity-70 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D5C46]/25"
            />
          </div>

          <div>
            <label htmlFor="set-level" className="block text-sm font-medium text-[#17231E] mb-1">
              Jenjang
            </label>
            <select
              id="set-level"
              disabled={!canEdit}
              value={level}
              onChange={(e) => setLevel(e.target.value as SchoolLevel)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F3] border border-[#E4DFD3] focus:border-[#0D5C46] disabled:opacity-70 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D5C46]/25"
            >
              {LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-npsn" className="block text-sm font-medium text-[#17231E] mb-1">
              NPSN (Opsional)
            </label>
            <input
              id="set-npsn"
              type="text"
              inputMode="numeric"
              maxLength={8}
              disabled={!canEdit}
              value={npsn}
              onChange={(e) => setNpsn(e.target.value.replace(/\D/g, ''))}
              placeholder="8 digit angka"
              className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-[#FAF8F3] border border-[#E4DFD3] focus:border-[#0D5C46] disabled:opacity-70 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D5C46]/25"
            />
          </div>

          <div>
            <label htmlFor="set-npyp" className="block text-sm font-medium text-[#17231E] mb-1">
              NPYP (Opsional)
            </label>
            <input
              id="set-npyp"
              type="text"
              disabled={!canEdit}
              value={npyp}
              onChange={(e) => setNpyp(e.target.value)}
              placeholder="Kosongkan bila tanpa yayasan"
              className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-[#FAF8F3] border border-[#E4DFD3] focus:border-[#0D5C46] disabled:opacity-70 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D5C46]/25"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="set-address" className="block text-sm font-medium text-[#17231E] mb-1">
              Alamat Sekolah
            </label>
            <textarea
              id="set-address"
              rows={2}
              disabled={!canEdit}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Alamat lengkap lembaga"
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F3] border border-[#E4DFD3] focus:border-[#0D5C46] disabled:opacity-70 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D5C46]/25"
            />
          </div>

          <div>
            <label htmlFor="set-contact" className="block text-sm font-medium text-[#17231E] mb-1">
              Nama Penanggung Jawab
            </label>
            <input
              id="set-contact"
              type="text"
              disabled={!canEdit}
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              placeholder="Nama kepala sekolah / admin"
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F3] border border-[#E4DFD3] focus:border-[#0D5C46] disabled:opacity-70 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D5C46]/25"
            />
          </div>

          <div>
            <label htmlFor="set-year" className="block text-sm font-medium text-[#17231E] mb-1">
              Tahun Ajaran Aktif
            </label>
            <input
              id="set-year"
              type="text"
              disabled={!canEdit}
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-[#FAF8F3] border border-[#E4DFD3] focus:border-[#0D5C46] disabled:opacity-70 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D5C46]/25"
            />
          </div>

          <div>
            <label htmlFor="set-checkin" className="block text-sm font-medium text-[#17231E] mb-1">
              Jam Mulai Presensi
            </label>
            <input
              id="set-checkin"
              type="time"
              disabled={!canEdit}
              value={checkInStart}
              onChange={(e) => setCheckInStart(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-[#FAF8F3] border border-[#E4DFD3] focus:border-[#0D5C46] disabled:opacity-70 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D5C46]/25"
            />
          </div>

          <div>
            <label htmlFor="set-late" className="block text-sm font-medium text-[#17231E] mb-1">
              Batas Terlambat
            </label>
            <input
              id="set-late"
              type="time"
              disabled={!canEdit}
              value={lateThreshold}
              onChange={(e) => setLateThreshold(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-[#FAF8F3] border border-[#E4DFD3] focus:border-[#0D5C46] disabled:opacity-70 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0D5C46]/25"
            />
          </div>
        </div>

        {feedback && (
          <div
            role="status"
            className={`p-3.5 rounded-lg text-xs leading-relaxed border ${
              feedback.type === 'error'
                ? 'bg-[#FEF3F2] border-[#FECDCA] text-[#B42318]'
                : feedback.type === 'success'
                  ? 'bg-[#E7F0EC] border-[#0D5C46]/30 text-[#094132]'
                  : 'bg-[#F3ECDA]/70 border-[#C4A15A]/45 text-[#5B4519]'
            }`}
          >
            {feedback.message}
          </div>
        )}

        <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onOpenSupabaseGuide}
            className="text-xs font-medium text-[#0D5C46] underline underline-offset-4 cursor-pointer"
          >
            Lihat skema tabel schools
          </button>
          {canEdit && (
            <button
              type="submit"
              disabled={saving || loading}
              className="px-5 py-2.5 text-sm font-medium text-[#FAF8F3] bg-[#0D5C46] hover:bg-[#094132] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

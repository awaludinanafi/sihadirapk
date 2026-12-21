import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Building2,
  CalendarRange,
  CheckCircle2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AcademicYearRecord,
  Profile,
  School,
  SchoolLevel,
  SemesterRecord,
} from '../../types/database';
import {
  activateAcademicYear,
  activateSemester,
  fetchAcademicYears,
  fetchProfiles,
  fetchSchoolById,
  fetchSchools,
  fetchSemesters,
  isSafeLogoUrl,
  isSupabaseConfigured,
  ROLE_META,
  saveAcademicYear,
  saveSemester,
  setAccountActiveStatus,
  SUPABASE_UNCONNECTED_MESSAGE,
  updateSchoolSettings,
} from '../../lib/supabase';

interface SchoolProfileViewProps {
  profile: Profile | null;
  onOpenSupabaseGuide: () => void;
}

type SettingsTab = 'school' | 'academic' | 'accounts';

const LEVELS: SchoolLevel[] = ['MI', 'MTs', 'MA', 'SD', 'SMP', 'SMA', 'SMK', 'Pesantren'];

export function SchoolProfileView({ profile, onOpenSupabaseGuide }: SchoolProfileViewProps) {
  const canEdit = Boolean(
    profile && (profile.role === 'school_admin' || profile.role === 'super_admin')
  );
  const isSuperAdmin = profile?.role === 'super_admin';

  const [tab, setTab] = useState<SettingsTab>('school');
  const [schoolsList, setSchoolsList] = useState<School[]>([]);
  const [selectedSchoolId, setSelectedSchoolId] = useState<string>(profile?.school_id ?? '');
  const [school, setSchool] = useState<School | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Profil sekolah state
  const [schoolName, setSchoolName] = useState('');
  const [level, setLevel] = useState<SchoolLevel>('MTs');
  const [npsn, setNpsn] = useState('');
  const [npyp, setNpyp] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [schoolEmail, setSchoolEmail] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [principalName, setPrincipalName] = useState('');
  const [contactName, setContactName] = useState('');
  const [academicYear, setAcademicYear] = useState('2026/2027');
  const [activeSemester, setActiveSemester] = useState<'Ganjil' | 'Genap'>('Ganjil');
  const [checkInStart, setCheckInStart] = useState('06:30');
  const [lateThreshold, setLateThreshold] = useState('07:15');
  const [feedback, setFeedback] = useState<{
    type: 'error' | 'success' | 'info';
    message: string;
  } | null>(null);

  // Tahun ajaran & semester state
  const [years, setYears] = useState<AcademicYearRecord[]>([]);
  const [semesters, setSemesters] = useState<SemesterRecord[]>([]);
  const [academicNotice, setAcademicNotice] = useState<string | null>(null);
  const [academicSuccess, setAcademicSuccess] = useState<string | null>(null);
  const [newYearName, setNewYearName] = useState('');
  const [newYearStart, setNewYearStart] = useState('');
  const [newYearEnd, setNewYearEnd] = useState('');
  const [editingYearId, setEditingYearId] = useState<string | null>(null);
  const [semYearId, setSemYearId] = useState('');
  const [semName, setSemName] = useState<'Ganjil' | 'Genap'>('Ganjil');
  const [semStart, setSemStart] = useState('');
  const [semEnd, setSemEnd] = useState('');

  // Kelola akun sekolah state
  const [profilesList, setProfilesList] = useState<Profile[]>([]);
  const [accountsMsg, setAccountsMsg] = useState<string | null>(null);

  const applySchool = (s: School) => {
    setSchool(s);
    setSchoolName(s.name);
    setLevel(s.level);
    setNpsn(s.npsn ?? '');
    setNpyp(s.npyp ?? '');
    setAddress(s.address);
    setPhone(s.phone ?? '');
    setSchoolEmail(s.email ?? '');
    setLogoUrl(s.logo_url ?? '');
    setPrincipalName(s.principal_name ?? s.contact_name ?? '');
    setContactName(s.contact_name);
    setAcademicYear(s.academic_year);
    setActiveSemester(s.active_semester ?? 'Ganjil');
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
          const target = listRes.data.find((x) => x.id === selectedSchoolId) ?? listRes.data[0];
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

  const loadAcademicAndAccounts = async (targetSchoolId: string) => {
    if (!targetSchoolId || !isSupabaseConfigured) return;
    setAcademicNotice(null);
    const [yRes, sRes, pRes] = await Promise.all([
      fetchAcademicYears(targetSchoolId),
      fetchSemesters(targetSchoolId),
      canEdit ? fetchProfiles() : Promise.resolve({ connected: true, data: [], error: null }),
    ]);

    if (yRes.error) setAcademicNotice(yRes.error);
    else {
      setYears(yRes.data ?? []);
      if (yRes.data && yRes.data.length > 0) {
        setSemYearId((prev) =>
          prev && yRes.data!.some((y) => y.id === prev) ? prev : yRes.data![0].id
        );
      } else {
        setSemYearId('');
      }
    }
    if (!sRes.error) setSemesters(sRes.data ?? []);
    if (pRes.data) {
      const scoped = isSuperAdmin
        ? pRes.data.filter((p) => p.school_id === targetSchoolId || p.role === 'super_admin')
        : pRes.data.filter((p) => p.school_id === targetSchoolId);
      setProfilesList(scoped);
    }
  };

  useEffect(() => {
    if (!selectedSchoolId) return;
    void loadAcademicAndAccounts(selectedSchoolId);
  }, [selectedSchoolId]);

  const handleSelectSchool = async (id: string) => {
    setSelectedSchoolId(id);
    setEditingYearId(null);
    setFeedback(null);
    const local = schoolsList.find((s) => s.id === id);
    if (local) {
      applySchool(local);
      return;
    }
    const res = await fetchSchoolById(id);
    if (res.data) applySchool(res.data);
  };

  const handleLogoFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setFeedback({ type: 'error', message: 'Format logo harus PNG, JPG, atau WebP.' });
      return;
    }
    if (file.size > 150 * 1024) {
      setFeedback({
        type: 'error',
        message: 'Ukuran file logo maksimal 150 KB agar ringan di database & laporan PDF.',
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (isSafeLogoUrl(result)) {
        setLogoUrl(result);
        setFeedback(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveSchool = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!canEdit) {
      setFeedback({ type: 'error', message: 'Hanya Admin Sekolah atau Super Admin yang dapat mengubah profil sekolah.' });
      return;
    }
    if (!schoolName.trim() || schoolName.trim().length < 3) {
      setFeedback({ type: 'error', message: 'Nama sekolah atau madrasah minimal 3 karakter.' });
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
      setFeedback({ type: 'error', message: 'NPYP tidak boleh sama dengan NPSN.' });
      return;
    }
    if (!address.trim() || address.trim().length < 5) {
      setFeedback({ type: 'error', message: 'Alamat lengkap sekolah minimal 5 karakter.' });
      return;
    }
    const trimmedEmail = schoolEmail.trim().toLowerCase();
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setFeedback({ type: 'error', message: 'Format email sekolah belum valid.' });
      return;
    }
    const trimmedLogo = logoUrl.trim();
    if (trimmedLogo && !isSafeLogoUrl(trimmedLogo)) {
      setFeedback({
        type: 'error',
        message: 'Logo harus berupa tautan HTTPS atau unggahan gambar PNG/JPG/WebP.',
      });
      return;
    }
    if (!contactName.trim()) {
      setFeedback({ type: 'error', message: 'Nama penanggung jawab wajib diisi.' });
      return;
    }
    if (!isSupabaseConfigured || !selectedSchoolId) {
      setFeedback({ type: 'info', message: SUPABASE_UNCONNECTED_MESSAGE });
      return;
    }

    setSaving(true);
    const payload: Parameters<typeof updateSchoolSettings>[1] = {
      name: schoolName.trim(),
      level,
      npsn: trimmedNpsn || null,
      npyp: trimmedNpyp || null,
      address: address.trim(),
      contact_name: contactName.trim(),
      academic_year: academicYear.trim() || '2026/2027',
      check_in_start: checkInStart,
      late_threshold: lateThreshold,
    };

    // Sertakan kolom tambahan hanya bila diisi/diubah agar tetap kompatibel sebelum migrasi 02f dijalankan
    if (phone.trim() || school?.phone) payload.phone = phone.trim() || null;
    if (trimmedEmail || school?.email) payload.email = trimmedEmail || null;
    if (trimmedLogo || school?.logo_url) payload.logo_url = trimmedLogo || null;
    if (principalName.trim() || school?.principal_name) {
      payload.principal_name = principalName.trim() || null;
    }
    if (school?.active_semester !== undefined || activeSemester !== 'Ganjil') {
      payload.active_semester = activeSemester;
    }

    const res = await updateSchoolSettings(selectedSchoolId, payload);
    setSaving(false);

    if (res.error || !res.data) {
      setFeedback({ type: 'error', message: res.error ?? 'Gagal memperbarui profil sekolah.' });
      return;
    }

    applySchool(res.data);
    if (isSuperAdmin) {
      setSchoolsList((prev) => prev.map((s) => (s.id === res.data!.id ? res.data! : s)));
    }
    setFeedback({ type: 'success', message: 'Profil sekolah berhasil disimpan ke Supabase.' });
  };

  const handleSaveYear = async (e: FormEvent) => {
    e.preventDefault();
    setAcademicNotice(null);
    setAcademicSuccess(null);
    if (!selectedSchoolId) return;
    if (!/^\d{4}\/\d{4}$/.test(newYearName.trim())) {
      setAcademicNotice('Format tahun ajaran harus YYYY/YYYY, contoh: 2026/2027.');
      return;
    }

    const res = await saveAcademicYear({
      id: editingYearId ?? undefined,
      school_id: selectedSchoolId,
      name: newYearName.trim(),
      start_date: newYearStart || null,
      end_date: newYearEnd || null,
    });
    if (res.error) {
      setAcademicNotice(res.error);
      return;
    }
    setNewYearName('');
    setNewYearStart('');
    setNewYearEnd('');
    setEditingYearId(null);
    setAcademicSuccess('Tahun ajaran berhasil disimpan.');
    await loadAcademicAndAccounts(selectedSchoolId);
  };

  const handleActivateYear = async (yearId: string) => {
    if (!selectedSchoolId) return;
    setAcademicNotice(null);
    setAcademicSuccess(null);
    const res = await activateAcademicYear(selectedSchoolId, yearId);
    if (res.error) {
      setAcademicNotice(res.error);
      return;
    }
    setAcademicSuccess('Tahun ajaran aktif berhasil diperbarui.');
    const sRes = await fetchSchoolById(selectedSchoolId);
    if (sRes.data) applySchool(sRes.data);
    await loadAcademicAndAccounts(selectedSchoolId);
  };

  const handleSaveSemester = async (e: FormEvent) => {
    e.preventDefault();
    setAcademicNotice(null);
    setAcademicSuccess(null);
    if (!selectedSchoolId || !semYearId) {
      setAcademicNotice('Tambahkan dan pilih tahun ajaran terlebih dahulu.');
      return;
    }
    const res = await saveSemester({
      school_id: selectedSchoolId,
      academic_year_id: semYearId,
      name: semName,
      start_date: semStart || null,
      end_date: semEnd || null,
    });
    if (res.error) {
      setAcademicNotice(res.error);
      return;
    }
    setSemStart('');
    setSemEnd('');
    setAcademicSuccess(`Semester ${semName} berhasil ditambahkan.`);
    await loadAcademicAndAccounts(selectedSchoolId);
  };

  const handleActivateSemester = async (semesterId: string) => {
    if (!selectedSchoolId) return;
    setAcademicNotice(null);
    setAcademicSuccess(null);
    const res = await activateSemester(selectedSchoolId, semesterId);
    if (res.error) {
      setAcademicNotice(res.error);
      return;
    }
    setAcademicSuccess('Semester aktif berhasil diperbarui.');
    const sRes = await fetchSchoolById(selectedSchoolId);
    if (sRes.data) applySchool(sRes.data);
    await loadAcademicAndAccounts(selectedSchoolId);
  };

  const handleToggleAccount = async (target: Profile) => {
    setAccountsMsg(null);
    const nextActive = !(target.is_active ?? true);
    const res = await setAccountActiveStatus(target.id, nextActive);
    if (res.error) {
      setAccountsMsg(res.error);
      return;
    }
    setProfilesList((prev) =>
      prev.map((p) => (p.id === target.id ? { ...p, is_active: nextActive } : p))
    );
    setAccountsMsg(
      `Akun ${target.full_name} berhasil ${nextActive ? 'diaktifkan' : 'dinonaktifkan'}.`
    );
  };

  const yearMap = new Map(years.map((y) => [y.id, y.name]));

  return (
    <div className="max-w-4xl space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl p-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F2EFE7] border border-[#E4DFD3] rounded-lg w-fit">
          {[
            { id: 'school' as const, label: 'Profil Sekolah', icon: Building2 },
            { id: 'academic' as const, label: 'Tahun Ajaran & Semester', icon: CalendarRange },
            ...(canEdit
              ? [{ id: 'accounts' as const, label: 'Kelola Akun', icon: ShieldCheck }]
              : []),
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                  tab === item.id
                    ? 'bg-[#FFFFFF] text-[#0D5C46] shadow-xs'
                    : 'text-[#52615A] hover:text-[#17231E]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {isSuperAdmin && schoolsList.length > 0 && (
          <select
            value={selectedSchoolId}
            onChange={(e) => void handleSelectSchool(e.target.value)}
            aria-label="Pilih sekolah"
            className="px-3 py-2 text-sm bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
          >
            {schoolsList.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.level})
              </option>
            ))}
          </select>
        )}
      </div>

      {/* TAB 1: PROFIL SEKOLAH */}
      {tab === 'school' && (
        <div className="space-y-5">
          {school && (
            <div className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                {isSafeLogoUrl(school.logo_url) ? (
                  <img
                    src={school.logo_url!}
                    alt={`Logo ${school.name}`}
                    className="w-12 h-12 rounded-lg object-contain border border-[#E4DFD3] bg-[#FAF8F3] shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-lg bg-[#E7F0EC] text-[#0D5C46] flex items-center justify-center shrink-0">
                    <Building2 className="w-6 h-6" strokeWidth={1.7} />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-base font-semibold text-[#17231E] truncate">{school.name}</p>
                  <p className="text-xs text-[#52615A] mt-0.5 font-mono tabular-nums">
                    {school.level} · {school.npsn ? `NPSN ${school.npsn}` : 'NPSN —'} ·{' '}
                    {school.npyp ? `NPYP ${school.npyp}` : 'NPYP —'}
                  </p>
                  <p className="text-xs text-[#78867F] mt-0.5">
                    TA {school.academic_year} · Semester {school.active_semester ?? 'Ganjil'}
                  </p>
                </div>
              </div>
              <span className="px-3 py-1 rounded-full text-xs font-medium bg-[#E7F0EC] text-[#094132] capitalize shrink-0 self-start sm:self-center">
                {school.account_status}
              </span>
            </div>
          )}

          <form
            onSubmit={handleSaveSchool}
            noValidate
            className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl p-5 sm:p-6 space-y-5"
          >
            <div className="pb-3 border-b border-[#E4DFD3] flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#17231E]">Identitas &amp; Logo Sekolah</h2>
                <p className="text-xs text-[#52615A] mt-0.5">
                  Identitas ini tampil pada dashboard dan kop laporan PDF/cetak.
                </p>
              </div>
              {loading && <RefreshCw className="w-4 h-4 text-[#0D5C46] animate-spin shrink-0 mt-1" />}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-xl bg-[#FAF8F3] border border-[#E4DFD3]">
              {isSafeLogoUrl(logoUrl) ? (
                <img
                  src={logoUrl}
                  alt="Pratinjau logo sekolah"
                  className="w-16 h-16 rounded-lg object-contain border border-[#E4DFD3] bg-[#FFFFFF] shrink-0"
                />
              ) : (
                <div className="w-16 h-16 rounded-lg border border-dashed border-[#C4A15A] bg-[#FFFFFF] flex items-center justify-center text-[#78867F] shrink-0">
                  <Building2 className="w-6 h-6" />
                </div>
              )}
              <div className="flex-1 space-y-2 min-w-0">
                <input
                  type="url"
                  disabled={!canEdit}
                  value={logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  placeholder="Tempel tautan logo https://... atau unggah gambar"
                  className="w-full px-3 py-2 text-xs bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none disabled:opacity-60"
                />
                {canEdit && (
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0D5C46] bg-[#E7F0EC] hover:bg-[#d7e7e0] rounded-lg cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      Unggah Logo (maks. 150 KB)
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleLogoFileChange}
                        className="sr-only"
                      />
                    </label>
                    {logoUrl && (
                      <button
                        type="button"
                        onClick={() => setLogoUrl('')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-[#B42318] hover:bg-[#FEF3F2] rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Hapus Logo
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-[#17231E] mb-1">
                  Nama Sekolah / Madrasah
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none disabled:opacity-70"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#17231E] mb-1">Jenjang</label>
                <select
                  disabled={!canEdit}
                  value={level}
                  onChange={(e) => setLevel(e.target.value as SchoolLevel)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none disabled:opacity-70"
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
                <label className="block text-sm font-medium text-[#17231E] mb-1">NPSN (Opsional)</label>
                <input
                  inputMode="numeric"
                  maxLength={8}
                  disabled={!canEdit}
                  value={npsn}
                  onChange={(e) => setNpsn(e.target.value.replace(/\D/g, ''))}
                  placeholder="8 digit angka"
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg disabled:opacity-70"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#17231E] mb-1">NPYP (Opsional)</label>
                <input
                  disabled={!canEdit}
                  value={npyp}
                  onChange={(e) => setNpyp(e.target.value)}
                  placeholder="Kosongkan bila tidak ada"
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg disabled:opacity-70"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#17231E] mb-1">No. Telepon Sekolah</label>
                <input
                  disabled={!canEdit}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="021 / 08xxxxxxxx"
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg disabled:opacity-70"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#17231E] mb-1">Email Sekolah</label>
                <input
                  type="email"
                  disabled={!canEdit}
                  value={schoolEmail}
                  onChange={(e) => setSchoolEmail(e.target.value)}
                  placeholder="info@sekolah.sch.id"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg disabled:opacity-70"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-[#17231E] mb-1">Alamat Sekolah</label>
                <textarea
                  rows={2}
                  disabled={!canEdit}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg disabled:opacity-70"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#17231E] mb-1">Nama Kepala Sekolah</label>
                <input
                  disabled={!canEdit}
                  value={principalName}
                  onChange={(e) => setPrincipalName(e.target.value)}
                  placeholder="Nama lengkap & gelar"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg disabled:opacity-70"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#17231E] mb-1">Penanggung Jawab Admin</label>
                <input
                  disabled={!canEdit}
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg disabled:opacity-70"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#17231E] mb-1">Tahun Ajaran Aktif</label>
                <input
                  disabled={!canEdit}
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg disabled:opacity-70"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#17231E] mb-1">Semester Aktif</label>
                <select
                  disabled={!canEdit}
                  value={activeSemester}
                  onChange={(e) => setActiveSemester(e.target.value as 'Ganjil' | 'Genap')}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg disabled:opacity-70"
                >
                  <option value="Ganjil">Ganjil</option>
                  <option value="Genap">Genap</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-[#17231E] mb-1">Jam Mulai Presensi</label>
                <input
                  type="time"
                  disabled={!canEdit}
                  value={checkInStart}
                  onChange={(e) => setCheckInStart(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg disabled:opacity-70"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#17231E] mb-1">Batas Terlambat</label>
                <input
                  type="time"
                  disabled={!canEdit}
                  value={lateThreshold}
                  onChange={(e) => setLateThreshold(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg disabled:opacity-70"
                />
              </div>
            </div>

            {feedback && (
              <div
                role="status"
                className={`p-3.5 rounded-lg text-xs border ${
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
                Lihat panduan skema Supabase
              </button>
              {canEdit && (
                <button
                  type="submit"
                  disabled={saving || loading}
                  className="px-5 py-2.5 text-sm font-medium text-[#FAF8F3] bg-[#0D5C46] hover:bg-[#094132] disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Profil Sekolah'}
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      {/* TAB 2: TAHUN AJARAN & SEMESTER */}
      {tab === 'academic' && (
        <div className="space-y-5">
          {academicNotice && (
            <div className="p-3.5 rounded-xl bg-[#F3ECDA]/70 border border-[#C4A15A]/45 text-xs text-[#5B4519]">
              {academicNotice}
            </div>
          )}
          {academicSuccess && (
            <div className="p-3.5 rounded-xl bg-[#E7F0EC] border border-[#0D5C46]/30 text-xs text-[#094132]">
              {academicSuccess}
            </div>
          )}

          {/* Daftar Tahun Ajaran */}
          <div className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl p-5 space-y-4">
            <h2 className="text-base font-semibold text-[#17231E]">Tahun Ajaran</h2>
            {canEdit && (
              <form onSubmit={handleSaveYear} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <input
                  value={newYearName}
                  onChange={(e) => setNewYearName(e.target.value)}
                  placeholder="2026/2027"
                  className="px-3 py-2 text-sm font-mono bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg"
                />
                <input
                  type="date"
                  value={newYearStart}
                  onChange={(e) => setNewYearStart(e.target.value)}
                  aria-label="Tanggal mulai tahun ajaran"
                  className="px-3 py-2 text-sm font-mono bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg"
                />
                <input
                  type="date"
                  value={newYearEnd}
                  onChange={(e) => setNewYearEnd(e.target.value)}
                  aria-label="Tanggal selesai tahun ajaran"
                  className="px-3 py-2 text-sm font-mono bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-[#FAF8F3] bg-[#0D5C46] hover:bg-[#094132] rounded-lg cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {editingYearId ? 'Simpan Edit' : 'Tambah'}
                </button>
              </form>
            )}

            <div className="divide-y divide-[#E4DFD3] border-t border-[#E4DFD3]">
              {years.length > 0 ? (
                years.map((y) => (
                  <div key={y.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                    <div>
                      <span className="font-mono font-semibold text-[#17231E]">{y.name}</span>
                      {(y.start_date || y.end_date) && (
                        <span className="ml-2 text-xs text-[#78867F] font-mono">
                          {y.start_date ?? '—'} s/d {y.end_date ?? '—'}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {y.is_active ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-[#E7F0EC] text-[#094132]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Aktif
                        </span>
                      ) : canEdit ? (
                        <button
                          type="button"
                          onClick={() => void handleActivateYear(y.id)}
                          className="px-3 py-1 text-xs font-medium text-[#0D5C46] border border-[#0D5C46]/35 rounded-lg hover:bg-[#E7F0EC] cursor-pointer"
                        >
                          Jadikan Aktif
                        </button>
                      ) : (
                        <span className="text-xs text-[#78867F]">Arsip</span>
                      )}
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingYearId(y.id);
                            setNewYearName(y.name);
                            setNewYearStart(y.start_date ?? '');
                            setNewYearEnd(y.end_date ?? '');
                          }}
                          className="text-xs text-[#52615A] hover:text-[#0D5C46] underline cursor-pointer"
                        >
                          Edit
                        </button>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <p className="py-6 text-center text-xs text-[#52615A]">
                  Belum ada riwayat tahun ajaran tersimpan. (Aktif saat ini: {academicYear})
                </p>
              )}
            </div>
          </div>

          {/* Daftar Semester */}
          <div className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl p-5 space-y-4">
            <h2 className="text-base font-semibold text-[#17231E]">Semester (Ganjil / Genap)</h2>
            {canEdit && years.length > 0 && (
              <form onSubmit={handleSaveSemester} className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
                <select
                  value={semYearId}
                  onChange={(e) => setSemYearId(e.target.value)}
                  className="px-3 py-2 text-sm bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg"
                >
                  {years.map((y) => (
                    <option key={y.id} value={y.id}>
                      {y.name}
                    </option>
                  ))}
                </select>
                <select
                  value={semName}
                  onChange={(e) => setSemName(e.target.value as 'Ganjil' | 'Genap')}
                  className="px-3 py-2 text-sm bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg"
                >
                  <option value="Ganjil">Ganjil</option>
                  <option value="Genap">Genap</option>
                </select>
                <input
                  type="date"
                  value={semStart}
                  onChange={(e) => setSemStart(e.target.value)}
                  aria-label="Tanggal mulai semester"
                  className="px-3 py-2 text-sm font-mono bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg"
                />
                <input
                  type="date"
                  value={semEnd}
                  onChange={(e) => setSemEnd(e.target.value)}
                  aria-label="Tanggal selesai semester"
                  className="px-3 py-2 text-sm font-mono bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg"
                />
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-[#FAF8F3] bg-[#0D5C46] hover:bg-[#094132] rounded-lg cursor-pointer"
                >
                  Simpan Semester
                </button>
              </form>
            )}

            <div className="divide-y divide-[#E4DFD3] border-t border-[#E4DFD3]">
              {semesters.length > 0 ? (
                semesters.map((s) => (
                  <div key={s.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                    <div>
                      <span className="font-medium text-[#17231E]">
                        Semester {s.name} ·{' '}
                        <span className="font-mono">{yearMap.get(s.academic_year_id) ?? '—'}</span>
                      </span>
                      {(s.start_date || s.end_date) && (
                        <span className="ml-2 text-xs text-[#78867F] font-mono">
                          {s.start_date ?? '—'} s/d {s.end_date ?? '—'}
                        </span>
                      )}
                    </div>
                    {s.is_active ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-[#E7F0EC] text-[#094132]">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Aktif
                      </span>
                    ) : canEdit ? (
                      <button
                        type="button"
                        onClick={() => void handleActivateSemester(s.id)}
                        className="px-3 py-1 text-xs font-medium text-[#0D5C46] border border-[#0D5C46]/35 rounded-lg hover:bg-[#E7F0EC] cursor-pointer"
                      >
                        Aktifkan
                      </button>
                    ) : (
                      <span className="text-xs text-[#78867F]">Arsip</span>
                    )}
                  </div>
                ))
              ) : (
                <p className="py-6 text-center text-xs text-[#52615A]">
                  Belum ada data semester tersimpan. Riwayat semester sebelumnya akan selalu disimpan untuk laporan historis.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: KELOLA AKUN SEKOLAH */}
      {tab === 'accounts' && canEdit && (
        <div className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E4DFD3]">
            <h2 className="text-base font-semibold text-[#17231E]">Status Akun Pengguna</h2>
            <p className="text-xs text-[#52615A] mt-0.5">
              Aktifkan atau nonaktifkan akses akun sesuai kewenangan. Perubahan peran tidak tersedia dari antarmuka ini.
            </p>
          </div>
          {accountsMsg && (
            <div className="mx-5 mt-4 p-3 rounded-lg bg-[#E7F0EC] border border-[#0D5C46]/30 text-xs text-[#094132]">
              {accountsMsg}
            </div>
          )}
          <div className="overflow-x-auto mt-2">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F2EFE7]/75 border-b border-[#E4DFD3] text-xs font-semibold text-[#52615A]">
                  <th className="px-5 py-3">Nama</th>
                  <th className="px-5 py-3">Email</th>
                  <th className="px-5 py-3">Peran</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {profilesList.length > 0 ? (
                  profilesList.map((p) => {
                    const active = p.is_active ?? true;
                    const canToggle =
                      p.id !== profile?.id &&
                      p.role !== 'super_admin' &&
                      (isSuperAdmin || p.role !== 'school_admin');
                    return (
                      <tr key={p.id} className="border-b border-[#E4DFD3]/70 last:border-b-0 text-sm">
                        <td className="px-5 py-3 font-medium text-[#17231E] whitespace-nowrap">
                          {p.full_name}
                        </td>
                        <td className="px-5 py-3 text-xs text-[#52615A] whitespace-nowrap">{p.email}</td>
                        <td className="px-5 py-3 text-xs text-[#0D5C46] font-medium whitespace-nowrap">
                          {ROLE_META[p.role].label}
                        </td>
                        <td className="px-5 py-3 whitespace-nowrap">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium ${
                              active ? 'bg-[#E7F0EC] text-[#094132]' : 'bg-[#FEF3F2] text-[#B42318]'
                            }`}
                          >
                            {active ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right whitespace-nowrap">
                          {canToggle ? (
                            <button
                              type="button"
                              onClick={() => void handleToggleAccount(p)}
                              className={`px-3 py-1 text-xs font-medium rounded-lg border cursor-pointer ${
                                active
                                  ? 'text-[#B42318] border-[#FECDCA] hover:bg-[#FEF3F2]'
                                  : 'text-[#0D5C46] border-[#0D5C46]/35 hover:bg-[#E7F0EC]'
                              }`}
                            >
                              {active ? 'Nonaktifkan' : 'Aktifkan'}
                            </button>
                          ) : (
                            <span className="text-xs text-[#78867F]">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={5} className="px-5 py-10 text-center text-xs text-[#52615A]">
                      Belum ada daftar akun pengguna untuk sekolah ini.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

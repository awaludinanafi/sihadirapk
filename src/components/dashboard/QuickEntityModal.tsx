import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { AttendanceStatus, Profile } from '../../types/database';
import {
  createClassroom,
  createStudent,
  createTeacher,
  isSupabaseConfigured,
  SUPABASE_UNCONNECTED_MESSAGE,
} from '../../lib/supabase';

interface QuickEntityModalProps {
  entityId: string | null;
  profile: Profile | null;
  onClose: () => void;
  onSaved?: () => void;
  onOpenSupabaseGuide: () => void;
}

const MODAL_TITLES: Record<string, string> = {
  teachers: 'Tambah Data Guru',
  classes: 'Tambah Data Kelas',
  students: 'Tambah Data Siswa',
  schedules: 'Tambah Jadwal Pelajaran',
  attendance: 'Catat Absensi Siswa',
  schools: 'Tambah Sekolah / Madrasah',
};

export function QuickEntityModal({
  entityId,
  profile,
  onClose,
  onSaved,
  onOpenSupabaseGuide,
}: QuickEntityModalProps) {
  const [name, setName] = useState('');
  const [secondary, setSecondary] = useState('');
  const [tertiary, setTertiary] = useState('');
  const [extra, setExtra] = useState('');
  const [status, setStatus] = useState<AttendanceStatus>('hadir');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'error' | 'success' | 'info';
    message: string;
  } | null>(null);

  if (!entityId || !MODAL_TITLES[entityId]) return null;

  const resetAndClose = () => {
    setName('');
    setSecondary('');
    setTertiary('');
    setExtra('');
    setFeedback(null);
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!name.trim()) {
      setFeedback({ type: 'error', message: 'Kolom utama wajib diisi.' });
      return;
    }

    if (!isSupabaseConfigured) {
      setFeedback({ type: 'info', message: SUPABASE_UNCONNECTED_MESSAGE });
      return;
    }

    if (!profile?.school_id) {
      setFeedback({
        type: 'info',
        message:
          'Masuk dengan akun sekolah yang memiliki school_id aktif untuk menyimpan data ini.',
      });
      return;
    }

    setSubmitting(true);
    if (entityId === 'teachers') {
      if (!extra.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(extra.trim())) {
        setSubmitting(false);
        setFeedback({ type: 'error', message: 'Email guru yang valid wajib diisi.' });
        return;
      }
      const res = await createTeacher({
        school_id: profile.school_id,
        full_name: name.trim(),
        nip_nuptk: secondary.trim() || null,
        phone: tertiary.trim() || null,
        email: extra.trim(),
        subject_specialty: null,
        gender: null,
        employment_status: null,
        is_active: true,
      });
      setSubmitting(false);
      if (res.error) {
        setFeedback({ type: 'error', message: res.error });
        return;
      }
      onSaved?.();
      resetAndClose();
      return;
    }

    if (entityId === 'classes') {
      const res = await createClassroom({
        school_id: profile.school_id,
        name: name.trim(),
        grade_level: secondary.trim() || '-',
        academic_year: tertiary.trim() || '2026/2027',
        homeroom_teacher_id: null,
        capacity: null,
      });
      setSubmitting(false);
      if (res.error) {
        setFeedback({ type: 'error', message: res.error });
        return;
      }
      onSaved?.();
      resetAndClose();
      return;
    }

    if (entityId === 'students') {
      if (!secondary.trim()) {
        setSubmitting(false);
        setFeedback({ type: 'error', message: 'NIS / NISN siswa wajib diisi.' });
        return;
      }
      const res = await createStudent({
        school_id: profile.school_id,
        classroom_id: null,
        nis_nisn: secondary.trim(),
        nisn: null,
        full_name: name.trim(),
        gender: tertiary === 'P' ? 'P' : 'L',
        birth_date: null,
        address: null,
        guardian_name: null,
        guardian_phone: null,
        is_active: true,
      });
      setSubmitting(false);
      if (res.error) {
        setFeedback({ type: 'error', message: res.error });
        return;
      }
      onSaved?.();
      resetAndClose();
      return;
    }

    setSubmitting(false);
    setFeedback({
      type: 'info',
      message:
        'Untuk jadwal dan pencatatan absensi, pilih relasi kelas/guru/siswa yang sudah tersimpan di database.',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#17231E]/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={resetAndClose}
    >
      <div
        className="w-full max-w-lg bg-[#FAF8F3] border border-[#E4DFD3] rounded-xl shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4DFD3]">
          <h2 className="text-lg font-semibold text-[#17231E]">{MODAL_TITLES[entityId]}</h2>
          <button
            type="button"
            onClick={resetAndClose}
            className="p-2 rounded-lg text-[#52615A] hover:bg-[#F2EFE7] cursor-pointer"
            aria-label="Tutup formulir"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {entityId === 'teachers' && (
            <>
              <div>
                <label className="block text-sm font-medium text-[#17231E] mb-1">Nama Guru</label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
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
                    value={secondary}
                    onChange={(e) => setSecondary(e.target.value)}
                    placeholder="Kosongkan bila tidak ada"
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#17231E] mb-1">Nomor Telepon</label>
                  <input
                    value={tertiary}
                    onChange={(e) => setTertiary(e.target.value)}
                    placeholder="08xxxxxxxxxx"
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-[#17231E] mb-1">Email Guru</label>
                <input
                  type="email"
                  value={extra}
                  onChange={(e) => setExtra(e.target.value)}
                  placeholder="guru@sekolah.sch.id"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                />
              </div>
            </>
          )}

          {entityId === 'classes' && (
            <>
              <div>
                <label className="block text-sm font-medium text-[#17231E] mb-1">Nama Kelas</label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: VII-A / X IPA 1"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-sm font-medium text-[#17231E] mb-1">Tingkat</label>
                  <input
                    value={secondary}
                    onChange={(e) => setSecondary(e.target.value)}
                    placeholder="Contoh: Kelas 7 / X"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#17231E] mb-1">Tahun Ajaran</label>
                  <input
                    value={tertiary}
                    onChange={(e) => setTertiary(e.target.value)}
                    placeholder="2026/2027"
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                  />
                </div>
              </div>
            </>
          )}

          {entityId === 'students' && (
            <>
              <div>
                <label className="block text-sm font-medium text-[#17231E] mb-1">Nama Siswa</label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nama lengkap siswa"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-sm font-medium text-[#17231E] mb-1">NIS / NISN</label>
                  <input
                    value={secondary}
                    onChange={(e) => setSecondary(e.target.value)}
                    placeholder="Nomor induk siswa"
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#17231E] mb-1">Jenis Kelamin</label>
                  <select
                    value={tertiary || 'L'}
                    onChange={(e) => setTertiary(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                  >
                    <option value="L">Laki-laki</option>
                    <option value="P">Perempuan</option>
                  </select>
                </div>
              </div>
            </>
          )}

          {entityId === 'schedules' && (
            <>
              <div>
                <label className="block text-sm font-medium text-[#17231E] mb-1">
                  Mata Pelajaran / Kegiatan
                </label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Matematika / Shalat Dhuha"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-sm font-medium text-[#17231E] mb-1">Hari</label>
                  <select
                    value={secondary || '1'}
                    onChange={(e) => setSecondary(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                  >
                    <option value="1">Senin</option>
                    <option value="2">Selasa</option>
                    <option value="3">Rabu</option>
                    <option value="4">Kamis</option>
                    <option value="5">Jumat</option>
                    <option value="6">Sabtu</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#17231E] mb-1">Jam Mulai</label>
                  <input
                    type="time"
                    value={tertiary}
                    onChange={(e) => setTertiary(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm font-mono bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#17231E] mb-1">Jam Selesai</label>
                  <input
                    type="time"
                    value={extra}
                    onChange={(e) => setExtra(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm font-mono bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                  />
                </div>
              </div>
            </>
          )}

          {entityId === 'attendance' && (
            <>
              <div>
                <label className="block text-sm font-medium text-[#17231E] mb-1">
                  Nama Siswa / NIS
                </label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Pilih siswa setelah database terhubung"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-sm font-medium text-[#17231E] mb-1">Tanggal</label>
                  <input
                    type="date"
                    value={secondary}
                    onChange={(e) => setSecondary(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#17231E] mb-1">
                    Status Kehadiran
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as AttendanceStatus)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                  >
                    <option value="hadir">Hadir</option>
                    <option value="izin">Izin</option>
                    <option value="sakit">Sakit</option>
                    <option value="alpa">Alpa</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-[#17231E] mb-1">Keterangan</label>
                <textarea
                  rows={2}
                  value={tertiary}
                  onChange={(e) => setTertiary(e.target.value)}
                  placeholder="Catatan tambahan (opsional)"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                />
              </div>
            </>
          )}

          {entityId === 'schools' && (
            <>
              <div>
                <label className="block text-sm font-medium text-[#17231E] mb-1">
                  Nama Sekolah / Madrasah
                </label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nama resmi lembaga"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-sm font-medium text-[#17231E] mb-1">
                    NPSN (Opsional)
                  </label>
                  <input
                    value={secondary}
                    onChange={(e) => setSecondary(e.target.value.replace(/\D/g, '').slice(0, 8))}
                    placeholder="8 digit angka"
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#17231E] mb-1">
                    NPYP (Opsional)
                  </label>
                  <input
                    value={tertiary}
                    onChange={(e) => setTertiary(e.target.value)}
                    placeholder="Kosongkan bila tanpa yayasan"
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                  />
                </div>
              </div>
            </>
          )}

          {feedback && (
            <div
              role="status"
              className={`p-3.5 rounded-lg text-xs leading-relaxed border ${
                feedback.type === 'error'
                  ? 'bg-[#FEF3F2] border-[#FECDCA] text-[#B42318]'
                  : 'bg-[#F3ECDA]/70 border-[#C4A15A]/45 text-[#5B4519]'
              }`}
            >
              {feedback.message}{' '}
              {!isSupabaseConfigured && (
                <button
                  type="button"
                  onClick={onOpenSupabaseGuide}
                  className="font-semibold text-[#0D5C46] underline underline-offset-2 cursor-pointer"
                >
                  Panduan Koneksi
                </button>
              )}
            </div>
          )}

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={resetAndClose}
              className="px-4 py-2 text-sm font-medium text-[#52615A] hover:text-[#17231E] border border-[#E4DFD3] rounded-lg cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-sm font-medium text-[#FAF8F3] bg-[#0D5C46] hover:bg-[#094132] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              {submitting ? 'Menyimpan...' : 'Simpan Data'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

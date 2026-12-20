import { useState, type FormEvent } from 'react';
import { AlertCircle, Eye, EyeOff } from 'lucide-react';
import type { SchoolLevel } from '../types/database';
import { isSupabaseConfigured, registerSchoolAccount } from '../lib/supabase';
import { AuthLayout } from '../components/auth/AuthLayout';

interface RegisterSchoolPageProps {
  onBackHome: () => void;
  onGoLogin: () => void;
  onOpenSupabaseGuide: () => void;
  onRegisteredSession?: (userId: string) => void;
}

const LEVELS: SchoolLevel[] = ['MI', 'MTs', 'MA', 'SD', 'SMP', 'SMA', 'SMK', 'Pesantren'];

export function RegisterSchoolPage({
  onBackHome,
  onGoLogin,
  onOpenSupabaseGuide,
  onRegisteredSession,
}: RegisterSchoolPageProps) {
  const [schoolName, setSchoolName] = useState('');
  const [level, setLevel] = useState<SchoolLevel>('MTs');
  const [npsn, setNpsn] = useState('');
  const [npyp, setNpyp] = useState('');
  const [address, setAddress] = useState('');
  const [adminName, setAdminName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{
    type: 'unconnected' | 'error' | 'success';
    message: string;
  } | null>(null);

  const validate = () => {
    const next: Record<string, string> = {};
    if (!schoolName.trim() || schoolName.trim().length < 3) {
      next.schoolName = 'Nama sekolah atau madrasah wajib diisi (minimal 3 karakter).';
    }
    const trimmedNpsn = npsn.trim();
    const trimmedNpyp = npyp.trim();

    if (trimmedNpsn && !/^\d{8}$/.test(trimmedNpsn)) {
      next.npsn = 'NPSN harus terdiri dari 8 digit angka apabila diisi.';
    }
    if (trimmedNpyp) {
      if (trimmedNpyp.length < 4) {
        next.npyp = 'NPYP minimal 4 karakter apabila diisi.';
      } else if (trimmedNpsn && trimmedNpyp === trimmedNpsn) {
        next.npyp = 'NPYP harus berbeda dari NPSN.';
      }
    }
    if (!address.trim() || address.trim().length < 5) {
      next.address = 'Alamat lengkap sekolah wajib diisi.';
    }
    if (!adminName.trim()) {
      next.adminName = 'Nama penanggung jawab wajib diisi.';
    }
    if (!email.trim()) {
      next.email = 'Email admin wajib diisi.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = 'Format email tidak valid.';
    }
    if (password.length < 8) {
      next.password = 'Password minimal 8 karakter.';
    }
    if (confirmPassword !== password) {
      next.confirmPassword = 'Konfirmasi password belum cocok.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!validate()) return;

    setSubmitting(true);
    const result = await registerSchoolAccount({
      schoolName: schoolName.trim(),
      npsn: npsn.trim() || null,
      npyp: npyp.trim() || null,
      level,
      address: address.trim(),
      adminName: adminName.trim(),
      email: email.trim(),
      password,
    });
    setSubmitting(false);

    if (!result.connected) {
      setFeedback({
        type: 'unconnected',
        message:
          'Seluruh data pendaftaran telah lolos validasi, tetapi akun belum dapat disimpan karena backend database belum terhubung pada lingkungan ini.',
      });
      return;
    }

    if (result.error) {
      setFeedback({ type: 'error', message: result.error });
      return;
    }

    if (result.data?.hasSession && result.data.userId) {
      setFeedback({
        type: 'success',
        message: 'Akun berhasil dibuat. Mengarahkan langsung ke Dashboard Admin Sekolah...',
      });
      onRegisteredSession?.(result.data.userId);
      return;
    }

    setFeedback({
      type: 'success',
      message:
        'Akun berhasil dibuat, namun Supabase saat ini masih mengaktifkan konfirmasi email. Matikan opsi "Confirm email" di Authentication → Providers → Email agar pendaftar baru bisa langsung masuk.',
    });
  };

  return (
    <AuthLayout
      onBackHome={onBackHome}
      title="Daftar Sekolah & Madrasah"
      subtitle="Lengkapi identitas resmi lembaga. NPSN dan NPYP bersifat opsional dan dapat dikosongkan."
    >
      {!isSupabaseConfigured && (
        <div className="mb-5 p-3.5 rounded-xl bg-[#F3ECDA]/70 border border-[#C4A15A]/45 text-xs text-[#5B4519] leading-relaxed">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#8C6D2E]" />
            <div>
              Backend database belum terhubung pada lingkungan ini. Hubungkan kredensial{' '}
              <button
                type="button"
                onClick={onOpenSupabaseGuide}
                className="font-medium text-[#0D5C46] underline underline-offset-2 cursor-pointer"
              >
                Supabase
              </button>{' '}
              agar pendaftaran sekolah dapat disimpan secara nyata.
            </div>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className="sm:col-span-2">
            <label htmlFor="reg-school" className="block text-sm font-medium text-[#17231E] mb-1">
              Nama Sekolah / Madrasah
            </label>
            <input
              id="reg-school"
              type="text"
              value={schoolName}
              onChange={(e) => {
                setSchoolName(e.target.value);
                setErrors((p) => ({ ...p, schoolName: '' }));
              }}
              placeholder="Contoh: MTs Al-Hikmah"
              className={`w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border rounded-lg text-[#17231E] placeholder:text-[#78867F] focus:outline-none focus:ring-2 focus:ring-[#0D5C46]/30 ${
                errors.schoolName ? 'border-[#B42318]' : 'border-[#E4DFD3] focus:border-[#0D5C46]'
              }`}
            />
            {errors.schoolName && <p className="mt-1 text-xs text-[#B42318]">{errors.schoolName}</p>}
          </div>

          <div>
            <label htmlFor="reg-level" className="block text-sm font-medium text-[#17231E] mb-1">
              Jenjang
            </label>
            <select
              id="reg-level"
              value={level}
              onChange={(e) => setLevel(e.target.value as SchoolLevel)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#E4DFD3] focus:border-[#0D5C46] rounded-lg text-[#17231E] focus:outline-none focus:ring-2 focus:ring-[#0D5C46]/30"
            >
              {LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="reg-npsn" className="block text-sm font-medium text-[#17231E] mb-1">
              NPSN (Opsional)
            </label>
            <input
              id="reg-npsn"
              type="text"
              inputMode="numeric"
              maxLength={8}
              value={npsn}
              onChange={(e) => {
                setNpsn(e.target.value.replace(/\D/g, ''));
                setErrors((p) => ({ ...p, npsn: '' }));
              }}
              placeholder="8 digit angka"
              className={`w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-[#FFFFFF] border rounded-lg text-[#17231E] placeholder:font-sans placeholder:text-[#78867F] focus:outline-none focus:ring-2 focus:ring-[#0D5C46]/30 ${
                errors.npsn ? 'border-[#B42318]' : 'border-[#E4DFD3] focus:border-[#0D5C46]'
              }`}
            />
            {errors.npsn ? (
              <p className="mt-1 text-xs text-[#B42318]">{errors.npsn}</p>
            ) : (
              <p className="mt-1 text-[11px] text-[#78867F]">Nomor Pokok Sekolah Nasional</p>
            )}
          </div>

          <div>
            <label htmlFor="reg-npyp" className="block text-sm font-medium text-[#17231E] mb-1">
              NPYP (Opsional)
            </label>
            <input
              id="reg-npyp"
              type="text"
              value={npyp}
              onChange={(e) => {
                setNpyp(e.target.value);
                setErrors((p) => ({ ...p, npyp: '' }));
              }}
              placeholder="Kosongkan bila tanpa yayasan"
              className={`w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-[#FFFFFF] border rounded-lg text-[#17231E] placeholder:font-sans placeholder:text-[#78867F] focus:outline-none focus:ring-2 focus:ring-[#0D5C46]/30 ${
                errors.npyp ? 'border-[#B42318]' : 'border-[#E4DFD3] focus:border-[#0D5C46]'
              }`}
            />
            {errors.npyp ? (
              <p className="mt-1 text-xs text-[#B42318]">{errors.npyp}</p>
            ) : (
              <p className="mt-1 text-[11px] text-[#78867F]">Nomor Pokok Yayasan Pendidikan</p>
            )}
          </div>
        </div>

        <div>
          <label htmlFor="reg-address" className="block text-sm font-medium text-[#17231E] mb-1">
            Alamat Sekolah
          </label>
          <textarea
            id="reg-address"
            rows={2}
            value={address}
            onChange={(e) => {
              setAddress(e.target.value);
              setErrors((p) => ({ ...p, address: '' }));
            }}
            placeholder="Jalan, kecamatan, kabupaten/kota, provinsi"
            className={`w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border rounded-lg text-[#17231E] placeholder:text-[#78867F] focus:outline-none focus:ring-2 focus:ring-[#0D5C46]/30 ${
              errors.address ? 'border-[#B42318]' : 'border-[#E4DFD3] focus:border-[#0D5C46]'
            }`}
          />
          {errors.address && <p className="mt-1 text-xs text-[#B42318]">{errors.address}</p>}
        </div>

        <div>
          <label htmlFor="reg-admin" className="block text-sm font-medium text-[#17231E] mb-1">
            Nama Penanggung Jawab
          </label>
          <input
            id="reg-admin"
            type="text"
            value={adminName}
            onChange={(e) => {
              setAdminName(e.target.value);
              setErrors((p) => ({ ...p, adminName: '' }));
            }}
            placeholder="Nama lengkap admin / kepala sekolah"
            className={`w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border rounded-lg text-[#17231E] placeholder:text-[#78867F] focus:outline-none focus:ring-2 focus:ring-[#0D5C46]/30 ${
              errors.adminName ? 'border-[#B42318]' : 'border-[#E4DFD3] focus:border-[#0D5C46]'
            }`}
          />
          {errors.adminName && <p className="mt-1 text-xs text-[#B42318]">{errors.adminName}</p>}
        </div>

        <div>
          <label htmlFor="reg-email" className="block text-sm font-medium text-[#17231E] mb-1">
            Email Admin
          </label>
          <input
            id="reg-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setErrors((p) => ({ ...p, email: '' }));
            }}
            placeholder="admin@lembaga.sch.id"
            className={`w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border rounded-lg text-[#17231E] placeholder:text-[#78867F] focus:outline-none focus:ring-2 focus:ring-[#0D5C46]/30 ${
              errors.email ? 'border-[#B42318]' : 'border-[#E4DFD3] focus:border-[#0D5C46]'
            }`}
          />
          {errors.email && <p className="mt-1 text-xs text-[#B42318]">{errors.email}</p>}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="reg-password" className="block text-sm font-medium text-[#17231E] mb-1">
              Password
            </label>
            <div className="relative">
              <input
                id="reg-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setErrors((p) => ({ ...p, password: '' }));
                }}
                placeholder="Min. 8 karakter"
                className={`w-full pl-3.5 pr-10 py-2.5 text-sm bg-[#FFFFFF] border rounded-lg text-[#17231E] focus:outline-none focus:ring-2 focus:ring-[#0D5C46]/30 ${
                  errors.password ? 'border-[#B42318]' : 'border-[#E4DFD3] focus:border-[#0D5C46]'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((p) => !p)}
                aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#52615A] hover:text-[#0D5C46] cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {errors.password && <p className="mt-1 text-xs text-[#B42318]">{errors.password}</p>}
          </div>

          <div>
            <label htmlFor="reg-confirm" className="block text-sm font-medium text-[#17231E] mb-1">
              Konfirmasi Password
            </label>
            <input
              id="reg-confirm"
              type={showPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                setErrors((p) => ({ ...p, confirmPassword: '' }));
              }}
              placeholder="Ulangi password"
              className={`w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border rounded-lg text-[#17231E] focus:outline-none focus:ring-2 focus:ring-[#0D5C46]/30 ${
                errors.confirmPassword
                  ? 'border-[#B42318]'
                  : 'border-[#E4DFD3] focus:border-[#0D5C46]'
              }`}
            />
            {errors.confirmPassword && (
              <p className="mt-1 text-xs text-[#B42318]">{errors.confirmPassword}</p>
            )}
          </div>
        </div>

        {feedback && (
          <div
            role="status"
            className={`p-3.5 rounded-lg text-xs leading-relaxed border ${
              feedback.type === 'error'
                ? 'bg-[#FEF3F2] border-[#FECDCA] text-[#B42318]'
                : feedback.type === 'unconnected'
                  ? 'bg-[#F2EFE7] border-[#E4DFD3] text-[#17231E]'
                  : 'bg-[#E7F0EC] border-[#0D5C46]/30 text-[#094132]'
            }`}
          >
            {feedback.message}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3 px-4 text-sm font-medium text-[#FAF8F3] bg-[#0D5C46] hover:bg-[#094132] disabled:opacity-65 rounded-lg transition-colors cursor-pointer"
        >
          {submitting ? 'Memproses pendaftaran...' : 'Daftar Sekolah'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-[#52615A]">
        Sudah memiliki akun?{' '}
        <button
          type="button"
          onClick={onGoLogin}
          className="font-semibold text-[#0D5C46] hover:text-[#094132] underline-offset-4 hover:underline cursor-pointer"
        >
          Masuk
        </button>
      </p>
    </AuthLayout>
  );
}

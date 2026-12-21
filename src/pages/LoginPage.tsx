import { useState, type FormEvent } from 'react';
import { AlertCircle, ArrowRight, Eye, EyeOff } from 'lucide-react';
import type { UserRole } from '../types/database';
import { isSupabaseConfigured, ROLE_META, signInWithSupabase } from '../lib/supabase';
import { AuthLayout } from '../components/auth/AuthLayout';

interface LoginPageProps {
  onBackHome: () => void;
  onGoRegister: () => void;
  onGoActivate: () => void;
  onGoForgotPassword: () => void;
  onAuthenticated: (userId: string) => Promise<{ ok: boolean; error?: string }>;
  onOpenDashboardPreview: (role: UserRole) => void;
  onOpenSupabaseGuide: () => void;
}

const PREVIEW_ROLES: UserRole[] = ['super_admin', 'school_admin', 'teacher', 'student'];

export function LoginPage({
  onBackHome,
  onGoRegister,
  onGoActivate,
  onGoForgotPassword,
  onAuthenticated,
  onOpenDashboardPreview,
  onOpenSupabaseGuide,
}: LoginPageProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [serverFeedback, setServerFeedback] = useState<{
    type: 'unconnected' | 'error' | 'success';
    message: string;
  } | null>(null);

  const validate = () => {
    const errors: { email?: string; password?: string } = {};
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      errors.email = 'Alamat email wajib diisi.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errors.email = 'Format alamat email belum sesuai.';
    }

    if (!password) {
      errors.password = 'Kata sandi wajib diisi.';
    } else if (password.length < 6) {
      errors.password = 'Kata sandi minimal 6 karakter.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerFeedback(null);
    if (!validate()) return;

    setSubmitting(true);
    const result = await signInWithSupabase(email.trim(), password);

    if (!result.connected) {
      setSubmitting(false);
      setServerFeedback({
        type: 'unconnected',
        message:
          'Autentikasi belum aktif karena backend Supabase belum terhubung. Tidak ada sesi masuk yang dibuat.',
      });
      return;
    }

    if (result.error || !result.data?.userId) {
      setSubmitting(false);
      setServerFeedback({
        type: 'error',
        message: result.error ?? 'Email atau password salah, atau akun belum terdaftar.',
      });
      return;
    }

    const authResult = await onAuthenticated(result.data.userId);
    setSubmitting(false);

    if (!authResult.ok) {
      setServerFeedback({
        type: 'error',
        message:
          authResult.error ??
          'Akun berhasil diverifikasi, tetapi belum terhubung ke profil sekolah atau peran pengguna.',
      });
      return;
    }

    setServerFeedback({
      type: 'success',
      message: 'Autentikasi berhasil. Mengarahkan sesuai peran akun Anda.',
    });
  };

  return (
    <AuthLayout
      onBackHome={onBackHome}
      title="Masuk ke SIHADIR"
      subtitle="Gunakan akun sekolah, madrasah, guru, atau siswa yang telah terdaftar."
    >
      {/* Honest Supabase Connection Notice */}
      {!isSupabaseConfigured && (
        <div className="mb-5 p-4 rounded-xl bg-[#F3ECDA]/70 border border-[#C4A15A]/45 text-xs text-[#5B4519] leading-relaxed">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#8C6D2E]" />
            <div>
              <p className="font-semibold text-[#17231E]">Autentikasi belum aktif</p>
              <p className="mt-0.5">
                Backend Supabase belum terhubung pada proyek ini.{' '}
                <button
                  type="button"
                  onClick={onOpenSupabaseGuide}
                  className="font-medium text-[#0D5C46] underline underline-offset-2 cursor-pointer"
                >
                  Lihat panduan konfigurasi
                </button>{' '}
                atau gunakan tautan pratinjau desain di bawah.
              </p>
            </div>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label
            htmlFor="login-email"
            className="block text-sm font-medium text-[#17231E] mb-1.5"
          >
            Email
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }));
            }}
            placeholder="nama@sekolah.sch.id"
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
            className={`w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border rounded-lg text-[#17231E] placeholder:text-[#78867F] focus:outline-none focus:ring-2 focus:ring-[#0D5C46]/30 transition-colors ${
              fieldErrors.email
                ? 'border-[#B42318] focus:border-[#B42318]'
                : 'border-[#E4DFD3] focus:border-[#0D5C46]'
            }`}
          />
          {fieldErrors.email && (
            <p id="login-email-error" className="mt-1.5 text-xs text-[#B42318]">
              {fieldErrors.email}
            </p>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="login-password" className="text-sm font-medium text-[#17231E]">
              Password
            </label>
            <button
              type="button"
              onClick={onGoForgotPassword}
              className="text-xs font-medium text-[#0D5C46] hover:text-[#094132] underline-offset-2 hover:underline cursor-pointer"
            >
              Lupa password?
            </button>
          </div>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: undefined }));
              }}
              placeholder="Masukkan password Anda"
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
              className={`w-full pl-3.5 pr-11 py-2.5 text-sm bg-[#FFFFFF] border rounded-lg text-[#17231E] placeholder:text-[#78867F] focus:outline-none focus:ring-2 focus:ring-[#0D5C46]/30 transition-colors ${
                fieldErrors.password
                  ? 'border-[#B42318] focus:border-[#B42318]'
                  : 'border-[#E4DFD3] focus:border-[#0D5C46]'
              }`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#52615A] hover:text-[#0D5C46] rounded-md transition-colors cursor-pointer"
              aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
              aria-pressed={showPassword}
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          {fieldErrors.password && (
            <p id="login-password-error" className="mt-1.5 text-xs text-[#B42318]">
              {fieldErrors.password}
            </p>
          )}
        </div>

        {serverFeedback && (
          <div
            role="status"
            className={`p-3.5 rounded-lg text-xs leading-relaxed border ${
              serverFeedback.type === 'error'
                ? 'bg-[#FEF3F2] border-[#FECDCA] text-[#B42318]'
                : serverFeedback.type === 'unconnected'
                  ? 'bg-[#F2EFE7] border-[#E4DFD3] text-[#17231E]'
                  : 'bg-[#E7F0EC] border-[#0D5C46]/30 text-[#094132]'
            }`}
          >
            {serverFeedback.message}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3 px-4 text-sm font-medium text-[#FAF8F3] bg-[#0D5C46] hover:bg-[#094132] disabled:opacity-65 rounded-lg transition-colors cursor-pointer"
        >
          {submitting ? 'Memeriksa koneksi...' : 'Masuk'}
        </button>
      </form>

      <div className="mt-6 text-center text-sm text-[#52615A] space-y-2">
        <p>
          Belum mendaftarkan lembaga?{' '}
          <button
            type="button"
            onClick={onGoRegister}
            className="font-semibold text-[#0D5C46] hover:text-[#094132] underline-offset-4 hover:underline cursor-pointer"
          >
            Daftar Sekolah
          </button>
        </p>
        <p>
          Guru atau siswa punya kode?{' '}
          <button
            type="button"
            onClick={onGoActivate}
            className="font-semibold text-[#8C6D2E] hover:text-[#5B4519] underline-offset-4 hover:underline cursor-pointer"
          >
            Aktivasi Akun
          </button>
        </p>
      </div>

      {/* Honest UI Design Preview Access */}
      <div className="mt-8 pt-6 border-t border-[#E4DFD3]">
        <p className="text-xs font-medium text-[#52615A] mb-3">
          Pratinjau tata letak dashboard (tanpa autentikasi):
        </p>
        <div className="grid grid-cols-2 gap-2">
          {PREVIEW_ROLES.map((role) => (
            <button
              key={role}
              type="button"
              onClick={() => onOpenDashboardPreview(role)}
              className="flex items-center justify-between px-3 py-2 text-xs font-medium text-[#17231E] bg-[#FFFFFF] border border-[#E4DFD3] hover:border-[#0D5C46] hover:text-[#0D5C46] rounded-lg transition-colors cursor-pointer"
            >
              <span className="truncate">{ROLE_META[role].label}</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          ))}
        </div>
      </div>
    </AuthLayout>
  );
}

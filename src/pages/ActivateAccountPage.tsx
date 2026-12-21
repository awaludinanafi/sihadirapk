import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Eye, EyeOff, KeyRound } from 'lucide-react';
import { isSupabaseConfigured, registerOrClaimInvitedAccount } from '../lib/supabase';
import { AuthLayout } from '../components/auth/AuthLayout';

interface ActivateAccountPageProps {
  initialCode?: string;
  onBackHome: () => void;
  onGoLogin: () => void;
  onOpenSupabaseGuide: () => void;
  onActivatedSession: (userId: string) => Promise<{ ok: boolean; error?: string }>;
}

function formatInviteCode(raw: string): string {
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
  const parts = [cleaned.slice(0, 4), cleaned.slice(4, 8), cleaned.slice(8, 12)].filter(Boolean);
  return parts.join('-');
}

export function ActivateAccountPage({
  initialCode = '',
  onBackHome,
  onGoLogin,
  onOpenSupabaseGuide,
  onActivatedSession,
}: ActivateAccountPageProps) {
  const [existingAccount, setExistingAccount] = useState(false);
  const [email, setEmail] = useState('');
  const [inviteCode, setInviteCode] = useState(() => formatInviteCode(initialCode));
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{
    type: 'unconnected' | 'error' | 'success';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (initialCode) {
      setInviteCode(formatInviteCode(initialCode));
    }
  }, [initialCode]);

  const validate = () => {
    const next: Record<string, string> = {};
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      next.email = 'Alamat email wajib diisi.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      next.email = 'Format email belum sesuai.';
    }

    const rawCode = inviteCode.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (rawCode.length !== 12) {
      next.inviteCode = 'Masukkan 12 karakter kode aktivasi dari Admin Sekolah.';
    }

    if (!password) {
      next.password = 'Password wajib diisi.';
    } else if (!existingAccount && password.length < 8) {
      next.password = 'Password baru minimal 8 karakter.';
    }

    if (!existingAccount && confirmPassword !== password) {
      next.confirmPassword = 'Konfirmasi password belum cocok.';
    }

    setFieldErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!validate()) return;

    setSubmitting(true);
    const result = await registerOrClaimInvitedAccount({
      email: email.trim(),
      password,
      inviteCode,
      existingAccount,
    });

    if (!result.connected) {
      setSubmitting(false);
      setFeedback({
        type: 'unconnected',
        message: 'Aktivasi akun belum tersedia karena backend Supabase belum terhubung.',
      });
      return;
    }

    if (result.error || !result.data) {
      setSubmitting(false);
      setFeedback({
        type: 'error',
        message: result.error ?? 'Gagal mengaktifkan akun.',
      });
      return;
    }

    if (!result.data.hasSession) {
      setSubmitting(false);
      setFeedback({
        type: 'success',
        message:
          'Pendaftaran berhasil. Buka tautan konfirmasi yang dikirim ke email Anda, lalu masuk melalui halaman Login untuk langsung membuka dashboard.',
      });
      return;
    }

    const routeRes = await onActivatedSession(result.data.userId);
    setSubmitting(false);
    if (!routeRes.ok) {
      setFeedback({
        type: 'error',
        message: routeRes.error ?? 'Akun aktif, tetapi gagal memuat profil dashboard.',
      });
      return;
    }

    setFeedback({
      type: 'success',
      message: 'Akun berhasil diaktifkan. Mengarahkan ke dashboard Anda...',
    });
  };

  return (
    <AuthLayout
      onBackHome={onBackHome}
      title="Aktivasi Akun Guru & Siswa"
      subtitle="Masukkan email Anda dan kode aktivasi sekali pakai dari Admin Sekolah."
    >
      {!isSupabaseConfigured && (
        <div className="mb-5 p-4 rounded-xl bg-[#F3ECDA]/70 border border-[#C4A15A]/45 text-xs text-[#5B4519] leading-relaxed">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#8C6D2E]" />
            <div>
              <p className="font-semibold text-[#17231E]">Koneksi belum aktif</p>
              <p className="mt-0.5">
                Backend Supabase belum terhubung.{' '}
                <button
                  type="button"
                  onClick={onOpenSupabaseGuide}
                  className="font-medium text-[#0D5C46] underline underline-offset-2 cursor-pointer"
                >
                  Lihat panduan
                </button>
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="mb-5 grid grid-cols-2 gap-1 p-1 bg-[#F2EFE7] border border-[#E4DFD3] rounded-lg">
        <button
          type="button"
          onClick={() => {
            setExistingAccount(false);
            setFeedback(null);
            setFieldErrors({});
          }}
          className={`px-3 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
            !existingAccount
              ? 'bg-[#FFFFFF] text-[#0D5C46] shadow-xs'
              : 'text-[#52615A] hover:text-[#17231E]'
          }`}
        >
          Buat Akun Baru
        </button>
        <button
          type="button"
          onClick={() => {
            setExistingAccount(true);
            setFeedback(null);
            setFieldErrors({});
          }}
          className={`px-3 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
            existingAccount
              ? 'bg-[#FFFFFF] text-[#0D5C46] shadow-xs'
              : 'text-[#52615A] hover:text-[#17231E]'
          }`}
        >
          Sudah Punya Akun
        </button>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label
            htmlFor="activate-code"
            className="block text-sm font-medium text-[#17231E] mb-1.5"
          >
            Kode Aktivasi
          </label>
          <div className="relative">
            <KeyRound className="w-4 h-4 text-[#78867F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="activate-code"
              type="text"
              value={inviteCode}
              onChange={(e) => {
                setInviteCode(formatInviteCode(e.target.value));
                if (fieldErrors.inviteCode) {
                  setFieldErrors((p) => ({ ...p, inviteCode: '' }));
                }
              }}
              placeholder="XXXX-XXXX-XXXX"
              autoComplete="one-time-code"
              className={`w-full pl-10 pr-3.5 py-2.5 text-sm font-mono tracking-wider uppercase bg-[#FFFFFF] border rounded-lg text-[#17231E] placeholder:text-[#78867F] focus:outline-none focus:ring-2 focus:ring-[#0D5C46]/30 ${
                fieldErrors.inviteCode ? 'border-[#B42318]' : 'border-[#E4DFD3] focus:border-[#0D5C46]'
              }`}
            />
          </div>
          {fieldErrors.inviteCode && (
            <p className="mt-1 text-xs text-[#B42318]">{fieldErrors.inviteCode}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="activate-email"
            className="block text-sm font-medium text-[#17231E] mb-1.5"
          >
            Email
          </label>
          <input
            id="activate-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: '' }));
            }}
            placeholder="email guru atau email pribadi siswa"
            className={`w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border rounded-lg text-[#17231E] placeholder:text-[#78867F] focus:outline-none focus:ring-2 focus:ring-[#0D5C46]/30 ${
              fieldErrors.email ? 'border-[#B42318]' : 'border-[#E4DFD3] focus:border-[#0D5C46]'
            }`}
          />
          {fieldErrors.email && (
            <p className="mt-1 text-xs text-[#B42318]">{fieldErrors.email}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="activate-password"
            className="block text-sm font-medium text-[#17231E] mb-1.5"
          >
            {existingAccount ? 'Password Akun' : 'Buat Password Baru'}
          </label>
          <div className="relative">
            <input
              id="activate-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete={existingAccount ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: '' }));
              }}
              placeholder={existingAccount ? 'Masukkan password akun Anda' : 'Minimal 8 karakter'}
              className={`w-full pl-3.5 pr-11 py-2.5 text-sm bg-[#FFFFFF] border rounded-lg text-[#17231E] placeholder:text-[#78867F] focus:outline-none focus:ring-2 focus:ring-[#0D5C46]/30 ${
                fieldErrors.password ? 'border-[#B42318]' : 'border-[#E4DFD3] focus:border-[#0D5C46]'
              }`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#52615A] hover:text-[#0D5C46] rounded-md cursor-pointer"
              aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          {fieldErrors.password && (
            <p className="mt-1 text-xs text-[#B42318]">{fieldErrors.password}</p>
          )}
        </div>

        {!existingAccount && (
          <div>
            <label
              htmlFor="activate-confirm"
              className="block text-sm font-medium text-[#17231E] mb-1.5"
            >
              Konfirmasi Password
            </label>
            <input
              id="activate-confirm"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (fieldErrors.confirmPassword) {
                  setFieldErrors((p) => ({ ...p, confirmPassword: '' }));
                }
              }}
              placeholder="Ulangi password baru"
              className={`w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border rounded-lg text-[#17231E] placeholder:text-[#78867F] focus:outline-none focus:ring-2 focus:ring-[#0D5C46]/30 ${
                fieldErrors.confirmPassword
                  ? 'border-[#B42318]'
                  : 'border-[#E4DFD3] focus:border-[#0D5C46]'
              }`}
            />
            {fieldErrors.confirmPassword && (
              <p className="mt-1 text-xs text-[#B42318]">{fieldErrors.confirmPassword}</p>
            )}
          </div>
        )}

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
          {submitting ? 'Memverifikasi kode...' : 'Aktifkan & Masuk'}
        </button>
      </form>

      <div className="mt-6 text-center text-sm text-[#52615A] space-y-2">
        <p>
          Sudah pernah mengaktifkan akun?{' '}
          <button
            type="button"
            onClick={onGoLogin}
            className="font-semibold text-[#0D5C46] hover:text-[#094132] underline-offset-4 hover:underline cursor-pointer"
          >
            Masuk di sini
          </button>
        </p>
        <p className="text-xs text-[#78867F]">
          Peran akun (Guru atau Siswa) ditentukan otomatis oleh kode dari Admin Sekolah.
        </p>
      </div>
    </AuthLayout>
  );
}

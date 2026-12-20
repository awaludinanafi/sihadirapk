import { useState, type FormEvent } from 'react';
import { requestPasswordReset, updateUserPassword } from '../lib/supabase';
import { AuthLayout } from '../components/auth/AuthLayout';

interface ForgotPasswordPageProps {
  onBackHome: () => void;
  onGoLogin: () => void;
  recoveryMode?: boolean;
  onPasswordUpdated?: () => void;
}

export function ForgotPasswordPage({
  onBackHome,
  onGoLogin,
  recoveryMode = false,
  onPasswordUpdated,
}: ForgotPasswordPageProps) {
  const [email, setEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'unconnected' | 'error' | 'success';
    message: string;
  } | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (recoveryMode) {
      if (newPassword.length < 8) {
        setError('Password baru minimal 8 karakter.');
        return;
      }
      if (newPassword !== confirmPassword) {
        setError('Konfirmasi password baru belum cocok.');
        return;
      }
      setError('');
      setSubmitting(true);
      const result = await updateUserPassword(newPassword);
      setSubmitting(false);

      if (!result.connected) {
        setFeedback({
          type: 'unconnected',
          message: 'Password belum dapat diperbarui karena backend Supabase belum terhubung.',
        });
        return;
      }
      if (result.error) {
        setFeedback({ type: 'error', message: result.error });
        return;
      }
      setFeedback({
        type: 'success',
        message: 'Password baru berhasil disimpan. Anda dapat masuk kembali menggunakan password baru.',
      });
      onPasswordUpdated?.();
      return;
    }

    if (!email.trim()) {
      setError('Alamat email wajib diisi.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Format email tidak valid.');
      return;
    }

    setError('');
    setSubmitting(true);
    const result = await requestPasswordReset(email.trim());
    setSubmitting(false);

    if (!result.connected) {
      setFeedback({
        type: 'unconnected',
        message:
          'Permintaan reset password belum dapat dikirim karena backend Supabase belum terhubung.',
      });
      return;
    }

    if (result.error) {
      setFeedback({ type: 'error', message: result.error });
      return;
    }

    setFeedback({
      type: 'success',
      message: 'Tautan pengaturan ulang password telah dikirim apabila email terdaftar.',
    });
  };

  return (
    <AuthLayout
      onBackHome={onBackHome}
      title={recoveryMode ? 'Atur Password Baru' : 'Lupa Password'}
      subtitle={
        recoveryMode
          ? 'Buat password baru yang kuat untuk mengamankan akun SIHADIR Anda.'
          : 'Masukkan email akun SIHADIR Anda untuk menerima tautan pengaturan ulang password.'
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {recoveryMode ? (
          <>
            <div>
              <label
                htmlFor="new-password"
                className="block text-sm font-medium text-[#17231E] mb-1.5"
              >
                Password Baru
              </label>
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Minimal 8 karakter"
                className={`w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border rounded-lg text-[#17231E] placeholder:text-[#78867F] focus:outline-none focus:ring-2 focus:ring-[#0D5C46]/30 ${
                  error ? 'border-[#B42318]' : 'border-[#E4DFD3] focus:border-[#0D5C46]'
                }`}
              />
            </div>
            <div>
              <label
                htmlFor="confirm-new-password"
                className="block text-sm font-medium text-[#17231E] mb-1.5"
              >
                Konfirmasi Password Baru
              </label>
              <input
                id="confirm-new-password"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Ulangi password baru"
                className={`w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border rounded-lg text-[#17231E] placeholder:text-[#78867F] focus:outline-none focus:ring-2 focus:ring-[#0D5C46]/30 ${
                  error ? 'border-[#B42318]' : 'border-[#E4DFD3] focus:border-[#0D5C46]'
                }`}
              />
              {error && <p className="mt-1.5 text-xs text-[#B42318]">{error}</p>}
            </div>
          </>
        ) : (
          <div>
            <label
              htmlFor="reset-email"
              className="block text-sm font-medium text-[#17231E] mb-1.5"
            >
              Email Terdaftar
            </label>
            <input
              id="reset-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError('');
              }}
              placeholder="nama@sekolah.sch.id"
              className={`w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border rounded-lg text-[#17231E] placeholder:text-[#78867F] focus:outline-none focus:ring-2 focus:ring-[#0D5C46]/30 ${
                error ? 'border-[#B42318]' : 'border-[#E4DFD3] focus:border-[#0D5C46]'
              }`}
            />
            {error && <p className="mt-1.5 text-xs text-[#B42318]">{error}</p>}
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
          {submitting
            ? 'Memproses...'
            : recoveryMode
              ? 'Simpan Password Baru'
              : 'Kirim Tautan Reset'}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-[#52615A]">
        {recoveryMode ? 'Sudah selesai?' : 'Ingat password Anda?'}{' '}
        <button
          type="button"
          onClick={onGoLogin}
          className="font-semibold text-[#0D5C46] hover:text-[#094132] underline-offset-4 hover:underline cursor-pointer"
        >
          Kembali ke halaman Masuk
        </button>
      </p>
    </AuthLayout>
  );
}

import { useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff, Lock, UserCircle2 } from 'lucide-react';
import type { Profile } from '../../types/database';
import {
  isSupabaseConfigured,
  ROLE_META,
  updateOwnProfileInfo,
  updateUserPassword,
} from '../../lib/supabase';

interface AccountSettingsViewProps {
  profile: Profile | null;
  onProfileUpdated?: (profile: Profile) => void;
}

export function AccountSettingsView({ profile, onProfileUpdated }: AccountSettingsViewProps) {
  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');

  useEffect(() => {
    setFullName(profile?.full_name ?? '');
    setPhone(profile?.phone ?? '');
  }, [profile?.id, profile?.full_name, profile?.phone]);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<{
    type: 'error' | 'success';
    message: string;
  } | null>(null);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{
    type: 'error' | 'success';
    message: string;
  } | null>(null);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileFeedback(null);
    if (!profile || !isSupabaseConfigured) {
      setProfileFeedback({ type: 'error', message: 'Anda harus masuk terlebih dahulu.' });
      return;
    }
    if (fullName.trim().length < 2) {
      setProfileFeedback({ type: 'error', message: 'Nama lengkap minimal 2 karakter.' });
      return;
    }

    setSavingProfile(true);
    const res = await updateOwnProfileInfo(profile.id, {
      full_name: fullName.trim(),
      phone: phone.trim() || null,
    });
    setSavingProfile(false);

    if (res.error || !res.data) {
      setProfileFeedback({ type: 'error', message: res.error ?? 'Gagal menyimpan profil.' });
      return;
    }

    onProfileUpdated?.(res.data);
    setProfileFeedback({ type: 'success', message: 'Profil akun Anda berhasil diperbarui.' });
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordFeedback(null);
    if (!profile || !isSupabaseConfigured) {
      setPasswordFeedback({ type: 'error', message: 'Anda harus masuk terlebih dahulu.' });
      return;
    }
    if (newPassword.length < 8) {
      setPasswordFeedback({ type: 'error', message: 'Kata sandi baru minimal 8 karakter.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordFeedback({ type: 'error', message: 'Konfirmasi kata sandi belum cocok.' });
      return;
    }

    setSavingPassword(true);
    const res = await updateUserPassword(newPassword);
    setSavingPassword(false);

    if (res.error) {
      setPasswordFeedback({ type: 'error', message: res.error });
      return;
    }

    setNewPassword('');
    setConfirmPassword('');
    setPasswordFeedback({
      type: 'success',
      message: 'Kata sandi berhasil diperbarui melalui Supabase Auth.',
    });
  };

  return (
    <div className="max-w-2xl space-y-6">
      <form
        onSubmit={handleSaveProfile}
        className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl p-5 sm:p-6 space-y-4"
      >
        <div className="pb-3 border-b border-[#E4DFD3] flex items-center gap-2.5">
          <UserCircle2 className="w-5 h-5 text-[#0D5C46]" />
          <div>
            <h2 className="text-base font-semibold text-[#17231E]">Profil Akun</h2>
            <p className="text-xs text-[#52615A]">
              Peran akses dikunci sistem dan tidak dapat diubah sendiri.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <label className="block text-xs font-medium text-[#52615A] mb-1">Email Akun</label>
            <input
              type="email"
              disabled
              value={profile?.email ?? '—'}
              className="w-full px-3.5 py-2.5 bg-[#F2EFE7] border border-[#E4DFD3] rounded-lg text-[#52615A] font-mono text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#52615A] mb-1">Peran (Terkunci)</label>
            <input
              type="text"
              disabled
              value={profile ? ROLE_META[profile.role].label : '—'}
              className="w-full px-3.5 py-2.5 bg-[#F2EFE7] border border-[#E4DFD3] rounded-lg text-[#0D5C46] font-medium text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="acc-name" className="block text-sm font-medium text-[#17231E] mb-1">
              Nama Lengkap
            </label>
            <input
              id="acc-name"
              type="text"
              disabled={!profile}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none disabled:opacity-60"
            />
          </div>
          <div>
            <label htmlFor="acc-phone" className="block text-sm font-medium text-[#17231E] mb-1">
              Nomor Telepon
            </label>
            <input
              id="acc-phone"
              type="text"
              disabled={!profile}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="08xxxxxxxxxx"
              className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none disabled:opacity-60"
            />
          </div>
        </div>

        {profileFeedback && (
          <div
            role="status"
            className={`p-3 rounded-lg text-xs border ${
              profileFeedback.type === 'error'
                ? 'bg-[#FEF3F2] border-[#FECDCA] text-[#B42318]'
                : 'bg-[#E7F0EC] border-[#0D5C46]/30 text-[#094132]'
            }`}
          >
            {profileFeedback.message}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingProfile || !profile}
            className="px-5 py-2.5 text-sm font-medium text-[#FAF8F3] bg-[#0D5C46] hover:bg-[#094132] disabled:opacity-60 rounded-lg cursor-pointer"
          >
            {savingProfile ? 'Menyimpan...' : 'Simpan Profil'}
          </button>
        </div>
      </form>

      <form
        onSubmit={handleChangePassword}
        className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl p-5 sm:p-6 space-y-4"
      >
        <div className="pb-3 border-b border-[#E4DFD3] flex items-center gap-2.5">
          <Lock className="w-5 h-5 text-[#0D5C46]" />
          <div>
            <h2 className="text-base font-semibold text-[#17231E]">Ubah Kata Sandi</h2>
            <p className="text-xs text-[#52615A]">
              Diperbarui langsung melalui layanan autentikasi aman Supabase.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="acc-pw" className="block text-sm font-medium text-[#17231E] mb-1">
              Kata Sandi Baru
            </label>
            <div className="relative">
              <input
                id="acc-pw"
                type={showPassword ? 'text' : 'password'}
                disabled={!profile}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimal 8 karakter"
                className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#52615A] cursor-pointer"
                aria-label={showPassword ? 'Sembunyikan' : 'Tampilkan'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <div>
            <label htmlFor="acc-pw2" className="block text-sm font-medium text-[#17231E] mb-1">
              Konfirmasi Kata Sandi
            </label>
            <input
              id="acc-pw2"
              type={showPassword ? 'text' : 'password'}
              disabled={!profile}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Ulangi kata sandi baru"
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none disabled:opacity-60"
            />
          </div>
        </div>

        {passwordFeedback && (
          <div
            role="status"
            className={`p-3 rounded-lg text-xs border ${
              passwordFeedback.type === 'error'
                ? 'bg-[#FEF3F2] border-[#FECDCA] text-[#B42318]'
                : 'bg-[#E7F0EC] border-[#0D5C46]/30 text-[#094132]'
            }`}
          >
            {passwordFeedback.message}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingPassword || !profile}
            className="px-5 py-2.5 text-sm font-medium text-[#FAF8F3] bg-[#0D5C46] hover:bg-[#094132] disabled:opacity-60 rounded-lg cursor-pointer"
          >
            {savingPassword ? 'Memperbarui...' : 'Perbarui Kata Sandi'}
          </button>
        </div>
      </form>
    </div>
  );
}

import { useState } from 'react';
import { Check, Copy, KeyRound, MessageSquare, RefreshCw, Trash2, X } from 'lucide-react';
import type { AccountInviteMeta, CreatedAccountInvite } from '../../types/database';
import { createMemberInvite, revokeMemberInvite } from '../../lib/supabase';

interface AccountInviteModalProps {
  open: boolean;
  role: 'teacher' | 'student';
  targetId: string;
  fullName: string;
  defaultEmail: string | null;
  existingInvite: AccountInviteMeta | null;
  onClose: () => void;
  onChanged: () => void;
  onOpenSupabaseGuide: () => void;
}

function formatExpiry(iso: string): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function AccountInviteModal({
  open,
  role,
  targetId,
  fullName,
  defaultEmail,
  existingInvite,
  onClose,
  onChanged,
  onOpenSupabaseGuide,
}: AccountInviteModalProps) {
  const [studentEmail, setStudentEmail] = useState(defaultEmail ?? '');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedAccountInvite | null>(null);
  const [copiedTarget, setCopiedTarget] = useState<'code' | 'message' | null>(null);

  if (!open) return null;

  const roleLabel = role === 'teacher' ? 'Guru' : 'Siswa';
  const isStudent = role === 'student';

  const handleGenerate = async () => {
    setErrorMsg(null);
    const trimmedEmail = studentEmail.trim().toLowerCase();
    if (isStudent && trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMsg('Format email siswa belum sesuai (atau kosongkan jika ingin diisi siswa sendiri).');
      return;
    }

    setLoading(true);
    const res = await createMemberInvite({
      role,
      targetId,
      email: isStudent ? trimmedEmail || null : null,
    });
    setLoading(false);

    if (res.error || !res.data) {
      setErrorMsg(res.error ?? 'Gagal membuat kode aktivasi.');
      return;
    }

    setCreated(res.data);
    onChanged();
  };

  const handleRevoke = async () => {
    setErrorMsg(null);
    setLoading(true);
    const res = await revokeMemberInvite({ role, targetId });
    setLoading(false);
    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    setCreated(null);
    onChanged();
  };

  const activationUrl = created
    ? `${window.location.origin}/#/aktivasi-akun?code=${encodeURIComponent(created.code)}`
    : `${window.location.origin}/#/aktivasi-akun`;

  const inviteMessage = created
    ? [
        `Assalamu'alaikum ${created.full_name},`,
        `Akun SIHADIR (${roleLabel}) Anda sudah siap diaktifkan.`,
        '',
        `Buka tautan: ${activationUrl}`,
        `Kode Aktivasi: ${created.code}`,
        created.target_email
          ? `Gunakan email: ${created.target_email}`
          : 'Gunakan email pribadi aktif Anda saat aktivasi.',
        '',
        'Buat password pribadi Anda, lalu kode hanya berlaku 1 kali hingga ' +
          formatExpiry(created.expires_at) +
          '.',
      ].join('\n')
    : '';

  const copyText = async (text: string, target: 'code' | 'message') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTarget(target);
      window.setTimeout(() => setCopiedTarget(null), 2000);
    } catch {
      setCopiedTarget(null);
    }
  };

  const showNeedsMigration = Boolean(
    errorMsg && errorMsg.includes('account_invites_migration.sql')
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#17231E]/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-[#FAF8F3] border border-[#E4DFD3] rounded-xl shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[#E4DFD3]">
          <div>
            <h2 className="text-lg font-semibold text-[#17231E] flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#0D5C46]" />
              Aktivasi Akun {roleLabel}
            </h2>
            <p className="text-xs text-[#52615A] mt-0.5">{fullName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[#52615A] hover:bg-[#F2EFE7] cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {!created && (
            <>
              <p className="text-sm text-[#52615A] leading-relaxed">
                Buat kode aktivasi sekali pakai (berlaku 7 hari) agar{' '}
                <strong className="text-[#17231E]">{fullName}</strong> dapat mendaftar dan login
                menggunakan email serta password sendiri sebagai{' '}
                <strong className="text-[#0D5C46]">{roleLabel}</strong>.
              </p>

              {role === 'teacher' ? (
                <div className="p-3.5 rounded-lg bg-[#FFFFFF] border border-[#E4DFD3] text-xs space-y-1">
                  <span className="text-[#52615A]">Email login wajib sesuai data guru:</span>
                  <p className="font-mono font-medium text-[#17231E]">{defaultEmail}</p>
                </div>
              ) : (
                <div>
                  <label className="block text-sm font-medium text-[#17231E] mb-1">
                    Email Login Siswa{' '}
                    <span className="text-xs font-normal text-[#78867F]">(opsional)</span>
                  </label>
                  <input
                    type="email"
                    value={studentEmail}
                    onChange={(e) => setStudentEmail(e.target.value)}
                    placeholder="Kosongkan agar siswa memakai email sendiri"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                  />
                  <p className="mt-1 text-xs text-[#52615A]">
                    Jika diisi, siswa wajib mengaktifkan akun memakai email tersebut.
                  </p>
                </div>
              )}

              {existingInvite && (
                <div className="p-3.5 rounded-lg bg-[#F3ECDA]/70 border border-[#C4A15A]/45 text-xs text-[#5B4519] space-y-1.5">
                  <p className="font-semibold text-[#17231E]">
                    Kode aktivasi masih aktif (berlaku s/d {formatExpiry(existingInvite.expires_at)})
                  </p>
                  <p>
                    Demi keamanan, kode lama tidak ditampilkan ulang. Buat kode baru jika kode
                    sebelumnya hilang, atau batalkan kode aktif.
                  </p>
                </div>
              )}
            </>
          )}

          {created && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#E7F0EC] border border-[#0D5C46]/30 text-center space-y-2">
                <p className="text-xs font-medium text-[#094132]">
                  Kode Aktivasi Sekali Pakai (simpan/kirim sekarang)
                </p>
                <p className="font-mono text-2xl font-bold tracking-widest text-[#0D5C46] select-all">
                  {created.code}
                </p>
                <p className="text-xs text-[#52615A]">
                  {created.target_email
                    ? `Email wajib: ${created.target_email}`
                    : 'Bebas memakai email pribadi aktif'}
                  {' · '}Berlaku s/d {formatExpiry(created.expires_at)}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => void copyText(created.code, 'code')}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-medium text-[#0D5C46] bg-[#FFFFFF] border border-[#0D5C46]/40 hover:border-[#0D5C46] rounded-lg cursor-pointer"
                >
                  {copiedTarget === 'code' ? (
                    <>
                      <Check className="w-4 h-4" />
                      Kode Tersalin
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      Salin Kode
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => void copyText(inviteMessage, 'message')}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-medium text-[#FAF8F3] bg-[#0D5C46] hover:bg-[#094132] rounded-lg cursor-pointer"
                >
                  {copiedTarget === 'message' ? (
                    <>
                      <Check className="w-4 h-4" />
                      Pesan Tersalin
                    </>
                  ) : (
                    <>
                      <MessageSquare className="w-4 h-4" />
                      Salin Pesan Undangan
                    </>
                  )}
                </button>
              </div>

              <div className="p-3 rounded-lg bg-[#FFFFFF] border border-[#E4DFD3]">
                <pre className="whitespace-pre-wrap font-sans text-xs text-[#52615A] leading-relaxed">
                  {inviteMessage}
                </pre>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="p-3.5 rounded-lg bg-[#FEF3F2] border border-[#FECDCA] text-xs text-[#B42318] space-y-2">
              <p>{errorMsg}</p>
              {showNeedsMigration && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSupabaseGuide();
                  }}
                  className="font-semibold underline underline-offset-2 cursor-pointer"
                >
                  Buka Panduan Supabase (02e)
                </button>
              )}
            </div>
          )}
        </div>

        <div className="px-6 py-4 bg-[#F2EFE7] border-t border-[#E4DFD3] flex flex-wrap items-center justify-between gap-2">
          {existingInvite || created ? (
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleRevoke()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#B42318] hover:bg-[#FEF3F2] rounded-lg cursor-pointer disabled:opacity-60"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Batalkan Kode
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#52615A] border border-[#E4DFD3] bg-[#FFFFFF] rounded-lg cursor-pointer"
            >
              {created ? 'Selesai' : 'Tutup'}
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleGenerate()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-[#FAF8F3] bg-[#0D5C46] hover:bg-[#094132] disabled:opacity-60 rounded-lg cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              {loading
                ? 'Membuat...'
                : created || existingInvite
                  ? 'Buat Kode Baru'
                  : 'Buat Kode Aktivasi'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

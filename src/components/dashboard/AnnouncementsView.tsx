import { useEffect, useState, type FormEvent } from 'react';
import { Bell, CheckCheck, Pencil, Plus, Trash2, X } from 'lucide-react';
import type {
  AnnouncementAudience,
  AnnouncementRecord,
  AnnouncementStatus,
  Profile,
  School,
} from '../../types/database';
import {
  deleteAnnouncement,
  fetchAnnouncements,
  fetchReadAnnouncementIds,
  fetchSchools,
  isSupabaseConfigured,
  markAnnouncementRead,
  saveAnnouncement,
} from '../../lib/supabase';
import { toIsoDateLocal } from '../../lib/attendanceAnalytics';

interface AnnouncementsViewProps {
  profile: Profile | null;
}

const AUDIENCE_LABELS: Record<AnnouncementAudience, string> = {
  all: 'Guru & Siswa',
  teachers: 'Guru',
  students: 'Siswa',
};

export function AnnouncementsView({ profile }: AnnouncementsViewProps) {
  const canManage = Boolean(
    profile && (profile.role === 'school_admin' || profile.role === 'super_admin')
  );
  const isSuperAdmin = profile?.role === 'super_admin';

  const [schoolsList, setSchoolsList] = useState<School[]>([]);
  const [schoolId, setSchoolId] = useState<string>(profile?.school_id ?? '');
  const [items, setItems] = useState<AnnouncementRecord[]>([]);
  const [readIds, setReadIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [filterAudience, setFilterAudience] = useState<'ALL' | AnnouncementAudience>('ALL');
  const [filterStatus, setFilterStatus] = useState<'ALL' | AnnouncementStatus>('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AnnouncementRecord | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<AnnouncementRecord | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState<AnnouncementAudience>('all');
  const [status, setStatus] = useState<AnnouncementStatus>('published');
  const [publishedDate, setPublishedDate] = useState(() => toIsoDateLocal(new Date()));
  const [submitting, setSubmitting] = useState(false);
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

  const loadAll = async () => {
    if (!isSupabaseConfigured || !profile) return;
    const targetSchool = isSuperAdmin ? schoolId || null : profile.school_id;
    if (!isSuperAdmin && !targetSchool) return;

    setLoading(true);
    setErrorMsg(null);
    const [aRes, rRes] = await Promise.all([
      fetchAnnouncements(targetSchool),
      fetchReadAnnouncementIds(profile.id),
    ]);
    setLoading(false);
    if (aRes.error) setErrorMsg(aRes.error);
    else setItems(aRes.data ?? []);
    if (rRes.data) setReadIds(rRes.data);
  };

  useEffect(() => {
    void loadAll();
  }, [profile, isSuperAdmin, schoolId]);

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setBody('');
    setAudience('all');
    setStatus('published');
    setPublishedDate(toIsoDateLocal(new Date()));
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (item: AnnouncementRecord) => {
    setEditing(item);
    setTitle(item.title);
    setBody(item.body);
    setAudience(item.audience);
    setStatus(item.status);
    setPublishedDate(item.published_at.slice(0, 10));
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSuccessMsg(null);
    const targetSchool = isSuperAdmin ? schoolId : profile?.school_id ?? '';
    if (!targetSchool) {
      setFormError('Pilih sekolah terlebih dahulu.');
      return;
    }
    if (title.trim().length < 2) {
      setFormError('Judul pengumuman wajib diisi (minimal 2 karakter).');
      return;
    }
    if (body.trim().length < 2) {
      setFormError('Isi pengumuman wajib diisi.');
      return;
    }

    setSubmitting(true);
    const res = await saveAnnouncement({
      id: editing?.id,
      school_id: targetSchool,
      title: title.trim(),
      body: body.trim(),
      audience,
      status,
      published_at: `${publishedDate}T08:00:00.000Z`,
      created_by: profile?.id ?? null,
    });
    setSubmitting(false);

    if (res.error) {
      setFormError(res.error);
      return;
    }
    setModalOpen(false);
    setSuccessMsg(editing ? 'Pengumuman berhasil diperbarui.' : 'Pengumuman baru berhasil disimpan.');
    await loadAll();
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setSubmitting(true);
    const res = await deleteAnnouncement(confirmDelete.id);
    setSubmitting(false);
    if (res.error) {
      setErrorMsg(res.error);
      setConfirmDelete(null);
      return;
    }
    setConfirmDelete(null);
    setSuccessMsg('Pengumuman telah dihapus.');
    await loadAll();
  };

  const handleMarkRead = async (id: string) => {
    if (!profile || readIds.includes(id)) return;
    const res = await markAnnouncementRead(id, profile.id);
    if (!res.error) {
      setReadIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    }
  };

  const filtered = items.filter((it) => {
    if (filterAudience !== 'ALL' && it.audience !== filterAudience) return false;
    if (canManage && filterStatus !== 'ALL' && it.status !== filterStatus) return false;
    return true;
  });

  const unreadCount = items.filter(
    (it) => it.status === 'published' && !readIds.includes(it.id)
  ).length;

  return (
    <div className="space-y-5">
      <div className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {isSuperAdmin && schoolsList.length > 0 && (
              <select
                value={schoolId}
                onChange={(e) => setSchoolId(e.target.value)}
                aria-label="Pilih sekolah"
                className="px-3 py-2 text-sm bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
              >
                {schoolsList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            )}
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0D5C46]">
              <Bell className="w-4 h-4" />
              {unreadCount > 0 ? `${unreadCount} pengumuman belum dibaca` : 'Semua pengumuman terbaca'}
            </span>
          </div>

          {canManage && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-[#FAF8F3] bg-[#0D5C46] hover:bg-[#094132] rounded-lg cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Buat Pengumuman
            </button>
          )}
        </div>

        {canManage && (
          <div className="flex flex-wrap gap-2">
            <select
              value={filterAudience}
              onChange={(e) => setFilterAudience(e.target.value as 'ALL' | AnnouncementAudience)}
              aria-label="Filter sasaran"
              className="px-3 py-1.5 text-xs bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg"
            >
              <option value="ALL">Semua Sasaran</option>
              <option value="all">Guru &amp; Siswa</option>
              <option value="teachers">Khusus Guru</option>
              <option value="students">Khusus Siswa</option>
            </select>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as 'ALL' | AnnouncementStatus)}
              aria-label="Filter status"
              className="px-3 py-1.5 text-xs bg-[#FAF8F3] border border-[#E4DFD3] rounded-lg"
            >
              <option value="ALL">Semua Status</option>
              <option value="published">Terbit</option>
              <option value="draft">Draf</option>
            </select>
          </div>
        )}

        {errorMsg && (
          <div className="p-3.5 rounded-lg bg-[#F3ECDA]/70 border border-[#C4A15A]/45 text-xs text-[#5B4519]">
            {errorMsg}
          </div>
        )}
        {successMsg && (
          <div className="p-3.5 rounded-lg bg-[#E7F0EC] border border-[#0D5C46]/30 text-xs text-[#094132]">
            {successMsg}
          </div>
        )}
      </div>

      <div className="space-y-3">
        {filtered.length > 0 ? (
          filtered.map((item) => {
            const isRead = readIds.includes(item.id);
            return (
              <article
                key={item.id}
                className={`bg-[#FFFFFF] border rounded-xl p-5 space-y-2.5 transition-colors ${
                  isRead ? 'border-[#E4DFD3]' : 'border-[#0D5C46]/45'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {!isRead && item.status === 'published' && (
                        <span className="inline-block w-2 h-2 rounded-full bg-[#0D5C46]" aria-label="Belum dibaca" />
                      )}
                      <h3 className="text-base font-semibold text-[#17231E]">{item.title}</h3>
                    </div>
                    <p className="text-xs text-[#78867F]">
                      {item.published_at.slice(0, 10)} · Sasaran: {AUDIENCE_LABELS[item.audience]}
                      {canManage ? ` · ${item.status === 'published' ? 'Terbit' : 'Draf'}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {!isRead && item.status === 'published' ? (
                      <button
                        type="button"
                        onClick={() => void handleMarkRead(item.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0D5C46] bg-[#E7F0EC] hover:bg-[#d7e7e0] rounded-lg cursor-pointer"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        Tandai Dibaca
                      </button>
                    ) : item.status === 'published' ? (
                      <span className="text-xs text-[#78867F] px-2">Sudah dibaca</span>
                    ) : null}

                    {canManage && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="p-1.5 rounded-md text-[#0D5C46] hover:bg-[#E7F0EC] cursor-pointer"
                          aria-label={`Edit ${item.title}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(item)}
                          className="p-1.5 rounded-md text-[#B42318] hover:bg-[#FEF3F2] cursor-pointer"
                          aria-label={`Hapus ${item.title}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
                <p className="text-sm text-[#52615A] leading-relaxed whitespace-pre-line">
                  {item.body}
                </p>
              </article>
            );
          })
        ) : (
          <div className="bg-[#FFFFFF] border border-[#E4DFD3] rounded-xl p-12 text-center">
            <Bell className="w-6 h-6 mx-auto text-[#78867F] mb-2" />
            <p className="text-sm font-semibold text-[#17231E]">
              {loading ? 'Memuat pengumuman...' : 'Belum ada pengumuman'}
            </p>
            <p className="text-xs text-[#52615A] mt-1">
              {canManage
                ? 'Klik "Buat Pengumuman" untuk mengirim informasi ke guru dan siswa.'
                : 'Pengumuman resmi dari sekolah Anda akan muncul di sini.'}
            </p>
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#17231E]/55 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-[#FAF8F3] border border-[#E4DFD3] rounded-xl shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4DFD3]">
              <h2 className="text-lg font-semibold text-[#17231E]">
                {editing ? 'Edit Pengumuman' : 'Buat Pengumuman Baru'}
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
            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-[#17231E] mb-1">Judul</label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Jadwal Ujian Semester Ganjil"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#17231E] mb-1">Isi Pengumuman</label>
                <textarea
                  rows={4}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Tuliskan isi informasi atau pengumuman..."
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg focus:border-[#0D5C46] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#17231E] mb-1">Sasaran</label>
                  <select
                    value={audience}
                    onChange={(e) => setAudience(e.target.value as AnnouncementAudience)}
                    className="w-full px-3 py-2 text-sm bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg"
                  >
                    <option value="all">Guru &amp; Siswa</option>
                    <option value="teachers">Guru</option>
                    <option value="students">Siswa</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#17231E] mb-1">Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as AnnouncementStatus)}
                    className="w-full px-3 py-2 text-sm bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg"
                  >
                    <option value="published">Terbitkan</option>
                    <option value="draft">Draf</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#17231E] mb-1">Tanggal</label>
                  <input
                    type="date"
                    value={publishedDate}
                    onChange={(e) => setPublishedDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-[#FFFFFF] border border-[#E4DFD3] rounded-lg"
                  />
                </div>
              </div>
              {formError && (
                <div className="p-3 rounded-lg bg-[#FEF3F2] border border-[#FECDCA] text-xs text-[#B42318]">
                  {formError}
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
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
                  {submitting ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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
            <h3 className="text-base font-semibold text-[#17231E]">Hapus Pengumuman?</h3>
            <p className="text-sm text-[#52615A]">
              Hapus pengumuman <strong className="text-[#17231E]">{confirmDelete.title}</strong>?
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
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

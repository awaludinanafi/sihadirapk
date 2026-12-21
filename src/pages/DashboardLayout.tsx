import { useState } from 'react';
import { LogOut, Menu, X } from 'lucide-react';
import type { Profile, UserRole } from '../types/database';
import { isSupabaseConfigured, ROLE_META, signOutSupabase } from '../lib/supabase';
import { BrandMark } from '../components/common/BrandMark';
import { ROLE_NAV_ITEMS } from '../components/dashboard/navigationConfig';
import { DashboardOverview } from '../components/dashboard/DashboardOverview';
import { ModuleDataView } from '../components/dashboard/ModuleDataView';

interface DashboardLayoutProps {
  role: UserRole;
  profile: Profile | null;
  sectionId: string;
  onChangeRole: (role: UserRole) => void;
  onChangeSection: (sectionId: string) => void;
  onExit: () => void;
  onProfileUpdated?: (profile: Profile) => void;
  onOpenSupabaseGuide: () => void;
}

const ROLE_OPTIONS: UserRole[] = ['super_admin', 'school_admin', 'teacher', 'student'];

export function DashboardLayout({
  role,
  profile,
  sectionId,
  onChangeRole,
  onChangeSection,
  onExit,
  onProfileUpdated,
  onOpenSupabaseGuide,
}: DashboardLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navItems = ROLE_NAV_ITEMS[role];
  const currentSection = navItems.find((item) => item.id === sectionId) ?? navItems[0];

  const handleSelectNav = (id: string) => {
    onChangeSection(id);
    setSidebarOpen(false);
  };

  const handleLogout = async () => {
    await signOutSupabase();
    onExit();
  };

  return (
    <div className="min-h-screen bg-[#FAF8F3] text-[#17231E] flex">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#17231E]/45 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`print:hidden fixed inset-y-0 left-0 z-50 w-64 bg-[#094132] text-[#FAF8F3] flex flex-col border-r border-[#0D5C46] transition-transform duration-200 lg:translate-x-0 lg:sticky lg:top-0 lg:h-screen shrink-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label="Navigasi sidebar dashboard"
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-[#FAF8F3]/12">
          <button
            type="button"
            onClick={onExit}
            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D6B875] rounded-md cursor-pointer"
          >
            <BrandMark size="md" tone="light" />
          </button>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-md text-[#FAF8F3]/80 hover:bg-white/10 cursor-pointer"
            aria-label="Tutup navigasi"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-4 border-b border-[#FAF8F3]/12">
          <p className="text-[11px] text-[#D6B875] font-medium">
            {profile ? profile.full_name : 'Ruang Kerja'}
          </p>
          <p className="text-sm font-semibold text-[#FAF8F3] mt-0.5">
            {ROLE_META[role].label}
          </p>
          <p className="text-[11px] text-[#FAF8F3]/65 mt-0.5 truncate">
            {profile ? profile.email : `${ROLE_META[role].shortLabel} · Pratinjau UI`}
          </p>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentSection.id === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer text-left ${
                  isActive
                    ? 'bg-[#FAF8F3] text-[#094132]'
                    : 'text-[#FAF8F3]/82 hover:bg-white/10 hover:text-[#FAF8F3]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" strokeWidth={isActive ? 2 : 1.7} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#FAF8F3]/12">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-[#FAF8F3]/85 hover:bg-white/10 hover:text-[#FAF8F3] rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" strokeWidth={1.7} />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="print:hidden sticky top-0 z-30 h-16 bg-[#FAF8F3]/95 backdrop-blur-sm border-b border-[#E4DFD3] px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-[#17231E] hover:bg-[#F2EFE7] cursor-pointer"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="text-[#78867F] hidden sm:inline whitespace-nowrap">
                {ROLE_META[role].label}
              </span>
              <span className="text-[#C4A15A] hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-[#17231E] truncate">
                {currentSection.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {profile ? (
              <span className="text-xs font-medium text-[#0D5C46] whitespace-nowrap">
                Sesi aktif · {ROLE_META[profile.role].label}
              </span>
            ) : (
              <>
                <label htmlFor="role-preview-select" className="sr-only">
                  Ganti pratinjau peran dashboard
                </label>
                <select
                  id="role-preview-select"
                  value={role}
                  onChange={(e) => onChangeRole(e.target.value as UserRole)}
                  className="px-3 py-1.5 text-xs font-medium bg-[#FFFFFF] border border-[#E4DFD3] hover:border-[#0D5C46] rounded-lg text-[#17231E] focus:outline-none focus:ring-2 focus:ring-[#0D5C46]/25 cursor-pointer"
                >
                  {ROLE_OPTIONS.map((r) => (
                    <option key={r} value={r}>
                      Peran: {ROLE_META[r].label}
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8 max-w-7xl w-full mx-auto print:p-0 print:max-w-none">
          <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3 print:hidden">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[#17231E]">
                {currentSection.sectionTitle}
              </h1>
              <p className="text-sm text-[#52615A] mt-1">{currentSection.description}</p>
            </div>
            <p className="text-xs text-[#52615A] whitespace-nowrap shrink-0">
              Backend:{' '}
              <span className="font-medium text-[#8C6D2E]">
                {isSupabaseConfigured ? 'Terkonfigurasi' : 'Belum terhubung'}
              </span>
            </p>
          </div>

          {currentSection.id === 'overview' ? (
            <DashboardOverview
              role={role}
              profile={profile}
              onSelectSection={handleSelectNav}
              onOpenSupabaseGuide={onOpenSupabaseGuide}
            />
          ) : (
            <ModuleDataView
              section={currentSection}
              profile={profile}
              onProfileUpdated={onProfileUpdated}
              onOpenSupabaseGuide={onOpenSupabaseGuide}
            />
          )}
        </main>
      </div>
    </div>
  );
}

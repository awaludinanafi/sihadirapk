import { useEffect, useState } from 'react';
import type { Profile, UserRole } from './types/database';
import {
  activateMemberAccountWithCode,
  fetchUserProfile,
  getCurrentSession,
  signOutSupabase,
  supabase,
} from './lib/supabase';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterSchoolPage } from './pages/RegisterSchoolPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { ActivateAccountPage } from './pages/ActivateAccountPage';
import { DashboardLayout } from './pages/DashboardLayout';
import { SupabaseGuideModal } from './components/common/SupabaseGuideModal';

type AppRoute =
  | { page: 'landing' }
  | { page: 'login' }
  | { page: 'register' }
  | { page: 'activate'; code?: string }
  | { page: 'forgot-password' }
  | { page: 'dashboard'; role: UserRole; section: string };

const VALID_ROLES: UserRole[] = ['super_admin', 'school_admin', 'teacher', 'student'];

function parseHashRoute(): AppRoute {
  const fullRaw = window.location.hash.replace(/^#\/?/, '').trim();
  const [pathPart, queryPart] = fullRaw.split('?');
  const raw = (pathPart ?? '').trim();
  if (!raw || raw === 'landing') return { page: 'landing' };
  if (raw === 'login') return { page: 'login' };
  if (raw === 'daftar-sekolah' || raw === 'register') return { page: 'register' };
  if (raw === 'aktivasi-akun' || raw === 'activate') {
    const params = new URLSearchParams(queryPart ?? '');
    const code = params.get('code')?.trim() || undefined;
    return { page: 'activate', code };
  }
  if (raw === 'lupa-password' || raw === 'forgot-password') return { page: 'forgot-password' };
  if (raw.startsWith('dashboard')) {
    const [, rolePart, sectionPart] = raw.split('/');
    const role = VALID_ROLES.includes(rolePart as UserRole)
      ? (rolePart as UserRole)
      : 'school_admin';
    return { page: 'dashboard', role, section: sectionPart || 'overview' };
  }
  return { page: 'landing' };
}

function serializeRoute(route: AppRoute): string {
  switch (route.page) {
    case 'landing':
      return '#/';
    case 'login':
      return '#/login';
    case 'register':
      return '#/daftar-sekolah';
    case 'activate':
      return route.code
        ? `#/aktivasi-akun?code=${encodeURIComponent(route.code)}`
        : '#/aktivasi-akun';
    case 'forgot-password':
      return '#/lupa-password';
    case 'dashboard':
      return `#/dashboard/${route.role}/${route.section}`;
  }
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() => parseHashRoute());
  const [guideOpen, setGuideOpen] = useState(false);
  const [activeProfile, setActiveProfile] = useState<Profile | null>(null);
  const [recoveryMode, setRecoveryMode] = useState(false);

  const navigate = (next: AppRoute) => {
    setRoute(next);
    const targetHash = serializeRoute(next);
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const syncAndRouteProfile = async (
    userId: string | null,
    redirectToRoleDashboard = false
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!userId) {
      setActiveProfile(null);
      return { ok: false, error: 'Sesi pengguna tidak ditemukan.' };
    }

    let res = await fetchUserProfile(userId);

    // Pemulihan otomatis jika akun Auth sempat dibuat sebelum schema.sql dijalankan
    if (!res.data && !res.error && supabase) {
      const session = await getCurrentSession();
      const meta = session?.user.user_metadata as
        | {
            full_name?: string;
            pending_school_name?: string;
            pending_npsn?: string | null;
            pending_npyp?: string | null;
            pending_school_level?: string;
            pending_address?: string;
            pending_invite_code?: string | null;
          }
        | undefined;
      if (meta?.pending_invite_code) {
        const claimRes = await activateMemberAccountWithCode(meta.pending_invite_code);
        if (claimRes.error) {
          return { ok: false, error: claimRes.error };
        }
        await supabase.auth.updateUser({ data: { pending_invite_code: null } });
        res = await fetchUserProfile(userId);
      } else if (meta?.pending_school_name) {
        const rpcRes = await supabase.rpc('register_school_onboarding', {
          p_school_name: meta.pending_school_name,
          p_npsn: meta.pending_npsn ?? null,
          p_npyp: meta.pending_npyp ?? null,
          p_level: meta.pending_school_level ?? 'MTs',
          p_address: meta.pending_address ?? '-',
          p_contact_name: meta.full_name ?? session?.user.email ?? 'Admin',
        });
        if (rpcRes.error) {
          return { ok: false, error: rpcRes.error.message };
        }
        res = await fetchUserProfile(userId);
      }
    }

    if (res.error) {
      return { ok: false, error: res.error };
    }

    if (!res.data) {
      return {
        ok: false,
        error:
          'Akun ini berhasil masuk ke Autentikasi, tetapi belum memiliki profil peran di SIHADIR. Hubungi Admin Sekolah atau Super Admin.',
      };
    }

    if (res.data.is_active === false) {
      await signOutSupabase();
      setActiveProfile(null);
      return {
        ok: false,
        error:
          'Akun Anda sedang dinonaktifkan oleh pengelola sekolah. Hubungi Admin Sekolah atau Super Admin untuk mengaktifkan kembali.',
      };
    }

    setActiveProfile(res.data);
    if (redirectToRoleDashboard) {
      navigate({ page: 'dashboard', role: res.data.role, section: 'overview' });
    }
    return { ok: true };
  };

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Sinkronisasi sesi autentikasi Supabase aktif & arahkan sesuai peran pengguna
  useEffect(() => {
    if (!supabase) return;

    let mounted = true;

    void getCurrentSession().then((session) => {
      if (!mounted) return;
      if (session?.user.id) {
        void syncAndRouteProfile(session.user.id, false);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (event === 'PASSWORD_RECOVERY') {
        setRecoveryMode(true);
        navigate({ page: 'forgot-password' });
      } else if (event === 'SIGNED_IN' && session?.user.id) {
        void syncAndRouteProfile(session.user.id, false);
      } else if (event === 'SIGNED_OUT') {
        setActiveProfile(null);
        setRecoveryMode(false);
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  // Kunci tampilan peran dashboard ke peran asli akun saat pengguna sudah login
  const effectiveRole = activeProfile ? activeProfile.role : route.page === 'dashboard' ? route.role : 'school_admin';

  return (
    <>
      {route.page === 'landing' && (
        <LandingPage
          onNavigateLogin={() => navigate({ page: 'login' })}
          onNavigateRegister={() => navigate({ page: 'register' })}
          onOpenDashboardPreview={(role) =>
            navigate({ page: 'dashboard', role, section: 'overview' })
          }
          onOpenSupabaseGuide={() => setGuideOpen(true)}
        />
      )}

      {route.page === 'login' && (
        <LoginPage
          onBackHome={() => navigate({ page: 'landing' })}
          onGoRegister={() => navigate({ page: 'register' })}
          onGoActivate={() => navigate({ page: 'activate' })}
          onGoForgotPassword={() => {
            setRecoveryMode(false);
            navigate({ page: 'forgot-password' });
          }}
          onAuthenticated={(userId) => syncAndRouteProfile(userId, true)}
          onOpenDashboardPreview={(role) =>
            navigate({ page: 'dashboard', role, section: 'overview' })
          }
          onOpenSupabaseGuide={() => setGuideOpen(true)}
        />
      )}

      {route.page === 'register' && (
        <RegisterSchoolPage
          onBackHome={() => navigate({ page: 'landing' })}
          onGoLogin={() => navigate({ page: 'login' })}
          onOpenSupabaseGuide={() => setGuideOpen(true)}
          onRegisteredSession={(userId) => {
            void syncAndRouteProfile(userId, true);
          }}
        />
      )}

      {route.page === 'activate' && (
        <ActivateAccountPage
          initialCode={route.code}
          onBackHome={() => navigate({ page: 'landing' })}
          onGoLogin={() => navigate({ page: 'login' })}
          onOpenSupabaseGuide={() => setGuideOpen(true)}
          onActivatedSession={(userId) => syncAndRouteProfile(userId, true)}
        />
      )}

      {route.page === 'forgot-password' && (
        <ForgotPasswordPage
          onBackHome={() => {
            setRecoveryMode(false);
            navigate({ page: 'landing' });
          }}
          onGoLogin={() => {
            setRecoveryMode(false);
            navigate({ page: 'login' });
          }}
          recoveryMode={recoveryMode}
          onPasswordUpdated={() => setRecoveryMode(false)}
        />
      )}

      {route.page === 'dashboard' && (
        <DashboardLayout
          role={effectiveRole}
          profile={activeProfile}
          sectionId={route.section}
          onChangeRole={(nextRole) => {
            if (activeProfile) return;
            navigate({ page: 'dashboard', role: nextRole, section: 'overview' });
          }}
          onChangeSection={(nextSection) =>
            navigate({
              page: 'dashboard',
              role: effectiveRole,
              section: nextSection,
            })
          }
          onExit={() => {
            setActiveProfile(null);
            navigate({ page: 'landing' });
          }}
          onProfileUpdated={(updated) => setActiveProfile(updated)}
          onOpenSupabaseGuide={() => setGuideOpen(true)}
        />
      )}

      <SupabaseGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </>
  );
}

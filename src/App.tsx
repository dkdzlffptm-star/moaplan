import { useCallback, useEffect, useState } from 'react';
import { LoginScreen } from './components/LoginScreen';
import { HomeScreen } from './components/HomeScreen';
import { PlanScreen } from './components/plan/PlanScreen';
import { ShareScreen } from './components/ShareScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { StashScreen } from './components/stash/StashScreen';
import { ExploreScreen } from './components/explore/ExploreScreen';
import { LegalPage } from './components/LegalPage';
import { AccountDeletionPage } from './components/AccountDeletionPage';
import { NewPlanSheet } from './components/NewPlanSheet';
import { AiPlanModal } from './components/AiPlanModal';
import { ProfileSetupModal } from './components/ProfileSetupModal';
import { Logo } from './components/Logo';
import { db, dataMode } from './services/db';
import { navigate, parseLocation, type Route } from './lib/router';
import { useLang } from './lib/i18n';
import { restoreEntitlement } from './lib/pro';
import type { AppUser } from './types';

export default function App() {
  const lang = useLang();
  const [route, setRoute] = useState<Route>(() => parseLocation());
  const [user, setUser] = useState<AppUser | null>(null);
  const [ready, setReady] = useState(false);
  const [newPlanOpen, setNewPlanOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    // 브라우저 탭·PWA 제목도 화면 언어를 따른다.
    document.title =
      lang === 'ko' ? '모아플랜 — 일상·여행 일정을 한곳에' : 'MoaPlan — everyday and travel plans in one place';
  }, [lang]);

  useEffect(() => {
    const sync = () => setRoute(parseLocation());
    window.addEventListener('popstate', sync);
    window.addEventListener('moaplan:navigate', sync);
    return () => {
      window.removeEventListener('popstate', sync);
      window.removeEventListener('moaplan:navigate', sync);
    };
  }, []);

  useEffect(() => {
    let alive = true;
    db.getUser()
      .then((found) => {
        // 계정에 저장된 여행 패스 권한이 이 기기보다 길면 복원한다(기기 변경·재설치).
        if (found?.pro_until) restoreEntitlement(found.pro_until, found.pro_kind);
        if (alive) setUser(found);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!alive) return;
        setReady(true);
        // OAuth 콜백(?code=...)으로 돌아온 뒤에는 주소창을 깔끔하게 되돌린다.
        if (/(^|[?&])(code|state|error|error_description)=/.test(window.location.search)) {
          const pending = sessionStorage.getItem('moaplan.pendingShare');
          window.history.replaceState(
            {},
            '',
            `${window.location.pathname}${pending ? `#/s/${encodeURIComponent(pending)}` : window.location.hash}`,
          );
        }
      });
    return () => {
      alive = false;
    };
  }, []);

  // 공유 링크에서 로그인하러 간 사용자는 로그인 후 그 일정으로 돌아온다.
  useEffect(() => {
    if (!user) return;
    // 서버 없이 링크에 일정을 담은 경우(?d=)는 주소 그대로 다시 열어야 스냅샷이 살아 있다.
    const full = sessionStorage.getItem('moaplan.pendingShareUrl');
    if (full) {
      sessionStorage.removeItem('moaplan.pendingShareUrl');
      sessionStorage.removeItem('moaplan.pendingShare');
      window.location.replace(full);
      return;
    }
    const pending = sessionStorage.getItem('moaplan.pendingShare');
    if (!pending) return;
    sessionStorage.removeItem('moaplan.pendingShare');
    navigate(`/s/${encodeURIComponent(pending)}`);
  }, [user]);

  // 공동보관함 초대 링크(#/stash?board=slug)를 로그인 전에 열었다면, 로그인 후 그 초대로 돌아온다.
  useEffect(() => {
    if (route.name === 'stash' && route.invite) {
      sessionStorage.setItem('moaplan.pendingStashInvite', route.invite);
    }
  }, [route]);

  useEffect(() => {
    if (!user) return;
    const pendingStash = sessionStorage.getItem('moaplan.pendingStashInvite');
    if (!pendingStash) return;
    sessionStorage.removeItem('moaplan.pendingStashInvite');
    navigate(`/stash?board=${encodeURIComponent(pendingStash)}`);
  }, [user]);

  const goHome = useCallback(() => {
    navigate('/');
    setRefreshKey((k) => k + 1);
  }, []);

  const handleLogin = (next: AppUser) => {
    setUser(next);
    setRefreshKey((k) => k + 1);
    navigate('/');
  };

  if (!ready) {
    return (
      <div className="app-shell items-center justify-center">
        <div className="flex flex-col items-center">
          <Logo size={64} className="animate-pulse" />
          <p className="mt-4 text-[13px] font-semibold text-ink-mute">모아플랜을 준비하고 있어요</p>
        </div>
      </div>
    );
  }

  if (route.name === 'legal') {
    return <LegalPage doc={route.doc} />;
  }

  if (route.name === 'account-deletion') {
    return <AccountDeletionPage />;
  }

  if (route.name === 'share') {
    return (
      <ShareScreen
        slug={route.slug}
        user={user}
        onBack={() => navigate(user ? '/' : '/login')}
        onUser={(next) => {
          setUser(next);
          setRefreshKey((k) => k + 1);
        }}
      />
    );
  }

  if (!user) {
    return <LoginScreen onLogin={handleLogin} />;
  }

  // 닉네임·@아이디는 서버에 계정이 있는 경우에만 필수 — 둘러보기(데모) 모드에서는 막지 않는다.
  const needsProfile = dataMode === 'supabase' && Boolean(!user.handle || user.needs_setup);

  return (
    <>
      {(route.name === 'home' || route.name === 'login') && (
        <HomeScreen
          key={refreshKey}
          user={user}
          onOpenPlan={(plan) => navigate(`/plan/${plan.id}`)}
          onOpenSettings={() => navigate('/me')}
          onNewPlan={() => setNewPlanOpen(true)}
          onOpenAi={() => setAiOpen(true)}
        />
      )}

      {route.name === 'plan' && <PlanScreen planId={route.id} onBack={goHome} user={user} />}

      {route.name === 'stash' && (
        <StashScreen key={route.invite ?? 'stash'} onBack={goHome} user={user} inviteSlug={route.invite} />
      )}

      {route.name === 'explore' && <ExploreScreen onBack={goHome} />}

      {route.name === 'me' && (
        <SettingsScreen
          user={user}
          onBack={goHome}
          onProfileUpdated={(next) => setUser(next)}
          onSignedOut={() => {
            setUser(null);
            navigate('/login', { replace: true });
          }}
        />
      )}

      <NewPlanSheet
        open={newPlanOpen}
        onClose={() => setNewPlanOpen(false)}
        onCreated={(plan) => {
          setNewPlanOpen(false);
          navigate(`/plan/${plan.id}`);
        }}
        onAi={() => {
          setNewPlanOpen(false);
          setAiOpen(true);
        }}
      />

      <AiPlanModal
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        onSaved={(plan) => {
          setAiOpen(false);
          setRefreshKey((k) => k + 1);
          navigate(`/plan/${plan.id}`);
        }}
      />

      {/* 최초 1회 닉네임·@아이디 설정 — 일행에게 보일 이름과 초대받을 아이디 */}
      <ProfileSetupModal open={needsProfile} user={user} firstTime onDone={(next) => setUser(next)} />
    </>
  );
}

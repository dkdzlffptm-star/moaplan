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
import { NicknameSheet } from './components/NicknameSheet';
import { clearNicknameSkip, registerNicknameRequest, rememberNicknameSkip } from './lib/nicknameGate';
import { Logo } from './components/Logo';
import { db } from './services/db';
import { clearKakaoLoginState, completeKakaoLogin, isKakaoCallback } from './lib/kakaoLogin';
import { navigate, parseLocation, type Route } from './lib/router';
import { t, tr, useLang } from './lib/i18n';
import { useToast } from './components/ui/Toast';
import { classifyOAuthReturn, clearLinkIntent, readLinkIntent } from './lib/authErrors';
import { restoreEntitlement } from './lib/pro';
import { rememberGuestSession } from './lib/guestImport';
import { LAYOUT } from './lib/layout';
import type { AppUser } from './types';

export default function App() {
  const lang = useLang();
  const toast = useToast();
  const [route, setRoute] = useState<Route>(() => parseLocation());
  const [user, setUser] = useState<AppUser | null>(null);
  const [ready, setReady] = useState(false);
  const [newPlanOpen, setNewPlanOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  /** 홈 카드의 초대 버튼 — 일정 화면을 열면서 공유 시트를 바로 띄운다(v23.41) */
  const [sharePlanId, setSharePlanId] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  /** 카카오 콜백에서 돌아왔는데 세션을 만들지 못한 이유(로그인 화면이 안내한다). */
  const [kakaoError, setKakaoError] = useState<string | null>(null);
  /** 협업 동작을 처음 시도할 때 띄우는 닉네임 시트의 대기자(v23.25) */
  const [nicknameRequest, setNicknameRequest] = useState<{ resolve: (user: AppUser | null) => void } | null>(null);

  useEffect(() => {
    // 브라우저 탭·PWA 제목도 화면 언어를 따른다.
    document.title =
      lang === 'ko' ? '모아플랜 — 일상·여행 일정을 한곳에' : 'MoaPlan — everyday and travel plans in one place';
  }, [lang]);

  /**
   * v23.40: 토스트가 홈의 `+ 새 일정` FAB(아래에서 70~120px)를 가리지 않게,
   * FAB 가 있는 홈에서는 토스트를 위(아래에서 140px)로 올리고 나머지 화면은 88px 그대로 둔다.
   * 화면마다 오프셋을 넓히면 다른 화면에서 토스트가 필요 없이 떠 보인다(제미나이 교차검증).
   */
  useEffect(() => {
    /* v23.103 ⑤ — 아래 여백도 layout.ts 공통 상수에서 읽는다(홈 140 · 나머지 88). */
    const bottom = route.name === 'home' ? LAYOUT.toastBottomHome : LAYOUT.toastBottomDefault;
    document.documentElement.style.setProperty('--toast-bottom', `${bottom}px`);
  }, [route.name]);

  /**
   * v23.46 — 화면(해시 라우트)이 바뀌면 본문 스크롤을 맨 위로 돌린다.
   * 일정 화면을 한참 내려 보다 보관함·마이로 가면 새 화면이 **중간부터** 열려, 마이의
   * '이 기기에만 저장돼요' 같은 상단 안내가 화면 밖에 있었다(390×844 실측). 앱 안 이동은
   * 늘 새 화면의 첫 줄에서 시작한다. 같은 화면 안에서의 Day·탭 전환은 건드리지 않는다.
   */
  const routeKey = route.name === 'plan' ? `plan:${route.id}` : route.name === 'explore' ? 'explore' : route.name;
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [routeKey]);
  /**
   * 브라우저의 스크롤 복원을 끈다(v23.46). 켜 두면 새로고침·직접 주소 이동에서
   * 브라우저가 **예전 화면의 스크롤 위치**를 되살려, 마이페이지가 중간부터 열렸다(라이브 390×844 실측 772px).
   * 앱 안 이동은 위 useEffect 가 맨 위로 돌린다 — 두 규칙이 서로 다른 곳을 가리키지 않게 한 곳으로 모은다.
   */
  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  }, []);

  useEffect(() => {
    const sync = () => setRoute(parseLocation());
    window.addEventListener('popstate', sync);
    window.addEventListener('hashchange', sync);
    window.addEventListener('moaplan:navigate', sync);
    return () => {
      window.removeEventListener('popstate', sync);
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('moaplan:navigate', sync);
    };
  }, []);

  // 일정 화면이 '이름을 정해야 하는 순간'을 알려 오면 이 시트를 띄운다 — 홈 첫 진입에는 뜨지 않는다.
  useEffect(
    () =>
      registerNicknameRequest((resolve) => {
        setNicknameRequest((pending) => {
          // 이미 떠 있으면 마지막 요청으로 이어 받는다(연속 탭으로 시트가 겹치지 않게).
          pending?.resolve(null);
          return { resolve };
        });
      }),
    [],
  );

  useEffect(() => {
    let alive = true;
    (async () => {
      // 카카오 로그인 콜백(?code=&state=)이면 세션을 먼저 만든 뒤에 프로필을 읽는다.
      // 순서를 바꾸면 getUser() 가 로그인 전(null)을 먼저 읽어 화면이 로그인으로 되돌아간다.
      let kakaoFailure: string | null = null;
      if (isKakaoCallback()) {
        const code = new URLSearchParams(window.location.search).get('code') ?? '';
        try {
          await completeKakaoLogin(code);
        } catch (error) {
          kakaoFailure = error instanceof Error ? error.message : t('login.kakaoFail');
        } finally {
          clearKakaoLoginState();
        }
      }
      const found = await db.getUser().catch(() => null);
      // 계정에 저장된 팀 패스 권한이 이 기기보다 길면 복원한다(기기 변경·재설치).
      if (found?.pro_until) restoreEntitlement(found.pro_until, found.pro_kind);
      if (!alive) return;
      setUser(found);
      setKakaoError(kakaoFailure);
      setReady(true);
      /*
       * v23.204 ① — Google 연결(linkIdentity) 복귀 피드백. 주소를 정리하기 전에 오류 파라미터를 먼저 분류한다.
       * 충돌(이미 다른 계정에 쓰인 Google 이메일)·취소·실패를 조용히 지우지 않고 토스트로 알리고,
       * 표식(moaplan.linkIntent, 60초)이 있고 오류 없이 돌아왔는데 provider 가 google 이면 연결 완료를 알린다.
       */
      const oauthParams = new URLSearchParams(window.location.search);
      const oauthKind = classifyOAuthReturn({
        error: oauthParams.get('error'),
        error_code: oauthParams.get('error_code'),
        error_description: oauthParams.get('error_description'),
      });
      const linkIntent = readLinkIntent();
      if (oauthKind === 'conflict') {
        toast.show(
          tr(
            '이미 다른 계정에 연결된 Google 계정이에요 — 이 일정은 이 기기에 그대로 남아 있어요. 그 Google 계정으로 로그인하거나, 백업 파일로 옮겨 주세요',
            'This Google account is already linked to another MoaPlan account — these plans stay on this device. Sign in with that Google account, or move them with a backup file',
          ),
          'error',
          { duration: 7000 },
        );
        clearLinkIntent();
      } else if (oauthKind === 'cancelled') {
        toast.show(
          linkIntent === 'google'
            ? tr('Google 연결을 취소했어요 — 지금 일정은 이 기기에 그대로 있어요', 'Google linking was cancelled — your plans stay on this device')
            : tr('Google 로그인을 취소했어요', 'Google sign-in was cancelled'),
        );
        clearLinkIntent();
      } else if (oauthKind === 'failed') {
        toast.show(
          linkIntent === 'google'
            ? tr('Google 연결을 마치지 못했어요 — 잠시 후 다시 시도해 주세요', "Couldn't finish linking Google — please try again in a moment")
            : tr('Google 로그인을 마치지 못했어요 — 잠시 후 다시 시도해 주세요', "Couldn't finish signing in with Google — please try again in a moment"),
          'error',
        );
        clearLinkIntent();
      } else if (linkIntent === 'google') {
        if (found && found.provider === 'google' && !found.is_guest) {
          toast.show(
            tr('Google 계정과 연결 완료 — 지금 일정 그대로 이어져요', 'Google account linked — your plans carry on as they are'),
            'success',
            { duration: 4000 },
          );
        }
        clearLinkIntent();
      }
      // OAuth 콜백(?code=...)으로 돌아온 뒤에는 주소창을 깔끔하게 되돌린다.
      if (/(^|[?&])(code|state|error|error_description)=/.test(window.location.search)) {
        const pending = sessionStorage.getItem('moaplan.pendingShare');
        window.history.replaceState(
          {},
          '',
          `${window.location.pathname}${pending ? `#/s/${encodeURIComponent(pending)}` : window.location.hash}`,
        );
      }
    })();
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

  /*
   * v23.54 ② — 게스트로 쓰는 동안 그 계정 id 를 기기에 적어 둔다.
   * 나중에 다른 계정으로 로그인하면(카카오 = 새 계정) 홈에서 '게스트 일정 가져오기'(백업 파일 복원)를 안내한다.
   * 같은 계정에 Google 을 연결한 경우(linkIdentity)는 uid 가 같아 안내하지 않는다 — 일정이 이미 이어져 있다.
   */
  useEffect(() => {
    if (user?.is_guest) rememberGuestSession(user.id);
  }, [user]);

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
    return <LoginScreen onLogin={handleLogin} errorMessage={kakaoError} />;
  }


  return (
    <>
      {(route.name === 'home' || route.name === 'login') && (
        <HomeScreen
          key={refreshKey}
          user={user}
          onOpenPlan={(plan) => navigate(`/plan/${plan.id}`)}
          onSharePlan={(plan) => {
            setSharePlanId(plan.id);
            navigate(`/plan/${plan.id}`);
          }}
          onNewPlan={() => setNewPlanOpen(true)}
          onOpenAi={() => setAiOpen(true)}
        />
      )}

      {route.name === 'plan' && (
        <PlanScreen
          planId={route.id}
          onBack={goHome}
          initialShare={sharePlanId === route.id}
          onShareConsumed={() => setSharePlanId(null)}
          user={user}
          onUser={(next) => {
            clearNicknameSkip();
            setUser(next);
          }}
        />
      )}

      {route.name === 'stash' && (
        <StashScreen
          key={`${route.invite ?? 'stash'}-${route.to ?? ''}`}
          onBack={() => (route.to ? navigate(`/plan/${route.to}`) : goHome())}
          user={user}
          inviteSlug={route.invite}
          addToPlanId={route.to}
          addToDay={route.day}
          onAddedToPlan={(planId: string) => navigate(`/plan/${planId}`)}
        />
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
        isGuest={Boolean(user?.is_guest)}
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

      {/* 이름은 필요할 때 한 번만 — 협업 동작을 처음 시도하는 순간에 한 칸으로 묻는다(v23.25). */}
      {nicknameRequest && (
        <NicknameSheet
          open
          user={user}
          onDone={(next) => {
            clearNicknameSkip();
            setUser(next);
            nicknameRequest.resolve(next);
            setNicknameRequest(null);
          }}
          onClose={() => {
            rememberNicknameSkip();
            nicknameRequest.resolve(null);
            setNicknameRequest(null);
          }}
        />
      )}
    </>
  );
}

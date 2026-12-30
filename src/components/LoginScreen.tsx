import { useEffect, useState } from 'react';
import { ArrowRight, Check, Sparkles } from 'lucide-react';
import { Logo } from './Logo';
import { LegalModal } from './LegalModal';
import { useToast } from './ui/Toast';
import { isGuestRateLimitError } from '../lib/authErrors';
import { kakaoLoginAvailable, startKakaoLogin } from '../lib/kakaoLogin';
import { readGuestImportHint } from '../lib/guestImport';
import { db, dataMode } from '../services/db';
import { t, setLang, useLang, useTranslate, type Lang } from '../lib/i18n';
import type { AppUser } from '../types';
import type { AuthProvider } from '../services/types';

export function LanguageSwitch({ className = '' }: { className?: string }) {
  const lang = useLang();
  const change = (next: Lang) => {
    if (next !== lang) setLang(next);
  };
  return (
    <div className={`inline-flex items-center rounded-full bg-white/80 p-0.5 ring-1 ring-[#E5E8EB] ${className}`} role="group" aria-label="Language">
      {(['ko', 'en'] as Lang[]).map((code) => (
        <button
          key={code}
          type="button"
          onClick={() => change(code)}
          aria-pressed={lang === code}
          data-testid={`lang-${code}`}
          className={`inline-flex min-h-[32px] items-center justify-center rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors ${
            lang === code ? 'bg-brand text-white' : 'text-ink-mute'
          }`}
        >
          {code === 'ko' ? '한국어' : 'EN'}
        </button>
      ))}
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="19" height="19" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

function KakaoIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#191919"
        d="M12 3C6.9 3 2.8 6.2 2.8 10.2c0 2.6 1.7 4.9 4.3 6.2-.2.7-.7 2.5-.8 2.9-.1.5.2.5.4.4.2-.1 2.6-1.8 3.7-2.5.5.1 1.1.1 1.6.1 5.1 0 9.2-3.2 9.2-7.1S17.1 3 12 3z"
      />
    </svg>
  );
}

function AppleIcon() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M16.36 12.75c.02 2.44 2.14 3.25 2.17 3.27-.02.06-.34 1.16-1.12 2.29-.68 1-1.38 1.99-2.49 2.01-1.09.02-1.44-.64-2.68-.64-1.25 0-1.63.62-2.66.66-1.07.04-1.89-1.08-2.57-2.07-1.39-2.02-2.46-5.71-1.03-8.2.71-1.24 1.98-2.02 3.36-2.04 1.05-.02 2.04.71 2.68.71.64 0 1.85-.88 3.11-.75.53.02 2.02.21 2.97 1.61-.08.05-1.77 1.04-1.74 3.11zM14.6 5.9c.57-.69.95-1.66.85-2.62-.82.03-1.81.55-2.4 1.24-.53.61-.99 1.59-.86 2.53.91.07 1.84-.46 2.41-1.15z" />
    </svg>
  );
}

const PROVIDERS: {
  id: AuthProvider;
  labelKey: string;
  className: string;
  icon: JSX.Element;
}[] = [
  { id: 'google', labelKey: 'login.google', className: 'bg-white border border-[#E5E8EB] text-ink', icon: <GoogleIcon /> },
  { id: 'kakao', labelKey: 'login.kakao', className: 'bg-[#FEE500] text-[#191919]', icon: <KakaoIcon /> },
  { id: 'apple', labelKey: 'login.apple', className: 'bg-[#111] text-white', icon: <AppleIcon /> },
];

export function LoginScreen({ onLogin, errorMessage }: { onLogin: (user: AppUser) => void; errorMessage?: string | null }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [legal, setLegal] = useState<'privacy' | 'terms' | null>(null);
  const toast = useToast();
  const tr = useTranslate();
  useLang();
  /**
   * v23.123 ④ — Claude Haiku·GPT: 게스트 백업 안내가 마이의 로그아웃 직전(me-guest-logout-note)에만 있어,
   * 로그인 화면으로 넘어오는 순간에는 보이지 않았다. 이 기기에 게스트로 쓴 기록(moaplan.guestImport.v1)이
   * 있으면 로그인·둘러보기 버튼 위에 짧은 한 줄로 백업 경로를 함께 알린다(자동 이관 구현 아님 — 복원은 사용자가 직접).
   */
  const [hadGuestSession] = useState(() => Boolean(readGuestImportHint()));

  // 카카오 콜백이 실패해 돌아온 경우(코드 만료·교환 실패 등) 이유를 알려 준다.
  useEffect(() => {
    if (errorMessage) toast.show(errorMessage, 'error', { duration: 6000 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [errorMessage]);

  // OAuth 리디렉션이 오류로 돌아오면 이유를 알려 주고 주소창의 오류 파라미터를 정리한다.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const error = params.get('error_description') || params.get('error');
    if (!error) return;
    params.delete('error');
    params.delete('error_description');
    params.delete('error_code');
    const query = params.toString();
    window.history.replaceState({}, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`);
    toast.show(decodeURIComponent(error).replace(/\+/g, ' '), 'error');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 실서버라도 OAuth 공급자(Google/Kakao/Apple)를 아직 켜지 않았으면 버튼은 '출시 예정'으로 정직하게 표시한다.
  // Google·카카오는 실제로 연결됐고(v23.34 카카오 OIDC), Apple 만 아직 공급자가 없어 '출시 예정'으로 남긴다.
  const socialReady =
    dataMode === 'supabase' && String(import.meta.env.VITE_SOCIAL_LOGIN_ENABLED ?? '') === '1';
  const providerReady = (provider: AuthProvider) =>
    provider === 'google' ? socialReady : provider === 'kakao' ? socialReady && kakaoLoginAvailable : false;

  const signIn = async (provider: AuthProvider) => {
    if (!providerReady(provider)) {
      // Google·카카오만 실제로 연결돼 있다 — 셋 다 안 되는 것처럼 들리지 않게 공급자별로 안내한다.
      toast.show(
        provider === 'apple'
          ? tr('Apple 로그인은 준비 중이에요. Google·카카오 로그인이나 둘러보기를 이용해 주세요.', 'Apple sign-in is coming soon. Use Google, Kakao, or Browse.')
          : tr('로그인은 준비 중이에요. 지금은 둘러보기로 모든 기능을 쓸 수 있어요.', 'Sign-in is coming soon. Use Browse to try every feature now.'),
      );
      return;
    }
    // 카카오는 OIDC 리다이렉트 방식이라 페이지를 떠나며 돌아오면 App 이 세션을 마무리한다.
    if (provider === 'kakao') {
      setBusy('kakao');
      startKakaoLogin();
      return;
    }
    setBusy(provider);
    try {
      const user = await db.signInWithProvider(provider);
      if (user) {
        onLogin(user);
        toast.show(
          dataMode === 'demo'
            ? '정식 소셜 로그인은 출시 후 연결돼요. 지금은 기기 안 데모 계정으로 시작합니다.'
            : '로그인되었습니다.',
          'success',
        );
      }
    } catch (error) {
      toast.show(error instanceof Error ? error.message : t('login.fail'), 'error');
    } finally {
      setBusy(null);
    }
  };

  const browse = async () => {
    setBusy('guest');
    try {
      const user = await db.signInAsGuest();
      if (!user) throw new Error(t('login.browseFail'));
      onLogin(user);
      toast.show(tr('둘러보기 모드로 시작합니다. 언제든 로그인할 수 있어요.', 'Starting in guest mode. You can sign in anytime.'), 'success');
    } catch (error) {
      // ②-5: 익명 가입 한도(429)면 원인·대안을 알려 준다 — 같은 문구만 보여 주지 않는다.
      toast.show(
        isGuestRateLimitError(error) ? t('login.browseRateLimit') : error instanceof Error ? error.message : t('login.browseFail'),
        'error',
        { duration: isGuestRateLimitError(error) ? 7000 : 2600 },
      );
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="app-shell relative overflow-hidden">
      <div className="pointer-events-none absolute -left-24 -top-28 h-72 w-72 rounded-full bg-[#DCEBFF] blur-3xl" />
      <div className="pointer-events-none absolute -right-20 top-10 h-56 w-56 rounded-full bg-[#E8E4FF] blur-3xl" />

      <div className="safe-top relative flex flex-1 flex-col px-6">
        <div className="flex items-center justify-end pt-2">
          <LanguageSwitch />
        </div>
        <div className="flex flex-1 flex-col items-center justify-center pb-8 pt-4">
          <Logo size={84} className="animate-pop" />
          <h1 className="mt-5 text-[30px] font-extrabold tracking-tight text-ink">{t('app.name')}</h1>
          <p className="mt-2 text-center text-[15px] font-medium leading-relaxed text-ink-soft">
            {t('login.tagline')}
          </p>

          <div className="mt-7 flex flex-wrap justify-center gap-2">
            {[t('login.tag1'), t('login.tag2'), t('login.tag3')].map((tag) => (
              <span key={tag} className="rounded-full bg-white/80 px-3 py-1.5 text-[11.5px] font-semibold text-ink-soft shadow-sm ring-1 ring-[#E9EDF2]">
                <Check size={11} className="mr-1 inline text-brand" strokeWidth={3} />
                {tag}
              </span>
            ))}
          </div>

          {hadGuestSession && (
            <p
              role="note"
              data-testid="login-guest-backup-note"
              className="mt-5 max-w-[330px] rounded-xl bg-brand-50 px-2.5 py-1 text-center text-[12px] font-semibold leading-snug text-brand-700"
            >
              {/* v23.124 ② — GPT·Haiku: 옮기는 순서를 다른 안내(게스트 시트·마이 단계)와 같은 말로 맞춘다.
                  '백업 저장 → 로그인 → 마이에서 복원' 세 단계가 한 줄에 이어지고, 자동 이관은 아니다. */}
              {tr(
                '게스트 일정은 계정으로 안 넘어가요 — 백업 파일 저장 → 로그인 → 마이에서 복원',
                'Guest plans stay separate — save a backup file → sign in → restore in My',
              )}
            </p>
          )}

          <div className="mt-8 w-full max-w-[330px] space-y-2">
            <button
              type="button"
              disabled={busy !== null}
              onClick={browse}
              className="btn-primary disabled:opacity-50"
            >
              {busy === 'guest' ? t('login.browseLoading') : t('login.browse')}
              <ArrowRight size={16} />
            </button>
            <p className="pb-1 text-center text-[10.5px] font-medium text-ink-soft">
              {t('login.browseHint')}
            </p>

            <div className="flex items-center gap-2 pb-0.5">
              <span className="h-px flex-1 bg-[#E5E8EB]" />
              <span className="text-[10px] font-semibold text-ink-soft">{t('login.orAccount')}</span>
              <span className="h-px flex-1 bg-[#E5E8EB]" />
            </div>

            {PROVIDERS.map((p) => {
              const ready = providerReady(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={busy !== null}
                  onClick={() => signIn(p.id)}
                  /* 아직 열리지 않은 로그인(Apple)은 원색 대신 옅은 회색 — 누를 수 있는 버튼처럼 보이지 않게(v23.28). */
                  className={`flex w-full items-center justify-center gap-2 rounded-xl py-3 text-[14px] font-bold transition-transform active:scale-[0.985] disabled:opacity-50 ${
                    ready ? p.className : 'border border-[#E8EBEF] bg-[#F5F6F8] text-ink-soft'
                  }`}
                  data-provider-ready={ready ? 'true' : 'false'}
                >
                  {busy === p.id ? (
                    <span className="h-4 w-4 animate-spin motion-reduce:animate-none rounded-full border-2 border-current border-t-transparent" />
                  ) : (
                    // 미오픈 로그인도 아이콘이 보이게 — 흰 Apple 아이콘이 연회색 배경에 묻히던 문제(v23.29).
                    <span className={ready ? '' : 'opacity-75 grayscale'}>{p.icon}</span>
                  )}
                  {t(p.labelKey)}
                  {/*
                   * v23.47 ① — 카카오는 기존 게스트 일정을 이어받지 않는다(새 계정으로 시작).
                   * 마이 배너·저장 안내 시트가 그 말을 하지만, 로그인 버튼을 누르는 순간에는 보이지 않는다.
                   * 버튼 안에 짧은 라벨로 붙여 **누르기 전에** 한 번 더 알린다(3자 평가 공통 지적).
                   */}
                  {p.id === 'kakao' && ready && (
                    <span
                      className="rounded-full bg-[#191919]/10 px-1.5 py-0.5 text-[9px] font-bold text-[#191919]/75"
                      data-testid="login-kakao-newaccount"
                    >
                      {tr('새 계정으로 시작', 'new account')}
                    </span>
                  )}
                  {/* 9px 옅은 회색(2.01:1)은 사실상 읽히지 않았다 — AA(4.5:1)를 넘는 ink-soft 로(v23.31). */}
                  {!ready && (
                    <span className="rounded bg-white px-1.5 py-0.5 text-[9px] font-bold text-ink-soft ring-1 ring-[#E8EBEF]">{t('login.soon')}</span>
                  )}
                </button>
              );
            })}

            {/* 첫 화면 하단 안내문 — ink-faint 는 흰 배경에서 2.01:1 이라 거의 안 보였다(v23.31). */}
            <p className="pt-0.5 text-center text-[10px] leading-relaxed text-ink-soft">
              {dataMode === 'demo' ? t('login.demoNote') : socialReady ? t('login.liveNote') : t('login.liveNoteNoSocial')}
            </p>
          </div>

          {dataMode === 'demo' && (
            <div className="mt-4 flex items-center gap-1.5 rounded-full bg-[#EEF5FF] px-3 py-1.5 text-[11px] font-semibold text-brand-700">
              <Sparkles size={12} /> {t('login.demoBadge')}
            </div>
          )}
        </div>

        {/* safe-bottom 의 inset 이 pb-3 에 덮이지 않게 한 클래스로 계산한다(v23.30). */}
        <div className="relative pb-[calc(env(safe-area-inset-bottom,0px)+12px)] text-center">
          <p className="text-[11px] leading-relaxed text-ink-soft">
            {t('login.agreePrefix')}{' '}
            <button type="button" className="relative underline underline-offset-2 after:absolute after:inset-x-0 after:-inset-y-[9px] after:content-['']" onClick={() => setLegal('terms')}>
              {t('login.terms')}
            </button>
            {' '}{t('login.and')}{' '}
            <button type="button" className="relative underline underline-offset-2 after:absolute after:inset-x-0 after:-inset-y-[9px] after:content-['']" onClick={() => setLegal('privacy')}>
              {t('login.privacy')}
            </button>
            {t('login.agreeSuffix')}
          </p>
          <p className="mt-1 text-[10.5px] text-ink-mute">© 2026 MoaPlan</p>
        </div>
      </div>

      <LegalModal open={legal !== null} docId={legal ?? 'privacy'} onClose={() => setLegal(null)} />

      {/* 둘러보기: 서버에 게스트 계정을 만드는 동안(2~4초) 화면이 멈춘 것처럼 보이지 않게 전체 화면으로 알린다. */}
      {busy === 'guest' && (
        <div className="fixed inset-0 z-[1100] flex flex-col items-center justify-center bg-surface/95 px-8 backdrop-blur-sm" role="status" data-testid="guest-entering">
          <Logo size={64} className="animate-pulse" />
          <p className="mt-5 text-[15px] font-bold text-ink">{t('login.browseLoading')}</p>
          <p className="mt-1.5 text-center text-[12px] leading-relaxed text-ink-mute">
            {t('login.browseLoadingHint')}
          </p>
        </div>
      )}
    </div>
  );
}

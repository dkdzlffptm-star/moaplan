import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  AtSign,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  CreditCard,
  Crown,
  Database,
  Download,
  FileText,
  Globe2,
  Info,
  LifeBuoy,
  Mail,
  MessageCircleQuestion,
  Monitor,
  Moon,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sun,
  Trash2,
  Upload,
  UserRound,
  X,
} from 'lucide-react';
import { BottomNav } from './BottomNav';
import { GoogleGIcon } from './ui/GoogleGIcon';
import { KakaoBubbleIcon } from './ui/KakaoBubbleIcon';
import { kakaoLoginAvailable, startKakaoLogin } from '../lib/kakaoLogin';
import { LegalModal } from './LegalModal';
import { ProModal } from './ProModal';
import { Modal } from './ui/Modal';
import { ProfileSetupModal } from './ProfileSetupModal';
import { GuestSaveSheet } from './GuestSaveSheet';
import { useToast } from './ui/Toast';
import { db, dataMode, modeLabel } from '../services/db';
import { getProInfo, setPro, usePro } from '../lib/pro';
import { backupFileFingerprint, validateBackupFile, type BackupData } from '../lib/backup';
import { classifyRestoreFailure, type RestoreFailureCode } from '../lib/backupRestoreError';
import { restoreBackupData } from '../lib/backupRestore';
import { exportBackupFile } from '../lib/backupExport';
import { clearLinkIntent, markLinkIntent } from '../lib/authErrors';
import { APP_VERSION_LABEL } from '../lib/version';
import { glueToastDots, glueToastWords } from '../lib/toastText';
/* v23.59 ③ — 백업을 마친 때를 기기에 남긴다(홈 게스트 한 줄·저장 시트가 '마지막 백업'을 사실대로 말한다). */
import {
  BACKUP_RECOMMEND_AT,
  clearRestoreComplete,
  findRestoreHistory,
  formatLastBackupBadge,
  formatRestoreDay,
  markRestoreComplete,
  markRestoreHistory,
  readBackupCount,
  readLastBackupAt,
  readRestoreComplete,
  type RestoreCompleteNotice,
} from '../lib/backupMemory';
import { clearOfflinePacksForUser } from '../lib/offlinePack';
import { clearGuestImportHint, readGuestImportHint, readRestorePromptSeen, clearRestorePromptSeen, shouldOfferGuestImport } from '../lib/guestImport';
import { formatShort, localISODate } from '../lib/date';
import { getThemeMode, setThemeMode, type ThemeMode } from '../lib/theme';
import { copyText } from '../lib/format';
import { isStarterPlan } from '../lib/starter';
import { canPromptInstall, isStandalone, platform, promptInstall, subscribeInstall } from '../lib/pwa';
import { t, setLang, useLang, getLang, useTranslate, type Lang } from '../lib/i18n';
import type { AppUser } from '../types';

const PROVIDER_LABEL: Record<AppUser['provider'], { ko: string; en: string }> = {
  google: { ko: 'Google 로그인', en: 'Signed in with Google' },
  kakao: { ko: '카카오 로그인', en: 'Signed in with Kakao' },
  apple: { ko: 'Apple 로그인', en: 'Signed in with Apple' },
  guest: { ko: '게스트 (둘러보기)', en: 'Guest (tour mode)' },
};

export function SettingsScreen({
  user,
  onBack,
  onSignedOut,
  onProfileUpdated,
}: {
  user: AppUser;
  onBack: () => void;
  onSignedOut: () => void;
  onProfileUpdated?: (user: AppUser) => void;
}) {
  const toast = useToast();
  const tr = useTranslate();
  const pro = usePro();
  useLang();
  const [profileOpen, setProfileOpen] = useState(false);
  const [legal, setLegal] = useState<'privacy' | 'terms' | null>(null);
  const [proOpen, setProOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  /** v23.136 ③ — 게스트가 로그아웃을 누른 순간(데이터를 잃을 수 있는 전환 시점)에만 띄우는 확인 모달. */
  const [logoutGuardOpen, setLogoutGuardOpen] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);
  const [agreed, setAgreed] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  /**
   * v23.159 ① — 06a 통계도 **내 일정만** 센다(디자인·UI 개편 27탄 · Gemini·GPT·Haiku).
   * 예산에는 예시(샘플) 일정 2~3건과 그 장소가 내 일정·모은 장소에 합산돼 '내 일정 3개 · 모은 장소 10곳'처럼 보였다.
   * ownPlans/ownItems = 내 일정 기준(카드 표시) · plans/items = 예시 포함 전체(탈퇴 안내 — 실제로 지워지는 양).
   */
  const [stats, setStats] = useState<{ plans: number; items: number; ownPlans: number; ownItems: number; samplePlans: number; sampleItems: number }>({
    plans: 0, items: 0, ownPlans: 0, ownItems: 0, samplePlans: 0, sampleItems: 0,
  });
  const [faqOpen, setFaqOpen] = useState(false);
  const [businessOpen, setBusinessOpen] = useState(false);
  const backupRef = useRef<HTMLInputElement | null>(null);
  /** 백업 만들기·복원 중 — 버튼을 다시 눌러 중복 실행하지 않게 */
  const [backupBusy, setBackupBusy] = useState<'export' | 'restore' | null>(null);
  /**
   * v23.91 ④ — 복원 전 미리보기. 파일을 고르면 바로 덮어쓰지 않고,
   * 그 파일에 든 양(일정 N건 · 장소 N곳 …)과 저장 날짜(exported_at)를 먼저 보여 주고 확인받는다.
   * "복원해도 지금 일정은 그대로 남아요"를 확인 버튼 옆에서 한 번 더 말한다.
   * v23.206 ② — 다른 계정 파일도 이 미리보기를 거친다(other) · 같은 파일을 다시 고르면
   * 전에 복원한 날(duplicateAt)을 노란 줄로 알린다(토요 컨설팅 Q5).
   */
  const [restorePreview, setRestorePreview] = useState<{
    entries: [string, string][];
    data?: BackupData;
    exportedAt: string | null;
    plans: number | null;
    items: number | null;
    boards: number;
    savedPlaces: number;
    entryCount: number;
    /* v23.93 ⑧ — 복원될 일정 제목(최대 3개 + 초과 시 '+ N건')으로 올바른 백업인지 눈으로 확인한다. */
    planTitles: string[];
    /** 파일 원문 지문 — 복원을 마치면 복원 이력(backupMemory)에 남긴다. */
    fingerprint?: string;
    /** 같은 지문으로 전에 복원한 시각(ms) — 있으면 중복 경고. */
    duplicateAt?: number | null;
    /** 다른 계정에서 만든 백업 — 출처 계정을 미리보기 안 노란 줄로 알린다. */
    other?: { name: string; handle: string };
  } | null>(null);
  /**
   * v23.206 ③ — 백업 파일 복원이 멈춘 **원인**을 담아 백업 카드 직상단 인라인 경고(me-restore-error)로 보여 준다.
   * 예전에는 어떤 실패든 `me.restoreInvalid` 한 문장 토스트여서 "내 파일이 깨진 건지 · 다른 파일인지 · 앱이 오래된 건지"를
   * 알 수 없었다. 이제는 원인별 제목·안내 + "아무것도 바뀌지 않았어요" 안전 복귀 문장을 함께 보여 준다.
   */
  const [restoreError, setRestoreError] = useState<{ code: RestoreFailureCode; fileName: string; at: number } | null>(null);
  const restoreErrorRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!restoreError) return;
    restoreErrorRef.current?.scrollIntoView({ block: 'center' });
  }, [restoreError]);
  const [theme, setTheme] = useState<ThemeMode>(getThemeMode);
  /**
   * v23.47 ① — 게스트 배너는 **기본 1줄**(제목 + '자세히')로 접어 두고, 누르면 본문·버튼이 펼쳐진다.
   * 3자 평가 공통 지적: 마이 상단 배너가 154px 를 차지해 그 아래 '내 정보'가 첫 화면에서 밀렸다.
   */
  const [guestWarnOpen, setGuestWarnOpen] = useState(false);
  /** 백업·저장소·버전은 '고급' 안으로 접어 둔다. */
  const [advancedOpen, setAdvancedOpen] = useState(false);
  /** 폰 홈 화면에 앱처럼 추가 — 안내 시트와 설치 가능 여부 */
  const [installOpen, setInstallOpen] = useState(false);
  const [installable, setInstallable] = useState(false);
  /**
   * v23.69 ② — 백업 복원이 끝났다는 사실을 새로 고친 뒤에도 이어 보여 준다(GPT 2순위: '복원 완료 여부 확인').
   * 복원 성공 때 기기에 남긴 요약을 읽어 마이 맨 위에 한 번 보여 주고, '확인'을 누르면 지운다.
   */
  const [restoreNotice, setRestoreNotice] = useState<RestoreCompleteNotice | null>(() => readRestoreComplete());
  const standalone = isStandalone();
  /*
   * v23.102 ③ — 게스트로 쓰다 다른 계정으로 로그인하면 그 일정은 이 계정에 없다(자동 이관은 보류).
   * 홈에는 가져오기 카드가 있지만 마이는 백업 파일이 있을 때만 한 줄을 보여 줬다 — 전환 사실이
   * 기기에 남아 있는 동안에는 백업 유무와 상관없이 한 줄로 복원 경로를 알려 준다(복원 완료 배너가 뜼면 숨김).
   */
  const loginRestoreHint = shouldOfferGuestImport(user, !user.is_guest ? readGuestImportHint() : null);
  /*
   * v23.109 ④ — 06b 백업 안내 노출 조건 정리(Gemini Pro: 마이 백업·복원 카드와 게스트 저장 시트의 백업 안내 중복).
   * 게스트 → 계정 전환 사실이 남아 있는 동안(홈 가져오기 안내 또는 로그인 직후 1회 복원 안내 시트를 본 기록):
   *   · 이 기기에 백업 기록(readLastBackupAt)이 있으면 → 3단계 체크리스트(① 백업 저장 ✓ · ② 로그인 ✓ · ③ 복원 남음).
   *   · 백업 기록이 없으면 → 조건부 한 줄('게스트 때 백업해 두었다면 …'). 이미 로그인한 뒤라 ①을 다시 할 수 없는 상태에
   *     체크리스트를 보여 주지 않는다.
   * 전환 사실이 없는 일반 계정에는 두 안내 모두 보이지 않는다(전에는 백업만 있으면 '게스트 때…' 줄이 늘 떠 있었다).
   */
  const guestTransition = loginRestoreHint || readRestorePromptSeen();
  /* v23.206 ② — 마지막 백업 시각을 상태로 들고, 백업 성공 직후 그 자리에서 다시 읽어 카드 제목 옆 배지를 갱신한다
     (모달이 배경 토스트를 닫아도 성공 사실이 카드에 남는다 — `me-last-backup`). */
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(() => readLastBackupAt());
  const lastBackupBadge = formatLastBackupBadge(lastBackupAt, new Date(), getLang() === 'en' ? 'en' : 'ko');
  /**
   * v23.206 ① — 06a 백업 성공 알림을 헤더·경고 배너·'보관/지우기' 요약·카드/버튼을 모두 덮지 않는
   * **인라인 알림 띠(me-backup-notice)** 로 보여 준다(백업·복원 카드 직상단 · 흐름 안 · 겹침 0).
   * 보관함의 인라인 저장 알림(stash-save-notice)과 같은 방식 — × 닫기 · 5200ms 자동 숨김 · 새 백업이면 문구 갱신.
   */
  /* v23.206 ① — 띠에 백업 시각(HH:MM:SS)과 재백업 횟수(count ≥ 2 → '2회' 알약)를 함께 담아
     정지 캡처에서도 첫 백업(ev3)과 다시 백업(ev4)이 구분되게 한다(2줄 48px 유지). */
  const [backupNotice, setBackupNotice] = useState<{ id: number; text: string; count: number; at: string } | null>(null);
  const backupSeqRef = useRef(0);
  const backupNoticeTimer = useRef<number | null>(null);
  const dismissBackupNotice = () => {
    if (backupNoticeTimer.current) window.clearTimeout(backupNoticeTimer.current);
    backupNoticeTimer.current = null;
    setBackupNotice(null);
  };
  const showBackupNotice = (text: string) => {
    if (backupNoticeTimer.current) window.clearTimeout(backupNoticeTimer.current);
    /* '일정 3개'·'장소 10곳'·'보관함 1개' 의 수와 단위가 다른 줄로 갈라지지 않게 nbsp 로 묶는다(360 '보관함 / 3개를' 방지). */
    const glued = text.replace(/(일정|장소|보관함) (\d+)/g, '$1\u00A0$2');
    /* v23.206 ① — 'N회' 알약은 **이 기기에서 백업한 총 횟수**(readBackupCount · 백업 직후라 이미 +1)를 쓴다.
       세션 번호만 쓰면 '2회' 알약 옆에 '3회째 백업' 권유가 붙는 어긋남이 생긴다(라이브 실측).
       저장소를 못 쓰는 환경(readBackupCount 0)에서는 세션 번호로 대체한다. */
    const stored = readBackupCount();
    const count = stored > 0 ? stored : (backupSeqRef.current += 1);
    const at = new Date().toTimeString().slice(0, 8);
    setBackupNotice({ id: Date.now(), text: glued, count, at });
    backupNoticeTimer.current = window.setTimeout(() => setBackupNotice(null), 5200);
  };
  useEffect(() => () => { if (backupNoticeTimer.current) window.clearTimeout(backupNoticeTimer.current); }, []);
  /*
   * v23.125 ① — 마이 백업·복원 카드 첫 줄에 3단계 순서를 **상시** 노출한다(Gemini: 백업 기록 유무와 무관하게
   * 카드 본문에 '백업 저장 → 로그인 → 복원' 순서가 보이지 않았다). 아래 조건부 두 안내(한 줄 힌트 · 3단계
   * 체크리스트)가 보이는 순간에는 같은 말을 겹치지 않게 이 줄만 접는다.
   */
  const restoreGuideVisible = !user.is_guest && !restoreNotice && ((loginRestoreHint && !lastBackupAt) || (guestTransition && Boolean(lastBackupAt)));
  const backupGuestLine = !restoreGuideVisible;
  /*
   * v23.147 ① (Gemini) — 게스트가 아직 백업 파일을 받지 않은 상태(게스트 · 백업 전)에는 해야 할 일이
   * '백업 파일 저장'인데도 주 강조(브랜드 채움)가 '복원'에 걸려 있었다. 게스트 · 백업 전에는 저장 버튼을
   * 주 강조로, 백업 파일을 받은 뒤나 로그인 계정에서는 복원 버튼을 주 강조로 둔다.
   * v23.153 ③ (Gemini·Haiku) — 게스트가 백업 파일을 받은 뒤에도 복원에 주 강조가 가던 역전을 고친다.
   * 게스트의 순서는 ① 백업 저장 → ② 로그인 → ③ 복원 이므로, **게스트인 동안은 백업 파일을 받았든 말았든**
   * 1단계 '백업 파일 저장'이 주 버튼이다(로그인 전 게스트에게 3단계 복원이 주 버튼처럼 보이지 않는다).
   * 로그인 계정(게스트 이전 포함)에서만 '백업 파일에서 복원'이 주 버튼이다 — data-backup-primary=save|restore.
   */
  const backupSavePrimary = user.is_guest;

  useEffect(() => {
    setInstallable(canPromptInstall());
    const off = subscribeInstall(() => setInstallable(canPromptInstall()));
    return off;
  }, []);
  /**
   * v23.47 ① — 홈의 저장·백업 안내 시트에서 '백업 파일로 저장하러 가기'로 들어오면
   * **고급을 펼친 채** 마이가 열린다(sessionStorage 신호는 한 번만 쓴다).
   */
  useEffect(() => {
    try {
      if (sessionStorage.getItem('moaplan.me.openAdvanced') === '1') {
        sessionStorage.removeItem('moaplan.me.openAdvanced');
        setAdvancedOpen(true);
      }
    } catch {
      /* 저장소를 못 쓰면 기본(접힘) 그대로 */
    }
  }, []);
  /**
   * v23.54 ② — 홈의 '게스트 일정 가져오기'로 들어오면 고급을 펼친 뒤
   * '백업 파일에서 복원' 줄을 화면 가운데로 당겨 준다(어디를 눌러야 하는지 찾지 않게).
   * v23.145 ② — 한 탭 더 줄인다: 들어오자마자(방금 탭한 활성 상태가 살아 있는 동안) 숨은 파일 입력을 열어
   * 파일 선택 창이 바로 뜨게 한다. 브라우저가 막으면(iOS Safari 등) 아무 일도 없고, 잠깐 강조된
   * '백업 파일에서 복원' 버튼(data-restore-focus="1")을 누르면 창이 열린다.
   */
  const [restoreFocus, setRestoreFocus] = useState(false);
  useEffect(() => {
    let focusRestore = false;
    try {
      focusRestore = sessionStorage.getItem('moaplan.me.focusRestore') === '1';
      if (focusRestore) sessionStorage.removeItem('moaplan.me.focusRestore');
    } catch {
      focusRestore = false;
    }
    if (!focusRestore) return;
    setRestoreFocus(true);
    const timer = window.setTimeout(() => {
      document.querySelector('[data-testid="me-restore-file"]')?.scrollIntoView({ block: 'center' });
      backupRef.current?.click();
    }, 350);
    const clear = window.setTimeout(() => setRestoreFocus(false), 4000);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(clear);
    };
  }, []);
  const [linking, setLinking] = useState(false);
  /** v23.50 ③ — 마이에서 저장·백업 안내 시트를 다시 여는 상태(자동 1회 유도를 놓친 게스트용). */
  const [saveInfoOpen, setSaveInfoOpen] = useState(false);
  const proInfo = getProInfo();

  const linkGoogle = async () => {
    setLinking(true);
    /* v23.206 ① — 로그인해 돌아왔을 때 성공/취소/충돌을 토스트로 알릴 수 있게 60초 표식을 남긴다. */
    markLinkIntent('google');
    try {
      await db.linkGoogle?.();
      // OAuth 로 이동하면 페이지가 새로 뜨고, 돌아왔을 때 provider 가 google 로 바뀐다.
      toast.show(tr('Google 계정으로 이동해 연결을 마쳐 주세요.', 'Continue on Google to finish linking.'), 'success');
    } catch (error) {
      clearLinkIntent();
      toast.show(
        error instanceof Error && /manual linking|disabled/i.test(error.message)
          ? tr('지금은 Google 연결 설정이 꺼져 있어요. 로그아웃 화면에서 Google 로그인을 이용해 주세요.', 'Google linking is not enabled yet. Please use Google sign-in from the login screen.')
          : tr('Google 연결을 시작하지 못했어요. 잠시 후 다시 시도해 주세요.', "Couldn't start Google linking. Please try again."),
        'error',
      );
    } finally {
      setLinking(false);
    }
  };

  /**
   * v23.156 ① — 06a 백업 카드 2단계 카카오 로그인(GuestSaveSheet 와 같은 startKakaoLogin).
   * VITE_KAKAO_REST_API_KEY · Supabase 설정이 실제로 있을 때만(kakaoLoginAvailable) 버튼이 보인다.
   * 카카오는 게스트 일정을 승계하지 않고 새 계정으로 시작한다 — 라벨에 그 사실을 적는다(자동 이관 보류 유지).
   */
  const signInKakao = () => {
    setLinking(true);
    try {
      startKakaoLogin();
    } catch (error) {
      toast.show(
        error instanceof Error ? error.message : tr('카카오 로그인을 시작하지 못했어요.', "Couldn't start Kakao sign-in."),
        'error',
      );
      setLinking(false);
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const plans = await db.listPlans();
        const counts = await Promise.all(plans.map(async (p) => (await db.listItems(p.id)).length));
        const totals = { plans: plans.length, items: counts.reduce((a, b) => a + b, 0), ownPlans: 0, ownItems: 0, samplePlans: 0, sampleItems: 0 };
        plans.forEach((p, i) => {
          if (isStarterPlan(p)) {
            totals.samplePlans += 1;
            totals.sampleItems += counts[i] ?? 0;
          } else {
            totals.ownPlans += 1;
            totals.ownItems += counts[i] ?? 0;
          }
        });
        setStats(totals);
      } catch {
        /* 통계는 없어도 화면은 동작 */
      }
    })();
  }, []);

  const openDelete = () => {
    setStep(1);
    setAgreed(false);
    setConfirmText('');
    setDeleteOpen(true);
  };

  const doDelete = async () => {
    setDeleting(true);
    try {
      await db.deleteAccount();
      // 숙소 비번·예약번호가 담긴 오프라인 사본도 이 기기에서 함께 지운다.
      clearOfflinePacksForUser(user.id);
      // v23.54 — 게스트 uid 안내 기록도 지운다(탈퇴 뒤 새 계정으로 로그인했을 때 '게스트 일정 가져오기'가 뜨지 않게).
      clearGuestImportHint();
      setDeleteOpen(false);
      toast.show(tr('계정과 모든 데이터를 삭제했어요.', 'Your account and all data were deleted.'), 'success');
      onSignedOut();
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '탈퇴 처리에 실패했어요.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const doLogout = async () => {
    try {
      await db.signOut();
      toast.show(tr('로그아웃했어요.', 'Signed out.'));
      onSignedOut();
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '로그아웃에 실패했어요.', 'error');
    }
  };

  /**
   * v23.136 ③ — 디자인·UI 개편 4탄: 게스트 백업 안내를 **행동 시점**에 연결한다.
   *
   * 마이의 한 줄 안내(me-guest-logout-note)는 읽지 않고 지나치기 쉽고, 게스트가 '로그아웃'을 누르는
   * 순간 이 익명 계정은 다시 열 수 없어 일정을 잃게 된다. 그래서 **게스트 + 내 일정 있음 + 아직 백업 파일을
   * 한 번도 받지 않음**일 때만 확인 모달(guest-logout-guard)을 띄워 그 자리에서 [백업 파일 저장]을
   * 고를 수 있게 한다. 이미 백업을 받았거나 계정 사용자면 전과 같이 바로 로그아웃한다(반복 방해 0).
   */
  const logout = async () => {
    if (user.is_guest && stats.ownPlans > 0 && !readLastBackupAt()) {
      setLogoutGuardOpen(true);
      return;
    }
    await doLogout();
  };

  /**
   * 일정·장소·참여자·지출·보관함·내 장소를 JSON 한 파일로 내려받는다(v23.20 ①-2).
   *
   * 예전에는 localStorage 의 `moaplan.*` 키만 담았다. 서버 모드에서는 일정이 Supabase에 있어
   * 파일에 일정이 **하나도** 들어가지 않았고, `version` 도 '0.8.9' 로 굳어 있었다.
   * 이제 서버에서 읽은 실제 데이터를 `data` 에 담고, 기기 설정 문자열은 `items` 에 함께 둔다.
   */
  const exportBackup = async () => {
    if (backupBusy) return;
    setBackupBusy('export');
    try {
      /* v23.77 ③ — 파일을 만드는 일은 lib/backupExport 한 곳이 한다(게스트 저장 시트의 1단계 버튼과 같은 함수). */
      const result = await exportBackupFile(user);
      /* v23.206 ② — 백업 성공 사실을 카드 배지에 즉시 반영(모달이 토스트를 닫아도 남는다). */
      setLastBackupAt(readLastBackupAt());
      /* v23.64 ⑤ — 세 번째 백업을 받은 게스트에게만 '계정으로 옮겨 두기'를 권한다. */
      const backupCount = readBackupCount();
      /* v23.206 ① — 권유를 긴 문장으로 덧붙이면 띠가 4줄(72→89px)로 불어났다. 3회째 게스트는 둘째 줄 경고 자리에
         **짧은 한 줄 권유**를 넣어 띠를 2줄(48px) 그대로 유지한다(숙소 비번 경고는 1·2회 백업에서 이미 보여 줬다). */
      const isThirdGuestBackup = backupCount === BACKUP_RECOMMEND_AT && user.is_guest;
      /*
       * v23.206 ① — 상단 토스트(화면 맨 위 5.2초)는 헤더를 덮었고 하단 토스트는 카드·버튼을 덮었다.
       * 백업 완료 알림은 인라인 띠(me-backup-notice · 06a 카드 직상단)로 바꿔 흐름 안에서 보여 준다.
       * v23.206 ② — 카드 숫자(내 일정만)와 대조되도록 백업에 예시 일정이 들어 있으면 '(예시 포함)'을 붙인다.
       */
      /* v23.206 ① — 3줄(72px) 띠를 2줄(≤52px)로 압축한다. 1줄: 백업 수 요약(간결형) · 2줄: 민감정보 경고.
         '
' 로 나눈 두 줄을 각각 block span 으로 그려 390·360 모두 정확히 2줄이 되게 한다. */
      const summaryLine = tr(
        `일정 ${result.plans}개${result.samples > 0 ? '(예시 포함)' : ''} · 장소 ${result.items}곳 · 보관함 ${result.boards}개 백업됨`,
        `Backed up ${result.plans} plans${result.samples > 0 ? ' (incl. samples)' : ''} · ${result.items} places · ${result.boards} boards`,
      );
      const warnLine = tr('숙소 비번·예약번호 포함 — 남에게 보내지 마세요', "Contains door codes and booking numbers — don't share");
      const thirdLine = tr('3회째 백업 — 계정 연결하면 어디서든 이어져요', 'Backup #3 — link an account and keep going anywhere');
      setRestoreError(null);
      showBackupNotice(`${summaryLine}\n${isThirdGuestBackup ? thirdLine : warnLine}`);
    } catch (error) {
      toast.show(
        error instanceof Error
          ? error.message
          : tr('백업 파일을 만들지 못했어요.', "Couldn't create the backup file."),
        'error',
      );
    } finally {
      setBackupBusy(null);
    }
  };

  /**
   * 백업 JSON 복원.
   * 다른 앱 파일이나 깨진 파일로 기존 데이터를 덮어써 앱이 하얗게 죽는 일이 없도록,
   * **쓰기 전에 전부 검사**하고 하나라도 이상하면 아무것도 바꾸지 않는다.
   */
  /** 검사를 마친 백업을 실제로 되살린다. 서버 데이터는 '새 일정'으로 만들고, 옛 백업은 저장소 값을 쓴다. */
  const applyRestore = async (entries: [string, string][], data?: BackupData, fingerprint?: string | null) => {
    if (backupBusy) return;
    setBackupBusy('restore');
    try {
      const dataHasContent = Boolean(
        data &&
          ((data.plans?.length ?? 0) > 0 || (data.boards?.length ?? 0) > 0 || (data.saved_places?.length ?? 0) > 0),
      );
      if (data && dataHasContent) {
        const summary = await restoreBackupData(data);
        const parts = [
          summary.plans > 0 ? tr(`일정 ${summary.plans}개`, `${summary.plans} plans`) : '',
          summary.items > 0 ? tr(`장소 ${summary.items}곳`, `${summary.items} places`) : '',
          summary.expenses > 0 ? tr(`지출 ${summary.expenses}건`, `${summary.expenses} expenses`) : '',
          summary.boards > 0 ? tr(`보관함 ${summary.boards}개`, `${summary.boards} boards`) : '',
          summary.mergedStashes > 0
            ? tr(
                `보관함 ${summary.boardsMerged}개에 장소 ${summary.mergedStashes}곳 추가`,
                `${summary.mergedStashes} place(s) added to ${summary.boardsMerged} existing board(s)`,
              )
            : '',
          summary.places > 0 ? tr(`내 장소 ${summary.places}곳`, `${summary.places} saved places`) : '',
        ].filter(Boolean);
        /* v23.206 ① — 같은 이름 보관함에 합쳤을 때 이미 있던 장소를 건너뛴 수 있다 — 그 사실도 함께 알린다. */
        const skippedNote =
          summary.stashesSkipped > 0
            ? tr(
                `이미 있던 보관함 장소 ${summary.stashesSkipped}곳은 건너뜀`,
                `skipped ${summary.stashesSkipped} place(s) already in the board`,
              )
            : '';
        if (parts.length === 0 && summary.failed.length === 0) {
          if (summary.boardsMerged > 0 || summary.stashesSkipped > 0) {
            /* v23.206 ① — 보관함만 있고 장소가 모두 이미 있던 경우: 새로 만든 것은 없지만 오류가 아니다. */
            if (fingerprint) markRestoreHistory(fingerprint, 0);
            toast.show(
              tr(
                `이미 있던 보관함은 그대로 뒀어요${skippedNote ? ' — ' + skippedNote : ''}.`,
                `Kept existing boards as they are${skippedNote ? ' — ' + skippedNote : ''}.`,
              ),
              'success',
            );
            return;
          }
          toast.show(tr('백업에 복원할 일정이 없어요.', 'This backup has nothing to restore.'), 'error');
          return;
        }
        /* v23.206 ② — 이 파일(지문)로 복원했다는 사실을 기기에 남긴다 — 같은 파일을 다시 고르면 미리보기에서 경고. */
        if (parts.length > 0) markRestoreHistory(fingerprint, summary.plans);
        if (summary.failed.length > 0) {
          toast.show(
            tr(
              `${parts.join(' · ') || '일부'} 복원했어요. ${summary.failed.length}개는 복원하지 못했어요: ${summary.failed.slice(0, 3).join(', ')}`,
              `Restored ${parts.join(' · ') || 'some items'}. ${summary.failed.length} could not be restored: ${summary.failed.slice(0, 3).join(', ')}`,
            ),
            'error',
            { duration: 7000 },
          );
        } else {
          /* v23.69 ② — 복원 성공을 기기에 남겨, 새로 고침 뒤 마이 맨 위 배너로 이어 보여 준다.
             v23.73 ③ — 복원된 일정 개수(summary.plans)도 함께 남긴다.
             v23.120 ④ — 복원된 일정 제목(최대 3개)도 함께 남겨, 배너에서 '내가 옮긴 그 일정'을 눈으로 확인하게 한다. */
          const restoredTitles = (data.plans ?? []).map((b) => b.plan?.title ?? '').filter((t) => t.trim().length > 0);
          markRestoreComplete(parts.join(' · '), summary.plans, restoredTitles);
          /* v23.109 ④ — 복원을 마쳤으면 전환(게스트→계정) 안내 기록도 거둔다. 복원 완료 배너를 닫은 뒤
             백업·복원 카드에 '게스트 때 백업해 두었다면…' 안내가 다시 떠오르지 않게 한다. */
          if (!user.is_guest) {
            clearGuestImportHint();
            clearRestorePromptSeen();
          }
          toast.show(
            tr(
              `${parts.join(' · ')}을(를) 새 일정으로 복원했어요${user.is_guest ? '' : ' — 이제 계정에 남아요'}.${skippedNote ? ' ' + skippedNote + '.' : ''}`,
              `Restored ${parts.join(' · ')} as new plans${user.is_guest ? '' : ' — now saved in your account'}.${skippedNote ? ' ' + skippedNote + '.' : ''}`,
            ),
            'success',
            { duration: 5200 },
          );
        }
        window.setTimeout(() => window.location.reload(), 1400);
        return;
      }

      // 0.8.19 이전 백업(기기 저장소 문자열만) — 데모 기기에서만 그대로 되살릴 수 있다.
      if (entries.length === 0) {
        toast.show(tr('백업에 복원할 일정이 없어요.', 'This backup has nothing to restore.'), 'error');
        return;
      }
      if (dataMode === 'supabase') {
        toast.show(
          tr(
            '예전 백업이라 서버 일정이 들어 있지 않아요. 지금 버전에서 백업 파일을 다시 받아 주세요.',
            'This older backup has no server plans. Please save a fresh backup with the current version.',
          ),
          'error',
          { duration: 6000 },
        );
        return;
      }
      const previous = new Map<string, string | null>();
      try {
        entries.forEach(([key]) => previous.set(key, localStorage.getItem(key)));
        entries.forEach(([key, value]) => localStorage.setItem(key, value));
        markRestoreComplete(`${entries.length}개 항목`);
        markRestoreHistory(fingerprint, 0);
        if (!user.is_guest) {
          clearGuestImportHint();
          clearRestorePromptSeen();
        }
        toast.show(t('me.restored', { n: entries.length }), 'success');
        window.setTimeout(() => window.location.reload(), 700);
      } catch {
        // 기존 값은 되돌릴 수 있게 잠시 들고 있는다.
        previous.forEach((value, key) => {
          try {
            if (value === null) localStorage.removeItem(key);
            else localStorage.setItem(key, value);
          } catch {
            /* 되돌리기 실패는 무시 */
          }
        });
        toast.show(t('me.restoreFailed'), 'error');
      }
    } catch (error) {
      toast.show(
        error instanceof Error ? error.message : t('me.restoreInvalid'),
        'error',
      );
    } finally {
      setBackupBusy(null);
    }
  };

  const restoreBackup = async (file?: File) => {
    if (!file) return;
    let entries: [string, string][] = [];
    let data: BackupData | undefined;
    let fileUser: { id?: string; name?: string; handle?: string } | null = null;
    let exportedAt: string | null = null;
    let fingerprint: string | null = null;
    let duplicateAt: number | null = null;
    let other: { name: string; handle: string } | undefined;
    let parsedJson: unknown;
    setRestoreError(null);
    try {
      const rawText = await file.text();
      const parsed = JSON.parse(rawText) as unknown;
      parsedJson = parsed;
      /* v23.206 ② — 같은 파일(지문)을 전에 복원했으면 미리보기에서 경고한다. */
      fingerprint = await backupFileFingerprint(rawText);
      duplicateAt = findRestoreHistory(fingerprint)?.at ?? null;
      // 일정의 날짜·항목까지 검사한다 — 깨진 파일로 복원하면 화면이 죽을 수 있다(v23.7).
      const checked = validateBackupFile(parsed);
      if (!checked.ok) throw new Error(checked.error ?? 'invalid');
      entries = checked.entries;
      data = checked.data;
      /* v23.91 ④ — 파일을 저장한 날(exported_at)을 ISO 날짜로 뽑아 미리보기에 보여 준다. */
      const rawExported = (parsed as { exported_at?: unknown }).exported_at;
      if (typeof rawExported === 'string') {
        /* 날짜만 적힌 파일(YYYY-MM-DD)은 시간대 변환 없이 그대로 쓴다 — UTC 로 읽어 하루 전으로 밀리는 것 방지. */
        if (/^\d{4}-\d{2}-\d{2}$/.test(rawExported)) exportedAt = rawExported;
        else {
          const dt = new Date(rawExported);
          if (!Number.isNaN(dt.getTime())) exportedAt = localISODate(dt);
        }
      }
      // 새 형식은 백업을 만든 계정을 함께 적는다 — 다른 사람 파일이면 한 번 확인한다.
      const parsedUser = (parsed as { user?: { id?: unknown; name?: unknown; handle?: unknown } }).user;
      if (parsedUser && typeof parsedUser.id === 'string') {
        fileUser = {
          id: parsedUser.id,
          name: typeof parsedUser.name === 'string' ? parsedUser.name : '',
          handle: typeof parsedUser.handle === 'string' ? parsedUser.handle : '',
        };
      }
      if (!fileUser) {
        const raw = entries.find(([key]) => key === 'moaplan.demo.session.v1')?.[1];
        fileUser = raw ? (JSON.parse(raw) as { id?: string; name?: string; handle?: string }) : null;
      }
    } catch (error) {
      /* v23.206 ③ — 원인별 안내(깨진 JSON · 다른 앱 파일 · 새 버전 백업 · 손상 · 빈 파일 · 읽기 실패).
         파일을 읽지 못했어도 기존 일정·백업 기록은 하나도 바뀌지 않는다. */
      setRestoreError({ code: classifyRestoreFailure(error, parsedJson), fileName: file.name || '', at: Date.now() });
      return;
    }
    /* v23.206 ② — 토요 컨설팅 Q5: 다른 계정 파일도 같은 미리보기(restore-preview)를 거친다.
       예전에는 restore-other-backup 단독 모달에서 이름·@핸들만 보여 주고 양·저장 날짜·제목은 건너뛰었다. */
    if (fileUser?.id && fileUser.id !== user.id) {
      other = {
        name: fileUser.name?.trim() || tr('다른 사용자', 'Another user'),
        handle: fileUser.handle?.trim() || '',
      };
    }
    /* v23.91 ④ — 확인 전 미리보기. 저장 날짜·들어 있는 양을 먼저 보여 주고 '복원하기'를 눌러야 진행한다. */
    setRestorePreview({
      entries,
      data,
      exportedAt,
      plans: data ? data.plans.length : null,
      items: data ? data.plans.reduce((n, bundle) => n + (bundle.items?.length ?? 0), 0) : null,
      boards: data?.boards?.length ?? 0,
      savedPlaces: data?.saved_places?.length ?? 0,
      entryCount: entries.length,
      planTitles: data
        ? data.plans.map((bundle) => (typeof bundle.plan?.title === 'string' ? bundle.plan.title.trim() : ''))
        : [],
      ...(fingerprint ? { fingerprint } : {}),
      ...(duplicateAt ? { duplicateAt } : {}),
      ...(other ? { other } : {}),
    });
  };

  /*
   * v23.193 ② — Gemini 중간 지적: 복원 불릿 3개가 Google [1탭] 아래(카드 바닥)에 있어 '[3 백업 파일에서 복원]'과
   * 의미가 어긋났고, 카드 bottom(781)이 탭바(777)와 4px 밀착했다. 불릿을 [3 백업 파일에서 복원] 버튼 **직하**
   * (Google 트랙 구분선 위)로 옮기고 여백을 압축한다(mt-1.5 · pt-1). 게스트·로그인 계정이 같은 요소를 쓴다.
   */
  const backupTrialHint = (
    <ul
      className="me-backup-trial-hint mt-1.5 list-disc space-y-0 break-keep border-t border-[#EEF1F5] pt-0.5 pl-4 text-[12px] leading-[16px] text-ink-soft marker:text-ink-faint max-[380px]:pt-0"
      data-testid="me-backup-trial-hint"
    >
      <li>{tr('복원 전에 저장한 파일로 바로 시험해 볼 수 있어요', 'Try restore right away with a file you saved')}</li>
      <li>{tr('복원해도 지금 일정은 그대로 남아요', 'Your current plans stay as they are')}</li>
      <li>{tr('파일을 고르면 담긴 일정 수와 저장 날짜를 먼저 보여 줘요', "Pick a file and you'll see its plan count and saved date first")}</li>
    </ul>
  );

  return (
    <div className="app-shell">
      {/*
       * v23.50 ① — 스크롤할 때 본문 카드·버튼이 상단 헤더 **뒤로 비쳐** 글자가 겹쳐 보이던 문제(3자 평가 중 Gemini).
       * 390×844 실측: 헤더 띠(0~57px) 안으로 본문 section·button 이 실제로 지나갔고, 배경이 `bg-surface/95`
       * (알파 0.95)라 그 위 글자가 5% + 블러로 남아 '겹친 글자'처럼 읽혔다.
       * 헤더만 **완전 불투명**으로 바꾸고, 경계가 흐려지지 않게 테두리를 조금 진하게 + 얕은 그림자를 준다.
       * (다크모드도 `.bg-surface` 규칙(#10141a)을 그대로 쓴다.)
       */}
      <header className="safe-top sticky top-0 z-30 flex items-center gap-1 border-b border-[#E4E8EE] bg-surface px-2.5 pb-2.5 shadow-[0_1px_2px_rgba(17,24,39,0.04)]">
        <button type="button" onClick={onBack} className="rounded-full p-2 text-ink-soft active:bg-[#EBEEF2]" aria-label={tr('뒤로', 'Back')}>
          <ChevronLeft size={22} />
        </button>
        <h1 className="text-[16px] font-extrabold text-ink">{t('me.title')}</h1>
      </header>

      {/* v23.206 ① — ≤380 배너 펼침 미세 압축: 펼친 상태에서만 카드 사이 간격을 6→4px 로 줄여 셋째 불릿이 탭바(360: 733) 위에 온전히 들어오게 한다(접힘 상태 계약 불변). */}
      {/* v23.206 ① — 06a 세로 여백 정돈(390 기준 카드 간 8→6px): 인라인 띠 노출 중에도 [Google로 로그인 1탭] 이 탭바 위에 온전히 들어오게 한다. */}
      <main className={`flex-1 space-y-1.5 px-4 pb-[calc(env(safe-area-inset-bottom,0px)+104px)] pt-2 max-[380px]:pt-1.5 ${guestWarnOpen ? 'max-[380px]:space-y-1' : 'max-[380px]:space-y-1.5'}`}>
        {/*
         * v23.69 ② — 백업 복원 완료 안내. 복원 성공 → 자동 새로 고침 뒤에도 이 배너가 이어져
         * "3번 복원까지 마쳤는지"를 화면에서 확인해 준다. 확인을 누르면 지운다(자동 이관 아님).
         */}
        {restoreNotice && (
          <section className="rounded-2xl border border-[#BFE3D2] bg-[#F2F8F4] px-2.5 py-2" data-testid="restore-complete-notice">
            <div className="flex items-start gap-2">
              <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[#0F8A65]" />
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-extrabold text-[#0B6B4F]">
                  {tr('백업 복원 완료 — 이제 계정에 저장돼요', 'Backup restored — now saved in your account')}
                </p>
                {/* v23.125 ③ — 두 문장(일정 요약 + 기기 변경 안내)을 한 줄로 줄인다(제목이 이미 '계정에 저장됨'을 말한다 · Gemini: 배너 높이 25~30% 축소). */}
                <p className="mt-0.5 text-[11px] leading-snug text-[#0B6B4F]/90">
                  {tr(
                    `${restoreNotice.summary} — 새 일정으로 불러왔어요.`,
                    `${restoreNotice.summary} — loaded as new plans.`,
                  )}
                </p>
                {/* v23.73 ③ — 복원 완료 확인 강화(GPT·Claude): 복원된 **일정 개수**를 굵은 알약으로 분명히 보여 준다. */}
                {restoreNotice.plans > 0 && (
                  <p
                    className="mt-0 inline-flex min-h-[24px] items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[11px] font-extrabold text-[#0B6B4F] ring-1 ring-[#BFE3D2]"
                    data-testid="restore-complete-count"
                  >
                    <CheckCircle2 size={12} />
                    {tr(`복원된 일정 ${restoreNotice.plans}개 — 계정에 저장됨`, `Restored ${restoreNotice.plans} ${restoreNotice.plans === 1 ? 'plan' : 'plans'} — saved to your account`)}
                  </p>
                )}
                {/* v23.120 ④ — 이관 완료 확인 보강(GPT): 복원된 일정 제목을 보여 주고, 홈에서 다시 확인하는 버튼을 둔다. */}
                {restoreNotice.titles && restoreNotice.titles.length > 0 && (
                  <p
                    className="mt-0 rounded-lg bg-white/70 px-2 py-0.5 text-[12px] font-semibold leading-snug text-[#0B6B4F]"
                    data-testid="restore-complete-titles"
                  >
                    <span className="font-extrabold">{tr('복원된 일정', 'Restored plans')}</span>
                    {' · '}
                    {restoreNotice.titles.join(' · ')}
                    {restoreNotice.plans > restoreNotice.titles.length ? tr(` 외 ${restoreNotice.plans - restoreNotice.titles.length}건`, ` +${restoreNotice.plans - restoreNotice.titles.length} more`) : ''}
                  </p>
                )}
                <p className="mt-0.5 text-[12px] leading-snug text-[#0B6B4F]/90" data-testid="restore-complete-check">
                  {tr('홈에 새 일정이 보이면 완료예요 — 안 보이면 홈 새로 고침', 'A new plan on Home means it worked — if not, refresh Home')}
                </p>
                {/* v23.128 ② — 복원 확정 직후 기기 정리 팁 한 줄(Gemini). 배너 높이 계약(≤170) 안에 들도록 위 여백을 조금 모았다. */}
                <p className="mt-0.5 text-[12px] leading-[15px] text-[#0B6B4F]/75" data-testid="restore-complete-file-tip">
                  {tr('다운로드 폴더에 남은 임시 .json 파일은 지워도 돼요', 'The temporary .json left in Downloads can be deleted now')}
                </p>
                {/* v23.125 ③ — 두 버튼을 한 줄에 나란히 둔다(세로로 쌓던 두 줄이 배너를 키웠다). */}
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      clearRestoreComplete();
                      setRestoreNotice(null);
                      onBack();
                    }}
                    className="inline-flex min-h-[32px] items-center rounded-full bg-brand px-2.5 text-[10.5px] font-bold text-white active:opacity-90"
                    data-testid="restore-complete-home"
                  >
                    {tr('홈에서 확인하기', 'Check on Home')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      clearRestoreComplete();
                      setRestoreNotice(null);
                    }}
                    className="inline-flex min-h-[32px] items-center rounded-full bg-white px-2.5 text-[10.5px] font-bold text-[#0B6B4F] ring-1 ring-[#BFE3D2] active:bg-[#E8F4EE]"
                    data-testid="restore-complete-dismiss"
                  >
                    {tr('확인', 'Got it')}
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}
        {/* v23.206 ① — 360 펼침: 배너 상하 패딩 10→8px(열림 상태만). 본문 줄높이 19→18px · 안내 링크 mt 6→4px · 알약 줄 mt 8→4px · 알약 줄높이 17.2→16px 로 함께 압축해 총 −22px. */}
        {user.is_guest && (
          <section
            className={`rounded-2xl border border-[#F3D9A4] bg-[#FFF9EC] px-3.5 py-2.5 ${guestWarnOpen ? 'max-[380px]:py-2' : 'max-[380px]:py-2.5'}`}
            data-testid="guest-save-warning"
            data-collapsed={guestWarnOpen ? 'false' : 'true'}
          >
            {/* v23.47 ① — 기본은 한 줄, 누르면 본문·버튼이 펼쳐진다(배너 154px → 약 52px). */}
            <button
              type="button"
              onClick={() => setGuestWarnOpen((v) => !v)}
              aria-expanded={guestWarnOpen}
              className="flex min-h-[32px] w-full items-center gap-1.5 text-left"
              data-testid="guest-warning-toggle"
            >
              <AlertTriangle size={14} className="shrink-0 text-[#7A5A12]" />
              <span className="min-w-0 flex-1 truncate text-[13px] font-extrabold text-[#7A5A12]">
                {t('me.guestWarnTitle')}
              </span>
              <span className="shrink-0 text-[10.5px] font-bold text-[#7A5A12] underline underline-offset-2">
                {guestWarnOpen ? tr('접기', 'Hide') : tr('자세히', 'Details')}
              </span>
            </button>
            {guestWarnOpen && (
              <div className="mt-1" data-testid="guest-warning-body">
                {/* v23.167 ③ — 배너 세로 길이 압축: 본문 leading 21→19px(3줄 63→57) · 패딩 py-3 · mt-1/2 — 아래 백업·복원 카드 첫 버튼이 탭바에 가리지 않게. */}
                <p className="text-[13px] leading-[19px] max-[380px]:leading-[18px] text-[#7A5A12]/90">{t('me.guestWarnBody')}</p>
              {/*
               * v23.50 ③ — 자동 1회 안내 시트를 닫은 게스트가 **다시 열 방법**을 마이에도 둔다.
               * 이 배너는 접혀 있으면 제목 한 줄만 보이므로, 펼친 본문 끝에 한 줄 링크로 붙인다
               * (별도 버튼을 늘리지 않아 첫 화면 높이가 그대로다).
               */}
              <button
                type="button"
                onClick={() => setSaveInfoOpen(true)}
                className="mt-1.5 max-[380px]:mt-1 inline-flex min-h-[24px] items-center gap-1 text-[11px] font-bold text-[#7A5A12] underline underline-offset-2"
                data-testid="me-guest-save-info"
              >
                {tr('저장·백업 안내 다시 보기', 'See where my plans are saved')}
              </button>
            {/*
             * v23.168 ② — 06a 펼침 배너와 바로 아래 '백업·복원' 카드에 똑같은 파란 주 버튼
             * [1 백업 파일 저장] 이 두 개 동시에 보여 시선이 분산됐다(Gemini Pro 2차).
             * 배너는 경고·순서 안내만 맡고, 저장·로그인·복원 주 행동은 바로 아래 카드가 전담한다.
             * 배너의 버튼은 카드로 내려가 첫 버튼(1 백업 파일 저장)으로 초점을 옮기는 보조 링크 버튼 하나다.
             * 44px 을 유지하면서 파란 주 버튼 중복과 세로 52px 를 덜어 낸다.
             */}
            <div className="mt-2 max-[380px]:mt-1 space-y-1.5" data-testid="guest-warn-actions">
              {/* v23.169 ② — 06a 펼침 배너 절차 중복 압축: 본문·로그인 전 안내·카드 첫 줄·버튼이 '1 백업 파일 저장 →
                  2 로그인 → 3 복원'을 4~5번 되풀이했다(Gemini Pro). 배너 아래 이 버튼 한 곳에만 순서를 적고,
                  카드 첫 줄은 순서를 다시 쓰지 않고 아래 번호 버튼(1·2·3)을 가리키기만 한다. */}
              <button
                type="button"
                onClick={() => {
                  /* 스크롤만 움직이면 키보드·스크린리더의 초점은 배너에 남는다.
                     카드로 내려가면서 카드의 첫 버튼(1 백업 파일 저장)으로 초점도 옮겨 시야와 초점을 맞춥니다. */
                  const card = document.getElementById('me-backup-section');
                  card?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  card?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
                }}
                className="flex min-h-[44px] w-full items-center justify-center gap-1.5 break-keep rounded-xl bg-white px-2 py-1.5 text-center text-[12.5px] font-bold leading-snug max-[380px]:leading-[16px] text-[#7A5A12] ring-1 ring-[#F3D9A4] active:bg-[#FFFDF7]"
                data-testid="guest-warn-next"
              >
                <ArrowDown size={14} className="shrink-0" aria-hidden="true" />
                {dataMode === 'supabase'
                  /* v23.193 ③ — Gemini 낮음: 알약 줄바꿈이 'Google은' / '백업 없이 1탭'으로 끊기던 것을 '·' 뒤 의미 단위로
                     두 줄로 고정한다('아래 '백업·복원'에서 — 카카오는 1→2→3 ·' / 'Google은 백업 없이 1탭'). */
                  ? (
                      <span className="min-w-0 text-center">
                        <span className="block">{tr("아래 '백업·복원'에서 — 카카오는 1→2→3", "In 'Backup & restore' below — Kakao 1→2→3")}</span>
                        <span className="block">{tr('Google은 백업 없이 1탭', 'Google one tap, no backup')}</span>
                      </span>
                    )
                  : tr(
                      "아래 '백업·복원'에서 — 1 백업 파일 저장 → 2 복원",
                      "In 'Backup & restore' below — 1 save a backup file → 2 restore",
                    )}
              </button>
              {dataMode !== 'supabase' && (
                <p
                  className="flex min-h-[24px] w-full items-center justify-center gap-1.5 px-0.5 text-[12px] font-semibold leading-snug text-[#7A5A12]"
                  data-testid="guest-link-demo-note"
                >
                  <Info size={13} className="shrink-0 text-[#7A5A12]" aria-hidden="true" />
                  {tr('데모에서는 계정 연결이 꺼져 있어요', 'Linking is off in this demo')}
                </p>
              )}
            </div>
              </div>
            )}
          </section>
        )}

        {/*
         * v23.63 ② — "보관 기간·삭제 경로가 없다"(3자 지적). 게스트 경고 배너 **바로 아래** 한 줄로
         * 항상 보이게 두되, 배너 자체 높이 계약(v23.46/v23.47: 접힘 1줄 ≤80px)은 건드리지 않는다.
         */}
        {/* v23.115 ③ — Gemini(06a-me-top): 노란 띠 아래 회색 보조 문구가 흐리게 읽혔다. ink-soft(#4E5968 · 6.6:1) → ink(#191F28 · 15.9:1)로 한 단계 올려 AA(4.5:1)를 넉넉히 넘긴다. */}
        {/* v23.116 ① — Haiku 5.5: 대비보다 크기(12px)가 문제라고 짚었다. 본문 13px 로 올리고 390·360 에서 줄바꿈·높이를 재실측한다(ink 15.9:1 유지). */}
        {/* v23.130 ③ — Gemini·Haiku: 두 줄로 내려가며 '사이트 데이터 / 삭제' 가 문장 중간에서 끊기고 의미 단위가 섞였다.
            한 줄(390)은 최소 문구 폭이 495px > 가용 358px 라 불가하고 h30~40 계약(v23115/v23116)도 깨진다.
            대신 두 줄을 의미 단위로 나눈다 — 1줄: 보관 기간 + 백업 경로 · 2줄: 지우기 경로(둘 다 360 가용 328 안). */}
        {/* v23.193 ① — Gemini: 06a 배너를 펼치면 [3 백업 파일에서 복원] 직하 첫 불릿이 탭바 경계(777)에 반만 걸렸다.
            펼침 배너 높이(184) + 이 두 줄(36+8) 때문에 복원 블록이 탭바 아래로 밀린 것이다. 펼친 상태에서는
            배너 본문·'저장·백업 안내 다시 보기'(전체 안내 시트)가 같은 안내를 맡으므로 이 요약 두 줄은 접힌 상태에만 둔다 →
            불릿 3개가 탭바 위에 온전히 들어오고 경계는 불릿↔'또는 · Google은…' 구분선 사이(815~823) 여백에 떨어진다. */}
        {user.is_guest && !guestWarnOpen && (
          <p className="-mt-2 px-1 text-[13px] leading-[17px] text-ink" data-testid="me-storage-note">
            <span className="block max-[380px]:leading-[1.3]">
              {tr(
                '보관: 앱 삭제 전까지 · 백업: 파일 관리자 › 다운로드',
                'Kept until the app is gone · Backup: Files › Downloads',
              )}
            </span>
            <span className="block max-[380px]:leading-[1.3]">
              {tr('지우기: 브라우저 설정 › 사이트 데이터 삭제', 'Delete: browser settings › site data')}
            </span>
          </p>
        )}

        <section className="card overflow-hidden" data-testid="me-profile-card">
          {/* v23.143 ① — 그라데이션 위 흰 글씨 AA: 시작·중간 끝색을 흰 글씨 5.7:1 이상으로 내린다(#2F82FF 3.65:1 → #175FD6 5.76:1 · #4C7BFF · #6D5BFF → #2B57DE · #5B46D6 5.96~6.38:1).
              그라데이션 컨테이너에 고체 배경(#175FD6)을 깔아 자동 대비 감사가 기준색을 읽을 수 있게 한다. */}
          <div className="flex items-center gap-3 bg-[#175FD6] bg-gradient-to-br from-[#175FD6] via-[#2B57DE] to-[#5B46D6] px-4 pb-3 pt-2.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/20 text-[22px] font-extrabold text-white ring-2 ring-white/40">
              {user.name.slice(0, 1) || '나'}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <h2 className="truncate text-[18px] font-extrabold tracking-[-0.02em] text-white">{user.name}</h2>
                {/* v23.143 — 흰 20% 반투명 칩은 헤더 밝은 끝(#175FD6) 위에서 흰 글씨 3.93:1 → 흰 10%(4.77:1 ≥ AA)로 낮춰 합성 대비를 맞춘다. */}
                {user.is_guest ? (
                  /* v23.160 ④ — 데모 기본 게스트 이름이 '게스트'라 바로 옆 칩 '게스트'가 같은 말을 두 번 했다(demo-02).
                      이름이 이미 '게스트'면 칩을 거둔다 — 실서버의 '게스트6780' 처럼 이름이 다를 때만 붙인다. */
                  !['게스트', 'Guest'].includes(user.name.trim()) ? <span className="chip bg-white/10 text-white">{t('me.guest')}</span> : null
                ) : (
                  <ShieldCheck size={14} className="text-white/90" />
                )}
              </div>
              {user.handle ? (
                <p className="mt-0.5 truncate text-[12px] font-semibold text-white/90" data-testid="me-handle">
                  @{user.handle}
                </p>
              ) : null}
              {/* 카카오는 비즈 앱 전까지 이메일을 받지 않는다 — '이메일 없이 둘러보는 중'은 게스트에게만 맞는 말이다(v23.34). */}
              <p className="mt-0.5 truncate text-[12px] text-white/90">
                {user.email || (user.is_guest ? t('me.noEmail') : t('me.noEmailLinked'))}
              </p>
              {/* v23.43: 게스트는 이름·버지가 이미 '게스트'라 아래 '게스트 (둘러보기)' 줄이 같은 말을 세 번 만들었다 —
                  계정 사용자에게만 제공자를 보여 준다. */}
              {!user.is_guest && (
                <p className="mt-0.5 text-[12px] text-white/85">{PROVIDER_LABEL[user.provider][getLang()]}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 bg-white px-3 py-1.5">
            <div className="rounded-[16px] bg-[#F4F7FB] px-3 py-2">
              <p className="text-[12px] font-semibold text-ink-mute">{t('me.myPlans')}</p>
              {/* v23.159 ① — 내 일정만 센다(예시 일정 제외 · 아래 note 줄에 예시 수 별도 표기). */}
              <p className="mt-0.5 text-[18px] font-extrabold text-brand" data-testid="me-stat-plans" data-own={stats.ownPlans} data-sample={stats.samplePlans}>
                {t('me.planCount', { n: stats.ownPlans })}
              </p>
            </div>
            <div className="rounded-[16px] bg-[#F4F7FB] px-3 py-2">
              <p className="text-[12px] font-semibold text-ink-mute">{t('me.savedPlaces')}</p>
              <p className="mt-0.5 text-[18px] font-extrabold text-brand" data-testid="me-stat-places" data-own={stats.ownItems} data-sample={stats.sampleItems}>
                {t('me.placeCount', { n: stats.ownItems })}
              </p>
            </div>
            {stats.samplePlans > 0 && (
              <p
                className="col-span-2 px-1 text-[12px] font-semibold leading-[16px] text-ink-mute"
                data-testid="me-stats-note"
              >
                {tr(
                  /* v23.160 ④ — 데모 예시 3개(장소 29곳) vs 실서버 2개(장소 9곳) — 빌드마다 시드가 다르므로 데모에는 '데모'를 붙여
                     같은 화면 두 빌드의 숫자가 엇갈린 것처럼 읽히지 않게 한다. */
                  dataMode === 'demo'
                    ? `데모 예시 일정 ${stats.samplePlans}개(장소 ${stats.sampleItems}곳)는 빼고 셌어요`
                    : `예시 일정 ${stats.samplePlans}개(장소 ${stats.sampleItems}곳)는 빼고 셌어요`,
                  dataMode === 'demo'
                    ? `Demo sample plans (${stats.samplePlans} · ${stats.sampleItems} places) are left out`
                    : `Sample plans (${stats.samplePlans} · ${stats.sampleItems} places) are left out`,
                )}
              </p>
            )}
          </div>
        </section>

        {/*
         * v23.84 ① — 복원 경로 1탭 단축(3자 공통 1순위): 마이 › 고급을 펼쳐야 보이던
         * '백업 파일에서 복원'을 마이 상단 '백업·복원' 카드로 꺼내 노출한다. 게스트 저장 시트·
         * 로그인 직후 1회성 복원 안내가 가리키는 곳도 이 카드다(자동 이관은 계속 보류).
         */}
        {/* v23.206 ③ — 복원 실패 원인별 인라인 경고(me-restore-error · role=alert · × 닫기) — 아무것도 바뀌지 않았다는 안전 문장 포함. */}
        {restoreError && (
          <div
            ref={restoreErrorRef}
            role="alert"
            data-testid="me-restore-error"
            data-error-code={restoreError.code}
            className="flex items-start gap-1.5 rounded-2xl border border-[#F3C7C7] bg-[#FEF3F2] px-2.5 py-2 text-[12px] leading-[17px] text-[#9B2C2C]"
          >
            <AlertTriangle size={14} className="mt-[2px] shrink-0" aria-hidden="true" />
            <div className="min-w-0 flex-1 break-keep">
              <p className="font-extrabold" data-testid="me-restore-error-title">
                {restoreError.code === 'parse'
                  ? tr('파일이 깨져 열 수 없어요', 'This file is broken and cannot be opened')
                  : restoreError.code === 'foreign'
                    ? tr('모아플랜 백업 파일이 아니에요', 'This is not a MoaPlan backup')
                    : restoreError.code === 'newer-version'
                      ? tr('더 새 버전에서 만든 백업이에요', 'This backup was made by a newer version')
                      : restoreError.code === 'bad-data'
                        ? tr('백업 내용이 손상됐어요', 'The backup content is damaged')
                        : restoreError.code === 'bad-state'
                          ? tr('기기 설정 항목이 손상됐어요', 'The device settings in this backup are damaged')
                          : restoreError.code === 'empty'
                            ? tr('복원할 내용이 없어요', 'Nothing to restore')
                            : restoreError.code === 'invalid'
                              ? tr('백업 파일 모양이 맞지 않아요', 'This backup is missing what MoaPlan needs')
                              : tr('파일을 읽지 못했어요', 'Could not read this file')}
              </p>
              <p className="mt-0.5 font-semibold text-[#9B2C2C]/90" data-testid="me-restore-error-body">
                {restoreError.code === 'parse'
                  ? tr(
                      'JSON 형식이 맞지 않아요 — 백업 파일이 잘렸거나 다른 파일이에요. 모아플랜에서 저장한 .json 파일을 다시 골라 주세요',
                      'The JSON is not valid — the backup may be cut off or is another file. Pick the .json file saved from MoaPlan',
                    )
                  : restoreError.code === 'foreign'
                    ? tr(
                        '다른 앱에서 만든 파일이에요. 이름이 moaplan-backup-…json 인 백업 파일을 골라 주세요',
                        'This file was made by another app. Pick a file named moaplan-backup-….json',
                      )
                    : restoreError.code === 'newer-version'
                      ? tr(
                          '지금 앱보다 새 버전의 백업 형식이에요. 앱을 새로 고친 뒤 다시 시도해 주세요',
                          'The backup format is newer than this app. Reload the app and try again',
                        )
                      : restoreError.code === 'bad-data'
                        ? tr(
                            '일정·장소의 형식이 맞지 않아 복원을 멈췄어요. 파일을 고치지 않은 원본으로 다시 시도해 주세요',
                            'The plans or places have the wrong shape, so restore stopped. Try the original file again',
                          )
                        : restoreError.code === 'bad-state'
                          ? tr(
                              '백업에 담긴 기기 설정 값이 깨져 있어요. 새 백업 파일로 다시 시도해 주세요',
                              'The saved device settings cannot be read. Try a fresh backup file',
                            )
                          : restoreError.code === 'empty'
                            ? tr(
                                '이 백업 파일은 비어 있어요. 일정이 들어 있는 백업 파일을 골라 주세요',
                                'This backup file is empty. Pick a backup file that has plans in it',
                              )
                            : restoreError.code === 'invalid'
                              ? tr(
                                  '모아플랜 백업에 필요한 항목(일정·장소)이 없어요. 새로 저장한 백업 파일을 골라 주세요',
                                  'It has no plans or places MoaPlan can read. Pick a fresh backup file',
                                )
                              : tr(
                                  '파일을 여는 중 문제가 생겼어요. 같은 파일을 다시 한 번 골라 주세요',
                                  'Something went wrong while opening it. Pick the same file again',
                                )}
              </p>
              <p className="mt-0.5 text-[11px] font-bold leading-[15px] text-[#0B6B4F]" data-testid="me-restore-error-safe">
                {tr('아무것도 바뀌지 않았어요 — 지금 일정은 그대로예요', 'Nothing was changed — your plans stay as they are')}
              </p>
              {restoreError.fileName ? (
                <p className="mt-0.5 truncate text-[10.5px] font-semibold text-[#9B2C2C]/70" data-testid="me-restore-error-file">
                  {restoreError.fileName}
                </p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => setRestoreError(null)}
              aria-label={tr('안내 닫기', 'Dismiss message')}
              data-testid="me-restore-error-close"
              className="-mr-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[#9B2C2C]/80 active:bg-[#FBE3E1]"
            >
              <X size={12} strokeWidth={2.6} aria-hidden="true" />
            </button>
          </div>
        )}
        {/* v23.206 ① — 06a 백업 성공 인라인 알림 띠(백업 카드 직상단 · 헤더·배너·요약·카드·버튼 겹침 0 · × 닫기 · 5.2초 자동 숨김). */}
        {backupNotice && (
          <div
            role="status"
            data-testid="me-backup-notice"
            data-placement="inline"
            data-backup-count={backupNotice.count}
            data-rebackup={backupNotice.count >= 2 ? '1' : undefined}
            className="flex items-start gap-1.5 rounded-2xl border border-[#BFE3D2] bg-[#F2F8F4] px-2.5 py-1.5 text-[12px] font-bold leading-[17px] text-[#0B6B4F]"
          >
            {backupNotice.count >= 2 ? (
              /* v23.206 ① — 재백업 표식: 아이콘 자리에 '2회' 알약(25~28px · 아이콘 20px 대비 +8px 이내라 360 두 줄 유지). */
              <span
                data-testid="me-backup-notice-count"
                className="mt-[1px] flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-brand px-0 text-[10px] font-extrabold leading-none text-white"
                title={tr(`재백업 ${backupNotice.count}회`, `Backup #${backupNotice.count}`)}
              >
                {tr(`${backupNotice.count}회`, `#${backupNotice.count}`)}
              </span>
            ) : (
              <CheckCircle2 size={14} className="mt-[2px] shrink-0 text-[#0F8A65]" aria-hidden="true" />
            )}
            <span className="min-w-0 flex-1 break-keep">{glueToastWords(glueToastDots(backupNotice.text)).split('\n').map((line, i) => (
              <span key={i} className="block">
                {line.split(/(숙소\u00A0비번·예약번호)/g).map((part, j) =>
                  part === '숙소\u00A0비번·예약번호' ? (
                    <span key={j} className="whitespace-nowrap">{part}</span>
                  ) : (
                    part
                  ),
                )}
                {i === 1 && (
                  /* v23.206 ① — 백업 시각 HH:MM:SS 표식(390 이상에서만 · 360 은 꼬리 여유가 없어 '2회' 알약만) */
                  <span
                    data-testid="me-backup-notice-time"
                    className="hidden whitespace-nowrap text-[10.5px] font-bold tabular-nums text-[#0B6B4F]/80 min-[390px]:inline"
                  >
                    {'\u00A0· '}{backupNotice.at}
                  </span>
                )}
              </span>
            ))}</span>
            <button
              type="button"
              onClick={dismissBackupNotice}
              aria-label={tr('알림 닫기', 'Dismiss notification')}
              title={tr('알림 닫기', 'Dismiss notification')}
              data-testid="me-backup-notice-close"
              className="-mr-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[#0B6B4F]/80 active:bg-[#DDEBE3]"
            >
              <X size={12} strokeWidth={2.6} aria-hidden="true" />
            </button>
          </div>
        )}
        <section id="me-backup-section" className={`card p-3 ${guestWarnOpen ? 'max-[380px]:px-2.5 max-[380px]:py-2' : 'max-[380px]:p-2.5'}`} data-testid="me-backup-card">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 shrink-0 text-brand">
              <Database size={17} />
            </span>
            <div className="min-w-0 flex-1">
              {/* v23.206 ② — 제목 줄 안 작은 배지(높이 0 추가) — 백업 성공 뒤에도 '최근 백업 방금 전' / '오늘 HH:MM 백업됨'이 보인다. */}
              <div className="flex items-center justify-between gap-2">
                <h2 className="shrink-0 text-[13.5px] font-extrabold text-ink">{tr('백업·복원', 'Backup & restore')}</h2>
                {lastBackupBadge && (
                  <span
                    className="shrink-0 whitespace-nowrap rounded-full bg-[#EAF7EF] px-2 py-0.5 text-[10.5px] font-bold leading-none text-[#0B6B4F] ring-1 ring-[#BFE3D2]"
                    data-testid="me-last-backup"
                    title={tr('이 기기에서 마지막으로 백업한 때', 'Last backup saved on this device')}
                  >
                    {lastBackupBadge}
                  </span>
                )}
              </div>
              {/* v23.125 ① — 카드 첫 줄: 게스트 일정을 옮기는 순서를 백업 기록과 무관하게 늘 같은 말로 보여 준다.
                  v23.169 ② — 1→2→3 문장을 다시 적지 않고(배너 버튼 한 곳에만) 바로 아래 번호 버튼(1·2·3)을 가리킨다. */}
              {backupGuestLine && (
                <p className="mt-0.5 break-keep text-[12px] font-semibold leading-snug text-brand-700 max-[380px]:leading-[15px]" data-testid="me-backup-guest-line">
                  {/* v23.193 ③ — Gemini 낮음: 파란 부제가 범용이라 1→2→3 이 누구에게 필요한 순서인지 보이지 않았다. 카카오·새 계정 이동 맥락을 붙인다. */}
                  {tr('게스트 일정은 카카오·새 계정으로 아래 순서대로 옮겨요', 'Guest plans — move to Kakao or a new account in the steps below')}
                </p>
              )}
              {/* v23.206 ① — Gemini: '그 이동에 쓰여요'가 번역투 · 인접 안내문과 달리 끝 마침표 혼용 → 자연스러운 한국어 한 문장으로
                  다듬고 카드 안 한 문장 안내는 끝 마침표를 쓰지 않는 기준으로 맞춘다(정보 유지: JSON · 기기 변경/데이터 삭제 뒤 복원). */}
              <p className="mt-0.5 break-keep text-[12px] leading-snug text-ink-soft max-[380px]:leading-[15px]">
                {tr(
                  '백업 파일(JSON)은 이럴 때 필요해요 — 기기를 바꾸거나 데이터를 지워도 일정을 되살릴 수 있어요',
                  'The backup file (JSON) is for times like this — restore plans after switching devices or clearing data',
                )}
              </p>
            </div>
          </div>
          {!user.is_guest && loginRestoreHint && !lastBackupAt && !restoreNotice && (
            <p className="mt-1 text-[12px] font-semibold leading-snug text-brand-700" data-testid="me-guest-restore-hint">
              {/* v23.124 ② — 로그인 화면·게스트 시트와 같은 순서 말('백업 저장 → 로그인 → 복원')로 맞춘다(자동 이관 아님). */}
              {tr(
                "게스트 때 백업해 두었다면 — 백업 파일 저장 → 로그인 → 여기서 '백업 파일에서 복원'으로 불러와요.",
                "Backed up as a guest? Save a backup file → sign in → 'Restore from a backup file' here.",
              )}
            </p>
          )}
          {/*
           * v23.102 ③ — 게스트 → 로그인 직후 마이에서도 복원 안내(전환 사실이 남아 있을 때만).
           * v23.104 ④ — 게스트 때 일정은 이 계정에 자동으로 넘어오지 않으므로, 옮기는 순서를 ①②③으로 고정한다.
           * v23.109 ④ — 체크리스트는 이 기기에 백업 기록이 실제로 있을 때만 보여 준다(①② 는 완료 ✓, 남은 ③만 행동).
           *   백업 기록이 없으면 위 조건부 한 줄이 맡고, 두 안내는 서로 배타다.
           */}
          {!user.is_guest && guestTransition && Boolean(lastBackupAt) && !restoreNotice && (
            <>
              <ol
                className="mt-2 space-y-1 rounded-xl bg-[#F4F9FF] px-2.5 py-2 ring-1 ring-[#DCE7F7]"
                data-testid="me-login-restore-steps"
                aria-label={tr('게스트 일정 옮기기 3단계', 'Three steps to move guest plans')}
              >
                <li className="flex items-start gap-1.5 text-[12px] font-semibold leading-snug text-ink-soft" data-step="1" data-done="1">
                  <span className="mt-[1px] flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#2E9E6B] text-white" aria-hidden="true">
                    <Check size={10} strokeWidth={3} />
                  </span>
                  <span className="min-w-0 flex-1 break-keep">
                    <strong className="font-extrabold text-ink">{tr('백업 파일 저장', 'Save a backup file')}</strong>{' '}
                    {tr('(완료)', '(done)')}
                  </span>
                </li>
                <li className="flex items-start gap-1.5 text-[12px] font-semibold leading-snug text-ink-soft" data-step="2" data-done="1">
                  <span className="mt-[1px] flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#2E9E6B] text-white" aria-hidden="true">
                    <Check size={10} strokeWidth={3} />
                  </span>
                  <span className="min-w-0 flex-1 break-keep">
                    <strong className="font-extrabold text-ink">{tr('로그인', 'Sign in')}</strong>{' '}
                    {tr('(완료)', '(done)')}
                  </span>
                </li>
                <li className="flex items-start gap-1.5 text-[12px] font-semibold leading-snug text-ink-soft" data-step="3">
                  <span className="mt-[1px] flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-brand text-[10px] font-extrabold text-white" aria-hidden="true">3</span>
                  <span className="min-w-0 flex-1 break-keep">
                    {tr('이 화면의 ', 'Here, tap ')}
                    <strong className="font-extrabold text-ink">{tr('백업 파일에서 복원', 'Restore from backup')}</strong>
                    {tr(' — 새 일정으로 추가돼요', ' — it is added as new plans')}
                  </span>
                </li>
              </ol>
              {/* v23.114 ⑤ — 06b 마이 화면 캡처에서도 '복원 뒤 확인' 줄이 보이게 한다(GuestRestorePrompt 의 guest-restore-check 와 같은 문장).
                  v23.112 평가에서 이 줄이 06b 캡처에 안 보여 '부분 확인'으로 남았던 것에 대한 보완 — 복원 후 홈에서 새 일정을 확인하는 방법. */}
              <p
                className="mt-1.5 flex items-start gap-1.5 rounded-xl bg-[#F4F9FF] px-2.5 py-1.5 text-[12px] font-semibold leading-snug text-ink-soft"
                data-testid="me-login-restore-check"
              >
                <CheckCircle2 size={13} className="mt-[1px] shrink-0 text-brand" aria-hidden="true" />
                <span className="min-w-0 break-keep">
                  {tr(
                    '복원 뒤 확인: 홈에 새 일정이 보이면 완료예요. 안 보이면 한 번 더 눌러요.',
                    'After restoring: a new plan on Home means it worked. If not, tap it once more.',
                  )}
                </span>
              </p>
              {/*
               * v23.106 ② — 체크리스트 바로 아래 파란 한 줄("예전 게스트 일정이 있다면 마이 › '백업 파일에서 복원'…")은
               * 위 3단계(① 백업 파일 저장 → ② 로그인 → ③ 이 화면의 백업 파일에서 복원)와 같은 말을 되풀이해 걷어냈다.
               * 옮기는 순서는 체크리스트 한 곳이 모두 말하고, 노출 조건도 그대로다.
               */}
            </>
          )}
          {/*
           * v23.156 ① — 06a 마이 백업·복원 카드 1→2→3 동선(디자인·UI 개편 23탄 · Gemini).
           * v23.154 에서 2단계 '로그인' 자리를 더했지만, 1단계 저장(좌)·3단계 복원(우)이 한 줄에 있고 2단계가
           * 그 아래라 시선이 1 → 3 → 2 로 꺾였다. 게스트에게는 세 버튼을 **위에서 아래로 ① 저장 → ② 로그인 → ③ 복원**
           * 순서로 세로 배치하고, 단계 번호를 모든 버튼에 같은 모양(원형 번호 배지)으로 붙여 흐름을 한눈에 읽게 한다.
           * 2단계 Google 로그인은 스마트폰 모양 대신 공식 스타일 Google 'G' 4색 SVG(GoogleGIcon)로 어느 계정인지 분명히 한다.
           * 주 버튼 위계(backupSavePrimary = user.is_guest → 1단계 저장이 주 버튼)는 그대로다.
           * 로그인 계정(게스트 이전 포함)은 세로 흐름이 필요 없으니 기존 2열 그리드(저장·복원)를 유지한다.
           * 데모(로컬 백엔드)에서는 로그인 버튼 대신 같은 자리(①과 ③ 사이)에 '2' 번호 안내 문단(me-backup-login-demo-note)을 둬
           * 1→2→3 순서가 데모에서도 깨지지 않는다.
           */}
          {user.is_guest ? (
            <div className={`mt-1.5 space-y-[3px] max-[380px]:space-y-0.5 ${guestWarnOpen ? 'max-[380px]:mt-0.5' : 'max-[380px]:mt-1'}`} data-backup-primary={backupSavePrimary ? 'save' : 'restore'} data-testid="me-backup-flow">
              <button
                type="button"
                disabled={backupBusy === 'export'}
                onClick={() => void exportBackup()}
                className={`flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl px-2 text-[13px] font-bold disabled:opacity-60 ${
                  backupSavePrimary
                    ? 'bg-brand text-white active:opacity-90'
                    : 'bg-brand-50 text-brand ring-1 ring-brand-200 active:bg-white'
                }`}
                data-testid="me-backup-export"
                data-step="1"
              >
                <span
                  className={`flex h-4 min-w-[22px] shrink-0 items-center justify-center rounded-full px-1 text-[12px] font-black leading-none ${
                    backupSavePrimary ? 'bg-white text-brand' : 'bg-white text-brand ring-1 ring-brand-200'
                  }`}
                  aria-hidden="true"
                >
                  1
                </span>
                <Download size={15} aria-hidden="true" />
                {backupBusy === 'export' ? tr('만드는 중…', 'Preparing…') : tr('백업 파일 저장', 'Save backup file')}
              </button>
              {dataMode === 'supabase' ? (
                <>

                  {/*
                   * v23.156 ① — Google·카카오 두 선택지를 대칭으로 정돈(디자인·UI 개편 24탄 · Gemini).
                   * 카카오 버튼의 로그인 화살표(LogIn)를 공식 스타일 말풍선 SVG(KakaoBubbleIcon)로 바꾸고,
                   * 버튼 라벨을 '카카오로 로그인'으로 Google 과 같은 길이·구조로 맞춘다.
                   * '(새 계정으로 시작)'은 버튼 밖 공통 구분선 한 줄('또는 · Google은 기존 계정, 카카오는 새 계정이에요')로 옮겨
                   * 두 버튼이 같은 무게로 보이면서도 카카오 새 계정 사실은 그대로 남긴다(aria-label 에도 유지).
                   */}
                  {kakaoLoginAvailable && (
                    <>
                      <p
                        className="flex items-center justify-center gap-1.5 text-[12px] font-semibold leading-tight text-ink-soft"
                        data-testid="me-backup-login-or"
                      >
                        <span className="h-px w-4 shrink-0 bg-[#D5DBE3]" aria-hidden="true" />
                        {/* v23.172 ① — 390px 에서 '카카오는 새 / 계정이에요'로 관형사·명사가 갈리던 줄바꿈(Gemini).
                            문장을 의미 단위 두 조각으로 나눠 마지막 '카카오는 새 계정이에요'를 통째로(nowrap) 둔다 —
                            줄바꿈은 가운뎃점 뒤에서만 일어나 '또는 · Google은 지금 일정 그대로 이어져요 ·' / '카카오는 새 계정이에요'.
                            화면에 읽히는 문장은 전과 같다(조각 사이 ' · '). */}
                        <span className="min-w-0 break-keep text-center">
                          {tr('또는 · 카카오는 새 계정이에요', 'or · Kakao starts a new account')}
                        </span>
                        <span className="h-px w-4 shrink-0 bg-[#D5DBE3]" aria-hidden="true" />
                      </p>
                      {/* v23.187 ② — 05 게스트 저장 시트와 같은 위계: 노란 풀와이드 채움(#FEE500)을 빼고 흰 바탕·회색 테두리
                          보조 버튼으로 낮춰 주 버튼(1 백업 파일 저장 · 파란 채움)과의 시각 경합을 없앤다.
                          카카오 노란색은 왼쪽 20px 심볼 칩에만 남긴다(Google 버튼의 4색 G 와 같은 자리). */}
                      <button
                        type="button"
                        disabled={linking}
                        onClick={signInKakao}
                        className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-white px-2 text-[13px] font-bold text-ink-soft ring-1 ring-[#E5E8EB] active:bg-[#F7F8FA] disabled:opacity-60"
                        data-testid="me-backup-login-kakao"
                        data-step="2"
                        aria-label={tr('2단계 — 카카오로 로그인, 새 계정으로 시작', 'Step 2 — sign in with Kakao, starts a new account')}
                      >
                        <span
                          className="flex h-4 min-w-[22px] shrink-0 items-center justify-center rounded-full bg-[#191919]/10 px-1 text-[12px] font-black leading-none text-ink-soft"
                          aria-hidden="true"
                        >
                          2
                        </span>
                        <span
                          className="flex h-[20px] w-[20px] shrink-0 items-center justify-center rounded-[6px] bg-[#FEE500] text-[#191919]"
                          data-testid="kakao-symbol-chip-me"
                          aria-hidden="true"
                        >
                          <KakaoBubbleIcon size={12} />
                        </span>
                        {tr('카카오로 로그인', 'Sign in with Kakao')}
                      </button>
                    </>
                  )}
                </>
              ) : (
                <p
                  className="flex min-h-[32px] w-full items-center justify-center gap-1.5 px-2 text-[12px] font-semibold leading-snug text-ink-soft"
                  data-testid="me-backup-login-demo-note"
                >
                  {/* v23.163 ③ — 데모는 로그인이 꺼져 있어 실제 흐름이 1(저장) → 2(복원) 두 단계다. 번호 배지를 걷어 안내 문구와 단계 수를 맞춘다.
                      v23.164 ④ — 회색 버튼 모양 상자가 비활성 버튼처럼 읽혔다 — 배경·링·라운드를 걷고 보조 문구로 낮춘다. */}
                  <Info size={13} className="shrink-0 text-ink-mute" aria-hidden="true" />
                  {tr('로그인은 데모에서 꺼져 있어요', 'Sign-in is off in this demo')}
                </p>
              )}
              <button
                type="button"
                disabled={backupBusy === 'restore'}
                onClick={() => {
                  setRestoreFocus(false);
                  backupRef.current?.click();
                }}
                className={`flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl px-2 text-[13px] font-bold disabled:opacity-60 ${
                  backupSavePrimary
                    ? 'bg-brand-50 text-brand ring-1 ring-brand-200 active:bg-white'
                    : 'bg-brand text-white active:opacity-90'
                } ${restoreFocus ? 'ring-2 ring-brand ring-offset-2' : ''}`}
                data-testid="me-restore-file"
                data-step={dataMode === 'supabase' ? '3' : '2'}
                data-restore-focus={restoreFocus ? '1' : undefined}
              >
                <span
                  className={`flex h-4 min-w-[22px] shrink-0 items-center justify-center rounded-full px-1 text-[12px] font-black leading-none ${
                    backupSavePrimary ? 'bg-white text-brand ring-1 ring-brand-200' : 'bg-brand-50 text-brand ring-1 ring-brand-200'
                  }`}
                  aria-hidden="true"
                >
                  {dataMode === 'supabase' ? 3 : 2}
                </span>
                <Upload size={15} aria-hidden="true" />
                {backupBusy === 'restore' ? tr('복원 중…', 'Restoring…') : tr('백업 파일에서 복원', 'Restore from backup')}
              </button>
              {/* v23.193 ② — 복원 불릿 3개를 [3 백업 파일에서 복원] 버튼 직하로(Google 트랙 구분선 위). */}
              {backupTrialHint}
              {dataMode === 'supabase' && (
                <>
                  {/* v23.193 ② — Google 은 1→2→3 번호 흐름 밖의 1탭 길이다(linkIdentity 로 지금 계정에 연결).
                      번호 버튼 [1]→[2]→[3] 사이에 끼어 흐름을 가로지르던 것을 아래 '또는' 칸으로 분리했다(Gemini). */}
                  {/* v23.193 ② — Gemini 중간: 복원 불릿 3째 줄과 이 '또는 · Google은…' 구분선 사이가 4px 로
                      좁았다. 위 불릿 줄간격(leading-[16px] · 항목 간격 0)·pt-0.5 로 압축해 번 공간으로 이 구분선 위
                      여백을 8px(!mt-2)로 넓힌다 — 카드 bottom 은 탭바(777) 위(772) 유지. */}
                  {/* v23.193 ① — Gemini(기존): 360px 에서 '또는 · Google은 지금 일정 그대로 이어져요 — 백업 없이 1탭'(279px)이
                      두 줄로 접혀 카드가 탭바 아래 26px 내려갔다. '지금 일정 그대로 — 백업 없이 1탭'(236px)로 줄이고
                      ≤380 구분선 꼬리 w-4→w-3 · 간격 6→4px 로 글자 자리(266px)를 넓혀 한 줄로 만든다. */}
                  {/* v23.206 ① — 360 펼침 압축(−22px)으로 이 구분선이 탭바 경계(733)에 걸리게 됐다. 펼친 ≤380 에서만
                      위 여백을 20px(!mt-5)로 벌려 경계를 불릿 뒤 빈 줄(717~737)로 떨어뜨린다 — 경계에 걸친 글줄 0. */}
                  <p
                    className={`${guestWarnOpen ? '!mt-[52px] max-[380px]:!mt-[48px]' : '!mt-2.5 max-[380px]:!mt-2'} flex items-center justify-center gap-1.5 text-[11.5px] font-semibold leading-none text-ink-soft max-[380px]:gap-1`}
                    data-testid="me-backup-google-alt"
                  >
                    <span className="h-px w-4 shrink-0 bg-[#D5DBE3] max-[380px]:w-3" aria-hidden="true" />
                    <span className="min-w-0 break-keep text-center">
                      {tr('또는 · Google은 지금 일정 그대로', 'or · Google keeps the plans as they are')}{' '}
                      <span className="whitespace-nowrap">{tr('— 백업 없이 1탭', 'one tap, no backup')}</span>
                    </span>
                    <span className="h-px w-4 shrink-0 bg-[#D5DBE3] max-[380px]:w-3" aria-hidden="true" />
                  </p>
                  <button
                    type="button"
                    disabled={linking}
                    onClick={() => void linkGoogle()}
                    className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-white px-2 text-[13px] font-bold text-ink ring-1 ring-brand-200 active:bg-[#F7F8FA] disabled:cursor-not-allowed disabled:opacity-60"
                    data-testid="me-backup-login"
                    data-google-1tap="1"
                    aria-label={tr('Google로 로그인 — 백업 없이 1탭, 지금 일정 그대로 이어져요', 'Sign in with Google — one tap, no backup, keeps this plan as it is')}
                  >
                    {/* v23.187 ② — Google 은 1→2→3 백업 순서 밖의 1탭 길이다(linkIdentity 로 지금 계정에 연결).
                        번호 배지 '2' 대신 '1탭' 알약으로 바꿔 카카오(새 계정 · [2])와 흐름을 가른다. */}
                    <GoogleGIcon size={15} />
                    {linking ? tr('연결 중…', 'Linking…') : tr('Google로 로그인', 'Sign in with Google')}
                    <span
                      className="ml-0.5 flex h-4 min-w-[22px] shrink-0 items-center justify-center rounded-full bg-brand-50 px-1.5 text-[11px] font-black leading-none text-brand ring-1 ring-brand-200"
                      data-testid="me-backup-google-1tap"
                      aria-hidden="true"
                    >
                      {tr('1탭', '1 tap')}
                    </span>
                  </button>
                </>
              )}
            </div>
          ) : (
            <>
            <div className="mt-2.5 grid grid-cols-2 gap-2" data-backup-primary={backupSavePrimary ? 'save' : 'restore'}>
              <button
                type="button"
                disabled={backupBusy === 'export'}
                onClick={() => void exportBackup()}
                className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-2 text-[13px] font-bold disabled:opacity-60 ${
                  backupSavePrimary
                    ? 'bg-brand text-white active:opacity-90'
                    : 'bg-brand-50 text-brand ring-1 ring-brand-200 active:bg-white'
                }`}
                data-testid="me-backup-export"
              >
                <Download size={15} />
                {backupBusy === 'export' ? tr('만드는 중…', 'Preparing…') : tr('백업 파일 저장', 'Save backup file')}
              </button>
              <button
                type="button"
                disabled={backupBusy === 'restore'}
                onClick={() => {
                  setRestoreFocus(false);
                  backupRef.current?.click();
                }}
                className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-2 text-[13px] font-bold disabled:opacity-60 ${
                  backupSavePrimary
                    ? 'bg-brand-50 text-brand ring-1 ring-brand-200 active:bg-white'
                    : 'bg-brand text-white active:opacity-90'
                } ${restoreFocus ? 'ring-2 ring-brand ring-offset-2' : ''}`}
                data-testid="me-restore-file"
                data-restore-focus={restoreFocus ? '1' : undefined}
              >
                <Upload size={15} />
                {backupBusy === 'restore' ? tr('복원 중…', 'Restoring…') : tr('백업 파일에서 복원', 'Restore from backup')}
              </button>
            </div>
            {backupTrialHint}
            </>
          )}
          <input
            ref={backupRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              setRestoreFocus(false);
              void restoreBackup(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          {/* v23.193 ② — 복원 불릿 3개(me-backup-trial-hint)는 [3 백업 파일에서 복원] 직하로 옮겼다(위 backupTrialHint). */}
        </section>

        <button
          type="button"
          onClick={() => setProfileOpen(true)}
          className="card flex w-full items-center gap-3 px-4 py-3.5 text-left"
          data-testid="me-edit-profile"
        >
          <span className="text-brand">
            <AtSign size={17} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13.5px] font-semibold text-ink">
              {tr('닉네임', 'Nickname')}
            </span>
            <span className="mt-0.5 block text-[10.5px] leading-relaxed text-ink-faint">
              {tr('일행에게 보일 이름이에요. 겹쳐도 괜찮고, 초대는 닉네임으로 받아요.', 'The name your group sees. Duplicates are fine — people invite you by nickname.')}
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-1 rounded-lg bg-brand-50 px-2 py-1.5 text-[11px] font-bold text-brand">
            <Pencil size={11} /> {tr('수정', 'Edit')}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setProOpen(true)}
          className="press flex w-full items-center gap-3 rounded-2xl bg-[#1F2A44] bg-gradient-to-br from-[#1F2A44] to-[#111827] p-4 text-left text-white"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10">
            <Crown size={19} className="text-[#FFD76B]" />
          </span>
          <span className="flex-1">
            <span className="block text-[14px] font-bold">{pro ? t('me.proUsing') : t('me.proOpen')}</span>
            <span className="mt-0.5 block text-[11px] text-white/65">{pro ? t('me.proBenefitsUsing') : t('me.proBenefits')}</span>
          </span>
          <ChevronRight size={17} className="text-white/50" />
        </button>

        {pro && (
          <section className="card px-4 py-3" data-testid="me-pro-status">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[12.5px] font-extrabold text-ink">
                  {proInfo.kind === 'pass' ? tr('팀 패스 사용 중', 'Team Pass active') : t('me.proStatusTitle')} ·{' '}
                  {/* v23.122 ⑤ — 결제 상태 문구 통일: 페이월·한도 시트와 같은 '실결제 없음'으로 맞춘다. */}
                  <span className="font-semibold text-ink-mute">{tr('실결제 없음', 'no real payment')}</span>
                </p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-ink-mute" data-testid="me-pro-until">
                  {proInfo.until
                    ? tr(
                        `${proInfo.kind === 'pass' ? '패스 종료' : '체험 종료'} ${formatShort(localISODate(proInfo.until))} · ${proInfo.daysLeft ?? 0}일 남음`,
                        `${proInfo.kind === 'pass' ? 'Pass ends' : 'Trial ends'} ${formatShort(localISODate(proInfo.until))} · ${proInfo.daysLeft ?? 0} day(s) left`,
                      )
                    : tr('AI 코스·영수증 스캔 무제한 · 정산 리포트', 'Unlimited AI courses and receipt scans · settlement reports')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPro(false);
                  void db.setProUntil(null);
                  toast.show(
                    proInfo.kind === 'pass'
                      ? tr('팀 패스를 껐어요. 무료 기능은 그대로이고, 다시 켜거나 복원할 수 있어요.', 'Team Pass turned off. Free features stay, and you can turn it back on or restore it.')
                      : tr('팀 패스 체험을 껐어요. 무료 기능은 그대로예요.', 'Team Pass trial turned off. Free features stay the same.'),
                  );
                }}
                className="shrink-0 rounded-lg bg-[#F2F4F6] px-2 py-1.5 text-[10.5px] font-bold text-ink-soft"
              >
                {proInfo.kind === 'pass' ? tr('패스 끄기', 'Turn off pass') : t('me.proTrialOff')}
              </button>
            </div>
            {/*
             * v23.122 ⑤ — 페이월에서는 v23.28 PAY-1 로 걷어낸 'Google Play 구독 관리' 링크가 마이의 패스 상태 카드에만
             * 남아 있었다(실결제 없는 베타인데 스토어 구독이 있는 것처럼 읽힘). 링크를 걷고 페이월·한도 시트와 같은
             * 결제 상태 한 줄('베타 · 실결제 없음 · 30일 체험')과 종료 후 동작으로 바꾼다(스토어 결제·플로우 0).
             */}
            <p className="mt-1.5 text-[12px] font-semibold leading-snug text-ink-soft" data-testid="me-pro-beta-note">
              {tr(
                '베타 · 실결제 없음 · 30일 체험 — 30일이 지나면 무료 플랜으로 돌아가요',
                'Beta · no real payment · 30-day trial — returns to the free plan after 30 days',
              )}
            </p>
          </section>
        )}

        <section className="card overflow-hidden">
          <div className="px-4 pb-1 pt-3 text-[10.5px] font-extrabold tracking-wide text-ink-soft">{t('me.sectionLanguage')}</div>
          <div className="flex items-center gap-3 px-4 py-3.5">
            <span className="text-ink-mute">
              <Globe2 size={17} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] font-semibold text-ink">{t('me.languageLabel')}</p>
              <p className="mt-0.5 text-[10.5px] leading-relaxed text-ink-faint">{t('me.languageNote')}</p>
            </div>
            <div className="flex shrink-0 items-center rounded-full bg-[#F2F4F6] p-0.5" role="group" aria-label="Language">
              {(['ko', 'en'] as Lang[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => {
                    if (getLang() === code) return;
                    setLang(code);
                    toast.show(code === 'ko' ? t('me.languageSwitchedKo') : t('me.languageSwitchedEn'), 'success');
                  }}
                  aria-pressed={getLang() === code}
                  data-testid={`settings-lang-${code}`}
                  className={`min-h-[32px] rounded-full px-3 py-1.5 text-[11.5px] font-bold transition-colors ${
                    getLang() === code ? 'bg-brand text-white' : 'text-ink-mute'
                  }`}
                >
                  {code === 'ko' ? '한국어' : 'EN'}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="card overflow-hidden">
          <div className="px-4 pb-1 pt-3 text-[10.5px] font-extrabold tracking-wide text-ink-soft">{t('me.sectionTheme')}</div>
          <div className="flex items-center gap-3 px-4 py-3.5">
            <span className="text-ink-mute">
              {theme === 'dark' ? <Moon size={17} /> : theme === 'light' ? <Sun size={17} /> : <Monitor size={17} />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] font-semibold text-ink">{t('me.themeLabel')}</p>
              <p className="mt-0.5 text-[10.5px] leading-relaxed text-ink-faint">{t('me.themeNote')}</p>
            </div>
            <div className="flex shrink-0 items-center rounded-full bg-[#F2F4F6] p-0.5" role="group" aria-label={t('me.themeLabel')}>
              {(
                [
                  { code: 'light' as const, label: t('me.themeLight') },
                  { code: 'dark' as const, label: t('me.themeDark') },
                  { code: 'system' as const, label: t('me.themeSystem') },
                ]
              ).map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => {
                    setThemeMode(item.code);
                    setTheme(item.code);
                  }}
                  aria-pressed={theme === item.code}
                  data-testid={`settings-theme-${item.code}`}
                  className={`min-h-[32px] rounded-full px-2.5 py-1.5 text-[10.5px] font-bold transition-colors ${
                    theme === item.code ? 'bg-brand text-white' : 'text-ink-mute'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="card overflow-hidden">
          <div className="px-4 pb-1 pt-3 text-[10.5px] font-extrabold tracking-wide text-ink-soft">{t('me.sectionSubscribe')}</div>
          <MenuRow
            icon={<CreditCard size={17} />}
            label={t('me.currentPlan')}
            value={pro ? t('me.proBeta') : t('me.free')}
            /*
             * v23.65 ② — 같은 가격·한도 문장을 마이에서 또 읽히지 않게 한 줄로 바꿨다.
             * 숫자와 기준은 페이월 한 곳(기준 줄·한눈 카드)이 갖고, 여기서는 '지금 상태 + 어디를 보면 되나'만 말한다.
             */
            onClick={() =>
              toast.show(
                pro
                  ? '지금은 베타 · 실결제 없음 · 30일 체험이에요. 가격·기간·혜택은 위 팀 패스 화면에서 한눈에 볼 수 있어요.'
                  : '무료로 쓰고 있어요. 한도와 팀 패스의 차이는 위 팀 패스 화면에서 한눈에 볼 수 있어요.',
              )
            }
          />
          <Divider />
          <MenuRow
            icon={<RefreshCw size={17} />}
            label={t('me.restore')}
            onClick={() =>
              toast.show(
                dataMode === 'demo'
                  ? '지금은 결제가 없어 복원할 구매 내역이 없어요. 정식 출시 후 스토어 구매 복원을 지원합니다.'
                  : '계정에 저장된 팀 패스를 이 기기로 복원합니다.',
              )
            }
          />
        </section>

        <section className="card overflow-hidden" data-testid="me-pwa">
          <div className="px-4 pb-1 pt-3 text-[10.5px] font-extrabold tracking-wide text-ink-soft">
            {tr('앱처럼 쓰기', 'Use like an app')}
          </div>
          <MenuRow
            icon={<Smartphone size={17} />}
            label={tr('폰 홈 화면에 추가', 'Add to phone home screen')}
            value={standalone ? tr('앱으로 실행 중', 'Running as app') : undefined}
            onClick={async () => {
              if (standalone) {
                toast.show(tr('지금 홈 화면 앱으로 열려 있어요. 주소창 없이 앱처럼 동작합니다.', 'You are in the home-screen app — it runs without a browser bar.'));
                return;
              }
              if (installable && (await promptInstall())) return;
              setInstallOpen(true);
            }}
          />
          <p className="px-4 pb-3 text-[10.5px] leading-relaxed text-ink-faint">
            {standalone
              ? tr('홈 화면 앱으로 실행 중이에요.', 'Running as a home-screen app.')
              : tr('주소창 없이 전체 화면으로 열려요. 아래 안내대로 홈 화면에 추가해 보세요.', 'Opens full screen without the address bar. Follow the steps below to add it to your home screen.')}
          </p>
        </section>

        <section className="card overflow-hidden" data-testid="me-advanced">
          <button
            type="button"
            onClick={() => setAdvancedOpen((v) => !v)}
            className="flex w-full items-center gap-3 px-4 py-3.5 text-left active:bg-[#F7F8FA]"
            aria-expanded={advancedOpen}
            data-testid="me-advanced-toggle"
          >
            <span className="text-ink-mute">
              <Database size={17} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13.5px] font-semibold text-ink">{tr('고급', 'Advanced')}</span>
              <span className="mt-0.5 block text-[10.5px] leading-relaxed text-ink-faint">
                {tr('저장소, 앱 버전', 'Storage, app version')}
              </span>
            </span>
            {/* v23.163 ① — 펼침 화살표 방향: 닫힘 ▼(아래) → 펼침 ▲(rotate-180 · 위). v23.163 까지는 닫힘 > · 펼침 v(rotate-90)로
                펼친 상태가 '더 내려간다'처럼 보였다. */}
            <ChevronDown size={16} className={`shrink-0 text-ink-faint transition-transform ${advancedOpen ? 'rotate-180' : ''}`} />
          </button>
          {advancedOpen && (
            <div className="border-t border-[#F2F4F6]" data-testid="me-advanced-body">
              {/* v23.84 ① — 백업·복원 두 버튼은 마이 상단 '백업·복원' 카드(me-backup-card)로 나갔다. */}
              <MenuRow
                icon={<Database size={17} />}
                label={t('me.storage')}
                value={
                  dataMode === 'supabase'
                    ? user.is_guest
                      /*
                       * v23.61 ④ — 게스트(익명 계정)는 서버에 저장되지만 기기를 잃으면 다시 열 수 없다.
                       *  '클라우드 동기화됨'은 홈의 '게스트 일정, 백업해 두면 안심'과 서로 반대처럼 읽혔다
                       * (Gemini 1순위). 게스트일 때는 **사실대로** '이 기기와 서버에 임시 저장'.
                       */
                      ? tr('이 기기에만 저장', 'This device only')
                      : tr('클라우드 동기화됨', 'Cloud sync on')
                    : modeLabel
                }
                /* v23.163 ① — 이 행은 상세 화면으로 가지 않고 제자리에서 설명 토스트만 띄운다('앱 버전' 행도 정적 값).
                   이동을 뜻하는 꺾쇠(>)를 빼 고객센터 복사 줄(v23.160 ②)과 같은 규칙으로 맞춘다. */
                trailing="none"
                onClick={() =>
                  toast.show(
                    dataMode === 'demo'
                      ? '데모 모드예요. 모든 일정은 이 기기 브라우저(localStorage)에만 저장되고 서버로 전송되지 않아요. 브라우저 데이터를 지우면 사라지니 백업을 받아 두세요.'
                      : user.is_guest
                        ? '게스트 일정은 이 기기에만 저장돼요 — 로그인 계정이 아니라 이 기기에서만 열리는 임시 게스트 계정이고, 앱을 지우거나 기기를 바꾸면 다시 열 수 없어요. 마이 맨 위 백업·복원에서 백업 파일을 받아 두세요.'
                        : 'Supabase와 연결되어 기기 간에 일정이 동기화돼요.',
                  )
                }
              />
              <Divider />
              {/* v23.97 ③ — 버전 줄에 testid 를 두고 글자를 12.5px ink-soft 로 올린다 — 평가 캡처(06-me-version)가 이 줄을 화면 안에 담는다. */}
              <MenuRow
                icon={<Info size={17} />}
                label={t('me.appVersion')}
                value={APP_VERSION_LABEL}
                valueClassName="text-[12.5px] font-semibold text-ink-soft"
                onClick={() => undefined}
                testId="me-version-row"
                /* v23.163 ① — 앱 버전은 정적 표시(눌러도 이동 없음) → 꺾쇠 없음. */
                trailing="none"
              />
            </div>
          )}
        </section>

        <section className="card overflow-hidden">
          <div className="px-4 pb-1 pt-3 text-[10.5px] font-extrabold tracking-wide text-ink-soft">{t('me.sectionHelp')}</div>
          <MenuRow
            icon={<Mail size={17} />}
            label={t('me.contact')}
            value={t('me.contactValue')}
            onClick={() => {
              window.location.href = 'mailto:dkdzlffptm@gmail.com?subject=' + encodeURIComponent('[모아플랜] 문의');
            }}
          />
          <Divider />
          {/*
           * v23.159 ⑥ — 고객센터 주소를 화면에 그대로 적어 두면 개인 Gmail 이 노출돼 상용 신뢰도가 깎인다(Gemini Pro 06-me-version).
           * 대체 도메인 주소는 아직 없으므로 연락 창구(1:1 문의 mailto · 주소 복사)는 그대로 두고,
           * 화면에 보이는 주소만 감춘다 — 누르면 같은 주소가 복사돼 메일 앱에 붙여넣어 쓴다(토스트가 방법을 말한다).
           */}
          <MenuRow
            icon={<Copy size={17} />}
            label={t('me.copyEmail')}
            value={tr('탭해서 복사', 'Tap to copy')}
            trailing="none"
            onClick={async () => {
              const ok = await copyText('dkdzlffptm@gmail.com');
              toast.show(ok ? t('me.emailCopied') : t('share.copyFail'), ok ? 'success' : 'error');
            }}
          />
          <Divider />
          <MenuRow icon={<MessageCircleQuestion size={17} />} label={t('me.faq')} onClick={() => setFaqOpen(true)} />
          <Divider />
          <MenuRow icon={<LifeBuoy size={17} />} label={t('me.refund')} onClick={() => setLegal('terms')} />
          <Divider />
          <MenuRow
            icon={<Info size={17} />}
            label={t('me.business')}
            onClick={() => setBusinessOpen(true)}
          />
        </section>

        <section className="card overflow-hidden">
          <MenuRow icon={<FileText size={17} />} label={t('me.terms')} onClick={() => setLegal('terms')} />
          <Divider />
          <MenuRow icon={<ShieldCheck size={17} />} label={t('me.privacy')} onClick={() => setLegal('privacy')} />
        </section>

        <section className="card overflow-hidden" data-testid="me-account-actions">
          {/*
           * v23.122 ③ — Claude Haiku 5.5: 로그인 버튼 옆 데이터 손실 예방.
           * 게스트가 '로그아웃'을 누르면 로그인 화면으로 가고, 그 익명 게스트 계정은 다시 열 수 없다(자동 이관은 보류).
           * 로그인 진입(로그아웃) 바로 위에서, 게스트일 때만 백업을 먼저 권하는 한 줄을 보여 준다.
           */}
          {user.is_guest && (
            <p
              className="border-b border-[#F2F4F6] px-4 py-2 text-[12px] font-semibold leading-snug text-ink-soft"
              data-testid="me-guest-logout-note"
            >
              {/* v23.163 ④ — 게스트에게 '로그아웃'과 '임시 계정 삭제'의 차이를 두 줄로 분명히: 나가기(계정은 다시 못 엶) vs 즉시 영구 삭제.
                  v23.164 ③ — 로그아웃이 데이터를 지우는 것이 아니라 임시 계정에 남지만 다시 열 수 없음도 분명히 한다.
                  v23.168 ④ — Gemini Pro: '데이터는 남지만 다시 열 수 없어요' 만으로는 '남았는데 왜 못 여나' 의문이 남는다.
                  '비밀번호 없는 임시 계정'이라 다시 로그인할 수 없다는 이유를 말해 한 줄로 다듬는다. */}
              <span className="block">
                <strong className="font-extrabold text-ink">{tr('로그아웃', 'Sign out')}</strong>
                {' · '}
                {tr('화면 나가기 — 비밀번호 없어 다시 못 열어요', 'leave this screen — no password, cannot be reopened')}
              </span>
              <span className="block">
                <strong className="font-extrabold text-[#B92F2F]">{tr('삭제', 'Delete')}</strong>
                {' · '}
                {tr('일정·장소·임시 계정을 지금 영구 삭제', 'permanently deletes plans, places and the temp account now')}
              </span>
            </p>
          )}
          {!user.is_guest && (
            <p
              className="border-b border-[#F2F4F6] px-4 py-2 text-[12px] font-semibold leading-snug text-ink-soft"
              data-testid="me-account-logout-note"
            >
              {/* v23.164 ③ — 계정 사용자는 로그아웃해도 일정이 계정에 남아 다시 로그인하면 그대로 이어진다는 점을 분명히 한다. */}
              <strong className="font-extrabold text-ink">{tr('로그아웃', 'Sign out')}</strong>
              {' · '}
              {tr('이 기기에서 나가기 — 일정은 계정에 남아 다시 로그인하면 그대로예요', 'leave this device — plans stay on your account and return when you sign in again')}
            </p>
          )}
          <MenuRow icon={<UserRound size={17} />} label={t('me.logout')} onClick={logout} testId="me-logout-row" />
          <Divider />
          <MenuRow icon={<Trash2 size={17} />} label={user.is_guest ? t('me.deleteGuestAccount') : t('me.deleteAccount')} danger onClick={openDelete} />
        </section>

        {/* v23.84 ③ — 데모 안내도 중요 고지라 12px ink-soft 로 올린다. */}
        {dataMode === 'demo' && (
          <p className="px-1 text-[12px] leading-relaxed text-ink-soft" data-testid="me-demo-note">
            {tr(
              '지금은 데모 버전이에요. 일정·사진은 이 기기 브라우저에만 임시 저장되며, 브라우저 데이터를 지우면 사라져요. 위의 백업·복원 카드 → 백업 파일 저장으로 미리 보관해 두세요. Supabase 환경변수를 설정하면 로그인과 데이터가 서버에 저장되고, 여러 기기에서 같은 일정을 볼 수 있어요.',
              'This is the demo build. Plans and photos live only in this browser, and clearing browser data erases them. Save a copy from the Backup & restore card above → Save backup file. With Supabase configured, sign-in and data live on the server and open on every device.',
            )}
          </p>
        )}
        <div className="px-1 pb-2 text-center text-[10px] leading-relaxed text-ink-faint">
          <p>{tr('© 2026 MoaPlan · 운영 박성우 · 문의: 고객센터', '© 2026 MoaPlan · operated by Seongwoo Park · contact: Help')}</p>
          <p className="mt-0.5">
            {tr('사업자등록번호·통신판매업 신고는 정식 출시 전 등록 후 표기됩니다.', 'Business registration and e-commerce licence numbers will be listed before release.')}
          </p>
        </div>
      </main>

      <BottomNav active="me" />
      {/* v23.50 ③ — 홈 칩·공유 시트와 **같은 시트**를 마이에서도 연다(문구를 새로 만들지 않는다). */}
      <GuestSaveSheet open={saveInfoOpen} onClose={() => setSaveInfoOpen(false)} user={user} />
      <LegalModal open={legal !== null} docId={legal ?? 'privacy'} onClose={() => setLegal(null)} />
      <ProModal open={proOpen} onClose={() => setProOpen(false)} />

      <Modal open={installOpen} onClose={() => setInstallOpen(false)} label={tr('홈 화면에 추가', 'Add to home screen')}>
        <div data-testid="me-pwa-guide">
          <h2 className="text-[17px] font-bold text-ink">{tr('폰 홈 화면에 앱처럼 추가', 'Add to your home screen')}</h2>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-mute">
            {tr(
              '모아플랜은 웹으로 만들어져서, 홈 화면에 추가하면 주소창 없이 전체 화면 앱처럼 열려요. 앱스토어 설치·결제가 필요 없습니다.',
              'MoaPlan runs on the web. Add it to your home screen to open full screen like an app — no store install or fee.',
            )}
          </p>
          <div className="mt-3 space-y-3">
            {(([
              {
                id: 'android',
                title: tr('안드로이드 · Chrome', 'Android · Chrome'),
                steps: [
                  tr('Chrome 오른쪽 위 ⋮ 메뉴를 엽니다.', 'Open the ⋮ menu in Chrome.'),
                  tr('‘앱 설치’ 또는 ‘홈 화면에 추가’를 고릅니다.', 'Choose “Install app” or “Add to Home screen”.'),
                  tr('‘설치’를 누르면 다른 앱처럼 홈 화면에서 열립니다.', 'Tap “Install” to open it from your home screen.'),
                ],
              },
              {
                id: 'ios',
                title: tr('아이폰 · Safari', 'iPhone · Safari'),
                steps: [
                  tr('Safari로 이 페이지를 연 상태에서 아래 공유 버튼(□↑)을 누릅니다.', 'In Safari, tap the Share button (□↑).'),
                  tr('목록에서 ‘홈 화면에 추가’를 고릅니다.', 'Choose “Add to Home Screen”.'),
                  tr('이름을 확인하고 ‘추가’를 누르면 홈 화면에 아이콘이 생깁니다.', 'Confirm the name and tap “Add”.'),
                ],
              },
            ] as { id: 'android' | 'ios'; title: string; steps: string[] }[]))
              .sort((a: { id: string }, b: { id: string }) => (a.id === platform() ? -1 : b.id === platform() ? 1 : 0))
              .map((group, groupIndex: number) => (
                <div key={group.id} data-testid={`me-pwa-steps-${group.id}`}>
                  <p className="text-[12px] font-bold text-ink-soft">
                    {group.title}
                    {groupIndex === 0 && platform() !== 'other' && (
                      <span className="ml-1.5 rounded-full bg-brand-50 px-1.5 py-0.5 text-[9.5px] font-bold text-brand">
                        {tr('지금 쓰는 기기', 'This device')}
                      </span>
                    )}
                  </p>
                  <ol className="mt-1.5 space-y-2">
                    {group.steps.map((line, index) => (
                      <li key={index} className="flex gap-2.5 text-[12.5px] leading-relaxed text-ink">
                        <span className="mt-[1px] flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-50 text-[11px] font-bold text-brand">
                          {index + 1}
                        </span>
                        <span>{line}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
          </div>
          {installable && (
            <button
              type="button"
              className="btn-primary mt-4"
              data-testid="me-pwa-install"
              onClick={async () => {
                const ok = await promptInstall();
                if (ok) setInstallOpen(false);
              }}
            >
              {tr('지금 설치', 'Install now')}
            </button>
          )}
          <p className="mt-3 rounded-xl bg-subtle px-3 py-2 text-[11px] leading-relaxed text-ink-mute">
            {tr(
              '이미 홈 화면에 추가했다면, 아이콘으로 열었을 때 주소창이 사라지고 화면 전체를 씁니다. 새 버전이 나오면 앱 안에서 새로고침 배너로 알려 드려요.',
              'Once added, the address bar disappears and the app uses the full screen. When a new version ships, an in-app banner offers a refresh.',
            )}
          </p>
        </div>
      </Modal>

      <Modal open={faqOpen} onClose={() => setFaqOpen(false)} label={tr('자주 묻는 질문', 'Frequently asked questions')}>
        <h2 className="text-[17px] font-bold text-ink">{tr('자주 묻는 질문', 'Frequently asked questions')}</h2>
        <div className="mt-3 space-y-2">
          {(getLang() === 'ko'
            ? [
                {
                  q: '일정이 갑자기 사라졌어요',
                  a: '지금은 이 기기 브라우저에 임시 저장돼요. 브라우저 데이터를 지우면 함께 사라지니 마이페이지 맨 위 백업·복원 → 백업 파일 저장(JSON)으로 보관해 주세요. 복원은 같은 카드의 백업 파일에서 복원으로 할 수 있어요.',
                },
                {
                  q: '친구 폰에서 공유 링크가 안 열려요',
                  a: '공유 시트에서 복사한 최신 링크를 보내 주세요. 링크 자체에 일정이 담겨 있어 다른 폰에서도 열려요. 좋아요·참여 확인 실시간 반영은 서버 연결 후 지원됩니다.',
                },
                {
                  q: '팀 패스는 결제되나요?',
                  a: '지금은 베타 · 실결제 없음 · 30일 체험이에요. 베타 기간은 정식 출시 전까지이고, 출시 일정은 아직 정해지지 않았어요. 정식 출시 후 팀 패스는 일정 1건에 3,900원(30일)이고 자동 갱신되지 않아요. 총무 1명이 결제하면 그 일정의 일행 최대 10명이 모두 해제됩니다. 가격·해지·환불 조건은 결제 화면에 표시됩니다.',
                },
                {
                  q: '알림(토스트)이 금방 사라져요 — 다시 보거나 유지하려면?',
                  a: '위쪽에 잠깐 뜨는 알림은 누르면 바로 닫히고, 0.4초 이상 길게 누르면 잠시 더 유지돼요. 오른쪽 × 버튼으로도 닫을 수 있어요. 처음 1~2번은 알림 아래에 조작법을 함께 보여 주고, 이 안내는 이 자주 묻는 질문에서 언제든 다시 볼 수 있어요.',
                },
                {
                  q: '영수증 스캔·AI 10초 코스는 진짜인가요?',
                  a: '지금은 체험용 예시 결과예요. 실제 영수증 인식(OCR)과 AI 10초 코스는 서버 연동 후 제공되고, 그때까지는 화면에 (샘플 체험)으로 표시됩니다.',
                },
                {
                  q: '오프라인에서 볼 수 있나요?',
                  a: '한 번 연 일정은 기기에 저장돼 비행기 모드에서도 열려요. 공유 링크·좋아요처럼 서버가 필요한 기능은 연결 후 지원됩니다.',
                },
                {
                  q: '환불은 어떻게 받나요?',
                  a: '정식 출시 후에는 결제한 경로가 처리해요 — 안드로이드 앱은 Google Play 정책에 따라 구매 후 7일 이내 청약철회가 가능하고, 아이폰 앱은 App Store에서 결제·환불하며, 웹은 웹에서 결제하고 환불은 고객센터로 요청해요. 마이페이지 → 구매 복원에서 결제 내역을 확인할 수 있어요. 그 전까지는 결제가 발생하지 않습니다.',
                },
              ]
            : [
                {
                  q: 'My plans suddenly disappeared',
                  a: 'This demo stores plans in this browser. Clearing browser data erases them, so save a backup from the Backup & restore card at the top of My page, and restore it from the same card.',
                },
                {
                  q: 'The share link will not open on my friend’s phone',
                  a: 'Send the newest link copied from the share sheet. The plan itself travels inside the link, so it opens on another phone. Live likes and RSVPs arrive once the server is connected.',
                },
                {
                  q: 'Will Team Pass charge me?',
                  a: 'Not now — it is a free beta trial with no payment. Beta runs until the official launch, whose date is not set yet. After release the Team Pass is ₩3,900 for one plan for 30 days and never auto-renews. One treasurer pays and up to 10 people on that plan are unlocked. Price, cancellation and refund terms appear on the checkout screen.',
                },
                {
                  q: 'Notifications (toasts) disappear quickly — how do I read or keep one?',
                  a: 'Tap a top toast to close it right away, or hold it for 0.4 seconds or more to keep it a little longer. The × button closes it too. The first one or two toasts show these controls underneath, and this answer stays here in the FAQ.',
                },
                {
                  q: 'Are receipt scan and the AI course real?',
                  a: 'They return sample results for now. Real receipt OCR and the AI course arrive with the server, and until then the screens are marked (sample).',
                },
                {
                  q: 'Can I use it offline?',
                  a: 'A plan you have opened is stored on the device and opens in airplane mode. Features that need the server, such as share links and likes, work after connecting.',
                },
                {
                  q: 'How do refunds work?',
                  a: 'After launch, each checkout path handles it — on the Android app you can withdraw within 7 days under Google Play policy; the iPhone app pays and refunds through the App Store; on the web you pay on the web and request refunds through the help center. Check payments in My page → Restore purchase. Nothing is charged before then.',
                },
              ]
          ).map((item) => (
            <details key={item.q} className="rounded-xl border border-[#EEF1F5] p-3">
              <summary className="cursor-pointer text-[12.5px] font-bold text-ink">{item.q}</summary>
              <p className="mt-1.5 text-[12px] leading-relaxed text-ink-soft">{item.a}</p>
            </details>
          ))}
        </div>
        <a
          href="mailto:dkdzlffptm@gmail.com?subject=%5B%EB%AA%A8%EC%95%84%ED%94%8C%EB%9E%9C%5D%20%EB%AC%B8%EC%9D%98"
          className="btn-primary mt-4 flex w-full items-center justify-center gap-1 py-3 text-[13px]"
        >
          <Mail size={15} /> {tr('답을 못 찾았어요 · 1:1 문의', "Didn't find an answer? Contact us")}
        </a>
      </Modal>

      <Modal open={businessOpen} onClose={() => setBusinessOpen(false)} label={tr('사업자 정보', 'Operator details')}>
        <h2 className="text-[17px] font-bold text-ink">{tr('운영자 정보', 'Operator details')}</h2>
        <div className="mt-3 space-y-1.5 rounded-xl bg-[#F7F8FA] p-3 text-[12px] leading-relaxed text-ink-soft">
          <p>{tr('서비스명: 모아플랜 (MoaPlan)', 'Service: MoaPlan')}</p>
          <p>{tr('운영: 박성우', 'Operator: Seongwoo Park')}</p>
          <p>{tr('고객센터: dkdzlffptm@gmail.com', 'Support: dkdzlffptm@gmail.com')}</p>
          <p>{tr('사업자등록번호: 정식 출시 전 등록 예정', 'Business registration: to be listed before release')}</p>
          <p>{tr('통신판매업 신고: 정식 출시 전 등록 예정', 'E-commerce licence: to be listed before release')}</p>
          <p>{tr('주소: 정식 출시 전 등록 예정', 'Address: to be listed before release')}</p>
        </div>
        <p className="mt-2 text-[10.5px] leading-relaxed text-ink-faint">
          {tr(
            '스토어 출시 전에 사업자등록·통신판매업 신고 정보를 채워 넣어야 심사에 문제가 없어요.',
            'Business registration and e-commerce licence details must be filled in before release to pass review.',
          )}
        </p>
        <button type="button" className="btn-primary mt-4 w-full py-3 text-[13px]" onClick={() => setBusinessOpen(false)}>
          {tr('확인', 'OK')}
        </button>
      </Modal>

      {/* v23.91 ④ — 복원 전 미리보기: 담긴 양과 저장 날짜를 먼저 보여 주고 '복원하기'를 눌러야 진행한다. */}
      <Modal open={Boolean(restorePreview)} onClose={() => setRestorePreview(null)} label={tr('복원 전 확인', 'Check before restoring')}>
        {restorePreview && (
          <div data-testid="restore-preview">
            <div className="flex items-center gap-2">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand">
                <Upload size={20} />
              </span>
              <h2 className="text-[17px] font-bold text-ink">{tr('이 백업을 복원할까요?', 'Restore this backup?')}</h2>
            </div>
            <p className="mt-2 text-[12.5px] leading-relaxed text-ink-soft">
              {tr(
                '복원하면 아래 내용이 새 일정으로 추가돼요. 지금 일정은 그대로 남아요.',
                'Restoring adds the items below as new plans. Your current plans stay as they are.',
              )}
            </p>
            {/* v23.206 ② — 다른 계정이 만든 백업도 같은 미리보기로: 출처 계정을 노란 줄로 알린다. */}
            {restorePreview.other && (
              <p
                className="mt-2 rounded-xl bg-[#FFF9EC] px-2.5 py-2 text-[11.5px] font-semibold leading-relaxed text-[#7A5A12]"
                data-testid="restore-preview-other"
              >
                {tr(
                  `${restorePreview.other.name}님이 만든 백업이에요 — 내 계정에 새 일정으로 추가돼요(기존 일정은 그대로)`,
                  `This backup was made by ${restorePreview.other.name} — added to my account as new plans (your existing plans stay)`,
                )}
                {restorePreview.other.handle ? ` (@${restorePreview.other.handle})` : ''}
              </p>
            )}
            {/* v23.206 ② — 같은 파일(지문)을 전에 복원했으면 노란 줄로 경고한다 — 그래도 복원은 가능. */}
            {restorePreview.duplicateAt ? (
              <p
                className="mt-2 rounded-xl bg-[#FFF9EC] px-2.5 py-2 text-[11.5px] font-semibold leading-relaxed text-[#7A5A12]"
                data-testid="restore-preview-duplicate"
              >
                {tr(
                  `이 파일로 이미 ${formatRestoreDay(restorePreview.duplicateAt)}에 복원했어요 — 다시 복원하면 일정이 한 벌 더 생겨요`,
                  `You already restored this file on ${formatRestoreDay(restorePreview.duplicateAt)} — restoring again adds a second copy`,
                )}
              </p>
            ) : null}
            <ul className="mt-2 space-y-1 rounded-xl bg-[#F7F8FA] p-3 text-[12px] leading-relaxed text-ink-soft" data-testid="restore-preview-summary">
              <li data-testid="restore-preview-date">
                {tr(
                  `저장 날짜 ${restorePreview.exportedAt ?? '알 수 없음'}`,
                  `Saved on ${restorePreview.exportedAt ?? 'unknown date'}`,
                )}
              </li>
              <li data-testid="restore-preview-count">
                {[
                  restorePreview.plans !== null ? tr(`일정 ${restorePreview.plans}건`, `${restorePreview.plans} plan(s)`) : null,
                  restorePreview.items ? tr(`장소 ${restorePreview.items}곳`, `${restorePreview.items} place(s)`) : null,
                  restorePreview.boards > 0 ? tr(`보관함 ${restorePreview.boards}개`, `${restorePreview.boards} board(s)`) : null,
                  restorePreview.savedPlaces > 0 ? tr(`내 장소 ${restorePreview.savedPlaces}곳`, `${restorePreview.savedPlaces} saved place(s)`) : null,
                ]
                  .filter(Boolean)
                  .join(' · ') || tr(`기기 저장 항목 ${restorePreview.entryCount}개`, `${restorePreview.entryCount} device entries`)}
              </li>
              {/*
               * v23.93 ⑧ — 복원될 일정 제목을 최대 3개까지 보여 주고 나머지는 '+ N건'으로 줄인다.
               * v23.94 ③ — Gemini Pro: 라벨과 제목이 한 줄에 이어져 시선 분리가 약했다.
               * 라벨을 작은 캡션 줄로 올리고, 제목 목록은 아래 별도 줄·흰 바탕·진한 글씨로 나눈다.
               */}
              {restorePreview.planTitles.length > 0 && (
                <li data-testid="restore-preview-titles" className="rounded-lg bg-white px-2.5 py-1.5 ring-1 ring-[#E6EBF1]">
                  <p className="text-[12px] font-bold tracking-tight text-ink-soft" data-testid="restore-preview-titles-label">
                    {tr('복원될 일정', 'Plans to restore')}
                  </p>
                  {/* v23.100 ③ — 가운뎃점(·) 나열이라 두 번째 제목이 '· 오사카…'로 시작해 구분이 약했다(Gemini Pro).
                      제목을 한 줄에 하나씩 불릿 목록으로 보여 주고, 3개를 넘는 몫만 마지막 줄에 '+ N건'으로 적는다. */}
                  <ul
                    className="mt-0.5 space-y-0.5 break-words text-[12.5px] font-semibold leading-snug text-ink"
                    data-testid="restore-preview-titles-list"
                  >
                    {restorePreview.planTitles.slice(0, 3).map((title, index) => (
                      <li key={`${index}-${title}`} className="flex items-start gap-1.5">
                        <span aria-hidden="true" className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-brand" />
                        <span className="min-w-0 flex-1">{title || tr('이름 없는 일정', 'Untitled plan')}</span>
                      </li>
                    ))}
                    {restorePreview.planTitles.length > 3 && (
                      <li className="text-ink-soft" data-testid="restore-preview-titles-more">
                        {tr(`+ ${restorePreview.planTitles.length - 3}건`, `+ ${restorePreview.planTitles.length - 3} more`)}
                      </li>
                    )}
                  </ul>
                </li>
              )}
            </ul>
            <div className="mt-4 flex gap-2">
              <button type="button" className="btn-ghost flex-1" onClick={() => setRestorePreview(null)} data-testid="restore-preview-cancel">
                {tr('취소', 'Cancel')}
              </button>
              <button
                type="button"
                className="btn-primary flex-1 py-3 text-[13px]"
                data-testid="restore-preview-confirm"
                onClick={() => {
                  const pending = restorePreview;
                  setRestorePreview(null);
                  void applyRestore(pending.entries, pending.data, pending.fingerprint);
                }}
              >
                {restorePreview.other || restorePreview.duplicateAt ? tr('그래도 복원', 'Restore anyway') : tr('복원하기', 'Restore')}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* v23.136 ③ — 게스트 로그아웃 확인(행동 시점 백업 연결): 게스트 + 일정 있음 + 백업 전일 때만 뜬다. */}
      <Modal
        open={logoutGuardOpen}
        onClose={() => setLogoutGuardOpen(false)}
        label={tr('게스트 로그아웃 확인', 'Confirm guest sign-out')}
      >
        <div data-testid="guest-logout-guard">
          <div className="flex items-center gap-2">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFF4DC] text-[#7A5200]">
              <AlertTriangle size={20} />
            </span>
            <h2 className="text-[17px] font-bold leading-snug text-ink">
              {tr('로그아웃하면 이 게스트 계정은 다시 열 수 없어요', 'Signing out closes this guest account for good')}
            </h2>
          </div>
          <p className="mt-3 rounded-xl bg-[#F6F8FB] px-3 py-2 text-[12.5px] leading-relaxed text-ink-soft" data-testid="guest-logout-guard-body">
            {tr(
              '일정은 이 기기에만 저장돼 있어요. 지금 백업 파일을 받아 두면 로그인 뒤 마이 › ‘백업 파일에서 복원’으로 옮길 수 있어요.',
              'Your plans live on this device only. Save a backup file now, then sign in and restore it from My page › Restore from backup file.',
            )}
          </p>
          <div className="mt-3 space-y-2">
            <button
              type="button"
              onClick={async () => {
                await exportBackup();
                setLogoutGuardOpen(false);
              }}
              disabled={backupBusy !== null}
              className="btn-primary disabled:opacity-50"
              data-testid="guest-logout-backup"
            >
              <Download size={15} /> {tr('백업 파일 저장', 'Save a backup file')}
            </button>
            <button
              type="button"
              onClick={() => {
                setLogoutGuardOpen(false);
                void doLogout();
              }}
              className="btn-secondary w-full"
              data-testid="guest-logout-anyway"
            >
              {tr('그냥 로그아웃', 'Sign out anyway')}
            </button>
          </div>
          <button
            type="button"
            onClick={() => setLogoutGuardOpen(false)}
            className="mt-2 w-full py-2 text-center text-[12px] font-semibold text-ink-soft underline underline-offset-2"
            data-testid="guest-logout-cancel"
          >
            {tr('취소', 'Cancel')}
          </button>
        </div>
      </Modal>

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        label={user.is_guest ? t('me.deleteGuestTitle') : tr('회원 탈퇴', 'Delete account')}
        dismissable={!deleting}
      >
        {step === 1 ? (
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FFECEE] text-[#B92F2F]">
                <AlertTriangle size={20} />
              </span>
              <h2 className="text-[17px] font-bold text-ink">
                {user.is_guest
                  ? tr('임시 계정 삭제 전 확인해 주세요', 'Please read before deleting the temp account')
                  : tr('회원 탈퇴 전 확인해 주세요', 'Please read before deleting your account')}
              </h2>
            </div>
            <ul className="mt-3 space-y-1.5 rounded-xl bg-[#FFF7F7] p-3 text-[12px] leading-relaxed text-[#8A2B2B]">
              {/* v23.166 ① — 06b 1단계 카운트 실측(디자인·UI 개편 34탄 · Gemini): 전에는 stats.plans/items(예시 일정까지 합산한 전체)를
                  '내 일정 3개와 장소 10곳'으로 적어, 06a 의 '내 일정 1개 · 모은 장소 1곳 + 예시 2개(장소 9곳)'와 어긋났다.
                  이제 '내 일정' 줄은 ownPlans/ownItems 만 세고, 실제로 함께 지워지는 예시 일정은 별도 줄로 분명히 적는다. */}
              {stats.ownPlans > 0 && (
                <li data-testid="delete-count-line">
                  · {stats.ownItems > 0
                    ? tr(`내 일정 ${stats.ownPlans}개와 장소 ${stats.ownItems}곳이 모두 삭제돼요.`, `Your ${stats.ownPlans} ${stats.ownPlans === 1 ? 'plan' : 'plans'} and ${stats.ownItems} ${stats.ownItems === 1 ? 'place' : 'places'} are deleted.`)
                    : tr(`내 일정 ${stats.ownPlans}개가 모두 삭제돼요.`, `Your ${stats.ownPlans} ${stats.ownPlans === 1 ? 'plan is' : 'plans are'} deleted.`)}
                </li>
              )}
              {stats.samplePlans > 0 && (
                <li data-testid="delete-sample-line">
                  · {tr(`예시 일정 ${stats.samplePlans}개(장소 ${stats.sampleItems}곳)도 함께 지워져요.`, `Sample plans (${stats.samplePlans} · ${stats.sampleItems} places) are deleted too.`)}
                </li>
              )}
              <li>· {tr('체크리스트, N빵 정산 내역도 함께 사라져요.', 'Checklists and split-the-bill records go too.')}</li>
              {/* v23.193 ④ — Gemini 낮음: 삭제 영향에 공동보관함 범위가 빠져 있었다. 실제 스키마(supabase/schema.sql):
                  stash_boards.owner_id → users ON DELETE CASCADE(내가 만든 보드와 stash_items 가 함께 삭제) ·
                  stash_board_members.user_id → users ON DELETE CASCADE(친구가 만든 보드의 내 멤버십만 빠지고 보드는 남는다). */}
              <li>· {tr('내가 만든 공동보관함과 담긴 장소도 함께 삭제돼요(친구가 만든 보관함은 남아요).', 'Shared boards you created and the places in them are deleted too (boards friends created stay).')}</li>
              <li>· {tr('공유 링크가 즉시 만료되어 친구도 볼 수 없어요.', 'Share links expire immediately, so friends lose access.')}</li>
              <li>· {tr('삭제된 데이터는 어떤 방법으로도 복구할 수 없어요.', 'Deleted data cannot be recovered in any way.')}</li>
            </ul>
            {/* v23.164 ③ — 되돌릴 수 없는 삭제 전에 백업 파일을 먼저 받아 둘 바로가기를 둔다(게스트 · 일정이 있을 때만).
                v23.165 ④ — 터치 타깃 36px→44px(3자 2차 평가 · Gemini: 44px 미달). */}
            {user.is_guest && stats.plans > 0 && (
              <button
                type="button"
                disabled={backupBusy === 'export'}
                onClick={() => void exportBackup()}
                className="mt-2 flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-white px-2 py-2 text-[12.5px] font-bold text-brand ring-1 ring-brand-200 active:bg-brand-50 disabled:opacity-60"
                data-testid="delete-backup-first"
              >
                <Download size={14} aria-hidden="true" />
                {backupBusy === 'export' ? tr('백업 만드는 중…', 'Preparing backup…') : tr('지우기 전에 백업 파일 저장', 'Save a backup file before deleting')}
              </button>
            )}
            <label className="mt-3 flex cursor-pointer items-start gap-2 rounded-xl border border-[#EEF1F5] p-3">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 accent-[#B92F2F]"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
              />
              <span className="text-[12px] leading-relaxed text-ink-soft">
                {user.is_guest
                  ? tr('위 내용을 확인했고, 게스트 데이터와 임시 계정이 영구 삭제되는 것에 동의합니다.', 'I understand the above and agree to permanently delete this guest data and temporary account.')
                  : tr('위 내용을 확인했고, 계정과 모든 데이터가 영구 삭제되는 것에 동의합니다.', 'I understand the above and agree to permanently delete my account and all data.')}
              </span>
            </label>
            <div className="mt-4 flex gap-2">
              <button type="button" className="btn-ghost flex-1" onClick={() => setDeleteOpen(false)}>
                {tr('취소', 'Cancel')}
              </button>
              <button
                type="button"
                disabled={!agreed}
                onClick={() => setStep(2)}
                /* v23.163 ① — 비활성 [계속] 은 중립 회색 톤으로 '꺼진 버튼'임을 분명히 하고, 빨간 강조는 동의해 활성화됐을 때만 준다.
                   v23.168 ④ — Gemini Pro: 밝은 회색 바탕 + 진한 글씨(#4E5968)가 활성 보조 버튼처럼 보였다.
                   바탕을 더 밝게(#F7F8FA) · 글씨를 한 단계 낮추고(#64707F · AA 4.78:1) 점선 테두리로 '빈 슬롯(꺼짐)'임을 드러낸다. */
                className="flex flex-1 items-center justify-center rounded-xl bg-[#B92F2F] py-3 text-[14px] font-bold text-white disabled:cursor-not-allowed disabled:bg-[#F7F8FA] disabled:text-[#64707F] disabled:outline disabled:outline-1 disabled:outline-dashed disabled:outline-offset-[-1px] disabled:outline-[#C9D2DC]"
              >
                {tr('계속', 'Continue')}
              </button>
            </div>
            {/* v23.163 ① — 체크 전 [계속]이 꺼져 있는 이유를 한 줄로(높이 고정으로 체크해도 출렁임 0). */}
            <p
              className="mt-1.5 min-h-[16px] text-center text-[12px] font-semibold leading-4 text-ink-mute"
              data-testid="delete-agree-hint"
            >
              {!agreed ? tr('위 동의 항목을 체크하면 계속할 수 있어요', 'Check the box above to continue') : ''}
            </p>
          </div>
        ) : (
          <div>
            <h2 className="text-[17px] font-bold text-ink">{user.is_guest ? tr('임시 계정 삭제 — 마지막 확인이에요', 'Temp account deletion — one last check') : tr('마지막 확인이에요', 'One last check')}</h2>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-soft">
              {user.is_guest
                ? tr('게스트 데이터를 영구 삭제하려면 아래에', 'To delete guest data for good, type')
                : tr('계정을 영구 삭제하려면 아래에', 'To delete your account for good, type')}{' '}
              {/* v23.166 ① — '삭제 를' 조사 앞 공백 제거(한국어는 조사를 붙여 쓴다 · 영어는 앞 공백을 영어 문자열에 둔다). */}
              <strong className="text-[#B92F2F]">{user.is_guest ? tr('삭제', 'DELETE') : tr('탈퇴', 'DELETE')}</strong>
              {tr('를 입력해 주세요.', ' below.')}
            </p>
            <input
              className="input mt-3"
              placeholder={user.is_guest ? tr('삭제', 'DELETE') : tr('탈퇴', 'DELETE')}
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              autoComplete="off"
            />
            <div className="mt-4 flex gap-2">
              {/* v23.166 01 — 2단계 빨간 버튼 '게스트 데이터 영구 / 삭제' 줄바꿈 해소(디자인·UI 개편 34탄 · Gemini):
                  '이전'을 글자 폭만큼(px-4) 줄여 빨간 버튼에 폭을 넘기고, 빨간 버튼은 한 줄(whitespace-nowrap)로 둔다. */}
              <button type="button" className="btn-ghost shrink-0 px-4" onClick={() => setStep(1)} disabled={deleting}>
                {tr('이전', 'Back')}
              </button>
              <button
                type="button"
                disabled={confirmText.trim() !== (user.is_guest ? tr('삭제', 'DELETE') : tr('탈퇴', 'DELETE')) || deleting}
                onClick={doDelete}
                data-testid="delete-confirm-btn"
                className="flex min-w-0 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-xl bg-[#B92F2F] py-3 text-[14px] font-bold text-white disabled:cursor-not-allowed disabled:bg-[#F7F8FA] disabled:text-[#64707F] disabled:outline disabled:outline-1 disabled:outline-dashed disabled:outline-offset-[-1px] disabled:outline-[#C9D2DC]"
              >
                <Trash2 size={15} /> {deleting ? tr('삭제 중…', 'Deleting…') : user.is_guest ? tr('게스트 데이터 영구 삭제', 'Delete guest data for good') : tr('계정 영구 삭제', 'Delete account for good')}
              </button>
            </div>
            {/* v23.163 ① — 입력 전 [영구 삭제]도 같은 중립 회색 톤 · 버튼이 켜지는 조건을 한 줄로 안내한다. */}
            <p
              className="mt-1.5 min-h-[16px] text-center text-[12px] font-semibold leading-4 text-ink-mute"
              data-testid="delete-confirm-hint"
            >
              {confirmText.trim() !== (user.is_guest ? tr('삭제', 'DELETE') : tr('탈퇴', 'DELETE'))
                ? tr(`위에 '${user.is_guest ? '삭제' : '탈퇴'}'를 입력하면 버튼이 켜져요`, 'Type DELETE above to enable the button')
                : ''}
            </p>
          </div>
        )}
      </Modal>

      <ProfileSetupModal
        open={profileOpen}
        user={user}
        onClose={() => setProfileOpen(false)}
        onDone={(next) => {
          setProfileOpen(false);
          onProfileUpdated?.(next);
        }}
      />
    </div>
  );
}

function MenuRow({
  icon,
  label,
  value,
  valueClassName = 'text-[11.5px] text-ink-faint',
  onClick,
  danger,
  testId,
  trailing = 'chevron',
}: {
  icon: React.ReactNode;
  label: string;
  value?: string;
  valueClassName?: string;
  onClick: () => void;
  danger?: boolean;
  testId?: string;
  /** v23.160 ② — 페이지가 열리지 않고 제자리에서 끝나는 행(이메일 복사)은 이동용 꺾쇠를 붙이지 않는다. */
  trailing?: 'chevron' | 'none';
}) {
  return (
    <button type="button" onClick={onClick} data-testid={testId} className="flex w-full items-center gap-3 px-4 py-3.5 text-left active:bg-[#F7F8FA]">
      <span className={danger ? 'text-[#B92F2F]' : 'text-ink-mute'}>{icon}</span>
      <span className={`flex-1 text-[13.5px] font-semibold ${danger ? 'text-[#B92F2F]' : 'text-ink'}`}>{label}</span>
      {value && <span className={valueClassName}>{value}</span>}
      {trailing === 'chevron' && <ChevronRight size={16} className="text-ink-faint" />}
    </button>
  );
}

function Divider() {
  return <div className="mx-4 h-px bg-[#F2F4F6]" />;
}

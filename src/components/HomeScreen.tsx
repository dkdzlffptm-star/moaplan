import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Archive,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CloudDownload,
  CloudOff,
  Crown,
  WifiOff,
  Eye,
  Info,
  Layers,
  MailPlus,
  MapPin,
  Plus,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UserPlus,
  Users,
  Vote,
  X,
} from 'lucide-react';
import { Logo } from './Logo';
import { BottomNav } from './BottomNav';
import { usePro } from '../lib/pro';
import { ProModal } from './ProModal';
import { GuestSaveSheet } from './GuestSaveSheet';
import { GuestRestorePrompt } from './GuestRestorePrompt';
import { SamplePlanSheet } from './SamplePlanSheet';
import { useToast } from './ui/Toast';
import { db, dataMode } from '../services/db';
import { supabase, supabaseEnabled } from '../services/supabaseClient';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { navigate } from '../lib/router';
import { formatDay, dday, todayISO, planDateLine } from '../lib/date';
import { planDestinationLabel, planTimezone } from '../lib/timezone';
import { splitPlansByEnd } from '../lib/planGroups';
import { isStarterPlan } from '../lib/starter';
import { starterDateCorrection } from '../lib/starterDates';
import { t, useLang, useTranslate } from '../lib/i18n';
import { OFFLINE_PACK_EVENT, listOfflinePacks, type OfflinePackMeta } from '../lib/offlinePack';
import { AI_FREE_TRIES, aiTriesLeft } from '../lib/freeLimits';
import { isStandalone } from '../lib/pwa';
import {
  clearGuestImportHint,
  clearRestorePromptSeen,
  markRestorePromptSeen,
  readGuestImportHint,
  readRestorePromptSeen,
  shouldOfferGuestImport,
  type GuestImportHint,
} from '../lib/guestImport';
import type { AppUser, Plan, PlanInvite } from '../types';
/* v23.59 ③ — 게스트 백업 한 줄이 '마지막 백업'을 사실대로 말하게 한다. */
import { backupAgeLabel, clearRestoreComplete, formatBackupDay, isBackupConfirmed, readLastBackupAt, readRestoreComplete } from '../lib/backupMemory';

type Filter = 'all' | 'daily' | 'travel';

/**
 * v23.84 ② — 홈 카드 레이아웃 통일: 히어로·목록 카드가 **같은 규칙**을 쓴다.
 *   · 상단 줄 오른쪽: 협업 상태(투표 N/0 · 일행 N/0) — 0 이면 흐린 ink-soft, 있으면 브랜드 강조
 *   · 아래 줄 끝: '예시' 알약(흰 바탕 + 옅은 테두리)
 *   · 오른쪽 아래: '일행 초대' 라벨 알약(두 카드 같은 클래스)
 */
const INVITE_PILL_CLASS =
  "absolute bottom-3 right-3 flex min-h-[34px] items-center gap-1 rounded-full border border-brand-200/70 bg-white px-3 text-[12px] font-bold text-brand-700 shadow-[0_2px_8px_rgba(49,134,255,0.14)] after:absolute after:-bottom-[5px] after:-top-[5px] after:left-0 after:right-0 after:content-[''] active:bg-brand-50";

/**
 * v23.144 ③ → v23.145 ①: 홈 카드·히어로가 쓰던 날짜 줄 규칙(당일이면 '· 당일' 꼬리 없이 날짜만)을
 * 공용 헬퍼 lib/date `planDateLine` 으로 옮겨 상세 헤더·공유·보관함·리포트까지 같은 규칙을 쓴다.
 */

const EXAMPLE_BADGE_CLASS =
  'shrink-0 rounded-full bg-white px-1.5 py-[1px] text-[12px] font-bold text-ink-soft ring-1 ring-[#DDE1E6]';

const FILTERS: { value: Filter; labelKey: string }[] = [
  { value: 'all', labelKey: 'home.filterAll' },
  { value: 'daily', labelKey: 'home.filterDaily' },
  { value: 'travel', labelKey: 'home.filterTravel' },
];

function DdayBadge({ plan }: { plan: Plan }) {
  // 해외 일정의 D-day 는 여행지 현지 날짜 기준 — 파리에서 이미 여행 중이면 '진행 중'이다.
  const info = dday(plan.start_date, plan.end_date, planTimezone(plan));
  const tone =
    info.tone === 'today'
      ? 'bg-brand text-white'
      : info.tone === 'ongoing'
        ? 'bg-[#E8F7EF] text-[#0B6E3B]'
        : info.tone === 'upcoming'
          ? 'bg-[#EEF5FF] text-brand-700'
          : 'bg-[#F2F4F6] text-ink-mute';
  return <span className={`chip ${tone} font-extrabold`}>{info.label}</span>;
}

/**
 * v23.168 ① — 일정 카드 썸네일 이모지.
 *   하루/모임 일정의 기본 이모지 '📅' 은 기기 글꼴이 고정된 영문 달력('July 17')으로 그려
 *   1월 2일 일정 옆에 두면 날짜가 틀린 것처럼 읽힌다(Gemini Pro 2차).
 *   '📅' 은 일정 시작일의 '월 / 일' 미니 달력 타일로 바꾸고, 여행 이모지('✈️') 등은 그대로 둔다.
 */
function PlanEmoji({ emoji, startDate }: { emoji: string; startDate?: string | null }) {
  const tr = useTranslate();
  if (emoji !== '📅' || !startDate) return <>{emoji}</>;
  const m = /^\d{4}-(\d{2})-(\d{2})/.exec(startDate);
  if (!m) return <>{emoji}</>;
  const month = Number(m[1]);
  const day = Number(m[2]);
  const MONTH_EN = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  return (
    <span className="flex flex-col items-center justify-center leading-none" data-testid="plan-date-tile" aria-hidden="true">
      <span className="rounded-[5px] bg-brand px-1.5 py-[1px] text-[12px] font-extrabold leading-[13px] text-white">
        {tr(`${month}월`, MONTH_EN[month - 1] ?? String(month))}
      </span>
      <span className="mt-[1px] text-[20px] font-black leading-[20px] tracking-[-0.04em] text-ink">{day}</span>
    </span>
  );
}

function PlanCard({
  plan,
  count,
  isShared,
  ended,
  onOpen,
  onShare,
}: {
  plan: Plan;
  count: number;
  isShared: boolean;
  /** 종료된 일정 묶음 — 썸네일을 살짝 죽여 다가오는 일정과 눈으로 구분한다 */
  ended?: boolean;
  onOpen: () => void;
  /** 카드에서 바로 일행 초대(공유 시트)로 — v23.41 */
  onShare?: () => void;
}) {
  const tr = useTranslate();
  /* v23.75 ⑤ — 홈 카드에서도 협업 흐름을 알아보게: 열린 장소 투표·초대한 일행 수(있을 때만). */
  const openPolls = (plan.polls ?? []).filter((p) => !p.closed).length;
  const guests = (plan.share_guests ?? []).length;
  /* v23.114 ① — 예시(시드) 일정도 실제 수치 그대로 보여 준다. v23.112 의 표시 전용 예시 수치(투표 3 · 일행 2)는
     실제 활동이 없는데 협업 수치를 지어낸 것처럼 읽혀 '허위 사회적 증거' 지적을 받았다 → 진짜 값(0 · 0)으로 되돌린다.
     '예시' 배지와 0 상태 힌트가 예시 일정임을 그대로 알린다. */
  const shownPolls = openPolls;
  const shownGuests = guests;
  // 포토북 대표사진(★)이 있으면 이모지 대신 그 사진을 카드 썸네일로 보여 준다.
  const cover = plan.cover_photo_id
    ? (plan.photos ?? []).find((p) => p.id === plan.cover_photo_id && p.data_url)
    : undefined;
  // 저장소 정리 등으로 사진 데이터가 사라졌으면 깨진 이미지 대신 이모지를 보여 준다.
  const [coverBroken, setCoverBroken] = useState(false);
  return (
    <div className="relative">
    <button
      type="button"
      onClick={onOpen}
      className="list-card press block w-full px-4 py-3.5 text-left"
      data-testid={ended ? 'plan-card-ended' : 'plan-card'}
      data-ended={ended ? '1' : '0'}
    >
      <div className="flex items-start gap-3.5">
        <div
          className={`flex h-[54px] w-[54px] shrink-0 items-center justify-center overflow-hidden rounded-[18px] bg-gradient-to-br from-white via-[#F0F7FF] to-[#EFEAFF] text-[27px] ring-1 ring-[#E1EBFB] ${
            ended ? 'saturate-[0.55]' : ''
          }`}
        >
          {cover?.data_url && !coverBroken ? (
            <img
              src={cover.data_url}
              alt={cover.caption || plan.title}
              className="h-full w-full object-cover object-top"
              data-testid="plan-cover-thumb"
              onError={() => setCoverBroken(true)}
            />
          ) : (
            <PlanEmoji emoji={plan.emoji} startDate={plan.start_date} />
          )}
        </div>
        <div className="min-w-0 flex-1">
          {/* v23.148 ③ — 배지가 몰릴 때(공유받음 + 투표·일행) 협업 상태가 좁은 칸에 갇혀 '투표 1 / 일행 2' 로 쪼개지던 것:
              상단 줄을 flex-wrap 으로 열고 오른쪽 협업 상태를 shrink-0·줄바꿈 없음으로 묶어 통째로 다음 줄에 내린다. */}
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 max-[380px]:gap-x-1">
            <DdayBadge plan={plan} />
            <span
              className={`chip ${
                plan.kind === 'travel' ? 'bg-[#EEF0FF] text-[#4B45C6]' : 'bg-[#F2F4F6] text-ink-soft'
              }`}
            >
              {plan.kind === 'travel' ? t('home.filterTravel') : t('home.filterDaily')}
            </span>
            {isShared && (
              <span className="chip bg-[#FFF4E5] text-[#7A5200]" data-testid="plan-shared-badge">
                {t('home.sharedBadge')}
              </span>
            )}
            {/*
              v23.84 ② — 홈 카드 레이아웃 통일: 히어로와 같은 자리(상단 줄 오른쪽)에 협업 상태를 모은다.
              v23.76 ④·v23.78 ③·v23.81 03 — 0 이면 흐린 보조 힌트('투표 0'·'일행 0', 12px ink-soft ink-soft 고대비),
              있으면 같은 자리에서 브랜드 색으로 강조한다(메타 줄은 항목 수·예시 알약만).
              v23.107 ③ — 360px 에서 오사카 카드의 '투표 0'·'일행 0' 이 2줄로 갈라지던 것: ≤380px 에서만
              칩 사이 간격을 gap-1(4px)·gap-x-1 로 좁혀 한 줄에 유지한다(390px 이상은 그대로).
            */}
            <span className="ml-auto flex shrink-0 items-center gap-x-1.5 whitespace-nowrap text-[12px] max-[380px]:gap-x-1">
              {shownPolls > 0 && (
                <span
                  className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-brand-700"
                  data-testid="plan-card-poll-badge"
                >
                  <Vote size={12} /> {tr(`투표 ${shownPolls}`, `Vote ${shownPolls}`)}
                </span>
              )}
              {shownPolls === 0 && (
                <span
                  className="inline-flex shrink-0 items-center rounded-full border border-dashed border-[#C9D2DC] bg-white px-1 text-[12px] font-medium leading-4 text-ink-soft"
                  data-testid="plan-card-poll-zero"
                  title={tr('아직 장소 투표가 없어요 — 일정에서 장소 투표를 만들어 보세요', 'No place vote yet — create one in the plan')}
                >
                  {tr('투표 전', 'No vote')}
                </span>
              )}
              {shownGuests > 0 && (
                <span
                  className="inline-flex shrink-0 items-center gap-0.5 font-medium text-brand-700"
                  data-testid="plan-card-people-badge"
                >
                  <Users size={12} /> {tr(`일행 ${shownGuests}`, `Crew ${shownGuests}`)}
                </span>
              )}
              {shownGuests === 0 && (
                <span
                  className="inline-flex shrink-0 items-center rounded-full border border-dashed border-[#C9D2DC] bg-white px-1 text-[12px] font-medium leading-4 text-ink-soft"
                  data-testid="plan-card-people-zero"
                  title={tr('아직 초대한 일행이 없어요 — 일행 초대 버튼으로 함께 짜 보세요', 'No crew invited yet — invite people to plan together')}
                >
                  {tr('초대 전', 'No crew')}
                </span>
              )}
            </span>
          </div>
          <h3 className="mt-1.5 truncate text-[17px] font-bold leading-snug tracking-[-0.02em] text-ink">{plan.title}</h3>
          <p className="mt-0.5 truncate text-[13px] font-medium leading-[18px] text-ink-soft">{planDateLine(plan)}</p>
          {/* v23.86 ② — 메타 줄 간격 정돈: 줄 간격 gap-y-1(4px)·line-height 16px·아이콘과 글자 사이 gap-1 로 목록 카드 기준을 통일. */}
          {/* v23.107 ③ — 360px 에서 메타 줄의 '예시' 알약이 아래 줄로 떨어지던 것: ≤380px 에서만 gap-x-1 로 좁혀 한 줄(오사카 목적지 45 + 항목 6개 56 + 예시 32 + 간격 8 = 141 ≤ 146)로 유지. */}
          {/* v23.170 ③ — '장소 N곳' 아이콘 통일(디자인·UI 개편 38탄 · Gemini): 목록 카드만 흐린 CalendarPlus 를 써서
              히어로 카드·부산 카드의 파란 핀과 달랐다. 장소 수는 히어로와 같은 파란 MapPin 으로 맞추고,
              목적지 글자는 핀 없이 둔다(핀이 같은 줄에 둘이 되지 않게 · 04b 에서 두 줄로 겹치던 핀도 이 규칙으로 사라진다). */}
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 pr-[48px] text-[12px] font-medium leading-4 text-ink-mute max-[380px]:gap-x-1">
            {plan.destination && (
              <>
                <span className="inline-flex min-w-0 items-center">
                  <span className="truncate font-semibold text-ink-soft" aria-label={tr(`목적지 ${planDestinationLabel(plan)}`, `Destination ${planDestinationLabel(plan)}`)}>{planDestinationLabel(plan)}</span>
                </span>
                {/* v23.171 ① — 목적지와 '📍 장소 N곳' 사이에 가운뎃점 구분자(히어로 메타 줄과 같은 규칙). */}
                <span aria-hidden="true" className="shrink-0 text-ink-faint">·</span>
              </>
            )}
            <span className="inline-flex items-center gap-1">
              <MapPin size={11} className="shrink-0 text-brand" aria-hidden="true" /> {t('home.itemCount', { count })}
            </span>
            {/* v23.73 ④·v23.84 ② — '예시' 알약은 아래 메타 줄 끝, 히어로와 같은 모양. */}
            {isStarterPlan(plan) && (
              <span className={EXAMPLE_BADGE_CLASS} data-testid="plan-example-badge">
                {t('home.exampleBadge')}
              </span>
            )}
          </div>
        </div>
        <ChevronRight size={18} className="mt-4 shrink-0 text-ink-faint" />
      </div>
    </button>
    {/* 카드에서 바로 일행 초대 — 카드 버튼과 겹치지 않는 형제 버튼(중첩 button 금지) */}
    {onShare && (
      <button
        type="button"
        onClick={onShare}
        aria-label={tr(`${plan.title} 일행 초대`, `Invite people to ${plan.title}`)}
        data-testid="plan-share-quick"
        className={INVITE_PILL_CLASS}
      >
        <UserPlus size={13} />
        {tr('일행 초대', 'Invite')}
      </button>
    )}
    </div>
  );
}

export function HomeScreen({
  user,
  onOpenPlan,
  onNewPlan,
  onOpenAi,
  onSharePlan,
}: {
  user: AppUser;
  onOpenPlan: (plan: Plan) => void;
  onNewPlan: () => void;
  onOpenAi: () => void;
  /** 카드·히어로의 초대 버튼 — 일정 화면을 열면서 공유 시트까지 띄운다(v23.41) */
  onSharePlan: (plan: Plan) => void;
}) {
  const [plans, setPlans] = useState<Plan[] | null>(null);
  /* v23.206 ② — 일시 오류를 빈 화면(첫 일정 만들기)처럼 그리지 않기 위한 오류 상태·온라인 상태. */
  const [loadError, setLoadError] = useState(false);
  const [online, setOnline] = useState<boolean>(() => (typeof navigator !== 'undefined' ? navigator.onLine !== false : true));
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [filter, setFilter] = useState<Filter>('all');
  const [proOpen, setProOpen] = useState(false);
  /** v23.47 ① — '이 기기에 저장 중' 칩 → 저장·백업 안내 시트 */
  const [saveSheetOpen, setSaveSheetOpen] = useState(false);
  /* 마지막 백업 시각 — 마이 › 고급에서 백업을 마치고 홈으로 돌아오면 그 자리에서 새 값으로 다시 그려진다. */
  const lastBackupAt = user.is_guest ? readLastBackupAt() : null;
  /* v23.70 ① — 백업 저장·로그인·복원 상태를 각각 구분해 보여 주기 위한 기기 기억(서버 조회 없음). */
  const lastBackupConfirmed = user.is_guest ? isBackupConfirmed(lastBackupAt) : false;
  const deviceBackupAt = readLastBackupAt();
  /**
   * v23.54 ② — 게스트로 쓰다가 다른 계정으로 로그인한 직후, '게스트 일정 가져오기'(백업 파일 복원) 안내.
   * 자동 이관은 하지 않는다(보류 항목) — 이미 있는 백업 파일 복원 줄을 열어 주기만 한다.
   */
  const [guestImportHint, setGuestImportHint] = useState<GuestImportHint | null>(() => readGuestImportHint());
  /* v23.169 ① — 복원을 마치면 applyRestore 가 전환 기록(guestImport.v1)을 지워, '게스트 일정 가져오기' 안내가
     사라지면서 04d 복원 완료 카드('게스트 일정 복원을 마쳤어요')도 영영 뜨지 않았다(v23.168 이 성공 직후 상태를
     만들었지만 실제 흐름에서는 도달할 수 없는 상태였다). 복원 완료 기록(restoreComplete)이 남아 있으면
     계정 사용자에게 그 카드를 계속 보여 주고, [확인] 을 누를 때 기록까지 지운다. */
  const restoreComplete = user.is_guest ? null : readRestoreComplete();
  const offerGuestImport = shouldOfferGuestImport(user, guestImportHint) || Boolean(restoreComplete);
  /* v23.70 ① — 로그인 직후 '복원 남음/완료'를 구분해 보여 주기 위한 기기 기억. */
  /* v23.165 ① — 교차리뷰 [중]1: 복원 완료(restoreComplete)인데 백업 기억(deviceBackupAt)이 비어 있으면
     1단계가 '저장 전'으로 남아 3칸 색·문구가 어긋났다. 복원까지 끝났으면 1·2·3 모두 완료로 본다. */
  const importBackupDone = Boolean(deviceBackupAt || restoreComplete);
  /*
   * v23.81 ① — 로그인 직후 1회성 복원 안내 시트. 전환 상황(다른 게스트 uid → 로그인 계정)에서
   * 기기에 백업 파일이 있고 아직 복원을 마치지 않았을 때, 홈 위에 한 번만 띄운다(자동 이관 아님).
   */
  const [restorePromptOpen, setRestorePromptOpen] = useState(false);
  useEffect(() => {
    if (!offerGuestImport || !deviceBackupAt || restoreComplete) return;
    if (readRestorePromptSeen()) return;
    markRestorePromptSeen();
    setRestorePromptOpen(true);
  }, [offerGuestImport, deviceBackupAt, restoreComplete]);
  const goGuestImport = () => {
    try {
      sessionStorage.setItem('moaplan.me.openAdvanced', '1');
      sessionStorage.setItem('moaplan.me.focusRestore', '1');
    } catch {
      /* 저장소를 못 써도 마이로는 간다 */
    }
    clearGuestImportHint();
    setGuestImportHint(null);
    navigate('/me');
  };
  const dismissGuestImport = () => {
    clearGuestImportHint();
    /* v23.169 ① — [확인]·닫기로 카드를 닫으면 복원 완료 기록도 함께 지워 새로 고침 뒤 되살아나지 않게 한다. */
    clearRestoreComplete();
    /* v23.109 ④ — 홈의 가져오기 안내를 닫으면 마이의 전환 안내(체크리스트)도 함께 거둔다(1회 복원 시트 기록까지 정리). */
    clearRestorePromptSeen();
    setGuestImportHint(null);
  };
  /**
   * v23.51 ② — 첫 실행 '샘플 일정 둘러보기'.
   *   일정이 하나도 없는 첫 화면에서 앱이 무엇을 보여 주는지 알 수 없다는 3자 공통 지적에,
   *   DB에 아무것도 쓰지 않는 **화면 체험 시트**로 답한다(정산 '예시로 채워보기'와 같은 방식).
   */
  const [sampleOpen, setSampleOpen] = useState(false);
  /** 이 기기에 저장한 오프라인 팩 — 서버에 못 붙어도 여기서 일정으로 들어갈 수 있다. */
  const [offlinePacks, setOfflinePacks] = useState<OfflinePackMeta[]>(() => listOfflinePacks(user.id));
  const [invites, setInvites] = useState<PlanInvite[]>([]);
  const [inviteBusy, setInviteBusy] = useState<string | null>(null);
  /**
   * 종료된 일정 묶음 펼침 상태 — null 이면 '다가오는 일정이 없을 때만 펼침' 기본값을 따른다.
   * 일정을 열었다 돌아와도 사용자가 고른 상태가 유지되도록 이번 탭(sessionStorage)에 남긴다.
   */
  const [endedOverride, setEndedOverride] = useState<boolean | null>(() => {
    try {
      const saved = sessionStorage.getItem('moaplan.home.ended.v1');
      return saved === '1' ? true : saved === '0' ? false : null;
    } catch {
      return null;
    }
  });
  const toggleEnded = (next: boolean) => {
    setEndedOverride(next);
    try {
      sessionStorage.setItem('moaplan.home.ended.v1', next ? '1' : '0');
    } catch {
      /* 저장하지 못해도 이번 화면에서는 동작한다 */
    }
  };
  /** 현지 날짜가 바뀌면(자정·시간대 이동) 묶음을 다시 계산하기 위한 현재 시각. */
  const [nowTick, setNowTick] = useState(() => new Date());
  const [guideOpen, setGuideOpen] = useState(() => {
    try {
      return localStorage.getItem('moaplan.guide.v1') !== 'done';
    } catch {
      return true;
    }
  });
  /**
   * v23.99 ④ — 예시(샘플) 일정 접기 상태. null 이면 기본값(내 일정이 있으면 접힘, 예시만 있으면 펼침)을 따른다.
   * 예시 일정은 AI 코스 아래로 내려 첫 화면 밀도를 낮춘다(04b Gemini Pro 지적: 3개 카드 누적).
   */
  const [exampleOverride, setExampleOverride] = useState<boolean | null>(null);
  /**
   * v23.141 ② — 홈 하단 링크 줄 무게중심: 우측 104px(FAB 자리) 비움을 'FAB 와 실제로 겹칠 수 있는 순간'에만 적용한다.
   * v23.140 까지는 항상 비워, 00-home 처럼 링크 줄이 FAB 띠 밖에 있을 때도 왼쪽으로 약 51px 쏠려 보였다.
   * 링크 줄과 `+ 새 일정` FAB 의 세로 띠가 24px 안으로 들어오면(스크롤 중 FAB 아래를 지날 때 등) pr-[104px] 를 켜고,
   * 그 밖에는 화면 가운데 정렬로 둔다. 세로 띠가 닿기 24px 전에 먼저 켜므로 스크롤 중에도 겹침 0 .
   */
  const footerRowRef = useRef<HTMLDivElement | null>(null);
  const fabRef = useRef<HTMLButtonElement | null>(null);
  const [footerNearFab, setFooterNearFab] = useState(false);
  const measureFooterNearFab = useCallback(() => {
    const row = footerRowRef.current;
    const fab = fabRef.current;
    if (!row || !fab) {
      setFooterNearFab(false);
      return;
    }
    const r = row.getBoundingClientRect();
    const f = fab.getBoundingClientRect();
    const near = r.top < f.bottom + 24 && r.bottom > f.top - 24;
    setFooterNearFab((prev) => (prev === near ? prev : near));
  }, []);
  useEffect(() => {
    measureFooterNearFab();
    window.addEventListener('scroll', measureFooterNearFab, { passive: true });
    window.addEventListener('resize', measureFooterNearFab);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => measureFooterNearFab()) : null;
    if (ro) {
      /* html·body 는 뷰포트 높이(844)로 고정돼 내용 변화에 반응하지 않는다 — 실제 내용 상자(main)를 지켜본다.
         일정 목록·펼침·필터·안내 띠 변화로 main 높이가 바뀌면 그 자리에서 다시 잰다(교차검증 [중] 반영: 렌더마다 재는 효과를 걷어냄). */
      ro.observe(document.documentElement);
      ro.observe(document.body);
      const mainEl = footerRowRef.current?.closest('main') ?? document.querySelector('main');
      if (mainEl) ro.observe(mainEl);
    }
    return () => {
      window.removeEventListener('scroll', measureFooterNearFab);
      window.removeEventListener('resize', measureFooterNearFab);
      ro?.disconnect();
    };
  }, [measureFooterNearFab]);
  /* 렌더마다 다시 재던 useEffect 는 Gemini 교차검증 [중] 반영으로 걷어냈다 —
     일정 목록·펼침·필터 변화는 document.body ResizeObserver 가, 스크롤은 scroll 리스너가 맡는다. */
  const toast = useToast();
  const pro = usePro();
  const tr = useTranslate();
  useLang();
  /** v23.49 ④ — 무료 AI 코스 한도를 홈 카드에서 숫자로 공개한다(계정당 N회). 팀 패스면 무제한. */
  const aiFreeLeft = aiTriesLeft(user.id, Boolean(pro));
  /**
   * v23.44 ① — 실서버 게스트에게는 **상시 1줄 배너를 두지 않는다**.
   *
   * v23.42 에서 배너를 저장 위치 안내로 바꾸고 v23.43 에서 로그인 안내를 마이로 모았지만,
   * 외부 평가는 계속 "게스트 데이터 신뢰"를 8점 병목으로 꼽으면서 한쪽에서는 "경고가 상시 붙어
   * 피로하다"(Gemini), 다른 쪽에서는 "홈에 기기 간 이어짐 안내가 없어 모른 채 만든다"(Claude)고
   * 서로 반대로 지적했다. 두 지적을 함께 줄이는 방법은 **처음 한 번만 말하는 것**이다:
   * 게스트 첫 진입에 토스트로 저장 위치 + 기기 이동 방법을 한 문장으로 알리고, 그 뒤로는 조용히 둔다.
   * 데모 모드(환경변수 없는 미리보기 빌드)는 실제 사용자가 아니므로 '데모' 표시 한 줄을 그대로 둔다.
   */
  const guestLive = dataMode !== 'demo' && user.is_guest;
  /* v23.114 ④ — 슬림 1줄 띠에서도 상태 문구의 의미를 잃지 않도록 접근성 이름(sr-only·aria-label·title)에 담는다. */
  const guestBackupStateText = lastBackupAt
    ? tr(
        `마지막 백업 ${formatBackupDay(lastBackupAt)}(${backupAgeLabel(lastBackupAt)}) · 기기를 바꿔도 이어가요`,
        `Last backup ${formatBackupDay(lastBackupAt)} (${backupAgeLabel(lastBackupAt)}) · restores on a new device`,
      )
    : tr('아직 백업한 적 없어요 · 한 번 받아 두면 새 기기에서도 이어가요', 'No backup yet · one file carries it to a new device');

  const dismissGuide = () => {
    setGuideOpen(false);
    try {
      localStorage.setItem('moaplan.guide.v1', 'done');
    } catch {
      /* 저장을 못 해도 이번 화면에서는 닫힌다 */
    }
  };

  /*
   * v23.44 ① — 게스트 첫 진입 한 번만: "이 브라우저에 저장돼요 · 기기를 바꾸면 마이에서 Google 연결".
   * 로그인 화면의 '둘러보기 모드로 시작합니다' 토스트가 먼저 뜨므로 1.2초 뒤에 이어서 띄운다
   * (토스트는 하나만 보이므로 겹쳐 덮어쓰지 않게 순서를 준다). 브라우저당 1회만 — 이후 진입은 조용하다.
   */
  useEffect(() => {
    if (!guestLive) return;
    let seen = false;
    try {
      seen = localStorage.getItem('moaplan.storeNotice.v1') === 'done';
    } catch {
      seen = false;
    }
    if (seen) return;
    try {
      localStorage.setItem('moaplan.storeNotice.v1', 'done');
    } catch {
      /* 저장을 못 하면 이번 진입에서만 보인다 */
    }
    const timer = window.setTimeout(() => {
      toast.show(
        tr(
          '이 브라우저에 저장돼요 · 기기를 바꾸려면 마이에서 백업·로그인',
          'Saved in this browser · to switch devices, back up and sign in from My page',
        ),
        'default',
        { duration: 6000 },
      );
    }, 1200);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guestLive]);

  // 자정이 지나면 어제 끝난 일정이 '종료'로 넘어간다 — 홈을 열어 둔 채로도 묶음이 맞게 바뀌도록
  // 1분마다 현재 시각을 갱신하고, 화면으로 돌아올 때도 즉시 다시 계산한다.
  useEffect(() => {
    const tick = () => setNowTick(new Date());
    const timer = window.setInterval(tick, 60_000);
    const onVisible = () => {
      if (document.visibilityState !== 'hidden') tick();
    };
    window.addEventListener('focus', tick);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', tick);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  useEffect(() => {
    const refresh = () => setOfflinePacks(listOfflinePacks(user.id));
    window.addEventListener(OFFLINE_PACK_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(OFFLINE_PACK_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [user.id]);

  /*
   * v23.206 ② — 홈 로드 상태. 예전에는 db.listPlans() 예외가 setPlans([]) → '첫 일정 만들기'(home-empty)로 그려져
   * 일시 장애를 데이터 없음처럼 보여 줬고 재시도 버튼도 없었다. 이제 실패는 loadError 로 분리해
   * 오류 카드(home-load-error)와 [다시 불러오기]를 보여 주고, 오프라인이면 슬림 띠(home-offline-strip)를 켠다.
   */
  const aliveRef = useRef(true);
  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);
  const loadPlans = useCallback(async (announce = false) => {
    try {
      let list = await db.listPlans();
      if (!aliveRef.current) return;
      // 실서버 신규 사용자: 첫 화면이 비어 있지 않도록 기본 샘플 일정을 한 번만 만든다.
      if (list.length === 0 && dataMode === 'supabase') {
        const created = await db.seedStarterPlans().catch(() => 0);
        if (created > 0) {
          list = await db.listPlans();
          if (!aliveRef.current) return;
          /*
           * v23.206 ① — D-20 vs D-21 불일치 해소: 서버 RPC 는 Postgres current_date(UTC) 기준으로 날짜를 박아
           * KST 00:00~09:00 등 기기 로컬 날짜와 UTC 가 다른 시간에 시드한 일정이 하루 어긋난다.
           * 막 만든 시작 일정에 한해 기기 오늘 기준 날짜(오사카 +21일 · 성수동 다음 토요일)로 바로잡는다.
           */
          const today = todayISO();
          const fixes = list
            .filter((plan) => isStarterPlan(plan))
            .map((plan) => ({ plan, fix: starterDateCorrection(plan, today) }))
            .filter((row): row is { plan: (typeof list)[number]; fix: NonNullable<ReturnType<typeof starterDateCorrection>> } => Boolean(row.fix));
          if (fixes.length > 0) {
            const updatedRows = await Promise.all(
              fixes.map(async ({ plan, fix }) => {
                try {
                  return await db.updatePlan(plan.id, fix);
                } catch {
                  return plan;
                }
              }),
            );
            const byId = new Map(updatedRows.map((p) => [p.id, p]));
            list = list.map((p) => byId.get(p.id) ?? p);
          }
        }
      }
      setPlans(list);
      setLoadError(false);
      const pairs = await Promise.all(
        list.map(async (plan) => [plan.id, (await db.listItems(plan.id)).length] as const),
      );
      if (!aliveRef.current) return;
      setCounts(Object.fromEntries(pairs));
      if (announce) {
        toast.show(tr('인터넷이 연결돼 최신으로 다시 불러왔어요', 'Back online — reloaded the latest'), 'success');
      }
    } catch {
      if (!aliveRef.current) return;
      /* 불러오기 실패를 빈 화면으로 그리지 않는다(홈 오류 카드 + 다시 불러오기). */
      setPlans([]);
      setLoadError(true);
    }
  }, [toast, tr]);

  useEffect(() => {
    void loadPlans();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // v23.206 ② — 온라인/오프라인 변화 구독: 오프라인이면 슬림 띠를 켜고, 연결이 돌아오면 자동으로 다시 불러온다.
  useEffect(() => {
    const onOnline = () => {
      setOnline(true);
      void loadPlans(true);
    };
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [loadPlans]);

  const retryLoad = () => {
    setLoadError(false);
    setPlans(null);
    void loadPlans();
  };

  // @아이디로 받은 초대 — 홈에 바로 보여 주고 수락/거절할 수 있다.
  // v10: Supabase Realtime 으로 내 초대(plan_invites.invitee_id)를 즉시 수신한다.
  //      (v9.9 결함 L4: 포커스·새로고침 때만 목록을 다시 읽어 초대 카드가 늦게 떴다.)
  const inviteCount = useRef(0);
  useEffect(() => {
    let alive = true;
    const load = (announce = false) => {
      db.listMyInvites()
        .then((rows) => {
          if (!alive) return;
          const gained = rows.length > inviteCount.current;
          inviteCount.current = rows.length;
          setInvites(rows);
          if (announce && gained) {
            const first = rows[0];
            toast.show(
              tr(
                `새 초대가 도착했어요 · ${first?.inviter_name ?? '일행'}님의 '${first?.title ?? '일정'}'`,
                `New invitation · ${first?.inviter_name ?? 'someone'} invited you to '${first?.title ?? 'a plan'}'`,
              ),
              'success',
            );
          }
        })
        .catch(() => undefined);
    };
    load();
    const onFocus = () => load();
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);

    // 실서버: 내 앞으로 들어온 초대를 Realtime 으로 즉시 반영(새로고침 없이 카드 표시).
    let channel: RealtimeChannel | null = null;
    if (supabaseEnabled && supabase) {
      channel = supabase
        .channel(`moaplan-invites-${user.id}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'plan_invites', filter: `invitee_id=eq.${user.id}` },
          () => load(true),
        )
        .subscribe();
    }

    return () => {
      alive = false;
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
      if (channel && supabase) void supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.id]);

  const respondInvite = async (invite: PlanInvite, accept: boolean) => {
    setInviteBusy(invite.id);
    try {
      const joined = await db.respondInvite(invite.id, accept ? 'accept' : 'decline');
      setInvites((prev) => prev.filter((row) => row.id !== invite.id));
      if (accept && joined) {
        toast.show(tr(`${invite.inviter_name}님의 일정에 참여했어요.`, `You joined ${invite.inviter_name}'s plan.`), 'success');
        onOpenPlan(joined);
      } else {
        toast.show(tr('초대를 거절했어요.', 'Invite declined.'));
      }
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('초대를 처리하지 못했어요.', 'Could not handle the invite.'), 'error');
    } finally {
      setInviteBusy(null);
    }
  };

  /** 다가오는 일정은 시작일 순, 종료된 일정은 최근에 끝난 순 — 필터·히어로 모두 이 순서를 쓴다. */
  const allGroups = splitPlansByEnd(plans ?? [], nowTick);
  const sorted = [...allGroups.upcoming, ...allGroups.ended];

  const visible = sorted.filter((p) => filter === 'all' || p.kind === filter);
  /** v23.1: 다가오는 일정과 종료된 일정을 따로 묶는다(현지 날짜 기준). */
  const groups = splitPlansByEnd(visible, nowTick);
  const endedOpen = endedOverride ?? groups.upcoming.length === 0;
  /**
   * 안내 배너 한 줄 — '이 일정이 어디에 저장되나'(v23.42 ①·③).
   * 데모·게스트·계정 로그인 세 경우의 실제 저장 위치가 다르므로 각각 다른 말을 한다.
   *
   * v23.43 ①: 이 줄은 **저장 위치만** 말한다. '로그인하면 기기 간 동기화' 같은 로그인 전환 안내는
   * 마이페이지 노란 배너(guest-save-warning) 한 곳에 모은다 — 같은 말이 홈 상단·하단에 두 번 나와
   * "경고가 두 번 반복된다"는 외부 평가(3곳 중 2곳) 지적을 받은 자리다.
   */
  const storeNote =
    dataMode === 'demo'
      ? tr('데모 · 이 브라우저에만 저장', 'Demo · saved in this browser only')
      : user.is_guest
        ? tr('이 브라우저에 자동 저장', 'Saved in this browser')
        : tr('계정에 자동 저장 · 기기 바꿔도 그대로 열려요', 'Saved to your account · opens on any device');
  const upcomingCount = allGroups.upcoming.length;
  /**
   * v23.158 ② — 홈 통계 예시 카운트 분리(디자인·UI 개편 26탄 · Gemini·GPT·Haiku).
   * 예시(샘플) 일정은 내 일정이 아니다. '다가오는 일정 3개 · 전체 3개'가 예시 2건 + 내 일정 1건을
   * 합산해 보여 사용자가 자기 일정이 3개인 것으로 오해했다. 통계는 **내 일정만** 세고,
   * 예시만 둘러보는 첫 방문에는 '예시 일정 N개', 실제 일정이 섞였을 때는 뒤에 '· 예시 N개'를 따로 붙인다.
   */
  const samplePlanCount = (plans ?? []).filter((p) => isStarterPlan(p)).length;
  const ownPlanCount = (plans ?? []).length - samplePlanCount;
  const ownUpcomingCount = allGroups.upcoming.filter((p) => !isStarterPlan(p)).length;
  const statsMode: 'own' | 'sample' | 'empty' = ownPlanCount > 0 ? 'own' : samplePlanCount > 0 ? 'sample' : 'empty';
  /* v23.163 ② — 홈 통계 중복 정리: 다가오는 수 = 전체 수면 '다가오는 일정 1개 · 전체 1개' 대신 '다가오는 일정 1개'로 한 번만 적는다(다를 때만 둘 다). */
  const statsUpcoming = statsMode === 'own' ? ownUpcomingCount : upcomingCount;
  const statsTotal = statsMode === 'own' ? ownPlanCount : (plans?.length ?? 0);
  const statsDedup = statsUpcoming === statsTotal;
  /** 일정이 하나라도 있는지 — 첫 사용자에게만 시작 카드를 목록 위에 크게 보여 준다. */
  const hasAnyPlan = (plans ?? []).length > 0;
  /** v23.75 ① — 예시(시드) 일정만 둘러보는 중인 첫 방문 게스트인지. 큰 백업 카드는 내 일정이 생겼을 때만. */
  const hasOwnPlan = (plans ?? []).some((p) => !isStarterPlan(p));
  /**
   * v23.100 ① — 내 일정이 1건 이상이면 D-day 와 무관하게 **내 일정을 히어로**로 올린다.
   * v23.99 에서는 allGroups.upcoming[0] 이라 시작일이 더 빠른 예시(성수동)가 내 일정보다 위에 남았다
   * (3자 외부 평가 최상위 병목). 예시는 내 일정이 0건인 첫 방문에서만 히어로가 되고,
   * 내 일정이 있으면 히어로를 포함한 모든 예시가 AI 코스 아래 접힘 묶음으로 내려간다.
   */
  const ownUpcomingAll = allGroups.upcoming.filter((p) => !isStarterPlan(p));
  const exampleUpcomingAll = allGroups.upcoming.filter((p) => isStarterPlan(p));
  const hero = ownUpcomingAll[0] ?? (hasOwnPlan ? null : (exampleUpcomingAll[0] ?? null));
  /** v23.99 ④ — 남은 예시 일정은 별도 묶음으로(내 일정이 있으면 기본 접힘 · 예시만 있으면 펼침). */
  const heroShownAtTop = Boolean(hero && (filter === 'all' || hero.kind === filter));
  const upcomingRest = groups.upcoming.filter((p) => !(heroShownAtTop && p.id === hero?.id));
  const ownUpcoming = upcomingRest.filter((p) => !isStarterPlan(p));
  const exampleUpcoming = upcomingRest.filter((p) => isStarterPlan(p));
  const examplesOpen = exampleOverride ?? !hasOwnPlan;
  /** v23.75 ⑤ — 히어로 카드의 협업 신호(열린 투표·초대한 일행). */
  const heroOpenPolls = hero ? (hero.polls ?? []).filter((p) => !p.closed).length : 0;
  const heroGuests = hero ? (hero.share_guests ?? []).length : 0;
  /* v23.114 ① — 히어로도 실제 수치 그대로(예시 수치 조작 0). */
  const heroShownPolls = heroOpenPolls;
  const heroShownGuests = heroGuests;
  /**
   * AI 10초 코스 — v23.49 ③ 홈 위계: **주 행동은 새 일정·일행 초대**이고 AI 코스·백업은 보조 도구다.
   * v23.23 에서 일정이 있을 때 한 줄로 낮추었지만, 일정이 하나도 없는 첫 화면에서는 큰 그라데이션
   * 카드가 맨 위를 차지해 '무엇부터 하지'의 답이 AI 로 기울었다(3자 평가: 새 일정·초대가 뒤로 밀림).
   * 이제 두 경우 모두 **같은 조용한 한 줄**을 쓰고, 첫 화면의 주 행동은 '새 일정 시작' 카드가 맡는다.
   */
  const aiCard = (
    <button
      type="button"
      onClick={onOpenAi}
      className="press mt-2.5 flex w-full items-center gap-2.5 rounded-card border border-brand-100 bg-gradient-to-r from-[#EEF5FF] via-[#F4F2FF] to-white px-3 py-2.5 text-left shadow-card"
      data-testid="home-quick-ai"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[13px] bg-gradient-to-br from-brand to-[#7B61FF] text-white shadow-[0_4px_10px_rgba(49,134,255,0.30)]">
        <Sparkles size={16} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-[13px] font-extrabold text-ink">
          {t('home.aiTitle')}
          {/* v23.49 ④ — '무료'라는 말 대신 **한도 숫자**를 적는다(계정당 2회). 남은 횟수까지 보여 준다. */}
          <span
            className="rounded-full bg-white px-2 py-[2px] text-[12px] font-extrabold text-brand ring-1 ring-brand-100"
            data-testid="home-ai-free-badge"
            title={pro ? tr('팀 패스 — 횟수 제한 없음', 'Team Pass — no limit') : tr(`무료 AI 코스 ${AI_FREE_TRIES}회 중 ${aiFreeLeft}회 남음`, `${aiFreeLeft} of ${AI_FREE_TRIES} free AI courses left`)}
          >
            {pro ? tr('무제한', 'Unlimited') : tr(`무료 ${aiFreeLeft}/${AI_FREE_TRIES}회`, `${aiFreeLeft}/${AI_FREE_TRIES} free`)}
          </span>
        </span>
        {/* v23.79 ④ — 보조 진입점 텍스트 미니멀화(Gemini): 설명 한 줄(home.aiDesc)을 걱지어 AI 보조 줄을 한 줄로 낮춘다. */}
      </span>
      <ChevronRight size={15} className="shrink-0 text-ink-faint" />
    </button>
  );

  return (
    <div className="app-shell relative">
      {/* v23.88 ① — 스크롤 내용이 반투명 헤더 뒤로 비쳐 잘려 보이던 것(Gemini 실측) → 헤더 배경을 불투명하게. */}
      <header className="safe-top sticky top-0 z-30 transform-gpu border-b border-[#EEF1F5] bg-surface px-4 pb-2.5 dark:border-white/10">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Logo size={30} />
            <span className="text-[19px] font-extrabold tracking-[-0.02em] text-ink">{t('app.name')}</span>
            <button
              type="button"
              onClick={() => setProOpen(true)}
              className="inline-flex min-h-[32px] items-center gap-0.5 rounded-full bg-brand-50 px-2.5 py-1 text-[12px] font-extrabold tracking-wider text-brand"
              aria-label={t('home.proLabel')}
            >
              <Crown size={9} strokeWidth={2.6} /> {pro ? t('home.proUsing') : tr('팀 패스', 'Team Pass')}
            </button>
          </div>
        </div>
      </header>

      {/* v23.106 ① — 360px 하단 여백 보강: `+ 새 일정` 플로팅 버튼(아래에서 70~120px)과 `홈 화면에 추가` 줄이 겹치지 않도록
          리스트 하단 여유를 150 → 190px(+40px)로 늘렸다. 스크롤 끝에서 마지막 줄이 FAB 위로 24px 이상 떨어진다.
          v23.131 ① — Gemini Pro: 스크롤 끝에서 링크 줄과 `+ 새 일정` FAB 사이 빈 공간이 70px 로 넓어 시선이 분산된다.
          하단 여유를 190 → 150px(-40px)로 되돌려 스크롤 끝 간격을 30px(≥24 유지)로 단단하게 잡는다. 390px 에서는
          남던 42px 스크롤 여유도 사라져 첫 화면과 끝 화면이 같아진다(링크 줄·FAB 위치 불변). */}
      <main className="flex-1 px-4 pb-[calc(env(safe-area-inset-bottom,0px)+150px)]">
        {/* v23.206 ② — 오프라인 슬림 띠: 저장된 사본만 열 수 있다는 사실을 상단에 한 줄로 알린다. */}
        {!online && (
          <div
            className="mt-1.5 flex items-center gap-1.5 rounded-xl border border-[#FFE2B8] bg-[#FFF8EC] px-3 py-1.5 text-[12px] font-bold text-[#7A5200]"
            data-testid="home-offline-strip"
            role="status"
          >
            <WifiOff size={13} aria-hidden="true" />
            <span>{tr('오프라인 · 저장된 사본만 볼 수 있어요', 'Offline · only saved copies are available')}</span>
          </div>
        )}
        <section className="pt-1.5" data-testid="home-head">
          {/*
            v23.104 ③ — 00-home 상단 헤더 다이어트(Gemini·GPT·Claude 공통 지적: 6단 밀도).
            날짜 줄과 일정 수 줄을 **한 줄**(왼쪽 날짜 · 오른쪽 다가오는/전체)로 합치고 위 여백을 pt-3→pt-2 로 줄여
            첫 화면 구성을 ① 날짜·현황 ② 제목+부제 ③ 예시 안내(게스트만) ④ 필터 탭 네 단으로 압축한다.
            각 요소(testid·문구·칩 계약)는 그대로다.
          */}
          <div className="flex items-center justify-between gap-2 text-[12.5px] leading-4 text-ink-mute" data-testid="home-date-row">
            <p className="shrink-0 font-medium">{formatDay(todayISO())}</p>
            <p className="min-w-0 truncate text-right" data-testid="home-stats" data-mode={statsMode} data-dedup={statsDedup ? '1' : '0'}>
              {loadError ? (
                tr('일정을 불러오지 못했어요', "Couldn't load plans")
              ) : statsMode === 'sample' ? (
                tr('예시 일정 {n}개', '{n} sample plans', { n: samplePlanCount })
              ) : (
                <>
                  {statsDedup ? (
                    t('home.statsUpcomingOnly', { n: statsUpcoming })
                  ) : (
                    <>
                      {t('home.statsPrefix')}
                      <span className="font-bold text-brand">{statsUpcoming}</span>
                      {t('home.statsSuffix', { total: statsTotal })}
                    </>
                  )}
                  {statsMode === 'own' && samplePlanCount > 0 && (
                    <span data-testid="home-stats-sample">
                      {tr(' · 예시 {n}개', ' · {n} sample', { n: samplePlanCount })}
                    </span>
                  )}
                </>
              )}
            </p>
          </div>
          <h1 className="mt-1 text-[24px] font-extrabold leading-[32px] tracking-[-0.03em] text-ink">
            {user.is_guest ? t('home.greetingGuest') : t('home.greeting', { name: user.name })}
          </h1>
          {/*
           * v23.61 ③ — 첫 화면에서 앱 목적을 알 수 없다(GPT 1순위·Claude 3순위).
           * 인사말(협업 가치) 바로 아래 12px 한 줄로 범위(일정·지도·정산)를 적는다.
           * v23.104 ③ — 위 날짜·현황 줄과 합치며 줄 사이 여백을 mt-0 으로 좁혀 제목+부제를 한 덩어리로 묶는다.
           */}
          <p className="mt-0 text-[12px] leading-[15px] text-ink-soft" data-testid="home-purpose">
            {t('home.purpose')}
          </p>
          {/*
           * v23.116 ④ — 첫 진입(내 일정이 아직 없는 상태)에서 이 앱을 쓰는 순서를 한 줄로 보여 준다.
           * GPT-6 Luna 1순위 제안('일정 만들기 → 링크 공유 → 일행 참여'). 상자·배경 없이 한 줄이라
           * 아래 게스트 안내 줄·필터 바와 겹치지 않고 390·360 모두 한 줄이다. 내 일정이 생기면 사라진다.
           * v23.117 ② — Claude Haiku 5.5: 새로 넣은 12px 이 직전 회차의 13px 기준과 모순 → 13px 로 올린다.
           */}
          {!loadError && !hasOwnPlan && (
            <p
              className="mt-0.5 flex flex-wrap items-center gap-x-1 text-[13px] font-semibold leading-[17px] text-ink-soft"
              data-testid="home-flow-guide"
            >
              <span className="font-extrabold text-brand-700">{tr('일정 만들기', 'Make a plan')}</span>
              <span aria-hidden="true" className="text-ink-faint">→</span>
              <span>{tr('링크 공유', 'Share a link')}</span>
              <span aria-hidden="true" className="text-ink-faint">→</span>
              <span>{tr('일행 참여', 'Friends join')}</span>
            </p>
          )}
          {/*
           * v23.45 ① — 게스트 저장 안내를 **상시 24px 칩**으로(안내할 일정이 없을 때만 — v23.60 ②).
           * v23.48 ② — 보이는 칩은 24px, 누르는 띠는 위아래 10px씩 넓힌 44px(after).
           * v23.104 ③ — 일정 수 줄이 날짜 줄과 합쳐지며 칩 자리를 잃어, 이 경우에만 제목 아래 오른쪽 한 줄로 둔다
           * (plans 가 0개일 때만 나오는 상태라 첫 카드를 밀지 않는다).
           */}
          {guestLive && (plans?.length ?? 0) === 0 && (
            <div className="mt-1 flex justify-end">
              <button
                type="button"
                onClick={() => setSaveSheetOpen(true)}
                className="relative flex h-6 shrink-0 items-center gap-1 rounded-full border border-[#E5E8EB] bg-white px-2 text-[12px] font-bold text-ink-soft shadow-card after:absolute after:left-0 after:right-0 after:top-1/2 after:h-11 after:-translate-y-1/2 after:content-[''] active:bg-[#F7F8FA]"
                aria-label={tr(
                  '이 기기에만 저장돼요 — 눌러서 저장 위치·백업·Google 연결 안내',
                  'Saved only on this device — tap for where it is saved, backup and Google sign-in',
                )}
                aria-haspopup="dialog"
                aria-expanded={saveSheetOpen}
                data-testid="home-store-chip"
              >
                <Info size={10} className="text-brand" />
                {/* v23.116 ⑤ — 문구 통일: 마이 배너('지금은 이 기기에만 저장돼요')·일정 화면 미니 칩('이 기기에만 저장')과 같은 말로 맞춘다. */}
                {tr('이 기기에만 저장', 'This device only')}
              </button>
            </div>
          )}
        </section>

        {/*
         * v23.55 ④ — 게스트가 일정을 만든 뒤 홈에 **조용한 한 줄**로 백업 저장을 상시 권한다.
         * v23.49 의 자동 안내는 한 번 뜨고 닫으면 그만이고, v23.54 의 '게스트 일정 가져오기' 카드는
         * 다른 계정으로 로그인한 사람에게만 뜨었다. 게스트로 남아 일정을 가진 사람에게는
         * 경고 배너처럼 크게 띄우지 않고, 누르면 저장·백업 안내 시트를 여는 한 줄만 계속 둔다.
         */}
        {guestLive && (plans?.length ?? 0) > 0 && (
          hasOwnPlan ? (
          <button
            type="button"
            onClick={() => setSaveSheetOpen(true)}
            /*
             * v23.66 ④ — 경고처럼 보이지 않게 톤을 낮춘다(3자 lite 지적: "홈 백업 안내가 알림처럼 느껴진다").
             * 문구·testid·aria-label 계약(v2355·v2356)은 그대로 두고 **색·굵기·그림자만** 차분하게:
             * 카드 그림자 제거, 아이콘 틀은 브랜드 색 대신 중립 회색, 제목은 semibold, CTA는 bold.
             * v23.66 교차검증 보강 — 임의색(#FBFCFD·#F2F4F6)은 `html.dark` 자동 반전이 없어 다크 테마에서
             * 밝은 카드 위에 밝은 글자가 된다. dark: 짝을 반드시 함께 둔다.
             */
            /* v23.114 ④ — 04b 홈 밀도: 3줄(제목+CTA / 상태 / 막대+3단계)이던 백업 카드를 1줄 인라인 띠로 슬림화.
               보이는 문구는 '게스트 일정 · 1/2 백업 저장 → 2/2 로그인 → 복원 · 백업 저장'으로 줄이고,
               자세한 상태 문구(아직 백업·마지막 백업)는 접근성 이름(aria-label·title)과 sr-only 로 그대로 유지한다. */
            className="mt-2 flex w-full items-center gap-1 rounded-xl border border-[#EEF1F4] bg-[#FBFCFD] px-2.5 py-1 text-left active:bg-[#F4F6F8] dark:border-white/10 dark:bg-white/5 dark:active:bg-white/10 relative after:absolute after:-inset-y-[6px] after:inset-x-0 after:content-['']"
            data-testid="home-guest-backup-nudge"
            aria-label={tr(`게스트 일정, 백업해 두면 안심이에요 — ${guestBackupStateText} · 1 백업 파일 저장 → 2 로그인 → 3 복원`, `Guest plans — a backup keeps them safe — ${guestBackupStateText} · 1 save backup file → 2 sign in → 3 restore`)}
            title={guestBackupStateText}
          >
            <span className="flex shrink-0 items-center gap-1 rounded-full bg-[#EEF1F5] px-1.5 py-[1px] text-[12px] font-semibold leading-4 text-ink-soft dark:bg-white/10 dark:text-white/80">
              <CloudDownload size={12} className="shrink-0" />
              {tr('게스트', 'Guest')}
            </span>
            {/* v23.88 ③ — 3단계(1→2→3)를 2단계 흐름 '1/2 백업 저장 → 2/2 로그인·복원'으로 정리.
                v23.120 ③ — Gemini: 04b 홈 게스트 띄가 한 줄에 정보 과다 — 보이는 글자는 배지 + 지금 단계 + [백업 저장] 알약 버튼만 남기고,
                다음 단계(2/2 로그인 → 복원)는 접근성 이름(aria-label)과 게스트 시트 안에서 말한다. */}
            <span className="flex min-w-0 flex-1 items-center gap-1" data-testid="home-guest-backup-progress">
              {/* v23.164 ① — 진행 표시를 3단계 점(1 저장 · 2 로그인 · 3 복원)으로 맞추고, 안 채워진 점 대비를 #9AA5B3(휠 대비)로 올린다.
                  v23.165 ② — 4px 점이 너무 작아 세 상태(초록·브랜드·회색)가 구분되지 않았다(3자 2차 평가 · Gemini):
                  점을 6px 로 키우고 — 1 저장: 완료 초록 #2E9E6B / 확인 전 노랑 #B07A00 / 전 브랜드(지금 할 일),
                  2 로그인: 백업 확인 뒤 브랜드(다음 할 일) 아니면 회색 #9AA5B3,
                  3 복원: 항상 회색 #9AA5B3(게스트 화면에서는 남은 단계). */}
              {/* v23.166 ④ — 04b 진행 점 3개 무라벨(Gemini) 보완: 점 무리는 시각 장식이지만 지금 몇 단계인지 접근성 이름으로 말한다.
                  보이는 높이는 그대로 두고 after ±6px 로 누름 영역을 44px 이상으로 넓혔다. */}
              <span
                className="flex w-[24px] shrink-0 items-center gap-[3px]"
                role="img"
                data-testid="home-guest-backup-bar"
                /* v23.169 ④ — 점 3개의 상태(초록=완료 · 브랜드=지금 할 일 · 호박/회색=남음)를 aria 와 title 모두에서
                   같은 3단계 문장으로 말한다. 확인 전 상태만 남은 단계(2 로그인 · 3 복원)를 빠뜨리던 것을 두 상태와 맞춘다. */
                title={tr('1 백업 파일 저장 · 2 로그인 · 3 복원', '1 save backup · 2 sign in · 3 restore')}
                aria-label={
                  lastBackupAt
                    ? lastBackupConfirmed
                      ? tr('진행 3단계 중 1 백업 파일 저장됨 · 2 로그인 · 3 복원 남음', 'Step 1 of 3 · backup file saved · 2 sign in · 3 restore left')
                      : tr('진행 3단계 중 1 백업 파일 저장 확인 전 · 2 로그인 · 3 복원 남음', 'Step 1 of 3 backup file saved — unconfirmed · 2 sign in · 3 restore left')
                    : tr('진행 3단계 중 1 백업 파일 저장 차례 · 2 로그인 · 3 복원 남음', 'Step 1 of 3 — save a backup next · 2 sign in · 3 restore left')
                }
              >
                <span
                  data-seg="1"
                  className={`h-[6px] w-[6px] flex-1 rounded-full ${lastBackupAt ? (lastBackupConfirmed ? 'bg-[#2E9E6B]' : 'bg-[#B07A00]') : 'bg-brand'}`}
                />
                <span data-seg="2" className={`h-[6px] w-[6px] flex-1 rounded-full ${lastBackupConfirmed ? 'bg-brand' : 'bg-[#9AA5B3]'}`} />
                <span data-seg="3" className="h-[6px] w-[6px] flex-1 rounded-full bg-[#9AA5B3]" />
              </span>
              <span className="min-w-0 truncate text-[12px] font-bold leading-4" data-testid="home-guest-backup-status">
                <span className={lastBackupAt ? (lastBackupConfirmed ? 'text-[#0B6B4F] dark:text-emerald-300' : 'text-[#7A5200] dark:text-amber-300') : 'text-ink-soft'}>
                  {/* v23.121 ④ — Gemini: '•• 1/2 백업 저장 전' 처럼 동작 이름이 앞서 현재 상태가 한눈에 안 읽혔다.
                      상태를 명사로 먼저 말하고 단계(1/2)를 괄호로 붙인다 — '백업 전 (1/2)' · '백업 확인 전 (1/2)' · '백업 완료 (1/2)'.
                      칩·가져오기 카드의 '1/2 백업 저장' 흐름 토큰은 그대로 둔다(이 띠만 상태 중심).
                      v23.159 ③ — '백업 전 (1/2)' 과 '백업 완료 (1/2)' 가 같은 (1/2) 를 써서 어느 쪽이 진행된 것인지
                      헷갈렸다(디자인·UI 개편 27탄 · Gemini·GPT·Haiku). 괄호 대신 **마친 단계 수 / 전체 2단계**로 적는다 —
                      백업 전·확인 전 = 0/2, 백업 완료 = 1/2. 한눈에 진행 정도가 읽힌다. */}
                  {/* v23.165 ② — '백업 완료'가 전체 흐름(저장·로그인·복원)이 끝난 것처럼 읽힌다는 지적(3자 2차 평가 · Gemini)을 반영해
                      '백업 확인됨'으로 바꾼다. 바로 옆 CTA '로그인 · 복원'과 2·3점(회색/브랜드)이 남은 단계를 말한다. */}
                  {lastBackupAt
                    ? lastBackupConfirmed
                      ? tr('백업 파일 저장됨', 'Backup file saved')
                      : tr('백업 파일 저장 확인 전', 'Backup file unconfirmed')
                    : tr('백업 파일 저장 전', 'Backup file due')}
                </span>
              </span>
            </span>
            {/* v23.150 ③ — 1/2 백업이 확인된 뒤에는 버튼 라벨도 다음 단계(2/2 로그인 → 복원)를 말한다.
                '백업 완료 (1/2)' 상태인데 버튼이 계속 '백업 저장'이라 같은 동작을 권하던 어긋남을 정리.
                시트(GuestSaveSheet)도 백업 확인 뒤 로그인이 주 버튼이 된다. */}
            <span
              className="shrink-0 rounded-full bg-brand px-2 py-[3px] text-[12px] font-bold leading-4 text-white"
              data-testid="home-guest-backup-cta"
              data-next={lastBackupConfirmed ? 'login' : 'backup'}
            >
              {lastBackupConfirmed ? tr('로그인 · 복원', 'Sign in · restore') : tr('백업 파일 저장', 'Save backup file')}
            </span>
            <span className="sr-only" data-testid="home-guest-backup-state">{guestBackupStateText}</span>
          </button>
          ) : (
            /*
             * v23.75 ① — 예시 일정만 있는 첫 방문 게스트에게는 66px 백업 카드를 크게 띄우지 않는다(3자 공통 1순위).
             * 데이터 유실 불안을 먼저 조성하지 않도록, 내 일정을 만들면 백업 방법을 알려주겠다는 가벼운 한 줄만 둔다.
             * 누르면 같은 저장·백업 안내 시트를 열고, 내 일정이 생기면 위의 본격 백업 카드로 바뀐다.
             */
            <button
              type="button"
              onClick={() => setSaveSheetOpen(true)}
              className="mt-1 flex w-full items-center gap-1.5 px-1 py-0.5 text-left text-[12px] font-semibold leading-snug text-ink-soft active:opacity-70 dark:text-white/70"
              aria-label={tr('게스트 일정 백업 파일 저장 안내 열기 — 예시 일정으로 둘러보는 중이에요 · 내 일정을 만들면 백업을 안내해요', 'Open guest backup guidance — browsing sample plans, backup guidance once you make your own')}
              data-testid="home-guest-backup-nudge"
              data-variant="light"
            >
              <Info size={12} className="shrink-0 text-ink-mute" aria-hidden="true" />
              {/* v23.114 ② — Gemini: 360px 에서 두 줄로 넘어가던 게스트 안내문을 자연스러운 한 줄로 압축한다.
                  뜻(예시 일정 둘러보는 중 · 내 일정 만들면 백업 안내)은 그대로 두고, 전체 문장은 title·aria-label 에 남긴다. */}
              <span
                className="min-w-0 flex-1 break-keep whitespace-nowrap"
                title={tr('예시 일정으로 둘러보는 중이에요 · 내 일정을 만들면 백업을 안내해요', 'Browsing sample plans · we will show backup guidance once you make your own')}
              >
                {tr('예시 일정 둘러보는 중 · 내 일정 만들면 백업 안내', 'Sample plans · backup guide after your first plan')}
              </span>
              <ChevronRight size={12} className="shrink-0 text-ink-mute" aria-hidden="true" />
            </button>
          )
        )}

        {offerGuestImport && (
          <section
            className={`mt-3 rounded-2xl border p-3 shadow-card ${restoreComplete ? 'border-[#BFE3D2] bg-[#F6FCF8]' : 'border-[#DCE9FF] bg-white'}`}
            data-testid="home-guest-import"
            data-restored={restoreComplete ? '1' : '0'}
          >
            {/* v23.168 ① — 복원 완료(restoreComplete) 뒤에도 제목 '게스트 때 만든 일정이 있나요?' · 주 버튼
                '게스트 일정 가져오기'가 그대로 남아, 초록 3칸·'복원 완료' 칩과 상태가 모순이었다(Gemini Pro 2차).
                완료 상태에서는 완료 제목·본문과 [확인] 주 버튼 + [다른 파일 복원] 보조 버튼으로 바꾼다. */}
            <p className="flex items-center gap-1.5 text-[12.5px] font-extrabold text-ink" data-testid="home-guest-import-title">
              {restoreComplete ? (
                <CheckCircle2 size={13} className="shrink-0 text-[#0B6B4F]" aria-hidden="true" />
              ) : (
                <CloudDownload size={13} className="shrink-0 text-brand" aria-hidden="true" />
              )}
              {restoreComplete
                ? tr('게스트 일정 복원을 마쳤어요', 'Guest plans restored')
                : tr('게스트 때 만든 일정이 있나요?', 'Have plans from guest mode?')}
            </p>
            <p className="mt-0.5 text-[12px] leading-relaxed text-ink-mute" data-testid="home-guest-import-body">
              {restoreComplete
                ? tr(
                    '백업 파일의 일정을 이 계정에 새 일정으로 불러왔어요. 홈에서 새 일정을 열어 확인해 보세요.',
                    'The plans in your backup file are now in this account as new plans. Open them on Home to check.',
                  )
                : /* v23.111 ④ — 행동 동사 중심으로 통일: '옮겨요 → 누르면 불러와요'(GuestRestorePrompt 본문과 같은 문구 체계). */
                  tr(
                    "백업 파일을 이 계정으로 옮겨요 — 마이 › '백업 파일에서 복원'을 누르면 새 일정으로 불러와요.",
                    "Move your backup file into this account — use 'Restore from backup file' at the top of My page to bring it in as new plans.",
                  )}
            </p>
            {/*
             * v23.69 ② — 로그인 **직후**에도 3단계를 다시 붙인다(GPT 2순위: '로그인 직전·직후 반복 안내').
             * 1·2는 이미 지났고 지금은 3번(복원)만 남았다는 것을 한 줄로 — 자동 이관은 약속하지 않는다.
             */}
            {/* v23.71 ④ — 3단계 칩을 진행 막대 + 한 줄 상태로 단순화(토큰은 그대로).
                v23.88 ③ — 로그인 뒤에는 '1/2 백업 저장 → 2/2 복원' 2단계로 줄여 남은 일이 한눈에 보이게. */}
            <span className="mt-1.5 flex items-center gap-1" aria-hidden="true" data-testid="home-guest-import-bar">
              {/* v23.165 ① — 교차리뷰 [중]1: 2단계(로그인 완료) 색이 deviceBackupAt 에 기대 있어 복원 완료인데도
                  둘째 칸이 회색/옅은색으로 남았다. 이 카드는 로그인 뒤에만 뜨므로 2단계는 항상 완료(초록)로 두고,
                  복원까지 끝났으면(restoreComplete) 1·2·3 세 칸 모두 완료(초록)로 맞춘다. */}
              <span data-seg="1" className={`h-1 flex-1 rounded-full ${importBackupDone ? 'bg-[#2E9E6B]' : 'bg-[#9AA5B3]'}`} />
              <span data-seg="2" className="h-1 flex-1 rounded-full bg-[#2E9E6B]" />
              <span data-seg="3" className={`h-1 flex-1 rounded-full ${restoreComplete ? 'bg-[#2E9E6B]' : 'bg-[#9AA5B3]'}`} />
            </span>
            <p
              className="mt-1 flex flex-wrap items-center gap-1 text-[12px] font-bold leading-4 text-brand-700"
              data-testid="home-guest-import-steps"
            >
              <span className={importBackupDone ? 'text-[#0B6B4F]' : 'text-ink-soft'}>
                {importBackupDone ? tr('1 백업 파일 저장됨', '1 Backup file saved') : tr('1 백업 파일 저장 전', '1 Backup file due')}
              </span>
              <span aria-hidden="true" className="text-ink-faint">→</span>
              <span className="text-[#0B6B4F]">{tr('2 로그인 완료', '2 Signed in')}</span>
              <span aria-hidden="true" className="text-ink-faint">→</span>
              <span className={restoreComplete ? 'text-[#0B6B4F]' : 'text-brand'}>
                {restoreComplete ? tr('3 복원 완료', '3 Restored') : tr('3 복원 남음', '3 Restore pending')}
              </span>
            </p>
            {/* v23.168 ① — 복원을 마친 뒤에는 경로 안내가 필요 없어 지운다. 남길 때도 '백업 파일에서 / 복원'
                처럼 따옴표 안이 고아 줄로 끊기지 않게 두 번째 조각을 통째로(whitespace-nowrap) 둔다. */}
            {!restoreComplete && (
              <p className="mt-0.5 break-keep text-[12px] leading-relaxed text-ink-mute" data-testid="home-guest-import-path">
                {tr('다운로드 › moaplan-backup-날짜.json → ', 'Downloads › moaplan-backup-date.json → ')}
                <span className="whitespace-nowrap">
                  {tr("마이 › '백업 파일에서 복원'", "My › 'Restore from backup file'")}
                </span>
              </p>
            )}
            {/* v23.73 ③ — 복원 완료 확인 강화(GPT·Claude): 홈에서도 복원된 **일정 개수**를 분명히 보여 준다. */}
            {restoreComplete && (
              <p
                className="mt-1 inline-flex min-h-[24px] items-center gap-1 rounded-full bg-[#EAF7F0] px-2 py-0.5 text-[12px] font-extrabold text-[#0B6B4F]"
                data-testid="home-guest-import-restored"
              >
                <CheckCircle2 size={11} />
                {restoreComplete.plans > 0
                  ? tr(`복원 완료 · 일정 ${restoreComplete.plans}개를 이 계정에 불러왔어요`, `Restored · brought ${restoreComplete.plans} ${restoreComplete.plans === 1 ? 'plan' : 'plans'} into this account`)
                  : tr('복원 완료 — 이 계정에 불러왔어요', 'Restore done — brought into this account')}
              </p>
            )}
            {restoreComplete ? (
              <div className="mt-2 flex gap-1.5">
                <button
                  type="button"
                  onClick={dismissGuestImport}
                  className="btn-primary min-h-[40px] flex-1 py-2 text-[12px]"
                  data-testid="guest-import-done"
                >
                  {tr('확인', 'Done')}
                </button>
                <button
                  type="button"
                  onClick={goGuestImport}
                  className="inline-flex min-h-[40px] shrink-0 items-center rounded-xl bg-white px-3 text-[12px] font-bold text-brand ring-1 ring-brand-200 active:bg-brand-50"
                  data-testid="guest-import-go"
                >
                  {tr('다른 파일 복원', 'Restore another file')}
                </button>
              </div>
            ) : (
              <div className="mt-2 flex gap-1.5">
                <button
                  type="button"
                  onClick={goGuestImport}
                  className="btn-primary min-h-[40px] flex-1 py-2 text-[12px]"
                  data-testid="guest-import-go"
                >
                  {tr('게스트 일정 가져오기', 'Bring in guest plans')}
                </button>
                <button
                  type="button"
                  onClick={dismissGuestImport}
                  className="shrink-0 rounded-xl bg-[#F2F4F6] px-3 text-[12px] font-bold text-ink-soft active:bg-[#E5E8EB]"
                  data-testid="guest-import-dismiss"
                >
                  {tr('닫기', 'Dismiss')}
                </button>
              </div>
            )}
          </section>
        )}

        {invites.length > 0 && (
          <section className="mt-3 space-y-2" data-testid="home-invites">
            <p className="flex items-center gap-1.5 text-[12.5px] font-extrabold text-ink">
              <MailPlus size={14} className="text-brand" /> {tr('초대받은 일정', 'Invitations')}
              <span className="rounded-full bg-brand-50 px-1.5 py-0.5 text-[12px] font-extrabold text-brand">{invites.length}</span>
            </p>
            {invites.map((invite) => (
              <div key={invite.id} className="card p-3.5" data-testid="invite-card">
                <div className="flex items-start gap-2.5">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#EEF5FF] to-[#F4F0FF] text-[22px]">
                    <PlanEmoji emoji={invite.emoji} startDate={invite.start_date} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14.5px] font-extrabold text-ink">{invite.title}</p>
                    <p className="mt-0.5 truncate text-[12px] text-ink-mute">{planDateLine(invite)}</p>
                    <p className="mt-1 truncate text-[12px] font-semibold text-brand">
                      {invite.inviter_name}
                      {/* 닉네임만 보여 준다 — @아이디는 내부 식별자라 화면에 노출하지 않는다(v23.25). */}
                      {tr('님이 초대했어요', ' invited you')}
                    </p>
                  </div>
                </div>
                <div className="mt-2.5 flex gap-1.5">
                  <button
                    type="button"
                    disabled={inviteBusy === invite.id}
                    onClick={() => void respondInvite(invite, false)}
                    className="flex-1 rounded-xl bg-[#F2F4F6] py-2 text-[12px] font-bold text-ink-soft disabled:opacity-50"
                    data-testid="invite-decline"
                  >
                    <X size={12} className="mr-0.5 inline" /> {tr('거절', 'Decline')}
                  </button>
                  <button
                    type="button"
                    disabled={inviteBusy === invite.id}
                    onClick={() => void respondInvite(invite, true)}
                    className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-brand py-2 text-[12px] font-bold text-white disabled:opacity-50"
                    data-testid="invite-accept"
                  >
                    <Check size={12} strokeWidth={3} /> {inviteBusy === invite.id ? tr('처리 중…', 'Working…') : tr('수락', 'Accept')}
                  </button>
                </div>
              </div>
            ))}
          </section>
        )}

        {/*
         * v23.42 ①·③ — 안내 배너를 **한 줄**로 슬림화하고(78 → 48px, 카드가 30px 위로)
         * 그 한 줄을 '데이터가 어디에 저장되는지'로 바꿨다(외부 평가 공통 지적 ②).
         * 일행 초대는 v23.41 부터 카드마다 초대 버튼이 있어 문장 안내가 필요 없어졌고,
         * "게스트 저장·백업이 불투명하다"는 지적은 8점을 막는 병목이라 홈 첫 화면에서 바로 답한다.
         */}
        {guideOpen && plans !== null && plans.length > 0 && !guestLive && (
          <section
            className="mt-2.5 flex items-center gap-2 rounded-2xl border border-[#DCE9FF] bg-white px-3 py-1.5 shadow-card"
            data-testid="start-guide"
          >
            <ShieldCheck size={13} className="shrink-0 text-brand" />
            <p
              className="min-w-0 flex-1 truncate text-[12px] font-semibold leading-relaxed text-ink-soft"
              title={storeNote}
              data-testid="home-store-note"
            >
              {storeNote}
            </p>
            {!isStandalone() && (
              <button
                type="button"
                onClick={() => navigate('/me')}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-brand active:bg-brand-50"
                aria-label={tr('폰 홈 화면에 추가 — 마이에서 방법 보기', 'Add to your home screen — see how in My page')}
                data-testid="home-pwa-hint"
              >
                <Smartphone size={15} />
              </button>
            )}
            <button
              type="button"
              onClick={dismissGuide}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-faint active:bg-[#F2F4F6]"
              aria-label={t('home.guideClose')}
            >
              ✕
            </button>
          </section>
        )}

        {offlinePacks.length > 0 && (
          <section className="mt-2.5 rounded-[16px] border border-[#DCE7F7] bg-[#F4F9FF] p-2.5" data-testid="home-offline-packs">
            <div className="flex items-center gap-1.5 px-0.5">
              <CloudDownload size={12} className="text-brand" />
              <span className="text-[12px] font-extrabold text-brand">{tr('오프라인 저장한 일정', 'Saved offline')}</span>
              <span className="ml-auto text-[12px] font-bold text-brand/90">{tr('인터넷 없이 열려요', 'opens without internet')}</span>
            </div>
            <div className="mt-1.5 space-y-1">
              {offlinePacks.slice(0, 2).map((pack) => (
                <button
                  key={pack.planId}
                  type="button"
                  onClick={() => navigate(`/plan/${pack.planId}`)}
                  className="flex w-full items-center gap-2 rounded-xl bg-white px-2.5 py-2 text-left shadow-sm active:bg-[#F7F8FA]"
                  data-testid="home-offline-pack"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12px] font-bold text-ink">{pack.title}</span>
                    <span className="block truncate text-[12px] text-ink-mute">
                      {pack.startDate} ~ {pack.endDate} · {tr(`장소 ${pack.placeCount}곳`, `${pack.placeCount} places`)}
                    </span>
                  </span>
                  <span className="shrink-0 text-[12px] font-bold text-brand">{tr('열기', 'Open')} ›</span>
                </button>
              ))}
              {offlinePacks.length > 2 && (
                <p className="px-1 text-[12px] text-ink-faint">{tr(`외 ${offlinePacks.length - 2}개`, `+${offlinePacks.length - 2} more`)}</p>
              )}
            </div>
          </section>
        )}

        {/* 빠른 시작 — 일정이 하나도 없을 때만 목록 위에 크게 둔다(아래 조건부 렌더). */}
        {/*
         * v23.49 ③ — 첫 화면의 **주 행동은 새 일정**이다. 예전에는 이 자리에 AI 코스 카드(큰 그라데이션)가
         * 먼저 보여 '무엇부터 할까'의 답이 AI로 기울었다. 새 일정을 주 행동 버튼으로 올리고,
         * AI 코스는 아래의 보조 한 줄로 내렸다(일행 초대는 일정을 만든 뒤 카드의 초대 버튼).
         */}
        {!loadError && !hasAnyPlan && (
          <section
            className="mt-3 rounded-2xl border border-brand/20 bg-gradient-to-br from-[#EEF5FF] to-[#F7F2FF] p-3.5"
            data-testid="home-start-primary"
          >
            <p className="text-[14.5px] font-extrabold tracking-tight text-ink">{tr('첫 일정, 1분이면 시작돼요', 'Your first plan takes a minute')}</p>
            <p className="mt-0.5 text-[12px] leading-relaxed text-ink-mute" data-testid="home-first-value">
              {/* v23.52 ③ — 첫 화면에서 '이 앱이 무엇을 해 주는지'를 3단계로 한 문장에. */}
              {tr(
                '링크 공유 → 일행 투표 → N빵 정산. 오늘 약속부터 여행까지 한곳에서.',
                'Share a link → vote with your crew → split the bill. From today’s meetup to a trip.',
              )}
            </p>
            <button type="button" onClick={onNewPlan} className="btn-primary mt-2.5 min-h-[46px]" data-testid="home-start-new">
              <Plus size={16} strokeWidth={2.6} /> {t('home.newPlan')}
            </button>
            <p className="mt-1.5 text-center text-[12px] text-ink-faint">
              {tr('일행 초대는 일정을 만든 뒤 링크 하나로', 'Invite your crew with one link once it exists')}
            </p>
          </section>
        )}
        {!loadError && !hasAnyPlan && aiCard}

        {/* v23.88 ① — 필터 바도 불투명 배경으로(스크롤 카드가 비쳐 보이지 않게).
            헤더 실제 높이(safe-top 10 + 행 32 + pb 10 + 선) 53px 에 맞춰 붙인다 — 56px 로는 3px 틈이 생겨 그 틈으로 내용이 보였다. */}
        <div className="sticky top-[calc(env(safe-area-inset-top,0px)+53px)] z-20 -mx-4 mt-1.5 transform-gpu border-b border-[#EEF1F5] bg-surface px-4 py-1.5 dark:border-white/10">
          <div className="seg grid-cols-3">
            {FILTERS.map((f) => {
              /*
               * v23.159 ① — 필터 탭 숫자도 **내 일정만** 센다(디자인·UI 개편 27탄 · Gemini·GPT·Haiku).
               * 예전에는 예시(샘플) 일정이 숫자에 합산돼 '전체 3'이 내 일정 3개처럼 보였다(실제 내 일정 1개 + 예시 2개).
               * 탭 숫자 = 내 일정 수, 예시가 있으면 그 아래 12px 줄에 '예시 N개'를 따로 적어 한눈에 구분한다.
               * 예시가 하나라도 있으면 세 탭 모두 같은 두 줄 구조(예시 0개인 탭은 빈 자리만)를 써 숫자 높이를 맞춘다.
               */
              const inTab = f.value === 'all' ? sorted : sorted.filter((p) => p.kind === f.value);
              const ownCount = inTab.filter((p) => !isStarterPlan(p)).length;
              const sampleCount = inTab.length - ownCount;
              const active = filter === f.value;
              return (
                <button
                  key={f.value}
                  type="button"
                  onClick={() => setFilter(f.value)}
                  className="seg-item"
                  data-active={active}
                  data-own={ownCount}
                  data-sample={sampleCount}
                  aria-label={
                    samplePlanCount > 0
                      ? tr(`${t(f.labelKey)} — 내 일정 ${ownCount}개, 예시 ${sampleCount}개`, `${t(f.labelKey)} — ${ownCount} mine, ${sampleCount} sample`)
                      : undefined
                  }
                >
                  <span className="flex flex-col items-center leading-none">
                    <span className="flex items-center gap-1">
                      {t(f.labelKey)}
                      <span className={`tnum text-[12px] font-semibold ${active ? 'text-brand' : 'text-ink-faint'}`}>{ownCount}</span>
                    </span>
                    {samplePlanCount > 0 && (
                      <span
                        className={`mt-[2px] text-[12px] font-semibold leading-[13px] text-ink-faint ${sampleCount > 0 ? '' : 'invisible'}`}
                        data-testid={`home-filter-sample-${f.value}`}
                        aria-hidden={sampleCount > 0 ? undefined : 'true'}
                      >
                        {tr(`예시 ${sampleCount}개`, `${sampleCount} samples`)}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <section className="mt-1.5 space-y-2.5">
          {/*
           * 히어로(가장 임박한 일정)를 목록의 첫 카드로 둔다(v23.31).
           * 예전에는 필터 위에 따로 그려서 `전체 2`인데 목록에는 1건만 보이는 불일치가 생겼다.
           */}
        {hero && plans !== null && (filter === 'all' || hero.kind === filter) && (
          <div className="relative">
          <button
            type="button"
            onClick={() => onOpenPlan(hero)}
            className="hero-card press block w-full text-left"
            data-testid="home-hero"
          >
            <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
              <DdayBadge plan={hero} />
              <span
                className={`chip ${hero.kind === 'travel' ? 'bg-[#EEF0FF] text-[#4B45C6]' : 'bg-subtle text-ink-soft'}`}
              >
                {hero.kind === 'travel' ? t('home.filterTravel') : t('home.filterDaily')}
              </span>
              {hero.owner_id !== user.id && (
                <span className="chip bg-[#FFF4E5] text-[#7A5200]" data-testid="plan-shared-badge">
                  {t('home.sharedBadge')}
                </span>
              )}
              {/*
               * v23.84 ② — 협업 상태(투표·일행)를 목록 카드와 같은 자리(상단 줄 오른쪽)로 올린다.
               * 0 이면 흐린 ink-soft, 있으면 브랜드 강조 — 두 카드가 같은 규칙을 쓴다.
               */}
              <span className="ml-auto flex shrink-0 items-center gap-x-1.5 whitespace-nowrap text-[12px]">
                <span
                  className={`inline-flex shrink-0 items-center gap-0.5 font-medium ${heroShownPolls > 0 ? 'text-brand-700' : 'rounded-full border border-dashed border-[#C9D2DC] bg-white/80 px-1 text-[12px] leading-4 text-ink-soft'}`}
                  data-testid="hero-poll-badge"
                  data-state={heroShownPolls > 0 ? 'active' : 'zero'}
                >
                  {heroShownPolls > 0 ? (<><Vote size={12} /> {tr(`투표 ${heroShownPolls}`, `Vote ${heroShownPolls}`)}</>) : tr('투표 전', 'No vote')}
                </span>
                <span
                  className={`inline-flex shrink-0 items-center gap-0.5 font-medium ${heroShownGuests > 0 ? 'text-brand-700' : 'rounded-full border border-dashed border-[#C9D2DC] bg-white/80 px-1 text-[12px] leading-4 text-ink-soft'}`}
                  data-testid="hero-people-badge"
                  data-state={heroShownGuests > 0 ? 'active' : 'zero'}
                >
                  {heroShownGuests > 0 ? (<><Users size={12} /> {tr(`일행 ${heroShownGuests}`, `Crew ${heroShownGuests}`)}</>) : tr('초대 전', 'No crew')}
                </span>
              </span>
              {/* v23.73 ④ — 히어로 상단에서 '다가오는 일정 >' 텍스트 링크를 걷어내고(이미 첫 카드임) '예시' 배지는
                  아래 장소 수 줄 끝으로 내려, 제목이 먼저 읽히게 한다(Gemini: 상단 칩 4개가 빽빽). */}
            </span>
            <div className="mt-2.5 flex items-center gap-3">
              <span className="flex h-[56px] w-[56px] shrink-0 items-center justify-center overflow-hidden rounded-[20px] bg-white text-[30px] shadow-[0_4px_14px_rgba(49,134,255,0.14)] ring-1 ring-white">
                <PlanEmoji emoji={hero.emoji} startDate={hero.start_date} />
              </span>
              <span className="min-w-0 flex-1">
                {/*
                 * v23.158 ① — 홈 히어로 제목 말줄임 해소(디자인·UI 개편 26탄 · Gemini Pro).
                 * 한 줄 truncate 로 '오사카 2박 3일 먹방 & 감성 ...' 처럼 잘리던 제목을
                 * 두 줄 균형(text-balance · break-keep)으로 그대로 보여 준다. 최대 2줄.
                 */}
                <h3
                  className="line-clamp-2 break-keep text-balance text-[19px] font-extrabold leading-snug tracking-[-0.025em] text-ink"
                  data-testid="home-hero-title"
                >
                  {hero.title}
                </h3>
                {/*
                 * v23.171 ① — 홈 지역명 배치 통일(디자인·UI 개편 39탄 · Gemini 2차).
                 * v23.165~170 은 히어로만 날짜 줄 오른쪽에 목적지를 붙였고(넘치면 둘째 줄), 목록 카드는 메타 줄
                 * '장소 N곳' 앞에 두어 같은 홈 안에 배치가 섞였다(성수동 날짜 줄 뒤 / 오사카 핀 앞 / 04b 별도 줄).
                 * 이제 모든 카드가 같은 규칙을 쓴다: 날짜 줄은 날짜만, 목적지는 메타 줄 맨 앞(점 구분자 뒤 '📍 장소 N곳').
                 * 그래서 '오사카 📍 장소 6곳'처럼 목적지와 핀이 붙어 읽히던 구분자 문제도 함께 사라진다.
                 */}
                <span
                  className="mt-0.5 block truncate text-[13px] font-medium leading-[18px] text-ink-soft"
                  data-testid="home-hero-sub"
                >
                  {planDateLine(hero)}
                </span>
              </span>
              {/* v23.157 ④ — 목록 카드와 같은 '>' 진입 화살표를 히어로에도 둔다(Gemini Pro: 히어로는 화살표 없이
                  안쪽 흰 박스, 목록 카드는 평면 + 화살표로 같은 카드인데 모양이 달라 보였다). */}
              <ChevronRight size={18} className="shrink-0 text-ink-faint" aria-hidden="true" />
            </div>
            {/* v23.169 ④ — 00-home 예시 카드 2장 하단 레이아웃 통일: 히어로만 흰 상자(py-2 · h34)에 '장소 N곳'을 넣고
                '예시' 배지를 오른쪽 끝(ml-auto)에 둬, 목록 카드의 평문 한 줄(12px · 항목 수 바로 뒤 '예시' 배지 · gap-x-2 ·
                leading-4 · ink-mute)과 높이·요소 정렬이 달랐다. 목록 카드와 같은 한 줄 규칙을 써서 두 카드의 하단을 맞춘다. */}
            <span className="mt-2.5 mr-[100px] flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] font-medium leading-4 text-ink-mute max-[380px]:gap-x-1">
              {hero.destination && (
                <>
                  <span className="inline-flex min-w-0 items-center">
                    {/* v23.171 ① — 히어로 목적지를 메타 줄 맨 앞으로 옮긴다(핀 없는 글자 · aria-label '목적지 …' 그대로).
                        뒤의 가운뎃점이 '오사카'와 '📍 장소 N곳'을 갈라 준다. */}
                    <span className="truncate font-semibold text-ink-soft" data-testid="home-hero-destination" aria-label={tr(`목적지 ${planDestinationLabel(hero)}`, `Destination ${planDestinationLabel(hero)}`)}>
                      {planDestinationLabel(hero)}
                    </span>
                  </span>
                  <span aria-hidden="true" className="shrink-0 text-ink-faint">·</span>
                </>
              )}
              <span className="inline-flex items-center gap-1">
                <MapPin size={11} className="shrink-0 text-brand" aria-hidden="true" />
                <span className="truncate">{t('home.itemCount', { count: counts[hero.id] ?? 0 })}</span>
              </span>
              {isStarterPlan(hero) && (
                <span className={EXAMPLE_BADGE_CLASS} data-testid="plan-example-badge">
                  {t('home.exampleBadge')}
                </span>
              )}
            </span>
          </button>
          {/* 히어로에서도 바로 일행 초대 — v23.49 ③: 32px 아이콘만이라 '무슨 버튼인지 모른다'는 지적에
              따라 라벨('일행 초대')을 붙여 주 행동으로 읽히게 하고, 누르는 높이는 44px 띠로 넓혔다. */}
          <button
            type="button"
            onClick={() => onSharePlan(hero)}
            aria-label={tr(`${hero.title} 일행 초대`, `Invite people to ${hero.title}`)}
            data-testid="plan-share-quick"
            className={INVITE_PILL_CLASS}
          >
            <UserPlus size={13} />
            {/* 390px 에서 카드 폭을 넘지 않도록 라벨은 4자로 줄인다. */}
            {tr('일행 초대', 'Invite')}
          </button>
          </div>
        )}

          {plans === null && (
            /*
             * v23.51 ② — 회색 뼈대 3장을 걷어낸다.
             * 3자 평가가 '첫 화면이 로딩 스켈레톤 회색 상자'로 찍혀 첫인상 점수를 잃었고,
             * Gemini 는 "빈 화면 대신 무엇이 오는지 보여 주라"고 했다. 불러오는 중이라는 사실은
             * 한 줄로만 말하고, 그 자리에 **지금 바로 누를 수 있는** 샘플 카드를 둔다(로컬 화면이라
             * 데이터를 기다리지 않는다).
             */
            <div className="card p-3.5" data-testid="home-loading-sample" aria-busy="true">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 animate-pulse rounded-full bg-brand/60" />
                <p className="text-[12px] font-semibold text-ink-faint">{tr('일정을 불러오는 중…', 'Loading your plans…')}</p>
              </div>
              <div className="mt-2.5 flex items-center gap-2.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand">
                  <Layers size={17} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-extrabold text-ink">{tr('샘플 일정 둘러보기', 'Sample plan walkthrough')}</span>
                  <span className="mt-0.5 block text-[12px] leading-snug text-ink-mute">
                    {tr('저장 없이 Day 타임라인·투표·정산 화면을 먼저 볼 수 있어요.', 'See the day timeline, polls and split without saving anything.')}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setSampleOpen(true)}
                  className="press flex min-h-[36px] shrink-0 items-center gap-1 rounded-full border border-brand-200 bg-brand-50 px-3 text-[12px] font-bold text-brand"
                  data-testid="home-loading-sample-open"
                >
                  <Eye size={13} /> {tr('보기', 'View')}
                </button>
              </div>
            </div>
          )}

          {loadError && (
            <div className="card p-4 text-center" data-testid="home-load-error" role="alert">
              <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[#FFF4DC] text-[#7A5200]">
                <CloudOff size={18} aria-hidden="true" />
              </span>
              <p className="mt-2 text-[14px] font-extrabold text-ink">{tr('일정을 불러오지 못했어요', "Couldn't load your plans")}</p>
              <p className="mt-1 break-keep text-[12px] leading-relaxed text-ink-mute">
                {tr(
                  '일정이 지워진 게 아니에요 — 잠시 연결이 끊겼거나 서버가 느린 걸 수 있어요',
                  "Your plans aren't gone — the connection may have dropped or the server is slow",
                )}
              </p>
              {!online && (
                <p className="mt-1 break-keep text-[12px] font-semibold text-[#7A5200]">
                  {tr(
                    '지금은 오프라인 — 저장해 둔 오프라인 팩은 아래에서 열 수 있어요',
                    'You are offline — saved offline packs can still be opened below',
                  )}
                </p>
              )}
              <button type="button" onClick={retryLoad} className="btn-primary mt-3 h-11 px-5 text-[13px]" data-testid="home-load-retry">
                {tr('다시 불러오기', 'Try again')}
              </button>
            </div>
          )}

          {!loadError && plans !== null && visible.length === 0 && (
            <div className="empty-art" data-testid="home-empty">
              <span className="empty-art-icon">
                <CalendarPlus size={24} />
              </span>
              <p className="text-[15px] font-bold text-ink">
                {filter === 'all'
                  ? t('home.emptyAll')
                  : filter === 'travel'
                    ? t('home.emptyTravel')
                    : t('home.emptyDaily')}
              </p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-ink-mute">
                {t('home.emptyBody1')}
                <br />
                {t('home.emptyBody2')}
              </p>
              <button type="button" onClick={onNewPlan} className="btn-ghost mt-4 px-5">
                <Plus size={15} /> {t('home.emptyCta')}
              </button>
              {/* v23.51 ② — 만들기 전에 '어떻게 보이는지' 먼저 볼 수 있게. 저장 없이 화면만 체험한다. */}
              <button
                type="button"
                onClick={() => setSampleOpen(true)}
                className="mt-2 inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#E5E8EB] bg-white px-4 text-[12px] font-bold text-ink-soft shadow-card active:bg-[#F7F8FA]"
                data-testid="home-empty-sample"
              >
                <Layers size={14} className="text-brand" /> {tr('샘플 일정 둘러보기', 'Sample plan walkthrough')}
              </button>
              <p className="mt-1 text-[12px] text-ink-faint">{tr('저장 없이 예시 화면만 볼 수 있어요.', 'Nothing is saved — it is just a look.')}</p>
            </div>
          )}

          {/* 종료된 일정만 남았을 때 — 빈 화면 대신 이유와 다음 행동을 알려 준다. */}
          {plans !== null && visible.length > 0 && groups.upcoming.length === 0 && (
            <div
              className="rounded-[18px] border border-[#E7EAF0] bg-[#FBFCFD] px-4 py-5 text-center"
              data-testid="home-no-upcoming"
            >
              <p className="text-[14px] font-extrabold text-ink">
                {filter === 'travel'
                  ? t('home.noUpcomingTravel')
                  : filter === 'daily'
                    ? t('home.noUpcomingDaily')
                    : t('home.noUpcomingAll')}
              </p>
              <p className="mt-1 text-[12px] leading-relaxed text-ink-mute">{t('home.noUpcomingBody')}</p>
              <button type="button" onClick={onNewPlan} className="btn-ghost mt-3.5 px-4">
                <Plus size={14} /> {t('home.emptyCta')}
              </button>
            </div>
          )}

          {/* 히어로는 바로 위에서 이미 그렸으므로 목록에서는 건너뛴다 — 필터 카운터(sorted.length)는
              히어로까지 세므로 숫자와 화면에 보이는 카드 수가 맞는다(v23.31). */}
          {ownUpcoming.map((plan) => (
            <PlanCard
              key={plan.id}
              plan={plan}
              count={counts[plan.id] ?? 0}
              isShared={plan.owner_id !== user.id}
              onOpen={() => onOpenPlan(plan)}
              onShare={() => onSharePlan(plan)}
            />
          ))}

          {hasAnyPlan && aiCard}

          {/*
           * v23.99 ④ — 예시(샘플) 일정은 AI 코스 아래로 내리고, 내 일정이 있으면 기본으로 접어 첫 화면 밀도를 낮춘다.
           * 예시만 둘러보는 첫 방문에는 펼쳐 두어(v23.75 계약) 샘플을 바로 열 수 있고, 토글로 언제든 접고 펼친다.
           */}
          {exampleUpcoming.length > 0 && (
            <section
              className={examplesOpen ? 'space-y-2.5' : ''}
              data-testid="home-example-group"
              data-open={examplesOpen ? '1' : '0'}
            >
              {examplesOpen && (
                <div id="home-example-list" className="space-y-2.5">
                  {exampleUpcoming.map((plan) => (
                    <PlanCard
                      key={plan.id}
                      plan={plan}
                      count={counts[plan.id] ?? 0}
                      isShared={plan.owner_id !== user.id}
                      onOpen={() => onOpenPlan(plan)}
                      onShare={() => onSharePlan(plan)}
                    />
                  ))}
                </div>
              )}
              <button
                type="button"
                onClick={() => setExampleOverride(!examplesOpen)}
                aria-expanded={examplesOpen}
                aria-controls={examplesOpen ? 'home-example-list' : undefined}
                className="flex min-h-[36px] w-full items-center justify-center gap-1 rounded-xl bg-transparent px-3 py-2 text-[12px] font-semibold text-ink-soft underline decoration-[#C5CED9] underline-offset-2 active:bg-[#F2F4F6]"
                data-testid="home-example-toggle"
              >
                {examplesOpen
                  ? tr('예시 일정 접기', 'Hide sample plans')
                  : tr(`예시 일정 ${exampleUpcoming.length}개 더 보기`, `Show ${exampleUpcoming.length} sample plans`)}
                <ChevronDown
                  size={13}
                  className={`transition-transform ${examplesOpen ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>
            </section>
          )}

          {/* 종료된 일정 — 접힌 상태에서도 몇 개인지 보이고, 탭하면 지난 일정을 그대로 연다. */}
          {groups.ended.length > 0 && (
            <section className="mt-1 pt-1" data-testid="home-ended">
              <button
                type="button"
                onClick={() => toggleEnded(!endedOpen)}
                className="flex w-full items-center gap-2 rounded-[16px] border border-[#E7EAF0] bg-white px-3.5 py-3 text-left shadow-card active:bg-[#F7F8FA]"
                aria-expanded={endedOpen}
                aria-controls="home-ended-list"
                data-testid="home-ended-toggle"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F2F4F6] text-ink-mute">
                  <Archive size={14} />
                </span>
                <span className="text-[13px] font-extrabold text-ink">{t('home.endedTitle')}</span>
                <span
                  className="tnum rounded-full bg-[#F2F4F6] px-1.5 py-0.5 text-[12px] font-extrabold text-ink-soft"
                  data-testid="home-ended-count"
                >
                  {groups.ended.length}
                </span>
                <span className="ml-auto inline-flex shrink-0 items-center gap-0.5 text-[12px] font-semibold text-ink-faint">
                  {endedOpen ? t('home.endedCollapse') : t('home.endedExpand')}
                  <ChevronDown
                    size={14}
                    className={`transition-transform ${endedOpen ? 'rotate-180' : ''}`}
                  />
                </span>
              </button>
              {endedOpen && (
                <div id="home-ended-list" className="mt-2 space-y-2.5" data-testid="home-ended-list">
                  {groups.ended.map((plan) => (
                    <PlanCard
                      key={plan.id}
                      plan={plan}
                      count={counts[plan.id] ?? 0}
                      isShared={plan.owner_id !== user.id}
                      ended
                      onOpen={() => onOpenPlan(plan)}
                      onShare={() => onSharePlan(plan)}
                    />
                  ))}
                </div>
              )}
            </section>
          )}
        </section>

        {/*
         * v23.43 ① — 하단은 **백업 행동 한 줄**만 남긴다.
         * v23.42 에서는 상단 배너(저장 위치)와 이 자리가 같은 말을 두 번 했고, 외부 평가 3곳 중 2곳이
         * "홈 상단과 하단이 같은 내용을 반복한다"고 지적했다. 같은 말을 줄이는 대신 **다른 일**을 한다:
         * 저장 위치는 위 배너, 로그인 전환은 마이 노란 배너, 여기는 '백업 파일로 내보내기' 한 동작.
         */}
        {(plans?.length ?? 0) > 0 && (!guestLive || !isStandalone()) && (
          /* v23.111 ① — 360×800 기본 뷰포트에서 `+ 새 일정` FAB(오른쪽 고정)가 '홈 화면에 추가' 버튼의 오른쪽을 가리던 겹침.
             380px 이하에서는 두 버튼을 왼쪽 정렬 세로 배치(우측 112px 비움)로 바꿔 FAB 왼쪽 경계(약 240px) 안에 들어오게 한다.
             391px 이상(390 포함)은 기존처럼 가운데 한 줄. */
          /* v23.112 ③ — 360×800 기본 뷰포트(scroll 0)에서 '홈 화면에 추가' 아래가 탭바에 4px 까지 붙던 것: 380px 이하만 위 여백 mt-5→mt-1(20→4px)으로 줄여 두 버튼을 16px 위로 올린다(실측 탭바 top 734 · 버튼 bottom 722 → 여유 12px · FAB 겹침 0 유지). */
          /* v23.117 ⑤ — Gemini: 360px 홈 하단 '백업 내보내기 / 홈 화면에 추가'가 두 줄로 쌓인다 → 380px 이하도 한 줄(start 정렬).
             한 줄이 되면 높이가 40px 줄어 scroll 0 에서도 FAB 띠(y≈682~730) 위에 머문다 — 상세 겹침은 화면 회귀에서 실측한다. */
          /* v23.140 ① — 390px 에서도 링크 줄 오른쪽에 FAB 폭(104px)을 비운다: 종료된 일정을 펼치면 내용이 길어져
             링크 줄이 화면 맨 아래(FAB 띠 724~774)에 걸릴 때 '홈 화면에 추가' 오른쪽 끝이 `+ 새 일정` FAB 아래로
             들어가던 겹침(Gemini 04b-home-density 지적). 안전 영역(화면 폭 − 우 104px) 안에서 가운데 정렬을 유지한다.
             v23.140 Gemini 교차검증 [중] 반영: 혹시 두 줄로 꺾여도 44px 누름 띠(after h-11 = 위아래 6px)가 서로 겹치지 않게 gap-y 2→14px.
             (390 실측 두 링크 합계 197px < 안전 폭 254px → 한 줄 유지 · max-[380px]:pr-[104px] 는 기존 계약 리터럴 보존용, 실효는 공통 pr 과 같다) */
          /* v23.141 ② — 우측 104px 비움은 FAB 세로 띠가 가까울 때만(`${footerNearFab ? 'pr-[104px]' : ''}`).
             그 밖에는 가운데 정렬(390 실측 링크 중심 143→195) · 380px 이하 좌측 정렬은 두 링크 합계 203px < 안전 폭 224px 라 항상 FAB 왼쪽(246) 안에 들어와 그대로 둔다. */
          <div
            ref={footerRowRef}
            className={`mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-3.5 max-[380px]:mt-1 max-[380px]:justify-start max-[380px]:gap-1.5 max-[380px]:pr-[104px] ${footerNearFab ? 'pr-[104px]' : ''}`}
            data-testid="home-footer-row"
            data-footer-near-fab={footerNearFab ? 'true' : 'false'}
          >
            {/* v23.126 ② — 홈 하단 보조 동작(백업 내보내기·홈 화면 추가)을 카드형 알약에서 보조 텍스트 링크 한 줄로 낮춰
                '+ 새 일정' FAB 가 홈의 유일한 주 행동으로 보이게 한다(Gemini 첫인상). 터치 높이 32px·testid·문구는 그대로. */}
            {/* v23.82 ④ — 홈 본문의 '공동보관함' 알약 버튼 제거(하단 탭과 중복 — Gemini). */}
            {/*
             * v23.158 ① — 게스트(실서버)에게는 이 하단 '백업 파일 저장' 링크를 두지 않는다.
             * 바로 위 게스트 백업 띠(home-guest-backup-nudge)가 같은 일(백업 저장 1/2)을 이미 주 동작으로
             * 맡고 있어, 같은 말이 위·아래 두 번 나왔다(Gemini Pro 2차: 히어로 카드 아래 '백업 파일 저장' 중복).
             * 로그인 계정·데모에는 위 띠가 없으므로 이 링크를 그대로 둔다 — 마이 › 백업·복원으로 가는 보조 동선이다.
             */}
            {!guestLive && (
            <button
              type="button"
              onClick={() => navigate('/me')}
              className="relative inline-flex min-h-[32px] items-center gap-1 rounded-lg px-1.5 after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2 after:content-[''] text-[12px] font-semibold text-ink-soft underline decoration-[#C5CED9] underline-offset-2 active:bg-[#F2F4F6] max-[380px]:px-2"
              aria-label={tr('백업 파일 저장 · 마이에서 — 마이페이지 백업·복원', 'Save backup file · in My — Backup & restore in My page')}
              data-testid="home-store-footer"
              title={tr('마이페이지의 백업·복원에서 이 기기의 일정을 JSON 파일로 내보내요', 'Export this device’s plans as a JSON file in My › Backup & restore')}
            >
              <CloudDownload size={12} /> {tr('백업 파일 저장', 'Save backup file')}
              {/* v23.175 ⑤ — 위 3단계 복원 안내(게스트 흐름)와 구분되도록 이 링크가 마이페이지의 '내보내기'로 가는 보조 동선임을 눈글자로 밝힌다. */}
              <span className="font-medium text-ink-faint" data-testid="home-store-footer-hint">{tr('· 마이에서', '· in My')}</span>
            </button>
            )}
            {/*
             * v23.45 ② — 게스트 PWA 안내는 v23.44 에서 이 줄로 옮겼지만 **32px 아이콘만**이라
             * 무슨 버튼인지 알 수 없다는 지적(Gemini 1부·Claude)이 남았다. 아이콘 옆에 라벨을 붙인다.
             */}
            {guestLive && !isStandalone() && (
              <button
                type="button"
                onClick={() => navigate('/me')}
                className="relative inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-lg px-1.5 after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2 after:content-[''] text-[12px] font-semibold text-ink-soft underline decoration-[#C5CED9] underline-offset-2 active:bg-[#F2F4F6] max-[380px]:px-2"
                aria-label={tr('폰 홈 화면에 추가 — 마이에서 방법 보기', 'Add to your home screen — see how in My page')}
                data-testid="home-pwa-hint"
              >
                <Smartphone size={12} className="text-brand" />
                {tr('홈 화면에 추가', 'Add to home')}
              </button>
            )}
          </div>
        )}
      </main>

      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom,0px)+58px)] z-40 flex justify-center">
        <div className="flex w-full max-w-[480px] justify-end px-4 pb-3">
          <button
            ref={fabRef}
            type="button"
            onClick={onNewPlan}
            className="pointer-events-auto flex items-center gap-1.5 rounded-full bg-brand px-4 py-3.5 text-[14.5px] font-bold text-white shadow-fab transition-transform active:scale-[0.97]"
            data-testid="home-new-plan"
          >
            <Plus size={18} strokeWidth={2.6} /> {t('home.newPlan')}
          </button>
        </div>
      </div>

      <BottomNav active="home" />
      <ProModal open={proOpen} onClose={() => setProOpen(false)} />
      <GuestSaveSheet open={saveSheetOpen} onClose={() => setSaveSheetOpen(false)} user={user} />
      <GuestRestorePrompt
        open={restorePromptOpen}
        lastBackupAt={deviceBackupAt}
        onGoRestore={() => {
          setRestorePromptOpen(false);
          goGuestImport();
        }}
        onClose={() => setRestorePromptOpen(false)}
      />
      <SamplePlanSheet
        open={sampleOpen}
        onClose={() => setSampleOpen(false)}
        onStart={() => {
          setSampleOpen(false);
          onNewPlan();
        }}
      />
    </div>
  );
}

import { useCallback, useEffect, useMemo, useRef, useState, type TouchEvent as ReactTouchEvent } from 'react';
import {
  AlertTriangle,
  AtSign,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  ClipboardList,
  CloudDownload,
  Copy,
  Download,
  FileDown,
  Images,
  Globe2,
  Info,
  ListChecks,
  ListOrdered,
  Loader2,
  LockKeyhole,
  LogOut,
  MapPin,
  MoreVertical,
  Pencil,
  Plane,
  Plus,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Ticket,
  Trash2,
  UserCheck,
  Vote,
  Wallet,
  X,
} from 'lucide-react';
import { askNickname, needsNickname } from '../../lib/nicknameGate';
import { downloadAlbumZip, sortPhotosForArchive } from '../../lib/albumExport';
import { registerOverlay } from '../../lib/overlay';
import { TimelineTab } from './TimelineTab';
import { suggestLandmarks, type LandmarkSuggestion } from '../../lib/landmarkSuggest';
import { OverviewTable } from './OverviewTable';
import { ChecklistTab } from './ChecklistTab';
import { SplitTab } from './SplitTab';

import { PlaceSheet } from './PlaceSheet';
import { MemoSheet } from './MemoSheet';
import { ItemCommentSheet } from './ItemCommentSheet';
import { TravelBar } from './TravelBar';
import { DestinationPickerSheet } from './DestinationPickerSheet';
import { DestinationSuggestBar } from './DestinationSuggestBar';
import { BulkReorderSheet } from './BulkReorderSheet';
import { FlightSheet } from './FlightCards';
import { PinnedSheet } from './FlightCards';
import { PollSheet } from './PollCard';
import { GroupBoardSheet, type RosterPerson } from './GroupBoardSheet';
import { PlanBSheet } from './PlanBSheet';
import { VoucherSheet, VoucherWalletSheet } from './VoucherSheet';
import { PrintSummarySheet } from './PrintSummarySheet';
import { SuperappTour, isTourDone, markTourDone, tourSteps } from './SuperappTour';
import { CourseFillSheet } from './CourseFillSheet';
import { AiPlanModal } from '../AiPlanModal';
import { GuestSaveSheet } from '../GuestSaveSheet';
import { OfflinePackSheet } from './OfflinePackSheet';
import { OfflinePackView } from './OfflinePackView';
import { MapPickerSheet } from '../map/MapPickerSheet';
import { ItemMapSheet } from '../map/ItemMapSheet';
import { DirectionsSheet } from '../map/DirectionsSheet';
import { destinationOverseas, isKoreaPoint } from '../../lib/mapScope';
import { directionUrlForApp, type MapTarget } from '../../lib/mapLinks';
/* v23.49 ② — 게스트 저장·백업 유도(장소 3곳 직후·공유 직전 1회) */
import {
  GUEST_NUDGE_PLACES,
  countNudgePlaces,
  dismissGuestStrip,
  guestFirstSaveStrip,
  guestNudgeReason,
  guestStripDismissed,
  type GuestNudgeReason,
} from '../../lib/guestNudge';
/* v23.65 ① — 첫 항목을 담은 순간부터 두는 상주 안내(백업 확인되면 사라짐) */
import { isBackupConfirmed, readLastBackupAt } from '../../lib/backupMemory';
import { liveHintSeen, markLiveHintSeen, liveStatusNoteSeen, markLiveStatusNoteSeen } from '../../lib/liveHint';
import { toastLiftAboveActionBar } from '../../lib/layout';
import { MAP_TEXT } from '../../lib/mapCopy';
import { buildScheduleSummary } from '../../lib/scheduleSummary';
import type { TripDestination } from '../../data/destinations';
import {
  autoTitleForDestination,
  destinationPatch,
  destinationTextPatch,
  dismissSuggestion,
  shouldSuggestDestination,
  type DestinationGuess,
} from '../../lib/destinationGuess';
import { resolveItemPlace } from '../../lib/itemPlaceResolve';
import { Sheet } from '../ui/Sheet';
import { Modal } from '../ui/Modal';
import { Switch } from '../ui/Controls';
import { useToast } from '../ui/Toast';
import { ProModal } from '../ProModal';
import { db, dataMode } from '../../services/db';
import { isStarterPlan } from '../../lib/starter';
import { supabase } from '../../services/supabaseClient';
import { normalizePlan } from '../../services/supabaseBackend';
import { addDays, dayCount, formatShort, isISODate, planDateLine } from '../../lib/date';
import { fetchForecast, forecastForDate, type ForecastInfo } from '../../lib/weather';
import { holidayLabelOn, holidayShortOn } from '../../data/krHolidays';
import { useLocalClock } from '../../hooks/useLocalClock';
import { useKeyedLock, useSubmitLock } from '../../hooks/useSubmitLock';
import {
  planDestinationLabel,
  isOverseasPlan,
  localTodayISO,
  planTimezone,
  planTodayDayIndex,
} from '../../lib/timezone';
import { addMinutes, copyText } from '../../lib/format';
import { compareDayItems, hasTime, timeText } from '../../lib/itemOrder';
import { pollWinner } from '../../lib/polls';
import { navigate, shareUrl } from '../../lib/router';
import { encodeShareSnapshot } from '../../lib/sharePayload';
import { usePro } from '../../lib/pro';
import { aiTriesLeft } from '../../lib/freeLimits';
import {
  loadOfflinePack,
  notifyOfflinePackChanged,
  saveOfflinePack,
  type OfflinePack,
} from '../../lib/offlinePack';
import { getLang, setDriverLang, t, useLang, useTranslate } from '../../lib/i18n';
import { GUEST_TO_LIVE, liveStatusOf, nextLiveState, type LivePerson } from '../../lib/liveStatus';
import { isGroupSize, toRosterPeople } from '../../lib/group';
import type {
  AppUser,
  Expense,
  FlightCard,
  Member,
  NoticeCheck,
  PendingInvite,
  Plan,
  PlanItem,
  PlanNotice,
  ProfileHit,
  Voucher,
} from '../../types';
import type { PlanPatch } from '../../services/types';
import { chronologicalDayOrder, flightNeedsAirportItems, isAutoAirportItem, planFlightAirportSync, toNewPlanItem } from '../../lib/airports';

type SubTab = 'timeline' | 'checklist' | 'split';

const SUB_TABS: { value: SubTab; labelKey: string; icon: typeof CalendarDays }[] = [
  { value: 'timeline', labelKey: 'plan.tabTimeline', icon: CalendarDays },
  { value: 'checklist', labelKey: 'plan.tabChecklist', icon: ListChecks },
  { value: 'split', labelKey: 'plan.tabSplit', icon: Wallet },
];

/**
 * 삭제 후 실행취소를 기다리는 시간.
 * 고령자 등 손이 느린 사용자도 여유 있게 되돌릴 수 있도록 5초 → 8초로 늘렸다.
 */
const DELETE_UNDO_MS = 8000;

/**
 * 8초 실행취소 대기 중에 앱이 닫히면 pagehide 의 비동기 삭제가 취소될 수 있다.
 * 확정 대기 중인 삭제 id 를 기기에 남겨 두고, 다음 진입 때 한 번 더 지운다.
 */
const PENDING_DELETES_KEY = 'moaplan.pendingDeletes.v1';

function readPendingDeleteIds(): string[] {
  try {
    const raw = localStorage.getItem(PENDING_DELETES_KEY);
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(list) ? list.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function writePendingDeleteIds(ids: string[]) {
  try {
    if (ids.length === 0) localStorage.removeItem(PENDING_DELETES_KEY);
    else localStorage.setItem(PENDING_DELETES_KEY, JSON.stringify([...new Set(ids)].slice(-50)));
  } catch {
    /* 저장 공간이 없으면 조용히 넘어간다 */
  }
}

function queuePendingDelete(id: string) {
  writePendingDeleteIds([...readPendingDeleteIds(), id]);
}

function unqueuePendingDelete(id: string) {
  writePendingDeleteIds(readPendingDeleteIds().filter((v) => v !== id));
}

/**
 * 클립보드 복사 실패 시 카톡용 요약 미리보기(`summary-preview`)의 글을 선택해 둔다.
 * 사용자는 길게 눌러 '복사'만 하면 되고, 선택할 수 없는 화면이면 false.
 */
function selectSummaryPreview(): boolean {
  try {
    const el = typeof document !== 'undefined' ? document.querySelector('[data-testid="summary-preview"]') : null;
    if (!el) return false;
    const range = document.createRange();
    range.selectNodeContents(el);
    const selection = window.getSelection();
    if (!selection) return false;
    selection.removeAllRanges();
    selection.addRange(range);
    return true;
  } catch {
    return false;
  }
}

/**
 * 일정의 제목·날짜·목적지·공개 범위는 서버가 주최자만 바꿀 수 있게 막아 두었다(트리거 42501).
 * 참여자가 그런 값을 건드리면 오는 영어 문구를 화면 문구로 바꿔, 원인을 알 수 있게 한다.
 */
function planMetaErrorText(error: unknown, tr: (ko: string, en: string) => string): string {
  const message = error instanceof Error ? error.message : String(error ?? '');
  if (/only the host|42501/i.test(message)) {
    return tr('일정의 제목·날짜·목적지는 주최자만 바꿀 수 있어요.', 'Only the host can change the plan title, dates and destination.');
  }
  return message || tr('저장하지 못했어요.', "Couldn't save.");
}

export function PlanScreen({
  planId,
  onBack,
  user,
  onUser,
  initialMapPicker = false,
  initialShare = false,
  onShareConsumed,
}: {
  planId: string;
  onBack: () => void;
  user: AppUser;
  /** 닉네임을 정한 뒤 앱 전체의 사용자 정보를 갱신한다(v23.25) */
  onUser?: (user: AppUser) => void;
  initialMapPicker?: boolean;
  /** 홈 카드의 초대 버튼으로 들어왔을 때 공유 시트를 바로 연다(v23.41) */
  initialShare?: boolean;
  onShareConsumed?: () => void;
}) {
  const toast = useToast();
  const tr = useTranslate();
  const pro = usePro();
  useLang();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [items, setItems] = useState<PlanItem[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  /** 참여자 목록을 한 번이라도 불러왔는지 — 로드 전 빈 배열로 약속 라이브를 접지 않으려고 */
  const [membersReady, setMembersReady] = useState(false);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [notices, setNotices] = useState<PlanNotice[]>([]);
  const [noticeChecks, setNoticeChecks] = useState<NoticeCheck[]>([]);
  /** 단체(7명+) 명단·공지 시트 */
  const [groupOpen, setGroupOpen] = useState(false);
  /** Realtime 구독이 정상이면 15초 폴링을 멈춘다(단체 15명+ DB 부하 절감) */
  const [rtHealthy, setRtHealthy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [day, setDay] = useState(1);
  /** 실행 취소 때 현재 Day를 콜백 밖에서 비교하려고 최신 값을 들고 있는다. */
  const dayRef = useRef(day);
  dayRef.current = day;
  /** 사용자가 Day 탭을 직접 골랐으면 '오늘 Day' 자동 이동을 하지 않는다. */
  const dayTouched = useRef(false);
  const autoDayKey = useRef<string | null>(null);
  const clock = useLocalClock(30_000);
  const planTz = planTimezone(plan);
  const planToday = plan ? localTodayISO(planTz, clock) : '';
  const [subTab, setSubTabRaw] = useState<SubTab>('timeline');
  /**
   * 탭을 바꿀 때 본문 스크롤을 맨 위로 되돌린다(v23.46 ②).
   * 타임라인을 한참 내려 보다 정산 탭을 누르면 예전 스크롤이 그대로 남아, 맨 위의
   * '이번 여행 0원' 카드가 화면 위로 잘려 보였다(390×844 실측). 새 탭은 늘 첫 줄부터 읽는다.
   * Day 탭 줄·헤더는 sticky 라 위치가 그대로다.
   */
  const setSubTab = (next: SubTab) => {
    if (next === subTab) return;
    setSubTabRaw(next);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };
  /** Day 탭 줄이 가로로 넘칠 때 오른쪽에 "더 있음" 페이드를 보여 주기 위한 상태 */
  const dayStripRef = useRef<HTMLDivElement | null>(null);
  const [dayStripHint, setDayStripHint] = useState(false);
  const syncDayStrip = useCallback(() => {
    const el = dayStripRef.current;
    if (!el) return;
    setDayStripHint(el.scrollWidth - el.clientWidth - el.scrollLeft > 8);
  }, []);
  /** '전체' 보기 — 모든 Day를 한 표로 모아 본다(트랩플랜 '전체' 탭 벤치마킹). */
  const [allDays, setAllDays] = useState(false);
  /** 현재 날씨 + 16일 예보 — 환율 바·Day 탭·준비물 추천이 함께 쓴다. */
  const [forecast, setForecast] = useState<ForecastInfo | null>(null);
  /** 카드 편집 모드 — 기본 보기에서는 순서 핸들·삭제를 숨기고, 이 모드에서만 보여 준다(v23.25). */
  const [inlineEditing, setInlineEditing] = useState(false);
  const [showMap, setShowMap] = useState(true);
  /**
   * v23.87 ③ — 빈 일정에서 추천 랜드마크를 1탭으로 담은 직후 보여 주는 다음 행동 안내.
   * 단순 토스트로 끝내지 않고 "지도에 1번 핀이 찍혔어요" 한 줄과 [지도 보기]·[다음 장소 추가]를
   * 타임라인 위에 잠시 띄운다(닫거나 다음 장소를 열면 사라짐).
   */
  const [landmarkFollowUp, setLandmarkFollowUp] = useState<{ title: string; planId: string; day: number } | null>(null);
  /**
   * v23.98 ④ — 랜드마크 1탭 뒤 뜨는 상단 완료 토스트(3.8초·'누르면 닫기 · 길게 누르면 유지' 힌트)가 떠 있는 동안은
   * 후속 안내 배너를 잠시 미룬다. 예전에는 토스트·힌트·환율/날씨 카드·게스트 배지·배너가 한 화면에 겹쳐
   * 시각이 밀렸다(Gemini Pro v23.97 05h 지적). 토스트가 사라지면(또는 누르면 닫으면) 배너가 이어 뜬다.
   * 안전 장치로 4.2초 타이머도 함께 둔다.
   */
  const [landmarkFollowUpReady, setLandmarkFollowUpReady] = useState(false);
  const landmarkFollowTimer = useRef<number | null>(null);
  const clearLandmarkFollowTimer = useCallback(() => {
    if (landmarkFollowTimer.current) {
      window.clearTimeout(landmarkFollowTimer.current);
      landmarkFollowTimer.current = null;
    }
  }, []);
  useEffect(() => {
    if (landmarkFollowUp && !landmarkFollowUpReady && !toast.topActive) {
      clearLandmarkFollowTimer();
      setLandmarkFollowUpReady(true);
    }
  }, [landmarkFollowUp, landmarkFollowUpReady, toast.topActive, clearLandmarkFollowTimer]);
  useEffect(() => clearLandmarkFollowTimer, [clearLandmarkFollowTimer]);
  /** v23.87 교차검증 [중] — Day를 바꾸거나 다른 일정으로 이동하면 지난 안내 줄을 지운다(다른 날 핀 번호로 남지 않게). */
  useEffect(() => {
    clearLandmarkFollowTimer();
    setLandmarkFollowUp(null);
    setLandmarkFollowUpReady(false);
  }, [day, plan?.id, clearLandmarkFollowTimer]);
  const [showLive, setShowLive] = useState(true);
  /**
   * v23.121 ⑤ — '위치 공유' 토글을 **처음 켜는 순간** 한 번만: 위치를 자동으로 보내지 않고
   * 출발·도착 상태만 공유한다는 사실을 토스트 한 줄로 알려 준다(Haiku 5.2순위). 꺼는 동작에는
   * 띄우지 않고, 한 번 띄운 뒤에는 `moaplan.liveStatusNote.v1` 로 기억해 다시 말하지 않는다.
   */
  const toggleLive = useCallback(() => {
    liveTouched.current = true;
    const next = !showLive;
    setShowLive(next);
    if (next && !liveStatusNoteSeen()) {
      markLiveStatusNoteSeen();
      toast.show(
        tr(
          "상태만 공유해요 — 위치를 자동으로 보내지 않고, 출발·도착 상태만 일행에게 보여요.",
          'Status only — your location is not sent automatically; the group sees only leaving or arrived.',
        ),
        'default',
        /* v23.123 ① — 하단 고정 액션 바('+ 장소 추가'·메모)를 덮지 않게 바 위 16px 로 올려 띄운다.
           바는 흐름 끝에 있어 스크롤 따라 위치가 달라지므로 누르는 순간의 바 윗변으로 lift 를 계산한다(화면 밖이면 0). */
        {
          duration: 5200,
          lift: toastLiftAboveActionBar(
            document.querySelector('.timeline-action-bar')?.getBoundingClientRect().top ?? null,
            window.innerHeight,
          ),
        },
      );
    }
  }, [showLive, toast, tr]);
  /** v23.55 ① — '도착' 2자 축약의 뜻(일행과 실시간 위치 공유)을 처음 한 번만 알려 주는 말풍선. */
  const [liveHintOpen, setLiveHintOpen] = useState(() => !liveHintSeen());
  const dismissLiveHint = useCallback(() => {
    setLiveHintOpen(false);
    markLiveHintSeen();
  }, []);
  const [shareOpen, setShareOpen] = useState(Boolean(initialShare));
  /** v23.100 ② — 카톡용 요약 미리보기 접기/펼치기(기본 앞 110자 말줄임 · '요약 전체 보기'로 펼침). */
  const [summaryExpanded, setSummaryExpanded] = useState(false);
  /* v23.100 교차검증 [하] — 공유 시트를 닫으면 펼침 상태를 기본(접힘)으로 되돌린다. */
  useEffect(() => {
    if (!shareOpen) setSummaryExpanded(false);
  }, [shareOpen]);
  /** v23.49 ② — 게스트 저장·백업 안내를 자동으로 한 번 띄울 때의 이유(없으면 닫혀 있음) */
  const [saveNudge, setSaveNudge] = useState<GuestNudgeReason | null>(null);
  /**
   * v23.50 ③ — 자동 1회 안내를 **닫은 게스트**가 공유 시트에서 다시 열기 위한 상태.
   * 자동 유도는 한 번뿐이지만, "어디에 저장되는지"를 다시 확인하고 싶은 순간은 남는다.
   */
  const [saveInfoManual, setSaveInfoManual] = useState(false);
  /** v23.95 ① — 게스트 띠·미니 칩에서 열면 'strip' 이유를 넘겨 시트 첫 문장이 백업을 바로 말한다. */
  const [saveInfoFromStrip, setSaveInfoFromStrip] = useState(false);
  /**
   * v23.65 ① — 게스트가 항목을 처음 담은 때부터 보이는 상주 안내인가.
   * 백업 파일을 받고 '저장했어요'까지 확인하면 사라진다(안내가 진전을 따라간다).
   * 시트를 열었다 닫는 것만으로는 사라지지 않는다 — 자동 모달(v23.49)과 역할이 다르다.
   *
   * v23.65 교차검증 반영(제미나이 3.5 Flash Lite 지적) — useMemo 로 감싸면 시트 안에서
   * '저장했어요'를 눌러도 의존성(items)이 그대로라 값이 남아 스트립이 늦게 사라졌다.
   * localStorage 읽기는 두 키뿐이고 동기 비용이 작아, 렌더마다 읽어 상태를 사실에 맞춘다.
   */
  /**
   * v23.66 ② — 사용자가 `×` 로 접은 상태. sessionStorage 를 렌더마다 읽어(위 v23.65 교차검증과 같은 이유)
   * 접는 즉시 사라지고, 앱을 다시 열면 다시 보인다(이번 세션 동안만 숨김).
   */
  const [guestStripClosed, setGuestStripClosed] = useState(false);
  const guestStripShown = guestFirstSaveStrip(user.is_guest, items, {
    backupConfirmed: isBackupConfirmed(readLastBackupAt()),
    dismissed: guestStripClosed || guestStripDismissed(),
  });
  /** v23.99 ⑤ — 공유 시트 게스트 백업 안내가 지금 백업 상태(전/후)를 말하도록 기기 기억을 읽는다. */
  const guestBackupAt = user.is_guest ? readLastBackupAt() : null;
  /** 안내를 닫은 뒤에 공유 시트를 이어서 열지 */
  const shareAfterNudge = useRef(false);
  /** 한 번만 자동으로 열고, 같은 일정을 다시 열 때는 열지 않게 표시를 지운다. */
  useEffect(() => {
    if (initialShare) onShareConsumed?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /** 공유 시트의 '공개 범위'는 기본으로 접어 둔다 — 링크 보내기가 첫 행동이 되게. */
  const [shareScopeOpen, setShareScopeOpen] = useState(false);
  /**
   * 일정 화면을 내리면 상단 정보 칩(날씨·현지 시각·환율)을 접는다(v23.31).
   * 390×844 에서 머리·칩·Day 탭·예산이 세로 40%를 차지해 정작 일정 카드가 1.8개만 보이던 문제.
   * 맨 위로 돌아오면 다시 펼쳐진다.
   */
  const [compactTop, setCompactTop] = useState(false);
  useEffect(() => {
    // 접히면 문서가 ~48px 짧아져 scrollY 가 임계값 아래로 내려간다 → 여는 기준(70)과 닫는 기준(110)을
    // 나눠 두지 않으면 접힘/펼침이 반복된다(제미나이 교차검증 지적). 스크롤 핸들러는 rAF 로 한 프레임 한 번만.
    // v23.63 ④ — 닫는 기준을 180 → 110 으로 낮춰, 일정을 조금만 내려도 날씨·환율 칩이 먼저 비켜 준다
    // (Gemini: 상단 보조 정보가 화면 30%를 차지). 여는 기준도 120 → 70 으로 함께 낮춰 히스테리시스 40px 유지.
    let compact = false;
    let raf = 0;
    const measure = () => {
      raf = 0;
      const y = window.scrollY;
      if (!compact && y > 110) {
        compact = true;
        setCompactTop(true);
      } else if (compact && y < 70) {
        compact = false;
        setCompactTop(false);
      }
    };
    const onScroll = () => {
      if (raf) return;
      raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame(measure) : (measure(), 0);
    };
    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf);
    };
  }, []);

  /** 초대 링크 다시 만들기 — 예전 링크가 바로 막히는 파괴적 동작이라 한 번 더 확인한다(v23.22). */
  const [rotateConfirm, setRotateConfirm] = useState(false);
  const [shareInfoOpen, setShareInfoOpen] = useState(false);
  const [inviteQuery, setInviteQuery] = useState('');
  const [inviteHits, setInviteHits] = useState<ProfileHit[]>([]);
  const [inviteSearching, setInviteSearching] = useState(false);
  const [pendingInvites, setPendingInvites] = useState<PendingInvite[]>([]);
  const [invitingHandle, setInvitingHandle] = useState<string | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  /** 지난 사진(포토북) 읽기 전용 보관함 — 탭은 없앴지만 기존 사진은 열어 볼 수 있게(v23.25). */
  const [photoArchiveOpen, setPhotoArchiveOpen] = useState(false);
  /** 보관함에서 고른 사진(정렬된 목록의 위치) — 원본 비율로 크게 본다(v23.28). */
  const [photoView, setPhotoView] = useState<number | null>(null);
  /** 라이트박스 터치 스와이프 — 손가락 시작점과 끝점(v23.30). */
  const photoSwipeStart = useRef<{ x: number; y: number } | null>(null);
  /** 스와이프 직후 뒤따라오는 click(닫기)을 삼키는 시각 (ms). */
  const photoSwipedAt = useRef(0);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [placeOpen, setPlaceOpen] = useState(false);
  /** 일정 안에서 목적지(도시)를 고르고 바꾸는 시트 */
  const [destPickerOpen, setDestPickerOpen] = useState(false);
  /** '미정' 일정에 해외 장소를 담았을 때의 도시 제안 — 닫으면 이 일정에서는 다시 뜨지 않는다 */
  const [destSuggestClosed, setDestSuggestClosed] = useState(false);
  const [destSuggestApplying, setDestSuggestApplying] = useState(false);
  /** 빈 일정 한 번에 채우기 — AI 코스 / 인기 공개 코스 */
  const [aiFillOpen, setAiFillOpen] = useState(false);
  const [courseFillOpen, setCourseFillOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PlanItem | null>(null);
  const [memoOpen, setMemoOpen] = useState(false);
  /** 한 줄 코멘트 시트에 열 항목과, 카드 뱃지용 코멘트 수 */
  const [commentItem, setCommentItem] = useState<PlanItem | null>(null);
  const [commentCounts, setCommentCounts] = useState<Record<string, number>>({});
  const [memoEditing, setMemoEditing] = useState<PlanItem | null>(null);
  /** 사용자가 약속 라이브를 직접 열고 닫았으면 자동 접힘을 하지 않는다. */
  const liveTouched = useRef(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [flightOpen, setFlightOpen] = useState(false);
  const [pinnedOpen, setPinnedOpen] = useState(false);
  const [pollEditorOpen, setPollEditorOpen] = useState(false);
  const [mapPickerOpen, setMapPickerOpen] = useState(initialMapPicker);
  /** 장소 상세 지도 시트(기본 지도·네이버·카카오·구글) */
  const [itemMapItem, setItemMapItem] = useState<PlanItem | null>(null);
  /** 타임라인 카드 '길 찾기' — 국내 장소는 지도 앱을 고르는 작은 시트 */
  const [directionTarget, setDirectionTarget] = useState<MapTarget | null>(null);
  const [planBItem, setPlanBItem] = useState<PlanItem | null>(null);
  const [voucherItem, setVoucherItem] = useState<PlanItem | null>(null);
  const [walletOpen, setWalletOpen] = useState(false);
  const [shareLink, setShareLink] = useState('');
  const [publishOpen, setPublishOpen] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);
  /** 초보자 3단계 가이드 — 처음 열 때 한 번, 상단 ? 로 다시 열기 */
  const [tourOpen, setTourOpen] = useState(false);
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [paywallHeadline, setPaywallHeadline] = useState<string | undefined>(undefined);
  /** 오프라인 팩(팀 패스) — 저장된 사본, 저장 시트, 사본 열람 화면 */
  const [offlineSheetOpen, setOfflineSheetOpen] = useState(false);
  const [savedPack, setSavedPack] = useState<OfflinePack | null>(() => loadOfflinePack(planId, user.id));
  const [packView, setPackView] = useState<{ pack: OfflinePack; preview: boolean } | null>(null);
  /** 데모에서 다른 참여자로 투표해 1인 1표를 확인하기 위한 선택 */
  const [demoVoter, setDemoVoter] = useState('');
  /** 삭제 예약(8초 실행 취소) 타이머 */
  const pendingDeletes = useRef<Map<string, number>>(new Map());
  /** 실행 취소 큐 — 연속 삭제해도 앞의 삭제를 덮어쓰지 않는다. */
  const undoStack = useRef<PlanItem[]>([]);
  /** 좋아요·투표처럼 여러 항목을 각각 잠그는 잠금 — 연타로 같은 요청이 두 번 나가지 않게 한다. */
  const actionLocks = useKeyedLock();
  /** 같은 항목 좋아요 두 번을 0.4초 안에 누르면 한 번으로 본다(연타로 좋아요가 풀리는 것 방지). */
  const likeTaps = useRef<Map<string, number>>(new Map());
  /** 항공편 카드 저장·삭제 연타 방지 */
  const flightLock = useSubmitLock();

  /**
   * 카톡용 일정 요약(공유 시트 미리보기와 복사에 같은 글을 쓴다).
   * 예약번호·숙소 비밀번호 같은 민감정보는 이 글에 들어가지 않는다.
   */
  const summaryText = useMemo(
    () =>
      plan
        ? buildScheduleSummary({
            plan,
            items,
            lang: getLang(),
            shareUrl: plan.is_public ? shareLink || shareUrl(plan.share_slug) : undefined,
          })
        : '',
    [plan, items, shareLink],
  );

  /**
   * v23.100 ② — 미리보기 기본값은 앞 110자(약 7줄)만 보여 주고 끝에 '…'을 붙인다.
   * CSS 줄 수 제한(-webkit-line-clamp)은 pre-wrap 줄바꿈과 만나면 말줄임 위치가 어긋나
   * 다음 줄 꼬리가 남는 경우가 있어, 글자 수로 자르고 전체 보기는 토글로 연다.
   */
  const summaryPreview = useMemo(() => {
    const trimmed = summaryText.trim();
    if (trimmed.length <= 110) return summaryText;
    return `${Array.from(trimmed).slice(0, 110).join('').replace(/\s+$/, '')}…`;
  }, [summaryText]);

  const copySummary = async () => {
    const ok = await copyText(summaryText);
    if (ok) {
      toast.show(tr('카톡에 붙여넣을 일정 요약을 복사했어요.', 'Copied the schedule summary for KakaoTalk.'), 'success');
      return;
    }
    // 클립보드 API 가 막힌 환경(구형 WebView·권한 거부) — 미리보기 글을 선택해 두고
    // 길게 눌러 복사할 수 있게 한다. 복사가 안 됐는데 '복사했어요'라고 말하지 않는다.
    const selected = selectSummaryPreview();
    toast.show(
      selected
        ? tr('복사 권한이 없어 미리보기 글을 선택했어요. 길게 눌러 복사해 주세요.', 'Clipboard is blocked — the preview text is selected. Long-press to copy.')
        : tr('복사에 실패했어요. 미리보기 글을 길게 눌러 복사해 주세요.', 'Copy failed — long-press the preview text to copy.'),
      'error',
    );
  };

  /**
   * 타임라인 카드의 '길 찾기'.
   * - 해외 일정·해외 장소: 구글맵 길 안내를 바로 연다(브리프: 해외는 바로 구글맵).
   * - 국내 장소: 네이버·카카오·구글 중 고르는 작은 시트를 연다.
   */
  const openDirections = (item: PlanItem) => {
    if (!plan) return;
    const target: MapTarget = { title: item.title, address: item.address, lat: item.lat, lng: item.lng };
    const hasCoords = typeof item.lat === 'number' && typeof item.lng === 'number';
    const domestic = hasCoords ? isKoreaPoint({ lat: item.lat as number, lng: item.lng as number }) : !destinationOverseas(plan.destination);
    if (domestic) {
      setDirectionTarget(target);
      return;
    }
    /* 좌표가 없으면 구글맵은 이름을 검색한다. 그때 도시 이름을 붙이지 않으면 '이치란 라멘'처럼
       흔한 이름이 현재 위치(한국) 기준 동명 매장으로 열린다(v23.35 교차검증). 일정의 여행 도시를
       검색어에 붙이고, 같은 도시명이 주소에 이미 있으면 두 번 넣지 않는다. */
    const city = (plan.destination ?? '').trim();
    const addressWithCity = hasCoords
      ? item.address
      : [item.address, city && !(item.address ?? '').includes(city) ? city : ''].filter(Boolean).join(' ');
    const url = directionUrlForApp('google', hasCoords ? target : { title: item.title, address: addressWithCity });
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.target = '_blank';
    anchor.rel = 'noreferrer noopener';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    /* v23.35: 좌표가 없으면 구글맵은 '길 안내'가 아니라 **이름 검색**을 연다.
       그런데도 '길 안내를 열었어요'라고 말하면 결과 화면에서 다른 것을 보게 된다 —
       실제로 열린 화면을 그대로 알린다. */
    toast.show(
      hasCoords
        ? tr(MAP_TEXT.directionsOpened.ko, MAP_TEXT.directionsOpened.en)
        : tr(MAP_TEXT.directionsSearchOnly.ko, MAP_TEXT.directionsSearchOnly.en),
      'success',
    );
  };

  const handleCommentCount = useCallback((itemId: string, count: number) => {
    setCommentCounts((prev) => (prev[itemId] === count ? prev : { ...prev, [itemId]: count }));
  }, []);

  const load = useCallback(async () => {
    try {
      // 오프라인이면 서버를 기다리지 않고 저장된 사본으로 바로 연다(비행기 모드 재진입).
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        const pack = loadOfflinePack(planId, user.id);
        if (pack) {
          setPackView({ pack, preview: false });
          setLoading(false);
          return;
        }
      }
      const found = await db.getPlan(planId);
      if (!found) {
        // 오프라인이면 서버에 "없음"을 물을 수 없다 — 저장해 둔 사본으로 연다.
        const pack = typeof navigator !== 'undefined' && !navigator.onLine ? loadOfflinePack(planId, user.id) : null;
        if (pack) {
          setPackView({ pack, preview: false });
          return;
        }
        setNotFound(true);
        return;
      }
      setPlan(found);
      const [rawList, memberList, expenseList, noticeList, checkList, commentList] = await Promise.all([
        db.listItems(planId),
        db.listMembers(planId),
        db.listExpenses(planId),
        db.listNotices(planId),
        db.listNoticeChecks(planId),
        db.listPlanItemComments(planId).catch(() => []),
      ]);
      // 실행 취소 대기(8초) 중인 항목은 새로고침해도 되살리지 않는다.
      const list = rawList.filter((item) => !pendingDeletes.current.has(item.id));
      setItems(list);
      setMembers(memberList);
      setMembersReady(true);
      setExpenses(expenseList);
      setNotices(noticeList);
      setNoticeChecks(checkList);
      const counts: Record<string, number> = {};
      commentList.forEach((c) => {
        counts[c.item_id] = (counts[c.item_id] ?? 0) + 1;
      });
      setCommentCounts(counts);
    } catch (error) {
      // 네트워크가 끊긴 채 다시 연 경우: 저장된 오프라인 팩이 있으면 그걸로 바로 연다.
      const pack = loadOfflinePack(planId, user.id);
      if (pack && typeof navigator !== 'undefined' && !navigator.onLine) {
        setPackView({ pack, preview: false });
      } else {
        setNotFound(true);
        toast.show(error instanceof Error ? error.message : '일정을 불러오지 못했어요.', 'error');
      }
    } finally {
      setLoading(false);
    }
  }, [planId, toast, user.id]);

  useEffect(() => {
    void load();
  }, [load]);

  // 오프라인 사본을 보다가 인터넷이 돌아오면 최신 일정으로 전환한다(v23.14).
  // (예전에는 연결이 살아나도 사본 화면에 그대로 머물러 편집도, 동기화도 되지 않았다.)
  useEffect(() => {
    if (!packView || packView.preview) return;
    const onOnline = () => {
      setPackView(null);
      setNotFound(false);
      void load();
      toast.show(tr('인터넷이 연결돼 최신 일정으로 전환했어요.', 'Back online — showing the live plan.'), 'success');
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [packView, load, toast, tr]);

  // 처음 여는 일정이면 3단계 가이드를 한 번 보여 준다(한 번 닫으면 다시 안 뜨고, ? 버튼으로 재시작).
  useEffect(() => {
    if (loading || notFound) return;
    if (!plan || isTourDone(plan.id)) return;
    const timer = window.setTimeout(() => setTourOpen(true), 900);
    return () => window.clearTimeout(timer);
  }, [loading, notFound, plan]);

  // 공유 지인의 참여/상태 변화를 실시간에 가깝게 반영한다.
  // (데모: 다른 탭의 storage 이벤트 / 실서버: Realtime이 끊겼을 때만 30초 폴링)
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      // 삭제 실행 취소 대기 중에는 새로고침하지 않는다(지운 카드가 되살아나지 않도록).
      if (pendingDeletes.current.size > 0) return;
      if (!event.key || event.key.startsWith('moaplan.demo.state')) void load();
    };
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('storage', onStorage);
    };
  }, [load]);

  // AI 코스 되돌리기처럼 이 화면 밖에서 항목이 바뀌면 다시 읽는다(같은 탭은 storage 이벤트가 오지 않는다).
  useEffect(() => {
    const onChanged = (event: Event) => {
      const detail = (event as CustomEvent<{ planId?: string }>).detail;
      if (detail?.planId && detail.planId !== planId) return;
      if (pendingDeletes.current.size > 0) return;
      void load();
    };
    window.addEventListener('moaplan:data-changed', onChanged);
    return () => window.removeEventListener('moaplan:data-changed', onChanged);
  }, [load, planId]);

  useEffect(() => {
    // 실서버에서 Realtime이 붙어 있으면 폴링하지 않는다 — 15명+ 단체의 불필요한 DB 조회를 막는다.
    if (dataMode === 'supabase' && rtHealthy) return;
    const period = dataMode === 'supabase' ? 30000 : 15000;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible' && pendingDeletes.current.size === 0) void load();
    }, period);
    return () => window.clearInterval(timer);
  }, [load, rtHealthy]);

  // 화면을 떠나면 대기 중인 삭제를 바로 저장한다(되살아남 방지).
  useEffect(() => {
    const pending = pendingDeletes.current;
    return () => {
      pending.forEach((timer, id) => {
        window.clearTimeout(timer);
        void db.deleteItem(id);
      });
      pending.clear();
    };
  }, []);

  // 실서버: 이 일정의 변경(약속 라이브·장소·참여자)을 Supabase Realtime 으로 즉시 반영한다.
  // (다른 사람이 상태를 바꾸면 새로고침 없이 내 화면에도 나타난다.)
  useEffect(() => {
    if (dataMode !== 'supabase' || !supabase) return;
    const client = supabase;
    let timer: number | undefined;

    const refreshItems = () => {
      void db
        .listItems(planId)
        .then((list) => setItems(list.filter((item) => !pendingDeletes.current.has(item.id))))
        .catch(() => undefined);
    };
    const refreshMembers = () => {
      void db.listMembers(planId).then(setMembers).catch(() => undefined);
    };
    const refreshNotices = () => {
      void Promise.all([db.listNotices(planId), db.listNoticeChecks(planId)])
        .then(([nextNotices, nextChecks]) => {
          setNotices(nextNotices);
          setNoticeChecks(nextChecks);
        })
        .catch(() => undefined);
    };
    const later = (fn: () => void) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(fn, 250);
    };

    const channel = client
      .channel(`moaplan-plan-${planId}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'plans', filter: `id=eq.${planId}` },
        (payload) => {
          const row = payload.new as Record<string, unknown> | null;
          if (!row || !row.id) return;
          const next = normalizePlan(row);
          setPlan((prev) => (prev ? { ...prev, ...next } : prev));
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'plan_items', filter: `plan_id=eq.${planId}` },
        () => later(refreshItems),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'plan_members', filter: `plan_id=eq.${planId}` },
        () => later(refreshMembers),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'plan_notices', filter: `plan_id=eq.${planId}` },
        () => later(refreshNotices),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'plan_notice_checks', filter: `plan_id=eq.${planId}` },
        () => later(refreshNotices),
      )
      .subscribe((status) => {
        setRtHealthy(status === 'SUBSCRIBED');
      });

    return () => {
      window.clearTimeout(timer);
      setRtHealthy(false);
      void client.removeChannel(channel);
    };
  }, [planId]);

  const days = plan ? dayCount(plan.start_date, plan.end_date) : 1;

  // 1인 일정(내가 주최자이고 참여자가 나뿐)이면 약속 라이브는 접어 두고, 필요할 때만 연다.
  // 참여자 목록이 도착하기 전(빈 배열)에 접으면, 동행이 있는 일정도 새로고침 때 접힌 채로 남는다.
  useEffect(() => {
    if (liveTouched.current || !plan || !membersReady) return;
    const solo = plan.owner_id === user.id && members.length <= 1 && (plan.share_guests?.length ?? 0) === 0;
    setShowLive(!solo);
  }, [plan, members.length, membersReady, user.id]);

  /**
   * 도착 현황 배지의 '켜짐' 표시 — 참여자 목록이 도착하기 전에는 회색으로 둔다.
   * 예전에는 첫 렌더에서 빨강이었다가 목록이 오면 회색으로 바뀌어(또는 반대로) 상태 기준이 모호했다(v23.31).
   */
  const liveOn = membersReady ? showLive : false;

  /**
   * v23.49 ② — 장소를 담아 **3곳을 넘긴 순간** 저장·백업 안내를 한 번 띄운다.
   *
   * 처음 일정을 연 시점(이미 3곳이 있는 샘플·남의 공유 일정)은 '담은 순간'이 아니므로 띄우지 않는다 —
   * 앞선 장소 수를 기억해 두었다가 **늘어나서** 3곳이 된 때만 반응한다.
   * 이미 안내를 봤다면(guestNudgeReason → guestNudgeSeen) 아무것도 하지 않는다.
   */
  const nudgePlaceCount = useRef<number | null>(null);
  useEffect(() => {
    if (loading || !plan) return;
    const count = countNudgePlaces(items);
    const prev = nudgePlaceCount.current;
    nudgePlaceCount.current = count;
    if (prev === null) return;
    if (!user.is_guest) return;
    if (!(prev < GUEST_NUDGE_PLACES && count >= GUEST_NUDGE_PLACES)) return;
    if (!guestNudgeReason(user.is_guest, items)) return;
    /* 장소를 담은 직후에는 검색 시트·장소 시트가 닫히는 중이다. 그 위에 모달을 겹치면
       방금 담은 화면이 가려지고 뒤로가기 스택도 두 개가 된다 — 잠깐 기다렸다가,
       다른 시트가 모두 닫힌 뒤에 띄운다. */
    const timer = window.setTimeout(() => {
      if (typeof document !== 'undefined' && document.querySelector('[role="dialog"]')) return;
      if (!guestNudgeReason(user.is_guest, items)) return;
      setSaveNudge('places');
    }, 900);
    return () => window.clearTimeout(timer);
  }, [items, loading, plan, user.is_guest]);

  /** 안내를 닫으면 — 공유 직전이었으면 공유 시트를 이어서 연다. */
  const closeSaveNudge = () => {
    setSaveNudge(null);
    if (shareAfterNudge.current) {
      shareAfterNudge.current = false;
      setShareOpen(true);
    }
  };

  useEffect(() => {
    if (plan && day > days) setDay(days);
  }, [plan, day, days]);

  // 목적지가 바뀔 때만 날씨를 다시 받는다(30분 캐시).
  useEffect(() => {
    const destination = plan?.destination?.trim() ?? '';
    if (!destination) {
      setForecast(null);
      return;
    }
    let alive = true;
    fetchForecast(destination)
      .then((info) => {
        if (alive) setForecast(info);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [plan?.destination]);

  /**
   * v23.99 ② — 날씨 폴백 줄의 '다시 시도'. 무료 API(Open-Meteo) 일일 한도·일시 오류 뒤
   * 강제 재조회(force)로 살아 있는 예보를 다시 받는다. 실패하면 폴백 줄이 그대로 남는다.
   */
  const [weatherRetrying, setWeatherRetrying] = useState(false);
  /** v23.101 ② — '다시 시도'도 실패했을 때 결과를 폴백 줄 아래·토스트로 함께 알린다. */
  const [weatherRetryFailed, setWeatherRetryFailed] = useState(false);
  /* v23.99 교차검증 [하] — 재시도 응답이 목적지 변경·언마운트 뒤 늦게 도착해 현재 forecast 를 덮어쓰지 않게 요청 식별자로 가둔다. */
  const weatherRetrySeq = useRef(0);
  useEffect(() => {
    weatherRetrySeq.current += 1;
    setWeatherRetrying(false);
    setWeatherRetryFailed(false);
    return () => {
      weatherRetrySeq.current += 1;
    };
  }, [plan?.destination]);
  const retryWeather = useCallback(() => {
    const destination = plan?.destination?.trim() ?? '';
    if (!destination || weatherRetrying) return;
    setWeatherRetrying(true);
    setWeatherRetryFailed(false);
    const seq = ++weatherRetrySeq.current;
    fetchForecast(destination, true)
      .then((info) => {
        if (seq !== weatherRetrySeq.current) return;
        setForecast(info);
        /*
         * v23.101 ② — 재시도 결과(성공/실패)를 사용자에게 분명히 피드백한다.
         * v23.102 ① — 결과 토스트를 화면 아래(기본 88px)에 띄우면 준비물 빈 화면의
         * '해외여행 기본팩 7개 한 번에 담기' CTA 를 가려 버린다(실화면 확인). 같은 메시지는 폴백 줄 아래
         * 인라인(checklist-weather-retry-result)에도 있으므로, 토스트는 아래 CTA 를 가리지 않는
         * 상단 컴팩트 알약(placement: 'top')으로 띄운다.
         */
        if (info?.failed) {
          setWeatherRetryFailed(true);
          toast.show(
            /*
             * v23.103 ① — 상단 알약은 한 줄(360px 포함)로 끝나야 한다. 예전 문장('다시 시도했지만 아직 날씨를
             * 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.')은 390px에서도 끝이 '잠시 뒤 ...'로 잘렸다(Gemini Pro).
             * 같은 사실을 짧게 줄여 말줄임 없이 한 줄에 끝내고, 자세한 재시도 안내는 폴백 줄 아래
             * 인라인(checklist-weather-retry-result)이 그대로 맡는다.
             */
            tr('다시 시도했지만 아직 못 불러왔어요', 'Tried again — still unavailable'),
            'error',
            { placement: 'top' },
          );
        } else {
          setWeatherRetryFailed(false);
          toast.show(tr('날씨를 다시 불러왔어요.', 'Weather loaded again.'), 'success', { placement: 'top' });
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (seq === weatherRetrySeq.current) setWeatherRetrying(false);
      });
  }, [plan?.destination, weatherRetrying, toast]);

  // 해외 일정은 여행지 현지 날짜의 Day를 처음에 펼친다 — 기기가 한국이어도 파리의 '오늘'을 본다.
  // (사용자가 Day 탭을 직접 누른 뒤에는 건드리지 않는다.)
  useEffect(() => {
    if (!plan || dayTouched.current) return;
    const todayIndex = planTodayDayIndex(plan, clock);
    const key = `${plan.id}|${plan.destination}|${planToday}|${todayIndex}`;
    if (autoDayKey.current === key) return;
    autoDayKey.current = key;
    if (todayIndex && todayIndex >= 1 && todayIndex <= dayCount(plan.start_date, plan.end_date)) {
      setDay(todayIndex);
    }
  }, [plan, planToday, clock]);

  // Day 탭 줄의 가로 넘침 여부를 다시 잰다(일차 수·탭·화면 폭이 바뀔 때).
  // 일정 데이터·폰트가 늦게 도착해 폭이 바뀌는 경우가 있어 레이아웃 변화도 감시한다.
  useEffect(() => {
    const el = dayStripRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => syncDayStrip());
    ro.observe(el);
    const timers = [80, 400, 1200].map((ms) => window.setTimeout(syncDayStrip, ms));
    el.addEventListener('scroll', syncDayStrip, { passive: true });
    window.addEventListener('resize', syncDayStrip);
    return () => {
      ro.disconnect();
      timers.forEach((t) => window.clearTimeout(t));
      el.removeEventListener('scroll', syncDayStrip);
      window.removeEventListener('resize', syncDayStrip);
    };
  }, [syncDayStrip, days, subTab, plan?.id, loading]);

  const dayItems = useMemo(
    () => items.filter((i) => i.day_index === day).sort(compareDayItems),
    [items, day],
  );

  const defaultTime = useMemo(() => {
    // 시간 미정 항목은 '다음 시간' 계산에서 뺀다.
    const timed = dayItems.filter((item) => hasTime(item));
    if (timed.length === 0) return '10:00';
    const last = [...timed].sort((a, b) => a.time.localeCompare(b.time)).slice(-1)[0];
    const next = addMinutes(last.time, 90);
    // 밤 일정은 90분을 더하면 자정을 넘어 00:xx 로 되돌아온다 — 그러면 새 장소가 그날 맨 위로 튄다.
    // 그럴 때는 23:30 으로 두고, 사용자가 필요하면 직접 고치게 한다.
    return next <= last.time ? '23:30' : next;
  }, [dayItems]);

  /** v23.80 ① — 빈 일정 추천 랜드마크(목적지 도시 로컬 큐레이션 3곳 · 외부 호출 0) */
  const landmarkSuggestions = useMemo(() => (plan ? suggestLandmarks(plan.destination) : []), [plan?.destination]);

  const me = useMemo(() => {
    const memberName = members.find((member) => member.is_me)?.name;
    return { id: user.id, name: memberName || user.name };
  }, [members, user.id, user.name]);
  /** 이 일정의 주최자(나)인지 — 주최자만 일정 삭제·링크 재발급·멤버 내보내기를 할 수 있다. */
  const isOwner = Boolean(
    plan && (plan.owner_id === user.id || members.some((member) => member.is_me && member.is_owner)),
  );
  /**
   * 약속 라이브 참여자 — 사람 단위(user_id)로 합쳐서 계산한다.
   * 위 '내 상태'는 항상 로그인한 본인, 아래 '함께하는 멤버'는 본인을 뺀 나머지.
   * (이름 키를 그대로 쓰면 본인/주최자 시점이 뒤집히고 동명이인이 섞인다.)
   */
  const livePeople = useMemo<LivePerson[]>(() => {
    const guests = plan?.share_guests ?? [];
    const guestByName = new Map(guests.map((guest) => [guest.name, guest]));
    const selfMember = members.find((member) => member.is_me);
    const rows: LivePerson[] = members.map((member) => {
      const guest = guestByName.get(member.name);
      const key = member.user_id || member.name;
      const status =
        (member.user_id ? member.live_status : undefined) ||
        liveStatusOf(plan?.live_status, [member.user_id, member.name]) ||
        (guest ? GUEST_TO_LIVE[guest.status] : '준비중');
      return {
        key,
        userId: member.user_id ?? null,
        name: member.name,
        isMe: Boolean(member.is_me) || (!selfMember && member.name === user.name),
        status,
        groupTag: member.group_tag ?? '',
        guest,
      };
    });
    // 계정 없이 이름만 등록된 지인(참여자 행이 없는 초대)도 함께 보여 준다.
    const memberNamesSet = new Set(members.map((member) => member.name));
    for (const guest of guests) {
      if (memberNamesSet.has(guest.name)) continue;
      rows.push({
        key: guest.name,
        userId: null,
        name: guest.name,
        isMe: false,
        status: liveStatusOf(plan?.live_status, [guest.name]) ?? GUEST_TO_LIVE[guest.status],
        guest,
      });
    }
    return rows;
  }, [members, plan, user.name]);
  const liveSelf = useMemo(() => livePeople.find((person) => person.isMe) ?? null, [livePeople]);
  const liveOthers = useMemo(() => livePeople.filter((person) => !person.isMe), [livePeople]);
  /** 인솔자·가이드 — 공지·인원 체크·남의 상태 변경을 할 수 있다 */
  const isStaff = useMemo(
    () => isOwner || members.some((member) => member.is_me && member.role === 'guide'),
    [isOwner, members],
  );
  /** 명단·공지 시트에 보이는 사람 단위 목록 */
  const rosterPeople: RosterPerson[] = useMemo(() => {
    const rows = toRosterPeople(livePeople, members);
    return rows.map((person) => ({
      key: person.key,
      userId: person.userId,
      name: person.name,
      status: person.status,
      isMe: person.isMe,
      role: person.isMe && isOwner ? 'owner' : person.role,
      groupTag: person.groupTag,
    }));
  }, [livePeople, members, isOwner]);
  const isGroup = isGroupSize(rosterPeople.length);
  const participants = useMemo(() => {
    const names = [...members.map((m) => m.name), ...(plan?.share_guests ?? []).map((g) => g.name)];
    return [...new Set(names.filter(Boolean))];
  }, [members, plan?.share_guests]);
  const pollVoter = useMemo(
    () => (demoVoter ? { id: `demo:${demoVoter}`, name: demoVoter } : me),
    [demoVoter, me],
  );
  const spent = useMemo(() => expenses.reduce((sum, e) => sum + e.amount, 0), [expenses]);
  /** 보관함 사진 — 업로드 순서가 아니라 Day·올린 시각 순으로 모아 여행 흐름대로 보이게 한다(v23.28). */
  const archivePhotos = useMemo(() => sortPhotosForArchive(plan?.photos ?? []), [plan?.photos]);

  /** 사진 크게 보기 — 뒤로가기·Escape 는 라이트박스만 닫는다(시트 스택 위에 한 겹으로 등록, v23.28). */
  const photoOpen = photoView != null;
  useEffect(() => {
    if (!photoOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        /* 아래 보관함 시트가 함께 닫히지 않게 캡처 단계에서 멈춘다. */
        event.stopPropagation();
        setPhotoView(null);
      } else if (event.key === 'ArrowLeft') {
        setPhotoView((v) => (v == null ? v : (v - 1 + archivePhotos.length) % archivePhotos.length));
      } else if (event.key === 'ArrowRight') {
        setPhotoView((v) => (v == null ? v : (v + 1) % archivePhotos.length));
      }
    };
    window.addEventListener('keydown', onKey, true);
    const unregister = registerOverlay(() => setPhotoView(null));
    return () => {
      window.removeEventListener('keydown', onKey, true);
      unregister();
    };
  }, [photoOpen, archivePhotos.length]);

  /**
   * 라이트박스 터치 스와이프(v23.30) — 모바일에서 옆으로 밀어 이전/다음 사진을 본다.
   * 세로로 쓸어내리거나 탭한 것은 닫기로 남기고, 가로로 40px 넘게 밀었을 때만 넘긴다.
   */
  const onLightboxTouchStart = (event: ReactTouchEvent<HTMLDivElement>) => {
    /* 손가락이 둘 이상(핀치·실수로 닿은 두 번째 손가락)이면 스와이프로 보지 않는다. */
    if (event.touches.length !== 1) {
      photoSwipeStart.current = null;
      return;
    }
    const touch = event.touches[0];
    if (!touch) return;
    photoSwipeStart.current = { x: touch.clientX, y: touch.clientY };
  };
  const onLightboxTouchEnd = (event: ReactTouchEvent<HTMLDivElement>) => {
    const start = photoSwipeStart.current;
    photoSwipeStart.current = null;
    if (!start) return;
    /* 아직 다른 손가락이 닿아 있으면 아직 끝난 제스처가 아니다. */
    if (event.touches.length > 0) return;
    const touch = event.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    /* 가로로 밀었다면 사진이 1장이어도 '스와이프'다 — 뒤따르는 click 이 닫기로 새지 않게 먼저 남긴다. */
    photoSwipedAt.current = Date.now();
    if (archivePhotos.length < 2) return;
    setPhotoView((v) => (v == null ? v : dx > 0 ? (v - 1 + archivePhotos.length) % archivePhotos.length : (v + 1) % archivePhotos.length));
  };
  const onLightboxBackdropClick = () => {
    /* 스와이프 직후의 click 은 브라우저가 뒤따라 보내는 것 — 사용자가 정말 닫으려는 탭은 350ms 뒤부터 받는다. */
    if (Date.now() - photoSwipedAt.current < 350) return;
    setPhotoView(null);
  };

  const patchPlan = async (patch: PlanPatch) => {
    if (!plan) return;
    try {
      const updated = await db.updatePlan(plan.id, patch);
      setPlan(updated);
    } catch (error) {
      toast.show(planMetaErrorText(error, tr), 'error');
    }
  };

  /**
   * 목적지(도시) 확정 — 목적지·통화·환율·지도 범위·현지 시간대를 한 번에 바꾼다.
   * '미정' 일정의 장소 제안 배너와 목적지 선택 시트가 같은 길을 쓴다.
   */
  const applyDestination = async (dest: TripDestination | null, fromSuggestion = false) => {
    if (!plan) return;
    setDestSuggestApplying(true);
    try {
      const updated = await db.updatePlan(plan.id, destinationPatch(dest));
      setPlan(updated);
      if (dest?.scope === 'overseas') setDriverLang(dest.driverLang);
      if (dest) dismissSuggestion(plan.id, dest.id);
      toast.show(
        dest
          ? tr(
              `${dest.city} 일정으로 맞췄어요 · 현지 시각·통화로 표시돼요.`,
              `Matched to ${dest.cityEn} · times and currency now follow the destination.`,
            )
          : tr('목적지를 미정으로 되돌렸어요.', 'Destination cleared.'),
        'success',
      );
      if (fromSuggestion) setDestSuggestClosed(true);
    } catch (error) {
      toast.show(planMetaErrorText(error, tr), 'error');
    } finally {
      setDestSuggestApplying(false);
    }
  };

  /** 목적지가 비어 있는 일정에 해외 장소를 담았을 때의 1줄 제안 — 편집할 수 있는 일정에서만(미리보기 제외). */
  const destSuggestion = useMemo<DestinationGuess | null>(() => {
    if (destSuggestClosed || plan?.is_preview) return null;
    return shouldSuggestDestination(plan, items);
  }, [destSuggestClosed, plan, items]);

  /**
   * 항공편 카드 저장 — 새로 추가된 항공편이면 출발·도착 공항 일정을 타임라인에 자동으로 넣는다.
   * (출발 공항 = 출발일 Day, 도착 공항 = 도착일 Day, 공항 좌표 포함 → 지도 동선에도 연결)
   */
  const saveFlights = async (flights: FlightCard[]) => {
    if (!plan) return;
    if (!flightLock.tryEnter()) return;
    try {
    const previous = plan.flights ?? [];
    const beforeIds = new Set(previous.map((flight) => flight.id));
    const added = flights.filter((flight) => !beforeIds.has(flight.id));
    await patchPlan({ flights });
    if (added.length === 0) return;
    let list = items;
    const inserted: string[] = [];
    const insertedIds: string[] = [];
    for (const flight of added) {
      const rows = flightNeedsAirportItems(plan, list, flight);
      for (const row of rows) {
        try {
          const created = await db.addItem(plan.id, toNewPlanItem(row));
          list = [...list, created];
          inserted.push(row.title);
          insertedIds.push(created.id);
        } catch {
          /* 공항을 못 찾는 등 한 건이 실패해도 항공편 카드 저장은 유지한다 */
        }
      }
    }
    if (inserted.length > 0) {
      // 공항 일정은 출발지·도착지 시간대가 달라 시계 숫자만으로는 순서가 뒤집힌다
      // ('인천 13:00 출발' 뒤에 '시애틀 08:00 도착'이 와야 한다). 실제 순간 순서로 다시 놓는다.
      try {
        const updatedPlan: Plan = { ...plan, flights };
        const affectedDays = new Set(
          list.filter((item) => insertedIds.includes(item.id)).map((item) => item.day_index),
        );
        for (const dayIndex of affectedDays) {
          const ordered = chronologicalDayOrder(updatedPlan, list, dayIndex);
          await db.reorderItems(plan.id, dayIndex, ordered);
        }
      } catch {
        /* 순서 재배치는 실패해도 공항 일정 자체는 남긴다 */
      }
      await load();
      toast.show(
        tr(
          `공항 일정 ${inserted.length}건을 자동으로 넣었어요: ${inserted.join(', ')}`,
          `Added ${inserted.length} airport stop(s): ${inserted.join(', ')}`,
        ),
        'success',
      );
    }
    } finally {
      flightLock.release();
    }
  };

  /** 항공편 카드 삭제 — 그 항공편으로 자동 추가한 공항 일정도 함께 정리한다. */
  const removeFlight = async (id: string) => {
    if (!plan) return;
    if (!actionLocks.tryEnter(`flight-del:${id}`)) return;
    try {
    const target = (plan.flights ?? []).find((flight) => flight.id === id);
    const next = (plan.flights ?? []).filter((flight) => flight.id !== id);
    await patchPlan({ flights: next });
    if (!target) return;
    const autoItems = items.filter((item) => isAutoAirportItem(item, target));
    await Promise.all(autoItems.map((item) => db.deleteItem(item.id).catch(() => undefined)));
    if (autoItems.length > 0) await load();
    toast.show(tr('항공편 카드를 삭제했어요.', 'Flight card deleted.'));
    } finally {
      actionLocks.release(`flight-del:${id}`);
    }
  };

  const patchItem = async (item: PlanItem, patch: Partial<PlanItem>) => {
    setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, ...patch } : i)));
    try {
      await db.updateItem(item.id, patch);
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '저장하지 못했어요.', 'error');
      await load();
    }
  };

  const buildShareLink = useCallback(
    async (slug: string) => {
      if (dataMode !== 'demo' || !plan) return shareUrl(slug);
      try {
        // 데모에서도 카톡으로 받은 지인의 폰에서 열리도록 일정 스냅샷을 링크에 압축해 담는다.
        const code = await encodeShareSnapshot(plan, items);
        return shareUrl(slug, code);
      } catch {
        return shareUrl(slug);
      }
    },
    [plan, items],
  );

  useEffect(() => {
    if (!plan) return;
    let alive = true;
    void buildShareLink(plan.share_slug).then((link) => {
      if (alive) setShareLink(link);
    });
    return () => {
      alive = false;
    };
  }, [buildShareLink, plan]);

  // 8초 실행취소 대기 중에 화면을 떠나거나 앱을 닫으면 삭제가 서버에 반영되지 않아
  // '삭제했는데 다시 나타나는' 문제가 생긴다 — 떠나는 순간 대기 중인 삭제를 확정한다.
  useEffect(() => {
    // 지난번에 닫히며 끝내지 못한 삭제가 있으면 지금 한 번 더 지운다.
    readPendingDeleteIds().forEach((id) => {
      void db
        .deleteItem(id)
        .then(() => unqueuePendingDelete(id))
        .catch(() => undefined);
    });

    const flushPendingDeletes = () => {
      pendingDeletes.current.forEach((timer, id) => {
        window.clearTimeout(timer);
        void db
          .deleteItem(id)
          .then(() => unqueuePendingDelete(id))
          .catch(() => undefined);
      });
      pendingDeletes.current.clear();
      undoStack.current = [];
    };
    window.addEventListener('pagehide', flushPendingDeletes);
    return () => {
      window.removeEventListener('pagehide', flushPendingDeletes);
      flushPendingDeletes();
    };
  }, []);

  /** 실행 취소: 대기 중인 삭제를 모두 되살린다(연속 삭제 대응). */
  const undoDeletes = useCallback(() => {
    const restored = [...undoStack.current];
    if (restored.length === 0) return;
    restored.forEach((item) => {
      const timer = pendingDeletes.current.get(item.id);
      if (timer) window.clearTimeout(timer);
      pendingDeletes.current.delete(item.id);
      unqueuePendingDelete(item.id);
    });
    undoStack.current = [];
    setItems((prev) => {
      const ids = new Set(prev.map((i) => i.id));
      const add = restored.filter((i) => !ids.has(i.id));
      return [...prev, ...add].sort(
        compareDayItems,
      );
    });
    // 다른 Day에서 지운 항목을 되살렸다면 그 Day로 이동해 결과가 보이게 한다.
    const firstDay = restored[0]?.day_index;
    if (typeof firstDay === 'number' && firstDay !== dayRef.current) {
      setDay(firstDay);
      toast.show(t('plan.undoDayMoved', { day: firstDay }), 'success');
    }
  }, [toast]);

  /** 실수 삭제 방지: 화면에서 즉시 빼고 8초 뒤에 저장소에서 지운다(그 사이 실행 취소 가능). */
  const deleteItemWithUndo = useCallback(
    (item: PlanItem) => {
      setItems((prev) => prev.filter((i) => i.id !== item.id));
      queuePendingDelete(item.id);
      const timer = window.setTimeout(async () => {
        pendingDeletes.current.delete(item.id);
        undoStack.current = undoStack.current.filter((i) => i.id !== item.id);
        try {
          await db.deleteItem(item.id);
          unqueuePendingDelete(item.id);
        } catch (error) {
          toast.show(error instanceof Error ? error.message : '삭제하지 못했어요.', 'error');
          await load();
        }
      }, DELETE_UNDO_MS);
      pendingDeletes.current.set(item.id, timer);
      undoStack.current = [...undoStack.current.filter((i) => i.id !== item.id), item];
      const queued = undoStack.current.length;
      toast.show(
        queued > 1
          ? t('plan.deletedMore', { title: item.title, n: queued - 1 })
          : t('plan.deleted', { title: item.title }),
        'success',
        {
          // 토스트도 삭제 대기와 같은 8초 동안 남겨, 버튼이 먼저 사라져 헛클릭하게 만들지 않는다.
          duration: DELETE_UNDO_MS,
          action: {
            label: queued > 1 ? t('plan.undoN', { n: queued }) : t('plan.undo'),
            onClick: undoDeletes,
          },
        },
      );
    },
    [load, toast, undoDeletes],
  );

  /**
   * 협업 동작을 처음 할 때만 닉네임을 한 칸 묻는다(v23.25).
   * '나중에'를 고르면 그대로 진행하고, 이 기기에서는 다시 묻지 않는다.
   */
  const ensureNamed = useCallback(async () => {
    if (!needsNickname(user)) return user;
    // 시트를 먼저 닫고(사용자가 답한 뒤) 원래 하려던 동작을 연다 — 시트 두 장이 겹치지 않게.
    // 답한 이름을 돌려주어, 곁들이는 요청(투표 등)이 '게스트…' 대신 그 이름으로 기록되게 한다.
    const updated = await askNickname();
    if (updated) onUser?.(updated);
    return updated ?? user;
  }, [user, onUser]);

  const openAdd = () => {
    void (async () => {
      await ensureNamed();
      setEditingItem(null);
      setPlaceOpen(true);
    })();
  };

  /**
   * v23.80 ① — 빈 일정 '추천 랜드마크 1탭 추가': 누른 그 자리에서 현재 Day 항목 1개로 담는다.
   * 자동 시드가 아니라 사용자 탭 1회로만 추가되고, 좌표·주소는 로컬 큐레이션 값(외부 호출 0).
   */
  const quickAddLandmark = async (landmark: LandmarkSuggestion) => {
    if (!plan) return;
    if (!actionLocks.tryEnter(`landmark:${landmark.id}`)) return;
    const title = getLang() === 'en' ? landmark.titleEn : landmark.title;
    try {
      await db.addItem(plan.id, {
        day_index: day,
        time: defaultTime,
        title,
        category: landmark.category,
        memo: '',
        cost: 0,
        lat: landmark.lat,
        lng: landmark.lng,
        address: getLang() === 'en' ? landmark.addressEn : landmark.address,
      });
      await load();
      /* v23.86 ② — 결과를 먼저 말하는 토스트('Day N에 추가했어요 · 장소') + 3.8초 유지(v23.91)로 더 분명히.
         v23.90 ① — 이 화면은 아래에 지도 카드가 있어 하단 토스트가 지도를 덮었다(외부 평가 Gemini Pro).
         상단 여백(헤더 바로 아래)의 컴팩트 알약으로 띄워 지도·안내 띠와 겹치지 않게 하고, 누르면 닫힌다. */
      toast.show(tr(`Day ${day}에 추가했어요 · ${title}`, `Added to Day ${day} · ${title}`), 'success', { duration: 3800, placement: 'top' });
      /* v23.87 ③ — 토스트 뒤에 이어 갈 짧은 액션 유도(지도에 1번 핀 · 지도 보기/다음 장소 추가).
         v23.98 ④ — 토스트가 떠 있는 동안은 배너를 미루고, 토스트가 사라지면(최대 4.2초) 보여 준다. */
      setLandmarkFollowUp({ title, planId: plan.id, day });
      setLandmarkFollowUpReady(false);
      clearLandmarkFollowTimer();
      landmarkFollowTimer.current = window.setTimeout(() => {
        landmarkFollowTimer.current = null;
        setLandmarkFollowUpReady(true);
      }, 4200);
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('장소를 담지 못했어요.', "Couldn't add the place."), 'error');
    } finally {
      actionLocks.release(`landmark:${landmark.id}`);
    }
  };

  const openMemoAdd = () => {
    setMemoEditing(null);
    setMemoOpen(true);
  };

  const openEdit = (item: PlanItem) => {
    void (async () => {
      await ensureNamed();
      // 지도 좌표가 없는 단순 메모는 장소 시트가 아니라 메모 시트로 연다.
      if (item.memo_pin && (item.lat == null || item.lng == null)) {
        setMemoEditing(item);
        setMemoOpen(true);
        return;
      }
      setEditingItem(item);
      setPlaceOpen(true);
    })();
  };

  const reorder = async (orderedIds: string[]) => {
    const orderMap = new Map(orderedIds.map((id, idx) => [id, idx]));
    setItems((prev) => prev.map((i) => (i.day_index === day && orderMap.has(i.id) ? { ...i, sort_order: orderMap.get(i.id) as number } : i)));
    try {
      await db.reorderItems(planId, day, orderedIds);
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '순서를 저장하지 못했어요.', 'error');
    }
  };

  /**
   * 카드 ⋯ 의 'Day N' 칩 — 그 날로 옮긴다.
   * 시간이 있는 항목은 옮긴 날의 시간 위치에 놓는다(새로 넣을 때와 같은 규칙).
   */
  const moveItemToDay = async (item: PlanItem, targetDay: number) => {
    if (!plan || targetDay === item.day_index) return;
    const previous = items;
    setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, day_index: targetDay } : i)));
    try {
      await db.updateItem(item.id, { day_index: targetDay });
      await load();
      toast.show(
        hasTime(item)
          ? tr('Day {d} {t} 순서로 옮겼어요.', 'Moved to Day {d} at {t}.', { d: targetDay, t: item.time })
          : tr('Day {d} 맨 뒤로 옮겼어요.', 'Moved to the end of Day {d}.', { d: targetDay }),
        'success',
      );
    } catch (error) {
      setItems(previous);
      toast.show(error instanceof Error ? error.message : '옮기지 못했어요.', 'error');
    }
  };

  const applyDayOrder = async (next: PlanItem[]) => {
    if (!plan) return;
    const orderMap = new Map(next.map((item, idx) => [item.id, idx]));
    setItems((prev) =>
      prev.map((i) => (i.day_index === day && orderMap.has(i.id) ? { ...i, sort_order: orderMap.get(i.id) as number } : i)),
    );
    await db.reorderItems(planId, day, next.map((i) => i.id));
  };

  const moveItems = async (ids: string[], targetDay: number) => {
    if (!plan) return;
    if (targetDay > days) {
      if (!isOwner) {
        toast.show(tr('일정에 없는 날로 옮기려면 주최자가 일자를 먼저 늘려야 해요.', 'Ask the host to add that day first.'), 'error');
        return;
      }
      const updated = await db.updatePlan(plan.id, { end_date: addDays(plan.start_date, targetDay - 1) });
      setPlan(updated);
    }
    // 같은 날로 여러 개를 옮기면 자리 계산이 겹치지 않도록 하나씩 넣는다.
    for (const id of ids) {
      await db.updateItem(id, { day_index: targetDay });
    }
    setDay(targetDay);
    await load();
  };

  const deleteItems = async (ids: string[]) => {
    await Promise.all(ids.map((id) => db.deleteItem(id)));
    await load();
  };

  const swapDays = async (a: number, b: number) => {
    const targets = items.filter((i) => i.day_index === a || i.day_index === b);
    // 두 날을 맞바꾸면서 같은 날로 여러 개가 들어가므로 하나씩 옮긴다.
    for (const i of targets) {
      await db.updateItem(i.id, { day_index: i.day_index === a ? b : a });
    }
    await load();
  };

  const shiftTime = async (delta: number) => {
    if (!plan) return;
    // 시간 미정 항목은 시간 계산에서 빠진다(순서는 그대로).
    const targets = items.filter((i) => i.day_index === day && hasTime(i));
    const skipped = items.filter((i) => i.day_index === day && !hasTime(i)).length;
    // 모두 같은 만큼 밈기므로 순서는 그대로다 — sort_order 를 함께 보내 자동 정렬이 끼어들지 않게 한다.
    await Promise.all(
      targets.map((i) => db.updateItem(i.id, { time: addMinutes(i.time, delta), sort_order: i.sort_order })),
    );
    setItems((prev) =>
      prev.map((i) => (i.day_index === day && hasTime(i) ? { ...i, time: addMinutes(i.time, delta) } : i)),
    );
    const notice = `[${plan.title}] Day ${day} 일정이 ${delta > 0 ? `${delta}분 늦어졌어요` : `${-delta}분 당겨졌어요`}. 약속 시간 확인해 주세요!`;
    toast.show(
      `Day ${day} 일정 전체를 ${delta > 0 ? `+${delta}` : delta}분 조정했어요.${skipped ? ` (시간 미정 ${skipped}곳은 그대로)` : ''}`,
      'success',
      {
        action: {
          label: '카톡 알림 멘트',
          onClick: () => {
            void copyText(notice).then((ok) =>
              toast.show(ok ? '카톡에 붙여넣을 멘트를 복사했어요.' : '복사에 실패했어요.', ok ? 'success' : 'error'),
            );
          },
        },
      },
    );
  };

  const cycleGuest = (guestId: string) => {
    if (!plan) return;
    const guest = (plan.share_guests ?? []).find((g) => g.id === guestId);
    if (!guest) return;
    const order = ['shared', 'confirmed', 'moving', 'arrived'] as const;
    const next = order[(order.indexOf(guest.status) + 1) % order.length];
    void (async () => {
      try {
        const updated = await db.setGuestStatus(plan.id, guestId, next);
        setPlan(updated);
      } catch (error) {
        toast.show(error instanceof Error ? error.message : '상태를 바꾸지 못했어요.', 'error');
      }
    })();
    toast.show(`${guest.name}님 상태를 '${next === 'shared' ? '공유됨 · 확인 대기' : next === 'confirmed' ? '확인함' : next === 'moving' ? '이동 중' : '도착'}'으로 바꿨어요.`);
  };

  const cycleLive = (person: LivePerson) => {
    if (!plan) return;
    const next = nextLiveState(person.status);
    void (async () => {
      try {
        // 행 전체를 덮어쓰지 않고 이 사람 상태만 서버에서 갱신한다(서로의 상태를 지우지 않도록).
        const live = await db.setLiveStatus(plan.id, { userId: person.userId ?? null, name: person.name }, next);
        setPlan((prev) => (prev ? { ...prev, live_status: live } : prev));
        // 참여자 행(라이브 상태)도 화면에 바로 반영한다.
        setMembers((prev) =>
          prev.map((member) =>
            member.plan_id === plan.id &&
            ((person.userId && member.user_id === person.userId) || (!person.userId && member.name === person.name))
              ? { ...member, live_status: next, live_updated_at: new Date().toISOString() }
              : member,
          ),
        );
      } catch (error) {
        toast.show(error instanceof Error ? error.message : '상태를 바꾸지 못했어요.', 'error');
      }
    })();
    // 이름만 등록된 지인(계정 없는 초대)은 초대 목록의 상태도 같이 옮겨 준다.
    // (계정이 있는 참여자는 plan_members 행만 바뀌어 plans 행 브로드캐스트가 없다.)
    if (person.guest && !person.userId) cycleGuest(person.guest.id);
    toast.show(`${person.isMe ? '내' : `${person.name}님`} 상태: ${next}`);
  };

  const votePoll = (pollId: string, optionIds: string[]) => {
    if (!plan) return;
    // 대상이 사라진 투표(다른 기기에서 삭제·동기화 지연)는 잠그지 않고 끝낸다.
    // 예전에는 잠근 뒤 `!target` 으로 반환해 `vote:${pollId}` 가 세션 내내 잠긴 채 남았다(그 투표가 다시 보여도 무반응).
    const target = (plan.polls ?? []).find((poll) => poll.id === pollId);
    if (!target) return;
    if (!actionLocks.tryEnter(`vote:${pollId}`)) return;
    if (target.closed) {
      toast.show(tr('마감된 투표예요. 다시 열린 뒤 투표할 수 있어요.', 'This poll is closed. Vote again after it reopens.'), 'error');
      actionLocks.release(`vote:${pollId}`);
      return;
    }
    const picked = target.options.filter((option) => optionIds.includes(option.id)).map((option) => option.name);
    toast.show(`${picked.join(', ') || '선택'} · 투표를 저장했어요. (1인 1표)`, 'success');
    // 15명+ 동시 투표에서 표가 유실되지 않도록 서버에서 원자적으로 합친다.
    void (async () => {
      // 이름을 정하지 않은 채 처음 투표하면, 답한 이름으로 표를 남긴다(명단에 '게스트…' 로 남지 않게).
      const named = await ensureNamed();
      const voter = demoVoter ? pollVoter : { id: named?.id ?? pollVoter.id, name: named?.name ?? pollVoter.name };
      try {
        const polls = await db.votePoll(plan.id, pollId, voter, optionIds);
        setPlan((prev) => (prev ? { ...prev, polls } : prev));
      } catch (error) {
        toast.show(error instanceof Error ? error.message : tr('투표를 저장하지 못했어요.', "Couldn't save the vote."), 'error');
        await load();
      } finally {
        actionLocks.release(`vote:${pollId}`);
      }
    })();
  };

  const togglePollClosed = (pollId: string, closed: boolean) => {
    if (!plan) return;
    const polls = (plan.polls ?? []).map((poll) => (poll.id === pollId ? { ...poll, closed } : poll));
    void patchPlan({ polls });
    toast.show(closed ? '투표를 마감했어요. 결과만 볼 수 있어요.' : '투표를 다시 열었어요.', 'success');
  };

  const confirmPollWinner = async (pollId: string, pick: { optionId: string; day: number; time: string }) => {
    if (!plan) return;
    const poll = (plan.polls ?? []).find((row) => row.id === pollId);
    if (!poll || poll.options.length === 0) return;
    const chosen = poll.options.find((option) => option.id === pick.optionId) ?? pollWinner(poll);
    if (!chosen || chosen.votes <= 0) {
      toast.show(tr('아직 표가 없어요.', 'No votes yet.'), 'error');
      return;
    }
    const targetDay = Math.min(Math.max(1, pick.day), Math.max(1, dayCount(plan.start_date, plan.end_date)));
    // ②-1: 투표로 고른 장소도 이름만 담지 않는다 — 지도에서 찾은 실제 좌표·주소를 함께 저장한다.
    const dayItems = items.filter((item) => item.day_index === targetDay);
    const geo = await resolveItemPlace(chosen.name, { plan, dayItems, dayNumber: targetDay }).catch(() => null);
    await db.addItem(plan.id, {
      day_index: targetDay,
      time: pick.time || '18:30',
      title: chosen.name,
      category: chosen.category || 'food',
      memo: `투표 1위(${chosen.votes}표)로 확정됨`,
      cost: chosen.cost || 0,
      lat: geo?.lat ?? null,
      lng: geo?.lng ?? null,
      address: geo?.address ?? '',
      local_address: geo?.localAddress ?? '',
    });
    await db.updatePlan(plan.id, {
      polls: (plan.polls ?? []).map((row) => (row.id === pollId ? { ...row, closed: true } : row)),
    });
    await load();
    toast.show(`Day ${targetDay} ${pick.time} 일정에 확정했어요 · ${chosen.name}`, 'success');
  };

  const likeItem = async (item: PlanItem) => {
    const now = Date.now();
    const last = likeTaps.current.get(item.id) ?? 0;
    // 0.4초 안의 두 번째 탭은 같은 탭으로 본다 — 좋아요가 켜졌다 꺼지는 깜빡임을 막는다.
    if (now - last < 400) return;
    likeTaps.current.set(item.id, now);
    if (!actionLocks.tryEnter(`like:${item.id}`)) return;
    try {
      const likes = await db.likeItem(item.id);
      setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, likes } : i)));
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '좋아요를 저장하지 못했어요.', 'error');
    } finally {
      actionLocks.release(`like:${item.id}`);
    }
  };

  const replaceWithPlanB = async (option: { placeName: string; category: PlanItem['category']; memo: string; cost: number }) => {
    if (!planBItem || !plan) return;
    const target = planBItem;
    const previous = {
      title: target.title,
      category: target.category,
      memo: target.memo,
      cost: target.cost,
      voucher: target.voucher,
      lat: target.lat ?? null,
      lng: target.lng ?? null,
      address: target.address ?? '',
      local_address: target.local_address ?? '',
      is_custom_place: target.is_custom_place ?? false,
    };
    // 새 장소의 좌표를 찾지 못하면 예전 장소 좌표를 그대로 두지 않는다(지도·길찾기가 엉뚱한 곳을 가리킴).
    // ②-3: 예전에는 한글 이름을 Photon에 그대로 넣어 해외에서 0건이었다 — 장소 추가와 같은
    // 파이프라인(현지어 이름 변환 → Photon/Nominatim)으로 실제 좌표·현지 주소를 받는다.
    let geo: { lat: number; lng: number; address: string; localAddress: string } | null = null;
    try {
      const dayItems = items.filter((item) => item.day_index === target.day_index);
      geo = await resolveItemPlace(option.placeName, { plan, dayItems, dayNumber: target.day_index });
    } catch {
      /* 오프라인이면 좌표 없이 진행한다 */
    }
    await patchItem(target, {
      title: option.placeName,
      category: option.category,
      memo: `[플랜 B 교체] ${option.memo}`,
      cost: option.cost,
      lat: geo?.lat ?? null,
      lng: geo?.lng ?? null,
      address: geo?.address ?? '',
      local_address: geo?.localAddress ?? '',
      is_custom_place: !geo,
    });
    setPlanBItem(null);
    toast.show(
      geo
        ? tr('플랜 B 장소로 교체하고 지도 위치도 옮겼어요.', 'Switched to the Plan B place and moved the map pin.')
        : tr('플랜 B 장소로 교체했어요. 지도 위치는 다시 지정해 주세요.', 'Switched to the Plan B place. Set its map location again.'),
      'success',
      {
        action: {
          label: tr('원래 일정 복원', 'Restore original'),
          onClick: () => {
            void patchItem(target, previous);
          },
        },
      },
    );
  };

  const saveVoucher = async (voucher: Voucher | null) => {
    if (!voucherItem) return;
    await patchItem(voucherItem, { voucher });
    setVoucherItem(null);
  };

  const openPaywall = (headline: string) => {
    setPaywallHeadline(headline);
    setPaywallOpen(true);
  };

  /** 오프라인 팩 저장 — 미리보기 화면에서 저장할 때도 같은 경로를 쓴다. */
  const savePackFromView = (pack: OfflinePack) => {
    const saved: OfflinePack = {
      ...pack,
      savedAt: new Date().toISOString(),
      savedBy: members.find((m) => m.is_me)?.name ?? pack.savedBy,
    };
    const result = saveOfflinePack(saved);
    if (!result.ok) {
      toast.show(
        tr(
          '기기에 저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.',
          "Couldn't save on this device. Check the browser storage.",
        ),
        'error',
      );
      return;
    }
    notifyOfflinePackChanged();
    setSavedPack(saved);
    setPackView({ pack: saved, preview: false });
    toast.show(tr('오프라인 팩을 저장했어요. 인터넷이 끊겨도 열려요.', 'Offline pack saved. It opens without internet.'), 'success');
  };

  const toggleTravel = async (next: boolean) => {
    if (!plan) return;
    setPlan({ ...plan, travel_mode: next });
    /* v23.37: 스위치가 무엇을 바꾸는지 화면에 단서가 없었다(외부 평가) — 켜고 끌 때 한 줄로 알려 준다. */
    toast.show(
      next
        ? tr('여행 모드 켬 — 현지 시각·환율·날씨·항공편', 'Travel mode on · local time, rates, weather, flights')
        : tr('여행 모드 끔 — 현지 시각만 남겨요', 'Travel mode off · local time only'),
      'success',
    );
    try {
      await db.updatePlan(plan.id, { travel_mode: next });
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '설정을 저장하지 못했어요.', 'error');
      await load();
    }
  };

  const addDay = async () => {
    if (!plan) return;
    if (!isOwner) {
      // 서버는 일정의 날짜를 주최자만 바꿀 수 있다(guard_plan_meta_update). 참여자에게는 문구로 알린다.
      toast.show(tr('일자를 늘리는 건 주최자만 할 수 있어요.', 'Only the host can add a day.'), 'error');
      return;
    }
    try {
      const nextEnd = addDays(plan.end_date, 1);
      const updated = await db.updatePlan(plan.id, { end_date: nextEnd });
      setPlan(updated);
      setDay(dayCount(updated.start_date, updated.end_date));
      toast.show(`${dayCount(updated.start_date, updated.end_date)}일차를 추가했어요.`, 'success');
    } catch (error) {
      toast.show(planMetaErrorText(error, tr), 'error');
    }
  };

  /** 이 일정에 보낸 대기 중인 @아이디 초대 */
  const refreshPendingInvites = useCallback(async () => {
    if (!plan) return;
    try {
      setPendingInvites(await db.listPlanInvites(plan.id));
    } catch {
      setPendingInvites([]);
    }
  }, [plan]);

  useEffect(() => {
    if (!shareOpen || !plan) return;
    void refreshPendingInvites();
  }, [shareOpen, plan, refreshPendingInvites]);

  // @아이디·닉네임 검색 — 350ms 디바운스 후 서버에서 찾는다.
  useEffect(() => {
    if (!shareOpen || !plan) return;
    const q = inviteQuery.trim().replace(/^@+/, '');
    if (q.length < 2) {
      setInviteHits([]);
      setInviteSearching(false);
      return;
    }
    setInviteSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        setInviteHits(await db.searchProfiles(q, plan.id));
      } catch {
        setInviteHits([]);
      } finally {
        setInviteSearching(false);
      }
    }, 350);
    return () => {
      window.clearTimeout(timer);
      setInviteSearching(false);
    };
  }, [shareOpen, inviteQuery, plan]);

  const inviteByHandle = async (hit: ProfileHit) => {
    if (!plan) return;
    setInvitingHandle(hit.handle);
    try {
      const sent = await db.inviteByHandle(plan.id, hit.handle);
      toast.show(
        tr(
          `${sent.name}님(@${sent.handle})에게 초대를 보냈어요. 상대가 수락하면 명단에 자동으로 들어와요.`,
          `Invite sent to ${sent.name} (@${sent.handle}). They join the roster as soon as they accept.`,
        ),
        'success',
        {
          // 앱 알림(푸시)이 없어 상대가 앱을 열어야만 보인다 — 카톡으로 한 줄 알려 줄 수 있게 복사해 준다.
          action: {
            label: tr('카톡으로 알려주기', 'Tell them on KakaoTalk'),
            onClick: () => {
              void copyText(
                tr(
                  `모아플랜에서 ${sent.name}님을 초대했어요. 앱을 열고 홈의 '초대받은 일정'에서 수락해 주세요!`,
                  `I invited you on MoaPlan. Open the app and accept it under 'Invited plans' on Home!`,
                ),
              ).then((ok) =>
                toast.show(
                  ok
                    ? tr('카톡에 붙여넣을 알림 멘트를 복사했어요.', 'Copied a note to paste into KakaoTalk.')
                    : tr('복사에 실패했어요.', 'Copy failed.'),
                  ok ? 'success' : 'error',
                ),
              );
            },
          },
        },
      );
      setInviteQuery('');
      setInviteHits([]);
      await refreshPendingInvites();
    } catch (error) {
      const raw = error instanceof Error ? error.message : '';
      const lower = raw.toLowerCase();
      const friendly = lower.includes('already a member')
        ? tr('이미 참여 중인 멤버예요.', 'Already a member of this plan.')
        : lower.includes('already invited')
          ? tr('이미 초대를 보냈어요. 상대의 수락을 기다리는 중이에요.', 'Already invited — waiting for them to accept.')
          : lower.includes('no one uses that handle')
            ? tr('해당 아이디를 찾을 수 없어요.', 'No one uses that handle.')
            : lower.includes('yourself')
              ? tr('자기 자신은 초대할 수 없어요.', 'You cannot invite yourself.')
              : lower.includes('only the host')
                ? tr('일정을 만든 사람만 초대할 수 있어요.', 'Only the host can invite people.')
                : raw || tr('초대를 보내지 못했어요.', 'Could not send the invite.');
      toast.show(friendly, 'error');
    } finally {
      setInvitingHandle(null);
    }
  };

  const cancelPendingInvite = async (id: string) => {
    try {
      await db.cancelInvite(id);
      toast.show(tr('보낸 초대를 취소했어요.', 'Invite canceled.'));
      await refreshPendingInvites();
      // 취소한 사람은 바로 다시 초대할 수 있어야 한다 — 검색 결과의 '초대됨' 배지를 즉시 되돌린다.
      const q = inviteQuery.trim().replace(/^@+/, '');
      if (plan && q.length >= 2) {
        setInviteHits(await db.searchProfiles(q, plan.id).catch(() => []));
      }
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('초대를 취소하지 못했어요.', 'Could not cancel the invite.'), 'error');
    }
  };

  const nativeShare = async () => {
    if (!plan) return;
    if (!plan.is_public) {
      toast.show(tr('공유 링크가 꺼져 있어요. 아래 공개 범위에서 링크를 켜 주세요.', 'The share link is off. Turn it on under Sharing scope.'), 'error');
      return;
    }
    const url = await buildShareLink(plan.share_slug);
    const text = `${plan.title} 일정에 초대해요. 모아플랜에서 함께 확인해요.`;
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ title: plan.title, text, url });
        toast.show(tr('공유 시트로 일정을 보냈어요.', 'Sent the plan to the share sheet.'), 'success');
        return;
      }
      const ok = await copyText(url);
      toast.show(
        ok
          ? tr('공유 링크를 복사했어요. 카톡·문자에 붙여넣어 주세요.', 'Share link copied. Paste it into a message.')
          : tr('복사에 실패했어요.', 'Copy failed.'),
        ok ? 'success' : 'error',
      );
    } catch {
      /* 사용자가 공유를 취소한 경우 */
    }
  };

  const removeGuest = async (guestId: string) => {
    if (!plan) return;
    await patchPlan({ share_guests: (plan.share_guests ?? []).filter((guest) => guest.id !== guestId) });
    toast.show(tr('공유 지인 목록에서 뺐어요.', 'Removed from the share list.'));
  };

  const copyLink = async () => {
    if (!plan) return;
    if (!plan.is_public) {
      toast.show(tr('공유 링크가 꺼져 있어요. 아래 공개 범위에서 링크를 켜 주세요.', 'The share link is off. Turn it on under Sharing scope.'), 'error');
      return;
    }
    const link = await buildShareLink(plan.share_slug);
    const ok = await copyText(link);
    toast.show(
      ok
        ? dataMode === 'demo'
          ? tr('공유 링크를 복사했어요. 받은 사람 폰에서도 일정이 열려요.', 'Share link copied. It also opens on the recipient\'s phone.')
          : tr('공유 링크를 복사했어요.', 'Share link copied.')
        : tr('링크 복사에 실패했어요.', 'Could not copy the link.'),
      ok ? 'success' : 'error',
    );
  };

  /** 공유 링크가 꺼진 상태에서 상단 안내의 한 번 누르기로 다시 켠다. */
  const enableShareLink = async () => {
    if (!plan) return;
    if (!isOwner) {
      toast.show(tr('공유 링크는 주최자만 켜고 끌 수 있어요.', 'Only the host can turn the share link on or off.'), 'error');
      return;
    }
    try {
      const updated = await db.updatePlan(plan.id, { is_public: true });
      setPlan(updated);
      toast.show(tr('공유 링크를 다시 켰어요.', 'Share link turned back on.'), 'success');
    } catch (error) {
      toast.show(planMetaErrorText(error, tr), 'error');
    }
  };

  const copyValue = async (value: string) => {
    const ok = await copyText(value);
    toast.show(ok ? tr('공용 정보를 복사했어요.', 'Shared info copied.') : tr('복사에 실패했어요.', 'Copy failed.'), ok ? 'success' : 'error');
  };

  const removePlan = async () => {
    if (!plan) return;
    try {
      await db.deletePlan(plan.id);
      toast.show(tr('일정을 삭제했어요.', 'Plan deleted.'));
      navigate('/');
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '삭제하지 못했어요.', 'error');
    }
  };

  /** 초대받은 일정에서 스스로 나간다(주최자는 나갈 수 없다). */
  const leaveThisPlan = async () => {
    if (!plan) return;
    try {
      await db.leavePlan(plan.id);
      setLeaveOpen(false);
      toast.show(t('plan.leaveDone'));
      navigate('/');
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '나가지 못했어요.', 'error');
    }
  };

  /** 주최자: 초대 링크를 새로 발급해 예전 링크를 무효화한다. */
  const rotateLink = async () => {
    if (!plan) return;
    setRotateConfirm(false);
    try {
      const slug = await db.rotateShareSlug(plan.id);
      setShareLink(await buildShareLink(slug));
      await load();
      toast.show(t('plan.rotateDone'), 'success');
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '링크를 다시 만들지 못했어요.', 'error');
    }
  };

  /** 주최자: 참여자를 일정에서 내보낸다. */
  const kickMember = async (userId: string, name: string) => {
    if (!plan) return;
    try {
      const updated = await db.removeMember(plan.id, userId);
      setPlan(updated);
      await load();
      toast.show(t('plan.removeMemberDone', { name }));
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '내보내지 못했어요.', 'error');
    }
  };

  /** 인솔자·가이드 → 참여자: 조·호차 태그 */
  const setMemberTag = async (userId: string, tag: string) => {
    if (!plan) return;
    setMembers((prev) => prev.map((member) => (member.user_id === userId ? { ...member, group_tag: tag } : member)));
    try {
      await db.setMemberGroup(plan.id, userId, tag);
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '조를 저장하지 못했어요.', 'error');
      await load();
    }
  };

  /** 주최자 → 가이드(부인솔자) 지정 */
  const setMemberRole = async (userId: string, role: 'guide' | 'member') => {
    if (!plan) return;
    try {
      await db.setMemberRole(plan.id, userId, role);
      await load();
      toast.show(
        role === 'guide'
          ? tr('가이드로 지정했어요. 공지·인원 체크를 함께 맡을 수 있어요.', 'Now a guide — they can post notices and check people in.')
          : tr('가이드에서 해제했어요.', 'Guide role removed.'),
        'success',
      );
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '역할을 바꾸지 못했어요.', 'error');
    }
  };

  /** 단체 공지·인원 체크 올리기 */
  const postNotice = async (text: string, kind: 'notice' | 'check'): Promise<boolean> => {
    if (!plan) return false;
    try {
      const notice = await db.postNotice(plan.id, text, kind);
      setNotices((prev) => [notice, ...prev]);
      return true;
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('공지를 올리지 못했어요.', "Couldn't post the notice."), 'error');
      return false;
    }
  };

  const removeNotice = async (noticeId: string) => {
    if (!plan) return;
    const previous = notices;
    setNotices((prev) => prev.filter((notice) => notice.id !== noticeId));
    setNoticeChecks((prev) => prev.filter((check) => check.notice_id !== noticeId));
    try {
      await db.deleteNotice(plan.id, noticeId);
    } catch (error) {
      setNotices(previous);
      toast.show(error instanceof Error ? error.message : tr('공지를 지우지 못했어요.', "Couldn't delete the notice."), 'error');
    }
  };

  /** 공지 확인·인원 체크 — userId 를 주면 인솔자·가이드의 대리 체크 */
  const toggleNoticeCheck = (noticeId: string, userId: string | null, checked: boolean) => {
    const target = userId ?? user.id;
    const previous = noticeChecks;
    setNoticeChecks((prev) => {
      const rest = prev.filter((check) => !(check.notice_id === noticeId && check.user_id === target));
      if (!checked) return rest;
      return [
        ...rest,
        { notice_id: noticeId, plan_id: planId, user_id: target, checked_by: user.id, checked_at: new Date().toISOString() },
      ];
    });
    void db.toggleNoticeCheck(noticeId, userId, checked).catch((error) => {
      setNoticeChecks(previous);
      toast.show(error instanceof Error ? error.message : tr('체크를 저장하지 못했어요.', "Couldn't save the check."), 'error');
    });
  };

  if (packView) {
    return (
      <OfflinePackView
        pack={packView.pack}
        preview={packView.preview}
        onClose={() => {
          setPackView(null);
          // 오프라인이라 서버의 일정을 아직 읽지 못한 상태에서 사본을 닫으면,
          // 화면에 그릴 일정이 없어 빈 로딩 화면에 갇혔다(v23.14).
          if (plan) return;
          if (typeof navigator === 'undefined' || navigator.onLine) {
            setNotFound(false);
            void load();
          } else {
            onBack();
          }
        }}
        onSave={pro ? () => savePackFromView(packView.pack) : undefined}
        onUpgrade={() => openPaywall('팀 패스로 오프라인 팩을 저장하세요')}
      />
    );
  }

  if (notFound) {
    return (
      <div className="app-shell items-center justify-center px-6">
        <span className="text-[40px]">🧭</span>
        <p className="mt-3 text-[16px] font-bold text-ink">{tr('일정을 찾을 수 없어요', "We couldn't find this plan")}</p>
        <p className="mt-1 text-[12.5px] text-ink-mute">
          {tr(
            '삭제되었거나 접근 권한이 없거나, 잠시 연결이 끊겼을 수 있어요.',
            'It may have been deleted, you may not have access, or the connection dropped.',
          )}
        </p>
        <button
          type="button"
          className="btn-secondary mt-4 max-w-[260px]"
          data-testid="plan-retry"
          onClick={() => {
            setNotFound(false);
            void load();
          }}
        >
          {tr('다시 시도', 'Try again')}
        </button>
        {savedPack && (
          <button
            type="button"
            className="btn-secondary mt-4 max-w-[260px]"
            onClick={() => setPackView({ pack: savedPack, preview: false })}
            data-testid="offline-pack-open-saved"
          >
            <CloudDownload size={15} /> {tr('저장된 오프라인 팩 열기', 'Open the saved offline pack')}
          </button>
        )}
        <button type="button" className="btn-primary mt-5 max-w-[220px]" onClick={onBack}>
          {tr('홈으로 돌아가기', 'Back to home')}
        </button>
      </div>
    );
  }

  if (loading || !plan) {
    return (
      <div className="app-shell">
        <div className="safe-top px-4">
          <div className="h-10 animate-pulse rounded-xl bg-[#EBEEF2]" />
          <div className="mt-4 h-8 animate-pulse rounded-xl bg-[#EBEEF2]" />
          <div className="mt-4 space-y-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-20 animate-pulse rounded-2xl bg-white" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  const openShareFlow = () => {
    void (async () => {
      await ensureNamed();
      /* v23.49 ② — 공유 직전: 아직 저장·백업 안내를 보지 않은 게스트면 그 안내를 먼저 띄우고,
         닫을 때 공유 시트를 이어서 연다(남에게 보여 주기 전에 알려 주는 마지막 자리). */
      if (guestNudgeReason(user.is_guest, items, { sharing: true })) {
        shareAfterNudge.current = true;
        setSaveNudge('share');
        return;
      }
      setShareOpen(true);
    })();
  };

  const actions = {
    onLike: likeItem,
    onOpenPlanB: (item: PlanItem) => setPlanBItem(item),
    onOpenVoucher: (item: PlanItem) => setVoucherItem(item),
    onAddFlight: () => setFlightOpen(true),
    onDeleteFlight: (id: string) => {
      void removeFlight(id);
    },
    onCopy: (text: string) => void copyValue(text),
    onEditPinned: () => setPinnedOpen(true),
    onVotePoll: votePoll,
    onTogglePollClosed: togglePollClosed,
    onConfirmPoll: (pollId: string, pick: { optionId: string; day: number; time: string }) =>
      void confirmPollWinner(pollId, pick),
    onCreatePoll: () => setPollEditorOpen(true),
    /* v23.71 ⑤ — 빈 일정 협업 트리거 칩 '일행 초대'가 헤더 공유 버튼과 같은 흐름을 연다. */
    onOpenShare: openShareFlow,
    onOpenMapPicker: () => setMapPickerOpen(true),
    /* v23.87 33 — 랜드마크 1탭 뒤 다음 행동 안내: 안내 닫기.
       v23.115 ② — 상단 띠의 '지도 보기'(지도로 스크롤)는 바로 아래 지도 카드와 중복 동선이라 덜어냈다(핸들러·prop 제거). */
    onDismissLandmarkFollowUp: () => {
      clearLandmarkFollowTimer();
      setLandmarkFollowUp(null);
      setLandmarkFollowUpReady(false);
    },
    onAddMemo: openMemoAdd,
    onOpenItemMap: (item: PlanItem) => setItemMapItem(item),
    onOpenDirections: openDirections,
    onOpenComments: (item: PlanItem) => {
      void (async () => {
        await ensureNamed();
        setCommentItem(item);
      })();
    },
    onMoveToDay: (item: PlanItem, targetDay: number) => void moveItemToDay(item, targetDay),
    onOpenBulk: () => setBulkOpen(true),
    onOpenStash: () => navigate(`/stash?to=${plan.id}&day=${day}`),
    onShift: (delta: number) => void shiftTime(delta),
    onCycleSelf: () => {
      void ensureNamed();
      if (liveSelf) cycleLive(liveSelf);
    },
    onCycleOther: (person: LivePerson) => cycleLive(person),
    canEditOthers: isOwner,
    onCycleGuest: cycleGuest,
    onToggleLive: toggleLive,
    onToggleMap: () => setShowMap((v) => !v),
    onOpenOfflinePack: () => setOfflineSheetOpen(true),
    offlineSavedAt: savedPack?.savedAt ?? null,
    // 단체(7명+) 명단·공지
    isGroup,
    isStaff,
    groupTotal: rosterPeople.length,
    notices,
    noticeChecks,
    onOpenGroup: () => setGroupOpen(true),
    onToggleNoticeCheck: toggleNoticeCheck,
    myUserId: user.id,
    myName: me.name,
  };

  return (
    <div className="app-shell relative">
      {/* v23.148 ② — 상세 상단 여백 다이어트(무료 범위): 헤더는 그대로(상단 완료 토스트 자리 계약), 아래 Day 탭·요약 카드·본문 여백을 조인다. */}
      <header className="safe-top sticky top-0 z-[600] border-b border-[#EEF1F5]/70 bg-surface/95 px-2 pb-2 backdrop-blur-md" data-testid="plan-header">
        <div className="flex items-center gap-0.5">
          <button type="button" onClick={onBack} className="icon-btn" aria-label={tr('뒤로', 'Back')}>
            <ChevronLeft size={22} />
          </button>
          <div className="min-w-0 flex-1 pl-0.5 pr-2 max-[380px]:pr-3">
            {/* v23.193 ② — Gemini(낮음): 360px(16번 컷) '제목 우측 밀착' — v23.189 6px 로도 좁다는 지적 → 기본 8px · ≤380 12px.
                (제목 15px 한 줄 폭 149px < 줄어든 자리 182px — 두 줄로 내려가지 않는다.) */}
            {/* 긴 일정 제목은 두 줄까지 보여 준다 — 한 줄 자르면 어떤 여행인지 구분이 안 된다.
                v23.128 ④ — 360px 대역에서는 15px 로 1px 줄인다('성수동 실내 데이트 5시간' 같은 제목이 360 에서 두 줄로 내려앉지 않게). */}
            <h1 className="line-clamp-2 break-keep text-balance text-[16px] font-extrabold leading-tight tracking-tight text-ink max-[380px]:text-[15px]">
              {plan.title}
            </h1>
            {/* v23.145 ① — 상세 헤더 날짜 줄도 홈과 같은 planDateLine 규칙(당일이면 '· 당일' 꼬리 없이 날짜만). */}
            {/* v23.158 ⑤ 기각 — 05h 지구본 토글의 헤더 밖 짧은 라벨(Haiku 제안): 날짜 줄 끝에 '· 여행 모드'를 붙여 실측한 결과
                날짜 줄 폭 186px(360: 156px) 대비 본문 150px + 라벨 49px = 199px → 390·360 모두 잘림(sw 199 > cw 186/156).
                토글 줄은 목적지 241/240(여유 1px), 여행 정보 띠는 336/336·306/306(여유 0)라 닮은 자리가 없다 → 기각.
                (title·aria-label '여행 모드'·role=switch 는 그대로 유지) */}
            {/* v23.206 ③ — Gemini 가설(360px 헤더 날짜 줄 '2박 3일' 말줄임) 원본 실측: 360×800 에서
                '1.23 (토) ~ 1.25 (월) · 2박 3일' = 147px vs 자리 146px → 1px 초과로 끝이 말줄임됐다.
                v23.193 에서 제목 여백을 위해 넓힌 pr-3(12px)은 그대로 두고, ≤380 에서만 자간을 살짝 좁혀(−0.02em ≈ −5px)
                360 에서도 날짜 전체가 온전히 들어오게 한다(390 불변). */}
            <p className="tnum truncate text-[11px] text-ink-mute max-[380px]:tracking-[-0.02em]" data-testid="plan-header-date">
              {planDateLine(plan)}
              {isGroup && (
                <span className="ml-1 font-bold text-brand" data-testid="plan-group-count">
                  · {rosterPeople.length}명
                </span>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPrintOpen(true)}
            className="icon-btn shrink-0"
            aria-label={t('plan.pdf')}
            data-testid="plan-pdf"
          >
            <FileDown size={18} />
          </button>
          <button
            type="button"
            onClick={openShareFlow}
            className="icon-btn text-brand"
            aria-label={t('plan.share')}
            data-testid="plan-share"
          >
            <Share2 size={19} />
          </button>
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className="icon-btn"
            aria-label={t('plan.more')}
            data-testid="plan-tools"
          >
            <MoreVertical size={19} />
          </button>
        </div>

        <div className="mt-1 flex items-center justify-between gap-0 px-0" data-plan-destination={plan.destination} data-plan-currency={plan.currency}>
          <span className="flex min-w-0 flex-1 items-center gap-1 text-[11px] font-medium text-ink-mute">
            {/* 목적지 줄을 누르면 언제든 도시를 고르고 바꾼다 — 현지 시간·통화도 함께 맞춰진다. */}
            <button
              type="button"
              onClick={() =>
                isOwner
                  ? setDestPickerOpen(true)
                  : toast.show(tr('목적지 변경은 주최자만 할 수 있어요.', 'Only the host can change the destination.'), 'error')
              }
              data-testid="plan-destination-open"
              aria-label={tr('목적지 선택·변경', 'Choose or change destination')}
              className="flex min-h-[32px] min-w-0 flex-1 items-center gap-1 rounded-lg py-[3px] pr-1 text-left active:bg-[#F2F6FC]"
            >
              <MapPin size={11} className="shrink-0" />
              <span className={`truncate ${plan.destination ? '' : 'font-bold text-brand'}`}>
                {/* 저장값은 그대로 두고 EN 화면에서만 영문 도시명(v23.11) */}
                {planDestinationLabel(plan) || t('plan.destEmpty')}
              </span>
              {isOwner && <Pencil size={10} className="shrink-0 text-ink-faint" />}
            </button>
            {/*
             * v23.51 ③ — 상단 컨트롤 밀도: '내 일정' 배지는 **주최자에게 새 정보가 없다**.
             * 390px 실측에서 목적지 버튼이 63px 로 줄어 '성수동' 밖에 못 보였는데, 배지가 45px 를
             * 차지하고 있었다. 남에게 공유받은 일정('공유 일정')·공개 코스일 때만 배지를 남겨
             * 목적지 이름이 제대로 보이게 한다.
             */}
            {(plan.is_public_template || !isOwner) && (
              <>
                <span className="shrink-0 text-ink-faint" aria-hidden>·</span>
                <span
                  className={`shrink-0 whitespace-nowrap font-bold ${
                    plan.is_public_template ? 'text-[#6A4DD1]' : plan.kind === 'travel' ? 'text-brand' : 'text-[#0B6E3B]'
                  }`}
                  data-testid="plan-owner-badge"
                >
                  {plan.is_public_template ? t('plan.publicCourse') : t('plan.sharedPlan')}
                </span>
              </>
            )}
          </span>
          {/*
           * v23.53 ① — 상단 컨트롤 2차 정리(ⓒ).
           * 예전에는 '도착 현황' 알약 + '여행 모드' 라벨/스위치가 **각각 테두리를 가진 두 개의 알약**으로
           * 나란히 있어 목적지 이름을 199px 로 밀어냈다(390px 실측).
           * 지금은 두 컨트롤을 **하나의 얹힌 띠(테두리 1개)** 로 묶어 테두리·간격을 줄인다.
           * `data-testid="plan-live-toggle"`·`role="switch"[aria-label="여행 모드"]`·누르는 높이는 그대로다.
           *
           * v23.54 ③ — 밀도 3차: '여행 모드' 스위치는 헤더에 그대로 두고(v2351/v2353 계약),
           * '도착 현황'(4자)을 '도착'(2자)으로 줄이고 안쪽 여백·간격을 한 단계 더 좁혔다.
           *
           * v23.56 ② — 2자 '도착'은 말풍선을 닫으면 뜻이 다시 흐려진다(3자 공통 지적).
           * 390×844/360 실측으로 3~4자 기능어를 재 보고, **'위치 공유'(4자)** 로 정했다
           * ('실시간' 250px · '위치 공유'/'도착 공유'/'도착 현황' 239px → 띠 안쪽 여백을 2px×2 줄여
           * 243px 로 계약(목적지 ≥ 240px)을 지켰다). 읽기 이름은 '위치 공유 (약속 라이브)'.
           */}
          {/*
           * v23.130 ② — Gemini Pro(v23.129 3자 평가): 05h 헤더에서 '위치 공유 / 상태만' 옆에 바로 붙은
           * 비행기 아이콘을 '위치 공유' 토글의 아이콘으로 읽어 '상태만(GPS 미전송)'의 뜻이 직관적이지 않다는
           * 지적이 있었다. 실제로 그 비행기는 **여행 모드 스위치**(현지 시각·환율·날씨·항공편)의 아이콘인데,
           * 한 띠(테두리 1개) 안에 두 컨트롤이 붙어 있어 '위치 공유' 쪽으로 읽혔다.
           * 그래서 두 컨트롤을 **각자 테두리(ring)를 가진 두 알약**으로 나눈다(6px 간격 · 레이아웃 폭 영향 0 인 ring).
           * 또 '상태만' 옆에 10px **사람 체크(UserCheck)** 아이콘을 둔다 — '위치 공유' 줄(43px)보다 짧은
           * '상태만' 줄의 남는 폭(13px)을 쓰므로 토글 폭(55px)·목적지 ≥ 240px 계약은 그대로다(실측 241).
           */}
          <div
            className="flex shrink-0 items-center gap-1 rounded-full py-[1px] pl-0 pr-0"
            data-testid="plan-top-controls"
          >
            <button
              type="button"
              onClick={() => {
                if (liveHintOpen) dismissLiveHint();
                toggleLive();
              }}
              aria-label={`${tr('위치 공유', 'Share location')} (${t('plan.livePromise')})`}
              title={tr(
                '위치를 자동으로 보내지 않아요 — 출발·도착 상태만 공유해요',
                'Does not send your location — shares status only (leaving, arrived)',
              )}
              aria-pressed={liveOn}
              data-testid="plan-live-toggle"
              className={`flex min-h-[32px] items-center rounded-full px-1.5 text-[10px] font-bold ring-1 ${
                liveOn
                  ? 'bg-brand-600 text-white ring-brand-600 [&_[data-testid=plan-live-toggle-state]]:text-white [&_[data-testid=plan-live-state-icon]]:text-white'
                  : 'bg-white text-ink-soft ring-[#E5E8EB]'
              }`}
            >
              {/*
               * v23.120 ② — Gemini: '위치 공유' 토글만 보면 GPS 자동 추적으로 오해할 여지가 있다. 라벨 아래에
               * '상태만'을 두 줄로 붙여(가로 폭 증가 0 — 목적지 ≥ 240px 계약 유지) 처음 보는 사람도 바로 읽게 한다.
               *
               * v23.121 ① — Gemini Pro: 라벨 왼쪽 회색 점(•)과 오른쪽 비행기 아이콘·스위치가 바짝 붙어 답답했다.
               * 켜짐/꺼짐은 알약 배경과 글자색이 이미 말하므로 점을 걷고(회색 점 제거), 남는 폭을
               * 좌우 여백(px-1.5 = 6px)과 비행기·스위치 사이 간격(gap-1 = 4px)에 쓴다. '상태만'은 ink-faint(2.2:1)
               * → ink-soft(7.4:1)로 올려 10px 작은 글자의 가독성을 보강한다(GPT: 10px 실제 기기 가독성).
               */}
              <span className="flex flex-col items-start leading-[13px]">
                {/* v23.123 ⑤ — Gemini Pro: 첫 줄 '위치 공유'(10px)가 둘째 줄 '상태만'(12px)보다 작아 위계가 뒤집혀 보였다.
                    첫 줄을 12px bold 로 올려 두 줄 모두 12px 로 맞추고 위계는 굵기·색으로 가른다(켜짐 brand-700 · 꺼짐 ink-soft).
                    늘어난 폭(≈8px)은 목적지 줄 좌우 여백(px-1→px-0.5, 2px×2)·줄 간격(gap-1→gap-0.5, 2px)·
                    여행 모드 라벨 왼쪽 여백(pl-1→pl-0.5, 2px)에서 되찾아 목적지 ≥ 240px 계약을 그대로 지킨다. */}
                <span className="text-[12px] font-bold leading-[13px]" data-testid="plan-live-toggle-label">
                  {tr('위치 공유', 'Share loc.')}
                </span>
                {/* v23.122 ① — Claude Haiku 5.5: '상태만'이 10px 이라 작은 글자 기준(12px)에 못 미쳤다.
                    두 줄 스택의 둘째 줄만 12px(행간 13px)로 올린다 — 첫 줄(38px)보다 짧은 '상태만'(3자 ≈ 29px)이라
                    토글 폭은 그대로(50px)이고 목적지 ≥ 240px 계약도 지킨다(실측 유지). */}
                {/* v23.127 ③ — Gemini: 라벨과 비행기 아이콘·스위치 사이가 좁다. 라벨 왼쪽 여백 2px→6px(pl-1.5) · 비행기↔스위치 4px→6px(gap-1.5).
                    늘어난 6px 은 목적지 줄 좌우 px-0.5→px-0(4px)·줄 간격 gap-0.5→gap-0(2px)에서 되찾아 목적지 ≥ 240px 계약을 그대로 지킨다. */}
                {/* v23.130 ② — '상태만' 옆 10px 사람 체크 아이콘. '상태만'(30px)+간격 2px+아이콘 10px=42px ≤ '위치 공유' 줄 43px 이라
                    토글 폭이 늘지 않는다. 읽기 이름은 그대로(아이콘 aria-hidden).
                    v23.131 ② — Gemini Pro: 글자와 아이콘이 촘촘하고 아이콘이 우측 테두리 곡선에 바짝 붙었다.
                    아이콘 10 → 8px · 글자↔아이콘 2 → 3px → 줄 폭 30+3+8=41px(컨텐츠 43 안). 아이콘 오른쪽 여유 7 → 8px ·
                    아래 여유 4.5 → 5.5px. 토글 55×32 · 목적지 ≥ 240 · 헤더 34px 계약은 그대로다. */}
                <span className="flex items-center gap-[3px] leading-[13px]">
                  <span className="text-[12px] font-semibold leading-[13px] text-ink-soft" data-testid="plan-live-toggle-state">
                    {tr('상태만', 'status')}
                  </span>
                  <UserCheck
                    size={8}
                    strokeWidth={2.25}
                    aria-hidden
                    data-testid="plan-live-state-icon"
                    className={liveOn ? 'shrink-0 text-brand-700' : 'shrink-0 text-ink-soft'}
                  />
                </span>
              </span>
            </button>
            {/*
             * v23.159 ④ — 지구본 토글이 '위치 공유' 스위치로 오인되던 문제(디자인·UI 개편 27탄 · Gemini·GPT·Haiku).
             * 헤더 폭 예산상 글자 라벨을 더 넣을 수는 없다(토글 72 + 라벨 24 → 목적지 213 < 240).
             * 대신 ① 두 컨트롤 사이에 세로 구분선(1px × 16px)을 두고 ② 여행 토글만 모서리 11px 의 둥근 사각형으로 바꿔
             * '위치 공유'(알약)와 다른 그룹임을 모양으로도 구분한다. 늘어난 간격 3px 은 토글 안쪽 여백·간격에서 되찾는다.
             */}
            <span
              aria-hidden="true"
              data-testid="plan-controls-divider"
              className="h-4 w-px shrink-0 bg-[#D5DBE3]"
            />
            {/*
              * v23.154 ② — 05h 무라벨 비행기 토글 시각 분리(디자인·UI 개편 22탄 · Gemini).
              * 해외 다구간 화면에서 파란 '위치 공유 상태만' 알약 바로 옆의 흰 알약(파란 비행기 + 파란 스위치)이
              * 한 컨트롤로 엉켜 보인다는 지적. 헤더 폭 예산(목적지 ≥ 240px · 토글 55 · 여행 72 → 241px)이
              * 1px 여유라 글자 라벨을 더 넣을 수는 없다. 대신 켜짐 상태를 여행 모드만의 옅은 브랜드 틴트
              * (bg-brand-50 · ring-brand-200)와 진한 비행기(brand-700)로 바꾸고, 꺼짐은 흰 바탕 그대로 두되
              * 비행기 색을 ink-mute(대비 3.4:1)로 올린다 — 어느 쪽 상태인지 알약 자체가 말한다.
              * 기존 계약 유지: label[data-testid=plan-travel-toggle] · role=switch[aria-label=여행 모드] · 32px · 72px.
              */}
            <label
              className={`flex min-h-[32px] shrink-0 min-w-[70px] justify-center items-center gap-0.5 whitespace-nowrap rounded-[11px] pl-0.5 pr-0.5 text-[10px] font-semibold text-ink-soft ring-1 ${
                plan.travel_mode ? 'bg-brand-50 ring-brand-200' : 'bg-white ring-[#E5E8EB]'
              }`}
              data-testid="plan-travel-toggle"
              data-on={plan.travel_mode ? 'true' : 'false'}
              title={tr('여행 모드 — 켜면 현지 시각·환율·날씨·항공편을 함께 보여 줘요', 'Travel mode · turns on local time, rates, weather and flights')}
            >
              {/*
               * v23.153 ① — '여행 모드' 글자를 화면에서 빼고 아이콘으로 바꿨다.
               * 라벨 글자(85px)가 목적지 이름을 밀어내던 가장 큰 요소였고(390px 실측),
               * 켜짐/꺼짐은 스위치와 아이콘 색으로 읽힌다. 읽기 도구에는 `sr-only` 로 같은 글자를 남긴다.
               * v23.156 ③ — 비행기(Plane)는 한국 모바일에서 '비행기 탑승 모드(네트워크 차단)'로 읽히기 쉽다.
               * 여행 모드가 켜면 보여 주는 것(현지 시각·환율·날씨·항공편)에 맞는 지구본(Globe2)으로 바꾼다
               * — 크기·상태 색·testid(plan-travel-icon)·72×32 계약은 그대로다.
               */}
              {/* v23.164 ⑤ — 무라벨 지구본 아이콘이 '위치 공유' 옆에서 오독됐다 — 지구본 대신 짧은 글자 '여행'을 붙여 라벨이 있는 토글로 만든다(폭은 여백·간격에서 되찾아 70px 유지). */}
              <span aria-hidden data-testid="plan-travel-icon" className={`text-[10px] font-bold leading-none ${plan.travel_mode ? 'text-brand-700' : 'text-ink-mute'}`}>
                {tr('여행', 'Trip')}
              </span>
              <span className="sr-only">{t('plan.travelMode')}</span>
              <Switch checked={plan.travel_mode} onChange={toggleTravel} label={t('plan.travelMode')} />
            </label>
          </div>
        </div>

        {/*
         * v23.91 ① — 상단 완료 토스트가 뜨는 동안 헤더 안에 같은 높이(40px)의 자리를 비워,
         * 알약(104px)이 바로 아래 여행 정보 바(현지 시각 15:23·환율 카드)의 윗변을 가리지 않게 한다.
         * 높이는 index.css 의 `html[data-top-toast='1'] [data-plan-toast-spacer]` 가 켠다(기본 0).
         */}
        <div aria-hidden="true" data-plan-toast-spacer className="plan-toast-spacer" />

        {/*
         * v23.55 ① — 2자 '도착'이 무엇을 켜는 것인지 처음 한 번만 알려 준다.
         * 헤더 계약(plan-top-controls · plan-live-toggle · 여행 모드 스위치)과 밀도 계약은 그대로 두고,
         * 헤더 아래 한 줄 말풍선으로만 보충한다. 닫기(X) 또는 '도착'을 누르면 다시 띄우지 않는다.
         */}
        {/*
         * v23.63 ④ — 스크롤로 상단이 접히면 **이 1회 안내도 함께 비켜 준다**(닫지는 않는다 —
         * 맨 위로 돌아오면 다시 보인다). 헤더 높이 계약·여행 모드 스위치 히트는 그대로다.
         */}
        {/* v23.89 ② — 랜드마크 1탭 직후에는 다음 행동 안내(landmark-next-action)가 한 줄을 맡으므로, 같은 자리의
            1회성 위치 공유 말풍선은 잠시 비켜 준다(닫지 않음 — 안내를 닫으면 다시 보인다). 상단 4층 중첩 완화. */}
        {/*
         * v23.103 ③ — '위치 공유' 말풍선과 '이 기기에만 있어요' 게스트 백업 띠(본문 맨 위)가 한 화면에 동시에 뜨면
         * 상단 띠가 두 겹이 된다(Gemini Pro: 02-guest-strip · 12-estimate-meaning). 둘 다 데이터 안내라
         * 우선순위를 둔다 — 게스트 백업 띠(지금 안 받으면 잃을 수 있음)를 먼저 보이고, 1회성 말풍선은
         * 띠를 닫거나 백업을 마치면 그때 다시 보인다(닫지 않음 — 상태는 liveHintOpen 그대로).
         */}
        {/*
         * v23.206 ① — Gemini 포착(ev7 준비물 상단 '0 / 7 완료' 잘림): 이 1회 말풍선은 **일정 탭의** 약속 라이브(일행 상태)를
         * 설명하는데, 준비물·정산 탭에서도 sticky 헤더 안에 남아(25px) 조금만 스크롤해도 본문 맨 위 카드(진행 카드)를 덮었다.
         * → 말풍선은 일정 탭(timeline)에서만 띄운다. 게스트 백업 띠 우선순위(!guestStripShown)는 타임라인 안에서 그대로다(닫지 않고 미룸).
         */}
        {liveHintOpen && subTab === 'timeline' && !compactTop && !(landmarkFollowUp && dayItems.length > 0) && !guestStripShown && (
          <div
            role="note"
            /* v23.83 ④ — 빈 일정 상단 밀도: 두 문장(공유한다 + 서로 보인다)이 같은 뜻을 되풀이하고 줄도 두 줄이었다.
               한 문장·한 줄로 줄이고 여백도 낮춰(px-2.5 py-1) 첫 행동('+ 첫 장소 추가')이 더 위로 오게 한다. */
            className="mt-1 flex items-center gap-1.5 rounded-xl bg-brand-50 px-2.5 py-1 text-[12px] font-semibold leading-snug text-brand-700"
            data-testid="live-hint"
          >
            <span aria-hidden className="shrink-0 text-[12px]">📍</span>
            <span className="min-w-0 flex-1 break-keep">
              {tr(
                "'위치 공유'를 켜면 일행 상태(출발·도착)가 함께 보여요.",
                "'Share loc.' shows everyone's status (leaving, arrived).",
              )}
            </span>
            <button
              type="button"
              onClick={dismissLiveHint}
              aria-label={tr('도착 안내 닫기', 'Dismiss live hint')}
              data-testid="live-hint-close"
              className="shrink-0 rounded-full p-0.5 text-brand-700/70 active:bg-brand-100"
            >
              <X size={12} />
            </button>
          </div>
        )}

      </header>

      {/* 목적지가 비어 있는 일정에 해외 장소를 담았을 때: 한 줄로 도시를 제안한다(1탭 적용·닫기). */}
      {destSuggestion && (
        <div className="pt-1.5">
          <DestinationSuggestBar
            dest={destSuggestion.dest}
            applying={destSuggestApplying}
            onApply={() => void applyDestination(destSuggestion.dest, true)}
            onDismiss={() => {
              dismissSuggestion(plan.id, destSuggestion.dest.id);
              setDestSuggestClosed(true);
            }}
          />
        </div>
      )}

      {/*
       * 부가 정보는 한 줄로 모은다(v23.25) — 예전에는 현지 시각 띠 + 날씨/환율 카드 + 예보 줄이
       * 세 줄을 차지해 정작 일정 카드가 화면 아래로 밀렸다. 이제 한 줄 가로 스크롤 칩이다.
       */}
      {/* N빵 정산·준비물 탭에서는 날씨·현지 시각 칩을 감춘다 — 정산·준비물에 필요 없고 상단만 차지한다(v23.29 · v23.187 ③).
          v23.187 ③ — 준비물 탭에서도 뺀다: 예보 밖 환율 띠(~110px)가 추천 묶음을 첫 화면 밖으로 밀었다(Gemini).
          목적지·환율은 일정 탭 띠 한 곳에서 계속 보인다. */}
      {subTab === 'timeline' && (plan.travel_mode || isOverseasPlan(plan)) && (
        <div
          className={`transition-[max-height,opacity] duration-200 ${
            compactTop
              ? 'max-h-0 overflow-hidden pt-0 opacity-0'
              : landmarkFollowUp && dayItems.length > 0
                ? 'max-h-24 pt-1 opacity-100' // v23.150 ② — 슬림 띠(05h)와 함께 위 여백 8→4px
                /* v23.177 ③ — 03d 에서 16일 예보 안내 줄이 붙으면서 카드 높이가 109px(390) · 130px(360, 두 줄)이 되었는데
                   max-h-24(96px)에 잘려 안내 줄 아랫부분이 Day 탭과 맞닿았다(Gemini 지적). 여유 높이를 max-h-36(144px)로 늘린다. */
                : 'max-h-36 pt-2 opacity-100'
          }`}
          data-testid="plan-travelbar-wrap"
          data-compact={compactTop ? '1' : '0'}
          aria-hidden={compactTop ? true : undefined}
        >
          <TravelBar
            plan={plan}
            onChanged={setPlan}
            onPickDestination={() => setDestPickerOpen(true)}
            forecast={forecast}
            day={day}
            allDays={allDays}
            showLocalTime={isOverseasPlan(plan)}
            compact={Boolean(landmarkFollowUp && dayItems.length > 0)}
          />
        </div>
      )}

      {/* v23.148 ② — Day 탭 줄 위아래 여백 다이어트(8/4 → 6/2px). 탭 터치 높이 44px 계약은 그대로. */}
      {subTab === 'timeline' && (
      <div className="flex items-center gap-1 px-4 pb-0.5 pt-1.5">
        <div className="relative flex min-w-0 flex-1 items-center">
        <div
          ref={dayStripRef}
          onScroll={syncDayStrip}
          className="no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto"
        >
        <button
          type="button"
          onClick={() => {
            setSubTab('timeline');
            setAllDays(true);
          }}
          className={`flex min-h-[44px] shrink-0 flex-col items-center justify-center rounded-box border px-3 transition-colors ${
            allDays && subTab === 'timeline'
              ? 'border-ink bg-ink text-white'
              : 'border-hairline bg-white text-ink-soft'
          }`}
          data-testid="plan-tab-all"
          aria-pressed={allDays && subTab === 'timeline'}
        >
          <span className="text-[12.5px] font-extrabold leading-tight">{tr('전체', 'All')}</span>
          <span className={`tnum text-[9.5px] ${allDays && subTab === 'timeline' ? 'text-white/90' : 'text-ink-faint'}`}>
            {tr('{n}일 한눈에', '{n} days', { n: days })}
          </span>
        </button>
        {Array.from({ length: days }, (_, idx) => idx + 1).map((d) => {
          const active = d === day && !allDays;
          const count = items.filter((i) => i.day_index === d).length;
          const dateISO = addDays(plan.start_date, d - 1);
          const dayForecast = forecastForDate(forecast, dateISO);
          const holidayShort = holidayShortOn(dateISO);
          const holidayFull = holidayLabelOn(dateISO);
          return (
            <button
              key={d}
              type="button"
              onClick={() => {
                dayTouched.current = true;
                setDay(d);
                setAllDays(false);
              }}
              className={`flex min-h-[44px] shrink-0 snap-start flex-col items-center justify-center rounded-box border px-2 transition-colors ${
                active ? 'border-ink bg-ink text-white' : 'border-hairline bg-white text-ink-soft'
              }`}
              data-testid={dateISO === planToday ? 'day-tab-today' : 'day-tab'}
              data-day={d}
              data-active={active ? 'true' : 'false'}
              data-holiday={holidayShort || undefined}
              data-weather={dayForecast?.emoji}
              title={holidayFull ?? undefined}
              aria-label={
                holidayFull
                  ? `${tr(`Day ${d}`, `Day ${d}`)} ${formatShort(dateISO)} ${holidayFull}`
                  : undefined
              }
            >
              <span className="text-[12.5px] font-extrabold leading-tight">Day {d}</span>
              <span
                className={`tnum text-[9.5px] ${
                  active
                    ? holidayShort
                      ? 'text-[#FFE1E3]'
                      : 'text-white/90'
                    : holidayShort
                      ? 'font-bold text-[#B92F2F]'
                      : 'text-ink-faint'
                }`}
              >
                {dayForecast && <span className="mr-[2px]">{dayForecast.emoji}</span>}
                {dateISO === planToday ? tr('오늘', 'Today') : formatShort(dateISO)} · {count}
              </span>
              {holidayShort && (
                <span
                  className={`max-w-[86px] truncate text-[8.5px] font-bold leading-tight ${
                    active ? 'text-[#FFE1E3]' : 'text-[#B92F2F]'
                  }`}
                  data-testid={`day-holiday-${d}`}
                >
                  {holidayShort}
                </span>
              )}
            </button>
          );
        })}
        <button
          type="button"
          onClick={addDay}
          aria-label={t('plan.addDay')}
          data-testid="plan-add-day"
          className="flex min-h-[44px] w-11 shrink-0 items-center justify-center rounded-box border border-dashed border-strongline bg-white/60 text-ink-mute"
        >
          <Plus size={14} />
        </button>
        </div>
        {/* 오른쪽에 더 볼 일자가 있다는 힌트 — 3일 넘는 일정에서 Day 칩이 잘려 보이던 문제 */}
        {dayStripHint && (
          <div
            data-testid="day-strip-hint"
            className="pointer-events-none absolute right-0 top-0 h-full w-8 rounded-r-box bg-gradient-to-l from-surface via-surface/80 to-transparent"
          />
        )}
        </div>

      </div>
      )}
      {/*
       * v23.78 ① — 빈 일정에서 Day 탭 안내 줄(day-tab-empty-guide)을 걷어냈다(3자 공통: 탭 안내·카드 설명·
       * 보조 칩이 세 겹으로 겹쳐 첫 CTA가 묻혔다). 정보는 빈 카드 설명(timeline.emptyBody: '… 날짜별 시간순
       * 타임라인이 만들어져요.')으로 한 줄에 흡수했다 — 별도 안내 요소 없음.
       */}

      {/* v23.118 ② — 하단 탭바(약 67px) 위로 마지막 카드·하단 액션 바가 숨 쉴 수 있게 아래 여백을 92→100px 로 소폭 늘렸다(지도 안내 접힘 상태 하단 바 여백). */}
      {/* v23.175 ① — 본문 아래 여백 100→64px: 360×800 에서 지도 카드와 하단 액션 바가 고정 헤더·탭바 사이에 함께 들어오도록
          맨 아래 스크롤 위치를 13px 여유(탭바 위)로 당긴다. 바 아래 패딩·탭바 계약은 그대로다. */}
      <main className="flex-1 px-4 pb-[calc(env(safe-area-inset-bottom,0px)+64px)] pt-1">
        {/*
         * v23.65 ① — 게스트가 **처음 하나를 담은 순간**부터 보이는 한 줄 상주 안내.
         * 모달을 하나 더 띄우지 않는다(v23.49 의 자동 1회 안내는 그대로) — 대신 일정을 보는 동안
         * 계속 곁에 두고, 누르면 저장·백업 안내 시트가 열린다. 백업을 '저장했어요'까지 확인하면 사라진다.
         * 높이는 22px 안바(여백 포함 24px) — 첫 일정 카드가 화면 위쪽 반에 오는 v23.41 계약을 지킨다.
         */}
        {/* v23.89 ② — 랜드마크 후속 안내가 떠 있는 동안에는 '이 기기에만 있어요' 띠를 잠시 숨겨
            보조 안내 띠가 두 층으로 겹치지 않게 한다(안내를 닫으면 다시 보인다). */}
        {guestStripShown && subTab === 'timeline' && !(landmarkFollowUp && dayItems.length > 0) && (
          /*
           * v23.66 ①④ — 주황 강조를 걷어 차분한 안내 톤으로(초기 사용자에게 경고처럼 읽혔다, 3자 지적).
           * v23.66 ② — 누르는 영역(안내 열기)과 접기(×)를 형제 버튼으로 나눈다 — 버튼 안에 버튼을 넣지 않는다.
           * 높이 21px(여백 포함 24px)와 v23.41 '첫 항목 y≤480' 계약은 그대로다.
           * 다크 테마: 임의색 배경은 `html.dark` 자동 반전이 없어 dark: 짝을 반드시 함께 둔다(교차검증 보강).
           */
          <div
            className="mb-0.5 flex w-full items-center gap-1 rounded-lg border border-[#E5E8EB] bg-[#F7F8FA] pl-2 pr-1 py-[3px] dark:border-white/10 dark:bg-white/5"
            data-testid="guest-first-save-strip"
          >
            <button
              type="button"
              onClick={() => {
                setSaveInfoFromStrip(true);
                setSaveInfoManual(true);
              }}
              className="flex min-w-0 flex-1 items-center gap-1 text-left active:opacity-70"
              aria-label={tr('이 기기에만 있어요 · 백업 받기 안내 열기', 'On this device only — open the backup guide')}
              data-testid="guest-first-save-strip-open"
            >
              <Info size={12} className="shrink-0 text-brand" aria-hidden="true" />
              <span
                className="min-w-0 flex-1 truncate text-[12px] font-bold leading-tight text-ink-soft"
                data-testid="guest-first-save-strip-status"
              >
                {tr('이 기기에만 있어요', 'On this device only')}
              </span>
              <span
                className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-brand-50 px-1.5 py-[1px] text-[12px] font-bold leading-tight text-brand-700 dark:bg-brand/20 dark:text-brand-200"
                data-testid="guest-first-save-strip-action"
              >
                {tr('백업 받기', 'Back up')}
                <ChevronRight size={11} className="shrink-0" aria-hidden="true" />
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setGuestStripClosed(true);
                dismissGuestStrip();
              }}
              className="flex h-[15px] w-[15px] shrink-0 items-center justify-center rounded-full text-ink-faint active:bg-[#E9EDF2] dark:active:bg-white/10"
              aria-label={tr('이 안내 접기(이번 사용 동안)', 'Hide this tip for now')}
              title={tr('이번 사용 동안 접기', 'Hide for now')}
              data-testid="guest-first-save-strip-close"
            >
              <X size={11} />
            </button>
          </div>
        )}
        {/*
         * v23.149 ① — 이 미니 칩이 떠 있는 동안에는 요약 카드의 ⓘ 데이터 안내 토글을 잠시 숨긴다(TimelineTab).
         * 칩의 44px 누름 영역(아래로 18px 확장)이 바로 아래 카드 왼쪽의 24px 토글 윗변과 5px 겹치던 것을,
         * 누름 영역은 그대로 두고 토글만 비켜 준다(안내를 닫으면 토글이 돌아온다).
         * v23.90 ③ — 랜드마크 후속 안내 중에도 '이 기기에만 저장' 상태를 잃지 않게 미니 칩 하나를 남긴다.
         * v23.89 에서 겹침을 줄이려 띠를 통째로 숨겼더니, 정작 첫 장소를 담은 직후(가장 필요한 순간)에
         * 저장 위치 경고가 사라지는 역설이 생겼다(Claude Haiku 5.5). 두 층으로 쌓지 않고 20px 알약 하나만 둔다.
         */}
        {guestStripShown && subTab === 'timeline' && landmarkFollowUp && dayItems.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setSaveInfoFromStrip(true);
              setSaveInfoManual(true);
            }}
            className="relative mb-0 inline-flex min-h-[20px] items-center gap-1 rounded-full bg-[#F2F4F6] px-2 py-[1px] text-[12px] font-semibold leading-tight text-ink-soft after:absolute after:-bottom-[18px] after:-top-[6px] after:left-0 after:right-0 after:content-[''] active:opacity-70 dark:bg-white/10"
            data-testid="guest-device-chip"
            aria-label={tr('이 기기에만 저장돼 있어요 — 저장·백업 안내 열기', 'Saved on this device only — open the save & backup guide')}
            title={tr('이 기기에만 저장돼 있어요 · 눌러서 백업 안내 보기', 'On this device only · tap to see backup guide')}
          >
            <Info size={11} className="shrink-0 text-brand" aria-hidden="true" />
            {tr('이 기기에만 저장', 'This device only')}
          </button>
        )}
        {subTab === 'timeline' && allDays && (
          <OverviewTable
            plan={plan}
            items={items}
            days={days}
            onPick={(d) => {
              setDay(d);
              setAllDays(false);
              setShowMap(true);
            }}
          />
        )}
        {subTab === 'timeline' && !allDays && (
          <TimelineTab
            plan={plan}
            items={dayItems}
            loading={loading}
            showLive={showLive}
            showMap={showMap}
            liveSelf={liveSelf}
            liveOthers={liveOthers}
            canEditOthers={isOwner}
            participants={participants.length > 0 ? participants : [user.name]}
            me={pollVoter}
            voterOptions={dataMode === 'demo' ? (participants.length > 0 ? participants : [user.name]) : undefined}
            onSwitchVoter={dataMode === 'demo' ? setDemoVoter : undefined}
            days={dayCount(plan.start_date, plan.end_date)}
            onEdit={openEdit}
            onDelete={deleteItemWithUndo}
            onAdd={openAdd}
            onAddMemo={openMemoAdd}
            onFillAi={() => setAiFillOpen(true)}
            aiFreeLeft={aiTriesLeft(user.id, Boolean(pro))}
            onFillCourse={() => setCourseFillOpen(true)}
            landmarkSuggestions={landmarkSuggestions}
            onAddLandmark={quickAddLandmark}
            landmarkFollowUp={landmarkFollowUp && landmarkFollowUpReady ? landmarkFollowUp : null}
            miniChipShown={guestStripShown && Boolean(landmarkFollowUp) && dayItems.length > 0}
            onReorder={reorder}
            commentCounts={commentCounts}
            dayNumber={day}
            editing={inlineEditing}
            onToggleEditing={() => setInlineEditing((v) => !v)}
            /* v23.57 ② — 헤더 말풍선이 떠 있는 동안 빈 화면 한 줄을 겹쳐 그리지 않는다. */
            hintOpen={liveHintOpen}
            /* v23.69 ① — 빈 일정 화면 '로그인 없이 바로 시작' 안내 한 줄(게스트일 때) */
            isGuest={user.is_guest}
            budget={plan.budget_krw || 0}
            spent={expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0)}
            onOpenBudget={() => setSubTab('split')}
            actions={actions}
          />
        )}
        {subTab === 'checklist' && (
          <ChecklistTab
            plan={plan}
            onChanged={setPlan}
            forecast={forecast}
            onRetryWeather={retryWeather}
            weatherRetrying={weatherRetrying}
            weatherRetryFailed={weatherRetryFailed}
          />
        )}
        {subTab === 'split' && <SplitTab plan={plan} onPlanChanged={setPlan} onOpenPaywall={openPaywall} />}
      </main>

      {/* 포토북 탭은 없어졌지만, 이미 올린 사진은 읽기 전용으로 열 수 있다(v23.25).
          v23.28: Day 순서로 모으고, 사진을 누르면 원본 비율로 크게 보며, 전체 내려받기(ZIP)를 붙였다. */}
      <Sheet
        open={photoArchiveOpen}
        onClose={() => {
          setPhotoArchiveOpen(false);
          setPhotoView(null);
        }}
        title={tr('지난 사진', 'Past photos')}
        subtitle={
          /* v23.31 — 사진을 새로 올리는 길은 아직 없으므로 '보기·내려받기만' 임을 분명히 하고,
             시작 일정의 예시 사진은 내가 올린 사진으로 오해하지 않게 따로 밝힌다. */
          isStarterPlan(plan)
            ? tr(
                `이 예시 일정에 들어 있는 사진 ${archivePhotos.length}장이에요. 둘러보라고 넣어 둔 예시라, 사진 올리기·관리는 다음 업데이트에서 열려요.`,
                `${archivePhotos.length} sample photos came with this example plan. Uploading and managing photos arrives in a later update.`,
              )
            : tr(
                `이 일정에 올린 사진 ${archivePhotos.length}장이에요. 지금은 보기와 내려받기만 할 수 있어요.`,
                `${archivePhotos.length} photos saved to this plan. You can view and download them here.`,
              )
        }
        size="tall"
      >
        {archivePhotos.length > 0 && (
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-ink-soft">
              {tr('Day 순서로 모았어요', 'Grouped by day')}
              {isStarterPlan(plan) && (
                <span className="ml-1.5 rounded-full bg-[#F2F4F6] px-1.5 py-0.5 text-[9.5px] font-bold text-ink-soft" data-testid="photo-archive-example">
                  {tr('예시 사진', 'Sample')}
                </span>
              )}
            </span>
            <button
              type="button"
              onClick={() => downloadAlbumZip(plan, archivePhotos)}
              className="flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#DCE7F7] bg-[#F4F9FF] px-3 text-[12px] font-bold text-brand active:bg-[#E8F1FF]"
              data-testid="photo-archive-zip"
            >
              <Download size={14} />
              {tr('전체 내려받기', 'Download all')}
            </button>
          </div>
        )}
        <div className="grid grid-cols-2 gap-2 pb-4" data-testid="photo-archive-grid">
          {archivePhotos.map((photo, idx) => (
            <figure key={photo.id} className="flex flex-col overflow-hidden rounded-2xl border border-[#EEF1F5] bg-white">
              <button
                type="button"
                onClick={() => setPhotoView(idx)}
                className="relative block w-full active:opacity-90"
                data-testid="photo-archive-open"
                aria-label={tr(`${photo.caption || photo.place_name} 크게 보기`, `View ${photo.caption || photo.place_name} larger`)}
              >
                <img src={photo.data_url} alt={photo.caption || photo.place_name} className="h-32 w-full object-cover" loading="lazy" />
                <span className="absolute bottom-1.5 right-1.5 rounded-full bg-black/45 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {tr('크게', 'View')}
                </span>
              </button>
              <figcaption className="flex flex-1 flex-col p-2">
                <p className="line-clamp-2 min-h-[30px] text-[11.5px] font-semibold leading-snug text-ink">{photo.caption || photo.place_name}</p>
                <p className="mt-0.5 text-[10px] text-ink-faint">
                  Day {photo.day_index} · {photo.uploader}
                </p>
                <a
                  href={photo.data_url}
                  download={`${photo.place_name || 'photo'}-${photo.id.slice(0, 6)}.jpg`}
                  className="mt-auto flex min-h-[32px] w-full items-center justify-center gap-1 rounded-full bg-[#F7F8FA] text-[11px] font-bold text-ink-soft active:bg-[#EEF1F5]"
                  data-testid="photo-archive-download"
                >
                  <Download size={12} />
                  {tr('내려받기', 'Download')}
                </a>
              </figcaption>
            </figure>
          ))}
        </div>
      </Sheet>

      {/* 사진 크게 보기 — 보관함 위에 덮어 원본 비율로 보여 준다(v23.28). */}
      {photoView != null && archivePhotos[photoView] && (
        <div
          className="fixed inset-0 z-[950] flex flex-col bg-[#0B1220]"
          role="dialog"
          aria-modal="true"
          aria-label={tr('사진 크게 보기', 'Photo viewer')}
          data-testid="photo-lightbox"
        >
          <div className="safe-top flex items-center justify-between px-2 py-2">
            <div className="pl-2">
              <span className="text-[12px] font-bold text-white/80" data-testid="photo-lightbox-count">
                {photoView + 1} / {archivePhotos.length}
              </span>
              {archivePhotos.length > 1 && (
                <p className="text-[10px] font-semibold leading-tight text-white/45" data-testid="photo-lightbox-hint">
                  {tr('옆으로 밀어 넘기기', 'Swipe to browse')}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setPhotoView(null)}
              className="flex h-11 w-11 items-center justify-center rounded-full text-white active:bg-white/10"
              aria-label={tr('닫기', 'Close')}
              data-testid="photo-lightbox-close"
            >
              <X size={22} />
            </button>
          </div>
          <div
            className="relative flex min-h-0 flex-1 touch-pan-y items-center justify-center px-2"
            onClick={onLightboxBackdropClick}
            onTouchStart={onLightboxTouchStart}
            onTouchEnd={onLightboxTouchEnd}
            data-testid="photo-lightbox-stage"
          >
            <img
              src={archivePhotos[photoView].data_url}
              alt={archivePhotos[photoView].caption || archivePhotos[photoView].place_name}
              className="max-h-full max-w-full object-contain"
              onClick={(event) => event.stopPropagation()}
              data-testid="photo-lightbox-img"
            />
            {archivePhotos.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    setPhotoView((photoView - 1 + archivePhotos.length) % archivePhotos.length);
                  }}
                  className="absolute left-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 text-white active:bg-black/55"
                  aria-label={tr('이전 사진', 'Previous photo')}
                  data-testid="photo-lightbox-prev"
                >
                  <ChevronLeft size={22} />
                </button>
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    setPhotoView((photoView + 1) % archivePhotos.length);
                  }}
                  className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 text-white active:bg-black/55"
                  aria-label={tr('다음 사진', 'Next photo')}
                  data-testid="photo-lightbox-next"
                >
                  <ChevronRight size={22} />
                </button>
              </>
            )}
          </div>
          <div className="px-4 pb-[calc(env(safe-area-inset-bottom,0px)+12px)] pt-2 text-white">
            <p className="line-clamp-3 text-[13px] font-semibold leading-snug" data-testid="photo-lightbox-caption">
              {archivePhotos[photoView].caption || archivePhotos[photoView].place_name}
            </p>
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <span className="min-w-0 truncate text-[11px] text-white/60">
                Day {archivePhotos[photoView].day_index} · {archivePhotos[photoView].place_name} · {archivePhotos[photoView].uploader}
              </span>
              <a
                href={archivePhotos[photoView].data_url}
                download={`${archivePhotos[photoView].place_name || 'photo'}-${archivePhotos[photoView].id.slice(0, 6)}.jpg`}
                className="flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full bg-white/15 px-3.5 text-[12px] font-bold text-white active:bg-white/25"
                data-testid="photo-lightbox-download"
              >
                <Download size={14} />
                {tr('내려받기', 'Download')}
              </a>
            </div>
          </div>
        </div>
      )}

      {/* 지도 조작(z-500)·지도 크기 핸들(z-600)보다 위, 시트(z-900)보다 아래 — 지도 카드가 하단에 걸려도 탭이 눌린다(v23.13). */}
      <nav className="fixed inset-x-0 bottom-0 z-[700] flex justify-center">
        <div className="safe-bottom w-full max-w-[480px] border-t border-[#EEF1F5] bg-white/95 px-2 pt-1.5 backdrop-blur-md">
          <div className="flex">
            {SUB_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = subTab === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => setSubTab(tab.value)}
                  data-testid={`plan-subtab-${tab.value}`}
                  className={`flex flex-1 flex-col items-center gap-0.5 rounded-lg py-1.5 text-[10.5px] font-bold transition-colors ${
                    active ? 'text-brand' : 'text-tab-idle'
                  }`}
                >
                  <Icon size={20} strokeWidth={active ? 2.4 : 1.8} />
                  {t(tab.labelKey)}
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      <GroupBoardSheet
        open={groupOpen}
        onClose={() => setGroupOpen(false)}
        plan={plan}
        people={rosterPeople}
        myUserId={user.id}
        isStaff={isStaff}
        isOwner={isOwner}
        notices={notices}
        checks={noticeChecks}
        onCycleStatus={(person) => {
          const live = livePeople.find((row) => row.key === person.key);
          if (live) cycleLive(live);
        }}
        onSetTag={setMemberTag}
        onSetRole={setMemberRole}
        onKick={kickMember}
        onPostNotice={postNotice}
        onDeleteNotice={removeNotice}
        onToggleCheck={toggleNoticeCheck}
      />

      <DestinationPickerSheet
        open={destPickerOpen}
        plan={plan}
        itemCostCount={items.filter((item) => Number(item.cost) > 0).length}
        expenseCount={expenses.length}
        onClose={() => setDestPickerOpen(false)}
        onSaved={(updated) => setPlan(updated)}
      />

      <PlaceSheet
        open={placeOpen}
        onClose={() => setPlaceOpen(false)}
        planId={plan.id}
        plan={plan}
        planItems={items}
        dayIndex={day}
        item={editingItem}
        defaultTime={defaultTime}
        overseas={destinationOverseas(plan.destination)}
        destination={plan.destination}
        onSaved={async () => {
          await load();
        }}
      />

      <AiPlanModal
        open={aiFillOpen}
        targetPlan={plan}
        existingItems={items}
        onClose={() => setAiFillOpen(false)}
        onSaved={async () => {
          setAiFillOpen(false);
          await load();
        }}
      />

      <CourseFillSheet
        open={courseFillOpen}
        onClose={() => setCourseFillOpen(false)}
        plan={plan}
        days={days}
        onFilled={() => void load()}
      />

      <ItemCommentSheet
        open={Boolean(commentItem)}
        onClose={() => setCommentItem(null)}
        itemId={commentItem?.id ?? ''}
        itemTitle={commentItem?.title ?? ''}
        currentUserId={user.id}
        onCountChange={handleCommentCount}
      />

      <MemoSheet
        open={memoOpen}
        onClose={() => setMemoOpen(false)}
        planId={plan.id}
        plan={plan}
        dayIndex={day}
        days={days}
        item={memoEditing}
        onSaved={async () => {
          await load();
        }}
        onOpenMapPin={() => setMapPickerOpen(true)}
      />

      <BulkReorderSheet
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        plan={plan}
        items={items}
        day={day}
        onReorderDay={applyDayOrder}
        onMoveItems={moveItems}
        onDeleteItems={deleteItems}
        onSwapDays={swapDays}
      />

      <FlightSheet
        open={flightOpen}
        plan={plan}
        onClose={() => setFlightOpen(false)}
        onSaved={async (flights) => {
          await saveFlights(flights);
        }}
      />

      <PinnedSheet
        open={pinnedOpen}
        plan={plan}
        onClose={() => setPinnedOpen(false)}
        onSaved={async (next) => {
          await patchPlan({ pinned_info: next });
        }}
      />

      <PollSheet
        open={pollEditorOpen}
        onClose={() => setPollEditorOpen(false)}
        onSaved={async (poll) => {
          await patchPlan({ polls: [...(plan.polls ?? []), poll] });
        }}
      />

      <MapPickerSheet
        open={mapPickerOpen}
        mode="plan"
        plan={plan}
        planItems={items}
        dayIndex={day}
        defaultTime={defaultTime}
        onClose={() => setMapPickerOpen(false)}
        onSaved={async ({ day: savedDay }) => {
          await load();
          setDay(savedDay);
        }}
      />

      <ItemMapSheet
        open={Boolean(itemMapItem)}
        item={itemMapItem}
        destination={plan.destination}
        onClose={() => setItemMapItem(null)}
      />

      {/* 타임라인 카드 '길 찾기' — 국내 장소의 지도 앱 선택 */}
      <DirectionsSheet open={Boolean(directionTarget)} target={directionTarget} onClose={() => setDirectionTarget(null)} />

      <PlanBSheet open={Boolean(planBItem)} plan={plan} item={planBItem} onClose={() => setPlanBItem(null)} onPick={replaceWithPlanB} />

      <VoucherSheet open={Boolean(voucherItem)} item={voucherItem} onClose={() => setVoucherItem(null)} onSaved={saveVoucher} />

      <VoucherWalletSheet
        open={walletOpen}
        items={items}
        onClose={() => setWalletOpen(false)}
        onOpen={(item) => {
          setWalletOpen(false);
          setVoucherItem(item);
        }}
        onToggleUsed={(item) => {
          void patchItem(item, { voucher: item.voucher ? { ...item.voucher, used: !item.voucher.used } : null });
        }}
        onCopy={(text) => void copyValue(text)}
      />

      <PrintSummarySheet open={printOpen} onClose={() => setPrintOpen(false)} plan={plan} items={items} totalSpent={spent} />

      {/* 처음 쓰는 사람을 위한 3단계 가이드 — 한 번 닫으면 다시 안 뜨고 ? 로 열 수 있다 */}
      <SuperappTour
        open={tourOpen}
        steps={tourSteps()}
        onClose={() => {
          setTourOpen(false);
          markTourDone(plan.id);
        }}
      />

      <OfflinePackSheet
        open={offlineSheetOpen}
        onClose={() => setOfflineSheetOpen(false)}
        plan={plan}
        items={items}
        expenses={expenses}
        members={members}
        pro={pro}
        savedPack={savedPack}
        userId={user.id}
        onSaved={(pack) => setSavedPack(pack)}
        onOpenPack={() => {
          setOfflineSheetOpen(false);
          if (savedPack) setPackView({ pack: savedPack, preview: false });
        }}
        onPreview={(pack) => {
          setOfflineSheetOpen(false);
          setPackView({ pack, preview: true });
        }}
        onUpgrade={() => openPaywall('팀 패스로 오프라인 팩을 저장하세요')}
      />

      <ProModal open={paywallOpen} onClose={() => setPaywallOpen(false)} headline={paywallHeadline} />

      <Modal open={publishOpen} onClose={() => setPublishOpen(false)} label={tr('공개 발행 미리보기', 'Preview public course')}>
        <h2 className="text-[17px] font-bold text-ink">{tr('공개 발행 미리보기', 'Preview public course')}</h2>
        <p className="mt-1 text-[12px] leading-relaxed text-ink-mute">
          {tr(
            '누구나 퍼갈 수 있는 코스로 올라가요. 아래 정보만 공개되고, 민감정보는 자동으로 빠져요.',
            'This goes out as a course anyone can copy. Only the details below are shown; sensitive details are left out automatically.',
          )}
        </p>
        <div className="mt-3 space-y-2">
          <div className="rounded-xl bg-[#E8F7EF] p-3">
            <p className="text-[11.5px] font-extrabold text-[#0B6E3B]">{tr('공개되는 정보', 'Shown publicly')}</p>
            <p className="mt-1 text-[11px] leading-relaxed text-[#0F6B3C]">
              {tr(
                `일정 제목·날짜·지역 · 장소 ${items.length}곳(이름·시간·카테고리·주소·메모·예상 비용) · 태그`,
                `Plan title, dates and area · ${items.length} places (name, time, category, address, note, estimated cost) · tags`,
              )}
            </p>
          </div>
          <div className="rounded-xl bg-[#FFF1F2] p-3">
            <p className="text-[11.5px] font-extrabold text-[#B92F2F]">{tr('자동으로 빠지는 정보', 'Left out automatically')}</p>
            <p className="mt-1 text-[11px] leading-relaxed text-[#A32C2C]">
              {tr(
                `숙소 비밀번호 등 공용 정보 ${(plan.pinned_info ?? []).length}개 · 바우처 ${items.filter((i) => i.voucher).length}건 · 투표 ${(plan.polls ?? []).length}개 · 포토북 ${(plan.photos ?? []).length}장 · 정산 금액`,
                `${(plan.pinned_info ?? []).length} pinned details (lodging passwords etc.) · ${items.filter((i) => i.voucher).length} vouchers · ${(plan.polls ?? []).length} polls · ${(plan.photos ?? []).length} photos · settlement amounts`,
              )}
            </p>
          </div>
          <p className="text-[10.5px] leading-relaxed text-ink-faint">
            {tr(
              '일정 제목과 장소 메모에 개인적인 내용(집 주소·연락처 등)이 없는지 확인해 주세요. 발행은 내 마이페이지에서 다시 내릴 수 있어요.',
              'Check that the title and place notes hold nothing personal (home address, phone number). You can unpublish from My page.',
            )}
          </p>
        </div>
        <div className="mt-4 flex gap-2">
          <button type="button" className="btn-ghost flex-1" onClick={() => setPublishOpen(false)}>
            {tr('취소', 'Cancel')}
          </button>
          <button
            type="button"
            className="btn-primary flex-1 py-3 text-[13px]"
            data-testid="publish-confirm"
            onClick={async () => {
              try {
                await db.publishTemplate(plan.id);
                await load();
                setPublishOpen(false);
                toast.show(tr('민감정보를 빼고 공개 코스로 발행했어요.', 'Published as a public course without sensitive details.'), 'success');
              } catch (error) {
                toast.show(error instanceof Error ? error.message : tr('발행하지 못했어요.', "Couldn't publish it."), 'error');
              }
            }}
          >
            {tr('공개 발행', 'Publish')}
          </button>
        </div>
      </Modal>

      {/* v23.49 ② — 게스트 저장·백업 자동 1회 안내(장소 3곳 직후·공유 직전) — 닫으면 공유 시트가 이어진다. */}
      <GuestSaveSheet
        open={saveNudge !== null || saveInfoManual}
        reason={saveNudge ?? (saveInfoFromStrip ? 'strip' : undefined)}
        user={user}
        onClose={() => {
          setSaveInfoManual(false);
          setSaveInfoFromStrip(false);
          closeSaveNudge();
        }}
      />

      <Sheet
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        title={tr('일정 공유', 'Share this plan')}
        subtitle={tr(
          /* v23.106 ③ — 공유 시트 상단 설명 한 줄 축소: 36자 → 27자, 390px에서 1줄로 '링크로 초대' 버튼이 더 빨리 보인다. */
          '링크를 아는 사람은 일정을 보고 좋아요를 남겨요.',
          'Anyone with the link can view the plan and like places.',
        )}
      >
        <div className="space-y-3 pb-2">
          {dataMode === 'demo' && (
            <p className="rounded-xl bg-[#FFF9EC] p-2.5 text-[10px] leading-relaxed text-[#7A5A12]" data-testid="share-demo-note">
              {tr(
                '링크에는 일정이 함께 담겨 다른 폰에서도 바로 열려요. 좋아요·약속 라이브 실시간 반영은 지금은 같은 기기에서만 되고, 정식 출시 후 서버 연결로 다른 폰에서도 자동 반영됩니다.',
                'The plan travels inside the link, so it opens on another phone right away. Likes and live status stay on this device for now and sync across phones once the server launches.',
              )}
            </p>
          )}
          {!plan.is_public && (
            <div
              className="flex items-start gap-2 rounded-xl border border-[#F5DFA8] bg-[#FFF9EC] p-2.5 text-[11px] font-semibold leading-relaxed text-[#7A5A12]"
              data-testid="share-link-off-banner"
            >
              <AlertTriangle size={14} className="mt-0.5 shrink-0" />
              <span className="min-w-0 flex-1">
                {tr('공유 링크가 꺼져 있어 받은 사람이 일정을 열 수 없어요.', 'The share link is off, so others cannot open this plan.')}
              </span>
              <button
                type="button"
                onClick={() => void enableShareLink()}
                className="shrink-0 rounded-lg bg-[#7A5A12] px-2 py-1 text-[10.5px] font-bold text-white"
                data-testid="share-link-on"
              >
                {tr('링크 켜기', 'Turn on')}
              </button>
            </div>
          )}
          {/*
           * v23.42 ② — 가장 많이 쓰는 '링크로 초대(카톡)'를 **첫 블록**으로 올렸다.
           * 웹에서는 링크 초대가 대부분인데 닉네임 검색창이 맨 위를 차지해 한 단계 아래에 있었다(외부 평가).
           * 경고(데모·링크 꺼짐)는 그대로 맨 위에 둔다 — 먼저 읽어야 하는 안내다.
           */}
          <div className="rounded-2xl border border-brand-100 bg-brand-50/40 p-3" data-testid="share-link-panel">
            <p className="text-[12.5px] font-extrabold text-ink">{tr('링크로 초대', 'Invite with a link')}</p>
            <p className="mt-0.5 text-[10.5px] leading-relaxed text-ink-mute">
              {/* v23.106 ③ — 공유 시트 설명 한 줄 축소(2줄 → 1줄): 같은 뜻을 짧게 담아 버튼이 첫 화면에 더 빨리 들어온다.
                  (Gemini 교차검증 [하] 반영 — 조건 '추가하려면'을 살려 인과가 자연스럽게 읽히게 한다.) */}
              {tr(
                '링크로 바로 보고, 함께 장소를 추가하려면 닉네임으로 참여해요.',
                'Opens right away — to add places together, join with a nickname.',
              )}
            </p>
            <button
              type="button"
              onClick={() => void nativeShare()}
              disabled={!plan.is_public}
              className="mt-2 flex w-full items-center justify-center gap-1 rounded-xl bg-brand py-2.5 text-[11.5px] font-bold text-white disabled:cursor-not-allowed disabled:bg-[#C7CDD4]"
              data-testid="share-native"
            >
              <Share2 size={12} /> {tr('카톡·문자로 링크 보내기', 'Send the link (KakaoTalk · SMS)')}
            </button>
            {/* v23.42 ③ — 저장·백업 신뢰를 공유 시트에도 한 줄(마이에만 있던 안내를 넓힘)
                v23.50 ③ — 같은 줄은 그대로 두고, 게스트에게는 그 **바로 아래에 누를 수 있는 재진입점**을 붙인다.
                v23.99 ⑤ — 게스트가 공유하는 시점에 백업·복원 안내를 한 번 더, 지금 백업 상태와 함께 보여 준다.
                v23.100 ② — 바로 위 파란 방패 줄('일정은 자동 저장돼요 · …')과 같은 내용을 두 번 말해 중복이라는 지적
                (Gemini Pro 10-share-guest-transfer) → 게스트에게는 노란 안내 상자 하나만 두고, 그 안에 자동 저장·
                백업·복원 흐름을 한 문장으로 합친다. 계정 사용자에게만 회색 자동 저장 줄을 그대로 남긴다. */}
            {user.is_guest ? (
              <div
                className="mt-1.5 flex items-center justify-between gap-2 rounded-xl bg-[#FFF9EC] px-2 py-1.5 ring-1 ring-[#F3D9A4]"
                data-testid="share-guest-transfer"
              >
                <p
                  className="flex min-w-0 flex-1 items-start gap-1 text-[12px] font-semibold leading-snug text-[#7A5A12]"
                  data-testid="share-store-note"
                >
                  <ShieldCheck size={12} className="mt-[2px] shrink-0 text-[#7A5200]" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    {guestBackupAt
                      ? tr('1 백업 파일 저장됨 · 로그인 뒤 마이 › ‘백업 파일에서 복원’으로 옮겨요', '1 backup file saved · sign in, then restore from My page')
                      : tr('이 기기에만 자동 저장돼요 · Google 연결하면 그대로 이어져요', 'Saved on this device only · connect Google to keep it as is')}
                  </span>
                </p>
                <button
                  type="button"
                  onClick={() => setSaveInfoManual(true)}
                  className="inline-flex min-h-[32px] shrink-0 items-center gap-0.5 rounded-full bg-white px-2.5 text-[12px] font-bold text-brand ring-1 ring-brand-200 active:bg-brand-50"
                  data-testid="share-store-reopen"
                >
                  {tr('백업·복원 안내', 'Backup & restore')}
                  <ChevronRight size={12} aria-hidden="true" />
                </button>
              </div>
            ) : (
              <p className="mt-1.5 flex items-start gap-1 text-[12px] leading-relaxed text-ink-soft" data-testid="share-store-note">
                <ShieldCheck size={12} className="mt-[2px] shrink-0 text-brand" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  {tr(
                    '일정은 자동 저장돼요 · 기기를 바꾸려면 마이페이지에서 백업을 저장하고, 로그인 뒤 복원해요.',
                    'The plan saves automatically · to switch devices, save a backup in My page, then sign in and restore it.',
                  )}
                </span>
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-[#DCE9FF] bg-white p-3" data-testid="share-handle-invite">
            <p className="flex items-center gap-1 text-[12.5px] font-extrabold text-ink">
              <AtSign size={13} className="text-brand" /> {tr('닉네임·아이디로 바로 초대', 'Invite by nickname or handle')}
            </p>
            <p className="mt-0.5 text-[10.5px] leading-relaxed text-ink-mute">
              {plan.is_public
                ? tr(
                    '일행의 닉네임이나 @아이디를 찾아 초대하면, 상대가 수락할 때 이름을 다시 적지 않고 자동으로 명단에 들어와요.',
                    'Find their nickname or @handle and invite them — they join the roster automatically when they accept.',
                  )
                : tr('공유 링크를 켜면 닉네임·아이디로도 초대할 수 있어요.', 'Turn the share link on to invite by nickname or handle.')}
            </p>
            <div className="relative mt-2">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint" />
              <input
                className="input py-2.5 pl-8 text-[14px]"
                placeholder={tr('닉네임 또는 @아이디', 'Nickname or @handle')}
                value={inviteQuery}
                onChange={(e) => setInviteQuery(e.target.value)}
                disabled={!plan.is_public}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                aria-label={tr('닉네임 또는 @아이디로 일행 찾기', 'Find someone by nickname or @handle')}
                data-testid="invite-search"
              />
              {inviteSearching && (
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-faint">
                  <Loader2 size={14} className="animate-spin motion-reduce:animate-none" />
                </span>
              )}
            </div>

            {inviteQuery.trim().replace(/^@+/, '').length === 1 && (
              <p className="mt-1.5 text-[10.5px] text-ink-faint">{tr('두 글자 이상 적어 주세요.', 'Type at least 2 characters.')}</p>
            )}

            {inviteHits.length > 0 && (
              <div className="mt-1.5 space-y-1" data-testid="invite-results">
                {inviteHits.map((hit) => {
                  const state = hit.relation_status;
                  const disabled = state !== 'available' || invitingHandle === hit.handle;
                  return (
                    <div key={hit.id} className="flex items-center gap-2 rounded-xl bg-[#F7F8FA] px-2.5 py-2" data-testid={`invite-hit-${hit.handle}`}>
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-[11px] font-extrabold text-brand">
                        {hit.name.slice(0, 1)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12px] font-bold text-ink">
                          {hit.name}{' '}
                          <span className="font-semibold text-ink-mute" data-testid={`invite-hit-handle-${hit.handle}`}>
                            (@{hit.handle})
                          </span>
                        </p>
                        <p className="truncate text-[10px] font-semibold text-ink-faint">
                          {state === 'self'
                            ? tr('내 계정', 'My account')
                            : state === 'member'
                              ? tr('이미 참여 중', 'Already in this plan')
                              : state === 'invited'
                                ? tr('초대 보냄 · 수락 대기', 'Invited · waiting')
                                : tr('닉네임이 같아도 @아이디로 구분해요', 'Same nicknames are told apart by @handle')}
                        </p>
                      </div>
                      {state === 'available' ? (
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() => void inviteByHandle(hit)}
                          className="shrink-0 rounded-lg bg-brand px-2.5 py-1.5 text-[11px] font-bold text-white disabled:opacity-50"
                          data-testid={`invite-send-${hit.handle}`}
                        >
                          {invitingHandle === hit.handle ? <Loader2 size={12} className="animate-spin motion-reduce:animate-none" /> : tr('초대', 'Invite')}
                        </button>
                      ) : (
                        <span
                          className={`shrink-0 rounded-full px-2 py-1 text-[9.5px] font-bold ${
                            state === 'self'
                              ? 'bg-[#F2F4F6] text-ink-mute'
                              : state === 'member'
                                ? 'bg-[#E8F7EF] text-[#0B6E3B]'
                                : 'bg-[#FFF4E5] text-[#7A5200]'
                          }`}
                        >
                          {state === 'self' ? tr('나', 'Me') : state === 'member' ? tr('참여 중', 'Member') : tr('초대됨', 'Invited')}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {inviteQuery.trim().replace(/^@+/, '').length >= 2 && !inviteSearching && inviteHits.length === 0 && (
              <div className="mt-1.5 rounded-xl bg-white/70 px-2.5 py-2" data-testid="invite-empty">
                <p className="text-[10.5px] leading-relaxed text-ink-faint">
                  {tr(
                    '찾는 사람이 없어요. 닉네임이나 @아이디를 확인해 주세요.',
                    'No one found. Check the nickname or @handle.',
                  )}
                </p>
                <p className="mt-0.5 text-[10.5px] leading-relaxed text-ink-mute">
                  {tr('아직 가입하지 않은 친구라면 링크로 보내면 돼요.', "If they're not on MoaPlan yet, just send the link.")}
                </p>
                <button
                  type="button"
                  onClick={() => void nativeShare()}
                  className="mt-1.5 flex w-full items-center justify-center gap-1 rounded-lg bg-brand py-2 text-[11px] font-bold text-white"
                  data-testid="invite-empty-share"
                >
                  <Share2 size={11} /> {tr('링크로 초대하기', 'Invite with a link')}
                </button>
              </div>
            )}

            {pendingInvites.length > 0 && (
              <div className="mt-2 space-y-1" data-testid="pending-invites">
                <p className="text-[10.5px] font-bold text-ink-soft">{tr('수락을 기다리는 초대', 'Waiting for a reply')}</p>
                {pendingInvites.map((invite) => (
                  <div key={invite.id} className="flex items-center gap-1.5 rounded-lg bg-[#FFF9EC] px-2 py-1.5">
                    <span className="min-w-0 flex-1 truncate text-[11px] font-semibold text-ink">
                      {invite.name}
                      {invite.handle ? <span className="ml-1 text-[10px] font-normal text-ink-faint">@{invite.handle}</span> : null}
                    </span>
                    <span className="shrink-0 rounded-full bg-white px-1.5 py-0.5 text-[9px] font-bold text-[#7A5200]">{tr('대기', 'Pending')}</span>
                    <button
                      type="button"
                      onClick={() => void cancelPendingInvite(invite.id)}
                      className="shrink-0 rounded p-0.5 text-ink-faint"
                      aria-label={tr('초대 취소', 'Cancel invite')}
                    >
                      <X size={11} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 rounded-xl bg-[#F7F8FA] p-2 pl-3">
            <Globe2 size={15} className="shrink-0 text-brand" />
            <span className="min-w-0 flex-1 truncate text-[12px] text-ink-soft" data-testid="share-link-text" title={shareLink || shareUrl(plan.share_slug)}>
              {shareLink || shareUrl(plan.share_slug)}
            </span>
            <button
              type="button"
              onClick={copyLink}
              disabled={!plan.is_public}
              className="flex shrink-0 items-center gap-1 rounded-lg bg-brand px-2.5 py-2 text-[11.5px] font-bold text-white disabled:cursor-not-allowed disabled:bg-[#C7CDD4]"
              data-testid="share-copy"
            >
              <Copy size={12} /> {tr('복사', 'Copy')}
            </button>
          </div>
          {plan.is_public && shareLink.length > 900 && (
            <p className="-mt-1 px-1 text-[10.5px] leading-relaxed text-[#7A5A12]" data-testid="share-link-long-hint">
              {tr(
                '장소가 많아 링크가 길어요 — 화면에는 일부만 보이고, 복사하면 전체 링크가 복사돼요. 링크에 다 담기지 못한 장소는 받는 화면에 안내돼요.',
                'This plan has many places, so the link is long — only part shows here, and Copy copies the full link. The receiving screen notes any places that did not fit.',
              )}
            </p>
          )}

          <div className="rounded-2xl border border-[#E5E8EB] bg-white p-3" data-testid="summary-panel">
            <p className="flex items-center gap-1 text-[12.5px] font-extrabold text-ink">
              <ClipboardList size={13} className="text-[#0B6E3B]" /> {tr('카톡용 일정 요약 복사', 'Copy a KakaoTalk summary')}
            </p>
            <p className="mt-0.5 text-[10.5px] leading-relaxed text-ink-mute">
              {tr(
                '가족 단톡방에 그대로 붙여넣을 수 있게 날짜·시간 순서로 정리한 글이에요. 예약번호·숙소 비밀번호 같은 민감정보는 빼고 담아요.',
                'A tidy day-by-day text for a group chat. Booking numbers and lodging passwords are left out.',
              )}
            </p>
            {/*
              v23.100 ② — v23.99 라이브 캡처에서 max-h 180px 안쪽 마지막 줄이 상자 경계에 반쯤 잘려
              녹색 버튼에 가린 것처럼 보였다(Gemini Pro). 안쪽 스크롤을 걷어내고 기본은 7줄 말줄임(…으로 끝나
              줄이 반쯤 잘리지 않음), '요약 전체 보기'로 펼치면 상자 아래 여백과 함께 전체가 보인다.
            */}
            <pre
              id="summary-preview"
              className="mt-2 whitespace-pre-wrap break-words rounded-xl bg-[#F7F8FA] p-2.5 pb-3.5 text-[12.5px] leading-relaxed text-ink-soft"
              data-testid="summary-preview"
              data-expanded={summaryExpanded ? '1' : '0'}
            >
              {summaryExpanded ? summaryText : summaryPreview}
            </pre>
            {summaryText.trim().length > 110 && (
              <button
                type="button"
                onClick={() => setSummaryExpanded((v) => !v)}
                aria-expanded={summaryExpanded}
                aria-controls="summary-preview"
                className="mt-1 flex min-h-[32px] w-full items-center justify-center gap-1 rounded-lg text-[12px] font-bold text-brand active:bg-brand-50"
                data-testid="summary-toggle"
              >
                {summaryExpanded ? tr('요약 접기', 'Collapse summary') : tr('요약 전체 보기', 'Show full summary')}
                <ChevronDown
                  size={13}
                  className={`transition-transform ${summaryExpanded ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>
            )}
            <button
              type="button"
              onClick={() => void copySummary()}
              className="mt-2 flex w-full items-center justify-center gap-1 rounded-xl bg-[#0B6E3B] py-2.5 text-[12px] font-bold text-white active:bg-[#0C6E3C]"
              data-testid="summary-copy"
            >
              <Copy size={12} /> {tr('카톡용 일정 요약 복사', 'Copy the summary text')}
            </button>
          </div>

          {isOwner && (
            <div className="rounded-2xl border border-[#EEF1F5] p-3" data-testid="share-owner-controls">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[12.5px] font-extrabold text-ink">{t('plan.membersTitle')}</p>
                  <p className="mt-0.5 text-[10.5px] leading-relaxed text-ink-mute">
                    {tr(
                      '링크를 다시 만들면 예전 링크는 바로 막혀요. 내보낸 사람은 이 일정에서 빠져요.',
                      'Making a new link blocks the old one right away. People you sent it out of the plan.',
                    )}
                  </p>
                </div>
                {!rotateConfirm && (
                  <button
                    type="button"
                    onClick={() => setRotateConfirm(true)}
                    className="shrink-0 rounded-xl border border-brand-200 bg-brand-50 px-2.5 py-2 text-[11px] font-bold text-brand"
                    data-testid="share-rotate-link"
                  >
                    {t('plan.rotateLink')}
                  </button>
                )}
              </div>
              {rotateConfirm && (
                <div
                  className="mt-2 rounded-xl border border-[#F3DFB8] bg-[#FFF8EC] p-2.5"
                  role="alertdialog"
                  aria-label={tr('초대 링크 다시 만들기 확인', 'Reset the invite link?')}
                  data-testid="share-rotate-confirm"
                >
                  <p className="text-[11.5px] font-bold leading-relaxed text-[#8A5A12]">
                    {tr(
                      '지금 보낸 링크는 바로 열리지 않아요. 계속할까요?',
                      'The link you already shared will stop working right away. Continue?',
                    )}
                  </p>
                  <p className="mt-0.5 text-[10.5px] leading-relaxed text-[#8A5A12]/85">
                    {tr(
                      '새 링크를 다시 복사해 일행에게 보내야 해요.',
                      'You will need to copy the new link and send it again.',
                    )}
                  </p>
                  <div className="mt-2 flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setRotateConfirm(false)}
                      className="flex-1 rounded-lg bg-white py-2 text-[11.5px] font-bold text-ink-soft"
                      data-testid="share-rotate-cancel"
                    >
                      {tr('그만두기', 'Cancel')}
                    </button>
                    <button
                      type="button"
                      onClick={() => void rotateLink()}
                      className="flex-1 rounded-lg bg-[#B4791C] py-2 text-[11.5px] font-bold text-white"
                      data-testid="share-rotate-do"
                    >
                      {tr('새 링크 만들기', 'Make a new link')}
                    </button>
                  </div>
                </div>
              )}
              <div className="mt-2 space-y-1">
                {liveOthers.map((person) => (
                  <div key={person.key} className="flex items-center gap-1.5 rounded-lg bg-[#F7F8FA] px-2 py-1.5">
                    <span className="min-w-0 flex-1 truncate text-[11.5px] font-semibold text-ink">
                      {person.name}
                      {!person.guest && !members.some((m) => m.name === person.name && m.user_id) && (
                        <span className="ml-1 text-[10px] font-normal text-ink-faint">{tr('· 초대만 보냄', '· invited, not joined')}</span>
                      )}
                    </span>
                    <span className="chip border-[#E5E8EB] bg-white text-[9.5px] text-ink-soft">{person.status}</span>
                    <button
                      type="button"
                      onClick={() => {
                        const member = members.find((m) => m.name === person.name && m.user_id);
                        if (member?.user_id) void kickMember(member.user_id, person.name);
                        else if (person.guest) void removeGuest(person.guest.id);
                      }}
                      className="relative -my-1 flex min-h-[32px] shrink-0 items-center rounded px-1.5 py-1.5 text-[10px] font-bold text-[#B92F2F] after:absolute after:-inset-y-[6px] after:content-[''] active:bg-[#FFF1F2]"
                      aria-label={`${person.name} ${t('plan.removeMember')}`}
                      data-testid="share-remove-member"
                    >
                      {t('plan.removeMember')}
                    </button>
                  </div>
                ))}
                {liveOthers.length === 0 && (
                  <p className="py-1 text-[11px] text-ink-faint">{tr('아직 함께하는 사람이 없어요. 위 링크를 보내 보세요.', 'Nobody has joined yet. Send the link above.')}</p>
                )}
              </div>
            </div>
          )}

          <button
            type="button"
            className="btn-ghost w-full"
            onClick={() => {
              setShareOpen(false);
              navigate(`/s/${plan.share_slug}`);
            }}
          >
            {tr('공유 페이지 미리 보기', 'Preview the shared page')}
          </button>

          {isOwner && (
            <div className="overflow-hidden rounded-xl border border-[#EEF1F5]" data-testid="share-public-scope">
              <button
                type="button"
                onClick={() => setShareScopeOpen((v) => !v)}
                className="flex w-full items-center gap-2 px-3 py-2.5 text-left active:bg-[#F7F8FA]"
                aria-expanded={shareScopeOpen}
                data-testid="share-scope-toggle"
              >
                <Globe2 size={15} className="shrink-0 text-ink-mute" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[12.5px] font-semibold text-ink">{tr('공개 범위', 'Sharing scope')}</span>
                  <span className="mt-0.5 block text-[10.5px] text-ink-mute" data-testid="share-scope-summary">
                    {plan.is_public_template
                      ? tr('탐색 탭에 공개 코스로 발행됨', 'Published to the Explore tab')
                      : plan.is_public
                        ? tr('링크를 받은 사람만 볼 수 있어요', 'Only people with the link can see it')
                        : tr('공유 링크가 꺼져 있어요', 'The share link is off')}
                  </span>
                </span>
                <span className="shrink-0 text-[11px] font-bold text-brand">{shareScopeOpen ? tr('접기', 'Hide') : tr('설정', 'Set')}</span>
              </button>
              {shareScopeOpen && (
                <div className="space-y-2 border-t border-[#F2F4F6] px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[12px] font-semibold text-ink">{tr('공유 링크 열어 두기', 'Keep the share link on')}</p>
                      <p className="mt-0.5 text-[10.5px] leading-relaxed text-ink-mute">
                        {tr('끄면 링크를 받은 사람도 일정을 열 수 없어요.', 'When off, even people with the link cannot open it.')}
                      </p>
                    </div>
                    <Switch
                      checked={plan.is_public}
                      onChange={async (next) => {
                        const updated = await db.updatePlan(plan.id, { is_public: next });
                        setPlan(updated);
                        toast.show(next ? tr('공유 링크를 켰어요.', 'Share link turned on.') : tr('공유 링크를 껐어요.', 'Share link turned off.'));
                      }}
                      label={tr('공유 링크 열어 두기', 'Keep the share link on')}
                    />
                  </div>
                  <div className="rounded-xl bg-[#F7F8FA] p-2.5">
                    <p className="text-[11.5px] font-semibold text-ink">
                      {tr('탐색 탭에 공개 코스로 올리기', 'Publish as a public course')}
                      <span className="ml-1 text-[10px] font-medium text-ink-faint">{tr('선택', 'optional')}</span>
                    </p>
                    <p className="mt-0.5 text-[10.5px] leading-relaxed text-ink-mute">
                      {tr('링크를 모르는 사람도 탐색 탭에서 보고 퍼갈 수 있어요. 링크 공유만 하려면 그대로 두세요.', 'Anyone can find and copy it from Explore. Leave this off to share by link only.')}
                    </p>
                    <button
                      type="button"
                      className="mt-1.5 w-full rounded-xl border border-[#DDE3EA] bg-white py-2 text-[11.5px] font-bold text-ink-soft active:bg-[#F7F8FA]"
                      onClick={() => setPublishOpen(true)}
                      data-testid="publish-preview-open"
                    >
                      {plan.is_public_template ? tr('공개 코스로 발행됨 · 다시 발행', 'Published · publish again') : tr('공개 템플릿으로 발행하기', 'Publish as a public template')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="rounded-xl border border-[#EEF1F5]">
            <button
              type="button"
              onClick={() => setShareInfoOpen((v) => !v)}
              className="flex w-full items-center justify-between px-3 py-2.5 text-left active:bg-[#F7F8FA]"
              aria-expanded={shareInfoOpen}
              data-testid="share-info-toggle"
            >
              <span className="text-[12px] font-semibold text-ink">{tr('링크로 보이는 정보', 'What the link shows')}</span>
              <span className="text-[11px] font-bold text-brand">{shareInfoOpen ? tr('접기', 'Hide') : tr('보기', 'View')}</span>
            </button>
            {shareInfoOpen && (
              <div className="space-y-1 border-t border-[#F2F4F6] px-3 py-2.5 text-[10.5px] leading-relaxed text-ink-mute" data-testid="share-scope">
                <p>{tr('수락 전 미리보기: 일정 제목·날짜·장소명·시간·메모·예상 비용 (비밀번호·계좌 등은 가림)', 'Before joining: title, dates, place names, times, notes and estimated costs (passwords and account numbers are masked)')}</p>
                <p>{tr('수락한 참여자만: 항공편·준비물·고정 공용 정보(숙소 비번 등)·약속 라이브', 'Members only: flights, checklist, pinned info (lodging passwords) and live status')}</p>
                <p>{tr('어디에도 담기지 않음: 바우처 예약번호·QR·정산 내역·투표·포토북', 'Never included: voucher numbers and QR codes, settlement records, polls and photobooks')}</p>
                <p className="pt-0.5 text-[#8A5A12]">{tr('민감한 메모는 장소 메모에 적지 말고 공용 정보에만 적어 주세요.', 'Keep sensitive details out of place notes — use pinned info instead.')}</p>
              </div>
            )}
          </div>
          {dataMode === 'demo' && (
            <p className="text-center text-[10.5px] text-ink-faint">
              {tr(
                '데모에서는 링크 자체에 일정이 담겨 다른 폰에서도 열려요. 좋아요·약속 라이브 실시간 반영은 서버 연결 후 지원됩니다.',
                'In the demo the plan travels inside the link, so it opens on another phone. Likes and live status sync once the server is connected.',
              )}
            </p>
          )}
        </div>
      </Sheet>

      <Sheet
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        title={tr('도구', 'Tools')}
        subtitle={tr('여행 준비와 일정 관리를 한곳에 모았어요', 'Everything for the trip, in one place')}
      >
        {(plan.kind === 'travel' || plan.travel_mode) && (
          <div className="pb-3">
            <p className="mb-1.5 px-0.5 text-[11px] font-bold text-ink-faint">{tr('여행 도구', 'Trip tools')}</p>
            <div className="grid grid-cols-3 gap-1.5" data-testid="quick-chips">
              {(
                [
                  {
                    key: 'flight',
                    label: tr('항공편', 'Flight'),
                    sub: (plan.flights ?? []).length > 0 ? tr('등록됨', 'Added') : tr('추가', 'Add'),
                    testId: 'quick-chip-flight',
                    icon: <Plane size={16} />,
                    onClick: () => {
                      setMoreOpen(false);
                      setFlightOpen(true);
                    },
                  },
                  {
                    key: 'pinned',
                    label: tr('숙소 정보', 'Stay info'),
                    sub: (plan.pinned_info ?? []).length > 0 ? tr('등록됨', 'Added') : tr('추가', 'Add'),
                    testId: 'quick-chip-pinned',
                    icon: <LockKeyhole size={16} />,
                    onClick: () => {
                      setMoreOpen(false);
                      setPinnedOpen(true);
                    },
                  },
                  {
                    key: 'poll',
                    label: tr('투표', 'Vote'),
                    sub: (plan.polls ?? []).length > 0 ? tr('진행 중', 'Live') : tr('만들기', 'New'),
                    testId: 'quick-chip-poll',
                    icon: <Vote size={16} />,
                    onClick: () => {
                      setMoreOpen(false);
                      setPollEditorOpen(true);
                    },
                  },
                ] as const
              ).map((tool) => (
                <button
                  key={tool.key}
                  type="button"
                  onClick={tool.onClick}
                  className="flex min-h-[64px] flex-col items-start justify-center gap-0.5 rounded-xl border border-[#E7EBF0] bg-white px-2.5 py-2 text-left active:bg-[#F7F8FA]"
                  data-testid={tool.testId}
                >
                  <span className="flex items-center gap-1 text-[12px] font-bold text-ink">
                    <span className="text-brand">{tool.icon}</span> {tool.label}
                  </span>
                  <span className="text-[10px] text-ink-faint">{tool.sub}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="pb-2">
          <p className="mb-1 mt-3 flex items-center gap-1.5 px-1 text-[11px] font-bold text-ink-faint" data-testid="tools-group-prep">
            {tr('여행 준비', 'Trip prep')}
            <span className="h-px flex-1 bg-[#EEF1F5]" />
          </p>
          <div className="space-y-1">
          <button
            type="button"
            onClick={() => {
              setMoreOpen(false);
              setOfflineSheetOpen(true);
            }}
            className="flex w-full items-center gap-3 rounded-xl border border-[#DCE7F7] bg-[#F4F9FF] p-3 text-left"
            data-testid="more-offline-pack"
          >
            <CloudDownload size={17} className="text-brand" />
            <span className="min-w-0 flex-1" data-testid="offline-pack-strip">
              <span className="block text-[13.5px] font-semibold text-ink">
                {tr('오프라인 팩', 'Offline pack')}
                {savedPack ? (
                  <span className="ml-1.5 rounded-full bg-[#E8F7EF] px-1.5 py-0.5 text-[9.5px] font-bold text-[#0B6E3B]">{tr('저장됨', 'Saved')}</span>
                ) : (
                  <span className="ml-1.5 rounded-full bg-[#FFF3D6] px-1.5 py-0.5 text-[9.5px] font-bold text-[#7A5200]">{tr('팀 패스', 'Team Pass')}</span>
                )}
              </span>
              <span className="mt-0.5 block text-[10.5px] leading-relaxed text-ink-mute">
                {tr('비행기·지하철에서도 일정·숙소 비번·동선을 열어요', 'Open the plan, stay passwords and route even in the air or underground')}
              </span>
            </span>
          </button>
          {(plan.photos ?? []).length > 0 && (
            <button
              type="button"
              onClick={() => {
                setMoreOpen(false);
                setPhotoArchiveOpen(true);
              }}
              className="flex w-full items-center gap-3 rounded-xl p-3 text-left active:bg-[#F7F8FA]"
              data-testid="more-photo-archive"
            >
              <Images size={17} className="text-ink-soft" />
              <span className="min-w-0 flex-1">
                <span className="block text-[13.5px] font-semibold text-ink">
                  {tr('지난 사진 보기', 'Past photos')}
                  <span className="ml-1 text-[11px] font-bold text-brand">
                    {tr(`${plan.photos.length}장`, `${plan.photos.length} photos`)}
                  </span>
                </span>
                <span className="mt-0.5 block text-[10.5px] text-ink-mute">
                  {tr('이 일정에 올렸던 사진을 그대로 열어 볼 수 있어요', 'Open the photos saved to this plan')}
                </span>
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setMoreOpen(false);
              setWalletOpen(true);
            }}
            className="flex w-full items-center gap-3 rounded-xl p-3 text-left active:bg-[#F7F8FA]"
            data-testid="more-voucher-wallet"
          >
            <Ticket size={17} className="text-ink-soft" />
            <span className="text-[13.5px] font-semibold text-ink">
              {tr('바우처 모아보기', 'All vouchers')}
              {items.filter((i) => i.voucher).length > 0 && (
                <span className="ml-1 text-[11px] font-bold text-brand">{items.filter((i) => i.voucher).length}{tr('건', '')}</span>
              )}
            </span>
          </button>
          </div>
          <p className="mb-1 mt-3 flex items-center gap-1.5 px-1 text-[11px] font-bold text-ink-faint" data-testid="tools-group-manage">
            {tr('일정 관리', 'Manage the day')}
            <span className="h-px flex-1 bg-[#EEF1F5]" />
          </p>
          <div className="space-y-1">
          {isOwner && (
          <button
            type="button"
            onClick={() => {
              setMoreOpen(false);
              setEditOpen(true);
            }}
            className="flex w-full items-center gap-3 rounded-xl p-3 text-left active:bg-[#F7F8FA]"
            data-testid="more-edit-plan"
          >
            <Pencil size={17} className="text-ink-soft" />
            <span className="text-[13.5px] font-semibold text-ink">{tr('일정 정보 수정', 'Edit plan details')}</span>
          </button>
          )}
          <button
            type="button"
            onClick={() => {
              setMoreOpen(false);
              setAiFillOpen(true);
            }}
            className="flex w-full items-center gap-3 rounded-xl p-3 text-left active:bg-[#F7F8FA]"
            data-testid="more-ai-fill"
          >
            <Sparkles size={17} className="text-brand" />
            <span className="min-w-0 flex-1">
              <span className="block text-[13.5px] font-semibold text-ink">{tr('AI 10초 코스로 채우기', 'Fill with a 10-sec AI course')}</span>
              <span className="mt-0.5 block text-[10.5px] text-ink-mute">
                {tr('요청한 Day에만 담아요 · 기존 장소는 그대로', 'Adds to the day you choose · keeps what is already there')}
              </span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMoreOpen(false);
              setBulkOpen(true);
            }}
            className="flex w-full items-center gap-3 rounded-xl p-3 text-left active:bg-[#F7F8FA]"
            data-testid="more-bulk-order"
          >
            <ListOrdered size={17} className="text-ink-soft" />
            <span className="min-w-0 flex-1">
              <span className="block text-[13.5px] font-semibold text-ink">{tr('순서·일자 한번에 정리', 'Reorder all at once')}</span>
              <span className="mt-0.5 block text-[10.5px] text-ink-mute">
                {tr('여러 장소를 골라 순서 바꾸기·다른 날로 옮기기', 'Move or reorder many places at once')}
              </span>
            </span>
          </button>
          <button
            type="button"
            onClick={async () => {
              setMoreOpen(false);
              try {
                const copied = await db.clonePlan(plan.id);
                toast.show(tr('이 일정을 새 일정으로 복제했어요.', 'Duplicated this plan.'), 'success');
                navigate(`/plan/${copied.id}`);
              } catch (error) {
                toast.show(error instanceof Error ? error.message : tr('복제하지 못했어요.', "Couldn't duplicate the plan."), 'error');
              }
            }}
            className="flex w-full items-center gap-3 rounded-xl p-3 text-left active:bg-[#F7F8FA]"
            data-testid="more-clone-plan"
          >
            <Copy size={17} className="text-ink-soft" />
            <span className="min-w-0 flex-1">
              <span className="block text-[13.5px] font-semibold text-ink">{tr('이 일정 복제', 'Duplicate this plan')}</span>
              <span className="mt-0.5 block text-[10.5px] text-ink-mute">
                {tr('장소·체크리스트·항공편까지 새 일정으로 복사해요', 'Copy places, checklist and flights into a new plan')}
              </span>
            </span>
          </button>
          </div>
          <p className="mb-1 mt-3 flex items-center gap-1.5 px-1 text-[11px] font-bold text-ink-faint" data-testid="tools-group-help">
            {tr('도움말·정리', 'Help & housekeeping')}
            <span className="h-px flex-1 bg-[#EEF1F5]" />
          </p>
          <div className="space-y-1">
          <button
            type="button"
            onClick={() => {
              setMoreOpen(false);
              setTourOpen(true);
            }}
            className="flex w-full items-center gap-3 rounded-xl p-3 text-left active:bg-[#F7F8FA]"
            data-testid="more-tour"
          >
            <CircleHelp size={17} className="text-ink-soft" />
            <span className="text-[13.5px] font-semibold text-ink">{tr('사용법 다시 보기', 'Show the tour again')}</span>
          </button>
          {isOwner ? (
            <button
              type="button"
              onClick={() => {
                setMoreOpen(false);
                setDeleteOpen(true);
              }}
              className="flex w-full items-center gap-3 rounded-xl p-3 text-left active:bg-[#FFF1F2]"
              data-testid="more-delete-plan"
            >
              <Trash2 size={17} className="text-[#B92F2F]" />
              <span className="text-[13.5px] font-semibold text-[#B92F2F]">{tr('일정 삭제', 'Delete plan')}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMoreOpen(false);
                setLeaveOpen(true);
              }}
              className="flex w-full items-center gap-3 rounded-xl p-3 text-left active:bg-[#FFF1F2]"
              data-testid="more-leave-plan"
            >
              <LogOut size={17} className="text-[#B92F2F]" />
              <span className="text-[13.5px] font-semibold text-[#B92F2F]">{t('plan.leave')}</span>
            </button>
          )}
          </div>
        </div>
      </Sheet>

      <EditPlanSheet
        open={editOpen}
        plan={plan}
        items={items}
        onItemsChanged={() => void load()}
        onClose={() => setEditOpen(false)}
        onSaved={(updated) => {
          setPlan(updated);
          setEditOpen(false);
          toast.show(tr('일정 정보를 저장했어요.', 'Plan details saved.'), 'success');
        }}
      />

      <Modal open={leaveOpen} onClose={() => setLeaveOpen(false)} label={tr('일정에서 나가기 확인', 'Leave this plan?')}>
        <div className="flex flex-col items-center text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FFF1F2] text-[#B92F2F]">
            <LogOut size={22} />
          </span>
          <h2 className="mt-3 text-[17px] font-bold text-ink">{t('plan.leaveTitle')}</h2>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-mute">{t('plan.leaveBody')}</p>
          <div className="mt-5 flex w-full gap-2">
            <button type="button" className="btn-ghost flex-1" onClick={() => setLeaveOpen(false)}>
              <X size={15} /> {tr('취소', 'Cancel')}
            </button>
            <button
              type="button"
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#B92F2F] py-3 text-[14px] font-bold text-white"
              onClick={() => void leaveThisPlan()}
              data-testid="leave-confirm"
            >
              <LogOut size={15} /> {t('plan.leave')}
            </button>
          </div>
        </div>
      </Modal>

      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} label={tr('일정 삭제 확인', 'Delete this plan?')}>
        <div className="flex flex-col items-center text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FFECEE] text-[#B92F2F]">
            <Trash2 size={22} />
          </span>
          <h2 className="mt-3 text-[17px] font-bold text-ink">{tr('이 일정을 삭제할까요?', 'Delete this plan?')}</h2>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-mute">
            {tr(
              `장소 ${items.length}개, 체크리스트, 정산 내역이 함께 삭제되며 복구할 수 없어요.`,
              `This also deletes ${items.length} places, the checklist and settlement records. It cannot be undone.`,
            )}
          </p>
          <div className="mt-5 flex w-full gap-2">
            <button type="button" className="btn-ghost flex-1" onClick={() => setDeleteOpen(false)}>
              <X size={15} /> {tr('취소', 'Cancel')}
            </button>
            <button
              type="button"
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#B92F2F] py-3 text-[14px] font-bold text-white"
              onClick={removePlan}
            >
              <Trash2 size={15} /> {tr('삭제', 'Delete')}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function EditPlanSheet({
  open,
  plan,
  items,
  onItemsChanged,
  onClose,
  onSaved,
}: {
  open: boolean;
  plan: Plan;
  items: PlanItem[];
  onItemsChanged: () => void;
  onClose: () => void;
  onSaved: (plan: Plan) => void;
}) {
  const toast = useToast();
  const tr = useTranslate();
  const [title, setTitle] = useState(plan.title);
  const [start, setStart] = useState(plan.start_date);
  const [end, setEnd] = useState(plan.end_date);
  const [destination, setDestination] = useState(plan.destination);
  const [memo, setMemo] = useState(plan.memo);
  const [saving, setSaving] = useState(false);
  /** 기간을 줄이면 사라질 Day에 남아 있는 장소들(유령 데이터) */
  const [shrink, setShrink] = useState<{ days: number; overflow: PlanItem[] } | null>(null);

  useEffect(() => {
    if (!open) return;
    setTitle(plan.title);
    setStart(plan.start_date);
    setEnd(plan.end_date);
    setDestination(plan.destination);
    setMemo(plan.memo);
    setShrink(null);
  }, [open, plan]);

  /**
   * 기간이 바뀐 뒤 항공편 공항 일정을 새 날짜로 맞춘다.
   * 항공편 카드는 저장된 날짜가 없고 기간에서 출발일·귀국일을 계산하므로,
   * 기간을 늘리거나 줄이면 타임라인의 공항 일정도 같이 움직여야 한다(v22.10).
   */
  const syncFlightAirportItems = async (nextPlan: Plan, current: PlanItem[]) => {
    const sync = planFlightAirportSync(nextPlan, current);
    if (sync.updates.length + sync.creates.length + sync.deletes.length === 0) return 0;
    let list = current;
    try {
      for (const { item, patch } of sync.updates) {
        await db.updateItem(item.id, patch);
        list = list.map((row) => (row.id === item.id ? { ...row, ...patch } : row));
      }
      for (const row of sync.deletes) {
        await db.deleteItem(row.id);
        list = list.filter((item) => item.id !== row.id);
      }
      for (const row of sync.creates) {
        try {
          const created = await db.addItem(nextPlan.id, toNewPlanItem(row));
          list = [...list, created];
        } catch {
          /* 한 건이 실패해도 나머지는 유지한다 */
        }
      }
      for (const day of sync.affectedDays) {
        const ordered = chronologicalDayOrder(nextPlan, list, day);
        await db.reorderItems(nextPlan.id, day, ordered);
      }
      return sync.updates.length + sync.creates.length + sync.deletes.length;
    } catch {
      toast.show(
        tr('항공편 공항 일정을 새 날짜로 옮기지 못했어요. 항공편을 다시 저장해 주세요.',
          "Couldn't move the airport stops to the new dates. Please save the flight again."),
        'error',
      );
      return 0;
    }
  };

  const commit = async (nextDays: number, strategy?: 'merge' | 'delete') => {
    setSaving(true);
    try {
      const nextEnd = end < start ? start : end;
      const destText = destination.trim();
      const patch: Partial<Plan> = {
        title: title.trim(),
        start_date: start,
        end_date: nextEnd,
        memo: memo.trim(),
        destination: destText,
      };
      // 목적지를 글자로 고쳤으면 통화·환율·현지 시간대도 함께 맞춘다.
      // (예전에는 '파리'로 바꿔도 destination_meta.tz 가 도쿄로 남아 시각·날씨가 어긋났다 — v22.10)
      const destChanged = destText !== (plan.destination ?? '').trim();
      if (destChanged) Object.assign(patch, destinationTextPatch(destText));
      // 자동으로 지은 제목('오사카 2박 3일')은 도시·기간을 따라간다.
      // 예전에는 목적지를 바꿀 때만 갱신해, 기간을 늘리거나 줄이면 제목·카톡 요약·오프라인 팩이
      // 옛 숙박 일수('2박 3일')를 그대로 보여 주었다(v23.8). 사용자가 직접 고친 제목은 건드리지 않는다.
      const autoBefore = autoTitleForDestination(plan.destination, plan.start_date, plan.end_date);
      const autoAfter = autoTitleForDestination(destText || plan.destination, start, nextEnd);
      const titleUntouched = title.trim() === (plan.title ?? '').trim() || title.trim() === autoBefore;
      if (
        autoAfter &&
        autoBefore &&
        titleUntouched &&
        title.trim() !== autoAfter &&
        (destChanged || plan.start_date !== start || plan.end_date !== nextEnd)
      ) {
        patch.title = autoAfter;
      }
      const updated = await db.updatePlan(plan.id, patch);
      let list = items;
      const overflow = items.filter((item) => item.day_index > nextDays);
      if (strategy === 'delete') {
        await Promise.all(overflow.map((item) => db.deleteItem(item.id)));
        const removed = new Set(overflow.map((item) => item.id));
        list = list.filter((item) => !removed.has(item.id));
      } else if (strategy === 'merge') {
        // 사라지는 Day의 장소를 마지막 Day 뒤로 옮겨 잃지 않게 한다.
        let order = items.filter((item) => item.day_index === nextDays).length;
        for (const item of overflow.sort((a, b) => a.day_index - b.day_index || a.sort_order - b.sort_order)) {
          await db.updateItem(item.id, { day_index: nextDays, sort_order: order });
          list = list.map((row) => (row.id === item.id ? { ...row, day_index: nextDays, sort_order: order } : row));
          order += 1;
        }
        // 합쳐진 장소가 '21:00 다음 09:00'처럼 시간 역전으로 보이지 않게 실제 시각 순으로 다시 놓는다.
        try {
          const ordered = chronologicalDayOrder(updated, list, nextDays);
          await db.reorderItems(updated.id, nextDays, ordered);
        } catch {
          /* 재정렬이 실패해도 저장 자체는 유지한다 */
        }
      }
      if (overflow.length > 0) onItemsChanged();
      // 기간이 바뀌면 항공편 공항 일정도 새 출발일·귀국일로 따라가야 한다.
      const moved = await syncFlightAirportItems(updated, list);
      if (moved > 0) onItemsChanged();
      setShrink(null);
      onSaved(updated);
    } catch (error) {
      toast.show(
        /only the host|42501/i.test(error instanceof Error ? error.message : String(error))
          ? tr('일정의 제목·날짜·목적지는 주최자만 바꿀 수 있어요.', 'Only the host can change the plan title, dates and destination.')
          : error instanceof Error ? error.message : '저장하지 못했어요.',
        'error',
      );
    } finally {
      setSaving(false);
    }
  };

  const save = async () => {
    if (!title.trim()) {
      toast.show(tr('제목을 입력해 주세요.', 'Enter a title.'), 'error');
      return;
    }
    // 날짜를 지우고 저장하면 '1900-01-02' 같은 유령 날짜가 저장되고 Day 추가가 그것을 따라갔다(v23.14).
    if (!isISODate(start) || !isISODate(end)) {
      toast.show(tr('시작일과 종료일을 넣어 주세요.', 'Enter a start and an end date.'), 'error');
      return;
    }
    const nextEnd = end < start ? start : end;
    const nextDays = dayCount(start, nextEnd);
    const overflow = items.filter((item) => item.day_index > nextDays);
    if (overflow.length > 0) {
      // 바로 저장하지 않고, 남은 Day의 장소를 어떻게 할지 먼저 묻는다.
      setShrink({ days: nextDays, overflow });
      return;
    }
    await commit(nextDays);
  };

  return (
    <>
    <Sheet
      open={open}
      onClose={onClose}
      title={tr('일정 정보 수정', 'Edit plan details')}
      footer={
        <button type="button" className="btn-primary" disabled={saving} onClick={save}>
          {saving ? tr('저장 중…', 'Saving…') : tr('저장', 'Save')}
        </button>
      }
    >
      <div className="space-y-4 pb-2">
        <div>
          <label className="label" htmlFor="edit-title">
            {tr('제목', 'Title')}
          </label>
          <input id="edit-title" className="input" value={title} maxLength={40} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="label" htmlFor="edit-start">
              {tr('시작일', 'Start date')}
            </label>
            <input
              id="edit-start"
              type="date"
              className="input px-3"
              value={start}
              onChange={(e) => {
                setStart(e.target.value);
                if (end < e.target.value) setEnd(e.target.value);
              }}
            />
          </div>
          <div>
            <label className="label" htmlFor="edit-end">
              {tr('종료일', 'End date')}
            </label>
            <input id="edit-end" type="date" className="input px-3" min={start} value={end} onChange={(e) => setEnd(e.target.value)} />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="edit-destination">
            {tr('목적지', 'Destination')}
          </label>
          <input id="edit-destination" className="input" value={destination} maxLength={20} onChange={(e) => setDestination(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="edit-memo">
            {tr('메모', 'Note')}
          </label>
          <textarea id="edit-memo" className="input min-h-[72px] resize-none" value={memo} maxLength={200} onChange={(e) => setMemo(e.target.value)} />
        </div>
      </div>
    </Sheet>

    <Modal open={shrink !== null} onClose={() => setShrink(null)} label={tr('기간을 줄이면 사라지는 일정', 'Places lost when shortening the dates')} dismissable={!saving}>
      {shrink && (
        <div>
          <h2 className="text-[16.5px] font-bold text-ink">
            {tr(`Day ${shrink.days + 1} 이후 장소가 사라질 수 있어요`, `Places after Day ${shrink.days + 1} would be lost`)}
          </h2>
          <p className="mt-1 text-[12px] leading-relaxed text-ink-mute">
            {tr(
              `기간을 줄이면 Day ${shrink.days + 1} 이후 장소 ${shrink.overflow.length}개가 화면에서 보이지 않게 돼요. 어떻게 할까요?`,
              `Shortening the dates hides ${shrink.overflow.length} place(s) after Day ${shrink.days + 1}. What should happen to them?`,
            )}
          </p>
          <ul className="mt-2 space-y-1 rounded-xl bg-[#F7F8FA] p-3 text-[11.5px] text-ink-soft">
            {shrink.overflow.slice(0, 4).map((item) => (
              <li key={item.id}>
                · Day {item.day_index} {timeText(item.time)} {item.title}
              </li>
            ))}
            {shrink.overflow.length > 4 && <li>· {tr(`외 ${shrink.overflow.length - 4}개`, `${shrink.overflow.length - 4} more`)}</li>}
          </ul>
          <div className="mt-4 space-y-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => void commit(shrink.days, 'merge')}
              className="btn-primary w-full py-3 text-[13px]"
              data-testid="shrink-merge"
            >
              {tr(`마지막 Day(${shrink.days})로 합치기`, `Merge into Day ${shrink.days}`)}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void commit(shrink.days, 'delete')}
              className="w-full rounded-xl bg-[#FFF1F2] py-3 text-[13px] font-bold text-[#B92F2F]"
              data-testid="shrink-delete"
            >
              {tr('초과 일정 삭제하고 줄이기', 'Delete the extra places')}
            </button>
            <button type="button" className="btn-ghost w-full" onClick={() => setShrink(null)} disabled={saving}>
              {tr('취소', 'Cancel')}
            </button>
          </div>
        </div>
      )}
    </Modal>
    </>
  );
}

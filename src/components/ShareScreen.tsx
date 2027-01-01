import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Copy,
  Heart,
  LogIn,
  MapPin,
  Pencil,
  Plane,
  Printer,
  Share2,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { Logo } from './Logo';
import { Sheet } from './ui/Sheet';
import { useToast } from './ui/Toast';
import { db, dataMode } from '../services/db';
import { CATEGORY_META, GUEST_STATUS_META, type AppUser, type Plan, type PlanItem } from '../types';
import { addDays, dayCount, formatShort, planDateLine } from '../lib/date';
import { copyText, errorMessage, won } from '../lib/format';
import { navigate, sharePayloadCode, shareUrl } from '../lib/router';
import { decodeShareSnapshot } from '../lib/sharePayload';
import { maskSecretText } from '../lib/scheduleSummary';
import { compareDayItems, timeText } from '../lib/itemOrder';
import { suggestHandle } from './ProfileSetupModal';
import { categoryLabel, getLang, t, useLang, useTranslate } from '../lib/i18n';
import { destinationCityLabel, isOverseasPlan, localTimeHHMM, offsetDiffLabel, planDestinationLabel, planTimezone } from '../lib/timezone';
import { ratePairLabel } from '../lib/exchangeRates';
import { usePlanRate } from '../lib/useLiveRates';
import { isGuestRateLimitError } from '../lib/authErrors';
import { LanguageSwitch } from './LoginScreen';
import { RouteMap } from './plan/RouteMap';
import { realCoordsOf } from '../lib/geo';

/** 카카오톡 인앱 브라우저인지 — 여기서는 Google OAuth 가 원천 차단된다. */
function detectKakaoTalk(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /KAKAOTALK/i.test(navigator.userAgent);
}

export function ShareScreen({
  slug,
  user,
  onBack,
  onUser,
}: {
  slug: string;
  user: AppUser | null;
  onBack: () => void;
  /** 닉네임으로 바로 참여할 때 익명 로그인 결과를 앱 전체에 알린다 */
  onUser?: (user: AppUser) => void;
}) {
  const toast = useToast();
  useLang();
  const tr = useTranslate();
  const [plan, setPlan] = useState<Plan | null>(null);
  /** 공유 화면에도 오늘 환율이 보이게 — 일정이 아직 없으면 원화 자리표시자 */
  const fx = usePlanRate(plan ?? { id: '', currency: 'KRW', exchange_rate: 1 });
  const [items, setItems] = useState<PlanItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);
  /** 링크에 실린 일정 코드가 잘려 풀리지 않은 경우(카톡 복사 중 유실 등) */
  const [linkBroken, setLinkBroken] = useState(false);
  const [day, setDay] = useState(1);
  /** 비로그인 공유 화면에서도 동선 지도를 접고 펼칠 수 있다(v23.20 ②-4). */
  const [mapOpen, setMapOpen] = useState(true);
  const [liked, setLiked] = useState<Record<string, boolean>>({});
  const [copyOpen, setCopyOpen] = useState(false);
  const [copying, setCopying] = useState(false);
  const [nickname, setNickname] = useState('');
  const [handle, setHandle] = useState('');
  const [nameOk, setNameOk] = useState<boolean | null>(null);
  const [joinedName, setJoinedName] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  /** 이미 이 일정의 참여자인지 (수락 후 true) */
  const [isMember, setIsMember] = useState(false);
  /** 이 화면에서 방금 참여했는지 — 자동 이동이 토스트를 가리지 않도록 */
  const acceptedHere = useRef(false);
  /** 데모에서 ?d= 스냅샷으로 열린 링크(서버에 없는 일정)인지 */
  const [fromLink, setFromLink] = useState(false);
  /** 긴 일정이라 링크에 메모·좌표를 줄이거나 일부 장소를 빼고 담은 경우 */
  const [linkTrim, setLinkTrim] = useState<{ trimmed: boolean; dropped: number } | null>(null);
  const [inKakaoTalk] = useState(detectKakaoTalk);
  const nicknameRef = useRef<HTMLInputElement | null>(null);
  /** 공유 미리보기에도 현지 시각을 보여 준다 — 30초마다 갱신. */
  const [clock, setClock] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const found = await db.getPlanBySlug(slug);
        if (!alive) return;
        if (found && found.is_public) {
          setPlan(found);
          // 참여자가 아니면 plan_items 표를 읽을 수 없어, 미리보기 RPC 가 함께 준 장소를 쓴다.
          const list = found.preview_items?.length ? found.preview_items : await db.listItems(found.id);
          if (alive) setItems(list);
          if (user) {
            const members = await db.listMembers(found.id).catch(() => []);
            if (!alive) return;
            const mine = members.some((m) => m.is_me);
            setIsMember(mine);
            // 초대받아 이미 참여 중이면 미리보기 대신 일정 화면으로 바로 들어간다.
            // (주최자는 자기 공유 페이지를 미리 볼 수 있어야 하므로 제외)
            const owner = Boolean(user && found.owner_id && found.owner_id === user.id);
            if (mine && !owner && !acceptedHere.current) navigate(`/plan/${found.id}`, { replace: true });
          }
          return;
        }
        // 다른 기기·브라우저(데모)에서는 DB에 일정이 없다 → 링크에 담긴 스냅샷으로 연다.
        const code = sharePayloadCode();
        if (code) {
          const snapshot = await decodeShareSnapshot(code, slug, getLang());
          if (!alive) return;
          if (snapshot) {
            setPlan(snapshot.plan);
            setItems(snapshot.items);
            setFromLink(true);
            if (snapshot.trimmed || snapshot.dropped > 0) setLinkTrim({ trimmed: snapshot.trimmed, dropped: snapshot.dropped });
            return;
          }
          if (alive) setLinkBroken(true);
        }
        setMissing(true);
      } catch (error) {
        if (alive) toast.show(error instanceof Error ? error.message : '공유 일정을 불러오지 못했어요.', 'error');
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [slug, toast, user]);

  // 로그인하고 돌아온 사용자는 이름을 미리 채워 둔다(닉네임 한 줄만 확인하면 참여).
  useEffect(() => {
    if (!user) return;
    setNickname((prev) => prev || (user.is_guest ? '' : user.name));
    setHandle((prev) => prev || user.handle || suggestHandle(user.name));
  }, [user]);

  // 이름은 한 칸만 묻는다 — 중복 닉네임은 허용되고, 초대용 고유 키는 참여할 때 자동으로 만든다(v23.25).
  const days = plan ? dayCount(plan.start_date, plan.end_date) : 1;
  const dayItems = useMemo(
    () => items.filter((i) => i.day_index === day).sort(compareDayItems),
    [items, day],
  );
  const totalLikes = items.reduce((sum, i) => sum + i.likes, 0);
  const guestCount = (plan?.share_guests ?? []).length;
  /**
   * 공유 미리보기에도 일정 화면과 같은 현지 시각·통화를 보여 준다.
   * 예전에는 이 미리보기에만 배지가 없어, 같은 링크를 받은 일행이 10:00을 한국 시간으로 읽을 수 있었다(v22.6).
   */
  const planTz = plan ? planTimezone(plan) : '';
  const overseasPlan = Boolean(plan && isOverseasPlan(plan));
  const cityLabel = plan ? destinationCityLabel(plan.destination, plan.destination_meta) : '';
  const currencyCode = plan?.currency && plan.currency !== 'KRW' ? plan.currency : '';

  const like = useCallback(
    async (item: PlanItem) => {
      if (fromLink) {
        toast.show(tr('링크로 받은 일정이에요. 좋아요·참여 확인은 서버 연결 후 지원돼요.', 'This plan came from a link. Likes and attendance need the server.'));
        return;
      }
      try {
        const count = await db.likeItem(item.id);
        setLiked((prev) => ({ ...prev, [item.id]: !prev[item.id] }));
        setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, likes: count } : i)));
      } catch (error) {
        toast.show(error instanceof Error ? error.message : '좋아요를 남기지 못했어요.', 'error');
      }
    },
    [fromLink, toast],
  );

  /**
   * 로그인 화면으로 보내되, **이 공유 일정으로 돌아올 표식**을 남긴다.
   * 예전에는 Google 로그인 버튼만 표식을 남겨, 상단 로그인·'내 일정으로 복사'로 로그인하면
   * 로그인 후 홈으로 떨어져 받은 링크를 잃었다(v22.10).
   * 서버 없이 링크에 일정을 담은 경우(?d=)는 그 주소 그대로 돌아와야 하므로 전체 주소를 함께 남긴다.
   */
  const goSignIn = () => {
    if (plan && !fromLink) sessionStorage.setItem('moaplan.pendingShare', plan.share_slug);
    if (plan && fromLink) {
      sessionStorage.setItem('moaplan.pendingShare', plan.share_slug);
      sessionStorage.setItem('moaplan.pendingShareUrl', window.location.href);
    }
    navigate('/login');
  };

  const copyPlan = async () => {
    if (!plan) return;
    if (!user) {
      toast.show(tr('로그인하면 이 일정을 내 일정으로 복사할 수 있어요.', 'Sign in to copy this plan to your own.'));
      goSignIn();
      return;
    }
    setCopying(true);
    try {
      const copied = await db.copyPlanBySlug(plan.share_slug);
      toast.show(tr('내 일정으로 복사했어요. 자유롭게 수정해 보세요!', 'Copied to your plans. Edit it freely!'), 'success');
      setCopyOpen(false);
      navigate(`/plan/${copied.id}`);
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '복사하지 못했어요.', 'error');
    } finally {
      setCopying(false);
    }
  };

  /**
   * 닉네임 한 줄 → 바로 참여.
   * 비로그인은 익명 세션을 자동으로 만들기 때문에 Google 로그인(테스트 중 403) 없이도 3초 안에 끝난다.
   */
  const joinWithNickname = async () => {
    if (!plan) return;
    if (fromLink) {
      toast.show(tr('참여 확인은 일정을 만든 사람과 같은 서버에 연결되면 지원돼요.', 'Attendance check needs the same server as the plan owner.'));
      return;
    }
    const hasProfile = Boolean(user?.handle) && !user?.needs_setup;
    let displayName = hasProfile && user ? user.name : nickname.trim();
    // 표시는 닉네임만, 고유 키는 자동 생성 — 초대·검색 호환용으로만 쓴다.
    const displayHandle = hasProfile && user?.handle ? user.handle : handle.trim().replace(/^@+/, '').toLowerCase() || suggestHandle(displayName || 'moa');
    if (!displayName) {
      toast.show(tr('일행에게 보일 이름을 한 줄 적어 주세요.', 'Type the name your group will see.'), 'error');
      nicknameRef.current?.focus();
      return;
    }
    setJoining(true);
    try {
      let active = user;
      if (!active) {
        const guest = await db.signInAsGuest();
        if (!guest) throw new Error(tr('참여 준비에 실패했어요. 잠시 뒤 다시 시도해 주세요.', 'Could not start the join. Please try again.'));
        onUser?.(guest);
        active = guest;
      }
      if (!hasProfile) {
        const updated = await db.setMyProfile(displayName, displayHandle);
        if (!updated) throw new Error(tr('닉네임·아이디를 저장하지 못했어요.', 'Could not save your nickname and handle.'));
        onUser?.(updated);
        displayName = updated.name;
      }
      if (dataMode === 'supabase') {
        const accepted = await db.acceptPlanInvite(plan.share_slug);
        if (!accepted) throw new Error(tr('일정을 수락하지 못했어요.', 'Could not accept the invite.'));
        acceptedHere.current = true;
        setIsMember(true);
        setJoinedName(displayName);
        toast.show(tr(`${displayName}님으로 일정에 참여했어요. 내 일정에도 추가됐어요!`, `You joined as ${displayName}. It's in your plans too!`), 'success');
        navigate(`/plan/${accepted.id}`);
        return;
      }
      // 데모: 서버가 없으므로 이 브라우저의 일정에 참여 기록만 남긴다.
      const updated = await db.joinSharedPlan(plan.share_slug, displayName, '친구');
      if (updated) setPlan(updated);
      setJoinedName(displayName);
      setIsMember(true);
      toast.show(tr(`${displayName}님 참여를 확인했어요 · 주최자 약속 라이브에 바로 반영돼요.`, `Confirmed attendance as ${displayName}.`), 'success');
    } catch (error) {
      const raw = errorMessage(error);
      const friendly = isGuestRateLimitError(error)
        ? t('login.browseRateLimit')
        : raw.toLowerCase().includes('nickname already taken')
        ? tr('이미 사용 중인 닉네임이에요. 다른 닉네임으로 참여해 주세요.', 'That nickname is already taken. Please pick another.')
        : raw.toLowerCase().includes('handle already taken')
          ? tr('이미 사용 중인 아이디예요. 다른 아이디로 참여해 주세요.', 'That handle is already taken. Please pick another.')
          : raw || tr('일정을 수락하지 못했어요.', 'Could not accept the invite.');
      toast.show(friendly, 'error');
    } finally {
      setJoining(false);
    }
  };

  /** Google 로그인 — 로그인 후 이 화면으로 돌아온다. (v23.191 ②: '베타 테스터 전용' 옛 문구 정리) */
  const signInWithGoogle = () => {
    goSignIn();
  };

  if (missing) {
    return (
      <div className="app-shell items-center justify-center px-6 text-center">
        <span className="text-[40px]">{linkBroken ? '🔗' : '🔒'}</span>
        <p className="mt-3 text-[16px] font-bold text-ink">
          {linkBroken ? tr('공유 링크가 손상되었어요', 'This share link is damaged') : t('share.publicOff')}
        </p>
        <p className="mt-1 text-[12.5px] leading-relaxed text-ink-mute">
          {linkBroken
            ? tr('링크가 일부 잘렸거나 만료된 것 같아요. 보낸 사람에게 링크를 다시 받아 주세요.', 'Part of the link was lost, or it expired. Please ask the sender for a fresh link.')
            : t('share.publicOffDesc')}
        </p>
        <button type="button" className="btn-primary mt-5 max-w-[220px]" onClick={() => navigate(user ? '/' : '/login')}>
          {linkBroken ? tr('홈으로 가기', 'Go home') : t('share.browse')}
        </button>
      </div>
    );
  }

  if (loading || !plan) {
    return (
      <div className="app-shell">
        <div className="safe-top space-y-3 px-4">
          <div className="h-36 animate-pulse rounded-2xl bg-[#DCE9FF]" />
          <div className="h-20 animate-pulse rounded-2xl bg-white" />
          <div className="h-20 animate-pulse rounded-2xl bg-white" />
        </div>
      </div>
    );
  }

  const isOwner = Boolean(user && plan.owner_id && user.id === plan.owner_id);
  const canJoin = !isOwner && !isMember && !fromLink;

  return (
    <div className="app-shell relative">
      <header className="safe-top sticky top-0 z-30 flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-[#EEF1F5]/70 bg-surface/90 px-3 pb-2 backdrop-blur-md">
        <button type="button" onClick={onBack} className="rounded-full p-2 text-ink-soft active:bg-[#EBEEF2]" aria-label={tr('뒤로', 'Back')}>
          <ChevronLeft size={21} />
        </button>
        <button type="button" onClick={() => navigate('/')} className="flex shrink-0 items-center gap-1.5">
          <Logo size={24} />
          <span className="hidden text-[15px] font-extrabold text-ink min-[380px]:inline">{t('app.name')}</span>
        </button>
        <span className="ml-auto shrink-0 rounded-full bg-[#EEF5FF] px-2.5 py-1 text-[10.5px] font-bold text-brand" data-testid="share-badge">
          {t('share.shared')}
        </span>
        <LanguageSwitch className="ml-1 shrink-0" />
        {!user && (
          <button
            type="button"
            onClick={goSignIn}
            aria-label={t('share.signIn')}
            className="flex min-h-[32px] shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-1.5 text-[11px] font-bold text-ink-soft shadow-sm"
          >
            <LogIn size={12} /> <span className="hidden min-[420px]:inline">{t('share.signIn')}</span>
          </button>
        )}
      </header>

      <main className="flex-1 px-4 pb-[calc(env(safe-area-inset-bottom,0px)+96px)] pt-3">
        {linkTrim && linkTrim.dropped > 0 && (
          <div
            className="mb-2 flex items-start gap-1.5 rounded-xl border border-[#F5DFA8] bg-[#FFF9EC] px-3 py-2 text-[11px] font-semibold leading-relaxed text-[#7A5A12]"
            data-testid="share-link-truncated-banner"
          >
            <AlertTriangle size={13} className="mt-0.5 shrink-0" />
            <span>{t('share.linkDroppedBanner', { dropped: linkTrim.dropped })}</span>
          </div>
        )}

        {inKakaoTalk && canJoin && (
          <div
            className="mb-2 flex items-start gap-1.5 rounded-xl border border-[#F5DFA8] bg-[#FFF9EC] px-3 py-2 text-[11px] font-semibold leading-relaxed text-[#7A5A12]"
            data-testid="share-kakao-banner"
          >
            <AlertTriangle size={13} className="mt-0.5 shrink-0" />
            <span>{t('share.kakaoBlock')}</span>
          </div>
        )}

        {/* v23.143 ① — 그라데이션 위 흰 글씨 AA: #3186FF(3.51:1)→#175FD6(5.76:1) · #1B63DE→#1450A8(7.66:1) + 고체 배경색. */}
        <section className="relative overflow-hidden rounded-2xl bg-[#175FD6] bg-gradient-to-br from-[#175FD6] to-[#1450A8] p-4 text-white shadow-float">
          <span className="pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-full bg-white/10" />
          <div className="flex items-start gap-3">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-[28px] ring-1 ring-white/25">
              {plan.emoji}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1 text-[10.5px] font-semibold text-white/90">
                <Sparkles size={11} /> {plan.kind === 'travel' ? t('share.travel') : t('share.daily')}
              </div>
              <h1 className="mt-1 text-[19px] font-extrabold leading-snug tracking-tight">{maskSecretText(plan.title)}</h1>
              <p className="mt-1 text-[11.5px] text-white/90">{planDateLine(plan)}</p>
              {overseasPlan && (
                <p className="mt-1 flex flex-wrap items-center gap-1 text-[10.5px] font-semibold text-white/85" data-testid="share-local-time">
                  <Clock size={10} className="shrink-0" />
                  <span>
                    {cityLabel} {tr('현지', 'local')} {localTimeHHMM(planTz, clock)}
                  </span>
                  <span className="text-white/85">· {offsetDiffLabel(planTz, getLang(), clock)}</span>
                </p>
              )}
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-white/90">
                {plan.destination && (
                  <span className="inline-flex items-center gap-0.5">
                    <MapPin size={10} /> {planDestinationLabel(plan)}
                  </span>
                )}
                {currencyCode && (
                  <span data-testid="share-currency">
                    {tr('통화', 'Currency')} {currencyCode}
                    {/* v23.37: 앱 안(칩·지출 카드)과 같은 100단위 표기·같은 기준 이름을 쓴다 —
                        여기만 '1 JPY = 8.22원 실시간'이라 다른 환율처럼 읽혔다. */}
                    {fx.rate > 0
                      ? ` · ${ratePairLabel(currencyCode, fx.rate)}${tr(' 참고', ' ref.')}`
                      : ''}
                  </span>
                )}
                <span>{t('share.places', { count: items.length })}</span>
                <span className="inline-flex items-center gap-0.5">
                  <Heart size={10} /> {totalLikes}
                </span>
              </div>
            </div>
          </div>
          {plan.memo && (
            <p className="mt-3 rounded-xl bg-white/10 p-2.5 text-[11px] leading-relaxed text-white/85">{maskSecretText(plan.memo)}</p>
          )}
        </section>

        {(plan.flights ?? []).length > 0 && (
          <div className="mt-2 space-y-1.5 rounded-2xl bg-gradient-to-r from-[#0B1220] to-[#132B52] p-3 text-white">
            <p className="flex items-center gap-1 text-[11px] font-bold text-brand-100">
              <Plane size={12} /> {tr('항공편', 'Flights')}
            </p>
            {plan.flights.map((fl) => (
              <p key={fl.id} className="text-[11px] text-white/85">
                <strong className="font-mono">{fl.code}</strong> {fl.dep_airport} {fl.dep_time} → {fl.arr_airport} {fl.arr_time}
              </p>
            ))}
          </div>
        )}

        {/* 숙소 비번 등 공용 정보는 수락한 멤버에게만 보여 준다. */}
        {(plan.pinned_info ?? []).length > 0 && (isMember || joinedName || isOwner) && (
          <div className="mt-2 rounded-2xl border border-amber-200/70 bg-amber-50/80 p-3" data-testid="share-pinned">
            <p className="text-[11px] font-bold text-amber-900">📌 {tr('공용 정보', 'Pinned info')}</p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {plan.pinned_info.map((pi) => (
                <span key={pi.id} className="rounded-lg bg-white px-2 py-1 text-[10.5px] text-ink-soft">
                  <strong className="text-amber-800">{pi.label}</strong> {pi.value}
                </span>
              ))}
            </div>
          </div>
        )}

        {overseasPlan && (
          <p
            className="mt-3 rounded-xl bg-[#F2F7FF] px-3 py-2 text-[10.5px] font-semibold leading-relaxed text-[#1B63DE]"
            data-testid="share-local-time-note"
          >
            {tr(
              `아래 시간은 모두 ${cityLabel} 현지 시각이에요.`,
              `All times below are local time in ${cityLabel}.`,
            )}
          </p>
        )}

        <div className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto pb-1">
          {Array.from({ length: days }, (_, idx) => idx + 1).map((d) => {
            const active = d === day;
            return (
              <button
                key={d}
                type="button"
                onClick={() => setDay(d)}
                /* v23.37: 30px 이던 Day 탭을 32px 로 — 비회원 화면에서 가장 많이 누르는 탭이다. */
                className={`inline-flex min-h-[32px] shrink-0 items-center rounded-xl px-3.5 py-1.5 text-[12px] font-bold transition-colors ${
                  active ? 'bg-ink text-white' : 'bg-white text-ink-soft'
                }`}
              >
                Day {d}
                <span className={`ml-1 text-[9.5px] font-medium ${active ? 'text-white/85' : 'text-ink-faint'}`}>
                  {formatShort(addDays(plan.start_date, d - 1))}
                </span>
              </button>
            );
          })}
        </div>

        {/*
         * v23.187 ③ — 받은 사람 중심 정보 순서: 공유 링크를 연 일행이 "어디를 가는지"를 먼저 보게
         * 장소 타임라인 카드를 먼저 두고, 지도 핀·동선(share-route-map)은 카드 아래로 내린다.
         * (종전에는 Day 탭 바로 아래 지도가 먼저 와서, 핀 1개·내부 상태 배지가 첫인상을 차지했다.)
         */}
        <div className="mt-2 space-y-2">
          {dayItems.length === 0 && (
            <div className="rounded-2xl bg-white/70 px-5 py-10 text-center text-[12.5px] text-ink-mute">{t('share.emptyDay')}</div>
          )}
          {dayItems.map((item) => {
            const meta = CATEGORY_META[item.category];
            const isLiked = liked[item.id];
            return (
              <div key={item.id} className="flex items-start gap-2.5 rounded-2xl bg-white p-3.5 shadow-card">
                <div className="w-[42px] shrink-0 pt-0.5">
                  <span className={`tabular-nums ${item.time ? 'text-[12px] font-extrabold text-ink' : 'text-[10px] font-bold text-ink-faint'}`}>{timeText(item.time)}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <span className={`chip ${meta.badge}`}>
                    {meta.emoji} {categoryLabel(item.category)}
                  </span>
                  <h3 className="mt-1 text-[14px] font-bold leading-snug text-ink">{maskSecretText(item.title)}</h3>
                  {item.memo && (
                    <p className="mt-0.5 text-[11.5px] leading-relaxed text-ink-mute">
                      {/* 링크로 보는 사람에게는 장소 메모의 비밀번호·계좌 같은 값을 가려서 보여 준다.
                          카톡 요약·?d= 스냅샷과 같은 마스킹 규칙(v23.9). */}
                      {maskSecretText(item.memo)}
                    </p>
                  )}
                  <div className="mt-1 flex items-center gap-2 text-[10.5px] text-ink-faint">
                    {item.address && (
                      <span className="flex min-w-0 items-center gap-0.5">
                        <MapPin size={9} className="shrink-0" />
                        <span className="truncate">{item.address}</span>
                      </span>
                    )}
                    {item.cost > 0 && <span className="ml-auto shrink-0 font-semibold text-ink-soft">{won(item.cost)}</span>}
                  </div>
                </div>
                {!fromLink && (
                  <button
                    type="button"
                    onClick={() => like(item)}
                    className={`flex shrink-0 flex-col items-center gap-0.5 rounded-xl px-1.5 py-1 ${isLiked ? 'text-[#F04438]' : 'text-ink-faint'}`}
                    aria-label={`${maskSecretText(item.title)} 좋아요`}
                    aria-pressed={isLiked}
                  >
                    <Heart size={17} fill={isLiked ? '#F04438' : 'none'} />
                    <span className="text-[10px] font-bold tabular-nums">{item.likes}</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* 공유받은 사람도 지도 핀·동선을 볼 수 있게 — 좌표 없는 장소는 지도·거리에서 빠진다. (v23.187 ③ 카드 뒤로 이동) */}
        {dayItems.length > 0 && (
          <div className="mt-2" data-testid="share-route-map">
            <RouteMap
              plan={plan}
              items={dayItems}
              day={day}
              show={mapOpen}
              onToggle={() => setMapOpen((prev) => !prev)}
              hideAutoNotice
            />
          </div>
        )}

        <div className="mt-4 rounded-2xl bg-white p-3.5">
          <h3 className="text-[12.5px] font-bold text-ink">{tr('마음에 드는 장소에 좋아요를 눌러 주세요', 'Like the places you want to go')}</h3>
          <p className="mt-1 text-[11.5px] leading-relaxed text-ink-mute">
            {tr(
              '투표는 일정을 만든 사람에게 바로 반영돼요. 마음에 들면 내 일정으로 복사해서 자유롭게 고칠 수 있어요.',
              'Your likes go straight to the plan owner. If you like it, copy it to your own plans and change anything.',
            )}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              className="flex min-h-[32px] items-center gap-1 rounded-lg bg-[#F7F8FA] px-2.5 text-[11.5px] font-semibold text-brand active:bg-[#EEF1F5]"
              onClick={async () => {
                const ok = await copyText(shareUrl(plan.share_slug));
                toast.show(ok ? t('share.copied') : t('share.copyFail'), ok ? 'success' : 'error');
              }}
            >
              <Copy size={12} /> {t('share.copyLink')}
            </button>
            {!isOwner && !fromLink && (
              <button
                type="button"
                className="flex min-h-[32px] items-center gap-1 rounded-lg bg-[#F7F8FA] px-2.5 text-[11.5px] font-semibold text-ink-soft active:bg-[#EEF1F5]"
                onClick={() => setCopyOpen(true)}
                data-testid="share-copy-open"
              >
                <Share2 size={12} /> {t('share.ctaCopy')}
              </button>
            )}
            {/* 비로그인으로 링크를 받은 사람도 일정표를 인쇄·PDF 저장할 수 있다(v23.20 ②-4). */}
            <button
              type="button"
              className="flex min-h-[32px] items-center gap-1 rounded-lg bg-[#F7F8FA] px-2.5 text-[11.5px] font-semibold text-ink-soft active:bg-[#EEF1F5]"
              onClick={() => window.print()}
              data-testid="share-print"
            >
              <Printer size={12} /> {tr('인쇄', 'Print')}
            </button>
          </div>
        </div>
        {/* 1순위 행동: 닉네임 한 줄 → 바로 참여 (Google 로그인은 보조) */}
        {!fromLink && (
          <section className="mt-2 rounded-2xl border border-rose-100 bg-white p-3.5 shadow-card" data-testid="share-live-panel">
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-1 text-[12px] font-extrabold text-rose-600">
                <span className="h-2 w-2 animate-pulse rounded-full bg-rose-500" /> {tr('약속 라이브 · 참여 확인', 'Live status · RSVP')}
              </p>
              <span className="shrink-0 rounded-full bg-[#F7F8FA] px-2 py-0.5 text-[10px] font-semibold text-ink-faint" data-testid="share-guest-count">
                {guestCount > 0 ? tr(`${guestCount}명 참여 중`, `${guestCount} joined`) : t('share.waiting')}
              </span>
            </div>

            {isOwner ? (
              <p className="mt-2 rounded-lg bg-[#F2F4F6] px-2 py-1.5 text-[10.5px] font-semibold text-ink-soft">
                {tr('내가 만든 일정이에요. 참여자는 약속 라이브에 표시돼요.', 'This is your plan. Participants appear in the live status.')}
              </p>
            ) : isMember || joinedName ? (
              <p className="mt-2 flex items-center gap-1 rounded-lg bg-[#E8F7EF] px-2 py-1.5 text-[11px] font-bold text-[#0B6E3B]" data-testid="share-already-member">
                <CheckCircle2 size={12} />{' '}
                {joinedName
                  ? tr(`${joinedName}님으로 참여했어요`, `Joined as ${joinedName}`)
                  : tr('이미 참여 중이에요 · 내 일정에서 볼 수 있어요', 'Already joined · open it from your plans')}
              </p>
            ) : user?.handle && !user.needs_setup ? (
              // 이미 닉네임·아이디를 정한 사람: 다시 입력하지 않고 원클릭 참여
              <div className="mt-2 space-y-1.5" data-testid="share-saved-profile">
                <div className="flex items-center gap-2 rounded-xl bg-[#F5F9FF] px-3 py-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand text-[13px] font-extrabold text-white">
                    {user.name.slice(0, 1) || '나'}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-extrabold text-ink">{user.name}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[9.5px] font-bold text-[#0B6E3B]">
                    {tr('내 닉네임', 'My profile')}
                  </span>
                </div>
                <p className="text-[10.5px] leading-relaxed text-ink-mute">
                  {tr('이미 정해 둔 내 닉네임으로 바로 참여해요. 이름을 다시 적지 않아도 돼요.', 'Join with your saved nickname — no need to type a name again.')}
                </p>
              </div>
            ) : (
              <div className="mt-2 space-y-1.5">
                <label className="flex items-center gap-1 text-[11px] font-bold text-ink" htmlFor="share-nickname">
                  <UserPlus size={12} className="text-rose-500" /> {t('share.nickname')}
                </label>
                <input
                  id="share-nickname"
                  ref={nicknameRef}
                  className="input py-2.5 text-[15px] font-semibold"
                  placeholder={t('share.nicknameHint')}
                  value={nickname}
                  maxLength={20}
                  onChange={(e) => {
                    setNickname(e.target.value);
                    setNameOk(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void joinWithNickname();
                    }
                  }}
                  autoComplete="nickname"
                  data-testid="share-nickname"
                />
                {nameOk === false && (
                  <p className="text-[10.5px] font-semibold text-[#B92F2F]" data-testid="share-name-taken">
                    {tr('이미 사용 중인 닉네임이에요. 다른 닉네임을 적어 주세요.', 'That nickname is already taken. Please pick another.')}
                  </p>
                )}
                <p className="text-[10.5px] leading-relaxed text-ink-mute">{t('share.joinDesc')}</p>
              </div>
            )}

            {guestCount > 0 && (
              <div className="mt-2 flex flex-wrap gap-1">
                {(plan.share_guests ?? []).map((guest) => {
                  const meta = GUEST_STATUS_META[guest.status];
                  return (
                    <span key={guest.id} className={`chip border text-[9.5px] ${meta.chip}`} data-testid="share-guest-chip">
                      {guest.name}: {meta.label}
                    </span>
                  );
                })}
              </div>
            )}
          </section>
        )}

        <section className="mt-2 rounded-2xl border border-brand-100 bg-white p-3.5 shadow-card" data-testid="share-link-mode">
          <p className="flex items-center gap-1 text-[12px] font-extrabold text-brand">
            <Sparkles size={12} /> {t('share.linkTitle')}
          </p>
          <p className="mt-1 text-[10.5px] leading-relaxed text-ink-mute">{t('share.linkDesc1')}</p>
          <p className="mt-1 text-[10.5px] leading-relaxed text-ink-mute">{t('share.linkDesc2')}</p>
          {linkTrim && (
            <p className="mt-1.5 rounded-lg bg-[#FFF9EC] px-2 py-1.5 text-[10px] leading-relaxed text-[#7A5A12]" data-testid="share-link-trim">
              {t('share.linkTrim', { dropped: linkTrim.dropped })}
            </p>
          )}
          {canJoin && !user && (
            <button
              type="button"
              onClick={signInWithGoogle}
              className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#E5E8EB] bg-white py-2.5 text-[11.5px] font-bold text-ink-soft"
              data-testid="share-google"
            >
              <LogIn size={12} /> {t('share.googleBeta')}
            </button>
          )}
        </section>

        {/*
          인쇄(PDF 저장)용 — 화면에서는 숨기고 인쇄에서만 보인다.
          비로그인으로 링크를 받은 사람도 일정표를 종이/PDF로 가질 수 있다(v23.20 ②-4).
        */}
        <section className="print-area hidden print:block" data-testid="share-print-area">
          <h1 className="text-[20px] font-extrabold text-ink">{maskSecretText(plan.title)}</h1>
          <p className="mt-1 text-[12px] text-ink-mute">
            {planDateLine(plan)}
            {plan.destination ? ` · ${planDestinationLabel(plan)}` : ''}
            {' · '}
            {tr(`장소 ${items.length}곳`, `${items.length} places`)}
          </p>
          {plan.memo && <p className="mt-1.5 text-[11px] text-ink-soft">{maskSecretText(plan.memo)}</p>}
          {Array.from({ length: days }, (_, idx) => idx + 1).map((d) => {
            const list = items
              .filter((item) => item.day_index === d)
              .sort(compareDayItems);
            const locatedCount = list.filter((item) => realCoordsOf(item)).length;
            return (
              <div key={`print-day-${d}`} className="mt-3 break-inside-avoid">
                <p className="rounded bg-[#F2F4F6] px-2 py-1 text-[11.5px] font-bold text-ink">
                  Day {d} · {formatShort(addDays(plan.start_date, d - 1))}
                  {list.length > 0 ? ` · ${tr(`장소 ${list.length}곳`, `${list.length} places`)}` : ''}
                  {list.length > locatedCount ? tr(` (지도 ${locatedCount}곳)`, ` (${locatedCount} on map)`) : ''}
                </p>
                {list.length === 0 ? (
                  <p className="mt-1 text-[11px] text-ink-faint">{t('share.emptyDay')}</p>
                ) : (
                  <div className="mt-1 space-y-0.5">
                    {list.map((item) => (
                      <p key={`print-${item.id}`} className="text-[11.5px] text-ink-soft">
                        <strong className={item.time ? 'tabular-nums' : 'text-ink-faint'}>{timeText(item.time)}</strong>{' '}
                        {maskSecretText(item.title)}
                        {item.address ? <span className="text-ink-faint"> · {item.address}</span> : ''}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
          <p className="mt-3 border-t border-[#E2E5E9] pt-2 text-[10px] text-ink-faint">
            {tr('모아플랜 (MoaPlan)', 'MoaPlan')}
          </p>
        </section>
      </main>

      {/* 하단 고정 단일 CTA — 지도 조작(z-500)·크기 핸들(z-600)보다 위, 시트(z-900)보다 아래(v23.13) */}
      <div className="fixed inset-x-0 bottom-0 z-[700] flex justify-center">
        <div className="safe-bottom w-full max-w-[480px] border-t border-[#EEF1F5] bg-white/95 px-4 pt-2.5 backdrop-blur-md">
          {isOwner ? (
            <button type="button" className="btn-primary" onClick={() => navigate(`/plan/${plan.id}`)}>
              <Pencil size={16} /> {t('share.ctaEdit')}
            </button>
          ) : fromLink ? (
            <button type="button" className="btn-primary" onClick={goSignIn}>
              <Sparkles size={16} /> {t('share.ctaStart')}
            </button>
          ) : isMember || joinedName ? (
            <button type="button" className="btn-primary" onClick={() => navigate(`/plan/${plan.id}`)} data-testid="share-open-plan">
              <CheckCircle2 size={16} /> {tr('참여 중 · 내 일정에서 열기', 'Joined · open in my plans')}
            </button>
          ) : (
            <button
              type="button"
              className="btn-primary"
              onClick={() => void joinWithNickname()}
              disabled={joining}
              data-testid="share-accept-cta"
            >
              <UserPlus size={16} />
              {joining
                ? tr('참여하는 중…', 'Joining…')
                : user?.handle && !user.needs_setup
                  ? tr(`${user.name}님으로 참여`, `Join as ${user.name}`)
                  : nickname.trim()
                    ? t('share.joinNow', { name: nickname.trim() })
                    : t('share.joinPlain')}
            </button>
          )}
        </div>
      </div>

      <Sheet
        open={copyOpen}
        onClose={() => setCopyOpen(false)}
        title={tr('내 일정으로 복사', 'Copy to my plans')}
        subtitle={tr(
          '장소·시간표·체크리스트가 그대로 복사돼요. 정산 내역은 복사되지 않아요.',
          'Places, times and the checklist come along. Settlement records do not.',
        )}
        footer={
          <button type="button" className="btn-primary" disabled={copying} onClick={copyPlan}>
            {copying ? tr('복사 중…', 'Copying…') : tr('복사하고 시작하기', 'Copy and get started')}
          </button>
        }
      >
        <div className="rounded-2xl bg-[#F7F8FA] p-4 pb-3">
          <p className="text-[13.5px] font-bold text-ink">{maskSecretText(plan.title)}</p>
          <p className="mt-1 text-[11.5px] text-ink-mute">{planDateLine(plan)}</p>
          <div className="mt-2 flex items-center gap-3 text-[11px] text-ink-mute">
            <span>{tr(`장소 ${items.length}개`, `${items.length} places`)}</span>
            <span>{tr(`체크리스트 ${plan.checklist?.length ?? 0}개`, `${plan.checklist?.length ?? 0} checklist items`)}</span>
            <span>Day {days}</span>
          </div>
        </div>
        {!user && (
          <p className="mt-3 rounded-xl bg-[#EEF5FF] p-3 text-[11.5px] leading-relaxed text-brand-700">
            {tr(
              '복사하려면 Google로 로그인해 주세요. 둘러보기로 시작한 상태라면 그대로 복사할 수 있어요.',
              'Sign in with Google to copy. If you started with the tour, you can copy as-is.',
            )}
          </p>
        )}
      </Sheet>
    </div>
  );
}

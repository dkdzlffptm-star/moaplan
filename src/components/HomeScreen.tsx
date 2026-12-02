import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  CalendarPlus,
  Check,
  ChevronRight,
  CloudDownload,
  Crown,
  MailPlus,
  MapPin,
  Plus,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import { Logo } from './Logo';
import { BottomNav } from './BottomNav';
import { usePro } from '../lib/pro';
import { ProModal } from './ProModal';
import { useToast } from './ui/Toast';
import { db, dataMode } from '../services/db';
import { supabase, supabaseEnabled } from '../services/supabaseClient';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { navigate } from '../lib/router';
import { formatDay, formatRange, dday, todayISO } from '../lib/date';
import { t, useLang, useTranslate } from '../lib/i18n';
import { OFFLINE_PACK_EVENT, listOfflinePacks, type OfflinePackMeta } from '../lib/offlinePack';
import type { AppUser, Plan, PlanInvite } from '../types';

type Filter = 'all' | 'daily' | 'travel';

const FILTERS: { value: Filter; labelKey: string }[] = [
  { value: 'all', labelKey: 'home.filterAll' },
  { value: 'daily', labelKey: 'home.filterDaily' },
  { value: 'travel', labelKey: 'home.filterTravel' },
];

function DdayBadge({ plan }: { plan: Plan }) {
  const info = dday(plan.start_date, plan.end_date);
  const tone =
    info.tone === 'today'
      ? 'bg-brand text-white'
      : info.tone === 'ongoing'
        ? 'bg-[#E8F7EF] text-[#0F8A4B]'
        : info.tone === 'upcoming'
          ? 'bg-[#EEF5FF] text-brand-700'
          : 'bg-[#F2F4F6] text-ink-mute';
  return <span className={`chip ${tone} font-extrabold`}>{info.label}</span>;
}

function PlanCard({ plan, count, isShared, onOpen }: { plan: Plan; count: number; isShared: boolean; onOpen: () => void }) {
  // 포토북 대표사진(★)이 있으면 이모지 대신 그 사진을 카드 썸네일로 보여 준다.
  const cover = plan.cover_photo_id
    ? (plan.photos ?? []).find((p) => p.id === plan.cover_photo_id && p.data_url)
    : undefined;
  // 저장소 정리 등으로 사진 데이터가 사라졌으면 깨진 이미지 대신 이모지를 보여 준다.
  const [coverBroken, setCoverBroken] = useState(false);
  return (
    <button type="button" onClick={onOpen} className="list-card press w-full p-4 text-left">
      <div className="flex items-start gap-3.5">
        <div className="flex h-[54px] w-[54px] shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-[#EEF5FF] to-[#F4F0FF] text-[26px]">
          {cover?.data_url && !coverBroken ? (
            <img
              src={cover.data_url}
              alt={cover.caption || plan.title}
              className="h-full w-full object-cover object-top"
              data-testid="plan-cover-thumb"
              onError={() => setCoverBroken(true)}
            />
          ) : (
            plan.emoji
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <DdayBadge plan={plan} />
            <span
              className={`chip ${
                plan.kind === 'travel' ? 'bg-[#EEF0FF] text-[#4B45C6]' : 'bg-[#F2F4F6] text-ink-soft'
              }`}
            >
              {plan.kind === 'travel' ? t('home.filterTravel') : t('home.filterDaily')}
            </span>
            {isShared && (
              <span className="chip bg-[#FFF4E5] text-[#9A6A00]" data-testid="plan-shared-badge">
                {t('home.sharedBadge')}
              </span>
            )}
          </div>
          <h3 className="mt-1.5 truncate text-[16px] font-bold tracking-tight text-ink">{plan.title}</h3>
          <p className="mt-0.5 truncate text-[12.5px] text-ink-mute">{formatRange(plan.start_date, plan.end_date)}</p>
          <div className="mt-2 flex items-center gap-3 text-[11.5px] font-medium text-ink-mute">
            {plan.destination && (
              <span className="inline-flex min-w-0 items-center gap-0.5">
                <MapPin size={11} className="shrink-0" />
                <span className="truncate">{plan.destination}</span>
              </span>
            )}
            <span className="inline-flex items-center gap-0.5">
              <CalendarPlus size={11} /> {t('home.itemCount', { count })}
            </span>
          </div>
        </div>
        <ChevronRight size={18} className="mt-4 shrink-0 text-ink-faint" />
      </div>
    </button>
  );
}

export function HomeScreen({
  user,
  onOpenPlan,
  onOpenSettings,
  onNewPlan,
  onOpenAi,
}: {
  user: AppUser;
  onOpenPlan: (plan: Plan) => void;
  onOpenSettings: () => void;
  onNewPlan: () => void;
  onOpenAi: () => void;
}) {
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [filter, setFilter] = useState<Filter>('all');
  const [proOpen, setProOpen] = useState(false);
  const [stashCount, setStashCount] = useState(0);
  /** 이 기기에 저장한 오프라인 팩 — 서버에 못 붙어도 여기서 일정으로 들어갈 수 있다. */
  const [offlinePacks, setOfflinePacks] = useState<OfflinePackMeta[]>(() => listOfflinePacks(user.id));
  const [invites, setInvites] = useState<PlanInvite[]>([]);
  const [inviteBusy, setInviteBusy] = useState<string | null>(null);
  const [guideOpen, setGuideOpen] = useState(() => {
    try {
      return localStorage.getItem('moaplan.guide.v1') !== 'done';
    } catch {
      return true;
    }
  });
  /** 일정이 이미 있는 사용자는 3단계 안내를 1줄로 접어 둔다(홈 밀도 정리). */
  const [guideExpanded, setGuideExpanded] = useState(false);
  const toast = useToast();
  const pro = usePro();
  const tr = useTranslate();
  useLang();

  const dismissGuide = () => {
    setGuideOpen(false);
    try {
      localStorage.setItem('moaplan.guide.v1', 'done');
    } catch {
      /* 저장을 못 해도 이번 화면에서는 닫힌다 */
    }
  };

  useEffect(() => {
    const refresh = () => setOfflinePacks(listOfflinePacks(user.id));
    window.addEventListener(OFFLINE_PACK_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(OFFLINE_PACK_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [user.id]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        let list = await db.listPlans();
        if (!alive) return;
        // 실서버 신규 사용자: 첫 화면이 비어 있지 않도록 기본 샘플 일정을 한 번만 만든다.
        if (list.length === 0 && dataMode === 'supabase') {
          const created = await db.seedStarterPlans().catch(() => 0);
          if (created > 0) {
            list = await db.listPlans();
            if (!alive) return;
          }
        }
        setPlans(list);
        db.listStashes()
          .then((rows) => {
            if (alive) setStashCount(rows.length);
          })
          .catch(() => undefined);
        const pairs = await Promise.all(
          list.map(async (plan) => [plan.id, (await db.listItems(plan.id)).length] as const),
        );
        if (!alive) return;
        setCounts(Object.fromEntries(pairs));
      } catch (error) {
        if (!alive) return;
        setPlans([]);
        // 오프라인이면 오류 토스트 대신 아래 '오프라인 저장한 일정' 카드로 안내한다.
        if (!(typeof navigator !== 'undefined' && !navigator.onLine)) {
          toast.show(error instanceof Error ? error.message : t('home.loadFail'), 'error');
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [toast]);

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

  const sorted = useMemo(() => {
    const today = todayISO();
    return [...(plans ?? [])].sort((a, b) => {
      const aPast = a.end_date < today ? 1 : 0;
      const bPast = b.end_date < today ? 1 : 0;
      if (aPast !== bPast) return aPast - bPast;
      return a.start_date.localeCompare(b.start_date);
    });
  }, [plans]);

  const visible = sorted.filter((p) => filter === 'all' || p.kind === filter);
  /** 초대만 받은 사용자는 시작 가이드 문구를 초대 일정 중심으로 바꾼다. */
  const allShared = (plans ?? []).length > 0 && (plans ?? []).every((p) => p.owner_id !== user.id);
  const upcoming = sorted.filter((p) => p.end_date >= todayISO()).length;
  /** v15: 가장 임박한 일정을 히어로 카드로 승격 — 목록에서는 중복 숨김 */
  const hero = sorted.find((p) => p.end_date >= todayISO()) ?? null;

  return (
    <div className="app-shell relative">
      <header className="safe-top sticky top-0 z-30 border-b border-[#EEF1F5]/70 bg-surface/90 px-4 pb-2.5 backdrop-blur-md">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Logo size={30} />
            <span className="text-[19px] font-extrabold tracking-tight text-ink">{t('app.name')}</span>
            <button
              type="button"
              onClick={() => setProOpen(true)}
              className="inline-flex items-center gap-0.5 rounded-full bg-brand-50 px-2 py-[3px] text-[9.5px] font-extrabold tracking-wider text-brand"
              aria-label={t('home.proLabel')}
            >
              <Crown size={9} strokeWidth={2.6} /> {pro ? t('home.proUsing') : tr('여행 패스', 'Travel Pass')}
            </button>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="rounded-full p-2 text-ink-soft transition-colors active:bg-[#EBEEF2]"
            aria-label={t('home.settings')}
          >
            <Settings size={20} />
          </button>
        </div>
      </header>

      <main className="flex-1 px-4 pb-[calc(env(safe-area-inset-bottom,0px)+150px)]">
        <section className="pt-4">
          <p className="text-[12.5px] font-medium text-ink-mute">{formatDay(todayISO())}</p>
          <h1 className="mt-0.5 text-[22px] font-extrabold leading-tight tracking-tight text-ink">
            {user.is_guest ? t('home.greetingGuest') : t('home.greeting', { name: user.name })}
          </h1>
          <p className="mt-1 text-[12.5px] text-ink-mute">
            {t('home.statsPrefix')}
            <span className="font-bold text-brand">{upcoming}</span>
            {t('home.statsSuffix', { total: plans?.length ?? 0 })}
          </p>
        </section>

        {invites.length > 0 && (
          <section className="mt-3 space-y-2" data-testid="home-invites">
            <p className="flex items-center gap-1.5 text-[12.5px] font-extrabold text-ink">
              <MailPlus size={14} className="text-brand" /> {tr('초대받은 일정', 'Invitations')}
              <span className="rounded-full bg-brand-50 px-1.5 py-0.5 text-[10px] font-extrabold text-brand">{invites.length}</span>
            </p>
            {invites.map((invite) => (
              <div key={invite.id} className="card p-3.5" data-testid="invite-card">
                <div className="flex items-start gap-2.5">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#EEF5FF] to-[#F4F0FF] text-[22px]">
                    {invite.emoji}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14.5px] font-extrabold text-ink">{invite.title}</p>
                    <p className="mt-0.5 truncate text-[11px] text-ink-mute">{formatRange(invite.start_date, invite.end_date)}</p>
                    <p className="mt-1 truncate text-[10.5px] font-semibold text-brand">
                      {invite.inviter_name}
                      {invite.inviter_handle ? <span className="font-bold"> @{invite.inviter_handle}</span> : null}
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

        {guideOpen && plans !== null && plans.length > 0 && (
          <section className="mt-3 rounded-2xl border border-[#DCE9FF] bg-white p-3 shadow-card" data-testid="start-guide">
            <div className="flex items-center gap-2">
              <p className="min-w-0 flex-1 truncate text-[12.5px] font-extrabold text-ink">
                {allShared ? t('home.guideTitleShared') : t('home.guideTitle')}
              </p>
              {!guideExpanded && (
                <button
                  type="button"
                  onClick={dismissGuide}
                  className="shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-bold text-ink-mute active:bg-[#F2F4F6]"
                >
                  {t('home.guideDone')}
                </button>
              )}
              <button
                type="button"
                onClick={() => setGuideExpanded((v) => !v)}
                className="shrink-0 rounded-full bg-brand-50 px-2 py-0.5 text-[10.5px] font-bold text-brand"
                aria-expanded={guideExpanded}
                data-testid="guide-toggle"
              >
                {guideExpanded ? tr('접기', 'Hide') : tr('3단계 보기', 'Show steps')}
              </button>
              <button
                type="button"
                onClick={dismissGuide}
                className="shrink-0 rounded-full p-1 text-ink-faint active:bg-[#F2F4F6]"
                aria-label={t('home.guideClose')}
              >
                ✕
              </button>
            </div>
            {guideExpanded && (
              <>
                <p className="mt-1 text-[10.5px] text-ink-mute">{t('home.guideSub')}</p>
                <ol className="mt-2 space-y-1.5">
                  {[t('home.guideStep1'), t('home.guideStep2'), t('home.guideStep3')].map((step, idx) => (
                    <li key={step} className="flex items-start gap-2 text-[11.5px] leading-relaxed text-ink-soft">
                      <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-brand-50 text-[9px] font-extrabold text-brand">
                        {idx + 1}
                      </span>
                      {step}
                    </li>
                  ))}
                </ol>
              </>
            )}
            {guideExpanded && (
            <div className="mt-2 flex gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const first = plans[0];
                  if (first) onOpenPlan(first);
                  dismissGuide();
                }}
                className="flex-1 rounded-xl bg-brand py-2 text-[11.5px] font-bold text-white"
              >
                {t('home.guideOpen')}
              </button>
              <button type="button" onClick={dismissGuide} className="rounded-xl bg-[#F2F4F6] px-3 py-2 text-[11.5px] font-bold text-ink-soft">
                {t('home.guideDone')}
              </button>
            </div>
            )}
          </section>
        )}

        {hero && plans !== null && (
          <button
            type="button"
            onClick={() => onOpenPlan(hero)}
            className="hero-card press mt-3.5 block w-full text-left"
            data-testid="home-hero"
          >
            <span className="flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <DdayBadge plan={hero} />
                <span
                  className={`chip ${hero.kind === 'travel' ? 'bg-[#EEF0FF] text-[#4B45C6]' : 'bg-subtle text-ink-soft'}`}
                >
                  {hero.kind === 'travel' ? t('home.filterTravel') : t('home.filterDaily')}
                </span>
                {hero.owner_id !== user.id && (
                  <span className="chip bg-[#FFF4E5] text-[#9A6A00]" data-testid="plan-shared-badge">
                    {t('home.sharedBadge')}
                  </span>
                )}
              </span>
              <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-brand">
                {t('home.upcoming')}
                <ChevronRight size={13} />
              </span>
            </span>
            <div className="mt-2.5 flex items-center gap-2.5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-box bg-gradient-to-br from-brand-50 to-[#F4F0FF] text-[24px]">
                {hero.emoji}
              </span>
              <span className="min-w-0 flex-1">
                <h3 className="truncate text-[18px] font-extrabold leading-snug tracking-[-0.02em] text-ink">
                  {hero.title}
                </h3>
                <span className="mt-0.5 block truncate text-[12px] font-medium text-ink-mute">
                  {formatRange(hero.start_date, hero.end_date)}
                  {hero.destination ? ` · ${hero.destination}` : ''}
                </span>
              </span>
            </div>
            <span className="mt-3 flex items-center gap-1.5 rounded-box bg-subtle px-3 py-2 text-[11.5px] font-semibold text-ink-soft">
              <MapPin size={12} className="shrink-0 text-brand" />
              <span className="truncate">{t('home.itemCount', { count: counts[hero.id] ?? 0 })}</span>
            </span>
          </button>
        )}

        {offlinePacks.length > 0 && (
          <section className="mt-2.5 rounded-[16px] border border-[#DCE7F7] bg-[#F4F9FF] p-2.5" data-testid="home-offline-packs">
            <div className="flex items-center gap-1.5 px-0.5">
              <CloudDownload size={12} className="text-[#1B6BE8]" />
              <span className="text-[11px] font-extrabold text-[#1B6BE8]">{tr('오프라인 저장한 일정', 'Saved offline')}</span>
              <span className="ml-auto text-[9.5px] font-bold text-[#1B6BE8]/70">{tr('인터넷 없이 열려요', 'opens without internet')}</span>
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
                    <span className="block truncate text-[11.5px] font-bold text-ink">{pack.title}</span>
                    <span className="block truncate text-[9.5px] text-ink-mute">
                      {pack.startDate} ~ {pack.endDate} · {tr(`장소 ${pack.placeCount}곳`, `${pack.placeCount} places`)}
                    </span>
                  </span>
                  <span className="shrink-0 text-[10px] font-bold text-[#1B6BE8]">{tr('열기', 'Open')} ›</span>
                </button>
              ))}
              {offlinePacks.length > 2 && (
                <p className="px-1 text-[9.5px] text-ink-faint">{tr(`외 ${offlinePacks.length - 2}개`, `+${offlinePacks.length - 2} more`)}</p>
              )}
            </div>
          </section>
        )}

        {/* 빠른 시작 2타일 — 기존 대형 배너 2개를 50:50으로 압축 (v15) */}
        <div className="mt-2.5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onOpenAi}
            className="list-card press flex min-h-[96px] flex-col justify-between p-3.5 text-left"
            data-testid="home-quick-ai"
          >
            <span className="flex w-full items-center justify-between">
              <span className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-brand text-white">
                <Sparkles size={16} />
              </span>
              <span className="rounded-full bg-surface px-1.5 py-0.5 text-[9.5px] font-extrabold text-brand">{tr('무료', 'Free')}</span>
            </span>
            <span className="mt-2.5 block">
              <span className="block text-[13.5px] font-extrabold text-ink">{t('home.aiTitle')}</span>
              <span className="mt-0.5 line-clamp-1 block text-[11px] text-ink-mute">{t('home.aiDesc')}</span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/stash')}
            className="list-card press flex min-h-[96px] flex-col justify-between p-3.5 text-left"
            data-testid="home-quick-stash"
          >
            <span className="flex w-full items-center justify-between">
              <span className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-warn-soft text-warn">
                <Bookmark size={16} />
              </span>
              <span className="tnum text-[11px] font-bold text-ink-mute">
                {stashCount}
                {t('home.stashUnit')}
              </span>
            </span>
            <span className="mt-2.5 block">
              <span className="block text-[13.5px] font-extrabold text-ink">{t('home.stashTitle')}</span>
              <span className="mt-0.5 line-clamp-1 block text-[11px] text-ink-mute">{t('home.stashSub')}</span>
            </span>
          </button>
        </div>

        <div className="sticky top-[calc(env(safe-area-inset-top,0px)+56px)] z-20 -mx-4 mt-4 bg-surface/95 px-4 py-2 backdrop-blur-md">
          <div className="seg grid-cols-3">
            {FILTERS.map((f) => {
              const count = f.value === 'all' ? sorted.length : sorted.filter((p) => p.kind === f.value).length;
              const active = filter === f.value;
              return (
                <button
                  key={f.value}
                  type="button"
                  onClick={() => setFilter(f.value)}
                  className="seg-item"
                  data-active={active}
                >
                  {t(f.labelKey)}
                  <span className={`tnum text-[11px] font-semibold ${active ? 'text-brand' : 'text-ink-faint'}`}>{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        <section className="mt-1.5 space-y-2.5">
          {plans === null && (
            <>
              {[0, 1, 2].map((i) => (
                <div key={i} className="card flex animate-pulse items-start gap-3.5 p-4">
                  <div className="h-[54px] w-[54px] rounded-2xl bg-[#EEF1F5]" />
                  <div className="flex-1 space-y-2 pt-1">
                    <div className="h-3 w-24 rounded bg-[#EEF1F5]" />
                    <div className="h-4 w-44 rounded bg-[#EEF1F5]" />
                    <div className="h-3 w-32 rounded bg-[#EEF1F5]" />
                  </div>
                </div>
              ))}
            </>
          )}

          {plans !== null && visible.length === 0 && (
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
            </div>
          )}

          {visible.map((plan) =>
            plan.id === hero?.id && (filter === 'all' || plan.kind === filter) ? null : (
              <PlanCard
                key={plan.id}
                plan={plan}
                count={counts[plan.id] ?? 0}
                isShared={plan.owner_id !== user.id}
                onOpen={() => onOpenPlan(plan)}
              />
            ),
          )}
        </section>

        <p className="mt-6 text-center text-[10.5px] leading-relaxed text-ink-faint">
          {dataMode === 'demo' ? t('home.footerDemo') : t('home.footerLive')}
        </p>
      </main>

      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom,0px)+58px)] z-40 flex justify-center">
        <div className="flex w-full max-w-[480px] justify-end px-4 pb-3">
          <button
            type="button"
            onClick={onNewPlan}
            className="pointer-events-auto flex items-center gap-1.5 rounded-full bg-brand px-4 py-3.5 text-[14.5px] font-bold text-white shadow-fab transition-transform active:scale-[0.97]"
          >
            <Plus size={18} strokeWidth={2.6} /> {t('home.newPlan')}
          </button>
        </div>
      </div>

      <BottomNav active="home" />
      <ProModal open={proOpen} onClose={() => setProOpen(false)} />
    </div>
  );
}

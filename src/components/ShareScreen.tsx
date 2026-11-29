import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronLeft, Copy, Heart, LogIn, MapPin, Pencil, Plane, Share2, Sparkles, UserPlus } from 'lucide-react';
import { Logo } from './Logo';
import { Sheet } from './ui/Sheet';
import { useToast } from './ui/Toast';
import { db, dataMode } from '../services/db';
import { CATEGORY_META, GUEST_STATUS_META, type AppUser, type Plan, type PlanItem } from '../types';
import { addDays, dayCount, formatRange, formatShort } from '../lib/date';
import { copyText, won } from '../lib/format';
import { navigate, sharePayloadCode, shareUrl } from '../lib/router';
import { decodeShareSnapshot } from '../lib/sharePayload';
import { categoryLabel, t, useLang, useTranslate } from '../lib/i18n';
import { LanguageSwitch } from './LoginScreen';

export function ShareScreen({
  slug,
  user,
  onBack,
}: {
  slug: string;
  user: AppUser | null;
  onBack: () => void;
}) {
  const toast = useToast();
  useLang();
  const tr = useTranslate();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [items, setItems] = useState<PlanItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);
  /** 링크에 실린 일정 코드가 잘려 풀리지 않은 경우(카톡 복사 중 유실 등) */
  const [linkBroken, setLinkBroken] = useState(false);
  const [day, setDay] = useState(1);
  const [liked, setLiked] = useState<Record<string, boolean>>({});
  const [copyOpen, setCopyOpen] = useState(false);
  const [copying, setCopying] = useState(false);
  const [guestName, setGuestName] = useState('');
  const [joinedName, setJoinedName] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  /** 이미 이 일정의 참여자인지 (수락 후 true) */
  const [isMember, setIsMember] = useState(false);
  /** 데모에서 ?d= 스냅샷으로 열린 링크(서버에 없는 일정)인지 */
  const [fromLink, setFromLink] = useState(false);
  /** 긴 일정이라 링크에 메모·좌표를 줄이거나 일부 장소를 빼고 담은 경우 */
  const [linkTrim, setLinkTrim] = useState<{ trimmed: boolean; dropped: number } | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const found = await db.getPlanBySlug(slug);
        if (!alive) return;
        if (found && found.is_public) {
          setPlan(found);
          const list = await db.listItems(found.id);
          if (alive) setItems(list);
          if (user) {
            const members = await db.listMembers(found.id).catch(() => []);
            if (alive) setIsMember(members.some((m) => m.is_me));
          }
          return;
        }
        // 다른 기기·브라우저(데모)에서는 DB에 일정이 없다 → 링크에 담긴 스냅샷으로 연다.
        const code = sharePayloadCode();
        if (code) {
          const snapshot = await decodeShareSnapshot(code, slug);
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

  const days = plan ? dayCount(plan.start_date, plan.end_date) : 1;
  const dayItems = useMemo(
    () => items.filter((i) => i.day_index === day).sort((a, b) => a.sort_order - b.sort_order || a.time.localeCompare(b.time)),
    [items, day],
  );
  const totalLikes = items.reduce((sum, i) => sum + i.likes, 0);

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

  const copyPlan = async () => {
    if (!plan) return;
    if (!user) {
      toast.show(tr('로그인하면 이 일정을 내 일정으로 복사할 수 있어요.', 'Sign in to copy this plan to your own.'));
      navigate('/login');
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

  const joinLive = async () => {
    if (!plan) return;
    if (fromLink) {
      toast.show(tr('참여 확인은 일정을 만든 사람과 같은 서버에 연결되면 지원돼요.', 'Attendance check needs the same server as the plan owner.'));
      return;
    }
    const name = guestName.trim();
    if (!name) {
      toast.show(tr('참여 확인에 표시할 이름을 적어 주세요.', 'Enter the name to show for your attendance.'), 'error');
      return;
    }
    setJoining(true);
    try {
      const updated = await db.joinSharedPlan(plan.share_slug, name, '친구');
      if (updated) setPlan(updated);
      setJoinedName(name);
      setGuestName('');
      toast.show(`${name}님 참여를 확인했어요 · 주최자 약속 라이브에 바로 반영돼요.`, 'success');
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '참여 확인에 실패했어요.', 'error');
    } finally {
      setJoining(false);
    }
  };

  /** 로그인한 사용자를 일정 참여자로 등록한다(내 일정에도 추가됨). */
  const acceptInvite = async () => {
    if (!plan) return;
    if (!user) {
      sessionStorage.setItem('moaplan.pendingShare', plan.share_slug);
      navigate('/login');
      return;
    }
    setJoining(true);
    try {
      const updated = await db.acceptPlanInvite(plan.share_slug);
      if (updated) setPlan(updated);
      setIsMember(true);
      toast.show(
        tr('일정에 참여했어요. 내 일정에도 추가됐어요!', 'You joined the plan. It is in your plans too!'),
        'success',
      );
      navigate(`/plan/${plan.id}`);
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('일정을 수락하지 못했어요.', 'Could not accept the invite.'), 'error');
    } finally {
      setJoining(false);
    }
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
            ? tr(
                '링크가 일부 잘렸거나 만료된 것 같아요. 보낸 사람에게 링크를 다시 받아 주세요.',
                'Part of the link was lost, or it expired. Please ask the sender for a fresh link.',
              )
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

  const isOwner = user?.id === plan.owner_id;

  return (
    <div className="app-shell relative">
      <header className="safe-top sticky top-0 z-30 flex items-center gap-2 border-b border-[#EEF1F5]/70 bg-surface/90 px-3 pb-2 backdrop-blur-md">
        <button type="button" onClick={onBack} className="rounded-full p-2 text-ink-soft active:bg-[#EBEEF2]" aria-label="뒤로">
          <ChevronLeft size={21} />
        </button>
        <button type="button" onClick={() => navigate('/')} className="flex shrink-0 items-center gap-1.5">
          <Logo size={24} />
          <span className="hidden text-[15px] font-extrabold text-ink min-[380px]:inline">{t('app.name')}</span>
        </button>
        <span className="ml-auto hidden rounded-full bg-[#EEF5FF] px-2.5 py-1 text-[10.5px] font-bold text-brand min-[400px]:inline">{t('share.shared')}</span>
        <LanguageSwitch className="ml-1 shrink-0" />
        {!user && (
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="flex shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-1.5 text-[11px] font-bold text-ink-soft shadow-sm"
          >
            <LogIn size={12} /> {t('share.signIn')}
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
            <span>
              {t('share.linkDroppedBanner', { dropped: linkTrim.dropped })}
            </span>
          </div>
        )}
        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#3186FF] to-[#1B63DE] p-4 text-white shadow-float">
          <span className="pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-full bg-white/10" />
          <div className="flex items-start gap-3">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-[28px] ring-1 ring-white/25">
              {plan.emoji}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1 text-[10.5px] font-semibold text-white/75">
                <Sparkles size={11} /> {plan.kind === 'travel' ? t('share.travel') : t('share.daily')}
              </div>
              <h1 className="mt-1 text-[19px] font-extrabold leading-snug tracking-tight">{plan.title}</h1>
              <p className="mt-1 text-[11.5px] text-white/80">{formatRange(plan.start_date, plan.end_date)}</p>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-white/80">
                {plan.destination && (
                  <span className="inline-flex items-center gap-0.5">
                    <MapPin size={10} /> {plan.destination}
                  </span>
                )}
                <span>{t('share.places', { count: items.length })}</span>
                <span className="inline-flex items-center gap-0.5">
                  <Heart size={10} /> {totalLikes}
                </span>
              </div>
            </div>
          </div>
          {plan.memo && <p className="mt-3 rounded-xl bg-white/10 p-2.5 text-[11px] leading-relaxed text-white/85">{plan.memo}</p>}
        </section>

        <section className="mt-2 rounded-2xl border border-brand-100 bg-white p-3.5 shadow-card" data-testid="share-link-mode">
          <p className="flex items-center gap-1 text-[12px] font-extrabold text-brand">
            <Sparkles size={12} /> {t('share.linkTitle')}
          </p>
          <p className="mt-1 text-[10.5px] leading-relaxed text-ink-mute">
            {t('share.linkDesc1')}
          </p>
          <p className="mt-1 text-[10.5px] leading-relaxed text-ink-mute">
            {t('share.linkDesc2')}
          </p>
          {linkTrim && (
            <p className="mt-1.5 rounded-lg bg-[#FFF9EC] px-2 py-1.5 text-[10px] leading-relaxed text-[#7A5A12]" data-testid="share-link-trim">
              {t('share.linkTrim', { dropped: linkTrim.dropped })}
            </p>
          )}
        </section>

        {!fromLink && (
        <section className="mt-2 rounded-2xl border border-rose-100 bg-white p-3.5 shadow-card" data-testid="share-live-panel">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-1 text-[12px] font-extrabold text-rose-600">
              <span className="h-2 w-2 animate-pulse rounded-full bg-rose-500" /> 약속 라이브 · 참여 확인
            </p>
            <span className="text-[10px] font-semibold text-ink-faint">{(plan.share_guests ?? []).length}명 공유됨</span>
          </div>
          <p className="mt-1 text-[10.5px] leading-relaxed text-ink-mute">
            {dataMode === 'supabase'
              ? tr(
                  '로그인한 내 계정으로 일정에 참여하면 내 일정에도 추가되고, 서로의 상태가 실시간으로 보여요.',
                  'Join with your account: the plan is added to your plans and each other\'s status updates live.',
                )
              : tr(
                  '이름을 적고 확인하면 일정 주최자의 약속 라이브에 ‘확인함’으로 자동 반영돼요. (1인 1회)',
                  'Enter your name and the host sees you as confirmed in the live schedule. (once per person)',
                )}
          </p>
          {dataMode === 'demo' && (
            <p className="mt-1.5 rounded-lg bg-[#FFF9EC] px-2 py-1.5 text-[9.5px] leading-relaxed text-[#7A5A12]">
              데모 안내: 실시간 반영은 같은 기기·브라우저에서만 확인돼요. 정식 출시 후 여러 폰에서 함께 반영됩니다.
            </p>
          )}
          {dataMode === 'supabase' ? (
            isOwner ? (
              <p className="mt-2 rounded-lg bg-[#F2F4F6] px-2 py-1.5 text-[10.5px] font-semibold text-ink-soft">
                {tr('내가 만든 일정이에요. 참여자는 아래 목록에 표시돼요.', 'This is your plan. Participants appear below.')}
              </p>
            ) : isMember ? (
              <p className="mt-2 flex items-center gap-1 rounded-lg bg-[#E8F7EF] px-2 py-1.5 text-[11px] font-bold text-[#0F8A4B]" data-testid="share-already-member">
                <CheckCircle2 size={12} /> {tr('이미 참여 중이에요 · 내 일정에서 볼 수 있어요', 'Already joined · open it from your plans')}
              </p>
            ) : (
              <button
                type="button"
                onClick={() => void acceptInvite()}
                disabled={joining}
                className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl bg-rose-500 py-2.5 text-[12.5px] font-bold text-white disabled:opacity-50"
                data-testid="share-accept"
              >
                <UserPlus size={13} />
                {joining
                  ? tr('참여하는 중…', 'Joining…')
                  : user
                    ? tr('일정 수락(참여하기)', 'Accept plan (join)')
                    : tr('로그인하고 일정 수락', 'Sign in and join')}
              </button>
            )
          ) : (
            <div className="mt-2 flex gap-1.5">
              <input
                className="input py-2.5 text-[14px]"
                placeholder="내 이름 (예: 지민)"
                value={guestName}
                maxLength={20}
                onChange={(e) => setGuestName(e.target.value)}
                aria-label="참여 확인 이름"
                data-testid="share-join-name"
              />
              <button
                type="button"
                onClick={() => void joinLive()}
                disabled={joining}
                className="flex shrink-0 items-center gap-1 rounded-xl bg-rose-500 px-3 py-2.5 text-[11.5px] font-bold text-white disabled:opacity-50"
                data-testid="share-join"
              >
                <UserPlus size={12} /> {joining ? '확인 중…' : '참여 확인'}
              </button>
            </div>
          )}
          {joinedName && (
            <p className="mt-2 flex items-center gap-1 rounded-lg bg-[#E8F7EF] px-2 py-1.5 text-[11px] font-bold text-[#0F8A4B]" data-testid="share-joined">
              <CheckCircle2 size={12} /> {joinedName}님 참여 확인 완료 · 약속 라이브에 반영됐어요
            </p>
          )}
          {(plan.share_guests ?? []).length > 0 && (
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

        {(plan.flights ?? []).length > 0 && (
          <div className="mt-2 space-y-1.5 rounded-2xl bg-gradient-to-r from-[#0B1220] to-[#132B52] p-3 text-white">
            <p className="flex items-center gap-1 text-[11px] font-bold text-brand-100">
              <Plane size={12} /> 항공편
            </p>
            {plan.flights.map((fl) => (
              <p key={fl.id} className="text-[11px] text-white/85">
                <strong className="font-mono">{fl.code}</strong> {fl.dep_airport} {fl.dep_time} → {fl.arr_airport} {fl.arr_time}
              </p>
            ))}
          </div>
        )}

        {(plan.pinned_info ?? []).length > 0 && (
          <div className="mt-2 rounded-2xl border border-amber-200/70 bg-amber-50/80 p-3">
            <p className="text-[11px] font-bold text-amber-900">📌 공용 정보</p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {plan.pinned_info.map((pi) => (
                <span key={pi.id} className="rounded-lg bg-white px-2 py-1 text-[10.5px] text-ink-soft">
                  <strong className="text-amber-800">{pi.label}</strong> {pi.value}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto pb-1">
          {Array.from({ length: days }, (_, idx) => idx + 1).map((d) => {
            const active = d === day;
            return (
              <button
                key={d}
                type="button"
                onClick={() => setDay(d)}
                className={`shrink-0 rounded-xl px-3.5 py-1.5 text-[12px] font-bold transition-colors ${
                  active ? 'bg-ink text-white' : 'bg-white text-ink-soft'
                }`}
              >
                Day {d}
                <span className={`ml-1 text-[9.5px] font-medium ${active ? 'text-white/60' : 'text-ink-faint'}`}>
                  {formatShort(addDays(plan.start_date, d - 1))}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-2 space-y-2">
          {dayItems.length === 0 && (
            <div className="rounded-2xl bg-white/70 px-5 py-10 text-center text-[12.5px] text-ink-mute">
              {t('share.emptyDay')}
            </div>
          )}
          {dayItems.map((item) => {
            const meta = CATEGORY_META[item.category];
            const isLiked = liked[item.id];
            return (
              <div key={item.id} className="flex items-start gap-2.5 rounded-2xl bg-white p-3.5 shadow-card">
                <div className="w-[42px] shrink-0 pt-0.5">
                  <span className="text-[12px] font-extrabold tabular-nums text-ink">{item.time}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <span className={`chip ${meta.badge}`}>
                    {meta.emoji} {categoryLabel(item.category)}
                  </span>
                  <h3 className="mt-1 text-[14px] font-bold leading-snug text-ink">{item.title}</h3>
                  {item.memo && <p className="mt-0.5 text-[11.5px] leading-relaxed text-ink-mute">{item.memo}</p>}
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
                  className={`flex shrink-0 flex-col items-center gap-0.5 rounded-xl px-1.5 py-1 ${
                    isLiked ? 'text-[#F04438]' : 'text-ink-faint'
                  }`}
                  aria-label={`${item.title} 좋아요`}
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

        <div className="mt-4 rounded-2xl bg-white p-3.5">
          <h3 className="text-[12.5px] font-bold text-ink">마음에 드는 장소에 좋아요를 눌러 주세요</h3>
          <p className="mt-1 text-[11.5px] leading-relaxed text-ink-mute">
            투표는 일정을 만든 사람에게 바로 반영돼요. 마음에 들면 내 일정으로 복사해서 자유롭게 고칠 수 있어요.
          </p>
          <button
            type="button"
            className="mt-2 flex items-center gap-1 text-[11.5px] font-semibold text-brand"
            onClick={async () => {
              const ok = await copyText(shareUrl(plan.share_slug));
              toast.show(ok ? t('share.copied') : t('share.copyFail'), ok ? 'success' : 'error');
            }}
          >
            <Copy size={12} /> {t('share.copyLink')}
          </button>
        </div>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-30 flex justify-center">
        <div className="safe-bottom w-full max-w-[480px] border-t border-[#EEF1F5] bg-white/95 px-4 pt-2.5 backdrop-blur-md">
          {isOwner ? (
            <button type="button" className="btn-primary" onClick={() => navigate(`/plan/${plan.id}`)}>
              <Pencil size={16} /> {t('share.ctaEdit')}
            </button>
          ) : fromLink ? (
            <button type="button" className="btn-primary" onClick={() => navigate('/login')}>
              <Sparkles size={16} /> {t('share.ctaStart')}
            </button>
          ) : dataMode === 'supabase' && isMember ? (
            <button type="button" className="btn-primary" onClick={() => navigate(`/plan/${plan.id}`)} data-testid="share-open-plan">
              <CheckCircle2 size={16} /> {tr('참여 중 · 내 일정에서 열기', 'Joined · open in my plans')}
            </button>
          ) : dataMode === 'supabase' ? (
            <button type="button" className="btn-primary" onClick={() => void acceptInvite()} disabled={joining} data-testid="share-accept-cta">
              <UserPlus size={16} />
              {joining
                ? tr('참여하는 중…', 'Joining…')
                : user
                  ? tr('일정 수락(참여하기)', 'Accept plan (join)')
                  : tr('로그인하고 일정 수락', 'Sign in and join')}
            </button>
          ) : (
            <button type="button" className="btn-primary" onClick={() => setCopyOpen(true)}>
              <Share2 size={16} /> {t('share.ctaCopy')}
            </button>
          )}
        </div>
      </div>

      <Sheet
        open={copyOpen}
        onClose={() => setCopyOpen(false)}
        title="내 일정으로 복사"
        subtitle="장소·시간표·체크리스트가 그대로 복사돼요. 정산 내역은 복사되지 않아요."
        footer={
          <button type="button" className="btn-primary" disabled={copying} onClick={copyPlan}>
            {copying ? '복사 중…' : '복사하고 시작하기'}
          </button>
        }
      >
        <div className="rounded-2xl bg-[#F7F8FA] p-4 pb-3">
          <p className="text-[13.5px] font-bold text-ink">{plan.title}</p>
          <p className="mt-1 text-[11.5px] text-ink-mute">{formatRange(plan.start_date, plan.end_date)}</p>
          <div className="mt-2 flex items-center gap-3 text-[11px] text-ink-mute">
            <span>장소 {items.length}개</span>
            <span>체크리스트 {plan.checklist?.length ?? 0}개</span>
            <span>Day {days}</span>
          </div>
        </div>
        {!user && (
          <p className="mt-3 rounded-xl bg-[#EEF5FF] p-3 text-[11.5px] leading-relaxed text-brand-700">
            복사하려면 로그인이 필요해요. Google·카카오·애플 계정으로 3초 만에 시작할 수 있어요.
          </p>
        )}
      </Sheet>
    </div>
  );
}

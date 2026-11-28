import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BookmarkPlus,
  CalendarPlus,
  ChevronRight,
  Crown,
  MapPin,
  Plus,
  Settings,
  Sparkles,
} from 'lucide-react';
import { Logo } from './Logo';
import { BottomNav } from './BottomNav';
import { usePro } from '../lib/pro';
import { ProModal } from './ProModal';
import { useToast } from './ui/Toast';
import { db } from '../services/db';
import { navigate } from '../lib/router';
import { formatDay, formatRange, dday, todayISO } from '../lib/date';
import type { AppUser, Plan } from '../types';

type Filter = 'all' | 'daily' | 'travel';

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: '전체' },
  { value: 'daily', label: '일상' },
  { value: 'travel', label: '여행' },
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

function PlanCard({ plan, count, onOpen }: { plan: Plan; count: number; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className="card press w-full p-4 text-left">
      <div className="flex items-start gap-3.5">
        <div className="flex h-[54px] w-[54px] shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#EEF5FF] to-[#F4F0FF] text-[26px]">
          {plan.emoji}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <DdayBadge plan={plan} />
            <span
              className={`chip ${
                plan.kind === 'travel' ? 'bg-[#EEF0FF] text-[#4B45C6]' : 'bg-[#F2F4F6] text-ink-soft'
              }`}
            >
              {plan.kind === 'travel' ? '여행' : '일상'}
            </span>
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
              <CalendarPlus size={11} /> 항목 {count}개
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
  const toast = useToast();
  const pro = usePro();

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const list = await db.listPlans();
        if (!alive) return;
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
        toast.show(error instanceof Error ? error.message : '일정을 불러오지 못했어요.', 'error');
      }
    })();
    return () => {
      alive = false;
    };
  }, [toast]);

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
  const upcoming = sorted.filter((p) => p.end_date >= todayISO()).length;

  return (
    <div className="app-shell relative">
      <header className="safe-top sticky top-0 z-30 border-b border-[#EEF1F5]/70 bg-surface/90 px-4 pb-2.5 backdrop-blur-md">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Logo size={30} />
            <span className="text-[19px] font-extrabold tracking-tight text-ink">모아플랜</span>
            <button
              type="button"
              onClick={() => setProOpen(true)}
              className="inline-flex items-center gap-0.5 rounded-full bg-gradient-to-r from-[#3186FF] to-[#7B61FF] px-2 py-[3px] text-[9.5px] font-extrabold tracking-wider text-white shadow-sm"
              aria-label="PRO 요금제 보기"
            >
              <Crown size={9} strokeWidth={2.6} /> {pro ? 'PRO 이용중' : 'PRO'}
            </button>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="rounded-full p-2 text-ink-soft transition-colors active:bg-[#EBEEF2]"
            aria-label="설정"
          >
            <Settings size={20} />
          </button>
        </div>
      </header>

      <main className="flex-1 px-4 pb-[calc(env(safe-area-inset-bottom,0px)+96px)]">
        <section className="pt-4">
          <p className="text-[12.5px] font-medium text-ink-mute">{formatDay(todayISO())}</p>
          <h1 className="mt-0.5 text-[22px] font-extrabold leading-tight tracking-tight text-ink">
            {user.is_guest ? '오늘도 가볍게 모아볼까요?' : `${user.name}님, 오늘도 가볍게 모아볼까요?`}
          </h1>
          <p className="mt-1 text-[12.5px] text-ink-mute">
            다가오는 일정 <span className="font-bold text-brand">{upcoming}</span>개 · 전체 {plans?.length ?? 0}개
          </p>
        </section>

        <button
          type="button"
          onClick={onOpenAi}
          className="press relative mt-3.5 w-full overflow-hidden rounded-2xl bg-gradient-to-br from-[#3186FF] via-[#2B7CF6] to-[#1B63DE] p-4 text-left text-white shadow-float"
        >
          <span className="pointer-events-none absolute -right-6 -top-8 h-28 w-28 rounded-full bg-white/10" />
          <span className="pointer-events-none absolute -bottom-10 right-8 h-24 w-24 rounded-full bg-white/10" />
          <div className="relative flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25 backdrop-blur">
              <Sparkles size={22} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-[15.5px] font-extrabold">AI 10초 코스 생성</span>
                <span className="rounded-md bg-white/20 px-1.5 py-0.5 text-[9.5px] font-extrabold tracking-wide">FREE</span>
              </div>
              <p className="mt-1 text-[11.5px] leading-snug text-white/85">
                한 줄 요청이나 카톡 대화로 일정표를 바로 만들어 보세요
              </p>
            </div>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15">
              <ArrowUpRight size={17} />
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate('/stash')}
          className="press mt-2.5 flex w-full items-center gap-3 rounded-2xl border border-[#F1E3C8] bg-white p-3.5 text-left shadow-card"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
            <BookmarkPlus size={20} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5">
              <span className="text-[13.5px] font-extrabold text-ink">던져두기 보관함</span>
              <span className="rounded-full bg-amber-50 px-1.5 py-0.5 text-[9.5px] font-extrabold text-amber-700">
                {stashCount}곳
              </span>
            </span>
            <span className="mt-0.5 block text-[11px] text-ink-mute">찜한 맛집·릴스로 내 코스를 바로 조합</span>
          </span>
          <ChevronRight size={16} className="shrink-0 text-ink-faint" />
        </button>

        <div className="sticky top-[calc(env(safe-area-inset-top,0px)+56px)] z-20 -mx-4 mt-4 bg-surface/95 px-4 py-2 backdrop-blur-md">
          <div className="flex rounded-xl bg-[#EBEEF2] p-1">
            {FILTERS.map((f) => {
              const count = f.value === 'all' ? sorted.length : sorted.filter((p) => p.kind === f.value).length;
              const active = filter === f.value;
              return (
                <button
                  key={f.value}
                  type="button"
                  onClick={() => setFilter(f.value)}
                  className={`flex flex-1 items-center justify-center gap-1 rounded-lg py-2 text-[13px] font-bold transition-all ${
                    active ? 'bg-white text-ink shadow-sm' : 'text-ink-mute'
                  }`}
                >
                  {f.label}
                  <span className={`text-[11px] font-semibold ${active ? 'text-brand' : 'text-ink-faint'}`}>{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        <section className="mt-2.5 space-y-2.5">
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
            <div className="card flex flex-col items-center px-6 py-12 text-center">
              <span className="text-[38px]">🗂️</span>
              <p className="mt-3 text-[15px] font-bold text-ink">
                {filter === 'all' ? '아직 일정이 없어요' : `${filter === 'travel' ? '여행' : '일상'} 일정이 없어요`}
              </p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-ink-mute">
                장소를 모으고 시간표를 정리해 보세요.
                <br />
                AI가 10초 만에 코스를 만들어 드려요.
              </p>
              <button type="button" onClick={onNewPlan} className="btn-ghost mt-4 px-5">
                <Plus size={15} /> 새 일정 만들기
              </button>
            </div>
          )}

          {visible.map((plan) => (
            <PlanCard key={plan.id} plan={plan} count={counts[plan.id] ?? 0} onOpen={() => onOpenPlan(plan)} />
          ))}
        </section>

        <p className="mt-6 text-center text-[10.5px] leading-relaxed text-ink-faint">
          일정은 자동 저장돼요. 공유 링크로 친구와 함께 볼 수 있어요.
        </p>
      </main>

      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom,0px)+58px)] z-40 flex justify-center">
        <div className="flex w-full max-w-[480px] justify-end px-4 pb-3">
          <button
            type="button"
            onClick={onNewPlan}
            className="pointer-events-auto flex items-center gap-1.5 rounded-full bg-brand px-4 py-3.5 text-[14.5px] font-bold text-white shadow-float transition-transform active:scale-[0.97]"
          >
            <Plus size={18} strokeWidth={2.6} /> 새 일정
          </button>
        </div>
      </div>

      <BottomNav active="home" />
      <ProModal open={proOpen} onClose={() => setProOpen(false)} />
    </div>
  );
}

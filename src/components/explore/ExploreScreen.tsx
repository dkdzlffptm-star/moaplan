import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, Compass, Flag, Link2, MapPin, MoreVertical, RotateCcw, Search, ShieldOff, Sparkles, X } from 'lucide-react';
import { db } from '../../services/db';
import { useToast } from '../ui/Toast';
import { Modal } from '../ui/Modal';
import { BottomNav } from '../BottomNav';
import { navigate } from '../../lib/router';
import { copyText, won, wonCompact } from '../../lib/format';
import { dayCount, nightLabel } from '../../lib/date';
import { isOverseas } from '../../data/places';
import {
  TEMPLATE_CATEGORY_META,
  type PublicTemplate,
  type TemplateCategory,
} from '../../types';

type CategoryFilter = 'all' | TemplateCategory;
type DurationFilter = 'all' | 'day' | '1n2' | '2n3';
type BudgetFilter = 'all' | 'low' | 'mid' | 'high';
type SortKey = 'popular' | 'latest' | 'cheap' | 'short';

const CATEGORY_FILTERS: { value: CategoryFilter; label: string; emoji: string }[] = [
  { value: 'all', label: '전체', emoji: '✨' },
  { value: 'domestic', label: '국내여행', emoji: '🇰🇷' },
  { value: 'overseas', label: '해외여행', emoji: '✈️' },
  { value: 'date', label: '데이트·나들이', emoji: '💛' },
  { value: 'food', label: '맛집·카페', emoji: '🍽️' },
  { value: 'nature', label: '힐링·자연', emoji: '🌿' },
];

const DURATION_FILTERS: { value: DurationFilter; label: string }[] = [
  { value: 'all', label: '전체' },
  { value: 'day', label: '당일' },
  { value: '1n2', label: '1박 2일' },
  { value: '2n3', label: '2박 3일+' },
];

const BUDGET_FILTERS: { value: BudgetFilter; label: string }[] = [
  { value: 'all', label: '전체' },
  { value: 'low', label: '10만원 이하' },
  { value: 'mid', label: '10~30만원' },
  { value: 'high', label: '30만원+' },
];

const SORTS: { value: SortKey; label: string }[] = [
  { value: 'popular', label: '인기순' },
  { value: 'latest', label: '최신순' },
  { value: 'cheap', label: '비용 낮은 순' },
  { value: 'short', label: '일정 짧은 순' },
];

function categoryOf(tpl: PublicTemplate): TemplateCategory {
  if (tpl.category) return tpl.category;
  const dest = tpl.plan.destination ?? '';
  if (isOverseas(dest)) return 'overseas';
  if (tpl.plan.kind === 'travel') return 'domestic';
  if ((tpl.tags ?? []).some((tag) => /맛집|카페|먹|야식/.test(tag))) return 'food';
  return 'date';
}

function estimateCost(tpl: PublicTemplate): number {
  return tpl.items.reduce((sum, item) => sum + (item.cost || 0), 0);
}

function durationOf(tpl: PublicTemplate): DurationFilter {
  const days = dayCount(tpl.plan.start_date, tpl.plan.end_date);
  if (days <= 1) return 'day';
  if (days === 2) return '1n2';
  return '2n3';
}

function budgetOf(cost: number): BudgetFilter {
  if (cost <= 100000) return 'low';
  if (cost <= 300000) return 'mid';
  return 'high';
}

export function ExploreScreen({ onBack }: { onBack: () => void }) {
  const toast = useToast();
  const [templates, setTemplates] = useState<PublicTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [cloning, setCloning] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [duration, setDuration] = useState<DurationFilter>('all');
  const [budget, setBudget] = useState<BudgetFilter>('all');
  const [sort, setSort] = useState<SortKey>('popular');
  /** 신고·작성자 숨기기 (서버 신고 테이블 연결 전에는 이 기기에서 숨긴다) */
  const [safetyTarget, setSafetyTarget] = useState<PublicTemplate | null>(null);
  const [reportReason, setReportReason] = useState('부적절한 내용');
  const [safety, setSafety] = useState<{ reported: string[]; authors: string[] }>({ reported: [], authors: [] });
  const safetyKey = 'moaplan.explore.safety';

  useEffect(() => {
    try {
      const raw = localStorage.getItem(safetyKey);
      if (raw) {
        const parsed = JSON.parse(raw) as { reported?: string[]; authors?: string[] };
        setSafety({ reported: parsed.reported ?? [], authors: parsed.authors ?? [] });
      }
    } catch {
      /* ignore */
    }
  }, []);

  const persistSafety = (next: { reported: string[]; authors: string[] }) => {
    setSafety(next);
    try {
      localStorage.setItem(safetyKey, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    let alive = true;
    db.listTemplates()
      .then((rows) => {
        if (alive) setTemplates(rows);
      })
      .catch((error) => {
        if (alive) toast.show(error instanceof Error ? error.message : '공개 코스를 불러오지 못했어요.', 'error');
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [toast]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows = templates.filter((tpl) => {
      if (safety.reported.includes(tpl.id)) return false;
      if (tpl.author && safety.authors.includes(tpl.author)) return false;
      if (category !== 'all' && categoryOf(tpl) !== category) return false;
      if (duration !== 'all' && durationOf(tpl) !== duration) return false;
      if (budget !== 'all' && budgetOf(estimateCost(tpl)) !== budget) return false;
      if (!q) return true;
      const haystack = [
        tpl.plan.title,
        tpl.plan.destination,
        tpl.region ?? '',
        tpl.author,
        ...(tpl.tags ?? []),
        ...tpl.items.map((item) => `${item.title} ${item.memo} ${item.address}`),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
    const sorted = [...rows];
    sorted.sort((a, b) => {
      if (sort === 'popular') return (b.clones || 0) - (a.clones || 0);
      if (sort === 'cheap') return estimateCost(a) - estimateCost(b);
      if (sort === 'short') {
        return (
          dayCount(a.plan.start_date, a.plan.end_date) - dayCount(b.plan.start_date, b.plan.end_date) ||
          (b.clones || 0) - (a.clones || 0)
        );
      }
      const at = new Date(a.created_at ?? a.plan.created_at ?? 0).getTime();
      const bt = new Date(b.created_at ?? b.plan.created_at ?? 0).getTime();
      return bt - at;
    });
    return sorted;
  }, [templates, query, category, duration, budget, sort, safety]);

  const filtering = Boolean(query.trim()) || category !== 'all' || duration !== 'all' || budget !== 'all';
  const reset = () => {
    setQuery('');
    setCategory('all');
    setDuration('all');
    setBudget('all');
    setSort('popular');
  };

  const clone = async (tpl: PublicTemplate) => {
    setCloning(tpl.id);
    try {
      const plan = await db.cloneTemplate(tpl.id);
      toast.show('공개 코스를 내 일정으로 1초 만에 퍼왔어요!', 'success');
      navigate(`/plan/${plan.id}`);
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '퍼오지 못했어요.', 'error');
    } finally {
      setCloning(null);
    }
  };

  return (
    <div className="app-shell relative">
      <header className="safe-top sticky top-0 z-30 border-b border-[#EEF1F5]/70 bg-surface/95 px-4 pb-3 backdrop-blur-md">
        <div className="flex items-start gap-1">
          <button type="button" onClick={onBack} className="-ml-2 mt-0.5 rounded-full p-2 text-ink-soft active:bg-[#EBEEF2]" aria-label="뒤로">
            <ChevronLeft size={20} />
          </button>
          <div className="min-w-0">
            <h1 className="text-[18px] font-extrabold text-ink">공개 코스 템플릿 퍼가기</h1>
            <p className="mt-0.5 text-[11px] text-ink-mute">검색·분류·필터로 검증된 인기 코스를 찾아 1초 만에 내 일정으로</p>
          </div>
        </div>

        <div className="relative mt-2.5">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-faint" />
          <input
            className="input py-2.5 pl-9 pr-9 text-[14px]"
            placeholder="제목·지역·태그·장소명 검색 (예: 부산, 카페, 협재)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="공개 코스 검색"
            data-testid="explore-search"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-ink-faint"
              aria-label="검색어 지우기"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto pb-1">
          {CATEGORY_FILTERS.map((item) => {
            const active = category === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => setCategory(item.value)}
                aria-pressed={active}
                data-testid={`explore-category-${item.value}`}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-[11.5px] font-bold ${
                  active ? 'border-ink bg-ink text-white' : 'border-[#E5E8EB] bg-white text-ink-soft'
                }`}
              >
                {item.emoji} {item.label}
              </button>
            );
          })}
        </div>

        <div className="mt-1.5 space-y-1">
          <div className="flex items-center gap-1.5">
            <span className="w-[30px] shrink-0 text-[10px] font-bold text-ink-faint">기간</span>
            <div className="no-scrollbar flex gap-1 overflow-x-auto">
              {DURATION_FILTERS.map((item) => {
                const active = duration === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setDuration(item.value)}
                    aria-pressed={active}
                    data-testid={`explore-duration-${item.value}`}
                    className={`shrink-0 rounded-lg px-2 py-1 text-[10.5px] font-semibold ${
                      active ? 'bg-brand text-white' : 'bg-[#F2F4F6] text-ink-soft'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-[30px] shrink-0 text-[10px] font-bold text-ink-faint">예산</span>
            <div className="no-scrollbar flex gap-1 overflow-x-auto">
              {BUDGET_FILTERS.map((item) => {
                const active = budget === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setBudget(item.value)}
                    aria-pressed={active}
                    data-testid={`explore-budget-${item.value}`}
                    className={`shrink-0 rounded-lg px-2 py-1 text-[10.5px] font-semibold ${
                      active ? 'bg-brand text-white' : 'bg-[#F2F4F6] text-ink-soft'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="mt-2 flex items-center justify-between gap-2">
          <p className="text-[10.5px] font-semibold text-ink-mute" data-testid="explore-count">
            코스 {filtered.length}개
            {filtering && <span className="ml-1 text-brand">· 필터 적용 중</span>}
          </p>
          <select
            className="rounded-lg border border-[#E5E8EB] bg-white px-2 py-1 text-[11px] font-semibold text-ink-soft"
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            aria-label="정렬"
            data-testid="explore-sort"
          >
            {SORTS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
      </header>

      <main className="flex-1 space-y-3 px-4 pb-[calc(env(safe-area-inset-bottom,0px)+92px)] pt-3">
        {loading && [0, 1].map((i) => <div key={i} className="h-40 animate-pulse rounded-2xl bg-white" />)}

        {!loading && templates.length === 0 && (
          <div className="rounded-2xl border border-dashed border-[#DDE3EA] bg-white/70 px-5 py-10 text-center">
            <span className="text-[28px]">🧭</span>
            <p className="mt-2 text-[13px] font-bold text-ink">아직 공개된 코스가 없어요</p>
            <p className="mt-1 text-[11.5px] text-ink-mute">내 일정의 공유 버튼에서 공개 템플릿으로 발행해 보세요.</p>
          </div>
        )}

        {!loading && templates.length > 0 && filtered.length === 0 && (
          <div
            className="rounded-2xl border border-dashed border-[#DDE3EA] bg-white/80 px-5 py-10 text-center"
            data-testid="explore-empty"
          >
            <span className="text-[30px]">🔍</span>
            <p className="mt-2 text-[13.5px] font-bold text-ink">조건에 맞는 코스가 없어요</p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-ink-mute">
              {query.trim() ? `'${query.trim()}'` : '선택한 필터'}에 맞는 코스가 없습니다.
              <br />
              검색어나 필터를 바꿔 보세요.
            </p>
            <button
              type="button"
              onClick={reset}
              className="mt-3 inline-flex items-center gap-1 rounded-xl bg-brand px-4 py-2.5 text-[12px] font-bold text-white"
              data-testid="explore-reset"
            >
              <RotateCcw size={12} /> 필터 초기화
            </button>
          </div>
        )}

        {filtered.map((tpl) => {
          const cat = categoryOf(tpl);
          const meta = TEMPLATE_CATEGORY_META[cat];
          const days = dayCount(tpl.plan.start_date, tpl.plan.end_date);
          const cost = estimateCost(tpl);
          return (
            <article
              key={tpl.id}
              className="rounded-2xl border border-[#EEF1F5] bg-white p-4 shadow-card"
              data-testid="explore-result"
              data-template-category={cat}
              data-template-id={tpl.id}
            >
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                  <span className={`chip ${tpl.plan.kind === 'travel' ? 'bg-brand-50 text-brand' : 'bg-[#E8F7EF] text-[#0F8A4B]'}`}>
                    {tpl.plan.kind === 'travel' ? '여행' : '일상'}
                  </span>
                  <span className="chip bg-[#F4F0FF] text-[#6741D9]">
                    {meta.emoji} {meta.label}
                  </span>
                  <span className="truncate text-[10.5px] text-ink-faint">by {tpl.author}</span>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <span className="text-[10.5px] font-bold text-brand">퍼가기 {tpl.clones}회</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSafetyTarget(tpl);
                      setReportReason('부적절한 내용');
                    }}
                    className="rounded-md p-1 text-ink-faint active:bg-[#F2F4F6]"
                    aria-label={`${tpl.plan.title} 신고·숨기기`}
                    data-testid="explore-card-menu"
                  >
                    <MoreVertical size={14} />
                  </button>
                </div>
              </div>

              <h2 className="text-[14.5px] font-extrabold text-ink">{tpl.plan.title}</h2>

              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10.5px] text-ink-mute">
                <span className="inline-flex items-center gap-0.5">
                  <MapPin size={10} /> {tpl.region ?? tpl.plan.destination ?? '전국'}
                </span>
                <span>·</span>
                <span>{nightLabel(tpl.plan.start_date, tpl.plan.end_date)}</span>
                <span>·</span>
                <span className="font-semibold text-ink-soft">예상 경비 {wonCompact(cost)}</span>
              </div>

              <div className="mt-1.5 flex flex-wrap gap-1">
                {(tpl.tags ?? []).map((tag) => (
                  <span key={tag} className="rounded-full bg-[#F2F4F6] px-2 py-0.5 text-[9.5px] text-ink-soft">
                    #{tag}
                  </span>
                ))}
              </div>

              <div className="mt-2.5 space-y-1 rounded-xl bg-[#F7F8FA] p-2.5">
                {tpl.items.slice(0, 3).map((it) => (
                  <p key={it.id} className="truncate text-[11px] text-ink-soft">
                    <strong>
                      D{it.day_index} {it.time}
                    </strong>{' '}
                    · {it.title}
                    {it.cost > 0 ? ` · ${won(it.cost)}` : ''}
                  </p>
                ))}
                {tpl.items.length > 3 && <p className="text-[10px] text-ink-faint">+ 외 {tpl.items.length - 3}개 장소</p>}
                {tpl.items.length === 0 && (
                  <p className="flex items-center gap-1 text-[10.5px] text-ink-faint">
                    <Sparkles size={10} /> 장소 정보 없이 일정만 공개된 코스예요
                  </p>
                )}
              </div>

              <div className="mt-1.5 flex items-center justify-between text-[9.5px] text-ink-faint">
                <span>Day {days} · 장소 {tpl.items.length}개</span>
                <span>{tpl.created_at ? new Date(tpl.created_at).toLocaleDateString('ko-KR') : ''}</span>
              </div>

              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await copyText(`${window.location.origin}/explore?tpl=${tpl.id}`);
                    toast.show(ok ? '공개 코스 링크를 복사했어요.' : '복사에 실패했어요.', ok ? 'success' : 'error');
                  }}
                  className="flex items-center justify-center gap-1 rounded-xl bg-[#F2F4F6] py-2 text-[11.5px] font-bold text-ink-soft"
                >
                  <Link2 size={12} /> 링크 공유
                </button>
                <button
                  type="button"
                  disabled={cloning === tpl.id}
                  onClick={() => clone(tpl)}
                  className="flex items-center justify-center gap-1 rounded-xl bg-brand py-2 text-[11.5px] font-bold text-white disabled:opacity-50"
                >
                  <Compass size={12} /> 내 일정으로 퍼가기
                </button>
              </div>
            </article>
          );
        })}

        {!loading && templates.length > 0 && (
          <div className="flex items-center justify-between px-1">
            <p className="text-[10px] leading-relaxed text-ink-faint">
              공개 템플릿은 작성자가 공유를 허용한 코스예요. 퍼오면 내 일정 사본이 만들어지고 원본은 바뀌지 않아요. 부적절한 코스는 카드의 ⋯에서 신고·숨길 수 있어요.
            </p>
            {filtering && (
              <button type="button" onClick={reset} className="ml-2 flex shrink-0 items-center gap-1 text-[10.5px] font-bold text-brand">
                <RotateCcw size={10} /> 초기화
              </button>
            )}
          </div>
        )}
      </main>

      <Modal open={Boolean(safetyTarget)} onClose={() => setSafetyTarget(null)} label="코스 신고·숨기기">
        <h2 className="text-[16.5px] font-bold text-ink">이 코스를 신고할까요?</h2>
        <p className="mt-1 text-[12px] leading-relaxed text-ink-mute">
          신고하면 이 기기에서 바로 숨겨져요. 정식 출시 후에는 신고 내용이 운영자에게 자동 전송되고 검토 후 전체 공개가 중단됩니다.
        </p>
        <div className="mt-3 space-y-1.5">
          {['부적절한 내용', '광고·스팸', '저작권 침해', '기타'].map((reason) => (
            <button
              key={reason}
              type="button"
              onClick={() => setReportReason(reason)}
              className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-[12.5px] font-semibold ${
                reportReason === reason ? 'bg-[#EEF5FF] text-brand' : 'bg-[#F7F8FA] text-ink-soft'
              }`}
            >
              {reason}
              {reportReason === reason && <Flag size={13} />}
            </button>
          ))}
        </div>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            className="flex-1 rounded-xl bg-[#FFF1F2] py-2.5 text-[12.5px] font-bold text-[#D14343]"
            onClick={() => {
              if (!safetyTarget) return;
              persistSafety({ ...safety, reported: [...new Set([...safety.reported, safetyTarget.id])] });
              setSafetyTarget(null);
              toast.show('신고 접수 · 이 코스를 목록에서 숨겼어요.', 'success');
            }}
            data-testid="explore-report-confirm"
          >
            <Flag size={13} className="mr-1 inline" /> 신고하고 숨기기
          </button>
          <button
            type="button"
            className="flex-1 rounded-xl bg-[#F2F4F6] py-2.5 text-[12.5px] font-bold text-ink-soft"
            onClick={() => {
              if (!safetyTarget) return;
              persistSafety({ ...safety, authors: [...new Set([...safety.authors, safetyTarget.author])] });
              setSafetyTarget(null);
              toast.show(`'${safetyTarget.author}'님의 코스를 모두 숨겼어요.`, 'success');
            }}
          >
            <ShieldOff size={13} className="mr-1 inline" /> 작성자 숨기기
          </button>
        </div>
      </Modal>

      <BottomNav active="explore" />
    </div>
  );
}

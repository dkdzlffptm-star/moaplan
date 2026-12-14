import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  Compass,
  Flag,
  Heart,
  Link2,
  MapPin,
  Map as MapIcon,
  MoreVertical,
  Palmtree,
  RotateCcw,
  Search,
  ShieldOff,
  SlidersHorizontal,
  Sparkles,
  Utensils,
  X,
} from 'lucide-react';
import { db } from '../../services/db';
import { useToast } from '../ui/Toast';
import { Modal } from '../ui/Modal';
import { BottomNav } from '../BottomNav';
import { navigate } from '../../lib/router';
import { copyText, won, wonCompact } from '../../lib/format';
import { dayCount, nightLabel } from '../../lib/date';
import { isOverseas } from '../../data/places';
import { timeText } from '../../lib/itemOrder';
import { useLang, useTranslate, type Lang } from '../../lib/i18n';
import { regionDisplayLabel } from '../../lib/region';
import { planDestinationLabel } from '../../lib/timezone';
import {
  TEMPLATE_CATEGORY_META,
  type PublicTemplate,
  type TemplateCategory,
} from '../../types';

type CategoryFilter = 'all' | TemplateCategory;
type DurationFilter = 'all' | 'day' | '1n2' | '2n3';
type BudgetFilter = 'all' | 'low' | 'mid' | 'high';
type SortKey = 'latest' | 'cheap' | 'short';

const CATEGORY_FILTERS: { value: CategoryFilter; ko: string; en: string; Icon: typeof Compass }[] = [
  { value: 'all', ko: '전체', en: 'All', Icon: Sparkles },
  { value: 'domestic', ko: '국내여행', en: 'Korea', Icon: MapIcon },
  { value: 'overseas', ko: '해외여행', en: 'Overseas', Icon: Compass },
  { value: 'date', ko: '데이트·나들이', en: 'Date & outing', Icon: Heart },
  { value: 'food', ko: '맛집·카페', en: 'Food & café', Icon: Utensils },
  { value: 'nature', ko: '힐링·자연', en: 'Nature', Icon: Palmtree },
];

const DURATION_FILTERS: { value: DurationFilter; ko: string; en: string }[] = [
  { value: 'all', ko: '전체', en: 'All' },
  { value: 'day', ko: '당일', en: 'Day trip' },
  { value: '1n2', ko: '1박 2일', en: '1 night' },
  { value: '2n3', ko: '2박 3일+', en: '2+ nights' },
];

const BUDGET_FILTERS: { value: BudgetFilter; ko: string; en: string }[] = [
  { value: 'all', ko: '전체', en: 'All' },
  { value: 'low', ko: '10만원 이하', en: '≤ ₩100k' },
  { value: 'mid', ko: '10~30만원', en: '₩100k–300k' },
  { value: 'high', ko: '30만원+', en: '₩300k+' },
];

// '인기순'은 두지 않는다 — 실제 집계가 없는 코스에 순위를 매기면 사실이 아닌 신호가 된다(v23.25).
const SORTS: { value: SortKey; ko: string; en: string }[] = [
  { value: 'latest', ko: '최신순', en: 'Newest' },
  { value: 'cheap', ko: '비용 낮은 순', en: 'Lowest cost' },
  { value: 'short', ko: '일정 짧은 순', en: 'Shortest' },
];

/**
 * 예산 범위 입력값(문자열) → 원.
 * - 한국어: 만원 단위(30 → 300,000원)
 * - English: 천원(k KRW) 단위(30 → ₩30,000)
 * 비었거나 0 이하면 null(제한 없음).
 */
function unitToWon(value: string, lang: Lang): number | null {
  const n = Number(String(value).replace(/[^0-9]/g, ''));
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n) * (lang === 'ko' ? 10000 : 1000);
}

/** 원 → 입력 단위 값(문자열). 최소>최대를 바꿔 넣을 때 쓴다. */
function wonToUnit(wonAmount: number, lang: Lang): string {
  return String(Math.round(wonAmount / (lang === 'ko' ? 10000 : 1000)));
}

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

/**
 * 코스 카드에 보여 줄 제목·지역·태그 — 데이터 계층 영문 표시(v23.12).
 *
 * 내장(샘플) 코스는 영문 자산(titleEn/regionEn/tagsEn)을 쓰고, 사용자가 공개한 코스는
 * 작성한 문구를 그대로 둔다(제목·태그는 작성자 내용). 지역만은 지리 이름이라
 * 보관함과 같은 규칙(regionDisplayLabel)으로 영문 표기를 맞춘다.
 */
function templateTitle(tpl: PublicTemplate, lang: Lang): string {
  return lang === 'en' ? tpl.titleEn ?? tpl.plan.title : tpl.plan.title;
}

function templateRegion(tpl: PublicTemplate, lang: Lang): string {
  const stored = (tpl.region ?? '').trim();
  if (lang !== 'en') return stored || planDestinationLabel(tpl.plan);
  if (tpl.regionEn) return tpl.regionEn;
  if (stored) return regionDisplayLabel(stored);
  return planDestinationLabel(tpl.plan);
}

function templateTags(tpl: PublicTemplate, lang: Lang): string[] {
  if (lang !== 'en') return tpl.tags ?? [];
  return tpl.tagsEn && tpl.tagsEn.length > 0 ? tpl.tagsEn : tpl.tags ?? [];
}

export function ExploreScreen({ onBack }: { onBack: () => void }) {
  const tr = useTranslate();
  const lang = useLang();
  const toast = useToast();
  const [templates, setTemplates] = useState<PublicTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [cloning, setCloning] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [duration, setDuration] = useState<DurationFilter>('all');
  const [budget, setBudget] = useState<BudgetFilter>('all');
  /** 기간·예산 필터 패널 — 기본은 접어 첫 코스 카드가 첫 화면에 보이게 한다. */
  const [filtersOpen, setFiltersOpen] = useState(false);
  /** 사용자가 직접 넣는 예산 범위(원 단위로 보관). 입력 칸 표시 단위만 언어에 따라 만원/천원으로 바뀐다. */
  const [minWonInput, setMinWonInput] = useState<number | null>(null);
  const [maxWonInput, setMaxWonInput] = useState<number | null>(null);
  const [rangeOpen, setRangeOpen] = useState(false);
  const [sort, setSort] = useState<SortKey>('latest');
  /** 신고·작성자 숨기기 (서버 신고 테이블 연결 전에는 이 기기에서 숨긴다) */
  const [safetyTarget, setSafetyTarget] = useState<PublicTemplate | null>(null);
  const [reportReason, setReportReason] = useState('부적절한 내용');
  const [safety, setSafety] = useState<{ reported: string[]; authors: string[] }>({ reported: [], authors: [] });
  const safetyKey = 'moaplan.explore.safety';

  const minWon = minWonInput;
  const maxWon = maxWonInput;
  const rangeActive = minWon !== null || maxWon !== null;
  const activeFilterCount = (duration !== 'all' ? 1 : 0) + (budget !== 'all' ? 1 : 0) + (rangeActive ? 1 : 0);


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
        if (alive) toast.show(error instanceof Error ? error.message : tr('공개 코스를 불러오지 못했어요.', "Couldn't load public courses."), 'error');
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
    // 언어가 바뀌면 토스트 문구만 달라지므로 의존성에서 뺀다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toast]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows = templates.filter((tpl) => {
      if (safety.reported.includes(tpl.id)) return false;
      if (tpl.author && safety.authors.includes(tpl.author)) return false;
      if (category !== 'all' && categoryOf(tpl) !== category) return false;
      if (duration !== 'all' && durationOf(tpl) !== duration) return false;
      const cost = estimateCost(tpl);
      if (rangeActive) {
        if (minWon !== null && cost < minWon) return false;
        if (maxWon !== null && cost > maxWon) return false;
      } else if (budget !== 'all' && budgetOf(cost) !== budget) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        tpl.plan.title,
        tpl.plan.destination,
        tpl.region ?? '',
        tpl.author,
        ...(tpl.tags ?? []),
        // 영문 자산·영문 지역명으로도 찾을 수 있게 한다(v23.12) — 'Busan'으로 '부산' 코스를 찾는다.
        templateTitle(tpl, lang),
        tpl.titleEn ?? '',
        tpl.regionEn ?? '',
        templateRegion(tpl, lang),
        ...templateTags(tpl, lang),
        ...tpl.items.map((item) => `${item.title} ${item.memo} ${item.address}`),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
    const sorted = [...rows];
    sorted.sort((a, b) => {
      if (sort === 'cheap') return estimateCost(a) - estimateCost(b);
      if (sort === 'short') {
        // 기간이 같으면 최신 코스를 먼저 — 퍼가기 수(사용자 집계)는 정렬 근거로 쓰지 않는다.
        return (
          dayCount(a.plan.start_date, a.plan.end_date) - dayCount(b.plan.start_date, b.plan.end_date) ||
          new Date(b.created_at ?? b.plan.created_at ?? 0).getTime() - new Date(a.created_at ?? a.plan.created_at ?? 0).getTime()
        );
      }
      const at = new Date(a.created_at ?? a.plan.created_at ?? 0).getTime();
      const bt = new Date(b.created_at ?? b.plan.created_at ?? 0).getTime();
      return bt - at;
    });
    return sorted;
  }, [templates, query, category, duration, budget, rangeActive, minWon, maxWon, sort, safety, lang]);

  const filtering =
    Boolean(query.trim()) || category !== 'all' || duration !== 'all' || budget !== 'all' || rangeActive;

  const reset = () => {
    setQuery('');
    setCategory('all');
    setDuration('all');
    setBudget('all');
    setMinWonInput(null);
    setMaxWonInput(null);
    setRangeOpen(false);
    setSort('latest');
  };

  /** 직접 입력한 범위를 적용한다. 최소>최대면 서로 바꿔 준다. */
  const applyRange = () => {
    const lo = minWonInput;
    const hi = maxWonInput;
    if (lo === null && hi === null) {
      toast.show(tr('최소 또는 최대 금액을 입력해 주세요.', 'Enter a minimum or maximum amount.'), 'error');
      return;
    }
    if (lo !== null && hi !== null && lo > hi) {
      setMinWonInput(hi);
      setMaxWonInput(lo);
      toast.show(tr('최소가 최대보다 커서 두 값을 바꿨어요.', 'Minimum was above maximum, so we swapped them.'), 'success');
    }
    setBudget('all');
    setRangeOpen(true);
  };

  const clearRange = () => {
    setMinWonInput(null);
    setMaxWonInput(null);
    setRangeOpen(false);
  };

  // 칩이 좁은 화면(360~390px)에서 잘리지 않도록 단위를 한 번만 붙인다.
  const rangeLabel = (() => {
    const amount = (wonAmount: number) =>
      lang === 'ko' ? `${Math.round(wonAmount / 10000)}` : `₩${Math.round(wonAmount / 1000)}k`;
    if (minWon !== null && maxWon !== null) {
      return lang === 'ko'
        ? `${amount(minWon)}~${amount(maxWon)}만원`
        : `${amount(minWon)}–${amount(maxWon)}`;
    }
    if (minWon !== null) return tr(`${amount(minWon)}만원 이상`, `${amount(minWon)} and up`);
    if (maxWon !== null) return tr(`${amount(maxWon)}만원 이하`, `Up to ${amount(maxWon)}`);
    return '';
  })();

  const clone = async (tpl: PublicTemplate) => {
    setCloning(tpl.id);
    try {
      const plan = await db.cloneTemplate(tpl.id);
      toast.show(tr('공개 코스를 내 일정으로 1초 만에 퍼왔어요!', 'Copied this course to your plans!'), 'success');
      navigate(`/plan/${plan.id}`);
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('퍼오지 못했어요.', "Couldn't copy the course."), 'error');
    } finally {
      setCloning(null);
    }
  };

  return (
    <div className="app-shell relative">
      <header className="safe-top sticky top-0 z-30 border-b border-[#EEF1F5]/70 bg-surface/95 px-4 pb-3 backdrop-blur-md">
        <div className="flex items-start gap-1">
          <button
            type="button"
            onClick={onBack}
            className="-ml-2 mt-0.5 rounded-full p-2 text-ink-soft active:bg-[#EBEEF2]"
            aria-label={tr('뒤로', 'Back')}
          >
            <ChevronLeft size={20} />
          </button>
          <div className="min-w-0">
            <h1 className="text-[18px] font-extrabold text-ink">{tr('공개 코스 템플릿 퍼가기', 'Copy a public course')}</h1>
            <p className="mt-0.5 text-[11px] text-ink-mute">
              {tr('검색·분류·필터로 마음에 드는 코스를 찾아 1초 만에 내 일정으로', 'Search, filter and copy a course you like in one tap')}
            </p>
          </div>
        </div>

        <div className="relative mt-2.5">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-faint" />
          <input
            className="input py-2.5 pl-9 pr-9 text-[14px]"
            placeholder={tr('제목·지역·태그·장소명 검색 (예: 부산, 카페, 협재)', 'Search title, area, tag or place (e.g. Busan, café)')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label={tr('공개 코스 검색', 'Search public courses')}
            data-testid="explore-search"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-ink-faint"
              aria-label={tr('검색어 지우기', 'Clear search')}
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="mt-2 flex flex-wrap gap-1.5">
          {CATEGORY_FILTERS.map((item) => {
            const active = category === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => setCategory(item.value)}
                aria-pressed={active}
                data-testid={`explore-category-${item.value}`}
                className={`inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-full border px-3 text-[11.5px] font-bold ${
                  active ? 'border-ink bg-ink text-white' : 'border-hairline bg-white text-ink-soft'
                }`}
              >
                <item.Icon size={12} /> {tr(item.ko, item.en)}
              </button>
            );
          })}
        </div>

        {/* 기간·예산 상세 필터는 기본으로 접어 두고, 필요할 때만 펼친다(첫 코스 카드를 가리지 않게). */}
        <div className="mt-1.5 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            aria-expanded={filtersOpen}
            className={`inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-bold ${
              filtersOpen ? 'border-brand bg-brand-50 text-brand' : 'border-[#E5E8EB] bg-white text-ink-soft'
            }`}
            data-testid="explore-filter-toggle"
          >
            <SlidersHorizontal size={11} />
            {tr('기간·예산 필터', 'Length & budget')}
            {activeFilterCount > 0 && (
              <span className="rounded-full bg-brand px-1.5 py-0.5 text-[9px] font-extrabold text-white">{activeFilterCount}</span>
            )}
            {filtersOpen ? '▴' : '▾'}
          </button>
          {activeFilterCount > 0 && (
            <span className="min-w-0 truncate text-[10.5px] font-semibold text-brand" data-testid="explore-filter-summary">
              {[duration !== 'all' ? tr(DURATION_FILTERS.find((d) => d.value === duration)?.ko ?? '', DURATION_FILTERS.find((d) => d.value === duration)?.en ?? '') : '', rangeActive ? rangeLabel : budget !== 'all' ? tr(BUDGET_FILTERS.find((b) => b.value === budget)?.ko ?? '', BUDGET_FILTERS.find((b) => b.value === budget)?.en ?? '') : '']
                .filter(Boolean)
                .join(' · ')}
            </span>
          )}
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setDuration('all');
                setBudget('all');
                clearRange();
              }}
              className="ml-auto shrink-0 rounded-lg px-2 py-1 text-[10px] font-bold text-ink-mute active:bg-[#F2F4F6]"
              data-testid="explore-filter-clear"
            >
              {tr('해제', 'Clear')}
            </button>
          )}
        </div>

        {filtersOpen && (
        <div className="mt-1.5 space-y-1">
          <div className="flex items-center gap-1.5">
            <span className="w-[30px] shrink-0 text-[10px] font-bold text-ink-faint">{tr('기간', 'Length')}</span>
            <div className="flex flex-1 flex-wrap gap-1">
              {DURATION_FILTERS.map((item) => {
                const active = duration === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setDuration(item.value)}
                    aria-pressed={active}
                    data-testid={`explore-duration-${item.value}`}
                    className={`min-h-[36px] shrink-0 rounded-lg px-2.5 text-[11px] font-semibold ${
                      active ? 'bg-brand text-white' : 'bg-[#F2F4F6] text-ink-soft'
                    }`}
                  >
                    {tr(item.ko, item.en)}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-[30px] shrink-0 text-[10px] font-bold text-ink-faint">{tr('예산', 'Budget')}</span>
            <div className="flex flex-1 flex-wrap gap-1">
              {BUDGET_FILTERS.map((item) => {
                const active = !rangeActive && budget === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => {
                      setBudget(item.value);
                      if (item.value !== 'all') clearRange();
                    }}
                    aria-pressed={active}
                    data-testid={`explore-budget-${item.value}`}
                    className={`min-h-[36px] shrink-0 rounded-lg px-2.5 text-[11px] font-semibold ${
                      active ? 'bg-brand text-white' : 'bg-[#F2F4F6] text-ink-soft'
                    }`}
                  >
                    {tr(item.ko, item.en)}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setRangeOpen((prev) => !prev)}
                aria-pressed={rangeActive}
                aria-expanded={rangeOpen}
                data-testid="explore-budget-range-toggle"
                className={`flex min-h-[36px] shrink-0 items-center gap-0.5 rounded-lg px-2.5 text-[11px] font-semibold ${
                  rangeActive ? 'bg-brand text-white' : 'border border-[#E5E8EB] bg-white text-ink-soft'
                }`}
              >
                <SlidersHorizontal size={10} />
                {tr('직접 입력', 'Custom')}
              </button>
            </div>
          </div>

          {(rangeOpen || rangeActive) && (
            <div
              className="flex items-center gap-1 rounded-xl bg-[#F7F8FA] px-2 py-1.5"
              data-testid="explore-budget-range"
            >
              <span className="shrink-0 text-[10px] font-bold text-ink-faint">{tr('예산 범위', 'Budget range')}</span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                className="w-[52px] rounded-lg border border-[#E5E8EB] bg-white px-1.5 py-1 text-right text-[11px] font-semibold text-ink"
                placeholder="0"
                value={minWonInput === null ? '' : wonToUnit(minWonInput, lang)}
                onChange={(e) => setMinWonInput(unitToWon(e.target.value, lang))}
                aria-label={tr('최소 금액(만원)', 'Minimum (thousand KRW)')}
                data-testid="explore-budget-min"
              />
              <span className="text-[10px] text-ink-faint">~</span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                className="w-[52px] rounded-lg border border-[#E5E8EB] bg-white px-1.5 py-1 text-right text-[11px] font-semibold text-ink"
                placeholder="0"
                value={maxWonInput === null ? '' : wonToUnit(maxWonInput, lang)}
                onChange={(e) => setMaxWonInput(unitToWon(e.target.value, lang))}
                aria-label={tr('최대 금액(만원)', 'Maximum (thousand KRW)')}
                data-testid="explore-budget-max"
              />
              <span className="shrink-0 text-[9.5px] font-semibold text-ink-mute">
                {tr('만원', 'k KRW')}
              </span>
              <button
                type="button"
                onClick={applyRange}
                className="ml-auto shrink-0 rounded-lg bg-brand px-2.5 py-1 text-[10.5px] font-bold text-white"
                data-testid="explore-budget-apply"
              >
                {tr('적용', 'Apply')}
              </button>
              {(rangeActive || minWonInput !== null || maxWonInput !== null) && (
                <button
                  type="button"
                  onClick={clearRange}
                  className="shrink-0 rounded-lg bg-white px-2 py-1 text-[10px] font-bold text-ink-soft"
                  aria-label={tr('예산 범위 초기화', 'Clear budget range')}
                  data-testid="explore-budget-range-clear"
                >
                  <RotateCcw size={10} />
                </button>
              )}
            </div>
          )}
        </div>
        )}

        <div className="mt-2 flex items-center justify-between gap-2">
          <p className="min-w-0 truncate text-[10.5px] font-semibold text-ink-mute" data-testid="explore-count">
            {tr('코스 {n}개', '{n} courses', { n: filtered.length })}
            {rangeActive && <span className="ml-1 text-brand">· {rangeLabel}</span>}
            {filtering && <span className="ml-1 text-brand">· {tr('필터 적용 중', 'filtered')}</span>}
          </p>
          <select
            className="shrink-0 rounded-lg border border-[#E5E8EB] bg-white px-2 py-1 text-[11px] font-semibold text-ink-soft min-h-[32px]"
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            aria-label={tr('정렬', 'Sort')}
            data-testid="explore-sort"
          >
            {SORTS.map((item) => (
              <option key={item.value} value={item.value}>
                {tr(item.ko, item.en)}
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
            <p className="mt-2 text-[13px] font-bold text-ink">{tr('아직 공개된 코스가 없어요', 'No public courses yet')}</p>
            <p className="mt-1 text-[11.5px] text-ink-mute">
              {tr('일정의 공유 → 공개 범위에서 공개 코스로 발행해 보세요.', 'Publish one from Share → Sharing scope on your plan.')}
            </p>
          </div>
        )}

        {!loading && templates.length > 0 && filtered.length === 0 && (
          <div
            className="rounded-2xl border border-dashed border-[#DDE3EA] bg-white/80 px-5 py-10 text-center"
            data-testid="explore-empty"
          >
            <span className="text-[30px]">🔍</span>
            <p className="mt-2 text-[13.5px] font-bold text-ink">{tr('조건에 맞는 코스가 없어요', 'No courses match your filters')}</p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-ink-mute">
              {query.trim()
                ? tr(`'${query.trim()}'에 맞는 코스가 없습니다.`, `Nothing matches “${query.trim()}”.`)
                : rangeActive
                  ? tr(`${rangeLabel} 예산에 맞는 코스가 없습니다.`, `No courses within ${rangeLabel}.`)
                  : tr('선택한 필터에 맞는 코스가 없습니다.', 'No courses match the selected filters.')}
              <br />
              {tr('검색어나 필터를 바꿔 보세요.', 'Try another keyword or filter.')}
            </p>
            <button
              type="button"
              onClick={reset}
              className="mt-3 inline-flex items-center gap-1 rounded-xl bg-brand px-4 py-2.5 text-[12px] font-bold text-white"
              data-testid="explore-reset"
            >
              <RotateCcw size={12} /> {tr('필터 초기화', 'Reset filters')}
            </button>
          </div>
        )}

        {filtered.map((tpl) => {
          const cat = categoryOf(tpl);
          const meta = TEMPLATE_CATEGORY_META[cat];
          const days = dayCount(tpl.plan.start_date, tpl.plan.end_date);
          const cost = estimateCost(tpl);
          const cardTitle = templateTitle(tpl, lang);
          const cardRegion = templateRegion(tpl, lang) || tr('전국', 'Anywhere');
          const cardTags = templateTags(tpl, lang);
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
                    {tpl.plan.kind === 'travel' ? tr('여행', 'Travel') : tr('모임·당일', 'Meetup / day')}
                  </span>
                  <span className="chip bg-[#F4F0FF] text-[#6741D9]">{tr(meta.label, meta.en)}</span>
                  <span className="truncate text-[10.5px] text-ink-faint">by {tpl.author}</span>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {/* 실제 퍼가기 집계가 있을 때만 보여 준다 — 내장 코스는 0이라 숫자가 뜨지 않는다. */}
                  {tpl.clones > 0 && (
                    <span className="text-[10.5px] font-bold text-brand">
                      {tr('퍼가기 {n}회', '{n} copies', { n: tpl.clones })}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setSafetyTarget(tpl);
                      setReportReason('부적절한 내용');
                    }}
                    className="relative rounded-md p-1 text-ink-faint after:absolute after:-inset-[5px] after:content-[''] active:bg-[#F2F4F6]"
                    aria-label={tr(`${tpl.plan.title} 신고·숨기기`, `Report or hide ${cardTitle}`)}
                    data-testid="explore-card-menu"
                  >
                    <MoreVertical size={14} />
                  </button>
                </div>
              </div>

              <h2 className="text-[14.5px] font-extrabold text-ink">{cardTitle}</h2>

              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10.5px] text-ink-mute">
                <span className="inline-flex items-center gap-0.5">
                  <MapPin size={10} /> {cardRegion}
                </span>
                <span>·</span>
                <span>{nightLabel(tpl.plan.start_date, tpl.plan.end_date)}</span>
                <span>·</span>
                <span className="font-semibold text-ink-soft">
                  {tr('예상 경비', 'Est. cost')} {wonCompact(cost)}
                </span>
              </div>

              <div className="mt-1.5 flex flex-wrap gap-1">
                {cardTags.map((tag) => (
                  <span key={tag} className="rounded-full bg-[#F2F4F6] px-2 py-0.5 text-[9.5px] text-ink-soft">
                    #{tag}
                  </span>
                ))}
              </div>

              <div className="mt-2.5 space-y-1 rounded-xl bg-[#F7F8FA] p-2.5">
                {tpl.items.slice(0, 3).map((it) => (
                  <p key={it.id} className="truncate text-[11px] text-ink-soft">
                    <strong>
                      D{it.day_index} {timeText(it.time)}
                    </strong>{' '}
                    · {tr(it.title, it.titleEn ?? it.title)}
                    {it.cost > 0 ? ` · ${won(it.cost)}` : ''}
                  </p>
                ))}
                {tpl.items.length > 3 && (
                  <p className="text-[10px] text-ink-faint">
                    {tr(
                      `+ 외 ${tpl.items.length - 3}개 장소`,
                      tpl.items.length - 3 === 1 ? '+ 1 more place' : `+ ${tpl.items.length - 3} more places`,
                    )}
                  </p>
                )}
                {tpl.items.length === 0 && (
                  <p className="flex items-center gap-1 text-[10.5px] text-ink-faint">
                    <Sparkles size={10} /> {tr('장소 정보 없이 일정만 공개된 코스예요', 'This course shares the schedule only')}
                  </p>
                )}
              </div>

              <div className="mt-1.5 flex items-center justify-between text-[9.5px] text-ink-faint">
                <span>
                  {tr(
                    'Day {d} · 장소 {n}개',
                    tpl.items.length === 1 ? 'Day {d} · 1 place' : 'Day {d} · {n} places',
                    { d: days, n: tpl.items.length },
                  )}
                </span>
                <span>{tpl.created_at ? new Date(tpl.created_at).toLocaleDateString() : ''}</span>
              </div>

              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await copyText(`${window.location.origin}${window.location.pathname}#/explore?tpl=${tpl.id}`);
                    toast.show(
                      ok ? tr('공개 코스 링크를 복사했어요.', 'Course link copied.') : tr('복사에 실패했어요.', "Couldn't copy."),
                      ok ? 'success' : 'error',
                    );
                  }}
                  className="flex items-center justify-center gap-1 rounded-xl bg-[#F2F4F6] py-2 text-[11.5px] font-bold text-ink-soft"
                >
                  <Link2 size={12} /> {tr('링크 공유', 'Share link')}
                </button>
                <button
                  type="button"
                  disabled={cloning === tpl.id}
                  onClick={() => clone(tpl)}
                  className="flex items-center justify-center gap-1 rounded-xl bg-brand py-2 text-[11.5px] font-bold text-white disabled:opacity-50"
                >
                  <Compass size={12} /> {tr('내 일정으로 퍼가기', 'Copy to my plans')}
                </button>
              </div>
            </article>
          );
        })}

        {!loading && templates.length > 0 && (
          <div className="flex items-center justify-between px-1">
            <p className="text-[10px] leading-relaxed text-ink-faint">
              {tr(
                '공개 템플릿은 작성자가 공유를 허용한 코스예요. 퍼오면 내 일정 사본이 만들어지고 원본은 바뀌지 않아요. 부적절한 코스는 카드의 ⋯에서 신고·숨길 수 있어요.',
                'Public courses are shared by their authors. Copying makes your own plan and leaves the original untouched. Use ⋯ on a card to report or hide one.',
              )}
            </p>
            {filtering && (
              <button type="button" onClick={reset} className="ml-2 flex shrink-0 items-center gap-1 text-[10.5px] font-bold text-brand">
                <RotateCcw size={10} /> {tr('초기화', 'Reset')}
              </button>
            )}
          </div>
        )}
      </main>

      <Modal open={Boolean(safetyTarget)} onClose={() => setSafetyTarget(null)} label={tr('코스 신고·숨기기', 'Report or hide course')}>
        <h2 className="text-[16.5px] font-bold text-ink">{tr('이 코스를 신고할까요?', 'Report this course?')}</h2>
        <p className="mt-1 text-[12px] leading-relaxed text-ink-mute">
          {tr(
            '신고하면 이 기기에서 바로 숨겨져요. 정식 출시 후에는 신고 내용이 운영자에게 자동 전송되고 검토 후 전체 공개가 중단됩니다.',
            'Reporting hides it on this device right away. After launch, reports are sent to the operator and reviewed.',
          )}
        </p>
        <div className="mt-3 space-y-1.5">
          {[
            { ko: '부적절한 내용', en: 'Inappropriate' },
            { ko: '광고·스팸', en: 'Spam' },
            { ko: '저작권 침해', en: 'Copyright' },
            { ko: '기타', en: 'Other' },
          ].map((reason) => (
            <button
              key={reason.ko}
              type="button"
              onClick={() => setReportReason(reason.ko)}
              className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-[12.5px] font-semibold ${
                reportReason === reason.ko ? 'bg-[#EEF5FF] text-brand' : 'bg-[#F7F8FA] text-ink-soft'
              }`}
            >
              {tr(reason.ko, reason.en)}
              {reportReason === reason.ko && <Flag size={13} />}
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
              toast.show(tr('신고 접수 · 이 코스를 목록에서 숨겼어요.', 'Reported · hidden from this list.'), 'success');
            }}
            data-testid="explore-report-confirm"
          >
            <Flag size={13} className="mr-1 inline" /> {tr('신고하고 숨기기', 'Report and hide')}
          </button>
          <button
            type="button"
            className="flex-1 rounded-xl bg-[#F2F4F6] py-2.5 text-[12.5px] font-bold text-ink-soft"
            onClick={() => {
              if (!safetyTarget) return;
              persistSafety({ ...safety, authors: [...new Set([...safety.authors, safetyTarget.author])] });
              setSafetyTarget(null);
              toast.show(tr(`'${safetyTarget.author}'님의 코스를 모두 숨겼어요.`, `All courses by ${safetyTarget.author} are hidden.`), 'success');
            }}
          >
            <ShieldOff size={13} className="mr-1 inline" /> {tr('작성자 숨기기', 'Hide author')}
          </button>
        </div>
      </Modal>

      <BottomNav active="explore" />
    </div>
  );
}

import React from 'react';
import {
  Sparkles,
  Bookmark,
  ChevronRight,
  MapPin,
  CalendarDays,
  Clock,
} from 'lucide-react';

export interface UpcomingPlan {
  id: string;
  title: string;
  dDayLabel: string; // 예: "D-3"
  categoryLabel: string; // 예: "일상" | "여행"
  dateRange: string; // 예: "12.5 (토) · 당일"
  location: string; // 예: "성수동"
  itemCount: number;
  firstSpotSummary?: string; // 예: "13:00 성수 연무장길 트러플 파스타 외 2곳"
}

interface HomeTopSectionProps {
  upcomingPlan?: UpcomingPlan;
  savedPlaceCount: number;
  onOpenPlan: (id: string) => void;
  onOpenAiGenerator: () => void;
  onOpenSavedPlaces: () => void;
}

export const HomeTopSection: React.FC<HomeTopSectionProps> = ({
  upcomingPlan,
  savedPlaceCount,
  onOpenPlan,
  onOpenAiGenerator,
  onOpenSavedPlaces,
}) => {
  return (
    <section className="space-y-3">
      {/* 1. 다가오는 일정 히어로 카드 (첫 뷰포트 최우선) */}
      {upcomingPlan && (
        <button
          type="button"
          onClick={() => onOpenPlan(upcomingPlan.id)}
          className="hero-card w-full text-left block"
          data-testid="home-upcoming-hero"
        >
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-1.5">
              <span className="pill pill-brand">{upcomingPlan.dDayLabel}</span>
              <span className="pill">{upcomingPlan.categoryLabel}</span>
            </div>
            <span className="inline-flex items-center gap-0.5 text-t6 text-ink-3 dark:text-ink-3-dark">
              일정 열기
              <ChevronRight className="w-4 h-4" />
            </span>
          </div>

          <h2 className="text-[20px] leading-[27px] font-bold tracking-[-0.02em] text-ink-1 dark:text-ink-1-dark truncate">
            {upcomingPlan.title}
          </h2>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-t6 text-ink-2 dark:text-ink-2-dark">
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="w-3.5 h-3.5 text-ink-3 dark:text-ink-3-dark" />
              {upcomingPlan.dateRange}
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-ink-3 dark:text-ink-3-dark" />
              {upcomingPlan.location}
            </span>
            <span className="text-ink-3 dark:text-ink-3-dark">
              항목 {upcomingPlan.itemCount}개
            </span>
          </div>

          {upcomingPlan.firstSpotSummary && (
            <div className="mt-3.5 flex items-center gap-2 rounded-box bg-subtle/80 dark:bg-subtle-dark px-3 py-2.5 text-t6 text-ink-2 dark:text-ink-2-dark">
              <Clock className="w-3.5 h-3.5 shrink-0 text-brand dark:text-brand-dark" />
              <span className="truncate">{upcomingPlan.firstSpotSummary}</span>
            </div>
          )}
        </button>
      )}

      {/* 2. 빠른 시작 2타일 (50:50 컴팩트 그리드) */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onOpenAiGenerator}
          className="list-card flex flex-col justify-between min-h-[96px] text-left bg-brand-soft/70 border-[#D6E6FF] dark:bg-brand-soft-dark/70 dark:border-[#243B5E]"
          data-testid="home-quick-ai"
        >
          <div className="flex items-center justify-between w-full">
            <span className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-brand text-white dark:bg-brand-dark dark:text-[#0B1220]">
              <Sparkles className="w-4 h-4" />
            </span>
            <span className="rounded-pill bg-surface dark:bg-surface-dark px-2 py-0.5 text-t7 font-bold text-brand dark:text-brand-dark">
              무료
            </span>
          </div>
          <div className="mt-3">
            <p className="text-t4 font-bold text-ink-1 dark:text-ink-1-dark">
              AI 10초 코스
            </p>
            <p className="text-t6 text-ink-2 dark:text-ink-2-dark truncate">
              한 줄로 일정표 생성
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={onOpenSavedPlaces}
          className="list-card flex flex-col justify-between min-h-[96px] text-left"
          data-testid="home-quick-vault"
        >
          <div className="flex items-center justify-between w-full">
            <span className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-warn-soft text-warn dark:bg-warn-soft-dark dark:text-warn-dark">
              <Bookmark className="w-4 h-4" />
            </span>
            <span className="text-t6 font-semibold text-ink-3 dark:text-ink-3-dark tabular-nums">
              {savedPlaceCount}곳
            </span>
          </div>
          <div className="mt-3">
            <p className="text-t4 font-bold text-ink-1 dark:text-ink-1-dark">
              장소 보관함
            </p>
            <p className="text-t6 text-ink-2 dark:text-ink-2-dark truncate">
              저장한 맛집·스팟 조합
            </p>
          </div>
        </button>
      </div>
    </section>
  );
};
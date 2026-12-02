import React from 'react';
import {
  ChevronLeft,
  Share2,
  MoreVertical,
  Plus,
  Calendar,
  ListChecks,
  Wallet,
  Images,
} from 'lucide-react';

export interface DayOption {
  id: string; // 'all' | 'day-1' ...
  label: string; // '전체' | 'Day 1'
  subLabel: string; // '1일 한눈에' | '12.5(토) · 3'
}

export type PlanSubTabKey = 'schedule' | 'checklist' | 'split' | 'photobook';

interface PlanDetailChromeProps {
  title: string;
  metaText: string; // 예: "12.5 (토) · 성수동"
  days: DayOption[];
  activeDayId: string;
  activeTab: PlanSubTabKey;
  showDayBar?: boolean; // 정산 탭 등에서는 false 권장
  onBack: () => void;
  onShare: () => void;
  onOpenMore: () => void;
  onSelectDay: (dayId: string) => void;
  onAddDay: () => void;
  onBulkEdit: () => void;
  onSelectTab: (tab: PlanSubTabKey) => void;
}

const SUBTABS: {
  key: PlanSubTabKey;
  label: string;
  Icon: React.FC<{ className?: string }>;
}[] = [
  { key: 'schedule', label: '일정', Icon: Calendar },
  { key: 'checklist', label: '준비물', Icon: ListChecks },
  { key: 'split', label: 'N빵 정산', Icon: Wallet },
  { key: 'photobook', label: '포토북', Icon: Images },
];

export const PlanDetailHeader: React.FC<PlanDetailChromeProps> = ({
  title,
  metaText,
  days,
  activeDayId,
  showDayBar = true,
  onBack,
  onShare,
  onOpenMore,
  onSelectDay,
  onAddDay,
  onBulkEdit,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-canvas/95 dark:bg-canvas-dark/95 backdrop-blur-sm border-b border-hairline/70 dark:border-hairline-dark">
      {/* 1단 슬림 헤더 (52px, 제목 공간 극대화) */}
      <div className="flex items-center justify-between h-[52px] px-2">
        <div className="flex items-center min-w-0 flex-1">
          <button
            type="button"
            onClick={onBack}
            className="icon-btn shrink-0"
            aria-label="뒤로가기"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <div className="min-w-0 ml-0.5">
            <h1 className="text-t4 font-bold text-ink-1 dark:text-ink-1-dark truncate">
              {title}
            </h1>
            <p className="text-t7 font-medium text-ink-3 dark:text-ink-3-dark truncate">
              {metaText}
            </p>
          </div>
        </div>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onShare}
            className="icon-btn"
            aria-label="일정 공유"
          >
            <Share2 className="w-[19px] h-[19px]" />
          </button>
          <button
            type="button"
            onClick={onOpenMore}
            className="icon-btn"
            aria-label="더보기"
          >
            <MoreVertical className="w-[19px] h-[19px]" />
          </button>
        </div>
      </div>

      {/* Day 필 행 (일정 탭에서만 노출, 44px 터치 보장) */}
      {showDayBar && (
        <div className="flex items-center justify-between gap-2 px-5 pb-2.5 pt-1">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            {days.map((day) => {
              const active = day.id === activeDayId;
              return (
                <button
                  key={day.id}
                  type="button"
                  onClick={() => onSelectDay(day.id)}
                  className={`shrink-0 min-h-[44px] px-3.5 rounded-box border text-left transition-colors duration-150 ${
                    active
                      ? 'bg-ink-1 border-ink-1 text-white dark:bg-ink-1-dark dark:border-ink-1-dark dark:text-canvas-dark'
                      : 'bg-surface border-hairline text-ink-1 dark:bg-surface-dark dark:border-hairline-dark dark:text-ink-1-dark'
                  }`}
                >
                  <div className="text-t6 font-bold leading-tight">{day.label}</div>
                  <div
                    className={`text-[10px] leading-tight mt-0.5 ${
                      active
                        ? 'text-white/75 dark:text-canvas-dark/70'
                        : 'text-ink-3 dark:text-ink-3-dark'
                    }`}
                  >
                    {day.subLabel}
                  </div>
                </button>
              );
            })}

            <button
              type="button"
              onClick={onAddDay}
              className="shrink-0 flex items-center justify-center min-w-[44px] min-h-[44px] rounded-box border border-dashed border-strongline text-ink-3 hover:text-ink-1 dark:border-strongline-dark dark:text-ink-3-dark"
              aria-label="일차 추가"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={onBulkEdit}
            className="shrink-0 min-h-[44px] px-2 text-t6 font-semibold text-brand dark:text-brand-dark"
          >
            일괄
          </button>
        </div>
      )}
    </header>
  );
};

export const PlanDetailSubTab: React.FC<{
  activeTab: PlanSubTabKey;
  onSelectTab: (tab: PlanSubTabKey) => void;
}> = ({ activeTab, onSelectTab }) => {
  return (
    <nav className="subtab" aria-label="일정 상세 메뉴">
      <div className="grid grid-cols-4">
        {SUBTABS.map(({ key, label, Icon }) => {
          const active = key === activeTab;
          return (
            <button
              key={key}
              type="button"
              data-active={active}
              onClick={() => onSelectTab(key)}
              className="subtab-item"
            >
              <Icon className="w-5 h-5" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
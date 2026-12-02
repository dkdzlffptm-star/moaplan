import React from 'react';
import {
  Utensils,
  Coffee,
  Compass,
  BedDouble,
  TrainFront,
  Heart,
  MoreHorizontal,
  MapPin,
  RefreshCw,
  Navigation,
  GripVertical,
} from 'lucide-react';

export type SpotCategory = 'food' | 'cafe' | 'spot' | 'stay' | 'move';

export interface TimelineSpotItem {
  id: string;
  order: number;
  time: string; // 예: "13:00"
  category: SpotCategory;
  title: string;
  address?: string;
  memo?: string;
  cost?: number;
  likes: number;
  isLiked?: boolean;
  nextDistanceText?: string; // 예: "1.2km · 도보 약 18분"
}

const CATEGORY_META: Record<
  SpotCategory,
  { label: string; Icon: React.FC<{ className?: string }>; cls: string }
> = {
  food: {
    label: '식당',
    Icon: Utensils,
    cls: 'bg-cat-food-bg text-cat-food-ink dark:bg-cat-food-bg-dark dark:text-cat-food-ink-dark',
  },
  cafe: {
    label: '카페',
    Icon: Coffee,
    cls: 'bg-cat-cafe-bg text-cat-cafe-ink dark:bg-cat-cafe-bg-dark dark:text-cat-cafe-ink-dark',
  },
  spot: {
    label: '명소',
    Icon: Compass,
    cls: 'bg-cat-spot-bg text-cat-spot-ink dark:bg-cat-spot-bg-dark dark:text-cat-spot-ink-dark',
  },
  stay: {
    label: '숙소',
    Icon: BedDouble,
    cls: 'bg-cat-stay-bg text-cat-stay-ink dark:bg-cat-stay-bg-dark dark:text-cat-stay-ink-dark',
  },
  move: {
    label: '이동',
    Icon: TrainFront,
    cls: 'bg-cat-move-bg text-cat-move-ink dark:bg-cat-move-bg-dark dark:text-cat-move-ink-dark',
  },
};

interface TimelineCardProps {
  item: TimelineSpotItem;
  isLast: boolean;
  onToggleLike: (id: string) => void;
  onOpenMenu: (id: string) => void;
  onOpenPlanB: (id: string) => void;
  onOpenMap: (id: string) => void;
  onOpenRoute?: (id: string) => void;
}

export const TimelineCard: React.FC<TimelineCardProps> = ({
  item,
  isLast,
  onToggleLike,
  onOpenMenu,
  onOpenPlanB,
  onOpenMap,
  onOpenRoute,
}) => {
  const { label, Icon, cls } = CATEGORY_META[item.category];

  return (
    <div className="relative flex gap-3" data-testid={`timeline-item-${item.id}`}>
      {/* 좌측 시간 + 순서축 (고정폭 46px) */}
      <div className="flex w-[46px] shrink-0 flex-col items-center pt-1">
        <span className="text-[12px] leading-[16px] font-bold text-ink-1 dark:text-ink-1-dark tabular-nums">
          {item.time}
        </span>
        <span className="mt-1.5 flex h-[22px] w-[22px] items-center justify-center rounded-full bg-brand text-[11px] font-bold text-white dark:bg-brand-dark dark:text-[#0B1220] tabular-nums">
          {item.order}
        </span>
        {!isLast && (
          <div className="mt-1.5 w-[1.5px] flex-1 border-l-[1.5px] border-dashed border-strongline dark:border-strongline-dark" />
        )}
      </div>

      {/* 우측 카드 + 이동 거리 칩 */}
      <div className="min-w-0 flex-1 pb-3">
        <article className="card p-4">
          {/* 1행: 카테고리 필 + 우측 컴팩트 액션 (44px 터치 보장) */}
          <div className="flex items-center justify-between -mt-1.5 -mr-2 mb-1">
            <div className="flex items-center gap-1.5">
              <GripVertical className="w-4 h-4 text-ink-4 dark:text-ink-4-dark shrink-0" />
              <span className={`inline-flex items-center gap-1 rounded-pill px-2.5 h-6 text-t7 font-semibold ${cls}`}>
                <Icon className="w-3 h-3" />
                {label}
              </span>
            </div>

            <div className="flex items-center">
              <button
                type="button"
                onClick={() => onToggleLike(item.id)}
                className="icon-btn min-w-[44px] min-h-[44px] gap-1 px-2 text-t6"
                aria-label="좋아요"
              >
                <Heart
                  className={`w-4 h-4 ${
                    item.isLiked
                      ? 'fill-danger text-danger dark:fill-danger-dark dark:text-danger-dark'
                      : 'text-ink-3 dark:text-ink-3-dark'
                  }`}
                />
                <span className="tabular-nums text-ink-2 dark:text-ink-2-dark">
                  {item.likes}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onOpenMenu(item.id)}
                className="icon-btn"
                aria-label="일정 메뉴"
              >
                <MoreHorizontal className="w-[18px] h-[18px]" />
              </button>
            </div>
          </div>

          {/* 2행: 장소명 */}
          <h3 className="text-t4 font-bold text-ink-1 dark:text-ink-1-dark leading-[22px]">
            {item.title}
          </h3>

          {/* 3행: 주소 & 메모 */}
          {item.address && (
            <p className="mt-1 flex items-center gap-1 text-t6 text-ink-3 dark:text-ink-3-dark truncate">
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{item.address}</span>
            </p>
          )}
          {item.memo && (
            <p className="mt-1 text-t6 text-ink-2 dark:text-ink-2-dark line-clamp-2">
              {item.memo}
            </p>
          )}

          {/* 4행: 하단 금액 + 플랜B/지도 */}
          <div className="mt-3 pt-3 border-t border-hairline dark:border-hairline-dark flex items-center justify-between gap-2">
            <span className="text-t5 font-bold text-ink-1 dark:text-ink-1-dark tabular-nums">
              {item.cost && item.cost > 0 ? `${item.cost.toLocaleString()}원` : '비용 미정'}
            </span>

            <div className="flex items-center gap-1.5 -my-1.5">
              <button
                type="button"
                onClick={() => onOpenPlanB(item.id)}
                className="inline-flex items-center gap-1 min-h-[44px] px-2.5 text-t6 font-semibold text-brand dark:text-brand-dark"
              >
                <span className="inline-flex items-center gap-1 rounded-pill bg-brand-soft dark:bg-brand-soft-dark px-2.5 h-8">
                  <RefreshCw className="w-3 h-3" />
                  플랜 B
                </span>
              </button>
              <button
                type="button"
                onClick={() => onOpenMap(item.id)}
                className="inline-flex items-center gap-1 min-h-[44px] px-1 text-t6 font-semibold text-ink-2 dark:text-ink-2-dark"
              >
                <span className="inline-flex items-center gap-1 rounded-pill bg-subtle dark:bg-subtle-dark px-2.5 h-8">
                  <MapPin className="w-3 h-3" />
                  지도
                </span>
              </button>
            </div>
          </div>
        </article>

        {/* 카드 간 이동 거리 칩 (타임라인 축 바로 우측 정렬) */}
        {!isLast && item.nextDistanceText && (
          <div className="mt-2.5 flex items-center justify-between rounded-pill bg-subtle/80 dark:bg-subtle-dark px-3 py-1.5">
            <span className="text-t6 font-medium text-ink-2 dark:text-ink-2-dark tabular-nums">
              {item.nextDistanceText}
            </span>
            {onOpenRoute && (
              <button
                type="button"
                onClick={() => onOpenRoute(item.id)}
                className="inline-flex items-center gap-1 -my-2 -mr-1 px-2 min-h-[44px] text-t6 font-semibold text-brand dark:text-brand-dark"
              >
                <Navigation className="w-3 h-3" />
                길찾기
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
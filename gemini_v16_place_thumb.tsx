import React, { useEffect, useState } from 'react';
import { miniMapStyle, type PlaceCategory, type PlacePhoto } from '../../lib/placePhoto';

export interface PlaceThumbProps {
  photo: PlacePhoto | null;
  loading?: boolean;
  category?: PlaceCategory;
  lat?: number | null;
  lng?: number | null;
  size?: number;
  alt?: string;
  className?: string;
}

const CATEGORY_FALLBACK: Record<
  PlaceCategory,
  { emoji: string; tintClass: string }
> = {
  food: {
    emoji: '🍽️',
    tintClass: 'bg-cat-food-bg text-cat-food-ink dark:bg-cat-food-bg-dark dark:text-cat-food-ink-dark',
  },
  cafe: {
    emoji: '☕',
    tintClass: 'bg-cat-cafe-bg text-cat-cafe-ink dark:bg-cat-cafe-bg-dark dark:text-cat-cafe-ink-dark',
  },
  sight: {
    emoji: '📸',
    tintClass: 'bg-cat-sight-bg text-cat-sight-ink dark:bg-cat-sight-bg-dark dark:text-cat-sight-ink-dark',
  },
  stay: {
    emoji: '🏨',
    tintClass: 'bg-cat-stay-bg text-cat-stay-ink dark:bg-cat-stay-bg-dark dark:text-cat-stay-ink-dark',
  },
  move: {
    emoji: '🚇',
    tintClass: 'bg-cat-move-bg text-cat-move-ink dark:bg-cat-move-bg-dark dark:text-cat-move-ink-dark',
  },
  etc: {
    emoji: '📍',
    tintClass: 'bg-cat-etc-bg text-cat-etc-ink dark:bg-cat-etc-bg-dark dark:text-cat-etc-ink-dark',
  },
};

function hasCoord(lat?: number | null, lng?: number | null): lat is number {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng)
  );
}

export const PlaceThumb: React.FC<PlaceThumbProps> = ({
  photo,
  loading = false,
  category = 'etc',
  lat,
  lng,
  size = 48,
  alt = '',
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [mapFailed, setMapFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [photo?.url]);

  useEffect(() => {
    setMapFailed(false);
  }, [lat, lng]);

  const boxStyle: React.CSSProperties = {
    width: `${size}px`,
    height: `${size}px`,
    minWidth: `${size}px`,
    minHeight: `${size}px`,
  };

  const catMeta = CATEGORY_FALLBACK[category] ?? CATEGORY_FALLBACK.etc;

  // 1순위: 검증된 실제 사진 (텍스트 오버레이 없음)
  if (photo && photo.url && !imgFailed) {
    return (
      <span
        style={boxStyle}
        className={`relative inline-flex shrink-0 overflow-hidden rounded-box bg-subtle dark:bg-white/5 ${className}`}
      >
        <img
          src={photo.url}
          alt={alt}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover object-center"
        />
      </span>
    );
  }

  // 비동기 사진 조회 중 스켈레톤(레이아웃 고정)
  if (loading) {
    return (
      <span
        style={boxStyle}
        aria-hidden="true"
        className={`inline-flex shrink-0 animate-pulse overflow-hidden rounded-box bg-subtle dark:bg-white/10 ${className}`}
      />
    );
  }

  // 2순위: 실제 위치 미니맵 타일 프리뷰 + 중앙 핀 점
  if (hasCoord(lat, lng) && !mapFailed) {
    const mapStyle = miniMapStyle(lat, lng, size);
    return (
      <span
        style={{ ...boxStyle, ...mapStyle }}
        aria-hidden="true"
        className={`relative inline-flex shrink-0 overflow-hidden rounded-box border border-hairline bg-no-repeat dark:border-white/10 ${className}`}
      >
        {/* 타일 로드 여부 확인용 숨김 이미지 */}
        <img
          src={`https://tile.openstreetmap.org/16/${Math.floor(
            ((lng + 180) / 360) * Math.pow(2, 16),
          )}/${Math.floor(
            ((1 -
              Math.log(
                Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180),
              ) /
                Math.PI) /
              2) *
              Math.pow(2, 16),
          )}.png`}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setMapFailed(true)}
          className="hidden"
        />
        <span className="pointer-events-none absolute left-1/2 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-brand shadow-sm" />
      </span>
    );
  }

  // 3순위: 카테고리 비주얼
  return (
    <span
      style={boxStyle}
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-box text-[18px] ${catMeta.tintClass} ${className}`}
    >
      {catMeta.emoji}
    </span>
  );
};
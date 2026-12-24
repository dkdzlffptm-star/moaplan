import { useEffect, useState, type CSSProperties } from 'react';
import { miniMapStyle, miniMapTileUrl, type PlaceCategory, type PlacePhoto } from '../../lib/placePhoto';
import { CATEGORY_META } from '../../types';

/**
 * 장소 검색 결과의 48px 썸네일.
 *   1) 확인된 실제 사진 → 2) 위치 미니맵 타일 프리뷰(가운데 점) → 3) 카테고리 비주얼
 * 사진 위에는 아무 글자도 얹지 않는다(동명 장소 오인 방지). 크기는 항상 고정이라
 * 사진이 늦게 와도 목록이 흔들리지 않는다.
 *
 * v23.39: 미니맵 타일 줌을 16 → 14 로 낮췄다. 48px 상자에 z16(약 110m)을 크롭하면
 * 지도가 아니라 커다란 글자 조각(`戎橋`·`難波三丁目`)만 보여서 지도처럼 읽히지 않았다.
 * z14(약 430m)면 강·큰길·공원이 한눈에 들어와 '동네 어디쯤'이 바로 읽힌다.
 */
const THUMB_ZOOM = 14;
const CATEGORY_TINT: Record<PlaceCategory, string> = {
  food: 'bg-cat-food-bg text-cat-food-ink dark:bg-cat-food-bg-dark dark:text-cat-food-ink-dark',
  cafe: 'bg-cat-cafe-bg text-cat-cafe-ink dark:bg-cat-cafe-bg-dark dark:text-cat-cafe-ink-dark',
  sight: 'bg-cat-sight-bg text-cat-sight-ink dark:bg-cat-sight-bg-dark dark:text-cat-sight-ink-dark',
  stay: 'bg-cat-stay-bg text-cat-stay-ink dark:bg-cat-stay-bg-dark dark:text-cat-stay-ink-dark',
  move: 'bg-cat-move-bg text-cat-move-ink dark:bg-cat-move-bg-dark dark:text-cat-move-ink-dark',
  etc: 'bg-cat-etc-bg text-cat-etc-ink dark:bg-cat-etc-bg-dark dark:text-cat-etc-ink-dark',
};

function hasCoord(lat?: number | null, lng?: number | null): { lat: number; lng: number } | null {
  if (typeof lat !== 'number' || typeof lng !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng };
}

export function PlaceThumb({
  photo,
  loading = false,
  category = 'etc',
  lat,
  lng,
  size = 48,
  alt = '',
  className = '',
  badge = false,
}: {
  photo: PlacePhoto | null;
  loading?: boolean;
  category?: PlaceCategory;
  lat?: number | null;
  lng?: number | null;
  size?: number;
  alt?: string;
  className?: string;
  /** 사진이 아닐 때 '지도 위치'·'사진 없음'을 분명히 표시한다(오혜 방지) */
  badge?: boolean;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const [mapFailed, setMapFailed] = useState(false);
  /** 미니맵 타일이 아직 오지 않았을 때 — 회색 빈 상자 대신 카테고리 아이콘을 깔아 둔다(v23.37). */
  const [mapLoaded, setMapLoaded] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [photo?.url]);

  useEffect(() => {
    setMapFailed(false);
    setMapLoaded(false);
  }, [lat, lng]);

  /**
   * v23.40: 타일 프리로드는 **화면 밖 `new Image()`** 로 한다.
   * v23.37~v23.39 는 상자 안에 `className="hidden"` + `loading="lazy"` 인 `<img>` 를 두고
   * onLoad 로 상태를 봤는데, display:none 인 lazy 이미지는 캐시가 따뜻할 때
   * load 가 끝까지 오지 않아(`naturalWidth 256 · complete false`) 썸네일이 영원히
   * 카테고리 이모지로 남았다(390×844 실측 9개 모두 10초까지 미전환).
   * 이미지 객체는 HTML 파싱·뷰포트 판정과 무관하게 곷장 fetch 되므로 결정적이다.
   */
  useEffect(() => {
    const p = hasCoord(lat, lng);
    if (!p) return undefined;
    let alive = true;
    const im = new Image();
    im.referrerPolicy = 'no-referrer';
    im.onload = () => { if (alive) setMapLoaded(true); };
    im.onerror = () => { if (alive) setMapFailed(true); };
    im.src = miniMapTileUrl(p.lat, p.lng, THUMB_ZOOM);
    return () => { alive = false; };
  }, [lat, lng]);

  const boxStyle: CSSProperties = {
    width: `${size}px`,
    height: `${size}px`,
    minWidth: `${size}px`,
    minHeight: `${size}px`,
  };
  const meta = CATEGORY_META[category] ?? CATEGORY_META.etc;

  // 1순위: 확인된 실제 사진
  if (photo && photo.url && !imgFailed) {
    return (
      <span
        style={boxStyle}
        className={`relative inline-flex shrink-0 overflow-hidden rounded-box ${CATEGORY_TINT[category] ?? CATEGORY_TINT.etc} ${className}`}
        data-thumb="photo"
      >
        {/*
         * v23.118 ① — 사진을 받아 오는 동안·깨진 사진이 남는 순간에도 빈 회색 상자가 보이지 않게
         * 카테고리 아이콘을 바탕에 깔고 그 위에 사진을 얹는다(실패하면 onError → 미니맵/카테고리로 폴백).
         */}
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-[18px] leading-none" aria-hidden="true">
          {meta.emoji}
        </span>
        <img
          src={photo.url}
          alt={alt}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="relative h-full w-full object-cover object-center"
        />
      </span>
    );
  }

  /*
   * v23.118 ① — 사진을 찾는 동안(loading)에도 빈 회색 스켈레톤 대신 미니맵/카테고리 비주얼을 그대로 보여 준다
   * (Gemini 1순위: 09-place-detail 의 빈 회색 썸네일 — 사진 조회가 늦게 끝나면 그 사이가 빈 상자로 남았다).
   * 사진이 확인되면 위 1순위 분기가 그 자리에서 사진으로 바뀐다 — 레이아웃 크기는 그대로다.
   */

  // 2순위: 실제 위치 미니맵 타일 프리뷰 + 가운데 점
  const point = hasCoord(lat, lng);
  if (point && !mapFailed) {
    return (
      <span
        style={{ ...boxStyle, ...miniMapStyle(point.lat, point.lng, size, mapLoaded, THUMB_ZOOM) }}
        aria-hidden="true"
        className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-box border border-hairline bg-no-repeat dark:border-white/10 ${CATEGORY_TINT[category] ?? CATEGORY_TINT.etc} ${className}`}
        data-thumb="minimap"
        data-map-loaded={mapLoaded ? '1' : '0'}
        data-thumb-pending={loading ? '1' : undefined}
      >
        {/* 타일이 오기 전에는 카테고리 아이콘이 보인다 — 빈 회색 상자로 남지 않게(v23.37). */}
        {!mapLoaded && <span className={`pointer-events-none text-[18px] leading-none ${loading ? 'opacity-80' : ''}`}>{meta.emoji}</span>}
        {/* 가운데 점은 타일이 그려진 뒤에만 — 아이콘 위에 점이 겹치면 이모지 한가운데가 가려진다(v23.118 Gemini 교차검증 [중]). */}
        {mapLoaded && <span className="pointer-events-none absolute left-1/2 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-brand shadow-sm" />}
        {/* '지도 위치' 라벨은 실제로 지도가 그려진 뒤에만 — 아이콘만 떠 있는데 '지도 위치'라고 적히면
            미완성 화면처럼 읽힌다(v23.37 제미나이 교차검증). */}
        {badge && mapLoaded && (
          <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-[#0B1220]/60 py-[1px] text-center text-[8px] font-bold leading-tight text-white">
            지도 위치
          </span>
        )}
      </span>
    );
  }

  // 3순위: 카테고리 비주얼
  return (
    <span
      style={boxStyle}
      aria-hidden="true"
      className={`relative inline-flex shrink-0 items-center justify-center rounded-box text-[18px] ${CATEGORY_TINT[category] ?? CATEGORY_TINT.etc} ${className}`}
      data-thumb="category"
      data-thumb-pending={loading ? '1' : undefined}
    >
      {meta.emoji}
      {badge && (
        <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-[#0B1220]/45 py-[1px] text-center text-[8px] font-bold leading-tight text-white">
          사진 없음
        </span>
      )}
    </span>
  );
}

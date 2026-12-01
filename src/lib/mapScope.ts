import type { Plan, PlanItem } from '../types';
import { coordOf } from './geo';
import { areaCenter, isOverseas } from '../data/places';

/**
 * 지도 범위(국내/해외) 판별.
 *
 * 카카오맵 JS SDK 는 **대한민국 영토의 타일만** 제공한다. 해외 좌표를 카카오맵으로 열면
 * 지도는 그곳으로 이동하지만 타일이 빈 배경으로 나온다(카카오 데브톡 공식 답변).
 * 그래서 화면(보고 있는 Day, 장소 선택 시트의 대상 Day·중심 좌표)의 좌표를 보고
 *  - 전부 대한민국 영토 안이면: [기본 지도 | 구글맵 | 카카오맵] 3택을 그대로 노출
 *  - 해외 좌표가 하나라도 섞여 있으면: 카카오맵을 숨기고 구글맵으로 자동 전환
 * 한다. 판별만 담당하고, 실제 지도 선택은 `lib/mapProvider.ts` 가 한다.
 */
export interface LatLng {
  lat: number;
  lng: number;
}

/** 대한민국 영토 대략 경계(본토 + 제주·울릉·독도). 카카오맵 타일이 제공되는 범위와 같은 기준. */
export const KOREA_BOUNDS = { minLat: 33, maxLat: 38.7, minLng: 124.5, maxLng: 131.9 };

/** 좌표가 대한민국 영토 안인지. 좌표가 없거나 숫자가 아니면 false. */
export function isKoreaPoint(point?: Partial<LatLng> | null): boolean {
  if (!point) return false;
  const lat = Number(point.lat);
  const lng = Number(point.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  return (
    lat >= KOREA_BOUNDS.minLat &&
    lat <= KOREA_BOUNDS.maxLat &&
    lng >= KOREA_BOUNDS.minLng &&
    lng <= KOREA_BOUNDS.maxLng
  );
}

/** 목록 중 **해외 좌표가 하나라도** 있는지. 좌표가 없는 항목은 판별에서 건너뛴다. */
export function anyOverseas(points: Array<Partial<LatLng> | null | undefined>): boolean {
  return points.some((point) => {
    if (!point) return false;
    const lat = Number(point.lat);
    const lng = Number(point.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
    return !isKoreaPoint({ lat, lng });
  });
}

/** 목적지 문자열 기준(좌표가 아직 없는 Day·장소 선택 시트의 초기 중심)이 해외인지. */
export function destinationOverseas(destination?: string | null): boolean {
  const text = destination ?? '';
  if (!text.trim()) return false;
  if (isOverseas(text)) return true;
  return !isKoreaPoint(areaCenter(text));
}

/** Day 의 장소 좌표(좌표가 비면 목적지 기반 추정 좌표)를 모두 모은다. */
export function dayCoords(plan: Pick<Plan, 'destination'>, dayItems: PlanItem[]): LatLng[] {
  return dayItems.map((item, idx) => {
    const [lat, lng] = coordOf(plan, item, idx);
    return { lat, lng };
  });
}

/**
 * 한 Day 의 지도 범위가 해외인지.
 * - 그 Day 에 장소가 있으면: 장소 좌표 중 하나라도 국내 밖이면 해외(국내+해외 혼합 포함).
 * - 장소가 하나도 없으면: 일정 목적지로 판단한다(도쿄 여행의 빈 Day 1 에서도 카카오맵을 숨긴다).
 */
export function dayMapOverseas(plan: Pick<Plan, 'destination'>, dayItems: PlanItem[]): boolean {
  if (dayItems.length === 0) return destinationOverseas(plan.destination);
  return anyOverseas(dayCoords(plan, dayItems));
}

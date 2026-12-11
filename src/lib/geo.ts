import { getLang } from './i18n';
import type { PlanItem } from '../types';
import { destinationCenter } from '../data/destinations';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function weekdayKo(dateISO: string, dayIndex: number): string {
  if (!dateISO) return '';
  const d = new Date(`${dateISO}T00:00:00`);
  if (Number.isNaN(d.getTime())) return '';
  d.setDate(d.getDate() + (Math.max(1, dayIndex) - 1));
  return WEEKDAYS[d.getDay()];
}

export function isClosedOnDay(startDate: string, dayIndex: number, closedDay: string): boolean {
  if (!closedDay || closedDay === '연중무휴') return false;
  const wd = weekdayKo(startDate, dayIndex);
  return Boolean(wd) && wd === closedDay;
}

/**
 * **실제로 저장된** 좌표만 돌려준다. 없으면 null.
 *
 * `coordOf()` 는 지도·거리 표시를 위해 도시 중심에서 조금씩 띄운 추정 좌표를 만들지만,
 * 그 값을 길찾기 주소에 넘기면 사용자가 엉뚱한 곳으로 안내받는다(v23.16). 길찾기·지도 앱
 * 주소에는 이 함수를 쓴다.
 */
export function realCoordsOf(item: { lat?: number | null; lng?: number | null }): [number, number] | null {
  const lat = item.lat;
  const lng = item.lng;
  if (typeof lat !== 'number' || typeof lng !== 'number') return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return [lat, lng];
}

/** 좌표가 비어 있는 항목에 목적지 기반 추정 좌표를 채운다. */
export function coordOf(plan: { destination: string }, item: PlanItem, index: number): [number, number] {
  if (typeof item.lat === 'number' && typeof item.lng === 'number') return [item.lat, item.lng];
  // 목적지(사전 도시·전 세계 검색으로 고른 도시 포함)의 좌표를 기준으로 조금씩 떨어뜨려 둔다.
  const base = destinationCenter(plan.destination);
  const isOsaka = (plan.destination || '').includes('오사카');
  const baseLat = base?.lat ?? (isOsaka ? 34.66855 : 37.54444);
  const baseLng = base?.lng ?? (isOsaka ? 135.50272 : 127.05611);
  const scale = base ? 0.004 : 0.0022;
  const offset = (index + 1) * scale;
  return [
    baseLat + offset * (index % 2 === 0 ? 1 : -0.6),
    baseLng + offset * (index % 2 === 0 ? 0.7 : -1),
  ];
}

export function dayDistanceKm(plan: { destination: string }, items: PlanItem[]): number {
  let km = 0;
  for (let i = 0; i < items.length - 1; i += 1) {
    const a = coordOf(plan, items[i], i);
    const b = coordOf(plan, items[i + 1], i + 1);
    km += haversineKm(a[0], a[1], b[0], b[1]);
  }
  return km;
}

export function distanceLabel(km: number): string {
  const en = getLang() === 'en';
  if (!Number.isFinite(km) || km <= 0) return en ? 'Right next to each other' : '바로 인접';
  const dist = km < 1 ? `${Math.round(km * 1000)}m` : `${km.toFixed(1)}km`;
  if (km < 1.5) return en ? `${dist} · ~${Math.max(2, Math.round(km * 15))} min walk` : `${dist} · 도보 약 ${Math.max(2, Math.round(km * 15))}분`;
  if (km < 8) return en ? `${dist} · ~${Math.max(5, Math.round(km * 3.5))} min drive` : `${dist} · 차량 약 ${Math.max(5, Math.round(km * 3.5))}분`;
  // 30km 안쪽은 도시 안 이동 — 대중교통 분으로 어림한다.
  if (km < 30) return en ? `${dist} · ~${Math.max(10, Math.round(km * 2.5))} min transit` : `${dist} · 대중교통 약 ${Math.max(10, Math.round(km * 2.5))}분`;
  // 100km 넘는 구간에 '대중교통 3,400분' 같은 숫자를 붙이면 앱을 믿지 않게 된다 — 장거리로만 알린다.
  if (km >= 100) return en ? `${dist} · long-distance` : `${dist} · 장거리 이동`;
  return en ? `${dist} · ~${Math.max(20, Math.round(km * 1.5))} min drive` : `${dist} · 차량 약 ${Math.max(20, Math.round(km * 1.5))}분`;
}

/** 최단 동선(그리디) 정렬: 첫 항목을 유지하고 가까운 곳부터 이어 붙인다. */
export function optimizeRoute(plan: { destination: string }, items: PlanItem[]): PlanItem[] {
  if (items.length <= 2) return items;
  const rest = items.map((item, idx) => ({ item, coord: coordOf(plan, item, idx) }));
  const ordered = [rest.shift()!];
  while (rest.length > 0) {
    const last = ordered[ordered.length - 1];
    let best = 0;
    let bestDist = Infinity;
    rest.forEach((cand, idx) => {
      const d = haversineKm(last.coord[0], last.coord[1], cand.coord[0], cand.coord[1]);
      if (d < bestDist) {
        bestDist = d;
        best = idx;
      }
    });
    ordered.push(rest.splice(best, 1)[0]);
  }
  return ordered.map((x) => x.item);
}

export function moveBlock(items: PlanItem[], selected: Set<string>, direction: 'up' | 'down' | 'top' | 'bottom'): PlanItem[] {
  if (direction === 'top') {
    return [...items.filter((i) => selected.has(i.id)), ...items.filter((i) => !selected.has(i.id))];
  }
  if (direction === 'bottom') {
    return [...items.filter((i) => !selected.has(i.id)), ...items.filter((i) => selected.has(i.id))];
  }
  const arr = [...items];
  if (direction === 'up') {
    for (let i = 1; i < arr.length; i += 1) {
      if (selected.has(arr[i].id) && !selected.has(arr[i - 1].id)) {
        [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
      }
    }
  } else {
    for (let i = arr.length - 2; i >= 0; i -= 1) {
      if (selected.has(arr[i].id) && !selected.has(arr[i + 1].id)) {
        [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]];
      }
    }
  }
  return arr;
}

export function swapPosition(items: PlanItem[], a: string, b: string): PlanItem[] {
  const arr = [...items];
  const i1 = arr.findIndex((x) => x.id === a);
  const i2 = arr.findIndex((x) => x.id === b);
  if (i1 >= 0 && i2 >= 0) [arr[i1], arr[i2]] = [arr[i2], arr[i1]];
  return arr;
}

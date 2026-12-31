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

/**
 * 좌표가 비어 있는 항목에 목적지 기반 추정 좌표를 채운다.
 *
 * **지도에 핀을 찍거나 거리·이동시간을 보여 주는 데 쓰지 않는다**(v23.20 ①-1).
 * 그런 화면은 `realCoordsOf()` 로 실제 저장된 좌표만 쓴다. 이 함수는 (1) Day 의 국내/해외
 * 판별, (2) 사용자가 요청한 '최단 동선 정렬'의 순서 계산처럼 **화면에 수치로 드러나지 않는**
 * 내부 계산에만 남겨 둔다.
 */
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

/**
 * 하루 동선의 직선거리 합 — **실제 좌표가 있는 장소만** 잇는다(v23.20 ①-1).
 *
 * 예전에는 좌표 없는 장소에 도시 중심 + 인덱스 오프셋(`coordOf`)을 만들어 거리를 셌다.
 * AI 코스·투표 확정처럼 좌표 없이 담긴 17곳에도 "총 22.6km"가 찍혀 사용자가 실제 동선으로
 * 믿었다. 이제 좌표 없는 곳은 건너뛰고, 화면은 그 사실을 함께 알린다.
 */
export function dayDistanceKm(_plan: { destination: string }, items: PlanItem[]): number {
  let km = 0;
  let prev: [number, number] | null = null;
  for (const item of items) {
    const coord = realCoordsOf(item);
    if (!coord) continue;
    if (prev) km += haversineKm(prev[0], prev[1], coord[0], coord[1]);
    prev = coord;
  }
  return km;
}

/**
 * 두 장소 사이 거리·이동 시간 어림 — **좌표 직선거리**다(실제 도로 거리 아님).
 * v23.28 — 실측 도보 시간처럼 읽히던 `453m · 도보 약 7분` 을 `직선 약 450m · 걸어서 약 7분` 으로:
 *   · 앞에 '직선'을 붙이고 100m 이상은 10m 단위로 어림해 정밀 측정처럼 보이지 않게 한다.
 *   · 이동 시간은 거리×속도 어림이라 '약'을 유지한다.
 * v23.30 — 1.5km 안쪽은 `직선 약 450m · 도심 도보 약 7~8분` 으로. 도심(골목·횡단보도·신호) 기준임과
 *   범위를 함께 적어, 4km/h 직선 환산값이 실제 걸음보다 짧아 보이지 않게 한다.
 */
/**
 * v23.168 ③ — 지도 상단 '직선 약' 합계 표기.
 *   구간 칩(distanceLabel·shortRouteGapParts)은 100m 이상을 10m 단위로 반올림해 '450m'처럼 적는데,
 *   합계는 1m 단위로 반올림해 '753m'처럼 적어 구간 합(450+300=750m)과 어긌냈다(Gemini Pro 2차).
 *   합계도 같은 10m 단위(100m 이상)로 반올림해 '약 750m'로 적는다.
 */
export function straightDistanceText(km: number): string {
  if (!Number.isFinite(km) || km <= 0) return '0m';
  if (km < 1) {
    const meters = km * 1000;
    const rounded = meters < 100 ? Math.round(meters) : Math.round(meters / 10) * 10;
    /* v23.168 교차리뷰 반영 — 0.995~0.999km 는 10m 반올림하면 1000m 가 된다(1.000km 는 '1.0km'). 1000m 대신 '1.0km' 로 승격. */
    if (rounded >= 1000) return '1.0km';
    return `${rounded}m`;
  }
  return `${km.toFixed(1)}km`;
}

export function distanceLabel(km: number): string {
  const en = getLang() === 'en';
  if (!Number.isFinite(km) || km <= 0) return en ? 'Right next to each other' : '바로 인접';
  const meters = km * 1000;
  const dist = km < 1 ? `${meters < 100 ? Math.round(meters) : Math.round(meters / 10) * 10}m` : `${km.toFixed(1)}km`;
  const straight = en ? `Straight ~${dist}` : `직선 약 ${dist}`;
  // 100m 안쪽에 '도보 2분'을 붙이면 숫자가 우스워진다 — 걸어서 바로 닿는 거리로 적는다(v23.23).
  if (km < 0.12) return en ? `${straight} · a short walk` : `${straight} · 걸어서 바로`;
  /* 분기는 **화면에 찍히는 값**으로 맞춘다(v23.30) — 1.48km 와 1.51km 는 둘 다 '1.5km' 로 보이는데
     하나는 도보, 하나는 차로가 되면 같은 거리 표기가 다른 이동 수단을 말해 계산 오류로 읽힌다. */
  const shownKm = km < 1 ? km : Math.round(km * 10) / 10;
  if (shownKm <= 1.5) {
    /* v23.30 — 골목길·횡단보도·신호 대기 때문에 직선거리÷4km/h 보다 더 걸린다.
       '직선 약 450m · 도심 도보 약 7~8분' 처럼 **도심 도보 기준**임을 밝히고 분을 범위로 적어,
       실측 경로 안내로 오해하지 않으면서도 어림값이 실제보다 짧아 보이지 않게 한다. */
    const lo = Math.max(2, Math.round(km * 15));
    const hi = lo + Math.max(1, Math.round(lo * 0.18));
    return en ? `${straight} · ~${lo}–${hi} min walk in the city` : `${straight} · 도심 도보 약 ${lo}~${hi}분`;
  }
  /* v23.177 ② — '차로·대중교통 시간'은 실제 경로 계산이 아니라 직선거리를 평균 속도로 나눈 환산값이다.
     화면 문구가 실제 경로·운전 시간으로 읽히지 않도록 '환산'을 붙인다(팩트 시트와 같은 사실). */
  if (km < 8) return en ? `${straight} · ~${Math.max(5, Math.round(km * 3.5))} min car (straight-line est.)` : `${straight} · 차로 환산 약 ${Math.max(5, Math.round(km * 3.5))}분`;
  // 30km 안쪽은 도시 안 이동 — 대중교통 분으로 환산한다.
  if (km < 30) return en ? `${straight} · ~${Math.max(10, Math.round(km * 2.5))} min transit (straight-line est.)` : `${straight} · 대중교통 환산 약 ${Math.max(10, Math.round(km * 2.5))}분`;
  // 100km 넘는 구간에 '대중교통 3,400분' 같은 숫자를 붙이면 앱을 믿지 않게 된다 — 장거리로만 알린다.
  if (km >= 100) return en ? `${straight} · long-distance` : `${straight} · 장거리 이동`;
  return en ? `${straight} · ~${Math.max(20, Math.round(km * 1.5))} min car (straight-line est.)` : `${straight} · 차로 환산 약 ${Math.max(20, Math.round(km * 1.5))}분`;
}

/**
 * 최단 동선(그리디) 정렬 — 실제 좌표가 있는 장소끼리만 순서를 바꾼다(v23.20).
 * 좌표 없는 장소는 원래 자리에 그대로 두어, 위치를 모르는 곳이 동선 계산에 섞이지 않게 한다.
 */
/**
 * 공항이 낀 구간인지 — '간사이 국제공항 도착' → '난바 호텔 체크인' 처럼 공항과 시내를 오가는 구간.
 *
 * v23.38 — 이런 구간은 35km 안팎이라 `직선 약 34.9km · 차로 약 52분` 으로 찍혔다. 그런데 실제
 * 이동은 전철·리무진이고 일정 메모에도 '난카이선 특급 45분' 이라고 적혀 있어, 화면 두 곳이
 * 다른 말을 했다. 공항 구간은 거리 대신 **어떤 이동인지**를 먼저 알린다.
 */
export function airportLegKind(titleA: string, titleB: string): 'none' | 'to-city' | 'flight' {
  const isAirport = (t: string) => /공항|airport|空港|机场|機場/i.test(t ?? '');
  const a = isAirport(titleA);
  const b = isAirport(titleB);
  if (a && b) return 'flight';
  if (a || b) return 'to-city';
  return 'none';
}

/** 두 장소 사이 거리 라벨 — 공항 구간은 이동 수단을 짚어 준다(`distanceLabel` 의 공항판). */
export function routeGapLabel(km: number, titleA = '', titleB = ''): string {
  const kind = airportLegKind(titleA, titleB);
  if (kind === 'none') return distanceLabel(km);
  const en = getLang() === 'en';
  if (!Number.isFinite(km) || km <= 0) return en ? 'Right next to each other' : '바로 인접';
  const meters = km * 1000;
  const dist = km < 1 ? `${meters < 100 ? Math.round(meters) : Math.round(meters / 10) * 10}m` : `${km.toFixed(1)}km`;
  if (kind === 'flight') return en ? `Straight ~${dist} · by air` : `직선 약 ${dist} · 항공편 이동`;
  return en ? `Straight ~${dist} · airport transfer` : `직선 약 ${dist} · 공항 ↔ 시내 이동`;
}

/**
 * v23.164 — 지도 구간 칩용 짧은 거리 라벨.
 * 360px 구간 칩에서 '2→3 직선' 뒤 거리 숫자가 페이드·힌트 버튼에 가리던 문제를 풀기 위해
 * 칩에는 '450m · 도보 7~8분' 처럼 거리와 이동 시간만 남긴다(직선·도심·약은 헤더 합계와 각주, aria·title 이 말한다).
 *
 * v23.165 ③ — 그때 뺐던 한정어 '직선'이 화면에서 사라져 확정 도보 시간처럼 보인다는 지적(Haiku 5.5)과
 * 360px 에서 둘째 칩 끝자락이 힌트 버튼에 가리던 문제(Gemini)를 함께 푼다:
 *   · 칩을 두 줄(윗줄 '직선 약 450m' · 아랫줄 '도보 약 7~8분')로 나눠 폭을 157px→약 128px 로 줄인다.
 *     두 구간이 360px 한 줄에 모두 들어가(2×128+6=262 ≤ 302) 페이드·힌트가 둘째 칩을 가리지 않는다.
 *   · 거리 앞에 '직선', 시간 앞에 '약'을 다시 붙여 어림값임을 화면에 직접 말한다.
 *   · 전체 문구(aria·title)는 routeGapLabel 그대로라 추정 근거는 접근성 이름과 지도 안내가 맡는다.
 */
export function shortRouteGapParts(km: number, titleA = '', titleB = ''): { main: string; sub: string } {
  const en = getLang() === 'en';
  if (!Number.isFinite(km) || km <= 0) return { main: en ? 'Right next to each other' : '바로 인접', sub: '' };
  const meters = km * 1000;
  const dist = km < 1 ? `${meters < 100 ? Math.round(meters) : Math.round(meters / 10) * 10}m` : `${km.toFixed(1)}km`;
  const main = en ? `Straight ~${dist}` : `직선 약 ${dist}`;
  const kind = airportLegKind(titleA, titleB);
  if (kind === 'flight') return { main, sub: en ? 'by air' : '항공편 이동' };
  if (kind === 'to-city') return { main, sub: en ? 'airport transfer' : '공항 ↔ 시내 이동' };
  if (km < 0.12) return { main, sub: en ? 'short walk' : '걸어서 바로' };
  const shownKm = km < 1 ? km : Math.round(km * 10) / 10;
  if (shownKm <= 1.5) {
    const lo = Math.max(2, Math.round(km * 15));
    const hi = lo + Math.max(1, Math.round(lo * 0.18));
    return { main, sub: en ? `~${lo}–${hi} min walk` : `도보 약 ${lo}~${hi}분` };
  }
  /* v23.177 ② — 구간 칩 둘째 줄도 직선거리 환산임을 문구에 담는다('차로 환산 약 6분' · '대중교통 환산 약 15분'). */
  if (km < 8) return { main, sub: en ? `~${Math.max(5, Math.round(km * 3.5))} min car (est.)` : `차로 환산 약 ${Math.max(5, Math.round(km * 3.5))}분` };
  if (km < 30) return { main, sub: en ? `~${Math.max(10, Math.round(km * 2.5))} min transit (est.)` : `대중교통 환산 약 ${Math.max(10, Math.round(km * 2.5))}분` };
  if (km >= 100) return { main, sub: en ? 'long-distance' : '장거리' };
  return { main, sub: en ? `~${Math.max(20, Math.round(km * 1.5))} min car (est.)` : `차로 환산 약 ${Math.max(20, Math.round(km * 1.5))}분` };
}

export function shortRouteGapLabel(km: number, titleA = '', titleB = ''): string {
  const p = shortRouteGapParts(km, titleA, titleB);
  return p.sub ? `${p.main} · ${p.sub}` : p.main;
}

export function optimizeRoute(_plan: { destination: string }, items: PlanItem[]): PlanItem[] {
  const located = items
    .map((item, idx) => ({ item, idx, coord: realCoordsOf(item) }))
    .filter((row): row is { item: PlanItem; idx: number; coord: [number, number] } => Boolean(row.coord));
  if (located.length <= 2) return items;
  const rest = located.slice(1);
  const ordered = [located[0]];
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
  // 좌표 있는 장소가 있던 자리에만 새 순서를 채워 넣는다.
  const result = [...items];
  located.forEach((row, i) => {
    result[row.idx] = ordered[i].item;
  });
  return result;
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

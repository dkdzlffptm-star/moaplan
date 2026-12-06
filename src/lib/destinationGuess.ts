/**
 * 장소 → 여행지(도시) 추정.
 *
 * 목적지를 정하지 않고('미정'·빠른 시작) 일정을 짜다가 해외 장소를 넣으면,
 * 그 장소의 주소·좌표로 어느 도시 일정인지 짐작해 현지 시간·통화로 맞추도록 제안한다.
 * 판단은 `data/destinations.ts` 사전과 주소 문자열, 그리고 좌표 거리만 쓴다(네트워크 없음).
 *
 * 순서
 *   1) 좌표가 대한민국 밖이고 사전 도시에서 150km 이내면 그 도시
 *      (좌표는 주소보다 분명하다 — '미국 워싱턴주 시애틀'을 워싱턴 DC 로 오해하지 않는다)
 *   2) 주소 → 현지 주소 → 장소명 순서로 사전(도시·나라·별칭)에 맞는 곳이 있으면 그곳
 *      ('일본 오사카시 주오구 도톤보리' → 오사카, '파리 에펠탑' → 파리)
 *   3) 국내 주소·국내 좌표면 국내 도시(대개 null 로 걸러진다 — 시차가 없어 제안하지 않는다)
 */
import { DESTINATIONS, findDestination, firstDestinationInText, type TripDestination } from '../data/destinations';
import { destinationMetaOf } from '../data/dynamicDestinations';
import { destinationOverseas, isKoreaPoint } from './mapScope';
import { currencyForDestination, rateForCurrency } from './planCurrency';
import { nightLabel } from './date';
import { destinationCityLabel } from './timezone';
import type { PlanPatch } from '../services/types';
import type { Plan } from '../types';

/** 장소 카드·검색 결과에서 추정에 쓰는 필드만. */
export interface PlaceLike {
  title?: string | null;
  address?: string | null;
  local_address?: string | null;
  lat?: number | null;
  lng?: number | null;
}

/** 좌표로 도시를 인정하는 최대 거리 — 도시 근교(공항·근교 도시)까지 포함한다. */
export const NEAREST_CITY_KM = 150;

const EARTH_KM = 6371;

/** 두 좌표의 대권 거리(km). */
export function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** 좌표에서 가장 가까운 사전 도시. */
export function nearestDestination(lat: number, lng: number): { dest: TripDestination; km: number } | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  let best: { dest: TripDestination; km: number } | null = null;
  for (const dest of DESTINATIONS) {
    const km = distanceKm(lat, lng, dest.lat, dest.lng);
    if (!best || km < best.km) best = { dest, km };
  }
  return best;
}

const textOf = (value?: string | null) => (value ?? '').trim();

/**
 * 장소 하나에서 여행지를 추정한다.
 * 국내면 국내 도시를 돌려주고, 아무것도 모르면 null.
 * 부르는 쪽이 `scope === 'overseas'` 로 걸러 쓴다.
 */
export function guessDestinationFromPlace(place: PlaceLike | null | undefined): TripDestination | null {
  if (!place) return null;
  const lat = Number(place.lat);
  const lng = Number(place.lng);
  const hasCoords = Number.isFinite(lat) && Number.isFinite(lng);
  if (hasCoords) {
    // 국내 좌표면 국내 장소다 — 해외 시차가 없으니 제안하지 않는다(국내 도시는 확인용으로 돌려준다).
    if (isKoreaPoint({ lat, lng })) {
      const near = nearestDestination(lat, lng);
      return near && near.dest.scope === 'domestic' && near.km <= NEAREST_CITY_KM ? near.dest : null;
    }
    const near = nearestDestination(lat, lng);
    if (near && near.km <= NEAREST_CITY_KM) return near.dest;
  }
  // 좌표가 없거나 사전 도시 근처가 아니면 주소로 — 주소를 먼저 본다
  // ('오사카 라멘'이라는 서울 가게 제목만 보고 오사카로 오해하지 않게).
  for (const text of [textOf(place.address), textOf(place.local_address), textOf(place.title)]) {
    if (!text) continue;
    const found = firstDestinationInText(text);
    if (found) return found;
  }
  return null;
}

export interface DestinationGuess {
  dest: TripDestination;
  /** 추정 근거가 된 장소 이름 (제안 문구에 쓰지 않아도 확인용으로 남긴다) */
  placeTitle: string;
}

/**
 * 일정의 장소들에서 **해외** 여행지를 고른다.
 * 같은 도시가 여러 번 나오면 그 도시, 같으면 목록에서 나중에 나온(최근에 담긴) 장소를 따른다.
 */
export function guessOverseasDestinationFromItems(items: PlaceLike[]): DestinationGuess | null {
  const votes = new Map<string, { guess: DestinationGuess; count: number; lastIndex: number }>();
  items.forEach((item, index) => {
    const dest = guessDestinationFromPlace(item);
    if (!dest || dest.scope !== 'overseas') return;
    const current = votes.get(dest.id);
    if (current) {
      current.count += 1;
      current.lastIndex = index;
    } else {
      votes.set(dest.id, { guess: { dest, placeTitle: textOf(item.title) }, count: 1, lastIndex: index });
    }
  });
  let best: { guess: DestinationGuess; count: number; lastIndex: number } | null = null;
  for (const row of votes.values()) {
    if (!best || row.count > best.count || (row.count === best.count && row.lastIndex > best.lastIndex)) {
      best = row;
    }
  }
  return best?.guess ?? null;
}

/**
 * 목적지를 정할 때 한 번에 저장할 값.
 * 도시를 고르면 현지 시간대(사전 tz)·통화·환율·지도 범위가 함께 정해지도록 묶는다.
 *  - 해외: 현지 통화 + 그 통화의 기본 환율 + 여행 모드 + 여행 종류
 *  - 국내: KRW + 환율 1 + 여행 모드 끔 (시차·환율이 필요 없다)
 *  - 미정(null): 목적지만 비운다 — 사용자가 직접 맞춰 둔 통화·환율은 건드리지 않는다.
 */
export function destinationPatch(dest: TripDestination | null): PlanPatch {
  if (!dest) return { destination: '', destination_meta: null };
  if (dest.scope === 'domestic') {
    return {
      destination: dest.label,
      destination_meta: null,
      currency: 'KRW',
      exchange_rate: 1,
      travel_mode: false,
    };
  }
  return {
    destination: dest.label,
    // 사전에 없는 도시(전 세계 검색)는 좌표·확정 시간대를 일정에 함께 저장한다 —
    // 다른 기기·공유 링크에서도 그 도시 기준으로 현지 시각·지도·날씨가 유지된다.
    // '필리핀'처럼 나라만 고른 항목은 문자열만으로 시간대·통화가 정해지므로 비워 둔다.
    destination_meta: dest.countryLevel ? null : destinationMetaOf(dest),
    currency: dest.currency,
    exchange_rate: rateForCurrency(dest.currency),
    travel_mode: true,
    kind: 'travel',
  };
}

/**
 * 일정 정보 수정 시트에서 **목적지를 글자로** 고쳤을 때 저장할 값.
 *
 * 도시 선택 시트(`destinationPatch`)와 같은 규칙으로 통화·환율·현지 시간대·여행 모드를
 * 한 번에 맞춘다. 예전에는 글자만 바뀌어 '파리'인데도 destination_meta.tz 가 도쿄로 남아
 * 현지 시각·날씨·항공편 도착일이 옛 도시 기준으로 계산됐다(v22.10).
 *
 * - 사전에 있는 도시·나라: 정규화한 라벨 + 확정 시간대·통화
 * - 사전에 없는 글자: 통화만 추정하고 meta 는 비운다(옛 도시의 시간대를 남기지 않는다)
 * - 빈 글자: 목적지만 비운다(사용자가 맞춰 둔 통화·환율은 유지)
 */
export function destinationTextPatch(text: string): PlanPatch {
  const raw = (text ?? '').trim();
  if (!raw) return { destination: '', destination_meta: null };
  const known = findDestination(raw);
  if (known) return destinationPatch(known);
  const currency = currencyForDestination(raw);
  const overseas = destinationOverseas(raw);
  return {
    destination: raw,
    destination_meta: null,
    currency,
    exchange_rate: rateForCurrency(currency),
    travel_mode: overseas,
    ...(overseas ? { kind: 'travel' as const } : {}),
  };
}

/**
 * 새 일정이 자동으로 짓는 제목 — '오사카 2박 3일' / 'Osaka 2 nights · 3 days'.
 * 목적지를 바꿔도 제목이 옛 도시로 남지 않도록, 지금 제목이 이 자동 제목과 같을 때만 갈아 끼운다.
 */
export function autoTitleForDestination(destination: string, start: string, end: string): string {
  const city = destinationCityLabel(destination);
  return city ? `${city} ${nightLabel(start, end)}`.trim() : '';
}

/**
 * 받침에 맞는 '로/으로' — '파리로', '방콕으로', '도쿄로'.
 * (한글 음절은 (코드-0xAC00)%28 이 0이면 받침이 없다)
 */
export function withRo(word: string): string {
  const text = (word ?? '').trim();
  if (!text) return '';
  const last = text.charCodeAt(text.length - 1);
  const hasFinal = last >= 0xac00 && last <= 0xd7a3 && (last - 0xac00) % 28 !== 0;
  return `${text}${hasFinal ? '으로' : '로'}`;
}

/* ------------------------------------------------------------------ *
 * 제안 배너를 '닫음'으로 기억하기 — 일정별·도시별로 한 번 닫으면 다시 뜨지 않는다.
 * ------------------------------------------------------------------ */
const DISMISS_PREFIX = 'moaplan.destSuggest.v1.';

export function suggestionKey(planId: string): string {
  return `${DISMISS_PREFIX}${planId}`;
}

export function readDismissedDestination(planId: string): string | null {
  try {
    return localStorage.getItem(suggestionKey(planId));
  } catch {
    return null;
  }
}

export function dismissSuggestion(planId: string, destinationId: string): void {
  try {
    localStorage.setItem(suggestionKey(planId), destinationId);
  } catch {
    /* 저장 공간이 없으면 이번 화면에서만 숨긴다 */
  }
}

/** 제안을 띄울지 — 목적지가 비어 있고, 해외 장소가 있고, 그 도시를 닫은 적이 없을 때. */
export function shouldSuggestDestination(
  plan: Pick<Plan, 'id' | 'destination'> | null | undefined,
  items: PlaceLike[],
): DestinationGuess | null {
  if (!plan) return null;
  if (textOf(plan.destination)) return null;
  const guess = guessOverseasDestinationFromItems(items);
  if (!guess) return null;
  if (readDismissedDestination(plan.id) === guess.dest.id) return null;
  return guess;
}

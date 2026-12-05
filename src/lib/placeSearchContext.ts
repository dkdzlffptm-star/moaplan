import type { DestinationMeta } from '../types';
import { DESTINATIONS, findDestination, destinationCenter } from '../data/destinations';
import { countryByName } from '../data/countries';
import { haversineKm } from './geo';
import { isKoreaPoint } from './mapScope';

/**
 * 장소 검색의 '지금 어디 기준인가'를 한 곳에서 정한다 (v22.9).
 *
 * 사용자 요청: "장소검색시 여행도시로 선택한도시 및 그날 일정을 참고하여 검색해줄 수 있을까?
 * 아무것도 없다면 한국위주검색"
 *
 * 규칙(우선순위)
 *  1) 여행 도시 + 그날 일정에 좌표가 있는 장소 → **그날 일정의 중심**을 바이어스로 쓴다.
 *     (여행 도시 서울 + 그날 일정이 강남/역삼 위주면 강남 근처가 위로)
 *  2) 여행 도시만 있고 그날 일정이 비었을 때 → **선택한 여행 도시의 중심**.
 *  3) 여행 도시가 없고 그날 일정에만 장소가 있을 때 → 그날 장소들의 중심으로 국내/해외를 추론.
 *  4) 아무것도 없을 때 → **한국 위주 검색**(바이어스 없음, 카카오 우선).
 *
 * 바이어스는 '반경 제한'이 아니라 **정렬 가중치**로만 쓴다 — '서대문구 나오스시'처럼 명시적
 * 지역명을 입력했을 때 다른 구·다른 도시 결과가 0건이 되면 안 되기 때문이다(카카오 쪽 처리:
 * `lib/geocode.ts` 의 `searchKakaoContextual`).
 */
export interface SearchAnchor {
  lat: number;
  lng: number;
}

export type SearchScope = 'domestic' | 'overseas' | 'korea';

export interface PlaceSearchContext {
  /** domestic: 국내 도시 기준 · overseas: 해외 도시 기준 · korea: 아무 정보 없음(한국 위주) */
  scope: SearchScope;
  /** 검색 바이어스 좌표 — 없으면 전국/전세계 정확도 순 */
  center: SearchAnchor | null;
  /** 해외일 때 ISO2 국가 코드 — 다른 나라 결과가 섞이지 않게 거른다 */
  countryCode: string;
  /** center 가 어디서 왔는지 — day(그날 일정) · destination(여행 도시) · none */
  basis: 'day' | 'destination' | 'none';
  /** 도시 이름(힌트·표시용) */
  city: string;
  cityEn: string;
  /** 그날 일정에 좌표가 있는 장소 수 */
  dayPlaceCount: number;
  /** 검색창 아래 한 줄 힌트 */
  hint: string;
  hintEn: string;
}

const MAX_DAY_TO_CITY_KM = 800;

function isPoint(row: { lat?: number | null; lng?: number | null }): row is SearchAnchor {
  return (
    typeof row.lat === 'number' &&
    Number.isFinite(row.lat) &&
    typeof row.lng === 'number' &&
    Number.isFinite(row.lng)
  );
}

function centroid(points: SearchAnchor[]): SearchAnchor | null {
  if (points.length === 0) return null;
  const lat = points.reduce((sum, row) => sum + row.lat, 0) / points.length;
  const lng = points.reduce((sum, row) => sum + row.lng, 0) / points.length;
  return { lat, lng };
}

/** 좌표 근처(80km)의 사전 도시 이름 — 여행 도시를 안 정한 일정의 힌트에 쓴다. */
const nearestCityCache = new Map<string, { city: string; cityEn: string } | null>();

export function nearestCityLabel(lat: number, lng: number): { city: string; cityEn: string } | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const key = `${lat.toFixed(2)},${lng.toFixed(2)}`;
  const hit = nearestCityCache.get(key);
  if (hit !== undefined) return hit;
  let best: { city: string; cityEn: string; km: number } | null = null;
  for (const dest of DESTINATIONS) {
    if (dest.countryLevel) continue;
    const km = haversineKm(lat, lng, dest.lat, dest.lng);
    if (!best || km < best.km) best = { city: dest.city, cityEn: dest.cityEn, km };
  }
  const value = best && best.km <= 80 ? { city: best.city, cityEn: best.cityEn } : null;
  nearestCityCache.set(key, value);
  return value;
}

/** 여행 도시 문자열·저장 메타로 국내/해외와 나라 코드를 정한다. */
function destinationFacts(
  destination: string,
  meta: DestinationMeta | null,
): { overseas: boolean; countryCode: string; city: string; cityEn: string; center: SearchAnchor | null } {
  const known = destination ? findDestination(destination) : null;
  const metaCc = (meta?.cc ?? '').trim().toUpperCase();
  const overseas = metaCc
    ? metaCc !== 'KR'
    : known
      ? known.scope === 'overseas'
      : false;
  const center = meta && Number.isFinite(meta.lat) && Number.isFinite(meta.lng)
    ? { lat: meta.lat, lng: meta.lng }
    : (destination ? destinationCenter(destination) : null);
  let countryCode = metaCc.length === 2 ? metaCc : '';
  if (!countryCode && known) {
    countryCode =
      known.country === '대한민국'
        ? 'KR'
        : countryByName(known.country)?.cc ?? countryByName(known.countryEn)?.cc ?? '';
  }
  if (!countryCode && destination) countryCode = countryByName(destination)?.cc ?? '';
  const city = meta?.city?.trim() || known?.city?.trim() || '';
  const cityEn = meta?.cityEn?.trim() || known?.cityEn?.trim() || '';
  return {
    overseas,
    countryCode,
    city,
    cityEn,
    center: center ? { lat: center.lat, lng: center.lng } : null,
  };
}

function koreaHint(): Pick<PlaceSearchContext, 'hint' | 'hintEn'> {
  return { hint: '🇰🇷 한국 위주 검색', hintEn: '🇰🇷 Korea first' };
}

/**
 * 검색 기준을 정한다.
 * - `destination`/`destinationMeta`: 일정의 여행 도시(저장된 전 세계 도시 메타 포함)
 * - `dayItems`: 지금 보고/추가 중인 Day 의 장소들(좌표 있는 것만 쓴다)
 * - `dayNumber`: '1일차 일정 주변 우선'처럼 힌트에 쓰는 Day 번호
 * - `anchor`: 보관함 보드처럼 일정은 없고 여행지 힌트만 있는 화면
 */
export function resolvePlaceSearchContext(input: {
  destination?: string | null;
  destinationMeta?: DestinationMeta | null;
  dayItems?: Array<{ lat?: number | null; lng?: number | null }> | null;
  dayNumber?: number;
  anchor?: { label: string; labelEn?: string; lat: number; lng: number } | null;
}): PlaceSearchContext {
  const destination = (input.destination ?? '').trim();
  const meta = input.destinationMeta ?? null;
  const dayNumber = Math.max(1, Math.floor(input.dayNumber ?? 1));
  const pins = (input.dayItems ?? []).filter(isPoint);
  const dayCount = pins.length;
  const koreaPins = pins.filter((row) => isKoreaPoint(row));
  const abroadPins = pins.filter((row) => !isKoreaPoint(row));
  const anchor = input.anchor && isPoint(input.anchor) ? input.anchor : null;

  let scope: SearchScope = 'korea';
  let center: SearchAnchor | null = null;
  let basis: PlaceSearchContext['basis'] = 'none';
  let city = '';
  let cityEn = '';
  let countryCode = '';

  if (destination) {
    const facts = destinationFacts(destination, meta);
    scope = facts.overseas ? 'overseas' : 'domestic';
    countryCode = facts.countryCode;
    city = facts.city;
    cityEn = facts.cityEn;
    // 그날 일정이 여행 도시와 같은 쪽(국내/해외)에 있으면 그 동선을 먼저 본다.
    const sidePins = facts.overseas ? abroadPins : koreaPins;
    const sideCenter = centroid(sidePins);
    if (sideCenter && (!facts.center || haversineKm(sideCenter.lat, sideCenter.lng, facts.center.lat, facts.center.lng) <= MAX_DAY_TO_CITY_KM)) {
      center = sideCenter;
      basis = 'day';
    } else if (facts.center) {
      center = facts.center;
      basis = 'destination';
    } else if (sideCenter) {
      center = sideCenter;
      basis = 'day';
    }
  } else if (pins.length > 0) {
    // 여행 도시 미정 — 그날 일정의 좌표로 국내/해외를 추론한다.
    if (abroadPins.length > 0) {
      scope = 'overseas';
      center = centroid(abroadPins);
      countryCode = ''; // 정확한 나라 코드는 모른다 — 좌표 거리로만 정리한다.
    } else {
      scope = 'domestic';
      center = centroid(koreaPins);
    }
    basis = 'day';
  } else if (anchor) {
    scope = isKoreaPoint(anchor) ? 'domestic' : 'overseas';
    center = { lat: anchor.lat, lng: anchor.lng };
    basis = 'destination';
    city = anchor.label;
    cityEn = anchor.labelEn ?? anchor.label;
  }

  if (!city && center) {
    const near = nearestCityLabel(center.lat, center.lng);
    if (near) {
      city = near.city;
      cityEn = near.cityEn;
    }
  }

  // 힌트 — '지금 어디 기준으로 검색 중인지' 한 줄.
  if (scope === 'korea' || (!center && basis === 'none')) {
    return {
      scope: 'korea',
      center: null,
      countryCode: '',
      basis: 'none',
      city,
      cityEn,
      dayPlaceCount: dayCount,
      ...koreaHint(),
    };
  }

  const label = city || cityEn;
  const hint = basis === 'day'
    ? label
      ? `📍 ${label} · ${dayNumber}일차 일정 주변 우선`
      : `📍 ${dayNumber}일차 일정 주변 우선`
    : `📍 ${label} 주변 우선`;
  const hintEn = basis === 'day'
    ? label
      ? `📍 ${cityEn || city} · Day ${dayNumber} places first`
      : `📍 Day ${dayNumber} places first`
    : `📍 Near ${cityEn || city} first`;
  return {
    scope,
    center,
    countryCode,
    basis,
    city,
    cityEn,
    dayPlaceCount: dayCount,
    hint,
    hintEn,
  };
}

/** 국내 행정구역 이름 꼬리 — '서대문구'·'성수동'·'강남역'처럼 지역을 콕 집은 질의를 알아본다. */
// '시'는 상호명 끝에도 흔하다('나오스시') — 도시 이름은 KR_BIG_CITIES 로만 본다.
const KR_ADMIN_SUFFIX = /(?:특별시|광역시|특별자치시|특별자치도|군|구|동|읍|면|가|로|길|역)$/u;

/** 한 글자로는 오검색이 많아, 행정구역 꼬리는 3글자 이상일 때만 지역명으로 본다. */
const KR_BIG_CITIES = new Set([
  '서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종', '제주',
  '수원', '성남', '고양', '용인', '부천', '안산', '안양', '남양주', '화성', '평택', '의정부',
  '시흥', '파주', '김포', '광명', '군포', '하남', '오산', '이천', '안성', '구리', '포천',
  '양주', '동두천', '과천', '여주', '강릉', '춘천', '원주', '속초', '경주', '전주', '군산',
  '목포', '여수', '순천', '포항', '구미', '안동', '창원', '진주', '김해', '양산', '통영',
  '거제', '천안', '아산', '청주', '충주', '제천', '공주', '논산', '보령', '서산', '당진',
  '홍성', '익산', '정읍', '남원', '김제', '삼척', '동해', '태백', '영주', '영덕', '경산',
  '영천', '김천', '상주', '문경', '예천', '부여', '서천', '청양', '예산', '태안', '금산',
  '양양', '인제', '홍천', '횡성', '영월', '평창', '정선', '철원', '화천', '양구',
  '성수', '강남', '해운대', '서면', '홍대', '이태원', '명동', '종로', '잠실', '판교',
  '분당', '일산', '송도', '마곡', '여의도', '한남', '삼청', '북촌', '연남', '망원',
]);

/** 지역명이 아니라 흔한 음식·업종 말 — '스시'(← 시)처럼 행정구역 꼬리에 걸리는 말을 뺀다. */
const NOT_REGION = new Set([
  '스시', '라멘', '카페', '호텔', '맛집', '식당', '시장', '공원', '역', '공항', '빌딩', '타워', '해변',
]);

/**
 * 질의에 붙은 국내 지역명 토큰(예: '서대문구').
 * 있으면 카카오 '전국 정확도' 결과도 함께 받아 지역명이 맞는 곳을 위로 올린다 —
 * 바이어스 좌표(그날 일정·여행 도시)가 다른 지역 결과를 가리지 않게.
 */
export function domesticRegionTokens(query: string): string[] {
  const tokens = (query ?? '')
    .trim()
    .split(/\s+/)
    .map((token) => token.replace(/[^가-힣a-zA-Z0-9]/g, ''))
    .filter(Boolean);
  const out: string[] = [];
  for (const token of tokens) {
    if (token.length < 2 || NOT_REGION.has(token)) continue;
    if (KR_BIG_CITIES.has(token) || (token.length >= 3 && KR_ADMIN_SUFFIX.test(token))) out.push(token);
  }
  return out;
}

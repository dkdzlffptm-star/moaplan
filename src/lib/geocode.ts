import { markSearchNetFailure } from './netStatus';
import { loadKakaoMaps, kakaoMapsReady } from './kakaoMaps';
import { searchKakaoRest } from './kakaoLocal';
import { domesticRegionTokens } from './placeSearchContext';
import type { ItemCategory } from '../types';

/**
 * OpenStreetMap Nominatim 검색/역지오코딩.
 * API 키가 필요 없고, 네트워크가 없거나 응답이 느리면 조용히 null 을 돌려줘
 * 앱은 내장 장소 검색·좌표 표시로 계속 동작한다.
 */
export interface GeoResult {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  source: 'osm';
  /** OSM 에 사진(image 태그)이 있으면 그 주소 — 그 장소의 실제 사진이다. */
  image?: string;
  /** OSM 에 등록된 공식 홈페이지 — 대표 이미지(og:image)를 확인하는 데 쓴다. */
  website?: string;
}

const ENDPOINT = 'https://nominatim.openstreetmap.org';

/**
 * Nominatim 은 공용 서버라 초당 1회 이하로 쓰도록 정해져 있다.
 * 타이핑·폴백·AI 재검색이 겹쳐도 서버를 두드리지 않도록 호출을 한 줄로 세우고 10분 캐시한다.
 */
const OSM_MIN_INTERVAL_MS = 1100;
const OSM_CACHE_TTL_MS = 10 * 60 * 1000;
const osmCache = new Map<string, { at: number; rows: GeoResult[] }>();
let osmLastCallAt = 0;
let osmChain: Promise<unknown> = Promise.resolve();

function osmThrottle<T>(task: () => Promise<T>): Promise<T> {
  const run = osmChain.then(async () => {
    const wait = OSM_MIN_INTERVAL_MS - (Date.now() - osmLastCallAt);
    if (wait > 0) await new Promise((resolve) => window.setTimeout(resolve, wait));
    osmLastCallAt = Date.now();
    return task();
  });
  osmChain = run.catch(() => undefined);
  return run;
}

function shortName(displayName: string): string {
  const parts = displayName.split(',').map((p) => p.trim()).filter(Boolean);
  return parts.slice(0, 2).join(', ') || displayName;
}

async function fetchJson<T>(url: string, signal: AbortSignal): Promise<T | null> {
  try {
    const res = await fetch(url, {
      signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      markSearchNetFailure();
      return null;
    }
    return (await res.json()) as T;
  } catch {
    markSearchNetFailure();
    return null;
  }
}

/** 카카오 키워드 검색 결과 — 국내 상호명·주소를 바로 찾는다. */
export interface KakaoResult {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  source: 'kakao';
  category?: ItemCategory;
  /** 카카오 장소 페이지 주소(place.map.kakao.com/…) — 실제 사진을 받아 오는 열쇠 */
  placeUrl?: string;
  /** 카카오가 준 업종 이름(예: 카페, 한식) */
  categoryName?: string;
}

/** 카카오 category_group_code → 앱 카테고리 */
function kakaoCategory(code: string | undefined): ItemCategory {
  switch (code) {
    case 'FD6':
    case 'MT1':
      return 'food';
    case 'CE7':
      return 'cafe';
    case 'AD5':
      return 'stay';
    case 'AT4':
    case 'CT1':
    case 'PAGE':
      return 'sight';
    default:
      return 'etc';
  }
}

/**
 * 카카오맵 키워드 검색(`services.Places().keywordSearch`).
 * 국내 장소는 카카오가 상호명·도로명 주소를 가장 정확히 준다 — 국내 Day 검색 1순위.
 * SDK 가 없거나 키·도메인이 막혀 있으면 빈 배열(→ 호출한 쪽이 OSM 으로 넘어간다).
 */
async function searchKakaoSdk(
  query: string,
  center?: { lat: number; lng: number },
  opts: { size?: number; radius?: number } = {},
): Promise<KakaoResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  let kakao: Awaited<ReturnType<typeof loadKakaoMaps>>;
  try {
    kakao = await loadKakaoMaps();
  } catch {
    return [];
  }
  const places = kakao?.maps?.services?.Places;
  if (!places) return [];
  const options: Record<string, unknown> = { size: opts.size ?? 6 };
  if (center) {
    // 지금 보고 있는 지도 근처를 먼저 — x=경도, y=위도(카카오는 lng,lat 순서).
    options.x = String(center.lng);
    options.y = String(center.lat);
    options.radius = opts.radius ?? 20000;
    options.sort = 'distance';
  }
  return new Promise<KakaoResult[]>((resolve) => {
    let settled = false;
    const finish = (rows: KakaoResult[]) => {
      if (settled) return;
      settled = true;
      resolve(rows);
    };
    window.setTimeout(() => finish([]), 6000);
    try {
      new places().keywordSearch(q, (data: any[], status: string) => {
        if (status !== kakao.maps.services.Status.OK || !Array.isArray(data)) return finish([]);
        finish(
          data
            .map((row): KakaoResult | null => {
              const lat = Number(row.y);
              const lng = Number(row.x);
              if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
              const address = String(row.road_address_name || row.address_name || '').trim();
              return {
                id: `kakao_${row.id ?? `${lat}_${lng}`}`,
                name: String(row.place_name ?? '').trim() || address,
                address: address || String(row.place_name ?? ''),
                lat,
                lng,
                source: 'kakao' as const,
                category: kakaoCategory(row.category_group_code),
                placeUrl: String(row.place_url ?? '').trim() || undefined,
                categoryName: String(row.category_group_name ?? '').trim() || undefined,
              };
            })
            .filter((row): row is KakaoResult => row !== null),
        );
      }, options);
    } catch {
      finish([]);
    }
  });
}

/**
 * 국내 장소 검색 1순위 — **카카오 키워드 검색**(SDK 우선, 없으면 REST 직접 호출).
 *
 * v23.53 (라이브 결함 복구)
 *   예전에는 JS SDK 만 썼다. SDK 는 카카오 콘솔에 등록한 웹 도메인에서만 동작해서,
 *   새 주소 `moaplan-app.vercel.app` 에서는 `window.kakao` 가 아예 없었고 → 국내 검색 0건
 *   → 해외 소스(+Gemini 이름변환)로 넘어가 20초를 기다린 뒤에도 0건이었다.
 *
 *   이제 REST 검색(`kakaoLocal.ts`)을 **SDK 를 기다리지 않고 동시에** 띄운다.
 *   - SDK 가 이미 떠 있으면 SDK 결과를 쓴다(품질 동일, 추가 요청 없음).
 *   - SDK 가 없거나 0건이면 REST 결과를 쓴다(도메인 등록 불필요·무료).
 *   - SDK 로딩(최대 9초) 때문에 검색이 멈추는 일이 없다.
 */
export async function searchKakao(
  query: string,
  center?: { lat: number; lng: number },
  opts: { size?: number; radius?: number } = {},
): Promise<KakaoResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  /*
   * v23.53 (제미나이 교차검증 반영) — SDK 가 **이미 떠 있을 때**는 REST 를 같이 띄우지 않는다.
   *  두 번 부르면 키 입력 한 번에 카카오 호출이 4번(주변·전국×SDK·REST)까지 늘어 무료 한도를 갉아 먹다.
   *  SDK 가 없을 때(도메인 미등록 = 라이브 Vercel)만 REST 로 바로 간다 — 로딩 9초를 기다리지 않는다.
   */
  if (kakaoMapsReady()) {
    const sdkRows = await searchKakaoSdk(q, center, opts);
    if (sdkRows.length > 0) return sdkRows;
  }
  const rows = await searchKakaoRest(q, center ?? null, {
    size: opts.size,
    radiusM: opts.radius,
    sort: center ? 'distance' : 'accuracy',
  });
  return rows.map(kakaoLocalToResult);
}

/** REST 결과 → 앱 공통 결과(업종 코드를 앱 카테고리로 바꿔 끼운다). */
function kakaoLocalToResult(row: Awaited<ReturnType<typeof searchKakaoRest>>[number]): KakaoResult {
  return {
    id: row.id,
    name: row.name,
    address: row.address,
    lat: row.lat,
    lng: row.lng,
    source: 'kakao' as const,
    category: kakaoCategory(row.categoryCode),
    placeUrl: row.placeUrl,
    categoryName: row.categoryName,
  };
}

/**
 * 두 검색 결과가 **같은 장소**인지.
 *
 * 이름만 같다고 같은 곳은 아니다 — '나오스시'는 부산 해운대와 서울 서대문에 모두 있다.
 * 좌표가 있으면 거리(약 150m)로, 좌표가 없을 때만 이름으로 판단한다.
 * (예전에는 이름만으로 중복을 지워, 같은 상호의 다른 지역 장소가 검색 결과에서 사라졌다.)
 */
export function isSamePlace(
  a: { name: string; lat?: number; lng?: number },
  b: { name: string; lat?: number; lng?: number },
): boolean {
  const hasA = typeof a.lat === 'number' && Number.isFinite(a.lat) && typeof a.lng === 'number' && Number.isFinite(a.lng);
  const hasB = typeof b.lat === 'number' && Number.isFinite(b.lat) && typeof b.lng === 'number' && Number.isFinite(b.lng);
  if (hasA && hasB) {
    // 0.0015도 ≈ 150m — 같은 건물·상가 안이면 같은 자리로 본다.
    return Math.abs((a.lat as number) - (b.lat as number)) < 0.0015 && Math.abs((a.lng as number) - (b.lng as number)) < 0.0015;
  }
  const norm = (value: string) => (value ?? '').replace(/\s+/g, '').toLowerCase();
  return norm(a.name) === norm(b.name);
}

/**
 * `구/동/역 + 상호명` 처럼 지역명이 붙은 복합 검색어의 대안 질의.
 *
 * 카카오 키워드 검색은 대개 '서대문구 나오스시'도 찾지만, '나오스시집'처럼 뒤에 말이 붙으면
 * ZERO_RESULT 가 된다. 그때 **국내 지역명(구·동·역)·꼬리말(맛집·식당·집)** 을 떼어 다시 찾는다.
 *
 * 해외 검색을 망치지 않도록 두 가지를 지킨다.
 *  - 앞 토큰을 떼는 것은 **국내 지역명일 때만** — '오사카 라멘'의 '오사카'는 떼지 않는다
 *    (떼면 국내 라멘집이 나와, 해외 소스로 넘어가는 폴백을 막아 버린다).
 *  - 남는 말이 2글자 짜리 범주어('라멘'·'스시')면 재검색하지 않는다 — 상호명이 남을 때만.
 */
export function koreanPlaceQueryVariants(query: string): string[] {
  const q = query.trim();
  if (q.length < 2) return [];
  const out: string[] = [];
  const push = (value: string) => {
    const text = value.replace(/\s+/g, ' ').trim();
    if (text.length >= 2 && !out.includes(text)) out.push(text);
  };
  const stripTail = (value: string) => value.replace(/\s*(?:맛집|식당|음식점|카페|본점|지점|집)$/u, '').trim();
  push(q);
  // 꼬리말을 뗀 형태: '나오스시집' → '나오스시'
  const tail = stripTail(q);
  if (tail !== q && tail.length >= 3) push(tail);
  const tokens = q.split(/\s+/).filter(Boolean);
  // 앞의 국내 지역명을 뗀 형태: '서대문구 나오스시' → '나오스시'
  if (tokens.length >= 2 && /(?:구|동|역|시|읍|면|로|길|가)$/u.test(tokens[0])) {
    const rest = stripTail(tokens.slice(1).join(' '));
    if (rest.length >= 3) push(rest);
  }
  return out.slice(0, 3);
}

/**
 * 카카오 키워드 검색(관대한 버전) — 정확한 질의가 0건이면 `koreanPlaceQueryVariants` 로 한 번 더.
 * 국내 장소는 카카오가 가장 정확하므로, 다른 소스로 넘어가기 전에 지역명·꼬리말을 떼어 재시도한다.
 */
export async function searchKakaoRelaxed(
  query: string,
  center?: { lat: number; lng: number },
): Promise<KakaoResult[]> {
  const variants = koreanPlaceQueryVariants(query);
  if (variants.length === 0) return [];
  const startedAt = Date.now();
  for (const attempt of variants) {
    // SDK 가 없거나 막혀 있으면 재시도가 무의미하다 — 전체 7초 예산을 넘지 않는다.
    if (Date.now() - startedAt > 7000) break;
    const rows = await searchKakao(attempt, center);
    if (rows.length > 0) return rows;
  }
  return [];
}

function kakaoDistanceKm(center: { lat: number; lng: number }, row: { lat: number; lng: number }): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(row.lat - center.lat);
  const dLng = toRad(row.lng - center.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(center.lat)) * Math.cos(toRad(row.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * 카카오 결과 정렬 — '이름이 검색어 그대로' > '지역명이 맞음' > '바이어스 중심에서 가까움'.
 *
 * 바이어스(그날 일정·여행 도시)는 **가점**일 뿐 반경 제한이 아니다. 그래서 '서대문구 나오스시'를
 * 부산 일정에서 찾아도 서대문구 지점이 살아남고, 지역명이 맞는 결과가 앞에 온다.
 */
export function rankKakaoResults(
  rows: KakaoResult[],
  query: string,
  center?: { lat: number; lng: number } | null,
  nearIds: Set<string> = new Set(),
): KakaoResult[] {
  const needle = query.replace(/\s+/g, '').toLowerCase();
  const regions = domesticRegionTokens(query);
  const score = (row: KakaoResult) => {
    let s = 0;
    const name = row.name.replace(/\s+/g, '').toLowerCase();
    /*
     * v23.53 — 이름이 검색어와 **정확히 같으면** 위로 (예: '경복궁' → 경복궁불고기건대점이 아니라 경복궁).
     * 예전에는 '검색어 포함'만 보아(+6) 카카오 거리 정렬이 더 긴 이름을 먼저 올렸다 —
     * 성수 근처에서 '경복궁'을 찾으면 건대의 경복궁불고기집이 1번으로 나왔다(단위 밖 회차 검사에서 발견).
     */
    if (needle && name === needle) s += 8;
    else if (needle && name.includes(needle)) s += 6;
    else if (needle && needle.includes(name) && name.length >= 2) s += 2;
    const hay = `${row.name} ${row.address} ${row.categoryName ?? ''}`;
    if (regions.some((region) => hay.includes(region))) s += 5;
    if (center) s -= Math.min(3, kakaoDistanceKm(center, row) / 12);
    if (nearIds.has(row.id)) s += 2.5;
    return s;
  };
  return [...rows].sort((a, b) => score(b) - score(a));
}

/**
 * 여행 도시·그날 일정을 참고하는 국내(카카오) 검색 (v22.9).
 *
 * 1) 바이어스 중심이 있으면 **주변(20km) 거리순**을 먼저 받는다 — 그날 동선 근처가 위로.
 * 2) 다음 중 하나면 **전국 정확도순**을 함께 받아 합친다.
 *    - 지역명이 붙은 질의('서대문구 나오스시') → 다른 구·다른 도시 결과도 반드시 노출
 *    - 주변 결과가 0건 → 여행 도시 밖의 장소를 찾는 경우
 * 3) 이름·지역명·거리로 다시 정렬한다(`rankKakaoResults`).
 * 4) 그래도 0건이면 지역명·꼬리말을 떼어 한 번 더(`koreanPlaceQueryVariants`).
 */
export async function searchKakaoContextual(
  query: string,
  opts: { center?: { lat: number; lng: number } | null; size?: number } = {},
): Promise<KakaoResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const center = opts.center ?? null;
  const size = opts.size ?? 8;
  const regions = domesticRegionTokens(q);
  const startedAt = Date.now();

  // v23.53 — 예전에는 주변 결과를 받은 **뒤에** 전국 검색을 띄워 두 번 기다렸다(느린 날 7초 예산을 다 썼다).
  //   전국 검색이 필요한 경우는 미리 알 수 있으므로 두 요청을 동시에 띄운다.
  const wantNationwide = !center || regions.length > 0;
  const biasedPromise: Promise<KakaoResult[]> = center ? searchKakao(q, center, { size }) : Promise.resolve([]);
  let nationwidePromise: Promise<KakaoResult[]> | null = wantNationwide ? searchKakao(q, undefined, { size }) : null;
  const biased = await biasedPromise;
  const nearIds = new Set(biased.map((row) => row.id));
  if (!nationwidePromise && biased.length === 0) nationwidePromise = searchKakao(q, undefined, { size });
  const nationwide: KakaoResult[] = nationwidePromise ? await nationwidePromise : [];

  const merged: KakaoResult[] = [];
  for (const row of [...biased, ...nationwide]) {
    // v23.53 — 카카오 결과끼리는 **id 가 같을 때만** 같은 장소다.
    //  예전에는 150m 이내면 같은 곳으로 보고 지웠는데, 성수·연남처럼 카페가 밀집한 동네에서는
    //  서로 다른 카페 4~5곳이 사라져 검색 결과가 4줄로 줄었다(라이브 '성수 카페' 실측).
    //  가까운 중복 기준(`isSamePlace`)은 소스가 다른 결과(OSM·Photon)를 합칠 때만 쓴다.
    if (merged.some((other) => other.id === row.id)) continue;
    merged.push(row);
  }
  if (merged.length > 0) return rankKakaoResults(merged, q, center, nearIds).slice(0, size);

  // 지역명·꼬리말을 뗀 질의('나오스시집' → '나오스시') — 전국 정확도로 한 번 더.
  for (const attempt of koreanPlaceQueryVariants(q).filter((value) => value !== q)) {
    if (Date.now() - startedAt > 7000) break;
    const rows = await searchKakao(attempt, undefined, { size });
    if (rows.length > 0) return rankKakaoResults(rows, q, center).slice(0, size);
  }
  return [];
}

export async function searchOsm(query: string, center?: { lat: number; lng: number }): Promise<GeoResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const cacheKey = `${q}|${center ? `${center.lat.toFixed(2)},${center.lng.toFixed(2)}` : ''}`;
  const cached = osmCache.get(cacheKey);
  if (cached && Date.now() - cached.at < OSM_CACHE_TTL_MS) return cached.rows;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const params = new URLSearchParams({
      q,
      format: 'jsonv2',
      limit: '6',
      'accept-language': 'ko,en',
      addressdetails: '1',
      extratags: '1',
    });
    if (center) {
      const d = 0.6;
      params.set('viewbox', `${center.lng - d},${center.lat + d},${center.lng + d},${center.lat - d}`);
      params.set('bounded', '0');
    }
    const rows = await osmThrottle(() =>
      fetchJson<
        {
          place_id: number;
          display_name: string;
          lat: string;
          lon: string;
          name?: string;
          extratags?: Record<string, string>;
        }[]
      >(`${ENDPOINT}/search?${params.toString()}`, controller.signal),
    );
    if (!rows) return [];
    const mapped = rows
      .map((row) => {
        const lat = Number(row.lat);
        const lng = Number(row.lon);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
        const image = row.extratags?.image?.trim();
        const website = row.extratags?.website?.trim() || row.extratags?.['contact:website']?.trim();
        return {
          id: `osm_${row.place_id}`,
          name: row.name?.trim() || shortName(row.display_name),
          address: row.display_name,
          lat,
          lng,
          source: 'osm' as const,
          ...(image && /^https?:\/\//i.test(image) ? { image } : {}),
          ...(website && /^https?:\/\//i.test(website) ? { website } : {}),
        };
      })
      .filter((row): row is GeoResult => Boolean(row));
    if (mapped.length > 0) osmCache.set(cacheKey, { at: Date.now(), rows: mapped });
    return mapped;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 도시(정착지) 검색 — Nominatim `featureType=city`.
 * Photon 이 못 찾거나 한국어 이름을 같이 보여 주고 싶을 때 쓴다.
 * `accept-language=ko` 로 두면 '그린델발트'·'쾰른'처럼 **한국어 지명**을 돌려주기도 한다.
 */
export interface CityGeoResult {
  name: string;
  displayName: string;
  lat: number;
  lng: number;
  addresstype: string;
  countryCode: string;
  state: string;
  country: string;
}

const cityCache = new Map<string, { at: number; rows: CityGeoResult[] }>();

export async function searchOsmCities(query: string, limit = 8): Promise<CityGeoResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const cached = cityCache.get(q.toLowerCase());
  if (cached && Date.now() - cached.at < OSM_CACHE_TTL_MS) return cached.rows;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const params = new URLSearchParams({
      q,
      format: 'jsonv2',
      limit: String(limit),
      featureType: 'city',
      'accept-language': 'ko,en',
      addressdetails: '1',
    });
    const rows = await osmThrottle(() =>
      fetchJson<
        {
          lat: string;
          lon: string;
          name?: string;
          display_name?: string;
          addresstype?: string;
          type?: string;
          address?: Record<string, string>;
        }[]
      >(`${ENDPOINT}/search?${params.toString()}`, controller.signal),
    );
    if (!rows) return [];
    const mapped = rows
      .map((row): CityGeoResult | null => {
        const lat = Number(row.lat);
        const lng = Number(row.lon);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
        const address = row.address ?? {};
        const name = (row.name || address.city || address.town || address.village || row.display_name || '').trim();
        if (!name) return null;
        return {
          name,
          displayName: row.display_name ?? name,
          lat,
          lng,
          addresstype: row.addresstype ?? row.type ?? '',
          countryCode: (address.country_code ?? '').toUpperCase(),
          state: address.state ?? address.province ?? '',
          country: address.country ?? '',
        };
      })
      .filter((row): row is CityGeoResult => row !== null);
    if (mapped.length > 0) cityCache.set(q.toLowerCase(), { at: Date.now(), rows: mapped });
    return mapped;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 한국어 복합 검색 보정 — Nominatim은 `도쿄 시부야 스카이` 같은 도시 접두어가 붙으면 0건이지만
 * `시부야 스카이`는 찾는다. 앞 토큰을 하나씩 떼며 재시도해 체감 적중률을 올린다.
 */
export async function searchOsmVariants(
  query: string,
  center?: { lat: number; lng: number },
): Promise<GeoResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const tokens = q.split(/\s+/).filter(Boolean);
  const attempts = [q];
  if (tokens.length > 1) {
    for (let i = 1; i < tokens.length; i += 1) {
      const rest = tokens.slice(i).join(' ');
      if (rest.length >= 2) attempts.push(rest);
    }
  }
  for (const attempt of attempts) {
    const rows = await searchOsm(attempt, center);
    if (rows.length > 0) return rows;
  }
  return [];
}

/**
 * Google Geocoder 역지오코딩 (지도 제공자가 구글맵일 때 우선 사용).
 * Google 스크립트가 없거나 Geocoding API 가 꺼져 있으면 null 을 돌려주고 OSM 으로 넘어간다.
 */
export async function reverseGoogle(
  lat: number,
  lng: number,
): Promise<{ name: string; address: string } | null> {
  const maps = (window as unknown as { google?: { maps?: any } }).google?.maps;
  if (!maps?.Geocoder) return null;
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value: { name: string; address: string } | null) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    window.setTimeout(() => finish(null), 4500);
    try {
      new maps.Geocoder().geocode(
        { location: { lat, lng } },
        (results: any[] | null, status: string) => {
          const first = results?.[0];
          if (status !== 'OK' || !first) return finish(null);
          const address: string = first.formatted_address ?? '';
          // 장소명은 도로명(없으면 동네) 정도로 짧게 — 주소 전체를 이름으로 쓰면 목록이 지저분해진다.
          const components: { long_name: string; types: string[] }[] = first.address_components ?? [];
          const route = components.find((c) => c.types.includes('route'))?.long_name;
          const neighborhood = components.find((c) =>
            c.types.some((t) => t === 'sublocality_level_2' || t === 'sublocality' || t === 'locality'),
          )?.long_name;
          finish({ name: route || neighborhood || address.split(',').slice(0, 2).join(',').trim(), address });
        },
      );
    } catch {
      finish(null);
    }
  });
}

/** 구글맵이 준비돼 있으면 구글 역지오코딩, 아니면 OSM. 둘 다 실패하면 null. */
export async function reverseGeocode(
  lat: number,
  lng: number,
): Promise<{ name: string; address: string } | null> {
  return (await reverseGoogle(lat, lng)) ?? (await reverseOsm(lat, lng));
}

export async function reverseOsm(lat: number, lng: number): Promise<{ name: string; address: string } | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const params = new URLSearchParams({
      lat: String(lat),
      lon: String(lng),
      format: 'jsonv2',
      'accept-language': 'ko,en',
      zoom: '18',
      addressdetails: '1',
    });
    const row = await fetchJson<{
      display_name?: string;
      name?: string;
      address?: Record<string, string>;
    }>(`${ENDPOINT}/reverse?${params.toString()}`, controller.signal);
    if (!row?.display_name) return null;
    // display_name 은 '가게 이름, 도로, 동, 구, 시' 순서라 주소로 쓰면 가게 이름이 앞에 붙는다.
    // addressdetails 의 구성 요소로 도로명 주소를 만든다.
    const a = row.address ?? {};
    const street = [a.road ?? a.pedestrian ?? a.footway ?? a.path, a.house_number]
      .filter(Boolean)
      .join(' ')
      .trim();
    const parts = [
      street,
      a.neighbourhood ?? a.suburb,
      a.city_district ?? a.borough ?? a.county,
      a.city ?? a.town ?? a.village ?? a.municipality,
      a.state,
    ]
      .map((part) => (part ?? '').trim())
      .filter(Boolean);
    const unique = parts.filter((part, idx) => parts.indexOf(part) === idx);
    const composed = unique.length >= 2 ? unique.join(', ') : '';
    return {
      name: row.name?.trim() || shortName(row.display_name),
      address: composed || row.display_name,
    };
  } finally {
    clearTimeout(timer);
  }
}

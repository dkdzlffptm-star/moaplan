import { markSearchNetFailure } from './netStatus';
import type { ItemCategory } from '../types';

/**
 * Photon(photon.komoot.io) 무료 글로벌 장소 검색.
 *
 * - API 키가 필요 없고 CORS 를 허용해 브라우저에서 바로 부를 수 있다.
 * - OpenStreetMap 데이터를 미리 인덱싱해 Nominatim 보다 응답이 빠르고, 오타·부분어에도 잘 맞는다.
 * - 해외 도시·관광지·맛집·숙소를 한국어로 검색해도 결과가 나오도록,
 *   자주 가는 해외 지명의 한국어 → 영문 표기 사전을 함께 적용한다.
 *   (예: "오사카 도톤보리" → "Osaka Dotonbori")
 *
 * Photon 은 초당 1회 수준의 예절 사용을 권장하므로 호출 간격을 두고,
 * 같은 검색어는 10분간 캐시해 타이핑마다 서버를 두드리지 않는다.
 */
export interface PhotonResult {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  source: 'photon';
  category?: ItemCategory;
  /** 카카오 장소 페이지 주소(국내 결과를 해외 소스로 변환해도 유지) */
  placeUrl?: string;
  /** OSM 사진(image 태그) — 있으면 그 장소의 실제 사진 */
  image?: string;
  /** OSM 공식 홈페이지 — 대표 이미지(og:image) 확인용 */
  website?: string;
  /** OSM 태그(place=city 등) — 도시 검색에서 '나라'가 아닌 정착지를 고를 때 쓴다 */
  osmKey?: string;
  osmValue?: string;
  /** ISO2 국가 코드·국가명 (도시 검색 → 통화·시간대 연결) */
  countryCode?: string;
  countryName?: string;
  /** 주/도 이름 (같은 이름의 도시를 구분하는 데 쓴다) */
  stateName?: string;
}

const ENDPOINT = 'https://photon.komoot.io/api/';
const MIN_INTERVAL_MS = 1100;
const CACHE_TTL_MS = 10 * 60 * 1000;

const cache = new Map<string, { at: number; rows: PhotonResult[] }>();
let lastCallAt = 0;
let chain: Promise<unknown> = Promise.resolve();

function sleep(ms: number) {
  return new Promise<void>((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

/** Photon 호출을 한 줄로 세워 최소 간격을 지킨다(동시 타이핑·여러 시트 대비). */
function throttle<T>(task: () => Promise<T>): Promise<T> {
  const run = chain.then(async () => {
    const wait = MIN_INTERVAL_MS - (Date.now() - lastCallAt);
    if (wait > 0) await sleep(wait);
    lastCallAt = Date.now();
    return task();
  });
  chain = run.catch(() => undefined);
  return run;
}

/**
 * 해외 지명·명소의 한국어 표기 → 검색용 영문 표기.
 * 완벽한 번역기가 아니라, 한국어로 입력해도 해외 결과가 나오게 하는 최소 사전이다.
 * (사전에 없으면 원문 그대로 검색하고, Nominatim 폴백이 다시 한 번 시도한다.)
 */
export const KO_TO_EN_PLACES: Record<string, string> = {
  // 도시·지역
  오사카: 'Osaka',
  도쿄: 'Tokyo',
  교토: 'Kyoto',
  나라: 'Nara',
  고베: 'Kobe',
  후쿠오카: 'Fukuoka',
  오키나와: 'Okinawa',
  삿포로: 'Sapporo',
  하코다테: 'Hakodate',
  나고야: 'Nagoya',
  요코하마: 'Yokohama',
  가마쿠라: 'Kamakura',
  하카타: 'Hakata',
  벳푸: 'Beppu',
  유후인: 'Yufuin',
  구마모토: 'Kumamoto',
  가고시마: 'Kagoshima',
  마쓰야마: 'Matsuyama',
  다카마쓰: 'Takamatsu',
  히로시마: 'Hiroshima',
  긴자: 'Ginza',
  시부야: 'Shibuya',
  신주쿠: 'Shinjuku',
  아사쿠사: 'Asakusa',
  우메다: 'Umeda',
  난바: 'Namba',
  하라주쿠: 'Harajuku',
  아키하바라: 'Akihabara',
  롯폰기: 'Roppongi',
  이케부쿠로: 'Ikebukuro',
  도톤보리: 'Dotonbori',
  신사이바시: 'Shinsaibashi',
  덴노지: 'Tennoji',
  기온: 'Gion',
  아라시야마: 'Arashiyama',
  후시미: 'Fushimi',
  방콕: 'Bangkok',
  치앙마이: 'Chiang Mai',
  푸켓: 'Phuket',
  파타야: 'Pattaya',
  코사무이: 'Koh Samui',
  다낭: 'Da Nang',
  호이안: 'Hoi An',
  하노이: 'Hanoi',
  호치민: 'Ho Chi Minh City',
  나트랑: 'Nha Trang',
  달랏: 'Da Lat',
  푸꾸옥: 'Phu Quoc',
  하롱베이: 'Ha Long Bay',
  싱가포르: 'Singapore',
  타이베이: 'Taipei',
  가오슝: 'Kaohsiung',
  타이중: 'Taichung',
  홍콩: 'Hong Kong',
  마카오: 'Macau',
  세부: 'Cebu',
  보라카이: 'Boracay',
  칼리보: 'Kalibo',
  마닐라: 'Manila',
  팔라완: 'Palawan',
  엘니도: 'El Nido',
  괌: 'Guam',
  사이판: 'Saipan',
  하와이: 'Hawaii',
  호놀룰루: 'Honolulu',
  발리: 'Bali',
  자카르타: 'Jakarta',
  코타키나발루: 'Kota Kinabalu',
  쿠알라룸푸르: 'Kuala Lumpur',
  파리: 'Paris',
  런던: 'London',
  로마: 'Rome',
  밀라노: 'Milan',
  베네치아: 'Venice',
  베니스: 'Venice',
  피렌체: 'Florence',
  바르셀로나: 'Barcelona',
  마드리드: 'Madrid',
  프라하: 'Prague',
  비엔나: 'Vienna',
  베를린: 'Berlin',
  암스테르담: 'Amsterdam',
  취리히: 'Zurich',
  이스탄불: 'Istanbul',
  두바이: 'Dubai',
  뉴욕: 'New York',
  로스앤젤레스: 'Los Angeles',
  샌프란시스코: 'San Francisco',
  시애틀: 'Seattle',
  시카고: 'Chicago',
  라스베이거스: 'Las Vegas',
  밴쿠버: 'Vancouver',
  토론토: 'Toronto',
  시드니: 'Sydney',
  멜버른: 'Melbourne',
  오클랜드: 'Auckland',
  카이로: 'Cairo',
  케이프타운: 'Cape Town',
  상파울루: 'Sao Paulo',
  // 명소
  에펠탑: 'Eiffel Tower',
  루브르: 'Louvre Museum',
  개선문: 'Arc de Triomphe',
  몽생미셸: 'Mont Saint-Michel',
  도쿄타워: 'Tokyo Tower',
  도쿄스카이트리: 'Tokyo Skytree',
  센소지: 'Senso-ji',
  후지산: 'Mount Fuji',
  유니버설스튜디오: 'Universal Studios',
  디즈니랜드: 'Disneyland',
  디즈니씨: 'Tokyo DisneySea',
  오사카성: 'Osaka Castle',
  금각사: 'Kinkaku-ji',
  은각사: 'Ginkaku-ji',
  청수사: 'Kiyomizu-dera',
  도리이: 'Torii',
  마리나베이샌즈: 'Marina Bay Sands',
  센토사: 'Sentosa',
  타이베이101: 'Taipei 101',
  빅토리아피크: 'Victoria Peak',
  그랜드캐니언: 'Grand Canyon',
  타임스퀘어: 'Times Square',
  자유의여신상: 'Statue of Liberty',
  콜로세움: 'Colosseum',
  사그라다파밀리아: 'Sagrada Familia',
  스톤헨지: 'Stonehenge',
  오페라하우스: 'Sydney Opera House',
  // 동남아 자연 명소·액티비티 포인트 (OSM에 있으나 한국어로는 잘 안 잡히는 곳)
  나팔링: 'Napaling Reef',
  발리카삭: 'Balicasag Island',
  버진아일랜드: 'Virgin Island',
  알로나비치: 'Alona Beach',
  초콜릿힐: 'Chocolate Hills',
  타르시어: 'Tarsier Sanctuary',
  로복강: 'Loboc River',
  오슬롭: 'Oslob',
  가와산: 'Kawasan Falls',
  수밀론: 'Sumilon Island',
  투말로그: 'Tumalog Falls',
  누사페니다: 'Nusa Penida',
  만타포인트: 'Manta Point',
  피피섬: 'Phi Phi Islands',
  산토리니: 'Santorini',
  지우펀: 'Jiufen',
  아일랜드호핑: 'Island Hopping',
};

/** 지명 사전에 없어도 검색에 도움이 되는 일반 명사 */
const KO_GENERIC_WORDS: Record<string, string> = {
  스카이: 'Sky',
  타워: 'Tower',
  빌딩: 'Building',
  시장: 'Market',
  신사: 'Shrine',
  사찰: 'Temple',
  절: 'Temple',
  성: 'Castle',
  공원: 'Park',
  해변: 'Beach',
  해수욕장: 'Beach',
  역: 'Station',
  공항: 'Airport',
  박물관: 'Museum',
  미술관: 'Museum',
  전망대: 'Observatory',
  호텔: 'Hotel',
  리조트: 'Resort',
  카페: 'Cafe',
  맛집: 'Restaurant',
  라멘: 'Ramen',
};

/**
 * "오사카 도톤보리 맛집" → "Osaka Dotonbori Restaurant" 처럼 아는 지명·일반명사를 영문으로 바꾼다.
 * 한 토큰이라도 바뀌면 남은 한글 토큰은 버린다 — "우메다 스카이 빌딩" → "Umeda Sky Building"
 * 처럼 Photon 이 이해하는 영문 검색어가 되게 하기 위해서다.
 */
export function toLatinQuery(query: string): string {
  const tokens = query.trim().split(/\s+/);
  let changed = false;
  const mapped = tokens.map((token) => {
    const clean = token.replace(/[^\uAC00-\uD7A3a-zA-Z0-9]/g, '');
    if (!clean) return token;
    const hit = KO_TO_EN_PLACES[clean] ?? KO_GENERIC_WORDS[clean];
    if (hit) {
      changed = true;
      return hit;
    }
    return token;
  });
  if (!changed) return query.trim();
  return mapped.filter((token) => !/[\uAC00-\uD7A3]/.test(token)).join(' ').trim() || query.trim();
}

const GENERIC_LATIN = new Set([
  'sky', 'tower', 'building', 'market', 'shrine', 'temple', 'castle', 'park', 'beach', 'station',
  'airport', 'museum', 'observatory', 'hotel', 'resort', 'cafe', 'restaurant', 'ramen', 'food',
]);

/** 변환된 영문 질의에 고유 지명이 하나라도 있는지 — 'Ramen'만 남는 경우는 영문 우선 검색을 하지 않는다. */
function hasProperLatin(latin: string): boolean {
  return latin
    .split(/\s+/)
    .filter(Boolean)
    .some((token) => !GENERIC_LATIN.has(token.toLowerCase()));
}

const CATEGORY_BY_OSM: Record<string, ItemCategory> = {
  restaurant: 'food',
  fast_food: 'food',
  food_court: 'food',
  biergarten: 'food',
  pub: 'food',
  bar: 'food',
  cafe: 'cafe',
  ice_cream: 'cafe',
  bakery: 'cafe',
  hotel: 'stay',
  hostel: 'stay',
  guest_house: 'stay',
  motel: 'stay',
  apartment: 'stay',
  resort: 'stay',
  chalet: 'stay',
  attraction: 'sight',
  viewpoint: 'sight',
  museum: 'sight',
  gallery: 'sight',
  zoo: 'sight',
  theme_park: 'sight',
  artwork: 'sight',
  station: 'move',
  aerodrome: 'move',
  bus_station: 'move',
  ferry_terminal: 'move',
};

function categoryOf(props: Record<string, unknown>): ItemCategory {
  const value = String(props.osm_value ?? '');
  if (CATEGORY_BY_OSM[value]) return CATEGORY_BY_OSM[value];
  const tourism = String(props.osm_key ?? '') === 'tourism' ? value : '';
  if (tourism === 'hotel') return 'stay';
  return 'etc';
}

function rowOf(feature: {
  properties?: Record<string, unknown>;
  geometry?: { coordinates?: number[] };
}): PhotonResult | null {
  const coords = feature.geometry?.coordinates;
  if (!Array.isArray(coords) || coords.length < 2) return null;
  const lng = Number(coords[0]);
  const lat = Number(coords[1]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const props = feature.properties ?? {};
  const name =
    String(props.name ?? '').trim() ||
    String(props.street ?? '').trim() ||
    String(props.city ?? '').trim();
  if (!name) return null;
  const street = [props.street, props.housenumber].filter(Boolean).join(' ').trim();
  const address = [street, props.district, props.city, props.state, props.country]
    .map((part) => String(part ?? '').trim())
    .filter(Boolean)
    .filter((part, idx, arr) => arr.indexOf(part) === idx)
    .join(', ');
  return {
    id: `photon_${String(props.osm_type ?? 'n')}${String(props.osm_id ?? `${lat}_${lng}`)}`,
    name,
    address: address || name,
    lat,
    lng,
    source: 'photon',
    category: categoryOf(props),
    ...(typeof props.osm_key === 'string' ? { osmKey: props.osm_key } : {}),
    ...(typeof props.osm_value === 'string' ? { osmValue: props.osm_value } : {}),
    ...(typeof props.countrycode === 'string' ? { countryCode: props.countrycode.toUpperCase() } : {}),
    ...(typeof props.country === 'string' ? { countryName: props.country } : {}),
    ...(typeof props.state === 'string' ? { stateName: props.state } : {}),
    ...(typeof props.image === 'string' && /^https?:\/\//i.test(props.image) ? { image: props.image } : {}),
    ...(typeof props.website === 'string' && /^https?:\/\//i.test(props.website) ? { website: props.website } : {}),
  };
}

async function fetchPhoton(
  q: string,
  center?: { lat: number; lng: number },
  signal?: AbortSignal,
  opts: { layer?: string; limit?: number } = {},
) {
  const params = new URLSearchParams({ q, limit: String(opts.limit ?? 8), lang: 'en' });
  if (opts.layer) params.set('layer', opts.layer);
  if (center) {
    params.set('lat', String(center.lat));
    params.set('lon', String(center.lng));
  }
  const res = await fetch(`${ENDPOINT}?${params.toString()}`, {
    signal,
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    markSearchNetFailure();
    return [];
  }
  const body = (await res.json()) as { features?: unknown };
  if (!Array.isArray(body.features)) return [];
  return body.features
    .map((feature) => rowOf(feature as { properties?: Record<string, unknown>; geometry?: { coordinates?: number[] } }))
    .filter((row): row is PhotonResult => Boolean(row));
}

/**
 * 도시(정착지)만 찾는 Photon 검색 — 목적지 고르기용.
 * `layer=city` 는 도시·읍·마을만 돌려줘 'Coron'의 프랑스 마을처럼 엉뚱한 동명을 섞지 않고,
 * 결과에 국가 코드·주 이름이 붙어 와 통화·시간대를 바로 연결할 수 있다.
 */
export async function searchPhotonCities(query: string, timeoutMs = 6000): Promise<PhotonResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const cacheKey = `city|${q.toLowerCase()}`;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.rows;
  const runFetch = async (text: string) => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetchPhoton(text, undefined, controller.signal, { layer: 'city', limit: 8 });
    } catch {
      return [];
    } finally {
      window.clearTimeout(timer);
    }
  };
  try {
    const rows = await throttle(() => runFetch(q));
    const seen = new Set<string>();
    const unique = rows.filter((row) => {
      const key = `${row.lat.toFixed(4)},${row.lng.toFixed(4)},${row.name}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    cache.set(cacheKey, { at: Date.now(), rows: unique });
    return unique;
  } catch {
    return [];
  }
}

/**
 * 해외·전 세계 장소 검색. 한국어 검색어는 영문 표기로 바꿔 한 번 더 찾고,
 * 두 결과를 합쳐 중복을 제거한다.
 */
export async function searchPhoton(
  query: string,
  center?: { lat: number; lng: number },
  timeoutMs = 6000,
): Promise<PhotonResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const latin = toLatinQuery(q);
  const cacheKey = `${q}|${latin}|${center ? `${center.lat.toFixed(2)},${center.lng.toFixed(2)}` : ''}`;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.rows;

  // 타임아웃은 '줄을 서서 기다린 뒤 실제 요청을 보낸 시점'부터 센다.
  // (호출과 동시에 타이머를 켜면, 앞선 요청에 밀린 4번째 질의가 요청도 못 보내고 끊겨
  //  해외 검색이 간헐적으로 비었다 — '이치란'이 어떤 날은 안 나오던 원인.)
  const runFetch = async (text: string) => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetchPhoton(text, center, controller.signal);
    } catch {
      markSearchNetFailure();
      return [];
    } finally {
      window.clearTimeout(timer);
    }
  };
  try {
    const rows = await throttle(async () => {
      // 사전에 있는 한국어 지명은 **영문 표기를 먼저** 찾는다 — '시부야 스카이'가 같은 동네
      // 다른 건물에 묻히지 않고 'Shibuya Sky'로 바로 잡히게. 단 'Ramen'처럼 일반명사만 남으면
      // 원래 한국어 질의를 먼저 보낸다(이치란이 주변 라멘집에 묻히지 않게).
      if (latin !== q && hasProperLatin(latin)) {
        const latinRows = await runFetch(latin);
        if (latinRows.length > 0) return latinRows;
      }
      return runFetch(q);
    });
    const mixed = rows;
    const seen = new Set<string>();
    const unique = mixed.filter((row) => {
      const key = `${row.lat.toFixed(4)},${row.lng.toFixed(4)},${row.name}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    cache.set(cacheKey, { at: Date.now(), rows: unique });
    return unique;
  } catch {
    return [];
  }
}

/**
 * 좌표의 '현지어' 주소(도도부현/도시/구/거리)를 만든다.
 * 해외 일정에서 장소를 고를 때 '기사님께 보여주기'에 쓸 수 있게 폼의 현지어 주소를 미리 채운다.
 * Photon 은 현지 문자(예: 大阪府 大阪市 中央区 道頓堀)를 그대로 돌려준다. 한글이 섞이면 빈 값.
 */
export async function reverseLocalAddress(
  lat: number,
  lng: number,
  timeoutMs = 3500,
): Promise<string> {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return '';
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const props = await throttle(async () => {
      const res = await fetch(
        `https://photon.komoot.io/reverse?lon=${lng}&lat=${lat}&limit=1`,
        { signal: controller.signal, headers: { Accept: 'application/json' } },
      );
      if (!res.ok) return null;
      const body = (await res.json()) as {
        features?: Array<{ properties?: Record<string, string | undefined> }>;
      };
      return body.features?.[0]?.properties ?? null;
    });
    if (!props) return '';
    const parts = [props.state, props.city ?? props.county, props.district ?? props.locality, props.street]
      .map((v) => (typeof v === 'string' ? v.trim() : ''))
      .filter(Boolean);
    const address = [...new Set(parts)].join(' ');
    return address && !/[가-힣]/.test(address) ? address : '';
  } catch {
    return '';
  } finally {
    window.clearTimeout(timer);
  }
}

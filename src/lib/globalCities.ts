/**
 * 전 세계 도시 검색 — 사전(`data/destinations.ts`)에 없는 도시도 목적지로 고른다.
 *
 * 흐름
 *   1) 한글 입력: 아는 지명은 바로 영문으로 바꾸고(`toLatinQuery`), 모르는 이름은
 *      Edge Function(`resolve-place-query`, Gemini)에 이름 변환을 한 번 부탁한다.
 *      예) '코론' → Coron, PH / '그린델발트' → Grindelwald, CH
 *   2) Photon(`layer=city`)으로 도시·읍·마을만 찾는다(초당 1회 예절 사용, 10분 캐시).
 *      결과가 없으면 Nominatim(`featureType=city`)으로 한 번 더 — 한국어 지명도 돌려준다.
 *   3) 결과마다 나라 표(`data/countries.ts`)로 통화·국기·기사님 언어·기본 시간대를 채운다.
 *   4) 사용자가 고른 도시는 `data/dynamicDestinations.ts` 가 기억하고, 현지 시간대는
 *      좌표로 확정한다(Open-Meteo `timezone=auto`) — 호주 퍼스·미국 포틀랜드처럼
 *      한 나라에 시간대가 여럿인 곳도 정확하다.
 *
 * 좌표는 AI 가 아니라 지도 데이터만 믿는다(AI 는 이름 변환만).
 */
import { searchOsmCities } from './geocode';
import { searchPhotonCities, toLatinQuery } from './photon';
import { resolvePlaceQuery } from './placeResolve';
import { countryByCode, countryByName, flagOf, type CountryMeta } from '../data/countries';
import { rememberDestination } from '../data/dynamicDestinations';
import { isValidTimeZone } from './timezone';
import { CURRENCY_RATES } from '../types';
import type { TripDestination } from '../data/destinations';

const hasHangul = (value: string) => /[가-힣]/.test(value);
const normalize = (value: string) => (value ?? '').toLowerCase().replace(/\s+/g, '');
const slug = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** 결과로 쓰지 않는 OSM 종류 — 나라·대륙 항목은 목적지 도시가 아니다. */
const NOT_A_CITY = new Set(['country', 'continent', 'state', 'region', 'county', 'province', 'archipelago']);

function searchableCountry(cc: string | undefined, countryName: string | undefined): CountryMeta | null {
  const byCode = countryByCode(cc);
  if (byCode) return byCode;
  // 코드가 비어 있으면 나라 이름으로 찾는다(드물게 OSM 이 국가 코드를 빼고 준다).
  return countryName ? countryByName(countryName) : null;
}

interface CityRow {
  name: string;
  lat: number;
  lng: number;
  countryCode: string;
  countryName: string;
  state?: string;
  kind?: string;
}

/** 지도 결과 한 줄 → 목적지. 나라 정보가 없으면 버린다(통화·시간대를 맞출 수 없다). */
function toDestination(row: CityRow, query: string, latinFallback = ''): TripDestination | null {
  if (!Number.isFinite(row.lat) || !Number.isFinite(row.lng)) return null;
  if (Math.abs(row.lat) > 90 || Math.abs(row.lng) > 180) return null;
  if ((row.kind ?? '').toLowerCase() && NOT_A_CITY.has((row.kind ?? '').toLowerCase())) return null;
  const country = searchableCountry(row.countryCode, row.countryName);
  if (!country) return null;
  // Nominatim 은 한국어 이름('레이캬비크')을 돌려주기도 한다 — 영문명은 검색에 쓴 표기에서 가져온다.
  const cityEn = (hasHangul(row.name) ? latinFallback : row.name).trim() || row.name.trim();
  if (!cityEn) return null;
  // 한글로 검색했다면 그 표기를 도시 이름으로 쓴다 — 사용자가 부르는 이름 그대로 남는다.
  const city = hasHangul(query) ? query.replace(/\s+/g, ' ').trim() : row.name.trim();
  const currency = CURRENCY_RATES[country.currency] ? country.currency : 'USD';
  const tz = country.tz;
  return {
    id: `dyn-${country.cc.toLowerCase()}-${slug(cityEn)}-${row.lat.toFixed(2)}`,
    scope: 'overseas',
    country: country.ko,
    countryEn: country.en,
    city,
    cityEn,
    label: `${country.ko} ${city}`.trim(),
    currency,
    lat: Number(row.lat.toFixed(4)),
    lng: Number(row.lng.toFixed(4)),
    zoom: 12,
    driverLang: country.driverLang,
    tz,
    flag: flagOf(country.cc),
    dynamic: true,
    aliases: [cityEn.toLowerCase(), ...(hasHangul(query) && city !== query ? [query] : [])],
  };
}

/** 같은 도시가 여러 번(Photon·Nominatim) 나오면 하나만, 이름이 검색어와 맞는 것을 앞에. */
function rank(rows: TripDestination[], query: string): TripDestination[] {
  const q = normalize(query);
  const latin = normalize(toLatinQuery(query));
  const seen = new Set<string>();
  const unique = rows.filter((row) => {
    const key = `${normalize(row.city)}|${row.country}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const score = (row: TripDestination) => {
    const city = normalize(row.city);
    const en = normalize(row.cityEn);
    let s = 0;
    if (city === q || en === q) s += 6;
    else if (city.startsWith(q) || en.startsWith(q)) s += 4;
    else if (city.includes(q) || en.includes(q)) s += 2;
    if (latin && latin !== q && (en === latin || city === latin)) s += 4;
    return s;
  };
  return unique.sort((a, b) => score(b) - score(a));
}

const memo = new Map<string, { at: number; rows: TripDestination[] }>();
const MEMO_TTL = 10 * 60 * 1000;

/**
 * 전 세계 도시 검색.
 * 사전에 있는 도시는 부르는 쪽이 이미 즉시 보여 주므로, 여기서는 **지도에서 찾은 도시**를 돌려준다.
 */
export async function searchGlobalCities(query: string, opts: { limit?: number } = {}): Promise<TripDestination[]> {
  const q = query.trim();
  const limit = opts.limit ?? 6;
  if (q.length < 2) return [];
  const memoKey = q.toLowerCase();
  const hit = memo.get(memoKey);
  if (hit && Date.now() - hit.at < MEMO_TTL) return hit.rows.slice(0, limit);

  const rows: TripDestination[] = [];
  const latinQueries: string[] = [];

  if (hasHangul(q)) {
    // 1) 아는 지명이면 바로 영문으로 (가장 빠르다)
    const latin = toLatinQuery(q);
    if (latin !== q && !hasHangul(latin)) latinQueries.push(latin);
    // 2) 모르는 한글 지명은 이름 변환을 한 번 부탁한다 — 결과의 국가 코드까지 받는다.
    if (latinQueries.length === 0) {
      const candidates = await resolvePlaceQuery(q, '', 4000).catch(() => []);
      for (const candidate of candidates.slice(0, 2)) {
        const name = candidate.en_name || candidate.local_name;
        if (name && !hasHangul(name)) latinQueries.push(name);
      }
      // 이름 변환에 실패하면 원문 그대로 지도에 물어본다(OSM 에 한국어 이름이 있는 곳).
      if (latinQueries.length === 0) latinQueries.push(q);
    }
  } else {
    latinQueries.push(q);
  }

  for (const latin of [...new Set(latinQueries)].slice(0, 2)) {
    const found = await searchPhotonCities(latin).catch(() => []);
    for (const row of found) {
      const dest = toDestination(
        {
          name: row.name,
          lat: row.lat,
          lng: row.lng,
          countryCode: row.countryCode ?? '',
          countryName: row.countryName ?? '',
          state: row.stateName,
          kind: row.osmValue,
        },
        q,
        latin,
      );
      if (dest && dest.country !== '대한민국') rows.push(dest);
    }
  }

  // Photon 이 비었을 때만 Nominatim 도시 검색으로 넓힌다(한국어 지명도 나온다).
  // 한글 검색은 이미 이름 변환을 거쳤으므로, 한 건이라도 찾았으면 느린 재검색을 하지 않는다.
  if (rows.length === 0 || (!hasHangul(q) && rows.length < 2)) {
    const osm = await searchOsmCities(hasHangul(q) ? q : latinQueries[0] ?? q).catch(() => []);
    for (const row of osm) {
      const dest = toDestination(
        {
          name: row.name,
          lat: row.lat,
          lng: row.lng,
          countryCode: row.countryCode,
          countryName: row.country,
          state: row.state,
          kind: row.addresstype,
        },
        q,
        latinQueries[0] ?? q,
      );
      if (dest && dest.country !== '대한민국') rows.push(dest);
    }
  }

  const out = rank(rows, q).slice(0, Math.max(limit, 6));
  memo.set(memoKey, { at: Date.now(), rows: out });
  return out.slice(0, limit);
}

/* ------------------------------------------------------------------ *
 * 현지 시간대 확정 — 좌표만 있으면 정확하다
 * ------------------------------------------------------------------ */

const TZ_CACHE_KEY = 'moaplan.cityTz.v1';
const tzCache = new Map<string, string>();

function readTzCache(): Record<string, string> {
  try {
    const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(TZ_CACHE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeTzCache(key: string, tz: string) {
  tzCache.set(key, tz);
  try {
    if (typeof localStorage === 'undefined') return;
    const map = readTzCache();
    map[key] = tz;
    localStorage.setItem(TZ_CACHE_KEY, JSON.stringify(map));
  } catch {
    /* 저장 공간이 없어도 이번 실행 동안은 쓴다 */
  }
}

/**
 * 좌표 → 현지 시간대(오프라인 추정).
 * Open-Meteo 가 실패해도 시간대가 크게 틀리지 않도록, 시간대가 여럿인 나라만 경도로 나눈다.
 */
export function estimateTimezone(lat: number, lng: number, cc?: string): string {
  const country = countryByCode(cc);
  const fallback = country?.tz ?? '';
  if (!country || !country.multiZone) return fallback;
  const code = country.cc;
  if (code === 'US') {
    if (lng < -150) return 'Pacific/Honolulu';
    if (lat > 51 && lng < -140) return 'America/Anchorage';
    if (lng > -87) return 'America/New_York';
    if (lng > -100) return 'America/Chicago';
    if (lng > -115) return 'America/Denver';
    return 'America/Los_Angeles';
  }
  if (code === 'CA') {
    if (lng < -120) return 'America/Vancouver';
    if (lng < -110) return 'America/Edmonton';
    if (lng < -90) return 'America/Winnipeg';
    if (lng < -73) return 'America/Toronto';
    return 'America/Halifax';
  }
  if (code === 'AU') {
    if (lng < 129) return 'Australia/Perth';
    if (lng < 141) return 'Australia/Adelaide';
    return 'Australia/Sydney';
  }
  if (code === 'NZ') return lng < -176 ? 'Pacific/Chatham' : 'Pacific/Auckland';
  if (code === 'ID') {
    if (lng < 115) return 'Asia/Jakarta';
    if (lng < 120) return 'Asia/Makassar';
    return 'Asia/Jayapura';
  }
  if (code === 'MX') {
    if (lng < -110 && lat > 23) return 'America/Tijuana';
    if (lng > -90) return 'America/Cancun';
    if (lng > -105) return 'America/Mexico_City';
    return 'America/Mazatlan';
  }
  if (code === 'BR') {
    if (lng < -60) return 'America/Manaus';
    return 'America/Sao_Paulo';
  }
  if (code === 'RU') {
    if (lng < 40) return 'Europe/Moscow';
    if (lng < 55) return 'Asia/Yekaterinburg';
    if (lng < 80) return 'Asia/Novosibirsk';
    if (lng < 110) return 'Asia/Irkutsk';
    if (lng < 130) return 'Asia/Yakutsk';
    return 'Asia/Vladivostok';
  }
  if (code === 'CL') return lng < -100 ? 'Pacific/Easter' : 'America/Santiago';
  if (code === 'EC') return lng < -89 ? 'Pacific/Galapagos' : 'America/Guayaquil';
  if (code === 'PT') return lng < -20 ? 'Atlantic/Azores' : 'Europe/Lisbon';
  if (code === 'ES') return lng < -13 ? 'Atlantic/Canary' : 'Europe/Madrid';
  return fallback;
}

/**
 * 좌표의 실제 시간대(IANA)를 Open-Meteo 로 확인한다.
 * 응답의 `timezone` 은 좌표가 속한 IANA 시간대 이름이라 서머타임까지 그대로 맞는다.
 * (예: 호주 퍼스 → Australia/Perth, 미국 포틀랜드 → America/Los_Angeles)
 */
export async function resolveTimezoneForCoordinates(
  lat: number,
  lng: number,
  cc?: string,
  timeoutMs = 2600,
): Promise<string> {
  const key = `${lat.toFixed(2)},${lng.toFixed(2)}`;
  const memoHit = tzCache.get(key) ?? readTzCache()[key];
  if (memoHit && isValidTimeZone(memoHit)) {
    tzCache.set(key, memoHit);
    return memoHit;
  }
  const controller = new AbortController();
  const timer = (typeof window === 'undefined' ? setTimeout : window.setTimeout)(() => controller.abort(), timeoutMs);
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m&timezone=auto`;
    const res = await fetch(url, { signal: controller.signal });
    if (res.ok) {
      const body = (await res.json()) as { timezone?: unknown };
      const tz = typeof body.timezone === 'string' ? body.timezone : '';
      if (isValidTimeZone(tz)) {
        writeTzCache(key, tz);
        return tz;
      }
    }
  } catch {
    /* 네트워크가 없으면 아래 추정값으로 */
  } finally {
    (typeof window === 'undefined' ? clearTimeout : window.clearTimeout)(timer);
  }
  return estimateTimezone(lat, lng, cc);
}

/** 목적지의 국가 코드 — id(`dyn-ph-coron`)에서, 없으면 나라 이름으로. */
function countryCodeOf(dest: TripDestination): string {
  const fromId = /^(?:city|dyn)-([a-z]{2})-/i.exec(dest.id)?.[1];
  if (fromId) return fromId.toUpperCase();
  for (const row of ['PH', 'JP', 'CH', 'ES', 'IT', 'NZ', 'AU', 'US', 'CA', 'GB', 'FR', 'DE', 'TH', 'VN', 'TW', 'ID', 'MY', 'KR']) {
    const country = countryByCode(row);
    if (country && country.ko === dest.country) return country.cc;
  }
  return '';
}

/**
 * 고른 도시를 저장 가능한 상태로 만든다 — 현지 시간대를 좌표로 확정하고 기기에 기억한다.
 * 네트워크가 느리면 2.6초에서 끊고 추정값을 쓴다(선택이 멈추지 않게).
 */
export async function prepareDestination(dest: TripDestination): Promise<TripDestination> {
  if (dest.scope !== 'overseas') return dest;
  let tz = dest.tz;
  if (!dest.dynamic) {
    // 사전 도시도 시간대가 비었을 때만 좌표로 확인한다(대개 이미 정확하다).
    if (!isValidTimeZone(tz)) tz = await resolveTimezoneForCoordinates(dest.lat, dest.lng, countryCodeOf(dest));
    return dest;
  }
  const cc = countryCodeOf(dest);
  const country = countryByCode(cc);
  // 시간대가 여럿인 나라라도 좌표로 한 번 확인하면 정확하다. 캐시가 있으면 즉시.
  tz = await resolveTimezoneForCoordinates(dest.lat, dest.lng, cc);
  if (!isValidTimeZone(tz)) tz = country?.tz ?? 'Asia/Seoul';
  const prepared: TripDestination = { ...dest, tz };
  rememberDestination(prepared);
  return prepared;
}

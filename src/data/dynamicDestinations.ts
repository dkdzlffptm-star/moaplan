/**
 * 사전에 없는(전 세계 검색으로 고른) 목적지 기억.
 *
 * 왜 필요한가 — 통화·현지 시간대·지도 중심·날씨는 모두 **목적지 문자열**에서 출발한다
 * (`findDestination` → `planCurrency`·`timezone`·`areaCenter`·`weather`). 그런데 전 세계 도시는
 * 이름만으로 좌표를 알 수 없어서, 사용자가 고른 순간의 좌표·시간대·국가 정보를 어딘가에 두어야
 * 그 뒤의 모든 기능이 사전 도시와 똑같이 동작한다.
 *
 * 어디에 두나 —
 *   1) 기기: localStorage (앱을 다시 열어도 유지)
 *   2) 일정: `plans.destination_meta` (jsonb) — 다른 기기·공유 링크에서도 같은 도시로 읽힌다
 * 일정을 불러올 때(`services/*Backend` 의 행 정규화) 2)를 1)에 심어 두므로, 목적지 문자열만
 * 들고 다니는 기존 코드는 손대지 않아도 된다.
 */
import type { DestinationMeta } from '../types';
import type { TripDestination } from './destinations';
import { countryByCode, countryByName } from './countries';

const STORAGE_KEY = 'moaplan.destinations.v1';
const MAX = 400;

type StoredMap = Record<string, TripDestination>;

const normalize = (value: string) => (value ?? '').toLowerCase().replace(/\s+/g, '');

let cache: StoredMap | null = null;

function read(): StoredMap {
  if (cache) return cache;
  try {
    const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as StoredMap) : {};
    cache = parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    cache = {};
  }
  return cache;
}

function write(map: StoredMap) {
  cache = map;
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    /* 저장 공간이 없어도 이번 실행 동안은 기억한다 */
  }
}

/**
 * 고른 도시를 기억한다 — 라벨('필리핀 코론')·도시명('코론')·영문('coron')·별칭 어느 것으로
 * 불러도 찾도록 여러 키로 저장한다. 같은 이름이면 마지막 값(시간대가 확정된 값)으로 덮는다.
 */
export function rememberDestination(dest: TripDestination | null | undefined): void {
  if (!dest) return;
  if (!Number.isFinite(dest.lat) || !Number.isFinite(dest.lng)) return;
  if (!dest.scope || dest.scope !== 'overseas') return;
  const map = { ...read() };
  const keys = [...new Set([dest.label, dest.city, dest.cityEn, ...(dest.aliases ?? [])].map(normalize))].filter(
    (key) => key.length >= 2,
  );
  if (keys.length === 0) return;
  for (const key of keys) map[key] = { ...dest };
  const all = Object.keys(map);
  if (all.length > MAX) {
    // 오래된 것부터 버린다 — 저장 순서를 유지하므로 앞쪽이 오래된 항목이다.
    for (const old of all.slice(0, all.length - MAX)) delete map[old];
  }
  write(map);
}

/** 일정에 저장된 메타를 기기 기억에 심는다(다른 기기·공유 링크 복원). */
export function rememberFromMeta(meta?: DestinationMeta | null): TripDestination | null {
  if (!meta || !meta.city) return null;
  const dest = destinationFromMeta(meta);
  rememberDestination(dest);
  return dest;
}

/** 일정 메타 → 사전 항목과 같은 모양의 목적지. */
export function destinationFromMeta(meta: DestinationMeta): TripDestination {
  const cityEn = meta.cityEn || meta.city;
  return {
    id: `dyn-${(meta.cc || 'xx').toLowerCase()}-${normalize(cityEn)}`,
    scope: 'overseas',
    country: meta.country,
    countryEn: meta.countryEn || meta.country,
    city: meta.city,
    cityEn,
    // 나라 전체 항목('필리핀')은 라벨이 '필리핀 필리핀'이 되지 않게 한 번만 적는다.
    label: meta.city === meta.country ? meta.country : `${meta.country} ${meta.city}`.trim(),
    currency: meta.currency || 'USD',
    lat: Number(meta.lat),
    lng: Number(meta.lng),
    zoom: meta.zoom ?? 12,
    driverLang: (meta.driverLang ?? 'en') as TripDestination['driverLang'],
    tz: meta.tz,
    flag: meta.flag || '🌍',
    dynamic: true,
  };
}

/** 사전 항목 → 일정에 저장할 메타. */
export function destinationMetaOf(dest: TripDestination): DestinationMeta {
  const fromId = /^(?:city|dyn)[-–]([a-z]{2})-/i.exec(dest.id)?.[1] ?? '';
  const cc = (fromId || countryByName(dest.country)?.cc || '').toUpperCase();
  return {
    city: dest.city,
    cityEn: dest.cityEn,
    country: dest.country,
    countryEn: dest.countryEn,
    cc: countryByCode(cc) ? cc : '',
    flag: dest.flag,
    lat: dest.lat,
    lng: dest.lng,
    tz: dest.tz,
    currency: dest.currency,
    zoom: dest.zoom,
    driverLang: dest.driverLang,
    dynamic: Boolean(dest.dynamic),
  };
}

/**
 * 기억해 둔 전 세계 도시에서 목적지 문자열을 찾는다.
 * '스위스 그린델발트'(라벨)는 물론 '그린델발트'(도시명)·'grindelwald'(영문)로도 찾는다.
 */
export function findDynamicDestination(text?: string | null): TripDestination | null {
  const hay = normalize(text ?? '');
  if (hay.length < 2) return null;
  const map = read();
  const direct = map[hay];
  if (direct) return direct;
  // '그린델발트 근처'·'Switzerland Grindelwald'처럼 덧붙은 말이 있어도, 라벨로 끝나면 그 도시다.
  let best: TripDestination | null = null;
  for (const [key, dest] of Object.entries(map)) {
    if (!hay.endsWith(key)) continue;
    if (!best || key.length > normalize(best.label).length) best = dest;
  }
  return best;
}

/** 기기에 기억된 전 세계 도시 목록(검색·단위 테스트용) — 여러 키로 저장된 같은 도시는 하나로. */
export function rememberedDestinations(): TripDestination[] {
  const seen = new Set<string>();
  const out: TripDestination[] = [];
  for (const dest of Object.values(read())) {
    const key = normalize(dest.label) || normalize(dest.city);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(dest);
  }
  return out;
}

/** 기억 비우기(단위 테스트·설정 초기화용). */
export function forgetDynamicDestinations(): void {
  write({});
}

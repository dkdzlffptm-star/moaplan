/**
 * 공동보관함 '여러 곳 한 번에 담기' — 이름만 있는 줄의 지역·좌표 자동 보완 (v23.193 ①).
 *
 * v23.187 라이브 결함: 도톤보리/구로몬 시장/오코노미야키 미즈노 3곳을 붙여넣어 담았더니
 * 안내('지역·카테고리는 자동으로 채워요')와 달리 전부 '기타'·'핀 0개'로 저장됐다.
 * 이름 줄은 좌표를 아예 비운 채 저장했기 때문이다.
 *
 * 이 파일은 **무료·내장/OSM/기존 장소 검색 데이터만**으로 이름을 좌표·지역으로 바꾼다.
 *  1) 내장 추천 장소(`data/places.ts`)
 *  2) 카카오 로컬 검색(국내)
 *  3) 해외 검색(Photon·OSM·Wikidata·명소 사전 — 한국어 이름은 기존 번역 경로 재사용)
 * 셋 다 이름이 맞는 결과만 채택하고(pickBatchMatch), 못 찾으면 null — 호출부가 '기타'로
 * 담되 정직하게 알린다. 좌표가 있으면 주소·좌표로 지역 이름을 정한다.
 */
import { localizePlace, searchPlaces } from '../data/places';
import { DESTINATIONS, type TripDestination } from '../data/destinations';
import { searchKakaoContextual, searchOsm } from './geocode';
import { searchOverseasPlaces } from './overseasSearch';
import { toLatinQuery } from './photon';
import { regionFromAddress } from './region';
import { guessCategory } from './placeCategory';
import { isKoreaPoint } from './mapScope';
import type { ItemCategory } from '../types';

export interface BatchSearchRow {
  name: string;
  address: string;
  lat?: number | null;
  lng?: number | null;
  category?: ItemCategory;
}

export interface ResolvedBatchPlace {
  name: string;
  address: string;
  region: string;
  lat: number;
  lng: number;
  /** '추천' | '카카오' | 'Photon' | 'OSM' | 'Wikidata' */
  source: QuickSource;
  category: ItemCategory;
}

export type QuickSource = '추천' | '카카오' | 'Photon' | 'OSM' | 'Wikidata';

/** 이름 매칭에서 빼는 흔한 낱말 — '시장'·'카페'만 겹쳐 엉뚱한 곳을 고르지 않게. */
const GENERIC_TOKENS = new Set([
  '시장', '카페', '라멘', '맛집', '식당', '음식점', '호텔', '숙소', '공원', '역', '공항', '전망대', '해변', '쇼핑',
  'restaurant', 'cafe', 'market', 'ramen', 'hotel', 'park', 'station', 'airport', 'food', 'sight', 'the', 'and',
]);

const norm = (value: string) =>
  (value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[\s'’"“”·,.\-()&/]/g, '');

/** 이름에서 매칭에 쓸 알맹이 토큰 — 조사·기호·흔한 낱말을 뺀다. */
export function batchNameTokens(query: string): string[] {
  const raw = (query ?? '').normalize('NFKC').split(/[\s·,/&()\-]+/).map((t) => t.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean);
  const specific = raw.filter((t) => t.length >= 2 && !GENERIC_TOKENS.has(t.toLowerCase()));
  const base = specific.length > 0 ? specific : raw.filter((t) => t.length >= 2);
  return base.map((t) => t.toLowerCase());
}

function haversineKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** 결과 행이 질의 이름과 실제로 같은 곳인지 점수(0 = 이름이 안 맞음). */
export function batchMatchScore(query: string, row: BatchSearchRow): number {
  const qNorm = norm(query);
  const rNorm = norm(row.name ?? '');
  if (!qNorm || !rNorm) return 0;
  if (qNorm === rNorm) return 100;
  const tokens = batchNameTokens(query);
  let score = 0;
  for (const token of tokens) {
    const t = norm(token);
    if (t.length < 2) continue;
    if (rNorm.includes(t)) score += t.length >= 3 ? 60 : 40;
    else if (t.includes(rNorm) && rNorm.length >= 2) score += 30;
    else if (norm(row.address ?? '').includes(t)) score += 8;
  }
  return score;
}

/**
 * 검색 결과 중 질의와 이름이 맞는 가장 좋은 한 곳.
 * 이름이 맞는 행이 여럿이면 힌트(여행지)에 가까운 곳 → 점수가 높은 곳 순.
 */
export function pickBatchMatch(
  query: string,
  rows: BatchSearchRow[],
  hint?: { lat: number; lng: number } | null,
): BatchSearchRow | null {
  const has = (r: BatchSearchRow) => typeof r.lat === 'number' && Number.isFinite(r.lat) && typeof r.lng === 'number' && Number.isFinite(r.lng);
  let best: { row: BatchSearchRow; score: number; dist: number } | null = null;
  for (const row of rows) {
    const score = batchMatchScore(query, row);
    if (score <= 0 || !has(row)) continue;
    const dist = hint ? haversineKm(hint.lat, hint.lng, row.lat as number, row.lng as number) : 0;
    if (
      !best ||
      score > best.score ||
      (score === best.score && hint && dist < best.dist)
    ) {
      best = { row, score, dist };
    }
  }
  return best?.row ?? null;
}

/** 해외 도시 사전에서 제일 가까운 도시(150km 이내) — 좌표로 지역 이름을 정한다. */
export function nearestDestinationCity(lat: number, lng: number, maxKm = 150): TripDestination | null {
  let best: { d: TripDestination; km: number } | null = null;
  for (const d of DESTINATIONS) {
    if (d.countryLevel) continue;
    const km = haversineKm(lat, lng, d.lat, d.lng);
    if (km <= maxKm && (!best || km < best.km)) best = { d, km };
  }
  if (!best) return null;
  return best.d;
}

/** 영문·현지어 주소에 도시 영문명이 들어 있으면 그 도시(예: '…, Osaka, …' → 오사카). */
export function destinationCityInAddress(address: string): TripDestination | null {
  const hay = (address ?? '').toLowerCase();
  if (!hay) return null;
  let best: TripDestination | null = null;
  for (const d of DESTINATIONS) {
    if (d.countryLevel) continue;
    const key = (d.cityEn ?? '').toLowerCase();
    if (key.length < 4) continue;
    if (!new RegExp(`(^|[^a-z])${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z]|$)`).test(hay)) continue;
    if (!best || key.length > (best.cityEn ?? '').length) best = d;
  }
  return best;
}

/**
 * 좌표·주소 → 보관함 지역 칩 이름.
 *  - 한글 주소(국내): 기존 regionFromAddress 그대로('서울 성동구').
 *  - 영문·현지어 주소(해외): 주소의 도시 영문명 → 없으면 좌표와 가까운 도시 → 그래도 없으면 힌트·첫 토큰.
 */
export function regionForBatchPlace(
  address: string,
  lat: number | null | undefined,
  lng: number | null | undefined,
  opts: { hintLabel?: string | null; lang?: 'ko' | 'en' } = {},
): string {
  const lang = opts.lang ?? 'ko';
  const addr = (address ?? '').trim();
  const first = addr.split(/[\s,·]+/).filter(Boolean)[0] ?? '';
  /* 국내 주소만 기존 규칙(시/도+구) — 'Kuromon Market · 오사카의 시장' 처럼
     설명에 한글이 섞인 해외 주소를 국내로 오인하지 않게 첫 토큰이 행정구역 꼴일 때만. */
  const metroFirst = new Set(['서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종', '제주']);
  if (first && /[가-힣]/.test(first) && (metroFirst.has(first) || /(특별시|광역시|특별자치시|특별자치도|도|시|구|군)$/.test(first))) {
    const dom = regionFromAddress(addr);
    if (dom && dom !== '기타') return dom;
  }
  const inAddr = destinationCityInAddress(addr);
  if (inAddr) return lang === 'en' ? inAddr.cityEn || inAddr.city : inAddr.city;
  if (typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng)) {
    const near = nearestDestinationCity(lat, lng);
    if (near) return lang === 'en' ? near.cityEn || near.city : near.city;
  }
  if (opts.hintLabel) return opts.hintLabel;
  const fallback = regionFromAddress(addr);
  return fallback || '기타';
}


const GENERIC_LATIN = new Set([
  'sky', 'tower', 'building', 'market', 'shrine', 'temple', 'castle', 'park', 'beach', 'station',
  'airport', 'museum', 'observatory', 'hotel', 'resort', 'cafe', 'restaurant', 'ramen', 'food',
]);

/**
 * 사전에 있는 한국어 지명은 번역을 기다리지 않고 영문 표기로 바로 맞춘다.
 * 예: '도톤보리 & 글리코상' → toLatinQuery 'Dotonbori &' → 결과 이름 'Dotonbori' 와 일치.
 * 번역이 느리거나 실패해도(라이브 14~17초) 이런 이름은 곧바로 좌표를 얻는다.
 */
export function pickBatchLatinMatch(
  query: string,
  rows: BatchSearchRow[],
  hint?: { lat: number; lng: number } | null,
): BatchSearchRow | null {
  const raw = (query ?? '').trim();
  const latin = toLatinQuery(raw);
  if (!latin || latin === raw || /[가-힣]/.test(latin)) return null;
  const tokens = latin
    .split(/\s+/)
    .map((t) => norm(t))
    .filter((t) => t.length >= 3 && !GENERIC_LATIN.has(t));
  if (tokens.length === 0) return null;
  const has = (r: BatchSearchRow) => typeof r.lat === 'number' && Number.isFinite(r.lat) && typeof r.lng === 'number' && Number.isFinite(r.lng);
  const candidates = rows.filter((r) => has(r) && tokens.some((t) => norm(r.name ?? '').includes(t)));
  if (candidates.length === 0) return null;
  if (hint) {
    return [...candidates].sort((a, b) => haversineKm(hint.lat, hint.lng, (a.lat as number), (a.lng as number)) - haversineKm(hint.lat, hint.lng, (b.lat as number), (b.lng as number)))[0];
  }
  return candidates[0];
}

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise<T>((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(fallback);
      }
    }, Math.max(50, ms));
    promise.then(
      (value) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(value);
        }
      },
      () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(fallback);
        }
      },
    );
  });
}

/**
 * 이름 하나를 지역·좌표가 있는 장소로 바꾼다. 못 찾으면 null.
 * 힌트(여행지)가 해외면 해외 검색을 먼저 믿는다(국내 동명 업소를 잘못 고르지 않게).
 */
/** v23.193 ③ — 같은 이름을 다시 찾을 때(재시도·다른 보드) 무료 검색을 되풀이하지 않는다. 세션 캐시(성공만). */
const resolveCache = new Map<string, ResolvedBatchPlace>();

export async function resolveBatchPlace(
  name: string,
  hint?: { label: string; lat: number; lng: number } | null,
  opts: { timeoutMs?: number; lang?: 'ko' | 'en' } = {},
): Promise<ResolvedBatchPlace | null> {
  const q = (name ?? '').trim();
  if (q.length < 2) return null;
  const cacheKey = `${opts.lang ?? 'ko'}|${hint?.label ?? ''}|${q.toLowerCase()}`;
  const cached = resolveCache.get(cacheKey);
  if (cached) return cached;
  const result = await resolveBatchPlaceUncached(name, hint, opts);
  if (result) {
    if (resolveCache.size >= 400) resolveCache.clear();
    resolveCache.set(cacheKey, result);
  }
  return result;
}

async function resolveBatchPlaceUncached(
  name: string,
  hint?: { label: string; lat: number; lng: number } | null,
  opts: { timeoutMs?: number; lang?: 'ko' | 'en' } = {},
): Promise<ResolvedBatchPlace | null> {
  const query = (name ?? '').trim();
  if (query.length < 2) return null;
  const budget = opts.timeoutMs ?? 18000;
  const startedAt = Date.now();
  const left = () => Math.max(200, budget - (Date.now() - startedAt));
  const hintCenter = hint ? { lat: hint.lat, lng: hint.lng } : null;
  const hintOverseas = hint ? !isKoreaPoint(hintCenter) : false;
  const lang = opts.lang ?? 'ko';

  /* 내장 추천 — 즉시 */
  const localRows = searchPlaces(query, 5).map((raw) => {
    const p = localizePlace(raw);
    return { name: p.name, address: p.address, lat: p.lat, lng: p.lng, category: p.category as ItemCategory };
  });

  const kakaoPromise = hintOverseas
    ? Promise.resolve([] as BatchSearchRow[])
    : withTimeout(
        searchKakaoContextual(query, { center: hintCenter, size: 6 })
          .then((rows) => rows.map((r) => ({ name: r.name, address: r.address, lat: r.lat, lng: r.lng, category: r.category })))
          .catch(() => [] as BatchSearchRow[]),
        left(),
        [] as BatchSearchRow[],
      );
  type OverseasRow = BatchSearchRow & { source?: string };
  const toOverseasRows = (rows: Awaited<ReturnType<typeof searchOverseasPlaces>>): OverseasRow[] =>
    rows.map((r) => ({
      name: r.name,
      address: r.address,
      lat: r.lat,
      lng: r.lng,
      category: 'category' in r ? r.category : undefined,
      source: r.source,
    }));
  /* v23.193 보정 — 번역(수 초~17초)을 기다리지 않고, 무료 소스의 **중간 결과**(onPartial)만으로
     맞는 곳(이름 일치·영문 지명 일치)이 나오면 곧바로 채택한다(라이브 '도톤보리 & 글리코상' 누락 방지). */
  let earlyResolve: ((row: OverseasRow | null) => void) | null = null;
  const earlyPromise = new Promise<OverseasRow | null>((resolve) => {
    earlyResolve = resolve;
  });
  const fullOverseasPromise = searchOverseasPlaces({
    query,
    center: hintCenter ?? undefined,
    destination: hint?.label ?? '',
    onPartial: (partialRows) => {
      if (!earlyResolve) return;
      const partial = toOverseasRows(partialRows);
      const hit = pickBatchMatch(query, partial, hintCenter) ?? pickBatchLatinMatch(query, partial, hintCenter);
      if (hit) {
        const done = earlyResolve;
        earlyResolve = null;
        done(hit);
      }
    },
  })
    .then((rows) => toOverseasRows(rows))
    .catch(() => [] as OverseasRow[]);
  /* v23.193 보정4 — Photon 이 느리거나 막힌 환경에서도 사전 지명은 Nominatim 으로 바로 찾는다.
     예: '도톤보리 & 글리코상' → 영문 'Dotonbori' → Nominatim '도톤보리'(오사카). 맞는 결과일 때만 이긴다. */
  const latinClean = toLatinQuery(query)
    .split(/\s+/)
    .map((t) => t.replace(/[^A-Za-z0-9]/g, ''))
    .filter((t) => t.length >= 3 && !GENERIC_LATIN.has(t.toLowerCase()))
    .join(' ')
    .trim();
  const directHitPromise = new Promise<OverseasRow[]>((resolve) => {
    if (!latinClean || /[가-힣]/.test(latinClean)) return;
    void searchOsm(latinClean, hintCenter ?? undefined)
      .then((rows) => {
        const mapped: OverseasRow[] = rows.map((r) => ({ name: r.name, address: r.address, lat: r.lat, lng: r.lng, source: 'osm' }));
        const hit = pickBatchMatch(query, mapped, hintCenter) ?? pickBatchLatinMatch(query, mapped, hintCenter);
        if (hit) resolve([hit]);
      })
      .catch(() => undefined);
  });
  const overseasPromise: Promise<OverseasRow[]> = withTimeout(
    Promise.race([
      earlyPromise.then((row) => (row ? [row] : fullOverseasPromise)),
      directHitPromise,
      fullOverseasPromise,
    ]).then((rows) => rows ?? []),
    left(),
    [],
  );

  const nearHint = (row: BatchSearchRow) =>
    !hint || (typeof row.lat === 'number' && typeof row.lng === 'number' && haversineKm(hint.lat, hint.lng, row.lat, row.lng) <= 200);

  const build = (row: BatchSearchRow, source: QuickSource): ResolvedBatchPlace | null => {
    if (typeof row.lat !== 'number' || typeof row.lng !== 'number') return null;
    const hintApplies = hint ? nearHint(row) : false;
    return {
      name: row.name,
      address: row.address,
      region: regionForBatchPlace(row.address, row.lat, row.lng, { hintLabel: hintApplies ? hint?.label : null, lang }),
      lat: row.lat,
      lng: row.lng,
      source,
      category: row.category ?? guessCategory(row.name || query) ?? (isKoreaPoint({ lat: row.lat as number, lng: row.lng as number }) ? 'food' : 'sight'),
    };
  };

  if (!hintOverseas) {
    const localHit = pickBatchMatch(query, localRows, hintCenter);
    if (localHit) return build(localHit, '추천');
  }

  const [kakaoRows, overseasRaw] = await Promise.all([kakaoPromise, overseasPromise]);
  const overseasRows: (BatchSearchRow & { source?: string })[] = overseasRaw;

  const sourceOf = (row: BatchSearchRow & { source?: string }): QuickSource => {
    if (row.source === 'kakao') return '카카오';
    if (row.source === 'osm') return 'OSM';
    if (row.source === 'wikidata') return 'Wikidata';
    if (row.source === 'curated') return '추천';
    return 'Photon';
  };

  if (hintOverseas) {
    const strict = pickBatchMatch(query, overseasRows.filter(nearHint), hintCenter);
    const top = overseasRows.find((r) => nearHint(r)) ?? null;
    const chosen = strict ?? top;
    if (chosen) return build(chosen, sourceOf(chosen as BatchSearchRow & { source?: string }));
    const localHit = pickBatchMatch(query, localRows, hintCenter);
    if (localHit) return build(localHit, '추천');
    return null;
  }

  const kakaoHit = pickBatchMatch(query, kakaoRows, hintCenter);
  if (kakaoHit) return build(kakaoHit, '카카오');

  const overseasStrict = pickBatchMatch(query, overseasRows, hintCenter);
  if (overseasStrict) return build(overseasStrict, sourceOf(overseasStrict as BatchSearchRow & { source?: string }));

  /* 한국어 이름은 번역을 거쳐야만 맞는다(예: '오코노미야키 미즈노' → Mizuno).
     검색이 실제로 결과를 돌려줬고 힌트(여행지)가 있으면 그 동네 결과를 믿는다. */
  const overseasTop = overseasRows.find((r) => typeof r.lat === 'number' && typeof r.lng === 'number' && (hint ? nearHint(r) : true)) ?? null;
  if (overseasTop && hint) return build(overseasTop, sourceOf(overseasTop as BatchSearchRow & { source?: string }));

  /* 힌트가 없어도 해외 검색이 유일하게 찾아낸 결과가 있으면 쓴다(예: '구로몬 시장' → Wikidata). */
  if (overseasTop && overseasRows.length > 0) {
    const hasHangul = /[가-힣]/.test(query);
    const nameLooksSpecific = batchNameTokens(overseasTop.name).length > 0;
    if (hasHangul && nameLooksSpecific) return build(overseasTop, sourceOf(overseasTop as BatchSearchRow & { source?: string }));
  }

  const localAny = pickBatchMatch(query, localRows, hintCenter);
  if (localAny) return build(localAny, '추천');
  return null;
}


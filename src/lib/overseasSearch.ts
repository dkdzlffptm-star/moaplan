import { searchOsm, searchOsmVariants, type GeoResult } from './geocode';
import { searchPhoton, toLatinQuery, type PhotonResult } from './photon';
import { searchWikidataKo, type WikidataResult } from './wikidata';
import { resolvePlaceQuery, type PlaceQueryCandidate } from './placeResolve';
import { searchFamousSpots, type FamousSpot } from '../data/famousSpots';
import { isKoreaPoint } from './mapScope';
import type { ItemCategory } from '../types';

export type OverseasHit = PhotonResult | GeoResult | WikidataResult | CuratedHit;

/**
 * 모아플랜 명소 사전(`data/famousSpots.ts`)에서 찾은 결과.
 * 무료 지도 소스에 없는 곳(예: 보홀 나팔링)도 실제 좌표로 돌려준다.
 */
export interface CuratedHit {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  source: 'curated';
  category: ItemCategory;
}

const CACHE_PREFIX = 'moaplan.overseasSearch.v3.';
const TTL = 7 * 24 * 60 * 60 * 1000;

function readCache(key: string): OverseasHit[] | null {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { at: number; rows: OverseasHit[] };
    if (!parsed?.at || Date.now() - parsed.at > TTL) return null;
    return Array.isArray(parsed.rows) ? parsed.rows : null;
  } catch {
    return null;
  }
}

function writeCache(key: string, rows: OverseasHit[]) {
  try {
    localStorage.setItem(CACHE_PREFIX + key, JSON.stringify({ at: Date.now(), rows }));
  } catch {
    /* ignore */
  }
}

const hasHangul = (value: string) => /[가-힣]/.test(value);
const normalizeName = (value: string) => (value ?? '').toLowerCase().replace(/[\s'’"·,.\-()]/g, '');

function toCuratedHit(spot: FamousSpot): CuratedHit {
  return {
    id: spot.id,
    name: spot.koName,
    // 현지 기사·가이드에게 화면을 보여줄 수 있게 영문 공식명을 주소 앞에 둔다.
    address: spot.address.toLowerCase().includes(spot.enName.toLowerCase())
      ? spot.address
      : `${spot.enName}, ${spot.address}`,
    lat: spot.lat,
    lng: spot.lng,
    source: 'curated',
    category: spot.category,
  };
}

function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

/** 목적지 도시 반경 — 이 안의 결과를 '그 도시의 장소'로 본다. */
export const CITY_RADIUS_KM = 150;

/**
 * 다른 도시·다른 나라 결과를 솎아 낸다(v23.22 A1).
 *
 * - 오사카 일정에서 '라멘'을 쳤는데 부천 라멘집·후쿠오카 이치란 지점이 섞였던 문제.
 *   1) 나라 코드가 있는데 대한민국 좌표인 결과는 버린다.
 *   2) 목적지 150km 안 결과가 3건 이상이면 그 안만 남긴다(도시 여행의 기본).
 *      근처 결과가 적을 때는 먼 곳도 살려 둔다 — '뉴욕 일정에서 LA'처럼 큰 나라의 장거리 이동.
 */
export function limitToDestination(
  rows: OverseasHit[],
  center?: { lat: number; lng: number },
  countryCode = '',
): OverseasHit[] {
  let out = rows;
  const cc = countryCode.trim().toUpperCase();
  if (cc && cc !== 'KR') out = out.filter((row) => !isKoreaPoint(row));
  if (!center || out.length === 0) return out;
  const near = out.filter((row) => distanceKm(center, row) <= CITY_RADIUS_KM);
  return near.length >= 3 ? near : out;
}

/** 같은 장소를 여러 소스가 돌려줄 때 좌표·이름으로 하나만 남긴다. */
function dedupe(
  rows: OverseasHit[],
  center?: { lat: number; lng: number },
  query = '',
  /** 번역으로 찾은 브랜드 이름(예: ichiran) — 이름이 맞으면 잘리지 않게 크게 올린다. */
  boost: string[] = [],
  limit = 12,
): OverseasHit[] {
  const out: OverseasHit[] = [];
  for (const row of rows) {
    // 목적지에서 너무 먼 결과는 버린다 — '산토리니'(그리스)를 찾는데 인천 산토리니 식당이
    // 먼저 나오던 문제. 큰 나라 안의 장거리 이동(뉴욕→LA 약 3,900km)은 남기려고 5,000km.
    if (center && distanceKm(center, row) > 5000) continue;
    const dup = out.some(
      (x) =>
        (Math.abs(x.lat - row.lat) < 0.0009 && Math.abs(x.lng - row.lng) < 0.0009) ||
        (x.name.replace(/\s+/g, '').toLowerCase() === row.name.replace(/\s+/g, '').toLowerCase() &&
          Math.abs(x.lat - row.lat) < 0.02 &&
          Math.abs(x.lng - row.lng) < 0.02),
    );
    if (!dup) out.push(row);
  }
  return out
    .sort((a, b) => {
      // 같은 동네(30km)에 몰려 있는 결과를 우선한다 — 검색한 지역이 한 곳인데
      // 이름만 같은 먼 대륙의 결과가 섞여 들어오는 것을 막는다 (예: '시부야 라멘' → 미국 조지아의 동명 식당).
      const needle = query.replace(/\s+/g, '').toLowerCase();
      const latin = toLatinQuery(query);
      const latinNeedle = latin.replace(/\s+/g, '').toLowerCase();
      const latinTokens = latin
        .toLowerCase()
        .split(/\s+/)
        .filter((token) => token.length >= 3);
      const koreanTokens = query
        .split(/\s+/)
        .map((token) => token.trim())
        .filter((token) => token.length >= 2 && /[가-힣]/.test(token));
      const score = (row: OverseasHit) => {
        let s = 0;
        if (row.source === 'wikidata') s += 2;
        const name = row.name.replace(/\s+/g, '').toLowerCase();
        const plain = row.name.toLowerCase();
        // 한국어 이름이 검색어 그대로면 가장 정확한 결과다 (Nominatim name:ko).
        if (needle && name.includes(needle)) s += 10;
        // 사전 변환한 영문 전체 이름이 들어 있으면 그다음.
        else if (latinNeedle && latinNeedle !== needle && name.includes(latinNeedle)) s += 8;
        else {
          s += latinTokens.reduce((acc, token) => (plain.includes(token) ? acc + 2 : acc), 0);
          // 한국어 사용자가 검색했는데 결과 이름도 한국어면, 읽고 고르기 훨씬 쉽다.
          if (/[가-힣]/.test(row.name)) {
            s += 4;
            s += koreanTokens.reduce((acc, token) => (name.includes(token) ? acc + 2 : acc), 0);
          }
        }
        // 번역해서 확인한 브랜드 이름이 결과에 있으면 최우선 — 주변 라멘집 더미에 묻히지 않게 한다.
        if (boost.length > 0 && boost.some((needle) => name.includes(needle))) s += 20;
        if (center) s -= Math.min(3, distanceKm(center, row) / 12);
        // 주변에 같은 검색 결과가 몰려 있으면 그 동네가 검색 의도일 가능성이 높다.
        const near = out.filter((other) => other !== row && distanceKm(other, row) < 30).length;
        s += Math.min(3, near * 1.5);
        // 이름만 같고 엉뚱한 대륙에 있는 결과보다 주소가 검색어의 지역과 맞는 결과를 위로 올린다.
        const address = (row.address ?? '').toLowerCase();
        if (address) {
          if (latinTokens.some((token) => address.includes(token))) s += 3;
          if (koreanTokens.some((token) => address.includes(token))) s += 3;
        }
        return s;
      };
      return score(b) - score(a);
    })
    .slice(0, limit);
}

const GENERIC_BRAND = new Set(['ramen', 'restaurant', 'cafe', 'hotel', 'sushi', 'bar', 'shop', 'store', 'market', 'food', 'coffee', 'noodle', 'noodles', 'japanese', 'osaka']);

/** 'Ichiran Dotonbori Shop' → 'ichiran', '一蘭 道頓堀店' → '一蘭' — 브랜드(체인) 이름만 뽑는다. */
function brandTokens(candidates: { local_name: string; en_name: string; aliases: string[] }[]): string[] {
  const out = new Set<string>();
  for (const c of candidates) {
    for (const raw of [c.local_name, c.en_name, ...c.aliases]) {
      const token = (raw.trim().split(/\s+/)[0] ?? '')
        .toLowerCase()
        .replace(/[^0-9a-z\uAC00-\uD7A3\u3040-\u30FF\u4E00-\u9FFF]/g, '');
      if (!token) continue;
      if (/^[0-9a-z]+$/.test(token)) {
        if (token.length >= 3 && !GENERIC_BRAND.has(token)) out.add(token);
      } else if (token.length >= 2) {
        out.add(token);
      }
    }
  }
  return [...out].slice(0, 8);
}

/**
 * 번역된 후보로 실제 검색할 질의.
 * Photon 은 'Ichiran Osaka'처럼 **체인 이름 + 도시**를 잘 찾는다. 지점명 전체
 * ("Ichiran Dotonbori Main Building Osaka")만 보내면 아무것도 못 찾아 정작 매장이 빠졌다.
 */
function searchQueries(candidates: PlaceQueryCandidate[]): string[] {
  const city = candidates.find((c) => c.city.trim())?.city.trim() ?? '';
  const brandNames = [...new Set(
    candidates
      .flatMap((c) => [c.en_name, ...c.aliases])
      .map((v) => v.trim())
      .filter((v) => v.length >= 3 && /^[A-Za-z0-9 ]+$/.test(v) && !GENERIC_BRAND.has(v.toLowerCase())),
  )]
    .sort((a, b) => a.length - b.length)
    .slice(0, 2)
    .map((name) => (city && !name.toLowerCase().includes(city.toLowerCase()) ? `${name} ${city}` : name));
  // Photon 은 초당 1회 수준으로 줄을 세워 부르므로 질의를 4개로 줄인다(체인 이름 + 도시가 가장 잘 맞는다).
  return [...new Set([...brandNames, ...candidates.flatMap(candidateQueries)])].slice(0, 4);
}

function candidateQueries(candidate: {
  local_name: string;
  en_name: string;
  city: string;
  aliases: string[];
}): string[] {
  const city = candidate.city.trim();
  const names = [candidate.en_name, candidate.local_name, ...candidate.aliases]
    .map((v) => v.trim())
    .filter((v) => v.length >= 2);
  const out: string[] = [];
  for (const name of names) {
    out.push(city && !name.toLowerCase().includes(city.toLowerCase()) ? `${name} ${city}` : name);
    out.push(name);
  }
  return [...new Set(out)].slice(0, 4);
}

/**
 * 해외(또는 OSM) 장소 검색 — 한국어 질의를 무료 소스 여러 곳에서 동시에 찾고,
 * 결과가 부족할 때만 Gemini에게 이름 변환을 한 번 부탁한다.
 *
 *   1) 캐시(7일) → 2) Photon + Nominatim(한국어는 도시 접두어 제거 재시도) + Wikidata 병렬
 *   → 3) 2건 미만이면 Gemini 이름 변환 → 변환된 현지어·영문명으로 Photon/Nominatim 재검색
 *   → 4) 좌표 중복 제거·정렬
 */
export async function searchOverseasPlaces(params: {
  query: string;
  center?: { lat: number; lng: number };
  destination?: string;
  /** 해외 여행지의 ISO2 국가 코드 — 다른 나라 동명 결과가 섞이지 않게 거른다. */
  countryCode?: string;
  signal?: AbortSignal;
  /**
   * v23.53 — 무료 소스 결과가 모인 **직후**(이름 변환 전) 한 번 불린다.
   * 이름 변환이 느린 날(4~9초)에도 화면이 먼저 반응하고, 0건이면 바로 '지역 필터 끄고 전체 검색'을 보여 준다.
   */
  onPartial?: (rows: OverseasHit[]) => void;
}): Promise<OverseasHit[]> {
  const { query, center, destination = '', signal, onPartial } = params;
  const countryCode = (params.countryCode ?? '').trim().toUpperCase();
  const q = query.trim();
  if (q.length < 2) return [];
  /** 나라 코드가 다른 결과는 버린다 — 단, 나라 정보가 없는 소스(OSM·큐레이션)는 그대로 둔다. */
  const sameCountry = (row: OverseasHit) => {
    if (!countryCode) return true;
    const cc = 'countryCode' in row ? (row.countryCode ?? '').toUpperCase() : '';
    if (!cc) return true;
    return cc === countryCode;
  };

  const key = `${destination.toLowerCase()}|${countryCode}|${q.toLowerCase()}|${
    center ? `${center.lat.toFixed(2)},${center.lng.toFixed(2)}` : ''
  }`;
  /** 한국인이 자주 찾는데 무료 지도 소스에 없는 명소(예: '나팔링' → Napaling Reef). */
  const curated = searchFamousSpots(q, { destination, center });
  const curatedHits = curated.map(toCuratedHit);
  /** 검색어가 명소 이름 그 자체면 다른 소스를 기다릴 필요가 없다 — 엉뚱한 동명 결과도 섞지 않는다. */
  const exactSpot = curated.some((spot) =>
    [spot.koName, ...spot.names].some((name) => normalizeName(name) === normalizeName(q)),
  );
  if (exactSpot) {
    const rows = curatedHits.filter(sameCountry).slice(0, 8);
    writeCache(key, rows);
    return rows;
  }
  const cached = readCache(key);
  if (cached) {
    if (curatedHits.length === 0) return limitToDestination(cached.filter(sameCountry), center, countryCode);
    const merged = [
      ...curatedHits,
      ...cached.filter((row) => !curatedHits.some((hit) => Math.abs(hit.lat - row.lat) < 0.001 && Math.abs(hit.lng - row.lng) < 0.001)),
    ];
    return limitToDestination(merged.filter(sameCountry), center, countryCode).slice(0, 12);
  }

  const korean = hasHangul(q);

  /**
   * v23.53 — 이름 변환을 **필요한 순간에 한 번** 띄운다.
   *   1) 무료 소스가 1.5초 안에 이름을 맞추면(대부분) 변환은 **시키지 않는다**(Gemini 한도 절약).
   *   2) 소스가 느리면 1.5초에 먼저 띄워 다른 소스와 **동시에** 돌린다.
   *   3) 소스가 빨리 끝났는데 이름 일치가 없으면 **곧바로** 띄우고 그 결과를 그대로 쓴다.
   *      (제미나이 교차검증 지적: 예전 구현은 1.5초 타이머를 기다렸다가 직렬로 다시 불러 9초를 더 기다렸다.)
   */
  const translation: { begin: (() => void) | null; decided: boolean } = { begin: null, decided: false };
  const candidatePromise: Promise<PlaceQueryCandidate[]> | null =
    korean && center
      ? new Promise<PlaceQueryCandidate[]>((resolve) => {
          let started = false;
          translation.begin = () => {
            if (started) return;
            started = true;
            if (signal?.aborted) {
              resolve([]);
              return;
            }
            resolvePlaceQuery(q, destination).then(resolve).catch(() => resolve([]));
          };
          setTimeout(() => {
            if (!translation.decided) translation.begin?.();
          }, 1500);
        })
      : null;

  const [photonRows, osmRows, wikidataRows] = await Promise.all([
    searchPhoton(q, center).catch(() => [] as PhotonResult[]),
    (korean ? searchOsmVariants(q, center) : searchOsm(q, center)).catch(() => [] as GeoResult[]),
    korean ? searchWikidataKo(q).catch(() => [] as WikidataResult[]) : Promise.resolve([] as WikidataResult[]),
  ]);

  let merged = dedupe([...curatedHits, ...wikidataRows, ...osmRows, ...photonRows], center, q);
  translation.decided = true;

  const strongMatch =
    korean &&
    merged.some((row) =>
      row.name.replace(/\s+/g, '').toLowerCase().includes(q.replace(/\s+/g, '').toLowerCase()),
    );
  /**
   * '이치란 라멘'처럼 **고유 이름**이 결과 어디에도 없으면 번역을 한 번 거친다.
   * 예전에는 결과가 2건만 넘어도(|merged| ≥ 2) 번역을 건너뛰어, '라멘'만 보고 주변 라멘집을
   * 잔뜩 보여 주면서 정작 '이치란(Ichiran)'은 끝까지 찾지 못했다.
   */
  const generic = new Set(['맛집', '식당', '라멘', '카페', '호텔', '숙소', '여행', '코스', '스카이', '타워', '시장', '공원', '역', '공항']);
  const specificTokens = q
    .split(/\s+/)
    .map((token) => token.replace(/[^\uAC00-\uD7A3a-zA-Z0-9]/g, ''))
    .filter((token) => token.length >= 2 && !generic.has(token));
  const latinNeedle = toLatinQuery(q).replace(/\s+/g, '').toLowerCase();
  const genericLatin = new Set(['ramen', 'restaurant', 'cafe', 'hotel', 'resort', 'sky', 'tower', 'market', 'park', 'station', 'airport', 'building', 'shrine', 'temple', 'castle', 'beach', 'museum', 'observatory', 'food', 'stay', 'sight']);
  const nameRows = merged.filter((row) => {
    const name = row.name.replace(/\s+/g, '').toLowerCase();
    return (
      specificTokens.some((token) => name.includes(token.toLowerCase())) ||
      (latinNeedle.length >= 3 && !genericLatin.has(latinNeedle) && name.includes(latinNeedle))
    );
  });
  // 이름이 맞아도 전부 멀리 있으면(예: 오사카 보드에서 '이치란' → 후쿠오카 지점) 번역을 한 번 더 거친다.
  const nameHitNear = center
    ? nameRows.some((row) => distanceKm(center, row) <= 120)
    : nameRows.length > 0;
  // 중심(목적지)이 있으면 '가까운 이름 일치'만 인정한다 — 이름만 같은 먼 도시 결과로 번역을 건너뛰면
  // '이치란 라멘'(오사카)에서 도톤보리 지점을 끝까지 찾지 못한다.
  const nameHit = center ? nameHitNear : nameRows.length > 0 || strongMatch;
  // 검색어의 고유 이름(예: '이치란')이 결과 이름에 있으면 먼저 — 그중에서도 목적지에서 가까운 곳부터.
  // (예전에는 이름이 맞는 결과끼리 거리를 보지 않아, 오사카에서 찾은 '이치란'이 후쿠오카 지점보다
  //  아래로 밀리거나 반대로 먼 지점이 위에 남았다.)
  if (specificTokens.length > 0) {
    const nameMatches = (row: OverseasHit) => {
      const name = row.name.replace(/\s+/g, '').toLowerCase();
      return specificTokens.some((token) => name.includes(token.toLowerCase()));
    };
    merged = [...merged].sort((a, b) => {
      const tokenDiff = Number(nameMatches(b)) - Number(nameMatches(a));
      if (tokenDiff !== 0) return tokenDiff;
      if (center) return distanceKm(center, a) - distanceKm(center, b);
      return 0;
    });
  }
  // 무료 소스만으로 이룬 결과를 먼저 알린다(이름 변환이 느려도 화면이 멈추지 않게).
  if (onPartial && !signal?.aborted) {
    try {
      onPartial(limitToDestination(merged.filter(sameCountry), center, countryCode));
    } catch {
      /* 화면 콜백 오류는 검색을 막지 않는다 */
    }
  }
  if (!nameHit && korean && !signal?.aborted) {
    // 이미 떠 있는 변환이 있으면 그 결과를, 아니면(이름 일치 없음이 방금 확인됨) 지금 한 번 부른다.
    translation.begin?.();
    const candidates: PlaceQueryCandidate[] = candidatePromise
      ? await candidatePromise
      : await resolvePlaceQuery(q, destination).catch(() => []);
    if (candidates.length > 0 && !signal?.aborted) {
      const queries = searchQueries(candidates);
      const extra = await Promise.all(
        queries.map(async (cq, index) => {
          const [p, o] = await Promise.all([
            searchPhoton(cq, center).catch(() => [] as PhotonResult[]),
            // Nominatim 은 느리다 — 앞의 두 질의에만 함께 물어 응답 시간을 지킨다.
            index < 2 ? searchOsm(cq, center).catch(() => [] as GeoResult[]) : Promise.resolve([] as GeoResult[]),
          ]);
          return [...o, ...p];
        }),
      );
      // 체인 이름(예: ichiran·一蘭)으로 결과를 알아본다 — 지점명이 길어도 같은 브랜드면 위로.
      const brandNeedles = [
        ...brandTokens(candidates),
        ...candidates
          .flatMap((c) => [c.en_name, c.local_name, ...c.aliases])
          .map((v) => v.replace(/\s+/g, '').toLowerCase())
          .filter((v) => v.length >= 3),
      ];
      // 브랜드 결과가 목록 밖으로 잘리지 않도록 점수에 미리 반영해 넉넉히 받는다.
      merged = dedupe([...merged, ...extra.flat()], center, q, brandNeedles, 16);
      // 가까운 브랜드(2) > 먼 브랜드(1) > 나머지(0) — '이치란'은 후쿠오카 지점보다 오사카 지점이 먼저.
      const brandScore = (row: OverseasHit) => {
        const name = row.name.replace(/\s+/g, '').toLowerCase();
        if (!brandNeedles.some((needle) => name.includes(needle))) return 0;
        return center && distanceKm(center, row) <= 150 ? 2 : 1;
      };
      merged = [...merged].sort((a, b) => brandScore(b) - brandScore(a)).slice(0, 12);
      // 번역은 됐는데 브랜드 결과가 하나도 없으면, 네트워크가 잠깐 비었을 수 있다 — 체인 이름으로 한 번 더.
      const brandHit = merged.some((row) => {
        const name = row.name.replace(/\s+/g, '').toLowerCase();
        return brandNeedles.some((needle) => name.includes(needle));
      });
      if (!brandHit && queries[0] && !signal?.aborted) {
        const retry = await searchPhoton(queries[0], center).catch(() => [] as PhotonResult[]);
        if (retry.length > 0) {
          merged = dedupe([...merged, ...retry], center, q, brandNeedles, 16)
            .sort((a, b) => brandScore(b) - brandScore(a))
            .slice(0, 12);
        }
      }
    }
  }

  if (merged.length > 0) writeCache(key, merged);
  // 캐시에는 원본을 남기고(다른 중심에서도 쓸 수 있게), 화면에는 이 도시 기준으로 솎아 낸 결과를 준다.
  return limitToDestination(merged.filter(sameCountry), center, countryCode);
}

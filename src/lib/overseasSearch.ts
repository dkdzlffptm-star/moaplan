import { searchOsm, searchOsmVariants, type GeoResult } from './geocode';
import { searchPhoton, toLatinQuery, type PhotonResult } from './photon';
import { searchWikidataKo, type WikidataResult } from './wikidata';
import { resolvePlaceQuery } from './placeResolve';

export type OverseasHit = PhotonResult | GeoResult | WikidataResult;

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

function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

/** 같은 장소를 여러 소스가 돌려줄 때 좌표·이름으로 하나만 남긴다. */
function dedupe(rows: OverseasHit[], center?: { lat: number; lng: number }, query = ''): OverseasHit[] {
  const out: OverseasHit[] = [];
  for (const row of rows) {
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
    .slice(0, 12);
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
  signal?: AbortSignal;
}): Promise<OverseasHit[]> {
  const { query, center, destination = '', signal } = params;
  const q = query.trim();
  if (q.length < 2) return [];

  const key = `${destination.toLowerCase()}|${q.toLowerCase()}|${
    center ? `${center.lat.toFixed(2)},${center.lng.toFixed(2)}` : ''
  }`;
  const cached = readCache(key);
  if (cached) return cached;

  const korean = hasHangul(q);

  const [photonRows, osmRows, wikidataRows] = await Promise.all([
    searchPhoton(q, center).catch(() => [] as PhotonResult[]),
    (korean ? searchOsmVariants(q, center) : searchOsm(q, center)).catch(() => [] as GeoResult[]),
    korean ? searchWikidataKo(q).catch(() => [] as WikidataResult[]) : Promise.resolve([] as WikidataResult[]),
  ]);

  let merged = dedupe([...wikidataRows, ...osmRows, ...photonRows], center, q);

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
  const nameHit = nameHitNear || strongMatch;
  // 검색어의 고유 이름(예: '이치란')이 결과 이름에 있으면 그 결과를 먼저 보여 준다.
  if (specificTokens.length > 0) {
    const tokenScore = (row: OverseasHit) => {
      const name = row.name.replace(/\s+/g, '').toLowerCase();
      return specificTokens.some((token) => name.includes(token.toLowerCase())) ? 1 : 0;
    };
    merged = [...merged].sort((a, b) => tokenScore(b) - tokenScore(a));
  }
  if (!nameHit && korean && !signal?.aborted) {
    const candidates = await resolvePlaceQuery(q, destination);
    if (candidates.length > 0 && !signal?.aborted) {
      const queries = [...new Set(candidates.flatMap(candidateQueries))].slice(0, 5);
      const extra = await Promise.all(
        queries.map(async (cq) => {
          const [p, o] = await Promise.all([
            searchPhoton(cq, center).catch(() => [] as PhotonResult[]),
            searchOsm(cq, center).catch(() => [] as GeoResult[]),
          ]);
          return [...o, ...p];
        }),
      );
      merged = dedupe([...merged, ...extra.flat()], center, q);
      // 번역해서 찾은 이름(예: Ichiran)이 있으면 그 결과를 맨 위로 — 'Ramen Kiou' 같은
      // 주변 라멘집과 점수가 비슷해 목록 아래로 밀리던 문제를 막는다.
      const brandNeedles = candidates
        .flatMap((c) => [c.en_name, c.local_name, ...c.aliases])
        .map((v) => v.replace(/\s+/g, '').toLowerCase())
        .filter((v) => v.length >= 3);
      const brandScore = (row: OverseasHit) => {
        const name = row.name.replace(/\s+/g, '').toLowerCase();
        return brandNeedles.some((needle) => name.includes(needle)) ? 1 : 0;
      };
      merged = [...merged].sort((a, b) => brandScore(b) - brandScore(a));
    }
  }

  if (merged.length > 0) writeCache(key, merged);
  return merged;
}

import type { Plan, PlanItem } from '../types';
import { searchKakaoContextual } from './geocode';
import { searchOverseasPlaces, type OverseasHit } from './overseasSearch';
import { resolvePlaceSearchContext } from './placeSearchContext';
import { resolvePlaceQuery } from './placeResolve';
import { haversineKm } from './geo';

/** 검색 중심에서 너무 먼 결과는 다른 동네·다른 도시의 동명 장소다 — 핀을 찍지 않는다. */
const MAX_DOMESTIC_KM = 100;
const MAX_OVERSEAS_KM = 150;

/**
 * 이름만 있는 장소(AI 코스·투표 확정·플랜B 교체)에 **실제 좌표·주소**를 붙인다(v23.20 ②-1·②-3).
 *
 * 장소 추가 화면이 쓰는 파이프라인을 그대로 쓴다:
 *   국내 → 카카오 키워드 검색(도로명 주소·상호명)
 *   해외 → Photon·Nominatim·Wikidata + (한국어 이름이면) Gemini 이름 변환(resolve-place-query)
 *
 * 좌표는 절대 AI가 주지 않는다 — AI는 '난바 파크스 쇼핑몰'을 'Namba Parks'로 바꿔 줄 뿐이고,
 * 좌표는 지도 소스가 확정한다. 찾지 못하면 null 을 돌려주고 호출한 쪽이 정직하게 안내한다.
 */
export interface ResolvedItemPlace {
  lat: number;
  lng: number;
  address: string;
  localAddress: string;
  /** 지도 소스가 돌려준 장소 이름 — 원래 이름과 크게 다르면 화면에 참고로 보여 줄 수 있다. */
  name: string;
  source: 'kakao' | 'photon' | 'osm' | 'wikidata' | 'curated';
}

export interface ResolveItemPlaceOptions {
  /** 일정 (목적지·전 세계 검색 도시 좌표) */
  plan: Pick<Plan, 'destination'> & { destination_meta?: Plan['destination_meta'] };
  /** 그날의 다른 장소들 — 검색 중심(동선)으로 쓴다. */
  dayItems?: PlanItem[] | null;
  dayNumber?: number;
  /** 일정 목적지 대신 이 이름을 기준으로 찾을 때(AI 코스가 새로 고른 여행지) */
  destination?: string;
  /** 이미 확인한 검색은 다시 하지 않는다 */
  signal?: AbortSignal;
}

function clean(value: string | undefined | null): string {
  return (value ?? '').trim();
}

const normalize = (value: string) => value.toLowerCase().replace(/[\s'’"·,.\-()\[\]{}]/g, '');
const hasHangul = (value: string) => /[가-힣]/.test(value);

/** 조사 — '난바역으로' → '난바역' 처럼 붙어 있는 토막을 떼어 낸다. */
const PARTICLES = [
  '으로서', '으로써', '에서는', '에게는', '한테는', '으로는', '에서도', '까지는', '부터는',
  '에서', '에게', '한테', '까지', '부터', '으로', '이랑', '처럼', '보다', '마다', '만큼', '조차', '마저', '밖에', '이나',
  '이', '가', '은', '는', '을', '를', '의', '에', '와', '과', '도', '만', '로', '랑', '께',
];

function stripParticle(token: string): string {
  let out = token;
  for (const particle of PARTICLES) {
    // 남는 이름이 3글자 이상일 때만 뗀다 — '스시로'(음식점)를 '스시'로 망가뜨리지 않게.
    if (out.length - particle.length >= 3 && out.endsWith(particle)) {
      out = out.slice(0, -particle.length);
      break;
    }
  }
  return out;
}

/** 행위·이동 — 이것만 남는 제목은 장소가 아니므로 핀을 찍지 않는다. */
const ACTION_TOKENS = new Set([
  '이동', '체크인', '체크아웃', '보관', '관람', '산책', '식사', '도착', '출발', '복귀', '귀가', '귀국', '휴식', '구경', '투어',
  '입장', '탑승', '하차', '환승', '예약', '수령', '배송', '짐', '짐보관', '자유시간', '일정', '코스', '여정', '출국', '입국',
  '기념품', '쇼핑', '회의', '업무', '약속', '모임', '픽업', '샌딩', '이동수단', '탈것', '숙박',
  // 공항·숙소에서 하는 절차(v23.25) — '수속'·'짐 맡기기'가 지명처럼 검색돼 도로 핀이 박히던 것.
  '수속', '탑승수속', '출입국', '출입국수속', '입국수속', '출국수속', '짐맡기기', '맡기기', '보관소', '라운지',
  '도보', '택시', '지하철', '버스', '기차', '렌터카', '주차', '환승역', '정류장',
  'checkin', 'checkout', 'check-in', 'check-out', 'move', 'transfer', 'pickup', 'dropoff', 'shopping',
  'sightseeing', 'tour', 'free-time', 'freetime', 'rest', 'departure', 'arrival', 'return', 'immigration',
  'bag-drop', 'bagdrop', 'luggage',
]);

/** 결과가 도로·고속도로면 장소가 아니다 — 행위 제목에 이런 핀이 박히면 동선이 엉뚱해진다. */
const ROAD_LIKE =
  /\b(route|highway|motorway|expressway|freeway|toll|interchange|junction)\b|(?:dori|dōri|doori)\b|(?:street|avenue|boulevard|road)\s*$|市道|国道|府道|通り|街道|大路|公路|도로|대로|고속도로|가도|ถนน|đường/i;

export interface ItemTitleAnalysis {
  /** 핀을 찍어도 되는 제목인가(고유 이름이 남는가) */
  pinAllowed: boolean;
  /** 지도 검색에 쓸 핵심어 — 행위·일반명사·조사를 걷어 낸 것 */
  query: string;
  /** 왜 핀을 안 찍는지 */
  reason: 'ok' | 'action' | 'generic';
  /** 원래 제목에 행위 낱말이 있었는지 — 도로 결과를 더 까다롭게 거르는 데 쓴다 */
  wasAction: boolean;
}

/**
 * AI 코스·플랜B가 만든 제목을 살펴 '장소인지 행위인지'를 가른다(v23.22 ①-2).
 *
 * 예전에는 `난바역으로 이동`·`호텔 체크인 및 짐 보관`·`우메다 근처 저녁 식사` 같은 문장을
 * 그대로 지도에 검색해, 도로(`Sennichimae Dori Street`)·시도(`市道南北線`) 좌표가 박혔다.
 * 이제는 행위·일반명사를 걷어 내고 남는 고유 이름으로만 찾고, 남는 이름이 없으면 핀 없이 저장한다.
 */
export function analyzeItemTitle(raw: string, destination = ''): ItemTitleAnalysis {
  const text = clean(raw);
  if (text.length < 2) return { pinAllowed: false, query: '', reason: 'action', wasAction: false };
  const words = text
    .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
    .replace(/[·•,+/&|>→~〜]/g, ' ')
    .split(/\s+/)
    .map((word) => word.replace(/[^0-9A-Za-z\uAC00-\uD7A3\u3040-\u30FF\u4E00-\u9FFF]/g, ''))
    .filter(Boolean);
  let wasAction = false;
  const proper: string[] = [];
  for (const word of words) {
    const core = stripParticle(word);
    if (!core || core.length < 2) continue;
    const lower = core.toLowerCase();
    if (ACTION_TOKENS.has(lower)) {
      wasAction = true;
      continue;
    }
    if (GENERIC_TOKENS.has(lower)) continue;
    if (/^[0-9]+$/.test(lower)) continue;
    proper.push(core);
  }
  if (proper.length === 0) {
    return { pinAllowed: false, query: text, reason: wasAction ? 'action' : 'generic', wasAction };
  }
  // '오사카 자유시간' — 행위 + 여행지 이름만 남으면 그 도시 한가운데에 핀을 찍는 것과 같다.
  // 여행지 이름만으로는 어느 곳인지 알 수 없으므로 핀을 만들지 않는다(v23.25).
  const dest = normalize(destination);
  if (wasAction && dest && proper.every((token) => dest.includes(normalize(token)))) {
    return { pinAllowed: false, query: text, reason: 'action', wasAction };
  }
  return { pinAllowed: true, query: proper.join(' '), reason: 'ok', wasAction };
}

/**
 * 이름만 보고 '아무 데나' 핀을 찍지 않기 위한 확인.
 *
 * AI 코스에는 '호텔 체크인', '부산역 도착' 같은 **행동**이 섞여 있고, 플랜B 규칙 기반 대체안은
 * '오사카 실내 복합문화공간 · 전시관'처럼 **일반명사**다. 이런 이름으로 검색하면 지도 소스가
 * 엉뚱한 식당·카페를 1건 돌려주고, 예전처럼 그 자리에 핀을 찍으면 또 '가짜 위치'가 된다.
 * 그래서 검색어의 고유 토큰(지명·상호)이 결과 이름에 실제로 들어 있을 때만 인정한다.
 */
const GENERIC_TOKENS = new Set([
  '호텔', '체크인', '체크아웃', '공항', '도착', '출발', '점심', '저녁', '아침', '식사', '투어', '시장',
  '카페', '맛집', '쇼핑', '산책', '전망', '관광', '여행', '역', '버스', '기차', '숙소', '브런치', '라멘',
  '스시', '초밥', '맥주', '바', '클럽', '쇼', '공연', '박물관', '미술관', '공원', '해변', '해수욕장',
  '전시', '전시관', '관람', '입장', '이동', '리조트', '몰', '마트', '편의점', '약국', '병원', '은행',
  '환전', '휴식', '자유시간', '일정', '코스', '근처', '주변', '현지', '맛있는', '유명한', '추천',
]);

function meaningfulTokens(query: string): string[] {
  return query
    .replace(/[^\uAC00-\uD7A3a-zA-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => token.length >= 2 && !GENERIC_TOKENS.has(token));
}

/** 국내 결과: 검색어의 고유 토큰이 결과 이름에 들어 있어야 한다. 고유 토큰이 없으면 인정하지 않는다. */
function nearCenter(hit: { lat: number; lng: number }, center: { lat: number; lng: number } | undefined, maxKm: number): boolean {
  if (!center) return true;
  return haversineKm(center.lat, center.lng, hit.lat, hit.lng) <= maxKm;
}

function confidentDomestic(query: string, name: string): boolean {
  const tokens = meaningfulTokens(query);
  if (tokens.length === 0) return false;
  const hit = normalize(name);
  if (!hit) return false;
  return tokens.some((token) => hit.includes(normalize(token)));
}

/** 결과 이름이 '성', 'bar' 처럼 일반명사 하나뿐이면 그 장소라고 확신할 수 없다. */
const GENERIC_NAMES = new Set([
  '역', '성', '산', '강', '섬', '몰', '바', '공원', '시장', '호텔', '카페', '식당', '해변', '거리', '마트',
  'station', 'park', 'market', 'hotel', 'cafe', 'bar', 'spa', 'mall', 'street', 'road', 'beach', 'tower',
  'museum', 'gallery', 'restaurant', 'shop', 'store', 'temple', 'shrine', 'castle', 'bridge',
]);

/** 해외 결과: 검색어·번역 후보(현지어/영문/별칭) 중 하나가 결과 이름과 맞아야 한다. */
function confidentOverseas(query: string, name: string, accepted: string[]): boolean {
  const hit = normalize(name);
  if (!hit) return false;
  // 짧은 이름('성', 'bar')은 긴 검색어에 포함되기만 해도 통과해 엉뚱한 핀이 된다.
  if (hit.length < (hasHangul(hit) ? 2 : 4)) return false;
  if (GENERIC_NAMES.has(hit)) return false;
  const forms = [query, ...accepted].map(normalize).filter((form) => form.length >= (hasHangul(form) ? 2 : 4));
  return forms.some((form) => hit.includes(form) || form.includes(hit));
}

/**
 * 확신되는 후보 중 **가장 가까운** 곳을 고른다(v23.38).
 *
 * 예전에는 지도 소스가 돌려준 순서에서 처음 맞는 후보를 그대로 썼다. 같은 이름의 장소가
 * 도시 안에 여럿이면(체인점·동명 성·동명 역) 먼 동네 것이 먼저 오는 일이 있었고,
 * 그 핀이 30km 밖에 박혀 동선이 튀었다. 이제 거리를 재서 가장 가까운 후보를 쓴다.
 * 중심을 모를 때(목적지 미정)는 예전처럼 첫 후보를 쓴다.
 */
export function pickNearestMatch<T extends { lat: number; lng: number }>(
  hits: T[],
  center: { lat: number; lng: number } | undefined,
  accept: (hit: T) => boolean,
): T | null {
  let best: T | null = null;
  let bestKm = Infinity;
  for (const hit of hits) {
    if (!Number.isFinite(hit.lat) || !Number.isFinite(hit.lng)) continue;
    if (!accept(hit)) continue;
    if (!center) return hit;
    const km = haversineKm(center.lat, center.lng, hit.lat, hit.lng);
    if (km < bestKm) {
      bestKm = km;
      best = hit;
    }
  }
  return best;
}

export async function resolveItemPlace(
  name: string,
  options: ResolveItemPlaceOptions,
): Promise<ResolvedItemPlace | null> {
  const original = clean(name);
  if (original.length < 2) return null;
  // ①-2: 제목이 행위·일반명사면 지도에 묻지 않는다 — 엉뚱한 도로·시도 좌표가 박히던 원인.
  const analysis = analyzeItemTitle(original, clean(options.destination) || clean(options.plan.destination));
  if (!analysis.pinAllowed) return null;
  const query = analysis.query || original;
  const destination = clean(options.destination) || clean(options.plan.destination);
  const context = resolvePlaceSearchContext({
    destination,
    destinationMeta: options.plan.destination_meta ?? null,
    dayItems: options.dayItems ?? [],
    dayNumber: options.dayNumber ?? 1,
  });
  const center = context.center ? { lat: context.center.lat, lng: context.center.lng } : undefined;
  /**
   * 도로·고속도로 이름은 장소가 아니다 — 행위가 섞였든 아니든 받지 않는다(v23.25).
   * ('난바역으로 이동' → Sennichimae Dori, '공항 수속' → 공항고속도로 같은 핀을 막는다.)
   */
  const roadOk = (hitName: string) => !ROAD_LIKE.test(hitName);

  // 국내(또는 목적지 미정) — 카카오 키워드 검색이 상호명·도로명 주소를 가장 정확히 준다.
  if (context.scope !== 'overseas') {
    const kakao = await searchKakaoContextual(query, { center }).catch(() => []);
    const hit = pickNearestMatch(
      kakao,
      center,
      (row) => confidentDomestic(query, row.name) && roadOk(row.name) && nearCenter(row, center, MAX_DOMESTIC_KM),
    );
    if (hit && Number.isFinite(hit.lat) && Number.isFinite(hit.lng)) {
      return {
        lat: hit.lat,
        lng: hit.lng,
        address: clean(hit.address),
        localAddress: '',
        name: clean(hit.name) || query,
        source: 'kakao',
      };
    }
  }

  // 해외 — 한국어 이름은 먼저 현지어·영문명 후보를 받아 두고, 결과 이름이 그 후보와 맞을 때만 인정한다.
  let accepted: string[] = [];
  if (hasHangul(query)) {
    const candidates = await resolvePlaceQuery(query, destination).catch(() => []);
    accepted = candidates.flatMap((candidate) => [candidate.local_name, candidate.en_name, ...candidate.aliases]).filter(Boolean);
  }
  const found = await searchOverseasPlaces({
    query,
    center,
    destination,
    countryCode: context.countryCode,
    signal: options.signal,
  }).catch(() => []);
  // 국내 일정에서 OSM 폴백을 쓸 때도 '다른 도시의 동명 장소'는 받지 않는다.
  const maxKm = context.scope === 'overseas' ? MAX_OVERSEAS_KM : MAX_DOMESTIC_KM;
  const match = pickNearestMatch(found as OverseasHit[], center, (hit) =>
    nearCenter(hit, center, maxKm) && roadOk(hit.name) && confidentOverseas(query, hit.name, accepted),
  );
  if (match) {
    const address = clean('address' in match ? match.address : '');
    return {
      lat: match.lat,
      lng: match.lng,
      address,
      localAddress: address,
      name: clean(match.name) || query,
      source: match.source,
    };
  }
  return null;
}

export interface BatchResolveResult {
  found: Map<string, ResolvedItemPlace>;
  /** 시간 안에 끝내지 못했거나 찾지 못한 이름 */
  unresolved: string[];
  /** 전체 시간 예산을 넘겨 남은 이름은 시도하지 않았다 */
  timedOut: boolean;
  /** 사용자가 취소했다 */
  canceled: boolean;
}

/** 한 장소를 기다리는 최대 시간 — 느린 소스 하나가 전체를 붙잡지 않게. */
function withTimeout<T>(task: Promise<T>, ms: number, onTimeout: () => void): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      onTimeout();
      reject(new Error('timeout'));
    }, Math.max(500, ms));
    task.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/**
 * 여러 장소를 한 번에 찾는다 — AI 코스 17곳처럼 많을 때 화면이 멈춘 것처럼 보이지 않게
 * 동시 6개·전체 14초 예산·장소당 7초 제한으로 돌린다(v23.22 ①-1).
 * 진행 상황(`onProgress`)과 취소(`signal`)를 받아 화면이 `n/16 위치 찾는 중`을 보여 주고 멈출 수 있다.
 */
export async function resolveItemPlaces(
  names: string[],
  options: ResolveItemPlaceOptions,
  opts: {
    concurrency?: number;
    budgetMs?: number;
    /** 장소 하나를 기다리는 최대 시간 */
    itemTimeoutMs?: number;
    /** 사용자 취소 */
    signal?: AbortSignal;
    /** 끝난 개수 / 전체 개수 */
    onProgress?: (done: number, total: number) => void;
  } = {},
): Promise<BatchResolveResult> {
  const unique = [...new Set(names.map((name) => clean(name)).filter((name) => name.length >= 2))];
  const found = new Map<string, ResolvedItemPlace>();
  const unresolved: string[] = [];
  if (unique.length === 0) return { found, unresolved, timedOut: false, canceled: false };
  const concurrency = Math.max(1, Math.min(8, opts.concurrency ?? 6));
  const budgetMs = Math.max(2000, opts.budgetMs ?? 14000);
  const itemTimeoutMs = Math.max(1500, opts.itemTimeoutMs ?? 7000);
  const deadline = Date.now() + budgetMs;
  let timedOut = false;
  let canceled = false;
  let done = 0;
  let cursor = 0;
  const total = unique.length;
  opts.onProgress?.(0, total);

  const worker = async () => {
    while (cursor < total) {
      if (opts.signal?.aborted) {
        canceled = true;
        return;
      }
      const name = unique[cursor];
      cursor += 1;
      if (Date.now() >= deadline) {
        timedOut = true;
        unresolved.push(name);
        done += 1;
        opts.onProgress?.(done, total);
        continue;
      }
      // 행위·일반명사는 지도에 묻지 않고 바로 '좌표 없음'으로 넘긴다 — 시간도 아낀다.
      const analysis = analyzeItemTitle(name, clean(options.destination) || clean(options.plan.destination));
      if (!analysis.pinAllowed) {
        unresolved.push(name);
        done += 1;
        opts.onProgress?.(done, total);
        continue;
      }
      const localAbort = new AbortController();
      const abortRelay = () => localAbort.abort();
      opts.signal?.addEventListener('abort', abortRelay, { once: true });
      try {
        const hit = await withTimeout(
          resolveItemPlace(name, { ...options, signal: localAbort.signal }),
          Math.min(itemTimeoutMs, Math.max(800, deadline - Date.now())),
          () => localAbort.abort(),
        );
        if (hit) found.set(name, hit);
        else unresolved.push(name);
      } catch {
        unresolved.push(name);
      } finally {
        opts.signal?.removeEventListener('abort', abortRelay);
        done += 1;
        opts.onProgress?.(done, total);
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, total) }, () => worker()));
  if (opts.signal?.aborted) canceled = true;
  return { found, unresolved, timedOut, canceled };
}

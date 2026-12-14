import { supabase, supabaseEnabled } from '../services/supabaseClient';
import type { ItemCategory } from '../types';

/**
 * 장소 검색 결과 썸네일 — 무료 소스(Wikimedia Commons·Wikipedia·Wikidata)만 쓴다.
 *
 * 원칙(제미나이 v16 설계안):
 *   1) 실제 그 장소의 사진이 확인되면 사진
 *   2) 없으면 실제 좌표의 OSM 타일 1장을 잘라 만든 미니맵 프리뷰
 *   3) 그것도 안 되면 카테고리 비주얼(PlaceThumb)
 * 무관한 사진을 붙이지 않는다 — 이름 토큰이 제목·설명에 없으면 버린다.
 *
 * 서버가 없는 정적 앱이라 브라우저 fetch + localStorage(7일) 캐시로 동작하고,
 * 검색 목록이 바뀌면 AbortController 로 진행 중인 요청을 취소한다.
 */
export type PlaceCategory = ItemCategory;

export type PlacePhotoKind = 'photo' | 'minimap' | 'category';

export interface PlacePhoto {
  url: string;
  kind: PlacePhotoKind;
  credit?: string;
  pageUrl?: string;
  /** 크게 보기용 큰 사진(없으면 url) */
  fullUrl?: string;
  /** 사진 출처 — 화면에 '사진 없음'을 분명히 하기 위해 함께 둔다 */
  source?: 'kakao' | 'osm' | 'website' | 'wikimedia' | 'wikipedia';
}

export interface FindPlacePhotoInput {
  name: string;
  lat?: number | null;
  lng?: number | null;
  address?: string;
  category?: PlaceCategory;
  /** Wikidata Q id (예: `Q12345`, 기존 검색 결과의 `wd_Q12345` 도 허용) */
  wikidataId?: string;
  /** 카카오 장소 페이지 주소 — 국내 장소 실제 사진의 열쇠 */
  placeUrl?: string;
  /** OSM/공식 홈페이지 주소 — 대표 이미지(og:image) 확인용 */
  website?: string;
  /** OSM image 태그 — 이미 그 장소로 태깅된 사진 */
  imageUrl?: string;
  signal?: AbortSignal;
}

interface CachedPhotoEntry {
  photo: PlacePhoto | null;
  expiresAt: number;
}

const CACHE_PREFIX = 'moaplan:place-photo:v1:';
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 3500;
const MAX_CONCURRENCY = 4;

/** 지도·로고·표지판 같은 '장소 사진이 아닌' 파일을 거른다. */
const BLOCKED_MEDIA_KEYWORDS = [
  'map',
  'logo',
  'icon',
  'diagram',
  'plan',
  'sign',
  'banner',
  'flag',
  'coat_of_arms',
  'emblem',
  'symbol',
  'locator',
  'route',
  'chart',
  'qr',
  'watermark',
];

const memoryCache = new Map<string, CachedPhotoEntry>();

let activeWorkers = 0;
const pendingQueue: Array<() => void> = [];

function runWithConcurrency<T>(task: () => Promise<T>, signal?: AbortSignal): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason ?? new DOMException('Aborted', 'AbortError'));
      return;
    }

    const execute = () => {
      if (signal?.aborted) {
        reject(signal.reason ?? new DOMException('Aborted', 'AbortError'));
        return;
      }
      activeWorkers += 1;

      Promise.resolve()
        .then(task)
        .then(resolve, reject)
        .finally(() => {
          activeWorkers = Math.max(0, activeWorkers - 1);
          const next = pendingQueue.shift();
          if (next) next();
        });
    };

    if (activeWorkers < MAX_CONCURRENCY) execute();
    else pendingQueue.push(execute);
  });
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenizeName(name: string): string[] {
  const norm = normalizeText(name);
  if (!norm) return [];
  const rawTokens = norm.split(' ');
  const stopWords = new Set([
    '점',
    '지점',
    '본점',
    '역',
    '동',
    '구',
    '시',
    '카페',
    '맛집',
    '식당',
    '호텔',
    '스카이',
    'sky',
    'cafe',
    'coffee',
    'hotel',
    'restaurant',
    'shop',
    'store',
    'the',
  ]);
  const meaningful = rawTokens.filter((t) => t.length >= 2 && !stopWords.has(t));
  return meaningful.length > 0 ? meaningful : rawTokens.filter((t) => t.length >= 1);
}

function isBlockedMedia(titleOrDesc: string, url?: string): boolean {
  const hay = `${titleOrDesc} ${url ?? ''}`.toLowerCase();
  return BLOCKED_MEDIA_KEYWORDS.some((kw) => {
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(^|[^\\p{L}\\p{N}_])${escaped}([^\\p{L}\\p{N}_]|$)`, 'iu').test(hay);
  });
}

function hasNameMatch(placeName: string, candidateText: string): boolean {
  const normPlace = normalizeText(placeName);
  const normCand = normalizeText(candidateText);
  if (!normPlace || !normCand) return false;
  if (normPlace.length >= 2 && normCand.includes(normPlace)) return true;

  const tokens = tokenizeName(placeName);
  if (tokens.length === 0) return false;
  return tokens.some((tok) => tok.length >= 2 && normCand.includes(tok));
}

function isValidCoord(lat?: number | null, lng?: number | null): lat is number {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -85.05112878 &&
    lat <= 85.05112878 &&
    lng >= -180 &&
    lng <= 180
  );
}

/** 검색 결과 행과 캐시가 같은 키를 쓰도록 컴포넌트에서도 이 함수를 쓴다. */
export function placePhotoKey(item: {
  name: string;
  lat?: number | null;
  lng?: number | null;
  wikidataId?: string;
  placeUrl?: string;
  website?: string;
  imageUrl?: string;
}): string {
  return `${item.name}|${item.lat ?? ''}|${item.lng ?? ''}|${item.wikidataId ?? ''}|${item.placeUrl ?? ''}`;
}

function buildCacheKey(input: FindPlacePhotoInput): string {
  const normName = normalizeText(input.name);
  const latKey = typeof input.lat === 'number' && Number.isFinite(input.lat) ? input.lat.toFixed(3) : 'na';
  const lngKey = typeof input.lng === 'number' && Number.isFinite(input.lng) ? input.lng.toFixed(3) : 'na';
  const wdKey = input.wikidataId ? input.wikidataId.trim().toUpperCase() : '';
  const placeKey = input.placeUrl ? input.placeUrl.replace(/^https?:\/\//, '').slice(-24) : '';
  const siteKey = input.website ? input.website.replace(/^https?:\/\//, '').slice(0, 40) : '';
  return `${CACHE_PREFIX}${latKey}:${lngKey}:${normName}:${wdKey}:${placeKey}:${siteKey}`;
}

function readCache(key: string): PlacePhoto | null | undefined {
  const now = Date.now();
  const mem = memoryCache.get(key);
  if (mem) {
    if (mem.expiresAt > now) return mem.photo;
    memoryCache.delete(key);
  }

  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as CachedPhotoEntry;
    if (!parsed || typeof parsed.expiresAt !== 'number' || parsed.expiresAt <= now) {
      window.localStorage.removeItem(key);
      return undefined;
    }
    memoryCache.set(key, parsed);
    return parsed.photo;
  } catch {
    return undefined;
  }
}

function writeCache(key: string, photo: PlacePhoto | null): void {
  const entry: CachedPhotoEntry = { photo, expiresAt: Date.now() + CACHE_TTL_MS };
  memoryCache.set(key, entry);
  try {
    window.localStorage.setItem(key, JSON.stringify(entry));
  } catch {
    /* 저장 공간이 없어도 검색은 계속된다 */
  }
}

async function fetchJsonWithTimeout(url: string, signal?: AbortSignal): Promise<unknown> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => {
    controller.abort(new DOMException('Timeout', 'TimeoutError'));
  }, REQUEST_TIMEOUT_MS);

  const onParentAbort = () => {
    controller.abort(signal?.reason ?? new DOMException('Aborted', 'AbortError'));
  };
  signal?.addEventListener('abort', onParentAbort, { once: true });

  try {
    const res = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener('abort', onParentAbort);
  }
}

function extractDescription(extmetadata?: Record<string, { value?: string }>): string {
  if (!extmetadata) return '';
  const desc = extmetadata.ImageDescription?.value ?? '';
  const objName = extmetadata.ObjectName?.value ?? '';
  return `${objName} ${desc}`.replace(/<[^>]*>/g, ' ');
}

function extractCredit(extmetadata?: Record<string, { value?: string }>): string | undefined {
  if (!extmetadata) return undefined;
  const artist = extmetadata.Artist?.value?.replace(/<[^>]*>/g, '').trim();
  const license = extmetadata.LicenseShortName?.value?.trim();
  const parts = [artist, license].filter(Boolean);
  return parts.length > 0 ? parts.slice(0, 2).join(' · ') : undefined;
}

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

async function lookupWikidataP18(wikidataId: string, signal?: AbortSignal): Promise<PlacePhoto | null> {
  const cleanId = wikidataId.trim().replace(/^wd_/i, '').toUpperCase();
  if (!/^Q\d+$/.test(cleanId)) return null;

  const url = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${encodeURIComponent(
    cleanId,
  )}&props=claims&format=json&origin=*`;
  const data = (await fetchJsonWithTimeout(url, signal)) as {
    entities?: Record<string, { claims?: { P18?: Array<{ mainsnak?: { datavalue?: { value?: string } } }> } }>;
  } | null;

  const fileName = data?.entities?.[cleanId]?.claims?.P18?.[0]?.mainsnak?.datavalue?.value;
  if (!fileName || isBlockedMedia(fileName)) return null;

  const encodedFile = encodeURIComponent(fileName.replace(/ /g, '_'));
  return {
    url: `https://commons.wikimedia.org/wiki/Special:FilePath/${encodedFile}?width=240`,
    kind: 'photo',
    credit: 'Wikidata / Wikimedia Commons',
    pageUrl: `https://commons.wikimedia.org/wiki/File:${encodedFile}`,
    source: 'wikimedia',
  };
}

async function lookupWikipediaPageImage(
  lang: 'ko' | 'en',
  name: string,
  signal?: AbortSignal,
  near?: { lat: number; lng: number },
): Promise<PlacePhoto | null> {
  const query = name.trim();
  if (!query) return null;

  const url =
    `https://${lang}.wikipedia.org/w/api.php?action=query&format=json&origin=*` +
    `&generator=search&gsrsearch=${encodeURIComponent(query)}&gsrlimit=3` +
    `&prop=pageimages|coordinates&piprop=thumbnail|original&pithumbsize=240&coprimary=primary`;

  const data = (await fetchJsonWithTimeout(url, signal)) as {
    query?: {
      pages?: Record<
        string,
        {
          title?: string;
          thumbnail?: { source?: string };
          original?: { source?: string };
          coordinates?: Array<{ lat?: number; lon?: number }>;
        }
      >;
    };
  } | null;

  const pages = data?.query?.pages ? Object.values(data.query.pages) : [];
  for (const page of pages) {
    const title = page.title ?? '';
    const thumbUrl = page.thumbnail?.source ?? page.original?.source;
    if (!thumbUrl || !hasNameMatch(query, title) || isBlockedMedia(title, thumbUrl)) continue;

    // 문서 좌표가 지금 장소에서 멀면 동명이인 문서다.
    // (예: 서울 '도톤보리' 식당에 오사카 도톤보리 사진을 붙이면 안 된다)
    const docLat = page.coordinates?.[0]?.lat;
    const docLng = page.coordinates?.[0]?.lon;
    if (
      near &&
      typeof docLat === 'number' &&
      typeof docLng === 'number' &&
      haversineMeters(near.lat, near.lng, docLat, docLng) > 5000
    ) {
      continue;
    }

    return {
      url: thumbUrl,
      kind: 'photo',
      credit: `${lang.toUpperCase()} Wikipedia`,
      pageUrl: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`,
      source: 'wikipedia',
    };
  }
  return null;
}

async function lookupCommonsGeosearch(
  name: string,
  lat: number,
  lng: number,
  signal?: AbortSignal,
): Promise<PlacePhoto | null> {
  const url =
    `https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*` +
    `&generator=geosearch&ggscoord=${encodeURIComponent(`${lat}|${lng}`)}` +
    `&ggsradius=120&ggsnamespace=6&ggslimit=6` +
    `&prop=imageinfo|coordinates&iiprop=url|extmetadata&iiurlwidth=240`;

  const data = (await fetchJsonWithTimeout(url, signal)) as {
    query?: {
      pages?: Record<
        string,
        {
          title?: string;
          coordinates?: Array<{ lat?: number; lon?: number }>;
          imageinfo?: Array<{
            thumburl?: string;
            url?: string;
            descriptionurl?: string;
            extmetadata?: Record<string, { value?: string }>;
          }>;
        }
      >;
    };
  } | null;

  const pages = data?.query?.pages ? Object.values(data.query.pages) : [];
  const normPlace = normalizeText(name);
  const tokens = tokenizeName(name);

  type Candidate = {
    photo: PlacePhoto;
    fullMatch: boolean;
    matched: number;
    meters: number;
  };
  const candidates: Candidate[] = [];

  for (const page of pages) {
    const info = page.imageinfo?.[0];
    const thumbUrl = info?.thumburl ?? info?.url;
    if (!thumbUrl) continue;

    const title = page.title ?? '';
    const desc = extractDescription(info?.extmetadata);
    const combined = `${title} ${desc}`;

    if (isBlockedMedia(combined, thumbUrl)) continue;

    const normCand = normalizeText(combined);
    const fullMatch = normPlace.length >= 2 && normCand.includes(normPlace);
    const matched = tokens.filter((tok) => tok.length >= 2 && normCand.includes(tok)).length;
    // 이름이 전체로 일치하거나, 의미 있는 토막이 둘 이상 맞을 때만 그 장소 사진으로 본다.
    // (한 토막만 같은 사진은 예: Ebisu 동상 ≠ Ebisu Sky Walk — 잘못 붙이느니 위치 미니맵이 낫다)
    if (!fullMatch && matched < 2) continue;

    const photoLat = page.coordinates?.[0]?.lat;
    const photoLng = page.coordinates?.[0]?.lon;
    const meters =
      typeof photoLat === 'number' && typeof photoLng === 'number'
        ? haversineMeters(lat, lng, photoLat, photoLng)
        : Number.MAX_SAFE_INTEGER;

    candidates.push({
      photo: {
        url: thumbUrl,
        kind: 'photo',
        credit: extractCredit(info?.extmetadata) ?? 'Wikimedia Commons',
        pageUrl: info?.descriptionurl,
        source: 'wikimedia',
      },
      fullMatch,
      matched,
      meters,
    });
  }

  // 검색할 때마다 다른 사진이 뜨지 않도록: 전체 일치 → 토막 많이 일치 → 가까운 순으로 고정
  candidates.sort((a, b) => {
    if (a.fullMatch !== b.fullMatch) return a.fullMatch ? -1 : 1;
    if (a.matched !== b.matched) return b.matched - a.matched;
    return a.meters - b.meters;
  });
  return candidates[0]?.photo ?? null;
}

/** Edge Function(resolve-place-photo) 응답 — 카카오 장소 상세·공식 홈페이지 대표 이미지. */
interface ResolvePhotoPayload {
  ok?: boolean;
  photo?: { url?: string; fullUrl?: string; source?: string; credit?: string; pageUrl?: string } | null;
  reason?: string;
}

async function callPhotoResolver(
  body: { placeUrl?: string; website?: string; name?: string },
  signal?: AbortSignal,
  timeoutMs = 6000,
): Promise<ResolvePhotoPayload | null> {
  if (!supabaseEnabled || !supabase) return null;
  if (signal?.aborted) return null;
  const client = supabase;
  const invoke = client.functions
    .invoke('resolve-place-photo', { body })
    .then(({ data, error }) => (error ? null : (data as ResolvePhotoPayload | null)))
    .catch(() => null);

  const timeout = new Promise<null>((resolve) => window.setTimeout(() => resolve(null), timeoutMs));
  return Promise.race([invoke, timeout]);
}

/** 카카오 장소 상세의 실제 사진(대표 사진·리뷰 사진) — 국내 장소 사진 확보율을 크게 올린다. */
async function lookupKakaoPhoto(placeUrl: string, signal?: AbortSignal): Promise<PlacePhoto | null> {
  const data = await callPhotoResolver({ placeUrl }, signal);
  const url = data?.photo?.url;
  if (!url || !/^https:\/\//i.test(url)) return null;
  return {
    url,
    fullUrl: data?.photo?.fullUrl ?? url,
    kind: 'photo',
    credit: data?.photo?.credit ?? '카카오맵',
    pageUrl: data?.photo?.pageUrl,
    source: 'kakao',
  };
}

/** 공식 홈페이지의 og:image — 해외 호텔·식당처럼 위키에 없는 장소를 보완한다. */
async function lookupWebsitePhoto(website: string, signal?: AbortSignal): Promise<PlacePhoto | null> {
  const data = await callPhotoResolver({ website }, signal);
  const url = data?.photo?.url;
  if (!url || !/^https?:\/\//i.test(url)) return null;
  return {
    url,
    fullUrl: data?.photo?.fullUrl ?? url,
    kind: 'photo',
    credit: data?.photo?.credit,
    pageUrl: data?.photo?.pageUrl ?? website,
    source: 'website',
  };
}

/** 좌표가 속한 z=16 OSM 타일 URL — 미니맵 프리뷰의 배경이자 로드 확인용. */export function miniMapTileUrl(lat: number, lng: number, zoom = 16): string {
  const z = zoom;
  const tileCount = Math.pow(2, z);
  const latRad = (lat * Math.PI) / 180;
  const x = Math.floor(((lng + 180) / 360) * tileCount);
  const y = Math.floor(((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * tileCount);
  return `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
}

/**
 * 좌표를 z=16 OSM 타일과 박스(size px) 안 핀 중심 배경 위치로 바꾼다.
 *
 * 타일 한 장(256px)이 박스보다 작게 보이는 경우가 있어(중심을 맞추다 보면 타일 끝이 박스 안에서 끝난다)
 * 그 방향의 옆 타일을 한 겹 더 깐다. 그래야 96px 썸네일 아래쪽이 흰 칸으로 비지 않는다.
 * 핀(가운데 점)은 항상 박스 정중앙 = 실제 좌표다.
 */
export function miniMapStyle(
  lat: number,
  lng: number,
  size = 48,
  /** false 면 타일을 깔지 않는다 — 타일이 아직 오지 않았을 때 호출부의 카테고리 색이 보이게(v23.37). */
  drawTiles = true,
  zoom = 16,
): { backgroundImage: string; backgroundSize: string; backgroundPosition: string; backgroundColor: string } {
  if (!drawTiles) return { backgroundImage: 'none', backgroundSize: 'auto', backgroundPosition: '0 0', backgroundColor: 'transparent' };
  const z = zoom;
  const tileCount = Math.pow(2, z);
  const latRad = (lat * Math.PI) / 180;

  const xFloat = ((lng + 180) / 360) * tileCount;
  const yFloat = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * tileCount;

  const xTile = Math.floor(xFloat);
  const yTile = Math.floor(yFloat);

  const tileSizePx = 256;
  const fracX = xFloat - xTile;
  const fracY = yFloat - yTile;

  const offsetX = Math.round(size / 2 - fracX * tileSizePx);
  const offsetY = Math.round(size / 2 - fracY * tileSizePx);

  const layers: { x: number; y: number; px: number; py: number }[] = [
    { x: xTile, y: yTile, px: offsetX, py: offsetY },
  ];
  const needRight = offsetX + tileSizePx < size;
  const needBottom = offsetY + tileSizePx < size;
  if (needRight) layers.push({ x: xTile + 1, y: yTile, px: offsetX + tileSizePx, py: offsetY });
  if (needBottom) layers.push({ x: xTile, y: yTile + 1, px: offsetX, py: offsetY + tileSizePx });
  if (needRight && needBottom)
    layers.push({ x: xTile + 1, y: yTile + 1, px: offsetX + tileSizePx, py: offsetY + tileSizePx });

  return {
    backgroundImage: layers.map((l) => `url("https://tile.openstreetmap.org/${z}/${l.x}/${l.y}.png")`).join(','),
    backgroundSize: layers.map(() => `${tileSizePx}px ${tileSizePx}px`).join(','),
    backgroundPosition: layers.map((l) => `${l.px}px ${l.py}px`).join(','),
    // 옆 타일이 늦게 오거나 막혀도 흰 칸이 보이지 않도록 OSM 땅색을 깖다.
    backgroundColor: '#F2EFE9',
  };
}

export async function findPlacePhoto(input: FindPlacePhotoInput): Promise<PlacePhoto | null> {
  const cacheKey = buildCacheKey(input);
  const cached = readCache(cacheKey);
  if (cached !== undefined) return cached;

  return runWithConcurrency(async () => {
    const rechecked = readCache(cacheKey);
    if (rechecked !== undefined) return rechecked;

    const { name, lat, lng, wikidataId, signal, placeUrl, website } = input;
    let found: PlacePhoto | null = null;

    // 1) 국내 장소 — 카카오 장소 상세의 실제 사진(가장 정확하고 빠른 길)
    if (placeUrl) found = await lookupKakaoPhoto(placeUrl, signal);

    // (OSM image 태그는 그 장소가 아닌 로고·간판 사진이 섞여 있어 쓰지 않는다 — 공식 홈페이지 대표 이미지로 대신한다)

    if (!found && wikidataId) found = await lookupWikidataP18(wikidataId, signal);
    if (!found && typeof lat === 'number' && typeof lng === 'number' && isValidCoord(lat, lng)) {
      found = await lookupCommonsGeosearch(name, lat, lng, signal);
    }
    const near = typeof lat === 'number' && typeof lng === 'number' ? { lat, lng } : undefined;
    if (!found) found = await lookupWikipediaPageImage('ko', name, signal, near);
    if (!found) found = await lookupWikipediaPageImage('en', name, signal, near);
    // 3) 공식 홈페이지 대표 이미지 — 해외 소규모 장소 보완
    if (!found && website) found = await lookupWebsitePhoto(website, signal);

    if (signal?.aborted) throw signal.reason ?? new DOMException('Aborted', 'AbortError');

    writeCache(cacheKey, found);
    return found;
  }, input.signal);
}

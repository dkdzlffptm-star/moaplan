export type PlaceCategory = 'food' | 'cafe' | 'sight' | 'stay' | 'move' | 'etc';

export type PlacePhotoKind = 'photo' | 'minimap' | 'category';

export interface PlacePhoto {
  url: string;
  kind: PlacePhotoKind;
  credit?: string;
  pageUrl?: string;
}

export interface FindPlacePhotoInput {
  name: string;
  lat?: number | null;
  lng?: number | null;
  address?: string;
  category?: PlaceCategory;
  wikidataId?: string;
  signal?: AbortSignal;
}

interface CachedPhotoEntry {
  photo: PlacePhoto | null;
  expiresAt: number;
}

const CACHE_PREFIX = 'moaplan:place-photo:v1:';
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7일
const REQUEST_TIMEOUT_MS = 3500;
const MAX_CONCURRENCY = 4;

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

// 전역 동시성 큐 상태 (요청 취소 시 슬롯 반환 보장)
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

      const onAbort = () => {
        signal?.removeEventListener('abort', onAbort);
      };
      signal?.addEventListener('abort', onAbort, { once: true });

      Promise.resolve()
        .then(task)
        .then(resolve, reject)
        .finally(() => {
          signal?.removeEventListener('abort', onAbort);
          activeWorkers = Math.max(0, activeWorkers - 1);
          const next = pendingQueue.shift();
          if (next) next();
        });
    };

    const enqueueOrRun = () => {
      if (activeWorkers < MAX_CONCURRENCY) {
        execute();
      } else {
        pendingQueue.push(execute);
      }
    };

    enqueueOrRun();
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

function buildCacheKey(input: FindPlacePhotoInput): string {
  const normName = normalizeText(input.name);
  const latKey = typeof input.lat === 'number' && Number.isFinite(input.lat) ? input.lat.toFixed(3) : 'na';
  const lngKey = typeof input.lng === 'number' && Number.isFinite(input.lng) ? input.lng.toFixed(3) : 'na';
  const wdKey = input.wikidataId ? input.wikidataId.trim().toUpperCase() : '';
  return `${CACHE_PREFIX}${latKey}:${lngKey}:${normName}:${wdKey}`;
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
  const entry: CachedPhotoEntry = {
    photo,
    expiresAt: Date.now() + CACHE_TTL_MS,
  };
  memoryCache.set(key, entry);
  try {
    window.localStorage.setItem(key, JSON.stringify(entry));
  } catch {
    // 스토리지 용량 초과 시 무시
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
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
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

async function lookupWikidataP18(wikidataId: string, signal?: AbortSignal): Promise<PlacePhoto | null> {
  const cleanId = wikidataId.trim().toUpperCase();
  if (!/^Q\d+$/.test(cleanId)) return null;

  const url = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${encodeURIComponent(
    cleanId,
  )}&props=claims&format=json&origin=*`;
  const data = (await fetchJsonWithTimeout(url, signal)) as {
    entities?: Record<
      string,
      {
        claims?: {
          P18?: Array<{
            mainsnak?: { datavalue?: { value?: string } };
          }>;
        };
      }
    >;
  } | null;

  const fileName = data?.entities?.[cleanId]?.claims?.P18?.[0]?.mainsnak?.datavalue?.value;
  if (!fileName || isBlockedMedia(fileName)) return null;

  const encodedFile = encodeURIComponent(fileName.replace(/ /g, '_'));
  return {
    url: `https://commons.wikimedia.org/wiki/Special:FilePath/${encodedFile}?width=240`,
    kind: 'photo',
    credit: 'Wikidata / Wikimedia Commons',
    pageUrl: `https://commons.wikimedia.org/wiki/File:${encodedFile}`,
  };
}

async function lookupWikipediaPageImage(
  lang: 'ko' | 'en',
  name: string,
  signal?: AbortSignal,
): Promise<PlacePhoto | null> {
  const query = name.trim();
  if (!query) return null;

  const url =
    `https://${lang}.wikipedia.org/w/api.php?action=query&format=json&origin=*` +
    `&generator=search&gsrsearch=${encodeURIComponent(query)}&gsrlimit=3` +
    `&prop=pageimages&piprop=thumbnail|original&pithumbsize=240`;

  const data = (await fetchJsonWithTimeout(url, signal)) as {
    query?: {
      pages?: Record<
        string,
        {
          title?: string;
          thumbnail?: { source?: string };
          original?: { source?: string };
        }
      >;
    };
  } | null;

  const pages = data?.query?.pages ? Object.values(data.query.pages) : [];
  for (const page of pages) {
    const title = page.title ?? '';
    const thumbUrl = page.thumbnail?.source ?? page.original?.source;
    if (!thumbUrl || !hasNameMatch(query, title) || isBlockedMedia(title, thumbUrl)) {
      continue;
    }
    return {
      url: thumbUrl,
      kind: 'photo',
      credit: `${lang.toUpperCase()} Wikipedia`,
      pageUrl: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`,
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
    `&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=240`;

  const data = (await fetchJsonWithTimeout(url, signal)) as {
    query?: {
      pages?: Record<
        string,
        {
          title?: string;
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
  for (const page of pages) {
    const info = page.imageinfo?.[0];
    const thumbUrl = info?.thumburl ?? info?.url;
    if (!thumbUrl) continue;

    const title = page.title ?? '';
    const desc = extractDescription(info?.extmetadata);
    const combined = `${title} ${desc}`;

    if (isBlockedMedia(combined, thumbUrl)) continue;
    // 120m 지오서치 결과라도 이름 토큰 매칭이 확인된 경우 우선 채택
    if (!hasNameMatch(name, combined)) continue;

    return {
      url: thumbUrl,
      kind: 'photo',
      credit: extractCredit(info?.extmetadata) ?? 'Wikimedia Commons',
      pageUrl: info?.descriptionurl,
    };
  }
  return null;
}

/**
 * 좌표(lat, lng)를 z=16 OSM 타일과 박스(size px) 내 핀 중심 배경 위치로 변환한다.
 */
export function miniMapStyle(
  lat: number,
  lng: number,
  size = 48,
): {
  backgroundImage: string;
  backgroundSize: string;
  backgroundPosition: string;
} {
  const z = 16;
  const tileCount = Math.pow(2, z);
  const latRad = (lat * Math.PI) / 180;

  const xFloat = ((lng + 180) / 360) * tileCount;
  const yFloat =
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * tileCount;

  const xTile = Math.floor(xFloat);
  const yTile = Math.floor(yFloat);

  const tileSizePx = 256;
  const fracX = xFloat - xTile;
  const fracY = yFloat - yTile;

  // 타일 내 (fracX * 256, fracY * 256) 지점이 size/2 중앙에 오도록 음수 오프셋 계산
  const offsetX = Math.round(size / 2 - fracX * tileSizePx);
  const offsetY = Math.round(size / 2 - fracY * tileSizePx);

  return {
    backgroundImage: `url("https://tile.openstreetmap.org/${z}/${xTile}/${yTile}.png")`,
    backgroundSize: `${tileSizePx}px ${tileSizePx}px`,
    backgroundPosition: `${offsetX}px ${offsetY}px`,
  };
}

export async function findPlacePhoto(input: FindPlacePhotoInput): Promise<PlacePhoto | null> {
  const cacheKey = buildCacheKey(input);
  const cached = readCache(cacheKey);
  if (cached !== undefined) {
    return cached;
  }

  return runWithConcurrency(async () => {
    const rechecked = readCache(cacheKey);
    if (rechecked !== undefined) return rechecked;

    const { name, lat, lng, wikidataId, signal } = input;
    let found: PlacePhoto | null = null;

    if (wikidataId) {
      found = await lookupWikidataP18(wikidataId, signal);
    }

    if (!found && isValidCoord(lat, lng)) {
      found = await lookupCommonsGeosearch(name, lat, lng, signal);
    }

    if (!found) {
      found = await lookupWikipediaPageImage('ko', name, signal);
    }

    if (!found) {
      found = await lookupWikipediaPageImage('en', name, signal);
    }

    if (signal?.aborted) {
      throw signal.reason ?? new DOMException('Aborted', 'AbortError');
    }

    writeCache(cacheKey, found);
    return found;
  }, input.signal);
}
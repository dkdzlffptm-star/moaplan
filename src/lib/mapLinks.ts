import { isKoreaPoint } from './mapScope';
import { getLang } from './i18n';

/**
 * 지도 앱(네이버지도 · 카카오맵 · 구글맵) 열기 링크와 공유 링크 파싱.
 *
 * - `mapAppUrl()` : 장소명·좌표로 각 지도 앱의 '찾기' 주소를 만든다.
 *   (모바일에서는 앱의 유니버설 링크로 이어져 지도 앱이 바로 열린다.)
 * - `parseMapLinkClient()` : 서버(Edge Function `parse-map-link`) 없이도
 *   긴 주소에 이미 들어 있는 값(장소명·좌표)과, 공유할 때 함께 복사되는
 *   글의 장소명·주소 줄을 읽는다. 단축 링크(naver.me·kko.to·maps.app.goo.gl)는
 *   서버가 리다이렉트를 따라가야 알 수 있으므로 여기서는 '모르는 링크'로 남긴다.
 */

export type MapApp = 'naver' | 'kakao' | 'google';

export type MapLinkProvider = MapApp | 'unknown';

export interface MapTarget {
  title?: string;
  address?: string;
  lat?: number | null;
  lng?: number | null;
}

export interface MapLinkInfo {
  ok: boolean;
  provider: MapLinkProvider;
  name: string;
  address: string;
  lat: number | null;
  lng: number | null;
  place_id: string;
  resolved_url: string;
  /** 값이 어디서 채워졌는지 (url·redirect·og·text·geocode) */
  filled?: Record<string, string>;
  message?: string;
}

export const MAP_APP_META: Record<MapApp, { label: string; short: string; labelEn: string; shortEn: string; color: string; icon: string }> = {
  naver: { label: '네이버지도', short: '네이버', labelEn: 'Naver Map', shortEn: 'Naver', color: '#03C75A', icon: 'N' },
  kakao: { label: '카카오맵', short: '카카오', labelEn: 'Kakao Map', shortEn: 'Kakao', color: '#FEE500', icon: 'K' },
  google: { label: '구글맵', short: '구글', labelEn: 'Google Maps', shortEn: 'Google', color: '#3186FF', icon: 'G' },
};

/** 지도 앱 이름을 화면 언어로 — 앱 이름은 브랜드라 영문 표기는 그대로 쓴다. */
export function mapAppText(app: MapApp): { label: string; short: string } {
  const meta = MAP_APP_META[app];
  return getLang() === 'en' ? { label: meta.labelEn, short: meta.shortEn } : { label: meta.label, short: meta.short };
}

export const MAP_APPS: MapApp[] = ['naver', 'kakao', 'google'];

function hasCoords(target: MapTarget): target is MapTarget & { lat: number; lng: number } {
  return typeof target.lat === 'number' && typeof target.lng === 'number';
}

/**
 * 지도 앱 주소의 **경로 칸**에 넣을 장소명 (v23.16).
 *
 * 카카오맵·네이버지도는 주소 경로를 쉼표로 나눠 읽는다. 그래서 이름에 쉼표가 들어가면
 * (`스타벅스, 강남점`) 그 뒤 값이 밀려 **도착지가 통째로 사라지고**, 슬래시(`/`)가 들어가면
 * 아예 404 페이지로 떨어진다(2026-12-11 실브라우저 확인). 이름은 좌표를 보태는 설명일 뿐이므로
 * 좌표·이름을 URL에 실을 때는 쉼표·슬래시를 공백으로 바꾼다.
 */
export function mapPlaceName(raw: string | undefined | null, fallback = '모아플랜 장소'): string {
  const cleaned = String(raw ?? '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[,/\\]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
  return cleaned || fallback;
}

/** 좌표를 URL 경로에 넣을 때 쓰는 값 — 숫자가 아니면 빈 문자열. */
function coordText(value: number | null | undefined): string {
  return typeof value === 'number' && Number.isFinite(value) ? String(value) : '';
}

/**
 * 지도 앱에서 이 장소를 여는 주소. 좌표가 있으면 핀으로, 없으면 이름·주소 검색으로 연다.
 *
 * 2026-12-11 실브라우저 확인으로 고친 것:
 *  - 네이버 `?c=lng,lat,17,…` 은 첫 값을 **확대 수준**으로 읽어 지도 중심을 잃었다(검색 결과는 그대로).
 *    이름·주소로 찾을 때는 검색 주소만 쓰고, 좌표만 있으면 좌표를 검색어로 넘긴다(Naver 가 주소로 바꿔 준다).
 *  - 카카오는 이름의 쉼표에서 도착지가 사라지고 슬래시에서 404 가 났다 — `mapPlaceName()` 으로 다듬는다.
 */
export function mapAppUrl(app: MapApp, target: MapTarget): string {
  const query = [target.title?.trim(), target.address?.trim()].filter(Boolean).join(' ');
  const q = encodeURIComponent(query);
  const coordsQuery = hasCoords(target)
    ? encodeURIComponent(`${coordText(target.lat)},${coordText(target.lng)}`)
    : '';

  if (app === 'naver') {
    if (query) return `https://map.naver.com/p/search/${q}`;
    if (coordsQuery) return `https://map.naver.com/p/search/${coordsQuery}`;
    return 'https://map.naver.com/p';
  }

  if (app === 'kakao') {
    if (hasCoords(target)) {
      const name = encodeURIComponent(mapPlaceName(target.title));
      return `https://map.kakao.com/link/map/${name},${coordText(target.lat)},${coordText(target.lng)}`;
    }
    return `https://map.kakao.com/link/search/${q}`;
  }

  if (hasCoords(target) && !query) {
    return `https://www.google.com/maps/search/?api=1&query=${coordText(target.lat)},${coordText(target.lng)}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${q || coordsQuery}`;
}

/**
 * 장소 A에서 장소 B로 가는 '바로 길찾기' 주소.
 *
 * - 두 지점이 모두 대한민국 안이면 카카오맵 길찾기(`link/to`)를 쓴다. 이 주소는
 *   **현재 위치 → 도착지** 경로를 바로 열어 주므로, 여행자가 직전 장소에 서서
 *   다음 장소로 출발하는 순간에 가장 맞는다(국내 대중교통·도보 안내가 정확).
 * - 그 밖(해외·혼합)은 구글맵 경로를 쓴다. 출발·도착 좌표를 함께 넘겨 두 장소 사이
 *   경로를 바로 보여 주고, 가까우면 도보·멀면 대중교통을 기본으로 둔다.
 */
export function directionsUrl(
  from: MapTarget,
  to: MapTarget,
  opts: { km?: number; app?: MapApp } = {},
): string {
  const km = opts.km ?? null;
  const walk = km !== null && km < 1.5;
  const domestic = hasCoords(from) && hasCoords(to) && isKoreaPoint(from) && isKoreaPoint(to);
  const app: MapApp = opts.app ?? (domestic ? 'kakao' : 'google');

  if (app === 'kakao') {
    // 두 지점이 모두 실제 좌표일 때만 카카오 길찾기 — 이름만 넘기면 출발지가 비어 경로가 안 뜬다.
    if (domestic) {
      const mode = walk ? 'walk' : 'traffic';
      const fromName = encodeURIComponent(mapPlaceName(from.title, '출발지'));
      const toName = encodeURIComponent(mapPlaceName(to.title, '도착지'));
      return `https://map.kakao.com/link/by/${mode}/${fromName},${coordText(from.lat)},${coordText(from.lng)}/${toName},${coordText(to.lat)},${coordText(to.lng)}`;
    }
    if (hasCoords(to)) {
      const name = encodeURIComponent(mapPlaceName(to.title));
      return `https://map.kakao.com/link/to/${name},${coordText(to.lat)},${coordText(to.lng)}`;
    }
    return `https://map.kakao.com/link/search/${encodeURIComponent([to.title, to.address].filter(Boolean).join(' '))}`;
  }

  return googleDirUrl(from, to, walk);
}

/**
 * 구글맵 길찾기 주소.
 *
 * 좌표만 넘기면 구글맵이 도착지를 **플러스코드**(`8Q98HXHG+RRV`)로만 보여 줘서 어떤 장소인지
 * 알 수 없다(2026-12-11 확인). 이름이 있으면 `이름 주소`를 넘겨 장소 이름까지 뜨게 하고,
 * 이름이 없을 때만 좌표를 쓴다.
 */
function googleDirUrl(from: MapTarget | undefined, to: MapTarget, walk: boolean): string {
  const params = new URLSearchParams({ api: '1' });
  const nameQuery = [to.title?.trim(), to.address?.trim()].filter(Boolean).join(' ');
  if (from && hasCoords(from)) params.set('origin', `${coordText(from.lat)},${coordText(from.lng)}`);
  else if (from?.title?.trim()) params.set('origin', from.title.trim());
  if (nameQuery) params.set('destination', nameQuery);
  else if (hasCoords(to)) params.set('destination', `${coordText(to.lat)},${coordText(to.lng)}`);
  params.set('travelmode', walk ? 'walking' : 'transit');
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

/**
 * v23.63 ⑤ — 폴백(기본 지도)에서 **이 동선 전체**를 구글맵 앱으로 한 번에 넘기는 주소.
 *
 * 지도 카드의 `구글맵 앱에서 이 동선 보기` 링크가 쓴다. API 키가 필요 없는 공개 길찾기 주소라
 * 무료 범위에서 쓸 수 있고, 좌표가 있는 장소만 순서대로 넘긴다(구글맵은 최대 9개 경유지).
 * 장소가 하나뿐이면 도착지만, 둘 이상이면 첫 장소를 출발지로, 마지막을 도착지로, 나머지를
 * 경유지로 넘겨 앱에서 Day 순서 그대로 길안내가 열린다. 좌표가 하나도 없으면 null.
 */
export function googleRouteUrl(points: MapTarget[]): string | null {
  const located = points.filter(hasCoords);
  if (located.length === 0) return null;
  const params = new URLSearchParams({ api: '1' });
  const at = (t: MapTarget & { lat: number; lng: number }) => `${coordText(t.lat)},${coordText(t.lng)}`;
  /* v23.125 ④ — 출발지·도착지 칸은 장소명·주소가 있으면 **글자로 미리 채운다**.
     좌표만 넘기면 구글맵이 플러스코드로만 보여 어떤 곳인지 알 수 없다(googleDirUrl 과 같은 규칙).
     경유지(waypoints)는 구글맵이 좌표로 받으므로 그대로 좌표를 넘긴다. */
  const placeText = (t: MapTarget) => {
    const text = [t.title?.trim(), t.address?.trim()].filter(Boolean).join(' ');
    return text.length >= 2 ? text : '';
  };
  const last = located[located.length - 1];
  params.set('destination', placeText(last) || at(last));
  if (located.length > 1) {
    const first = located[0];
    params.set('origin', placeText(first) || at(first));
  }
  /* v23.176 ① — 구글맵 길찾기 URL 한도는 출발·도착 + 경유지 9개 = 최대 11곳이다.
     v23.175 까지 slice(1, min(n-1, 9)) 이라 경유지가 8개(최대 10곳)까지만 실려
     좌표 11곳부터는 가운데 한 곳이 조용히 빠졌다 — 경유지 9개(최대 11곳)로 바로잡는다.
     slice 의 끝 인덱스는 제외이므로 9개를 담으려면 `1 + GOOGLE_ROUTE_MAX_WAYPOINTS`(=10)다. */
  const waypoints = located.slice(1, Math.min(located.length - 1, GOOGLE_ROUTE_MAX_WAYPOINTS + 1));
  if (waypoints.length) params.set('waypoints', waypoints.map(at).join('|'));
  params.set('travelmode', 'transit');
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

/**
 * v23.176 ① — 구글맵 길찾기 URL 한도: 출발 1 + 경유지 9 + 도착 1 = 11곳.
 * 좌표가 있는 장소가 이보다 많으면 구글맵 링크에는 앞 11곳만 연결된다(나머지는 구간 칩으로).
 */
export const GOOGLE_ROUTE_MAX_PLACES = 11;
/** 구글맵이 받는 경유지(waypoints) 최대 개수 — 출발·도착을 뺀 가운데 장소. */
export const GOOGLE_ROUTE_MAX_WAYPOINTS = GOOGLE_ROUTE_MAX_PLACES - 2;

/**
 * v23.176 ① — `googleRouteUrl()` 이 실제로 몇 곳을 담고 몇 곳을 건너뛰는지.
 * `waypoints` 는 출발·도착을 뺀 경유지 개수다(n=1·2 → 0, n=11 → 9, n=12 → 9 · 누락 1).
 * v23.178 ④ — 구글맵 링크에서 **실제로 빠지는 핀 번호**(omittedNumbers)를 같이 돌려준다.
 * 출발(첫 곳)·도착(마지막 곳)은 늘 들어가고, 가운데 경유지 자리가 모자랄 때 12번째 이후 좌표
 * (인덱스 9..n-2 → 경유지 10번째 자리부터)가 빠진다. 예: 12곳이면 11번, 20곳이면 11~19번.
 * numbers 를 주면 그 번호(핀 번호)로, 안 주면 좌표 있는 순서(1..n)로 매긴다.
 */
export function googleRouteCoverage(points: MapTarget[], numbers?: number[]): {
  total: number;
  included: number;
  waypoints: number;
  omitted: number;
  omittedNumbers: number[];
} {
  const locatedIdx = points.map((p, i) => (hasCoords(p) ? i : -1)).filter((i) => i >= 0);
  const total = locatedIdx.length;
  const included = Math.min(total, GOOGLE_ROUTE_MAX_PLACES);
  const waypoints = total <= 2 ? 0 : Math.max(0, Math.min(total - 2, GOOGLE_ROUTE_MAX_WAYPOINTS));
  const useNumbers = Boolean(numbers && numbers.length === points.length);
  const pinNo = (locatedPos: number) => (useNumbers ? numbers![locatedIdx[locatedPos]] : locatedPos + 1);
  const omittedNumbers =
    total > GOOGLE_ROUTE_MAX_PLACES
      ? locatedIdx.slice(GOOGLE_ROUTE_MAX_WAYPOINTS + 1, total - 1).map((_, k) => pinNo(GOOGLE_ROUTE_MAX_WAYPOINTS + 1 + k))
      : [];
  return { total, included, waypoints, omitted: Math.max(0, total - GOOGLE_ROUTE_MAX_PLACES), omittedNumbers };
}

/**
 * 지도 앱 하나로 '지금 있는 곳 → 이 장소' 길 안내를 바로 여는 주소.
 *
 * 타임라인 카드의 `길 찾기` 버튼이 쓴다.
 * - 카카오맵: `link/to` — 현재 위치에서 출발하는 길찾기가 바로 열린다.
 * - 네이버지도: `/p/directions/-/x,y,이름` — 도착지만 넘기면 출발지는 현재 위치가 된다.
 * - 구글맵: `dir/?api=1&destination=…` — 출발지를 비우면 현재 위치에서 안내한다.
 * 장소 이름만 있고 좌표가 없으면 각 앱의 검색 결과로 연다(길찾기까지는 한 번 더 누른다).
 */
export function directionUrlForApp(app: MapApp, to: MapTarget, opts: { from?: MapTarget; km?: number } = {}): string {
  const from = opts.from && hasCoords(opts.from) ? opts.from : undefined;
  const walk = typeof opts.km === 'number' && opts.km < 1.5;
  const name = mapPlaceName(to.title);
  const query = [to.title?.trim(), to.address?.trim()].filter(Boolean).join(' ');
  const q = encodeURIComponent(query);

  if (app === 'kakao') {
    if (hasCoords(to)) {
      // 출발지를 알면 '출발지 → 도착지' 경로가 바로 계산되고, 모르면 도착지만(앱이 현재 위치를 채운다).
      if (from) {
        const mode = walk ? 'walk' : 'traffic';
        const fromName = encodeURIComponent(mapPlaceName(from.title, '현재위치'));
        return `https://map.kakao.com/link/by/${mode}/${fromName},${coordText(from.lat)},${coordText(from.lng)}/${encodeURIComponent(name)},${coordText(to.lat)},${coordText(to.lng)}`;
      }
      return `https://map.kakao.com/link/to/${encodeURIComponent(name)},${coordText(to.lat)},${coordText(to.lng)}`;
    }
    return `https://map.kakao.com/link/search/${q}`;
  }

  if (app === 'naver') {
    /** 네이버 길찾기 경로 칸은 `경도,위도,이름,,` 4칸 + `경유지` + `이동수단` 이어야 채워진다(v23.16). */
    const mode = walk ? 'walk' : 'transit';
    if (hasCoords(to)) {
      if (from) {
        const fromName = encodeURIComponent(mapPlaceName(from.title, '현재위치'));
        return `https://map.naver.com/p/directions/${coordText(from.lng)},${coordText(from.lat)},${fromName},,/${coordText(to.lng)},${coordText(to.lat)},${encodeURIComponent(name)},,/-/${mode}`;
      }
      return `https://map.naver.com/p/directions/-/${coordText(to.lng)},${coordText(to.lat)},${encodeURIComponent(name)},,/-/${mode}`;
    }
    return `https://map.naver.com/p/search/${q}`;
  }

  return googleDirUrl(from ?? ((opts.from?.title?.trim().length ?? 0) >= 2 ? opts.from : undefined), to, walk);
}

/** 장소 카드에 길 찾기를 붙일 수 있는가 — 이름이 있으면 검색으로라도 안내할 수 있다. */
export function canFindDirections(target: MapTarget): boolean {
  return Boolean(target.title?.trim() || target.address?.trim() || hasCoords(target));
}

/** 붙여넣은 글에서 첫 링크와 나머지 줄(장소명·주소 후보)을 나눈다. */
export function splitPastedText(input: string): { url: string; lines: string[] } {
  const text = String(input ?? '').trim();
  const match = text.match(/https?:\/\/[^\s<>"']+/i);
  const url = match ? match[0].replace(/[),.]+$/, '') : '';
  const rest = url ? text.replace(url, ' ') : text;
  const lines = rest
    .split(/\r?\n/)
    .map((line) => line.trim())
    .map((line) => line.replace(/^\[[^\]]{1,12}\]\s*/, '').trim())
    .filter((line) => line.length > 0)
    .filter((line) => !/^(https?:)?\/\//.test(line))
    .filter((line) => !/(공유|복사|지도|카카오맵|네이버지도|구글 ?지도)$/.test(line) || line.includes(' '));
  return { url, lines };
}

export function looksLikeAddress(line: string): boolean {
  if (line.length < 4) return false;
  if (/[0-9]/.test(line) && /(로|길|동|읍|면|구|시|군|층|번지|road|street|st\.|ave)/i.test(line)) return true;
  if (/(시|도)\s+\S+(시|군|구)/.test(line)) return true;
  return false;
}

function pickTextHints(lines: string[]): { name: string; address: string } {
  let name = '';
  let address = '';
  for (const line of lines) {
    const addressish = looksLikeAddress(line);
    if (addressish && !address) {
      address = line;
      continue;
    }
    if (!addressish && !name && line.length <= 60) name = line;
  }
  if (!name && address) {
    const first = lines.find((line) => line !== address);
    if (first) name = first;
  }
  return { name, address };
}

export function providerOfUrl(url: string): MapLinkProvider {
  let host = '';
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return 'unknown';
  }
  if (host === 'naver.me' || host.endsWith('naver.com')) return 'naver';
  if (host === 'kko.to' || host.endsWith('kakao.com')) return 'kakao';
  if (host === 'maps.app.goo.gl' || host === 'goo.gl' || /(^|\.)google\.[a-z]{2,3}(\.[a-z]{2})?$/.test(host)) {
    return 'google';
  }
  return 'unknown';
}

function decode(value: string): string {
  try {
    return decodeURIComponent(value.replace(/\+/g, ' ')).trim();
  } catch {
    return value;
  }
}

function coordsIn(url: string): { lat: number | null; lng: number | null } {
  const d3 = url.match(/!3d(-?\d+\.\d+)/);
  const d4 = url.match(/!4d(-?\d+\.\d+)/);
  if (d3 && d4) return { lat: Number(d3[1]), lng: Number(d4[1]) };
  const naverLat = url.match(/[?&]lat=(-?\d+(?:\.\d+)?)/);
  const naverLng = url.match(/[?&]lng=(-?\d+(?:\.\d+)?)/);
  if (naverLat && naverLng) return { lat: Number(naverLat[1]), lng: Number(naverLng[1]) };
  // 네이버 지도 화면: ?c=lng,lat,17 또는 @lat,lng,17z
  const c = url.match(/[?&]c=(-?\d+\.\d+),\s*(-?\d+\.\d+)/);
  if (c) return { lat: Number(c[2]), lng: Number(c[1]) };
  const at = url.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (at) return { lat: Number(at[1]), lng: Number(at[2]) };
  const kakao = decode(url).match(/link\/(?:map|to)\/[^,]+,\s*(-?\d+\.\d+),\s*(-?\d+\.\d+)/);
  if (kakao) return { lat: Number(kakao[1]), lng: Number(kakao[2]) };
  const q = decode(url).match(/[?&](?:q|query)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/);
  if (q) return { lat: Number(q[1]), lng: Number(q[2]) };
  return { lat: null, lng: null };
}

function nameInUrl(url: string, provider: MapLinkProvider): string {
  if (provider === 'google') {
    const place = url.match(/\/maps\/place\/([^/@?]+)/);
    if (place?.[1]) return decode(place[1]);
    const q = url.match(/[?&](?:q|query)=([^&]+)/);
    if (q?.[1]) {
      const value = decode(q[1]);
      if (!/^-?\d+\.\d+,\s*-?\d+\.\d+$/.test(value)) return value;
    }
  }
  if (provider === 'kakao') {
    const link = url.match(/link\/(?:map|to)\/([^,]+),/);
    if (link?.[1]) return decode(link[1]);
    const search = url.match(/link\/search\/([^?]+)/);
    if (search?.[1]) return decode(search[1]);
  }
  if (provider === 'naver') {
    const search = url.match(/\/p\/search\/([^/?]+)/) ?? url.match(/[?&]query=([^&]+)/);
    if (search?.[1]) {
      const value = decode(search[1]);
      if (!/^-?\d+\.\d+,\s*-?\d+\.\d+$/.test(value)) return value;
    }
  }
  return '';
}

/** 단축 링크 여부 — 서버(Edge Function)가 리다이렉트를 따라가야만 풀 수 있다. */
export function isShortMapLink(url: string): boolean {
  const host = (() => {
    try {
      return new URL(url).hostname.toLowerCase();
    } catch {
      return '';
    }
  })();
  return host === 'naver.me' || host === 'kko.to' || host === 'maps.app.goo.gl' || host === 'goo.gl';
}

/** 서버 없이 붙여넣은 글에서 바로 읽을 수 있는 만큼만 채운다. */
export function parseMapLinkClient(input: string): MapLinkInfo {
  const { url, lines } = splitPastedText(input);
  const hints = pickTextHints(lines);
  const provider = url ? providerOfUrl(url) : 'unknown';
  const coords = url ? coordsIn(url) : { lat: null, lng: null };
  const name = nameInUrl(url, provider) || hints.name;
  const address = hints.address;
  const ok = Boolean(name || address || coords.lat !== null);
  return {
    ok,
    provider,
    name,
    address,
    lat: coords.lat,
    lng: coords.lng,
    place_id: '',
    resolved_url: url,
    filled: {
      name: nameInUrl(url, provider) ? 'url' : hints.name ? 'text' : '',
      address: hints.address ? 'text' : '',
      coords: coords.lat !== null ? 'url' : '',
    },
    message: !url
      ? undefined
      : ok
        ? undefined
        : isShortMapLink(url)
          ? 'short_link_needs_server'
          : 'no_data',
  };
}

/**
 * v23.145 ④ — 해외(OSM 기반) 장소의 무료 원본 지도 링크(좌표 핀 · 지도 확대 17).
 * 장소 상세 시트(place-detail-osm-source) · 타임라인 카드 출처 줄(OSM 글자) · 장소 시트 출처 줄이 같은 주소를 쓴다.
 * 구글맵/카카오 등 유료 키 없이도 평점·영업시간을 포함한 원본을 열 수 있는 무료 출처다.
 */
export function osmSourceUrl(lat: number, lng: number): string {
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}`;
}

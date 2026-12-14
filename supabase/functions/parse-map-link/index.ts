// =====================================================================
// 모아플랜 · 지도 공유 링크 파싱 Edge Function
// 배포: (Management API 또는) supabase functions deploy parse-map-link --no-verify-jwt
//
// 네이버지도 · 카카오맵 · 구글맵 앱에서 '공유 → 링크 복사' 한 주소를 받아
// 장소명 · 주소 · 좌표를 돌려준다.
//
//  - 단축 링크(naver.me, kko.to, maps.app.goo.gl)는 리다이렉트 체인을 따라가며
//    최종 주소에 들어 있는 pinId·itemId·좌표·장소명을 읽는다.
//  - 카카오맵은 place.map.kakao.com/{id} 의 OG 메타(장소명·주소)와
//    정적 지도 OG 이미지 주소의 좌표(m=lng,lat)를 쓴다.
//  - 공유 텍스트에 함께 복사되는 장소명·주소 줄도 읽는다.
//    (예: "[카카오맵] 롸카두들 압구정점\n서울 강남구 ... 1층\nhttp://kko.to/...")
//  - 위 값이 비면 Nominatim 역지오코딩/검색으로 주소·좌표를 보완한다.
//
// 보안: 허용한 지도 서비스 호스트만 호출한다(SSRF 방지). 응답 크기·시간 제한.
// =====================================================================

/**
 * CORS — 앱이 배포된 오리진에서만 브라우저가 응답을 읽을 수 있다.
 * (비브라우저 클라이언트는 Origin 을 보내지 않으므로 이 설정과 무관하다. 남용은 아래 레이트리밋이 막는다.)
 * 2026-12-14: Vercel 무료 호스팅(moaplan-app.vercel.app)을 병행 서비스하면서 허용 오리진을 목록으로 관리한다.
 *   GitHub Pages(github.io) 오리진은 그대로 유지한다.
 */
const DEFAULT_CORS_ORIGIN = 'https://dkdzlffptm-star.github.io';
const ALLOWED_CORS_ORIGINS = new Set([
  DEFAULT_CORS_ORIGIN,
  'https://moaplan-app.vercel.app',
  'http://localhost:5173',
  'http://localhost:4173',
]);

/** 요청 Origin 이 허용 목록에 있으면 그대로, 아니면 기본(github.io) 오리진을 돌려준다. */
function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') ?? '';
  return {
    'Access-Control-Allow-Origin': ALLOWED_CORS_ORIGINS.has(origin) ? origin : DEFAULT_CORS_ORIGIN,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

// ── 남용 방어: IP + 함수 버킷 기준 레이트리밋 (Postgres RPC) ──────────────
// 공개 함수(verify_jwt=false)라 누구나 호출할 수 있으므로, 한 사람이 Gemini·공공데이터
// 한도를 통째로 태워 다른 사용자가 못 쓰게 만드는 일을 막는다.
const RL_URL = Deno.env.get('SUPABASE_URL') ?? '';
const RL_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

async function bumpRate(key: string, windowSec: number, limit: number): Promise<boolean> {
  if (!RL_URL || !RL_KEY) return true; // 시크릿이 없으면 기능을 막지 않는다(가용성 우선).
  try {
    const res = await fetch(`${RL_URL}/rest/v1/rpc/bump_rate_limit`, {
      method: 'POST',
      headers: { apikey: RL_KEY, Authorization: `Bearer ${RL_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_bucket: 'parse-map-link', p_subject: key, p_window_seconds: windowSec, p_limit: limit }),
    });
    if (!res.ok) return true;
    return (await res.json()) !== false;
  } catch {
    return true;
  }
}

/** 같은 IP 의 분당·시간당 호출 수를 함께 본다. */
async function rateLimited(req: Request): Promise<boolean> {
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'unknown';
  if (!(await bumpRate(`${ip}:m`, 60, 15))) return true;
  if (!(await bumpRate(`${ip}:h`, 3600, 150))) return true;
  return false;
}

/** 지도 서비스 호스트만 허용한다. */
const ALLOWED_HOSTS: RegExp[] = [
  /^naver\.me$/,
  /^(m\.|www\.)?map\.naver\.com$/,
  /^(m\.|www\.)?place\.naver\.com$/,
  /^kko\.to$/,
  /^map\.kakao\.com$/,
  /^place\.map\.kakao\.com$/,
  /^maps\.app\.goo\.gl$/,
  /^goo\.gl$/,
  /^(www\.|maps\.)?google\.[a-z]{2,3}(\.[a-z]{2})?$/,
];

const BROWSER_HEADERS: Record<string, string> = {
  // 카카오맵 게이트웨이는 브라우저가 아닌 요청을 403(Restricted User Agent)으로 막는다.
  'user-agent':
    'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
  'accept-language': 'ko-KR,ko;q=0.9,en;q=0.8',
  'sec-ch-ua': '"Chromium";v="131", "Not_A Brand";v="24"',
  'sec-ch-ua-mobile': '?1',
  'sec-ch-ua-platform': '"Android"',
};

type Provider = 'naver' | 'kakao' | 'google' | 'osm' | 'unknown';

interface Parsed {
  ok: boolean;
  provider: Provider;
  name: string;
  address: string;
  lat: number | null;
  lng: number | null;
  place_id: string;
  resolved_url: string;
  /** 값이 각 단계에서 채워졌는지(디버깅·안내 문구용) */
  filled: { name: string; address: string; coords: string };
  note: string;
  message?: string;
}

function json(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), 'Content-Type': 'application/json; charset=utf-8' },
  });
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return '';
  }
}

function allowed(url: string): boolean {
  const host = hostOf(url);
  if (!host) return false;
  return ALLOWED_HOSTS.some((re) => re.test(host));
}

function providerOf(url: string): Provider {
  const host = hostOf(url);
  const full = url.toLowerCase();
  if (host === 'naver.me' || host.endsWith('naver.com')) return 'naver';
  if (host === 'kko.to' || host.endsWith('kakao.com')) return 'kakao';
  if (host === 'maps.app.goo.gl' || host === 'goo.gl' || /(^|\.)google\.[a-z]{2,3}(\.[a-z]{2})?$/.test(host)) return 'google';
  if (full.includes('openstreetmap')) return 'osm';
  return 'unknown';
}

/** 붙여넣은 글에서 첫 URL 과 나머지 줄(장소명·주소 후보)을 뽑는다. */
export function splitPastedText(input: string): { url: string; lines: string[] } {
  const text = String(input ?? '').trim();
  const match = text.match(/https?:\/\/[^\s<>"']+/i);
  const url = match ? match[0].replace(/[),.]+$/, '') : '';
  let rest = text;
  if (url) rest = text.replace(url, ' ');
  const lines = rest
    .split(/\r?\n/)
    .map((line) => line.trim())
    // [카카오맵] · [네이버지도] 같은 서비스 태그, '네이버지도 공유 복사' 같은 안내문은 뺀다.
    .map((line) => line.replace(/^\[[^\]]{1,12}\]\s*/, '').trim())
    .filter((line) => line.length > 0)
    .filter((line) => !/^(https?:)?\/\//.test(line))
    .filter((line) => !/(공유|복사|지도|카카오맵|네이버지도|구글 ?지도)$/.test(line) || line.includes(' '));
  return { url, lines };
}

function looksLikeAddress(line: string): boolean {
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
  // 주소만 있고 이름이 없으면 첫 줄이 사실상 이름일 수 있다.
  if (!name && address) {
    const first = lines.find((line) => line !== address);
    if (first) name = first;
  }
  return { name, address };
}

function coordsIn(url: string): { lat: number | null; lng: number | null } {
  const decode = (value: string) => {
    try {
      return decodeURIComponent(value.replace(/\+/g, ' '));
    } catch {
      return value;
    }
  };
  // 네이버: ?lat=37.5&lng=127.0 / c=127.0,37.5,15
  const naverLat = url.match(/[?&]lat=(-?\d+(?:\.\d+)?)/);
  const naverLng = url.match(/[?&]lng=(-?\d+(?:\.\d+)?)/);
  if (naverLat && naverLng) {
    return { lat: Number(naverLat[1]), lng: Number(naverLng[1]) };
  }
  // 구글: /data=...!3d37.5!4d127.0 (장소의 정확한 좌표) — 지도 화면 중심(@)보다 이 값을 먼저 쓴다.
  const d3 = url.match(/!3d(-?\d+\.\d+)/);
  const d4 = url.match(/!4d(-?\d+\.\d+)/);
  if (d3 && d4) return { lat: Number(d3[1]), lng: Number(d4[1]) };
  // 네이버 지도 화면·구글 지도 중심: @37.5,127.0,15z
  const at = url.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (at) return { lat: Number(at[1]), lng: Number(at[2]) };
  // 카카오 link/map/{name},{lat},{lng}
  const kakao = decode(url).match(/link\/(?:map|to)\/[^,]+,\s*(-?\d+\.\d+),\s*(-?\d+\.\d+)/);
  if (kakao) return { lat: Number(kakao[1]), lng: Number(kakao[2]) };
  // ?q=37.5,127.0 또는 query=37.5,127.0
  const q = decode(url).match(/[?&](?:q|query)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/);
  if (q) return { lat: Number(q[1]), lng: Number(q[2]) };
  return { lat: null, lng: null };
}

function nameFromKakaoUrl(url: string): string {
  const m = url.match(/link\/(?:map|to)\/([^,]+),\s*-?\d+\.\d+,\s*-?\d+\.\d+/);
  if (m?.[1]) {
    try {
      return decodeURIComponent(m[1].replace(/\+/g, ' ')).trim();
    } catch {
      return m[1];
    }
  }
  const search = url.match(/link\/search\/([^?]+)/);
  if (search?.[1]) {
    try {
      return decodeURIComponent(search[1].replace(/\+/g, ' ')).trim();
    } catch {
      return search[1];
    }
  }
  return '';
}

function nameFromNaverUrl(url: string): string {
  const search = url.match(/\/p\/search\/([^/?]+)/) ?? url.match(/[?&]query=([^&]+)/);
  if (search?.[1]) {
    try {
      const name = decodeURIComponent(search[1].replace(/\+/g, ' ')).trim();
      if (name && !/^-?\d+(\.\d+)?,\s*-?\d+(\.\d+)?$/.test(name)) return name;
    } catch {
      /* ignore */
    }
  }
  return '';
}

function nameFromGoogleUrl(url: string): string {
  const place = url.match(/\/maps\/place\/([^/@?]+)/);
  if (place) {
    try {
      return decodeURIComponent(place[1].replace(/\+/g, ' ')).trim();
    } catch {
      return place[1];
    }
  }
  const q = url.match(/[?&](?:q|query)=([^&]+)/);
  if (q) {
    try {
      const value = decodeURIComponent(q[1].replace(/\+/g, ' ')).trim();
      if (!/^-?\d+\.\d+,\s*-?\d+\.\d+$/.test(value)) return value;
    } catch {
      /* ignore */
    }
  }
  return '';
}

function metaContent(html: string, key: string): string {
  const patterns = [
    new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]*content=["']([^"']*)["']`, 'i'),
    new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${key}["']`, 'i'),
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (m?.[1]) return m[1].trim();
  }
  return '';
}

async function readText(url: string, limitBytes = 400_000, timeoutMs = 7000): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      headers: BROWSER_HEADERS,
      signal: controller.signal,
    });
    if (!res.ok) return '';
    const text = await res.text();
    return text.slice(0, limitBytes);
  } catch {
    return '';
  } finally {
    clearTimeout(timer);
  }
}

/** 리다이렉트 체인의 주소들을 모은다. (단축 링크 안에 좌표·장소 ID가 들어 있다) */
async function followChain(start: string, maxHops = 6): Promise<{ urls: string[]; html: string }> {
  const urls: string[] = [start];
  let current = start;
  let html = '';
  for (let hop = 0; hop < maxHops; hop += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(current, {
        redirect: 'manual',
        headers: BROWSER_HEADERS,
        signal: controller.signal,
      });
      const next = res.headers.get('location');
      if (next && res.status >= 300 && res.status < 400) {
        const resolved = new URL(next, current).toString();
        if (!allowed(resolved)) break;
        urls.push(resolved);
        current = resolved;
        continue;
      }
      if (res.ok) {
        html = (await res.text()).slice(0, 400_000);
      }
      break;
    } catch {
      break;
    } finally {
      clearTimeout(timer);
    }
  }
  return { urls, html };
}

function composeAddress(a: Record<string, string>, displayName: string): string {
  if (!a || Object.keys(a).length === 0) return displayName;
  const street = [a.road ?? a.pedestrian ?? a.footway ?? a.path, a.house_number].filter(Boolean).join(' ').trim();
  const parts = [
    street,
    a.neighbourhood ?? a.suburb,
    a.city_district ?? a.borough ?? a.county,
    a.city ?? a.town ?? a.village ?? a.municipality,
    a.state,
  ]
    .map((part) => (part ?? '').trim())
    .filter(Boolean);
  const unique = parts.filter((part, idx) => parts.indexOf(part) === idx);
  return unique.length >= 2 ? unique.join(', ') : displayName;
}

async function geocodeOsm(query: string): Promise<{ lat: number; lng: number; address: string; name: string } | null> {
  if (!query.trim()) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const params = new URLSearchParams({
      q: query,
      format: 'jsonv2',
      limit: '1',
      'accept-language': 'ko,en',
      addressdetails: '1',
    });
    const res = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
      headers: {
        accept: 'application/json',
        // Nominatim 이용 정책: 앱을 식별할 수 있는 User-Agent
        'user-agent': 'MoaPlan/0.2 (https://dkdzlffptm-star.github.io/moaplan/)',
      },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const rows = (await res.json()) as {
      lat: string;
      lon: string;
      display_name?: string;
      name?: string;
      address?: Record<string, string>;
    }[];
    const row = rows?.[0];
    if (!row) return null;
    const lat = Number(row.lat);
    const lng = Number(row.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    return {
      lat,
      lng,
      address: composeAddress(row.address ?? {}, row.display_name ?? ''),
      name: row.name ?? '',
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** 좌표가 이미 있을 때 주소만 역지오코딩으로 채운다(가게 이름을 주소로 쓰지 않게 도로명으로 조합). */
async function reverseAddressOsm(lat: number, lng: number): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const params = new URLSearchParams({
      lat: String(lat),
      lon: String(lng),
      format: 'jsonv2',
      'accept-language': 'ko,en',
      zoom: '18',
      addressdetails: '1',
    });
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?${params.toString()}`, {
      headers: {
        accept: 'application/json',
        'user-agent': 'MoaPlan/0.2 (https://dkdzlffptm-star.github.io/moaplan/)',
      },
      signal: controller.signal,
    });
    if (!res.ok) return '';
    const row = (await res.json()) as { display_name?: string; address?: Record<string, string> };
    return composeAddress(row.address ?? {}, row.display_name ?? '');
  } catch {
    return '';
  } finally {
    clearTimeout(timer);
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (await rateLimited(req)) {
    return json(req, { error: '요청이 너무 많아요. 잠시 후 다시 시도해 주세요.', code: 'rate_limited' }, 429);
  }
  if (req.method !== 'POST') return json(req, { ok: false, error: 'method_not_allowed' }, 405);

  let payload: { url?: string; text?: string; query?: string } = {};
  try {
    payload = (await req.json()) as typeof payload;
  } catch {
    payload = {};
  }

  const raw = String(payload.url ?? payload.text ?? payload.query ?? '').trim();
  if (!raw) return json(req, { ok: false, error: 'empty_input', message: '붙여넣은 내용이 비어 있어요.' }, 400);

  const { url: extracted, lines } = splitPastedText(raw);
  const hints = pickTextHints(lines);
  const url = extracted || (/^https?:\/\//i.test(raw) ? raw : '');
  if (url && !allowed(url)) {
    return json(req, {
      ok: false,
      error: 'unsupported_host',
      message: '네이버지도 · 카카오맵 · 구글맵 공유 링크만 알아볼 수 있어요.',
    });
  }

  const result: Parsed = {
    ok: false,
    provider: url ? providerOf(url) : 'unknown',
    name: hints.name,
    address: hints.address,
    lat: null,
    lng: null,
    place_id: '',
    resolved_url: url,
    filled: {
      name: hints.name ? 'text' : '',
      address: hints.address ? 'text' : '',
      coords: '',
    },
    note: '',
  };

  // 1) URL 자체에 들어 있는 좌표·이름
  if (url) {
    const direct = coordsIn(url);
    if (direct.lat !== null && direct.lng !== null) {
      result.lat = direct.lat;
      result.lng = direct.lng;
      result.filled.coords = 'url';
    }
    if (!result.name) {
      const name =
        result.provider === 'google'
          ? nameFromGoogleUrl(url)
          : result.provider === 'kakao'
            ? nameFromKakaoUrl(url)
            : result.provider === 'naver'
              ? nameFromNaverUrl(url)
              : '';
      if (name) {
        result.name = name;
        result.filled.name = 'url';
      }
    }
  }

  // 2) 단축 링크 → 리다이렉트 체인
  let html = '';
  if (url && (!result.name || result.lat === null || result.provider === 'kakao')) {
    const chain = await followChain(url);
    html = chain.html;
    for (const hopUrl of chain.urls.slice(0)) {
      result.resolved_url = hopUrl;
      const coords = coordsIn(hopUrl);
      if (result.lat === null && coords.lat !== null && coords.lng !== null) {
        result.lat = coords.lat;
        result.lng = coords.lng;
        result.filled.coords = 'redirect';
      }
      // 네이버: appLink 의 title 파라미터가 곧 장소명
      const titleParam = hopUrl.match(/[?&]title=([^&]+)/);
      if (!result.name && titleParam) {
        try {
          const name = decodeURIComponent(titleParam[1].replace(/\+/g, ' ')).trim();
          if (name) {
            result.name = name;
            result.filled.name = 'redirect';
          }
        } catch {
          /* ignore */
        }
      }
      const pin = hopUrl.match(/[?&]pinId=(\d+)/) ?? hopUrl.match(/\/(?:place|entry\/place)\/(\d+)/);
      if (!result.place_id && pin) result.place_id = pin[1];
      const itemId = hopUrl.match(/[?&]itemId=(\d+)/);
      if (!result.place_id && itemId) result.place_id = itemId[1];
      if (!result.name && providerOf(hopUrl) === 'google') {
        const name = nameFromGoogleUrl(hopUrl);
        if (name) {
          result.name = name;
          result.filled.name = 'redirect';
        }
      }
    }
  }

  // 3) 카카오맵 장소 페이지(OG 메타 + 정적 지도 좌표)
  if (result.provider === 'kakao' && result.place_id && (!result.name || result.lat === null)) {
    const placeHtml = await readText(`https://place.map.kakao.com/${result.place_id}`);
    if (placeHtml) {
      html = html || placeHtml;
      const title = metaContent(placeHtml, 'og:title');
      if (!result.name && title) {
        result.name = title.replace(/\s*\|\s*카카오맵\s*$/, '').trim();
        result.filled.name = 'og';
      }
      const desc = metaContent(placeHtml, 'og:description');
      if (!result.address && desc && !/카카오맵/.test(desc)) {
        result.address = desc;
        result.filled.address = 'og';
      }
      const staticMap =
        metaContent(placeHtml, 'twitter:image') ||
        (placeHtml.match(/https?:\/\/staticmap\.kakao\.com\/staticmap\/og\?[^"'\\]+/) ?? [''])[0];
      const m =
        staticMap.match(/[?&]m=(-?\d+\.\d+)%2C(-?\d+\.\d+)/) ??
        staticMap.match(/[?&]m=(-?\d+\.\d+),(-?\d+\.\d+)/);
      if (result.lat === null && m) {
        result.lat = Number(m[2]);
        result.lng = Number(m[1]);
        result.filled.coords = 'og';
      }
    }
  }

  // 4) 남은 값은 OG 메타(일반 웹 문서)에서
  if (html && (!result.name || !result.address)) {
    const ogTitle = metaContent(html, 'og:title');
    if (!result.name && ogTitle && !/^(네이버지도|카카오맵|구글 ?지도)$/.test(ogTitle)) {
      result.name = ogTitle;
      result.filled.name = 'og';
    }
    const ogDesc = metaContent(html, 'og:description');
    if (!result.address && ogDesc && looksLikeAddress(ogDesc)) {
      result.address = ogDesc;
      result.filled.address = 'og';
    }
  }

  // 5) 이름·주소만 있으면 Nominatim 으로 좌표·주소 보완 (좌표가 있으면 역지오코딩으로 주소만)
  if (!result.address && result.lat !== null && result.lng !== null) {
    const address = await reverseAddressOsm(result.lat, result.lng);
    if (address) {
      result.address = address;
      result.filled.address = 'reverse';
    }
  }
  if ((result.lat === null || !result.address) && (result.name || result.address)) {
    const query = [result.name, result.address].filter(Boolean).join(' ');
    const geo = await geocodeOsm(query);
    if (geo) {
      if (result.lat === null) {
        result.lat = geo.lat;
        result.lng = geo.lng;
        result.filled.coords = 'geocode';
      }
      if (!result.address && geo.address) {
        result.address = geo.address;
        result.filled.address = 'geocode';
      }
      if (!result.name && geo.name) {
        result.name = geo.name;
        result.filled.name = 'geocode';
      }
    }
  }

  result.ok = Boolean(result.name || result.address || result.lat !== null);
  if (!result.ok) {
    result.note = 'no_data';
    result.message =
      '링크에서 장소 정보를 찾지 못했어요. 장소명을 직접 입력하고, 지도에서 위치를 찍어 주세요.';
  }

  return json(req, result);
});

/** Deno 타입 없이 컴파일되도록 최소 선언 (Vite/tsc 는 이 파일을 읽지 않는다) */
declare const Deno: { serve: (handler: (req: Request) => Response | Promise<Response>) => unknown };

// =====================================================================
// 모아플랜 · 장소 사진 확인 Edge Function (v20)
//
// 브라우저에서는 CORS 로 막히는 곳(카카오 장소 상세 API)과, 공식 홈페이지 HTML 의
// og:image 를 서버에서 대신 확인해 **그 장소의 진짜 사진 URL**만 돌려준다.
//   POST /functions/v1/resolve-place-photo
//   { placeUrl?: "http://place.map.kakao.com/245683601", kakaoId?: "245683601",
//     website?: "https://shop.example.com", name?: "가게 이름" }
//   → { ok, photo: {url, source, credit, pageUrl} | null, reason }
//
// 원칙
//  - 무료 소스만: 카카오 장소 상세(키 불필요) + 공식 홈페이지 메타태그.
//  - 사진이 아니면(로고·지도·아이콘·기본이미지) 돌려주지 않는다. 없으면 null.
//  - SSRF 방지: http/https·80/443 만, 사설/링크로컬/메타데이터 IP 차단,
//    HTML 300KB·이미지 확인 4초 제한, 리다이렉트 최종 주소도 다시 검사.
//  - 메모리 캐시 24시간(같은 검색을 반복해도 카카오를 계속 두드리지 않는다).
// 배포: supabase functions deploy resolve-place-photo --no-verify-jwt
// =====================================================================

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const MOBILE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const KAKAO_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const HTML_TIMEOUT_MS = 4000;
const MAX_HTML_BYTES = 320 * 1024;

export interface ResolvedPhoto {
  url: string;
  /** 크게 보기용(720px) — 없으면 url 그대로 */
  fullUrl?: string;
  source: 'kakao' | 'website' | 'none';
  credit?: string;
  pageUrl?: string;
}

interface CacheEntry {
  at: number;
  value: { photo: ResolvedPhoto | null; reason: string };
}
const cache = new Map<string, CacheEntry>();

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=86400',
    },
  });
}

/** 사진이 아닌 파일(로고·지도·아이콘 등)을 거른다. */
const BLOCKED_KEYWORDS = [
  'logo',
  'icon',
  'favicon',
  'sprite',
  'placeholder',
  'noimage',
  'no-image',
  'no_image',
  'default',
  'blank',
  'spacer',
  'pixel',
  'banner',
  'advert',
  'ad_',
  'promotion',
  'staticmap',
  'static-map',
  'map_',
  '_map',
  'map.png',
  'map.jpg',
  'locator',
  'emblem',
  'coat_of_arms',
  'og_default',
  'share_default',
  'thumbnail_default',
  'loading',
];

function isBlockedImageUrl(rawUrl: string, alt = ''): boolean {
  let hay = `${rawUrl} ${alt}`.toLowerCase();
  try {
    const u = new URL(rawUrl, 'https://x/');
    hay += ` ${u.pathname.toLowerCase()} ${u.search.toLowerCase()}`;
  } catch {
    return true;
  }
  if (/^data:|^blob:/.test(rawUrl)) return true;
  if (/\.svg(\?|$)/i.test(rawUrl)) return true;
  return BLOCKED_KEYWORDS.some((kw) => hay.includes(kw));
}

function httpsify(url: string): string {
  return url.replace(/^http:\/\//i, 'https://');
}

/** 카카오 CDN 원본(수 MB)을 그대로 쓰면 모바일 데이터가 낭비된다 — 리사이즈 썸네일로 바꾼다. */
function kakaoThumb(originalUrl: string, size: '320' | '720'): string {
  const normalized = httpsify(originalUrl);
  const bare = normalized.split('?')[0];
  const spec = size === '320' ? 'R320x320.q80' : 'R720x720.q80';
  return `https://t1.daumcdn.net/thumb/${spec}/?fname=${encodeURIComponent(bare)}`;
}

const PRIVATE_HOST_RE =
  /^(localhost|.*\.local|.*\.internal|metadata\.google\.internal|0\.0\.0\.0|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|\[?::1\]?$)/i;

function isSafePublicUrl(raw: string): URL | null {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
  if (u.port && u.port !== '80' && u.port !== '443') return null;
  if (PRIVATE_HOST_RE.test(u.hostname)) return null;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(u.hostname)) {
    const [a, b] = u.hostname.split('.').map(Number);
    if (a === 10 || a === 127 || a === 0 || (a === 192 && b === 168) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31)) {
      return null;
    }
  }
  return u;
}

async function fetchWithTimeout(url: string, init: RequestInit & { timeoutMs?: number } = {}): Promise<Response | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort('timeout'), init.timeoutMs ?? HTML_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal, redirect: 'follow' });
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function readHtmlCapped(res: Response): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) return '';
  const decoder = new TextDecoder('utf-8', { fatal: false });
  let text = '';
  let total = 0;
  try {
    while (total < MAX_HTML_BYTES) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      text += decoder.decode(value, { stream: true });
    }
  } catch {
    /* 중간에 끊겨도 읽은 데까지 쓴다 */
  } finally {
    void reader.cancel().catch(() => undefined);
  }
  return text;
}

function attr(tag: string, name: string): string {
  const re = new RegExp(`${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i');
  const m = tag.match(re);
  return (m?.[2] ?? m?.[3] ?? m?.[4] ?? '').trim();
}

/** HTML 에서 대표 이미지 후보를 뽑는다 — og:image > twitter:image > image_src > JSON-LD image. */
export function extractImageCandidates(html: string, baseUrl: string): Array<{ url: string; alt: string }> {
  const out: Array<{ url: string; alt: string }> = [];
  const push = (raw: string, alt = '') => {
    if (!raw) return;
    let abs = raw.trim();
    if (abs.startsWith('//')) abs = `https:${abs}`;
    try {
      abs = new URL(abs, baseUrl).toString();
    } catch {
      return;
    }
    if (!out.some((c) => c.url === abs)) out.push({ url: abs, alt });
  };

  const metaRe = /<meta\b[^>]*>/gi;
  const metaTags = html.match(metaRe) ?? [];
  const og: string[] = [];
  for (const tag of metaTags) {
    const prop = (attr(tag, 'property') || attr(tag, 'name')).toLowerCase();
    const content = attr(tag, 'content');
    if (!content) continue;
    if (prop === 'og:image' || prop === 'og:image:url' || prop === 'og:image:secure_url') og.push(content);
    else if (prop === 'twitter:image' || prop === 'twitter:image:src') push(content);
    else if (prop === 'image') push(content);
  }
  // og:image 는 순서를 지킨다(첫 번째가 대표).
  for (const url of og) push(url);

  const linkRe = /<link\b[^>]*>/gi;
  for (const tag of html.match(linkRe) ?? []) {
    if ((attr(tag, 'rel') || '').toLowerCase().includes('image_src')) push(attr(tag, 'href'));
  }

  // JSON-LD 의 "image": "..." 또는 ["..."] — 홈페이지가 og 를 안 넣은 경우가 많다.
  const ldRe = /<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = ldRe.exec(html)) !== null && out.length < 8) {
    const body = m[1] ?? '';
    const imgMatch = body.match(/"image"\s*:\s*(\[[^\]]*\]|"[^"]+"|\{[^}]*\})/i);
    if (!imgMatch) continue;
    const chunk = imgMatch[1];
    for (const u of chunk.match(/https?:\/\/[^"'\\\s,\]]+/gi) ?? []) push(u);
  }
  return out.slice(0, 10);
}

/** 이미지 URL 이 실제로 열리고, 작은 아이콘이 아닌지 확인한다. */
async function verifyImage(url: string): Promise<boolean> {
  const safe = isSafePublicUrl(url);
  if (!safe) return false;
  const res = await fetchWithTimeout(url, {
    method: 'GET',
    headers: { 'User-Agent': MOBILE_UA, Accept: 'image/*' },
    timeoutMs: 3500,
  });
  if (!res || !res.ok) return false;
  const type = (res.headers.get('content-type') ?? '').toLowerCase();
  const length = Number(res.headers.get('content-length') ?? '0');
  void res.body?.cancel().catch(() => undefined);
  if (!type.startsWith('image/')) return false;
  if (type.includes('svg')) return false;
  if (length > 0 && length < 8 * 1024) return false; // 로고·아이콘 크기
  return true;
}

function kakaoPlaceId(input: { kakaoId?: string; placeUrl?: string }): string {
  const direct = (input.kakaoId ?? '').trim();
  if (/^\d{4,}$/.test(direct)) return direct;
  const url = (input.placeUrl ?? '').trim();
  const m = url.match(/place\.map\.kakao\.com\/(?:m\/)?(\d{4,})/) || url.match(/[?&]id=(\d{4,})/);
  return m?.[1] ?? '';
}

function pickKakaoPhoto(panel: unknown, id: string): ResolvedPhoto | null {
  const root = panel as {
    summary?: { main_photo_url?: string; name?: string };
    photos?: { photos?: Array<{ url?: string; type?: string }> };
  };
  const candidates: Array<{ url: string; type: string }> = [];
  const main = root.summary?.main_photo_url;
  if (main) candidates.push({ url: main, type: 'MAIN' });

  // 카카오맵 리뷰 사진(KMAPREVIEW)이 실제 매장 사진일 확률이 높다. 블로그 사진은 그다음.
  const order: Record<string, number> = { MAIN: 0, KMAPREVIEW: 1, KMAPREVIEW_FOOD: 2, BLOG: 3 };
  for (const p of root.photos?.photos ?? []) {
    if (!p?.url) continue;
    candidates.push({ url: p.url, type: String(p.type ?? 'OTHER') });
  }
  candidates.sort((a, b) => (order[a.type] ?? 9) - (order[b.type] ?? 9));

  for (const c of candidates) {
    const original = httpsify(c.url);
    if (isBlockedImageUrl(original)) continue;
    return {
      url: kakaoThumb(original, '320'),
      fullUrl: kakaoThumb(original, '720'),
      source: 'kakao',
      credit: '카카오맵 사용자 사진',
      pageUrl: `https://place.map.kakao.com/${id}`,
    };
  }
  return null;
}

async function resolveKakao(id: string): Promise<{ photo: ResolvedPhoto | null; reason: string }> {
  const res = await fetchWithTimeout(`https://place-api.map.kakao.com/places/panel3/${id}`, {
    headers: {
      'User-Agent': KAKAO_UA,
      Referer: 'https://map.kakao.com/',
      Accept: 'application/json',
      'Accept-Language': 'ko-KR,ko;q=0.9',
    },
    timeoutMs: 4500,
  });
  if (!res || !res.ok) return { photo: null, reason: `kakao_${res?.status ?? 'fetch_failed'}` };
  let panel: unknown;
  try {
    panel = await res.json();
  } catch {
    return { photo: null, reason: 'kakao_bad_json' };
  }
  const photo = pickKakaoPhoto(panel, id);
  return { photo, reason: photo ? 'kakao_ok' : 'kakao_no_photo' };
}

async function resolveWebsite(website: string): Promise<{ photo: ResolvedPhoto | null; reason: string }> {
  const safe = isSafePublicUrl(website);
  if (!safe) return { photo: null, reason: 'website_blocked' };
  const res = await fetchWithTimeout(safe.toString(), {
    headers: { 'User-Agent': MOBILE_UA, Accept: 'text/html,application/xhtml+xml' },
  });
  if (!res || !res.ok) return { photo: null, reason: `website_${res?.status ?? 'fetch_failed'}` };
  const type = (res.headers.get('content-type') ?? '').toLowerCase();
  if (!type.includes('html')) return { photo: null, reason: 'website_not_html' };
  const finalUrl = res.url || safe.toString();
  if (!isSafePublicUrl(finalUrl)) return { photo: null, reason: 'website_redirect_blocked' };

  const html = await readHtmlCapped(res);
  const candidates = extractImageCandidates(html, finalUrl);
  for (const candidate of candidates) {
    if (isBlockedImageUrl(candidate.url, candidate.alt)) continue;
    if (await verifyImage(candidate.url)) {
      return {
        photo: { url: candidate.url, fullUrl: candidate.url, source: 'website', credit: new URL(finalUrl).hostname, pageUrl: finalUrl },
        reason: 'website_ok',
      };
    }
  }
  return { photo: null, reason: 'website_no_usable_image' };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  let body: { placeUrl?: string; kakaoId?: string; website?: string; name?: string } = {};
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return json({ error: 'bad_json' }, 400);
  }

  const id = kakaoPlaceId(body);
  const website = (body.website ?? '').trim();
  const cacheKey = id ? `kakao:${id}` : website ? `site:${website}` : '';
  if (!cacheKey) return json({ ok: true, photo: null, reason: 'no_input' });

  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) {
    return json({ ok: true, ...hit.value, cached: true });
  }

  const value = id ? await resolveKakao(id) : await resolveWebsite(website);
  cache.set(cacheKey, { at: Date.now(), value });
  if (cache.size > 500) {
    // 오래된 항목부터 버린다(메모리 상한).
    const oldest = [...cache.entries()].sort((a, b) => a[1].at - b[1].at).slice(0, 100);
    for (const [key] of oldest) cache.delete(key);
  }
  return json({ ok: true, ...value });
});

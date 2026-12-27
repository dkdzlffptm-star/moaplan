import { markSearchNetFailure } from './netStatus';
/**
 * 카카오 **로컬(장소) REST 검색** — v23.53
 *
 * 왜 필요한가 (v23.52 라이브 결함)
 *   국내 장소 검색은 카카오 JS SDK(`services.Places.keywordSearch`)를 1순위로 썼는데,
 *   SDK 는 **카카오 콘솔에 등록한 웹 도메인에서만** 동작한다. 2026-12-14 부터 병행 서비스하는
 *   `moaplan-app.vercel.app` 은 등록 도메인이 아니라 SDK 가 뜨지 않았고(라이브 실측
 *   `window.kakao === undefined`), 그러면 국내 검색이 빈손이 되어 해외 소스(Photon·OSM·
 *   Gemini 이름변환)로 넘어간다. 그 경로는 20초를 기다린 뒤에도 0건이었다.
 *
 *   카카오 **REST 키워드 검색**(`dapi.kakao.com/v2/local/search/keyword.json`)은
 *   ① 도메인 등록이 필요 없고(`Access-Control-Allow-Origin: *` — 브라우저에서 바로 호출 가능)
 *   ② 무료 한도 안에서 쓰며
 *   ③ 상호명·도로명주소·좌표·업종·카카오 장소 URL 을 SDK 와 같은 품질로 준다.
 *   REST 키는 이미 카카오 로그인(OAuth client_id)으로 번들에 들어 있는 공개 식별자다 —
 *   새로 노출되는 비밀이 없다.
 *
 * 예절: 같은 검색어는 10분 캐시, 호출은 3.5초에서 끊는다(검색이 이것 때문에 멈추지 않게).
 */
import { KAKAO_REST_API_KEY } from './kakaoLogin';

export interface KakaoLocalPlace {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  source: 'kakao';
  /** 카카오 장소 페이지 주소(place.map.kakao.com/…) */
  placeUrl?: string;
  /** 카카오 업종 이름(예: 카페, 한식) */
  categoryName?: string;
  /** 카카오 category_group_code(CE7 등) */
  categoryCode?: string;
}

/** REST 검색을 쓸 수 있는 상태인지(키가 번들에 있을 때만). */
export const kakaoLocalAvailable = Boolean(KAKAO_REST_API_KEY);

const ENDPOINT = 'https://dapi.kakao.com/v2/local/search/keyword.json';
const CACHE_TTL_MS = 10 * 60 * 1000;
const cache = new Map<string, { at: number; rows: KakaoLocalPlace[] }>();

/** 같은 검색어·중심은 10분 캐시 — 한 글자씩 칠 때 한도를 태우지 않는다. */
function cacheKey(query: string, center?: { lat: number; lng: number } | null): string {
  return center ? `${query.toLowerCase()}|${center.lat.toFixed(2)},${center.lng.toFixed(2)}` : query.toLowerCase();
}

/**
 * 카카오 키워드 검색(REST).
 * @param radiusM 중심에서의 반경(m). 카카오는 최대 20,000 이다.
 */
export async function searchKakaoRest(
  query: string,
  center?: { lat: number; lng: number } | null,
  opts: { size?: number; radiusM?: number; sort?: 'accuracy' | 'distance'; timeoutMs?: number } = {},
): Promise<KakaoLocalPlace[]> {
  const q = query.trim();
  if (!kakaoLocalAvailable || q.length < 2) return [];
  const key = cacheKey(q, center);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.rows;

  const params = new URLSearchParams({ query: q, size: String(opts.size ?? 8) });
  if (center) {
    params.set('x', center.lng.toFixed(6));
    params.set('y', center.lat.toFixed(6));
    params.set('radius', String(Math.min(20000, Math.max(1000, opts.radiusM ?? 20000))));
    params.set('sort', opts.sort ?? 'distance');
  } else {
    params.set('sort', 'accuracy');
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), opts.timeoutMs ?? 3500);
  try {
    const res = await fetch(`${ENDPOINT}?${params.toString()}`, {
      signal: controller.signal,
      headers: { Authorization: `KakaoAK ${KAKAO_REST_API_KEY}` },
    });
    // 401·403(키·제품 설정 문제) · 429(한도) 는 조용히 빈 결과 — 다른 소스로 계속 간다.
    if (!res.ok) {
      markSearchNetFailure();
      return [];
    }
    const data = (await res.json()) as {
      documents?: Array<Record<string, unknown>>;
    };
    const rows = (Array.isArray(data.documents) ? data.documents : [])
      .map((row): KakaoLocalPlace | null => {
        const lat = Number(row.y);
        const lng = Number(row.x);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
        const address = String(row.road_address_name || row.address_name || '').trim();
        const name = String(row.place_name ?? '').trim() || address;
        if (!name) return null;
        return {
          id: `kakao_${String(row.id ?? `${lat}_${lng}`)}`,
          name,
          address: address || name,
          lat,
          lng,
          source: 'kakao' as const,
          placeUrl: String(row.place_url ?? '').trim() || undefined,
          categoryName: String(row.category_group_name ?? '').trim() || undefined,
          categoryCode: String(row.category_group_code ?? '').trim() || undefined,
        };
      })
      .filter((row): row is KakaoLocalPlace => row !== null);
    if (rows.length > 0) cache.set(key, { at: Date.now(), rows });
    return rows;
  } catch {
    markSearchNetFailure();
    return [];
  } finally {
    window.clearTimeout(timer);
  }
}

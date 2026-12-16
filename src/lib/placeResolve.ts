import { supabase, supabaseEnabled } from '../services/supabaseClient';

export interface PlaceQueryCandidate {
  local_name: string;
  en_name: string;
  city: string;
  /** ISO2 국가 코드 (예: PH) — 도시 검색에서 통화·시간대를 바로 잇는다 */
  countryCode: string;
  aliases: string[];
}

const CACHE_PREFIX = 'moaplan.placeResolve.v1.';
const TTL = 7 * 24 * 60 * 60 * 1000;

function readCache(key: string): PlaceQueryCandidate[] | null {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { at: number; rows: PlaceQueryCandidate[] };
    if (!parsed?.at || Date.now() - parsed.at > TTL) return null;
    return Array.isArray(parsed.rows) ? parsed.rows : null;
  } catch {
    return null;
  }
}

function writeCache(key: string, rows: PlaceQueryCandidate[]) {
  try {
    localStorage.setItem(CACHE_PREFIX + key, JSON.stringify({ at: Date.now(), rows }));
  } catch {
    /* 저장 공간이 없어도 검색은 계속된다 */
  }
}

function clean(value: unknown): string {
  return typeof value === 'string' ? value.trim().slice(0, 80) : '';
}

/**
 * 한국어 장소명을 OSM 검색이 이해하는 현지어·영문명으로 바꾼다.
 * Supabase Edge Function(resolve-place-query, Gemini Flash)을 쓰고, 실패하면 빈 배열.
 * 좌표는 절대 AI에게 받지 않는다 — 변환된 이름으로 Photon/Nominatim이 좌표를 확정한다.
 *
 * v23.53 — 한 번만 부르고 **한 예산(timeoutMs)** 안에서 끝낸다.
 *   예전에는 4.5초에 끊고 6초로 한 번 더 불러(최대 10.5초) 결과를 두 번 버렸다.
 *   실서버(게스트)에서 함수가 4.4~9.5초 걸리는데 4.5초에서 끊겨 늘 빈손이 됐고,
 *   호출한 쪽이 이 대기를 **직렬로** 기다려 검색이 20초 동안 멈춰 있었다.
 *   → 지금은 호출한 쪽(`overseasSearch`)이 다른 무료 소스와 **동시에** 띄우고,
 *     이 함수는 성공한 한 번의 결과를 그대로 돌려준다.
 *
 * v23.54 — 라이브 실측(2026-12-16, 오사카): 이 함수가 3.3초~16.9초 걸렸다
 *   ('구로몬 시장' 3.3s · '오사카 라멘' 8.4s · '이치란' 12.1s · '쿠라스시' 16.4s · '우메다 라멘' 16.9s).
 *   9초 예산은 절반 넘는 호출을 잘라 '쿠라스시' 같은 한국어 이름이 빈손이 됐다 → **18초**로 올린다.
 *   기다리는 동안 무료 소스의 중간 결과(`onPartial`)와 0건 화면이 먼저 뜨므로 화면은 멈추지 않는다.
 */
export async function resolvePlaceQuery(
  query: string,
  destination: string,
  timeoutMs = 18000,
): Promise<PlaceQueryCandidate[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const key = `${destination.toLowerCase()}|${q.toLowerCase()}`;
  const cached = readCache(key);
  if (cached) return cached;
  if (!supabaseEnabled || !supabase) return [];
  const client = supabase;

  const run = async (): Promise<PlaceQueryCandidate[]> => {
    const { data, error } = await client.functions.invoke('resolve-place-query', {
      body: { query: q, destination },
    });
    if (error) return [];
    const raw = (data as { candidates?: unknown; local_name?: unknown }) ?? {};
    const list: unknown[] = Array.isArray(raw.candidates)
      ? raw.candidates
      : [{ local_name: raw.local_name }];
    const rows = list
      .map((item) => {
        const c = (item ?? {}) as Record<string, unknown>;
        return {
          local_name: clean(c.local_name),
          en_name: clean(c.en_name),
          city: clean(c.city),
          countryCode: clean(c.country_code).toUpperCase().slice(0, 2),
          aliases: Array.isArray(c.aliases)
            ? c.aliases.map((a) => clean(a)).filter((a) => a.length >= 2).slice(0, 4)
            : [],
        };
      })
      .filter((c) => c.local_name.length >= 2 || c.en_name.length >= 2 || c.aliases.length > 0)
      .slice(0, 3);
    if (rows.length > 0) writeCache(key, rows);
    return rows;
  };

  return Promise.race([
    run(),
    new Promise<PlaceQueryCandidate[]>((resolve) => setTimeout(() => resolve([]), timeoutMs)),
  ]);
}

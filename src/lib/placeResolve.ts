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
 */
export async function resolvePlaceQuery(
  query: string,
  destination: string,
  timeoutMs = 4500,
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

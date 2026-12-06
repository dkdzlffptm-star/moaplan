/**
 * 그날 실제 운항편 조회 — Supabase Edge Function `search-flights` 클라이언트.
 *
 * 공공데이터포털(인천국제공항공사·한국공항공사)의 무료 오픈 API 를 서버에서 묶어
 * "그 날짜에 실제로 운항하는 여객기 목록"을 받아 온다. 인증키는 서버 시크릿에만 있다.
 *
 * - 같은 노선·날짜를 다시 열면 1시간 동안은 저장해 둔 결과를 쓴다(일일 트래픽 절약).
 * - 서버가 없거나(데모 빌드·오프라인) 실패하면 `{ok:false}` 를 돌려주고,
 *   화면은 기존처럼 편명 직접 입력으로 안내한다.
 */
import { supabase, supabaseEnabled } from '../services/supabaseClient';
import type { FlightSearchResult, FlightSearchSuccess } from './flightSearchCore';
import { normalizeFlightSearch } from './flightSearchCore';

export type { LiveFlight, FlightSearchResult, FlightSearchSuccess, FlightSearchFailure } from './flightSearchCore';
export { normalizeFlightSearch } from './flightSearchCore';

const CACHE_PREFIX = 'moaplan.flightSearch.v1.';
const TTL = 60 * 60 * 1000;

function cacheKey(origin: string, destination: string, date: string): string {
  return `${CACHE_PREFIX}${origin}-${destination}-${date}`;
}

function readCache(key: string): FlightSearchSuccess | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { at: number; value: FlightSearchSuccess };
    if (!parsed?.at || Date.now() - parsed.at > TTL) return null;
    return parsed.value?.ok ? parsed.value : null;
  } catch {
    return null;
  }
}

function writeCache(key: string, value: FlightSearchSuccess) {
  try {
    localStorage.setItem(key, JSON.stringify({ at: Date.now(), value }));
  } catch {
    /* 저장 공간이 없어도 조회는 계속된다 */
  }
}

/**
 * 그날 운항편을 조회한다. 실패해도 throw 하지 않는다.
 *
 * Edge Function 은 첫 호출(콜드 스타트)에 공공데이터 API 3곳을 한 번에 받아오느라 30초 안팎
 * 걸릴 때가 있다(다음 호출부터는 캐시로 0.1초). 예전 20초 제한은 그 첫 호출을 버려
 * '운항편을 불러오는 데 시간이 걸리고 있어요'만 보여 주었다 — 첫 조회를 살리도록 45초까지 기다린다.
 */
export async function searchFlights(
  origin: string,
  destination: string,
  date: string,
  timeoutMs = 45000,
): Promise<FlightSearchResult> {
  const dep = origin.trim().toUpperCase();
  const arr = destination.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(dep) || !/^[A-Z]{3}$/.test(arr)) {
    return { ok: false, code: 'bad_request', message: '공항 코드(3자리)를 확인해 주세요.' };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return { ok: false, code: 'bad_request', message: '날짜를 확인해 주세요.' };
  }
  if (dep === arr) {
    return { ok: false, code: 'bad_request', message: '출발 공항과 도착 공항이 같아요.' };
  }
  const key = cacheKey(dep, arr, date);
  const cached = readCache(key);
  if (cached) return cached;
  if (!supabaseEnabled || !supabase) {
    return { ok: false, code: 'offline', message: '지금은 실시간 운항편을 볼 수 없어요. 편명을 직접 입력해 주세요.' };
  }

  const client = supabase;
  const run = async (): Promise<FlightSearchResult> => {
    const { data, error } = await client.functions.invoke('search-flights', {
      body: { origin: dep, destination: arr, date },
    });
    if (error) {
      return { ok: false, code: 'invoke_failed', message: '운항편을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.' };
    }
    return normalizeFlightSearch(data);
  };

  let result: FlightSearchResult;
  try {
    result = await Promise.race([
      run(),
      new Promise<FlightSearchResult>((resolve) =>
        setTimeout(
          () => resolve({ ok: false, code: 'timeout', message: '운항편을 불러오는 데 시간이 걸리고 있어요.' }),
          timeoutMs,
        ),
      ),
    ]);
  } catch (error) {
    return { ok: false, code: 'error', message: error instanceof Error ? error.message : '운항편을 불러오지 못했어요.' };
  }
  if (result.ok && result.flights.length > 0) writeCache(key, result);
  return result;
}

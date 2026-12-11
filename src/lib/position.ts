/**
 * '길 찾기'용 현재 위치 (v23.16).
 *
 * 지도 앱 길찾기 주소는 출발지가 비어 있으면 웹에서 경로를 그리지 못한다
 * (카카오맵은 "오늘은 어디로 안내할까요?" 빈 화면, 네이버지도는 출발지·도착지 빈 칸).
 * 그래서 길 찾기 시트를 열 때 **한 번** 위치를 받아 두고, 다음 길 찾기부터는 그 값을 바로 쓴다.
 *
 * - `peekPosition()` : 저장된 위치를 즉시 돌려준다(없으면 null). 클릭 순간에 기다리지 않으므로
 *   새 창 열기가 팝업으로 막히지 않는다.
 * - `requestPosition()` : 없을 때만 브라우저에 위치를 물어본다(4초 제한, 실패해도 앱은 그대로 동작).
 */
export interface CurrentPosition {
  lat: number;
  lng: number;
}

const STORAGE_KEY = 'moaplan.lastPosition.v1';
const TTL_MS = 10 * 60 * 1000;
const TIMEOUT_MS = 4000;

let cached: { pos: CurrentPosition; at: number } | null = null;
let inflight: Promise<CurrentPosition | null> | null = null;

function isPosition(value: unknown): value is CurrentPosition {
  if (!value || typeof value !== 'object') return false;
  const point = value as CurrentPosition;
  return Number.isFinite(point.lat) && Number.isFinite(point.lng) && Math.abs(point.lat) <= 90 && Math.abs(point.lng) <= 180;
}

function readStorage(): { pos: CurrentPosition; at: number } | null {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { pos?: unknown; at?: unknown };
    if (!isPosition(parsed.pos) || typeof parsed.at !== 'number') return null;
    if (Date.now() - parsed.at > TTL_MS) return null;
    return { pos: parsed.pos, at: parsed.at };
  } catch {
    return null;
  }
}

function writeStorage(pos: CurrentPosition) {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ pos, at: Date.now() }));
  } catch {
    /* 저장이 막힌 브라우저는 메모리 캐시로만 쓴다 */
  }
}

/** 기다리지 않고 쓸 수 있는 마지막 위치(10분 이내). 없으면 null. */
export function peekPosition(): CurrentPosition | null {
  if (cached && Date.now() - cached.at <= TTL_MS) return cached.pos;
  const stored = readStorage();
  if (stored) {
    cached = stored;
    return stored.pos;
  }
  return null;
}

/** 위치를 받아 온다. 이미 받아 둔 값이 있으면 그것을 바로 돌려준다. 실패하면 null. */
export function requestPosition(): Promise<CurrentPosition | null> {
  const known = peekPosition();
  if (known) return Promise.resolve(known);
  if (inflight) return inflight;
  if (typeof navigator === 'undefined' || !navigator.geolocation) return Promise.resolve(null);

  inflight = new Promise<CurrentPosition | null>((resolve) => {
    let settled = false;
    const finish = (pos: CurrentPosition | null) => {
      if (settled) return;
      settled = true;
      inflight = null;
      if (pos) {
        cached = { pos, at: Date.now() };
        writeStorage(pos);
      }
      resolve(pos);
    };
    const timer = window.setTimeout(() => finish(null), TIMEOUT_MS + 500);
    try {
      navigator.geolocation.getCurrentPosition(
        (result) => {
          window.clearTimeout(timer);
          const pos = { lat: result.coords.latitude, lng: result.coords.longitude };
          finish(isPosition(pos) ? pos : null);
        },
        () => {
          window.clearTimeout(timer);
          finish(null);
        },
        { enableHighAccuracy: false, timeout: TIMEOUT_MS, maximumAge: TTL_MS },
      );
    } catch {
      window.clearTimeout(timer);
      finish(null);
    }
  });
  return inflight;
}

/** 테스트·로그아웃용 초기화. */
export function clearPosition() {
  cached = null;
  inflight = null;
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

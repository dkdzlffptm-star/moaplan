/**
 * OpenStreetMap Nominatim 검색/역지오코딩.
 * API 키가 필요 없고, 네트워크가 없거나 응답이 느리면 조용히 null 을 돌려줘
 * 앱은 내장 장소 검색·좌표 표시로 계속 동작한다.
 */
export interface GeoResult {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  source: 'osm';
}

const ENDPOINT = 'https://nominatim.openstreetmap.org';

function shortName(displayName: string): string {
  const parts = displayName.split(',').map((p) => p.trim()).filter(Boolean);
  return parts.slice(0, 2).join(', ') || displayName;
}

async function fetchJson<T>(url: string, signal: AbortSignal): Promise<T | null> {
  try {
    const res = await fetch(url, {
      signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function searchOsm(query: string, center?: { lat: number; lng: number }): Promise<GeoResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const params = new URLSearchParams({
      q,
      format: 'jsonv2',
      limit: '6',
      'accept-language': 'ko,en',
      addressdetails: '1',
    });
    if (center) {
      const d = 0.6;
      params.set('viewbox', `${center.lng - d},${center.lat + d},${center.lng + d},${center.lat - d}`);
      params.set('bounded', '0');
    }
    const rows = await fetchJson<
      { place_id: number; display_name: string; lat: string; lon: string; name?: string }[]
    >(`${ENDPOINT}/search?${params.toString()}`, controller.signal);
    if (!rows) return [];
    return rows
      .map((row) => {
        const lat = Number(row.lat);
        const lng = Number(row.lon);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
        return {
          id: `osm_${row.place_id}`,
          name: row.name?.trim() || shortName(row.display_name),
          address: row.display_name,
          lat,
          lng,
          source: 'osm' as const,
        };
      })
      .filter((row): row is GeoResult => Boolean(row));
  } finally {
    clearTimeout(timer);
  }
}

export async function reverseOsm(lat: number, lng: number): Promise<{ name: string; address: string } | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const params = new URLSearchParams({
      lat: String(lat),
      lon: String(lng),
      format: 'jsonv2',
      'accept-language': 'ko,en',
      zoom: '18',
    });
    const row = await fetchJson<{ display_name?: string; name?: string }>(
      `${ENDPOINT}/reverse?${params.toString()}`,
      controller.signal,
    );
    if (!row?.display_name) return null;
    return {
      name: row.name?.trim() || shortName(row.display_name),
      address: row.display_name,
    };
  } finally {
    clearTimeout(timer);
  }
}

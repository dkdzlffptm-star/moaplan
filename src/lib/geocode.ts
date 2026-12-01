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

/**
 * Google Geocoder 역지오코딩 (지도 제공자가 구글맵일 때 우선 사용).
 * Google 스크립트가 없거나 Geocoding API 가 꺼져 있으면 null 을 돌려주고 OSM 으로 넘어간다.
 */
export async function reverseGoogle(
  lat: number,
  lng: number,
): Promise<{ name: string; address: string } | null> {
  const maps = (window as unknown as { google?: { maps?: any } }).google?.maps;
  if (!maps?.Geocoder) return null;
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value: { name: string; address: string } | null) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    window.setTimeout(() => finish(null), 4500);
    try {
      new maps.Geocoder().geocode(
        { location: { lat, lng } },
        (results: any[] | null, status: string) => {
          const first = results?.[0];
          if (status !== 'OK' || !first) return finish(null);
          const address: string = first.formatted_address ?? '';
          // 장소명은 도로명(없으면 동네) 정도로 짧게 — 주소 전체를 이름으로 쓰면 목록이 지저분해진다.
          const components: { long_name: string; types: string[] }[] = first.address_components ?? [];
          const route = components.find((c) => c.types.includes('route'))?.long_name;
          const neighborhood = components.find((c) =>
            c.types.some((t) => t === 'sublocality_level_2' || t === 'sublocality' || t === 'locality'),
          )?.long_name;
          finish({ name: route || neighborhood || address.split(',').slice(0, 2).join(',').trim(), address });
        },
      );
    } catch {
      finish(null);
    }
  });
}

/** 구글맵이 준비돼 있으면 구글 역지오코딩, 아니면 OSM. 둘 다 실패하면 null. */
export async function reverseGeocode(
  lat: number,
  lng: number,
): Promise<{ name: string; address: string } | null> {
  return (await reverseGoogle(lat, lng)) ?? (await reverseOsm(lat, lng));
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
      addressdetails: '1',
    });
    const row = await fetchJson<{
      display_name?: string;
      name?: string;
      address?: Record<string, string>;
    }>(`${ENDPOINT}/reverse?${params.toString()}`, controller.signal);
    if (!row?.display_name) return null;
    // display_name 은 '가게 이름, 도로, 동, 구, 시' 순서라 주소로 쓰면 가게 이름이 앞에 붙는다.
    // addressdetails 의 구성 요소로 도로명 주소를 만든다.
    const a = row.address ?? {};
    const street = [a.road ?? a.pedestrian ?? a.footway ?? a.path, a.house_number]
      .filter(Boolean)
      .join(' ')
      .trim();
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
    const composed = unique.length >= 2 ? unique.join(', ') : '';
    return {
      name: row.name?.trim() || shortName(row.display_name),
      address: composed || row.display_name,
    };
  } finally {
    clearTimeout(timer);
  }
}

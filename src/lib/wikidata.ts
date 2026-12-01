import type { ItemCategory } from '../types';

/**
 * Wikidata 한국어 검색 — 랜드마크·관광지의 한국어 이름을 좌표(P625)까지 바로 찾는다.
 * OSM에 name:ko 가 없는 유명 장소(예: 시부야 스카이)를 무료로 보강하는 2순위 패스.
 * 동네 식당·카페는 항목이 없을 수 있다.
 */
export interface WikidataResult {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  source: 'wikidata';
  category?: ItemCategory;
}

interface WikidataSearchItem {
  id?: string;
  label?: string;
  description?: string;
}

interface WikidataEntity {
  labels?: Record<string, { value?: string }>;
  descriptions?: Record<string, { value?: string }>;
  claims?: Record<string, Array<{ mainsnak?: { datavalue?: { value?: { latitude?: number; longitude?: number } } } }>>;
}

const cache = new Map<string, { at: number; rows: WikidataResult[] }>();
const TTL = 24 * 60 * 60 * 1000;

export async function searchWikidataKo(query: string, timeoutMs = 4000): Promise<WikidataResult[]> {
  const q = query.trim();
  if (!q || !/[가-힣]/.test(q)) return [];
  const hit = cache.get(q);
  if (hit && Date.now() - hit.at < TTL) return hit.rows;

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const searchUrl = `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(
      q,
    )}&language=ko&uselang=ko&limit=4&format=json&origin=*`;
    const sres = await fetch(searchUrl, { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (!sres.ok) return [];
    const sbody = (await sres.json()) as { search?: WikidataSearchItem[] };
    const items = (sbody.search ?? []).filter((x) => x.id);
    if (items.length === 0) return [];

    const ids = items.map((x) => x.id as string).join('|');
    const entityUrl = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${encodeURIComponent(
      ids,
    )}&props=labels|descriptions|claims&languages=ko|en|ja|zh&format=json&origin=*`;
    const eres = await fetch(entityUrl, { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (!eres.ok) return [];
    const ebody = (await eres.json()) as { entities?: Record<string, WikidataEntity> };
    const entities = ebody.entities ?? {};

    const rows: WikidataResult[] = [];
    for (const item of items) {
      const id = item.id as string;
      const entity = entities[id];
      const coord = entity?.claims?.P625?.[0]?.mainsnak?.datavalue?.value;
      const lat = Number(coord?.latitude);
      const lng = Number(coord?.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
      const name = entity?.labels?.ko?.value || item.label || q;
      const en = entity?.labels?.en?.value || entity?.labels?.ja?.value || '';
      const desc = entity?.descriptions?.ko?.value || item.description || '';
      rows.push({
        id: `wd_${id}`,
        name,
        address: [en, desc].filter(Boolean).join(' · ') || 'Wikidata',
        lat,
        lng,
        source: 'wikidata',
        category: 'sight',
      });
    }
    cache.set(q, { at: Date.now(), rows });
    return rows;
  } catch {
    return [];
  } finally {
    window.clearTimeout(timer);
  }
}

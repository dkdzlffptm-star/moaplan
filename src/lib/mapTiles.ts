/**
 * 지도 타일·지도 제공자 설정.
 *
 * 목표: 고해상도(레티나) 폰에서도 지도가 또렷하고, 타일 서버가 막히면 자동으로 다음 서버로 넘어간다.
 *
 * - 기본(키 없이): CARTO Voyager @2x 레티나 타일 → Esri World Street → OpenStreetMap 1x 순서의 폴백 체인.
 *   `detectRetina: true` + URL의 `{r}` 자리표시자를 쓰면 Leaflet이 레티나 화면에서 `@2x` 타일을 요청한다.
 * - `VITE_GOOGLE_MAPS_API_KEY`를 설정하면 지도 어댑터(`MapView`)가 Google Maps로 전환한다.
 *   Google 스크립트가 차단·실패하면 자동으로 레티나 타일 지도로 되돌아온다.
 */
export interface TileSource {
  id: string;
  url: string;
  attribution: string;
  subdomains?: string;
  /** 레티나(@2x) 타일을 지원해 {r} 자리표시자를 쓸 수 있는지 */
  retina: boolean;
}

export const TILE_SOURCES: TileSource[] = [
  {
    id: 'carto-voyager',
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions" target="_blank" rel="noreferrer">CARTO</a>',
    subdomains: 'abcd',
    retina: true,
  },
  {
    id: 'esri-street',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; Esri, HERE, Garmin, &copy; OpenStreetMap contributors',
    retina: false,
  },
  {
    id: 'osm',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
    subdomains: 'abc',
    retina: false,
  },
];

/** 지도 최대 확대 단계. detectRetina 로 한 단계 당겨져도 골목 단위까지 확대되도록 19로 고정한다. */
export const MAP_MAX_ZOOM = 19;

/** Google Maps JS API 키. 비어 있으면 레티나 타일 지도로 동작한다. */
export const GOOGLE_MAPS_API_KEY = String(import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim();

export type MapProviderKind = 'google' | 'leaflet';

export const MAP_PROVIDER: MapProviderKind = GOOGLE_MAPS_API_KEY ? 'google' : 'leaflet';

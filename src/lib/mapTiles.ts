/**
 * 지도 타일·지도 제공자 설정.
 *
 * 목표: API 키 없이도 워터마크 없이 깨끗한 실제 지도(도로·지명)를 띄우고, 타일 서버가 막히면 자동으로 다음 서버로 넘어간다.
 *
 * - 기본(키 없이): OpenStreetMap 표준 타일(한국 도로·지명이 한글) → OpenStreetMap France → Esri World Street 순서의 폴백 체인.
 *   CARTO Voyager 는 2026-11-29부터 `basemaps.cartocdn.com` 이 API 키를 요구해
 *   "API KEY REQUIRED (carto.com/basemaps/apikey)" 워터마크 타일을 돌려주므로 체인에서 뺐다.
 *   Esri World Street 은 세계 저배율 지도는 있으나 **서울 등 한국의 14단계 이상 도로 데이터가 없어**
 *   "Map data not yet available" 회색 타일이 오므로 1순위로 쓰지 않는다(한국 일정이 기본이므로).
 * - `detectRetina: true`: 키 없이 쓸 수 있는 OSM 계열은 @2x 타일을 주지 않으므로, Leaflet 이 레티나 화면에서
 *   한 단계 높은 확대 타일을 절반 크기로 그리게 해(확대 단계 +1) 고해상도 폰에서도 선·글자가 또렷하다. `maxZoom 19` 고정.
 * - `VITE_GOOGLE_MAPS_API_KEY`를 설정하면 지도 어댑터(`MapView`)가 Google Maps로 전환한다.
 *   Google 스크립트가 차단·실패하면 자동으로 타일 지도로 되돌아온다.
 */
export interface TileSource {
  id: string;
  url: string;
  attribution: string;
  subdomains?: string;
  /** 레티나(@2x) 표시를 위해 `detectRetina` 를 켤 소스인지. ({r} 자리표시자가 있으면 실제 @2x 타일) */
  retina: boolean;
}

export const TILE_SOURCES: TileSource[] = [
  {
    id: 'osm',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
    subdomains: 'abc',
    retina: true,
  },
  {
    id: 'osm-fr',
    url: 'https://{s}.tile.openstreetmap.fr/osmfr/{z}/{x}/{y}.png',
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors &middot; <a href="https://openstreetmap.fr/" target="_blank" rel="noreferrer">OSM France</a>',
    subdomains: 'abc',
    retina: true,
  },
  {
    id: 'esri-street',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; Esri, HERE, Garmin, &copy; OpenStreetMap contributors',
    retina: true,
  },
];

/** 지도 최대 확대 단계. detectRetina 로 한 단계 당겨져도 골목 단위까지 확대되도록 19로 고정한다. */
export const MAP_MAX_ZOOM = 19;

/** Google Maps JS API 키. 비어 있으면 타일 지도로 동작한다. */
export const GOOGLE_MAPS_API_KEY = String(import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim();

/**
 * 카카오맵 JS SDK 키(JavaScript 키). 비어 있으면 카카오맵 탭이 나타나지 않는다.
 * 카카오 디벨로퍼스 > 내 애플리케이션 > 앱 키 > JavaScript 키 · 플랫폼 Web 에 배포 도메인 등록 · 제품 설정 > 카카오맵 사용 ON.
 */
export const KAKAO_MAPS_API_KEY = String(import.meta.env.VITE_KAKAO_MAPS_API_KEY ?? '').trim();

export type MapProviderKind = 'google' | 'leaflet';

export const MAP_PROVIDER: MapProviderKind = GOOGLE_MAPS_API_KEY ? 'google' : 'leaflet';

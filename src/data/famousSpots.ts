import type { ItemCategory } from '../types';

/**
 * 모아플랜 명소 사전 — 무료 지도 소스(Photon·Nominatim·Wikidata)가 **찾지 못하는**
 * 한국인 인기 해외 명소를 좌표까지 직접 적어 둔다.
 *
 * 왜 필요한가
 *  - '나팔링'(필리핀 보홀 Napaling Reef)은 OSM·Wikidata 에 항목이 없어, 한국어를 영문으로
 *    잘 바꿔도(→ Napaling Reef) Photon·Nominatim 이 빈손으로 돌아온다. 그래서 아무리
 *    기다려도 검색 결과가 없었다(2026-12-05 사용자 지적).
 *  - 무료 소스에 없는 곳을 억지로 AI 좌표로 채우면 환각 위험이 있다. 대신 사람이 여러
 *    공개 자료(PADI·Wikivoyage·지자체 관광 안내·GeoNames)에서 교차 확인한 좌표만 적는다.
 *
 * 원칙
 *  - 좌표는 100m 안팎의 실제 위치(입구·전망대·부두)를 쓴다. 없는 곳은 넣지 않는다.
 *  - 이름은 한국어 표기 여러 개 + 영문/현지어를 함께 넣어 띄어쓰기·조사가 달라도 잡힌다.
 *  - 여기에 없는 곳은 지금처럼 Photon/Nominatim/Wikidata 와 Gemini 이름 변환이 찾는다.
 */
export interface FamousSpot {
  id: string;
  /** 검색 별칭 — 한국어를 먼저, 영문·현지어를 뒤에 */
  names: string[];
  /** 지도·일정에 저장할 영어/현지 공식명 */
  enName: string;
  /** 화면에 보여 줄 짧은 한국어 이름 */
  koName: string;
  /** 일정 카드에 넣을 주소(현지어·영문) */
  address: string;
  country: string;
  /** 가까운 도시·지역 — 목적지 사전의 도시 이름과 맞춘다 */
  region: string;
  /** 이 명소를 제안할 목적지 id (`data/destinations.ts`) */
  destinationIds: string[];
  lat: number;
  lng: number;
  category: ItemCategory;
  /** 장소 설명 시트에 보여 줄 한 줄 */
  note: string;
}

export const FAMOUS_SPOTS: FamousSpot[] = [
  /* ───────────── 필리핀 · 보홀 / 팡라오 */
  {
    id: 'spot_napaling',
    names: ['나팔링', '나팔링리프', '나팔링 리프', '나팔링포인트', 'napaling', 'napaling reef', 'napaling point'],
    enName: 'Napaling Reef',
    koName: '나팔링 리프',
    address: 'Tangnan, Panglao, Bohol, Philippines',
    country: '필리핀',
    region: '보홀',
    destinationIds: ['bohol'],
    lat: 9.6182,
    lng: 123.7739,
    category: 'sight',
    note: '정어리떼와 산호 벽으로 유명한 팡라오 북쪽 스노클링·프리다이빙 포인트예요. 절벽 점프대도 있어요.',
  },
  {
    id: 'spot_alona',
    names: ['알로나비치', '알로나 비치', '알로나', 'alona', 'alona beach'],
    enName: 'Alona Beach',
    koName: '알로나 비치',
    address: 'Alona Beach, Panglao, Bohol, Philippines',
    country: '필리핀',
    region: '보홀',
    destinationIds: ['bohol'],
    lat: 9.5514,
    lng: 123.7725,
    category: 'sight',
    note: '팡라오의 중심 해변 — 리조트·식당이 늘어서고 호핑투어 배가 여기서 출발해요.',
  },
  {
    id: 'spot_balicasag',
    names: ['발리카삭', '발리카삭섬', '발리카삭 아일랜드', '호핑투어', '보홀호핑투어', '팡라오호핑투어', 'balicasag', 'balicasag island'],
    enName: 'Balicasag Island',
    koName: '발리카삭 섬',
    address: 'Balicasag Island, Panglao, Bohol, Philippines',
    country: '필리핀',
    region: '보홀',
    destinationIds: ['bohol'],
    lat: 9.5184,
    lng: 123.6824,
    category: 'sight',
    note: '거북이와 산호 군락으로 유명한 팡라오 앞바다 섬이에요. 알로나에서 보트로 20~30분.',
  },
  {
    id: 'spot_virgin_island',
    names: ['버진아일랜드', '버진 아일랜드', '푼툿', '풍툿', 'virgin island', 'pungtud', 'pungtud island'],
    enName: 'Virgin Island (Pungtud)',
    koName: '버진 아일랜드',
    address: 'Pungtud Island, Panglao, Bohol, Philippines',
    country: '필리핀',
    region: '보홀',
    destinationIds: ['bohol'],
    lat: 9.5594,
    lng: 123.7213,
    category: 'sight',
    note: '썰물 때 긴 흰 모래톱이 드러나는 무인도 — 호핑투어에서 꼭 들르는 곳이에요.',
  },
  {
    id: 'spot_chocolate_hills',
    names: ['초콜릿힐', '초콜릿 힐', '초콜릿힐스', '초콜렛힐', 'chocolate hills', 'chocolate hills viewpoint'],
    enName: 'Chocolate Hills Viewpoint',
    koName: '초콜릿 힐 전망대',
    address: 'Carmen, Bohol, Philippines',
    country: '필리핀',
    region: '보홀',
    destinationIds: ['bohol'],
    lat: 9.7986,
    lng: 124.1677,
    category: 'sight',
    note: '1,200여 개의 원뿔형 언덕이 이어지는 보홀 대표 명소 — 카르멘 전망대에서 한눈에 봐요.',
  },
  {
    id: 'spot_tarsier',
    names: ['타르시어', '타르시어보호구역', '타르시어 보호구역', '안경원숭이', 'tarsier', 'tarsier sanctuary', 'philippine tarsier sanctuary'],
    enName: 'Philippine Tarsier Sanctuary',
    koName: '필리핀 타르시어 보호구역',
    address: 'Tarsier Sanctuary Rd, Corella, Bohol, Philippines',
    country: '필리핀',
    region: '보홀',
    destinationIds: ['bohol'],
    lat: 9.6908,
    lng: 123.9527,
    category: 'sight',
    note: '세계에서 가장 작은 영장류 타르시어를 야생에 가까운 숲에서 만나요. 플래시 금지.',
  },
  {
    id: 'spot_loboc_river',
    names: ['로복강', '로복 리버크루즈', '로복리버크루즈', '로복', 'loboc river', 'loboc river cruise'],
    enName: 'Loboc River Cruise',
    koName: '로복강 리버크루즈',
    address: 'Loboc, Bohol, Philippines',
    country: '필리핀',
    region: '보홀',
    destinationIds: ['bohol'],
    lat: 9.6458,
    lng: 124.0255,
    category: 'sight',
    note: '배 위에서 필리핀 가정식 뷔페를 먹으며 강을 따라가는 코스예요.',
  },

  /* ───────────── 필리핀 · 세부 */
  {
    id: 'spot_oslob',
    names: ['오슬롭', '오슬롭고래상어', '오슬롭 고래상어', '고래상어', 'oslob', 'oslob whale shark', 'whale shark watching'],
    enName: 'Oslob Whale Shark Watching',
    koName: '오슬롭 고래상어',
    address: 'Natalio Bacalso Ave, Tan-awan, Oslob, Cebu, Philippines',
    country: '필리핀',
    region: '세부',
    destinationIds: ['cebu', 'bohol'],
    lat: 9.4634,
    lng: 123.3797,
    category: 'sight',
    note: '탄아완 앞바다에서 고래상어와 함께 헤엄치는 스노클링 — 오전 6시~12시 운영이에요.',
  },
  {
    id: 'spot_kawasan',
    names: ['가와산', '가와산폭포', '가와산 폭포', '카와산', '카와산폭포', 'kawasan', 'kawasan falls'],
    enName: 'Kawasan Falls',
    koName: '가와산 폭포',
    address: 'Badian, Cebu, Philippines',
    country: '필리핀',
    region: '세부',
    destinationIds: ['cebu', 'bohol'],
    lat: 9.802,
    lng: 123.3739,
    category: 'sight',
    note: '에메랄드빛 물이 고인 폭포 — 캐녀닝(계곡 트레킹) 코스로 유명해요.',
  },
  {
    id: 'spot_sumilon',
    names: ['수밀론', '수밀론섬', '수밀론 섬', 'sumilon', 'sumilon island'],
    enName: 'Sumilon Island',
    koName: '수밀론 섬',
    address: 'Oslob, Cebu, Philippines',
    country: '필리핀',
    region: '세부',
    destinationIds: ['cebu', 'bohol'],
    lat: 9.4323,
    lng: 123.3866,
    category: 'sight',
    note: '오슬롭 앞바다의 모래톱 섬 — 고래상어 투어와 함께 묶기 좋아요.',
  },
  {
    id: 'spot_tumalog',
    names: ['투말로그', '투말로그폭포', '투말로그 폭포', 'tumalog', 'tumalog falls'],
    enName: 'Tumalog Falls',
    koName: '투말로그 폭포',
    address: 'Oslob, Cebu, Philippines',
    country: '필리핀',
    region: '세부',
    destinationIds: ['cebu', 'bohol'],
    lat: 9.4858,
    lng: 123.3694,
    category: 'sight',
    note: '오슬롭에서 10~15분 거리 — 우유빛 청록 물이 내려오는 폭포예요.',
  },
];

const normalize = (value: string) => (value ?? '').toLowerCase().replace(/[\s'’"·,.\-()]/g, '');

function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

/**
 * 명소 사전에서 찾는다.
 * - 검색어가 이름과 같거나 이름을 품으면(‘나팔링 리프 스노클링’) 강한 일치로 본다.
 * - 목적지(보홀)가 있으면 그 지역 명소를 먼저, 다른 지역 명소는 조금 낮게 둔다.
 * - 목적지 기준 300km 밖은 제안하지 않는다(보홀 일정에 세부 남쪽 명소까지 끌어오지 않게).
 */
export function searchFamousSpots(
  query: string,
  opts: { destination?: string; center?: { lat: number; lng: number }; limit?: number } = {},
): FamousSpot[] {
  const q = normalize(query);
  if (q.length < 2) return [];
  const limit = opts.limit ?? 5;
  const hay = normalize(opts.destination ?? '');
  const scored: Array<{ spot: FamousSpot; score: number; km: number | null }> = [];
  for (const spot of FAMOUS_SPOTS) {
    let best = 0;
    for (const name of spot.names) {
      const key = normalize(name);
      if (key.length < 2) continue;
      if (key === q) best = Math.max(best, 5);
      else if (q.includes(key)) best = Math.max(best, 4);
      else if (key.includes(q)) best = Math.max(best, 3);
    }
    if (best === 0) continue;
    const km = opts.center ? distanceKm(opts.center, spot) : null;
    if (km !== null && km > 300) continue;
    // 그 목적지의 명소면 +2 (예: 보홀 일정에서 오슬롭보다 나팔링을 먼저)
    const onDestination =
      spot.region && hay && (hay.includes(normalize(spot.region)) || spot.destinationIds.some((id) => hay.includes(normalize(id))));
    if (onDestination) best += 2;
    if (km !== null) best += Math.max(0, 1 - km / 120);
    scored.push({ spot, score: best, km });
  }
  return scored
    .sort((a, b) => b.score - a.score || (a.km ?? 0) - (b.km ?? 0))
    .slice(0, limit)
    .map((row) => row.spot);
}

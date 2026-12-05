import type { ItemCategory } from '../types';
import { findDestination } from './destinations';

export interface PlaceResult {
  id: string;
  name: string;
  category: ItemCategory;
  address: string;
  area: string;
  lat: number;
  lng: number;
}

export const PLACES: PlaceResult[] = [
  // 서울 · 성수
  { id: 'p1', name: '어니언 성수', category: 'cafe', address: '서울 성동구 아차산로9길 8', area: '성수', lat: 37.5446, lng: 127.0557 },
  { id: 'p2', name: '대림창고', category: 'cafe', address: '서울 성동구 성수이로 78', area: '성수', lat: 37.5434, lng: 127.0557 },
  { id: 'p3', name: '서울숲', category: 'sight', address: '서울 성동구 뚝섬로 273', area: '성수', lat: 37.5444, lng: 127.0374 },
  { id: 'p4', name: '뚝섬한강공원', category: 'sight', address: '서울 광진구 자양동 704-1', area: '성수', lat: 37.5326, lng: 127.0667 },
  { id: 'p5', name: '연무장길', category: 'food', address: '서울 성동구 연무장길', area: '성수', lat: 37.541, lng: 127.058 },
  { id: 'p6', name: '성수동 돈카츠', category: 'food', address: '서울 성동구 성수이로7길', area: '성수', lat: 37.5445, lng: 127.0555 },
  // 서울 기타
  { id: 'p7', name: '광장시장', category: 'food', address: '서울 종로구 창경궁로 88', area: '서울', lat: 37.57, lng: 126.9997 },
  { id: 'p8', name: '익선동 한옥거리', category: 'sight', address: '서울 종로구 익선동', area: '서울', lat: 37.5745, lng: 126.9896 },
  { id: 'p9', name: '경복궁', category: 'sight', address: '서울 종로구 사직로 161', area: '서울', lat: 37.5796, lng: 126.977 },
  { id: 'p10', name: '국립중앙박물관', category: 'sight', address: '서울 용산구 서빙고로 137', area: '서울', lat: 37.5239, lng: 126.9803 },
  { id: 'p11', name: '여의도 한강공원', category: 'sight', address: '서울 영등포구 여의동로 330', area: '서울', lat: 37.5286, lng: 126.933 },
  { id: 'p12', name: '더현대 서울', category: 'sight', address: '서울 영등포구 여의대로 108', area: '서울', lat: 37.5259, lng: 126.9256 },
  { id: 'p13', name: '성수 카페 거리', category: 'cafe', address: '서울 성동구 성수동2가', area: '성수', lat: 37.5443, lng: 127.056 },
  { id: 'p14', name: '서울숲 갤러리', category: 'sight', address: '서울 성동구 서울숲2길 32-14', area: '성수', lat: 37.544, lng: 127.04 },
  { id: 'p15', name: '연남동 책바 거리', category: 'cafe', address: '서울 마포구 연남동', area: '서울', lat: 37.5623, lng: 126.9254 },
  { id: 'p16', name: '한남동 카페거리', category: 'cafe', address: '서울 용산구 한남동', area: '서울', lat: 37.534, lng: 127.0018 },
  // 오사카
  { id: 'p20', name: '도톤보리', category: 'sight', address: '일본 오사카시 주오구 도톤보리', area: '오사카', lat: 34.6687, lng: 135.5013 },
  { id: 'p21', name: '구로몬 시장', category: 'food', address: '일본 오사카시 주오구 니혼바시 2초메', area: '오사카', lat: 34.665, lng: 135.506 },
  { id: 'p22', name: '오코노미야키 미즈노', category: 'food', address: '일본 오사카시 주오구 도톤보리 1-4-15', area: '오사카', lat: 34.6685, lng: 135.5027 },
  { id: 'p23', name: '유니버설 스튜디오 재팬', category: 'sight', address: '일본 오사카시 고노하나구 사쿠라지마 2-1-33', area: '오사카', lat: 34.6654, lng: 135.4323 },
  { id: 'p24', name: '오사카성', category: 'sight', address: '일본 오사카시 주오구 오사카조 1-1', area: '오사카', lat: 34.6873, lng: 135.5259 },
  { id: 'p25', name: '우메다 공중정원', category: 'sight', address: '일본 오사카시 기타구 오요도나카 1-1-88', area: '오사카', lat: 34.7053, lng: 135.4897 },
  { id: 'p26', name: '신사이바시', category: 'sight', address: '일본 오사카시 주오구 신사이바시스지', area: '오사카', lat: 34.6727, lng: 135.5013 },
  { id: 'p27', name: '난바 호텔', category: 'stay', address: '일본 오사카시 주오구 난바', area: '오사카', lat: 34.666, lng: 135.5012 },
  { id: 'p28', name: '헵파이브 관람차', category: 'sight', address: '일본 오사카시 기타구 가쿠다초 5-15', area: '오사카', lat: 34.7043, lng: 135.4901 },
  { id: 'p29', name: '간사이 국제공항', category: 'move', address: '일본 오사카부 이즈미사노시 센슈쿠코키타 1', area: '오사카', lat: 34.4321, lng: 135.2304 },
  // 제주
  { id: 'p30', name: '협재 해변', category: 'sight', address: '제주 제주시 한림읍 협재리', area: '제주', lat: 33.3941, lng: 126.2396 },
  { id: 'p31', name: '성산일출봉', category: 'sight', address: '제주 서귀포시 성산읍 일출로 284-12', area: '제주', lat: 33.4587, lng: 126.9423 },
  { id: 'p32', name: '오설록 티뮤지엄', category: 'cafe', address: '제주 서귀포시 안덕면 신화역사로 15', area: '제주', lat: 33.3059, lng: 126.2896 },
  { id: 'p33', name: '애월 카페거리', category: 'cafe', address: '제주 제주시 애월읍 애월해안로', area: '제주', lat: 33.463, lng: 126.309 },
  { id: 'p34', name: '제주공항', category: 'move', address: '제주 제주시 공항로 2', area: '제주', lat: 33.5104, lng: 126.4914 },
  { id: 'p35', name: '성산 해녀의집', category: 'food', address: '제주 서귀포시 성산읍 일출로', area: '제주', lat: 33.458, lng: 126.936 },
  // 부산
  { id: 'p40', name: '해운대 해변', category: 'sight', address: '부산 해운대구 우동', area: '부산', lat: 35.1587, lng: 129.1604 },
  { id: 'p41', name: '감천문화마을', category: 'sight', address: '부산 사하구 감내2로 203', area: '부산', lat: 35.0975, lng: 129.0106 },
  { id: 'p42', name: '광안리 해변', category: 'sight', address: '부산 수영구 광안해변로', area: '부산', lat: 35.1532, lng: 129.1187 },
  { id: 'p43', name: '자갈치시장', category: 'food', address: '부산 중구 자갈치해안로 52', area: '부산', lat: 35.0966, lng: 129.0306 },
  { id: 'p44', name: '전포 카페거리', category: 'cafe', address: '부산 부산진구 전포동', area: '부산', lat: 35.1583, lng: 129.0635 },
  // 도쿄 · 해외
  { id: 'p50', name: '시부야 스카이', category: 'sight', address: '일본 도쿄도 시부야구 시부야 2-24-12', area: '도쿄', lat: 35.6583, lng: 139.7016 },
  { id: 'p51', name: '오모테산도', category: 'sight', address: '일본 도쿄도 시부야구 진구마에', area: '도쿄', lat: 35.6654, lng: 139.7129 },
  { id: 'p52', name: '시모키타자와', category: 'sight', address: '일본 도쿄도 세타가야구', area: '도쿄', lat: 35.6616, lng: 139.6683 },
  { id: 'p53', name: '아사쿠사 센소지', category: 'sight', address: '일본 도쿄도 다이토구 아사쿠사 2-3-1', area: '도쿄', lat: 35.7148, lng: 139.7967 },
  { id: 'p54', name: '파리 에펠탑', category: 'sight', address: '프랑스 파리 샹 드 마르스', area: '파리', lat: 48.8584, lng: 2.2945 },
  { id: 'p55', name: '방콕 왓아룬', category: 'sight', address: '태국 방콕 왕나', area: '방콕', lat: 13.7437, lng: 100.4889 },
  // 강릉 · 경주 · 양양
  { id: 'p60', name: '강릉 안목해변', category: 'cafe', address: '강원 강릉시 창해로 14', area: '강릉', lat: 37.7716, lng: 128.9471 },
  { id: 'p61', name: '경포대', category: 'sight', address: '강원 강릉시 경포로 365', area: '강릉', lat: 37.795, lng: 128.8965 },
  { id: 'p62', name: '경주 불국사', category: 'sight', address: '경북 경주시 불국로 385', area: '경주', lat: 35.79, lng: 129.332 },
  { id: 'p63', name: '황리단길', category: 'food', address: '경북 경주시 황남동', area: '경주', lat: 35.8353, lng: 129.2105 },
  { id: 'p64', name: '양양 서피비치', category: 'sight', address: '강원 양양군 현남면 인구리', area: '양양', lat: 37.9492, lng: 128.7566 },
];

export const AREA_CENTERS: Record<string, { lat: number; lng: number; zoom: number }> = {
  성수: { lat: 37.5444, lng: 127.0557, zoom: 15 },
  서울: { lat: 37.5665, lng: 126.978, zoom: 12 },
  오사카: { lat: 34.6937, lng: 135.5023, zoom: 12 },
  제주: { lat: 33.4996, lng: 126.5312, zoom: 10 },
  부산: { lat: 35.1796, lng: 129.0756, zoom: 12 },
  도쿄: { lat: 35.6812, lng: 139.7671, zoom: 11 },
  파리: { lat: 48.8566, lng: 2.3522, zoom: 11 },
  방콕: { lat: 13.7563, lng: 100.5018, zoom: 11 },
  강릉: { lat: 37.7519, lng: 128.8761, zoom: 11 },
  경주: { lat: 35.8562, lng: 129.2247, zoom: 11 },
  양양: { lat: 38.0754, lng: 128.619, zoom: 10 },
};

const OVERSEAS_KEYWORDS = [
  '오사카', '도쿄', '파리', '방콕', '다낭', '후쿠오카', '교토', '베트남', '태국', '일본', '프랑스', '하와이', '싱가포르',
  // 사전(`data/destinations.ts`)에 없는 도시를 직접 입력해도 나라 이름만 있으면 해외로 본다.
  '미국', '영국', '독일', '이탈리아', '스페인', '포르투갈', '네덜란드', '벨기에', '오스트리아', '스위스', '그리스',
  '체코', '폴란드', '헝가리', '덴마크', '스웨덴', '노르웨이', '핀란드', '크로아티아', '러시아', '튀르키예', '터키',
  '대만', '중국', '홍콩', '마카오', '필리핀', '말레이시아', '인도네시아', '캄보디아', '라오스', '몽골', '인도', '스리랑카',
  '캐나다', '멕시코', '브라질', '아르헨티나', '호주', '뉴질랜드', '이집트', '남아프리카', '이스라엘', '사우디', '카타르',
  '아랍에미리트', '두바이', '괌', '사이판', '발리', '세부', '보라카이', '타이베이', '뉴욕', '런던', '로마', '바르셀로나',
  // 사전(data/destinations.ts)에 없어도 해외로 판정해야 하는 도시 — 카카오맵(국내 타일)으로 열리면 지도가 비어 버린다.
  '부에노스아이레스', '케이프타운', '마라케시', '울란바토르', '타슈켄트', '알마티', '도하', '리야드', '텔아비브',
  '니스', '레이캬비크', '베오그라드', '부쿠레슈티', '소피아', '키예프', '오사카', '교토', '나고야', '삿포로',
  '코타키나발루', '푸켓', '치앙마이', '나트랑', '푸꾸옥', '가오슝', '마카오', '시드니', '멜버른', '오클랜드',
];

/**
 * 목적지 문자열로 지도 중심을 추정한다.
 * 새 일정에서 고른 나라·도시 사전(`data/destinations.ts`)의 좌표를 먼저 쓰고,
 * 사전에 없는 곳은 예전처럼 화면에 있던 지역 이름으로, 그래도 모르면 서울.
 */
export function areaCenter(destination: string): { lat: number; lng: number; zoom: number } {
  const text = destination || '';
  const known = findDestination(text);
  if (known) return { lat: known.lat, lng: known.lng, zoom: known.zoom };
  for (const [key, value] of Object.entries(AREA_CENTERS)) {
    if (text.includes(key)) return value;
  }
  return AREA_CENTERS['서울'];
}

/** 나라·도시 사전이 아는 곳이면 그 판정을, 모르면 예전 키워드 사전을 쓴다. */
export function isOverseas(destination: string): boolean {
  const known = findDestination(destination);
  if (known) return known.scope === 'overseas';
  return OVERSEAS_KEYWORDS.some((word) => (destination || '').includes(word));
}

export function searchPlaces(query: string, limit = 6): PlaceResult[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return PLACES.filter(
    (p) =>
      p.name.toLowerCase().includes(q) ||
      p.area.toLowerCase().includes(q) ||
      p.address.toLowerCase().includes(q),
  ).slice(0, limit);
}

/** 두 좌표 사이 거리(km) — 하버사인. 반경 판정에 쓴다. */
export function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * 기준 좌표에서 가까운 순서로 정렬한 추천 스팟 — **반경(maxKm) 안에 있는 것만**.
 *
 * 사전(PLACES)은 국내·일본 몇 곳뿐이라, 반경을 두지 않으면 레이캬비크·코론 지도에서도
 * '가장 가까운' 파리 에펠탑·방콕 왓아룬이 '주변 추천 스팟'으로 떴다(v22.6 교차검증 지적).
 * 근처에 아는 곳이 없으면 빈 배열을 돌려주고, 화면은 추천 대신 지도에서 직접 고르게 안내한다.
 */
export function nearbyPlaces(lat: number, lng: number, limit = 6, maxKm = 40): PlaceResult[] {
  return PLACES
    .map((p) => ({ p, km: distanceKm(lat, lng, p.lat, p.lng) }))
    .filter((row) => row.km <= maxKm)
    .sort((a, b) => a.km - b.km)
    .slice(0, limit)
    .map((row) => row.p);
}

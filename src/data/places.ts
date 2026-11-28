import type { ItemCategory } from '../types';

export interface PlaceResult {
  id: string;
  name: string;
  category: ItemCategory;
  address: string;
  area: string;
}

export const PLACES: PlaceResult[] = [
  // 서울 · 성수
  { id: 'p1', name: '어니언 성수', category: 'cafe', address: '서울 성동구 아차산로9길 8', area: '성수' },
  { id: 'p2', name: '대림창고', category: 'cafe', address: '서울 성동구 성수이로 78', area: '성수' },
  { id: 'p3', name: '서울숲', category: 'sight', address: '서울 성동구 뚝섬로 273', area: '성수' },
  { id: 'p4', name: '뚝섬한강공원', category: 'sight', address: '서울 광진구 자양동 704-1', area: '성수' },
  { id: 'p5', name: '연무장길', category: 'food', address: '서울 성동구 연무장길', area: '성수' },
  { id: 'p6', name: '성수동 돈카츠', category: 'food', address: '서울 성동구 성수이로7길', area: '성수' },
  // 서울 기타
  { id: 'p7', name: '광장시장', category: 'food', address: '서울 종로구 창경궁로 88', area: '서울' },
  { id: 'p8', name: '익선동 한옥거리', category: 'sight', address: '서울 종로구 익선동', area: '서울' },
  { id: 'p9', name: '경복궁', category: 'sight', address: '서울 종로구 사직로 161', area: '서울' },
  { id: 'p10', name: '국립중앙박물관', category: 'sight', address: '서울 용산구 서빙고로 137', area: '서울' },
  { id: 'p11', name: '여의도 한강공원', category: 'sight', address: '서울 영등포구 여의동로 330', area: '서울' },
  { id: 'p12', name: '더현대 서울', category: 'sight', address: '서울 영등포구 여의대로 108', area: '서울' },
  { id: 'p13', name: '성수 카페 거리', category: 'cafe', address: '서울 성동구 성수동2가', area: '성수' },
  { id: 'p14', name: '서울숲 갤러리', category: 'sight', address: '서울 성동구 서울숲2길 32-14', area: '성수' },
  // 오사카
  { id: 'p20', name: '도톤보리', category: 'sight', address: '일본 오사카시 주오구 도톤보리', area: '오사카' },
  { id: 'p21', name: '구로몬 시장', category: 'food', address: '일본 오사카시 주오구 니혼바시 2초메', area: '오사카' },
  { id: 'p22', name: '오코노미야키 미즈노', category: 'food', address: '일본 오사카시 주오구 도톤보리 1-4-15', area: '오사카' },
  { id: 'p23', name: '유니버설 스튜디오 재팬', category: 'sight', address: '일본 오사카시 고노하나구 사쿠라지마 2-1-33', area: '오사카' },
  { id: 'p24', name: '오사카성', category: 'sight', address: '일본 오사카시 주오구 오사카조 1-1', area: '오사카' },
  { id: 'p25', name: '우메다 공중정원', category: 'sight', address: '일본 오사카시 기타구 오요도나카 1-1-88', area: '오사카' },
  { id: 'p26', name: '신사이바시', category: 'sight', address: '일본 오사카시 주오구 신사이바시스지', area: '오사카' },
  { id: 'p27', name: '난바 호텔', category: 'stay', address: '일본 오사카시 주오구 난바', area: '오사카' },
  { id: 'p28', name: '헵파이브 관람차', category: 'sight', address: '일본 오사카시 기타구 가쿠다초 5-15', area: '오사카' },
  // 제주
  { id: 'p30', name: '협재 해변', category: 'sight', address: '제주 제주시 한림읍 협재리', area: '제주' },
  { id: 'p31', name: '성산일출봉', category: 'sight', address: '제주 서귀포시 성산읍 일출로 284-12', area: '제주' },
  { id: 'p32', name: '오설록 티뮤지엄', category: 'cafe', address: '제주 서귀포시 안덕면 신화역사로 15', area: '제주' },
  { id: 'p33', name: '애월 카페거리', category: 'cafe', address: '제주 제주시 애월읍 애월해안로', area: '제주' },
  { id: 'p34', name: '제주공항', category: 'move', address: '제주 제주시 공항로 2', area: '제주' },
  // 부산
  { id: 'p40', name: '해운대 해변', category: 'sight', address: '부산 해운대구 우동', area: '부산' },
  { id: 'p41', name: '감천문화마을', category: 'sight', address: '부산 사하구 감내2로 203', area: '부산' },
  { id: 'p42', name: '광안리 해변', category: 'sight', address: '부산 수영구 광안해변로', area: '부산' },
  { id: 'p43', name: '자갈치시장', category: 'food', address: '부산 중구 자갈치해안로 52', area: '부산' },
];

export function searchPlaces(query: string, limit = 6): PlaceResult[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return PLACES.filter(
    (p) => p.name.toLowerCase().includes(q) || p.area.includes(q) || p.address.includes(q),
  ).slice(0, limit);
}

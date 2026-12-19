import type { ItemCategory } from '../types';
import { findDestination } from '../data/destinations';
import { destinationOverseas } from './mapScope';

/**
 * 빈 일정 '추천 랜드마크 1탭 추가' — 무료 로컬 큐레이션(v23.80 ①).
 *
 * 왜 필요한가
 *  - 3자 외부 평가가 세 회차 연속 1순위로 꼽은 지적: 첫 일정이 비어 있으면 '무엇을 어디서
 *    담아야 하는지' 막막하다. 검색·지도 중 하나를 거쳐야 첫 장소가 생겼다.
 *  - 자동 시드(보류 항목: 빈 화면 샘플 일정 1탭 체험·데모 가상 일행 시드)는 건드리지 않는다.
 *    여기서는 **사용자가 직접 누른** 인기 장소 칩만 그 자리에서 항목 1개로 담는다.
 *
 * 원칙
 *  - 외부 호출 0 · API 키 0 — 좌표를 직접 적어 둔 정적 목록(무료 범위).
 *  - 목적지(도시)에 맞는 3곳만 보여 준다. 모르는 해외 도시는 억지로 서울을 권하지 않는다(빈 배열).
 *  - 국내 목적지가 비어 있거나 사전에 없는 동네(예: '성수동')면 서울 추천으로 안내한다.
 */
export interface LandmarkSuggestion {
  id: string;
  title: string;
  titleEn: string;
  address: string;
  addressEn: string;
  lat: number;
  lng: number;
  category: ItemCategory;
}

const LANDMARKS: Record<string, LandmarkSuggestion[]> = {
  seoul: [
    { id: 'seoul-gyeongbokgung', title: '경복궁', titleEn: 'Gyeongbokgung Palace', address: '서울 종로구 사직로 161', addressEn: '161 Sajik-ro, Jongno-gu, Seoul', lat: 37.5796, lng: 126.977, category: 'sight' },
    { id: 'seoul-forest', title: '서울숲', titleEn: 'Seoul Forest', address: '서울 성동구 뚝섬로 273', addressEn: '273 Ttukseom-ro, Seongdong-gu, Seoul', lat: 37.5444, lng: 127.0374, category: 'sight' },
    { id: 'seoul-museum', title: '국립중앙박물관', titleEn: 'National Museum of Korea', address: '서울 용산구 서빙고로 137', addressEn: '137 Seobinggo-ro, Yongsan-gu, Seoul', lat: 37.5239, lng: 126.9803, category: 'sight' },
  ],
  busan: [
    { id: 'busan-haeundae', title: '해운대 해변', titleEn: 'Haeundae Beach', address: '부산 해운대구 우동', addressEn: 'U-dong, Haeundae-gu, Busan', lat: 35.1587, lng: 129.1604, category: 'sight' },
    { id: 'busan-gamcheon', title: '감천문화마을', titleEn: 'Gamcheon Culture Village', address: '부산 사하구 감내2로 203', addressEn: '203 Gamnae 2-ro, Saha-gu, Busan', lat: 35.0975, lng: 129.0106, category: 'sight' },
    { id: 'busan-gwangalli', title: '광안리 해변', titleEn: 'Gwangalli Beach', address: '부산 수영구 광안해변로', addressEn: 'Gwanganhaebyeon-ro, Suyeong-gu, Busan', lat: 35.1532, lng: 129.1187, category: 'sight' },
  ],
  jeju: [
    { id: 'jeju-seongsan', title: '성산일출봉', titleEn: 'Seongsan Ilchulbong', address: '제주 서귀포시 성산읍 일출로 284-12', addressEn: '284-12 Ilchul-ro, Seongsan-eup, Seogwipo-si, Jeju', lat: 33.4587, lng: 126.9423, category: 'sight' },
    { id: 'jeju-hyeopjae', title: '협재 해변', titleEn: 'Hyeopjae Beach', address: '제주 제주시 한림읍 협재리', addressEn: 'Hyeopjae-ri, Hallim-eup, Jeju-si, Jeju', lat: 33.3941, lng: 126.2396, category: 'sight' },
    { id: 'jeju-osulloc', title: '오설록 티뮤지엄', titleEn: 'Osulloc Tea Museum', address: '제주 서귀포시 안덕면 신화역사로 15', addressEn: '15 Sinhwayeoksa-ro, Andeok-myeon, Seogwipo-si, Jeju', lat: 33.3059, lng: 126.2896, category: 'cafe' },
  ],
  gangneung: [
    { id: 'gangneung-gyeongpo', title: '경포대', titleEn: 'Gyeongpodae', address: '강원 강릉시 경포로 365', addressEn: '365 Gyeongpo-ro, Gangneung-si, Gangwon', lat: 37.795, lng: 128.8965, category: 'sight' },
    { id: 'gangneung-anmok', title: '강릉 안목해변', titleEn: 'Anmok Beach', address: '강원 강릉시 창해로 14', addressEn: '14 Changhae-ro, Gangneung-si, Gangwon', lat: 37.7716, lng: 128.9471, category: 'cafe' },
    { id: 'gangneung-ojiukheon', title: '오죽헌', titleEn: 'Ojukheon', address: '강원 강릉시 율곡로 3139', addressEn: '3139 Yulgok-ro, Gangneung-si, Gangwon', lat: 37.7794, lng: 128.8786, category: 'sight' },
  ],
  gyeongju: [
    { id: 'gyeongju-bulguksa', title: '경주 불국사', titleEn: 'Bulguksa Temple', address: '경북 경주시 불국로 385', addressEn: '385 Bulguk-ro, Gyeongju-si, Gyeongbuk', lat: 35.79, lng: 129.332, category: 'sight' },
    { id: 'gyeongju-cheomseongdae', title: '첨성대', titleEn: 'Cheomseongdae', address: '경북 경주시 인왕동', addressEn: 'Inwang-dong, Gyeongju-si, Gyeongbuk', lat: 35.8347, lng: 129.2166, category: 'sight' },
    { id: 'gyeongju-hwangnidan', title: '황리단길', titleEn: 'Hwangnidan-gil', address: '경북 경주시 황남동', addressEn: 'Hwangnam-dong, Gyeongju-si, Gyeongbuk', lat: 35.8353, lng: 129.2105, category: 'food' },
  ],
  yangyang: [
    { id: 'yangyang-surfyy', title: '양양 서피비치', titleEn: 'Surfyy Beach', address: '강원 양양군 현남면 인구리', addressEn: 'Ingu-ri, Hyeonnam-myeon, Yangyang-gun, Gangwon', lat: 37.9492, lng: 128.7566, category: 'sight' },
    { id: 'yangyang-naksansa', title: '낙산사', titleEn: 'Naksansa Temple', address: '강원 양양군 강현면 낙산사로 100', addressEn: '100 Naksansa-ro, Ganghyeon-myeon, Yangyang-gun, Gangwon', lat: 38.1247, lng: 128.6268, category: 'sight' },
    { id: 'yangyang-hajodae', title: '하조대 해수욕장', titleEn: 'Hajodae Beach', address: '강원 양양군 현북면 하조대해안길', addressEn: 'Hajodaehaean-gil, Hyeonbuk-myeon, Yangyang-gun, Gangwon', lat: 38.0242, lng: 128.7251, category: 'sight' },
  ],
  osaka: [
    { id: 'osaka-dotonbori', title: '도톤보리', titleEn: 'Dotonbori', address: '일본 오사카시 주오구 도톤보리', addressEn: 'Dotonbori, Chuo-ku, Osaka', lat: 34.6687, lng: 135.5013, category: 'sight' },
    { id: 'osaka-castle', title: '오사카성', titleEn: 'Osaka Castle', address: '일본 오사카시 주오구 오사카조 1-1', addressEn: '1-1 Osakajo, Chuo-ku, Osaka', lat: 34.6873, lng: 135.5259, category: 'sight' },
    { id: 'osaka-usj', title: '유니버설 스튜디오 재팬', titleEn: 'Universal Studios Japan', address: '일본 오사카시 고노하나구 사쿠라지마 2-1-33', addressEn: '2-1-33 Sakurajima, Konohana-ku, Osaka', lat: 34.6654, lng: 135.4323, category: 'sight' },
  ],
  tokyo: [
    { id: 'tokyo-shibuya-sky', title: '시부야 스카이', titleEn: 'Shibuya Sky', address: '일본 도쿄도 시부야구 시부야 2-24-12', addressEn: '2-24-12 Shibuya, Shibuya-ku, Tokyo', lat: 35.6583, lng: 139.7016, category: 'sight' },
    { id: 'tokyo-sensoji', title: '아사쿠사 센소지', titleEn: 'Senso-ji Temple', address: '일본 도쿄도 다이토구 아사쿠사 2-3-1', addressEn: '2-3-1 Asakusa, Taito-ku, Tokyo', lat: 35.7148, lng: 139.7967, category: 'sight' },
    { id: 'tokyo-omotesando', title: '오모테산도', titleEn: 'Omotesando', address: '일본 도쿄도 시부야구 진구마에', addressEn: 'Jingumae, Shibuya-ku, Tokyo', lat: 35.6654, lng: 139.7129, category: 'sight' },
  ],
  kyoto: [
    { id: 'kyoto-fushimi', title: '후시미 이나리 타이샤', titleEn: 'Fushimi Inari Taisha', address: '일본 교토시 후시미구 후카쿠사 유우오인초 68', addressEn: '68 Fukakusa Yabunouchicho, Fushimi-ku, Kyoto', lat: 34.9671, lng: 135.7727, category: 'sight' },
    { id: 'kyoto-kiyomizu', title: '기요미즈데라', titleEn: 'Kiyomizu-dera', address: '일본 교토시 히가시야마구 기요미즈 1-294', addressEn: '1-294 Kiyomizu, Higashiyama-ku, Kyoto', lat: 34.9949, lng: 135.785, category: 'sight' },
    { id: 'kyoto-arashiyama', title: '아라시야마 대나무숲', titleEn: 'Arashiyama Bamboo Grove', address: '일본 교토시 우쿄구 사가노 오구라이야마초', addressEn: 'Sagaogurayama Tabuchiyamacho, Ukyo-ku, Kyoto', lat: 35.017, lng: 135.6714, category: 'sight' },
  ],
  fukuoka: [
    { id: 'fukuoka-canalcity', title: '캐널시티 하카타', titleEn: 'Canal City Hakata', address: '일본 후쿠오카시 하카타구 스미요시 1-2', addressEn: '1-2 Sumiyoshi, Hakata-ku, Fukuoka', lat: 33.5897, lng: 130.4107, category: 'sight' },
    { id: 'fukuoka-ohori', title: '오호리 공원', titleEn: 'Ohori Park', address: '일본 후쿠오카시 주오구 오호리코엔 1-2', addressEn: '1-2 Ohorikoen, Chuo-ku, Fukuoka', lat: 33.5858, lng: 130.382, category: 'sight' },
    { id: 'fukuoka-tower', title: '후쿠오카 타워', titleEn: 'Fukuoka Tower', address: '일본 후쿠오카시 사와라구 모모치하마 2-3-26', addressEn: '2-3-26 Momochihama, Sawara-ku, Fukuoka', lat: 33.5933, lng: 130.3516, category: 'sight' },
  ],
  paris: [
    { id: 'paris-eiffel', title: '파리 에펠탑', titleEn: 'Eiffel Tower', address: '프랑스 파리 샹 드 마르스', addressEn: 'Champ de Mars, Paris', lat: 48.8584, lng: 2.2945, category: 'sight' },
    { id: 'paris-louvre', title: '루브르 박물관', titleEn: 'Louvre Museum', address: '프랑스 파리 뤼 드 리볼리', addressEn: 'Rue de Rivoli, Paris', lat: 48.8606, lng: 2.3376, category: 'sight' },
    { id: 'paris-arc', title: '개선문', titleEn: 'Arc de Triomphe', address: '프랑스 파리 플라스 드 샤를 드골', addressEn: 'Place Charles de Gaulle, Paris', lat: 48.8738, lng: 2.295, category: 'sight' },
  ],
  bangkok: [
    { id: 'bangkok-arun', title: '방콕 왓아룬', titleEn: 'Wat Arun', address: '태국 방콕 왕나', addressEn: 'Wang Na, Bangkok', lat: 13.7437, lng: 100.4889, category: 'sight' },
    { id: 'bangkok-pho', title: '왓포', titleEn: 'Wat Pho', address: '태국 방콕 프라 나콘', addressEn: 'Phra Nakhon, Bangkok', lat: 13.7514, lng: 100.4927, category: 'sight' },
    { id: 'bangkok-khaosan', title: '카오산로드', titleEn: 'Khaosan Road', address: '태국 방콕 타논 카오산', addressEn: 'Thanon Khaosan, Bangkok', lat: 13.7589, lng: 100.4972, category: 'sight' },
  ],
  danang: [
    { id: 'danang-mykhe', title: '미케 비치', titleEn: 'My Khe Beach', address: '베트남 다낭 응우하인선', addressEn: 'Vo Nguyen Giap St, Da Nang', lat: 16.0544, lng: 108.247, category: 'sight' },
    { id: 'danang-bana', title: '바나힐', titleEn: 'Ba Na Hills', address: '베트남 다낭 호아닌', addressEn: 'Hoa Ninh, Hoa Vang, Da Nang', lat: 15.9977, lng: 107.988, category: 'sight' },
    { id: 'danang-cathedral', title: '다낭 대성당', titleEn: 'Da Nang Cathedral', address: '베트남 다낭 쩐푸', addressEn: '156 Tran Phu, Da Nang', lat: 16.0667, lng: 108.2246, category: 'sight' },
  ],
  singapore: [
    { id: 'singapore-mbs', title: '마리나 베이 샌즈', titleEn: 'Marina Bay Sands', address: '싱가포르 베이프런트 애비뉴 10', addressEn: '10 Bayfront Ave, Singapore', lat: 1.2834, lng: 103.8607, category: 'sight' },
    { id: 'singapore-gardens', title: '가든스 바이 더 베이', titleEn: 'Gardens by the Bay', address: '싱가포르 마리나 가든스 드라이브 18', addressEn: '18 Marina Gardens Dr, Singapore', lat: 1.2816, lng: 103.8636, category: 'sight' },
    { id: 'singapore-merlion', title: '멀라이언', titleEn: 'Merlion Park', address: '싱가포르 원 풀러턴', addressEn: '1 Fullerton Rd, Singapore', lat: 1.2868, lng: 103.8545, category: 'sight' },
  ],
  taipei: [
    { id: 'taipei-101', title: '타이베이 101', titleEn: 'Taipei 101', address: '대만 타이베이시 신이구 신이로 5단 7호', addressEn: 'No. 7, Sec. 5, Xinyi Rd, Taipei', lat: 25.0339, lng: 121.5645, category: 'sight' },
    { id: 'taipei-ximending', title: '시먼딩', titleEn: 'Ximending', address: '대만 타이베이시 완화구', addressEn: 'Wanhua District, Taipei', lat: 25.0421, lng: 121.5075, category: 'sight' },
    { id: 'taipei-jiufen', title: '지우펀', titleEn: 'Jiufen Old Street', address: '대만 신베이시 루이팡구 지우펀', addressEn: 'Jiufen, Ruifang District, New Taipei', lat: 25.1096, lng: 121.8446, category: 'sight' },
  ],
};

/** 빈 일정 추천에 쓸 도시 id — 모르면 null(해외 미지 도시는 추천하지 않는다). */
export function landmarkCityOf(destination?: string | null): string | null {
  const text = (destination ?? '').trim();
  const dest = findDestination(text);
  if (dest) return dest.countryLevel ? null : dest.id;
  if (!text || !destinationOverseas(text)) return 'seoul';
  return null;
}

/** 목적지에 맞는 추천 랜드마크(최대 limit=3). 외부 호출 없음. */
export function suggestLandmarks(destination?: string | null, limit = 3): LandmarkSuggestion[] {
  const city = landmarkCityOf(destination);
  if (!city) return [];
  return (LANDMARKS[city] ?? []).slice(0, Math.max(0, limit));
}

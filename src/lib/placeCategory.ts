import type { ItemCategory } from '../types';

/**
 * 장소 이름만 보고 카테고리를 짐작한다 (v21 후속 UX).
 *
 * 지도에 없는 '내 장소 직접 입력'은 카테고리 기본값이 늘 '기타'라서
 * 카페·숙소를 넣어도 타임라인에 같은 회색 카드로만 보였다.
 * 이름에 흔한 낱말이 있으면 그 카테고리를 골라 두고, 사용자가 직접 고르면 그 선택을 따른다.
 *
 * v23.22: 해외(Photon·OSM) 결과가 **전부 '명소'**로 찍히던 문제를 고치며
 *         현지어(일본어·중국어·태국어·베트남어)·영문 업종 낱말과 OSM 태그 분류를 함께 본다.
 */

const KEYWORDS: { category: ItemCategory; words: string[] }[] = [
  {
    category: 'cafe',
    words: [
      '카페', '커피', 'coffee', 'cafe', 'café', '스타벅스', '투썸', '이디야', '메가커피', '컴포즈', '빽다방',
      '베이커리', '빵집', '디저트', '브런치', 'bakery', 'dessert', 'brunch', 'espresso', 'roastery', 'tea house',
      '喫茶', 'コーヒー', 'カフェ', '咖啡', '咖啡馆', 'คาเฟ่', 'quán cà phê', 'kahve',
    ],
  },
  {
    category: 'food',
    words: [
      '식당', '맛집', '국밥', '고기', '삼겹', '곱창', '막창', '횟집', '초밥', '스시', '라멘', '우동', '분식', '김밥', '치킨', '피자',
      '버거', '술집', '포차', '이자카야', '정식', '뷔페', '갈비', '냉면', '칼국수', '식사', 'restaurant', 'dinner', 'lunch',
      'ramen', 'sushi', 'izakaya', 'yakitori', 'yakiniku', 'soba', 'udon', 'tempura', 'noodle', 'noodles', 'burger',
      'pizza', 'bbq', 'barbecue', 'steak', 'bistro', 'trattoria', 'osteria', 'tapas', 'diner', 'eatery', 'food court',
      'taqueria', 'curry', 'dumpling', 'dim sum', 'pho', 'pad thai', 'kebab', 'falafel', 'breakfast', 'brasserie',
      'ラーメン', '寿司', 'すし', '焼肉', '居酒屋', 'うどん', 'そば', '天ぷら', 'とんかつ', '定食', '食堂', 'レストラン',
      '拉麺', '餐廳', '餐厅', '火鍋', '小籠包', 'ร้านอาหาร', 'ก๋วยเตี๋ยว', 'nhà hàng', 'quán ăn', 'phở',
    ],
  },
  {
    category: 'sight',
    words: [
      '전망', '해변', '해수욕장', '공원', '박물관', '미술관', '사찰', '궁', '타워', '광장', '시장', '관광', '전시', '폭포', '온천',
      'beach', 'park', 'museum', 'gallery', 'shrine', 'temple', 'castle', 'palace', 'tower', 'observatory', 'garden',
      'attraction', 'viewpoint', 'landmark', 'monument', 'waterfall', 'onsen', 'aquarium', 'zoo', 'square', 'plaza', 'market',
      'cathedral', 'church', 'mosque', 'ruins', 'memorial', 'lookout', 'trail', 'island', 'lake',
      '城', '公園', '神社', '寺', '寺廟', '美術館', '博物館', '展望', 'タワー', '市場', '温泉', '水族館', '動物園',
      '景區', '景区', '公园', '博物馆', '寺庙', '观景台', 'วัด', 'พระราชวัง', 'อุทยาน', 'chùa', 'bảo tàng',
    ],
  },
  {
    category: 'stay',
    words: [
      '호텔', '숙소', '리조트', '게스트하우스', '펜션', '모텔', '민박', '에어비앤비', 'hotel', 'stay', 'hostel',
      'guesthouse', 'guest house', 'resort', 'ryokan', 'onsen hotel', 'inn', 'motel', 'apartment hotel', 'villa',
      'airbnb', 'lodge', 'hanok', 'ホテル', '旅館', '民宿', '酒店', '호스텔', 'โรงแรม', 'khách sạn',
    ],
  },
  {
    // '역'처럼 한 글자 낱말이 섞여 있어 맨 뒤에서 본다("강남역 맛집"은 식당이 먼저).
    category: 'move',
    words: [
      '공항', '터미널', '정류장', '지하철', '버스', '택시', '역', 'airport', 'station', 'terminal', 'subway', 'metro',
      'bus stop', 'train station', 'ferry', 'port', 'harbor', 'harbour', '空港', '駅', 'バスターミナル',
      '机场', '车站', '碼頭', '駅前', 'สนามบิน', 'สถานี', 'sân bay', 'ga tàu',
    ],
  },
];

/**
 * OSM 태그로 분류한다 — Photon·Nominatim 이 주는 `osm_key`·`osm_value`.
 * 이름에 업종 낱말이 없어도(예: '一蘭 道頓堀店', 'Kuromon Ichiba') 실제 업종을 알 수 있다.
 */
export function categoryFromOsm(osmKey?: string | null, osmValue?: string | null): ItemCategory | null {
  const key = (osmKey ?? '').trim().toLowerCase();
  const value = (osmValue ?? '').trim().toLowerCase();
  if (!key) return null;
  if (key === 'amenity') {
    if (['restaurant', 'fast_food', 'food_court', 'canteen', 'pub', 'biergarten'].includes(value)) return 'food';
    if (['cafe', 'ice_cream', 'coffee'].includes(value)) return 'cafe';
    if (['bar', 'nightclub', 'casino'].includes(value)) return 'etc';
    if (['bus_station', 'taxi', 'ferry_terminal', 'parking', 'fuel', 'car_rental', 'bicycle_rental'].includes(value)) return 'move';
    if (['place_of_worship', 'theatre', 'arts_centre', 'cinema', 'planetarium', 'library'].includes(value)) return 'sight';
  }
  if (key === 'tourism') {
    if (['hotel', 'motel', 'hostel', 'guest_house', 'apartment', 'chalet', 'resort', 'camp_site', 'caravan_site'].includes(value)) return 'stay';
    if (['attraction', 'museum', 'gallery', 'viewpoint', 'theme_park', 'zoo', 'aquarium', 'artwork', 'information'].includes(value)) return 'sight';
  }
  if (key === 'shop') {
    // 쇼핑은 별도 카테고리가 없다 — '기타'로 두고 아이콘만 중립으로.
    if (['bakery', 'pastry', 'confectionery', 'deli', 'greengrocer', 'butcher', 'seafood'].includes(value)) return 'food';
    if (['coffee', 'tea'].includes(value)) return 'cafe';
    return 'etc';
  }
  if (key === 'leisure') {
    if (['park', 'garden', 'nature_reserve', 'beach_resort', 'water_park'].includes(value)) return 'sight';
  }
  if (key === 'natural') return 'sight';
  if (key === 'historic') return 'sight';
  if (key === 'railway') {
    if (['station', 'halt', 'subway_entrance', 'tram_stop'].includes(value)) return 'move';
  }
  if (key === 'aeroway') return 'move';
  if (key === 'public_transport') return 'move';
  if (key === 'place') return 'etc';
  if (key === 'highway') {
    // 도로·골목은 장소가 아니다 — 핀으로 찍으면 엉뚱한 위치가 된다.
    return 'move';
  }
  return null;
}

/** 이름에서 카테고리를 짐작한다. 확실한 낱말이 없으면 null(기존 선택 유지). */
export function guessCategory(text: string): ItemCategory | null {
  const value = (text ?? '').trim().toLowerCase();
  if (!value) return null;
  for (const row of KEYWORDS) {
    if (row.words.some((word) => value.includes(word.toLowerCase()))) return row.category;
  }
  return null;
}

/** 이름 + OSM 태그를 함께 본 분류 — 이름이 일반적이면 태그를, 태그가 없으면 이름을 쓴다. */
export function categoryOfPlace(
  name: string,
  osm?: { osmKey?: string | null; osmValue?: string | null } | null,
): ItemCategory | null {
  return guessCategory(name) ?? categoryFromOsm(osm?.osmKey, osm?.osmValue);
}

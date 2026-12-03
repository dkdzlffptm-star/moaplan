import type { ItemCategory } from '../types';

/**
 * 장소 이름만 보고 카테고리를 짐작한다 (v21 후속 UX).
 *
 * 지도에 없는 '내 장소 직접 입력'은 카테고리 기본값이 늘 '기타'라서
 * 카페·숙소를 넣어도 타임라인에 같은 회색 카드로만 보였다.
 * 이름에 흔한 낱말이 있으면 그 카테고리를 골라 두고, 사용자가 직접 고르면 그 선택을 따른다.
 */

const KEYWORDS: { category: ItemCategory; words: string[] }[] = [
  {
    category: 'cafe',
    words: ['카페', '커피', 'coffee', 'cafe', '스타벅스', '투썸', '이디야', '메가커피', '컴포즈', '빽다방', '베이커리', '빵집', '디저트', '브런치'],
  },
  {
    category: 'food',
    words: [
      '식당', '맛집', '국밥', '고기', '삼겹', '곱창', '막창', '횟집', '초밥', '스시', '라멘', '우동', '분식', '김밥', '치킨', '피자',
      '버거', '술집', '포차', '이자카야', '정식', '뷔페', '갈비', '냉면', '칼국수', '식사', 'restaurant', 'dinner', 'lunch',
    ],
  },
  {
    category: 'sight',
    words: ['전망', '해변', '해수욕장', '공원', '박물관', '미술관', '사찰', '궁', '타워', '광장', '시장', '관광', '전시', '폭포', '온천', 'beach', 'park', 'museum'],
  },
  {
    category: 'stay',
    words: ['호텔', '숙소', '리조트', '게스트하우스', '펜션', '모텔', '민박', '에어비앤비', 'hotel', 'stay'],
  },
  {
    // '역'처럼 한 글자 낱말이 섞여 있어 맨 뒤에서 본다("강남역 맛집"은 식당이 먼저).
    category: 'move',
    words: ['공항', '터미널', '정류장', '지하철', '버스', '택시', '역', 'airport', 'station'],
  },
];

/** 이름에서 카테고리를 짐작한다. 확실한 낱말이 없으면 null(기존 선택 유지). */
export function guessCategory(text: string): ItemCategory | null {
  const value = (text ?? '').trim().toLowerCase();
  if (!value) return null;
  for (const row of KEYWORDS) {
    if (row.words.some((word) => value.includes(word.toLowerCase()))) return row.category;
  }
  return null;
}

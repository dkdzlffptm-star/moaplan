import { CurrencyCode, CURRENCY_RATES } from '../types';

/**
 * 기존 destinationOverseas 함수 (유지 및 활용)
 */
export function destinationOverseas(destination?: string): boolean {
  if (!destination || !destination.trim()) return false;
  const d = destination.trim().toLowerCase();

  const domesticKeywords = [
    '한국', '대한민국', '서울', '부산', '제주', '인천', '대구', '대전', '광주', '울산', '세종',
    '경기', '강원', '충북', '충남', '전북', '전남', '경북', '경남',
    '성수', '홍대', '강남', '이태원', '잠실', '여의도', '해운대', '광안리', '서귀포',
    '경주', '전주', '여수', '속초', '강릉', '양양', '춘천', '가평', '수원', '송파', '이천',
  ];
  if (domesticKeywords.some((kw) => d.includes(kw))) return false;

  const overseasKeywords = [
    '일본', '도쿄', '오사카', '교토', '후쿠오카', '삿포로', '오키나와', '나고야', '나라', '고베', '유후인', '벳푸',
    '미국', '뉴욕', 'la', '로스앤젤레스', '하와이', '괌', '사이판', '샌프란시스코', '라스베가스', '시애틀',
    '프랑스', '파리', '이탈리아', '로마', '밀라노', '베네치아', '피렌체', '스페인', '바르셀로나', '마드리드',
    '독일', '베를린', '뮌헨', '영국', '런던', '스위스', '유럽', '체코', '프라하', '오스트리아', '비엔나',
    '중국', '상하이', '베이징', '칭다오', '광저우', '선전', '장가계',
    '홍콩', '마카오',
    '태국', '방콕', '푸켓', '치앙마이', '파타야', '끄라비',
    '베트남', '하노이', '다낭', '호치민', '나트랑', '푸꾸옥', '달랏', '호이안',
    '대만', '타이베이', '가오슝', '타이중',
    '싱가포르', '말레이시아', '쿠알라룸푸르', '코타키나발루', '인도네시아', '발리', '자카르타',
    '필리핀', '세부', '보라카이', '마닐라', '보홀',
    '호주', '시드니', '멜버른', '뉴질랜드', '캐나다', '밴쿠버', '토론토',
  ];
  if (overseasKeywords.some((kw) => d.includes(kw))) return true;

  // 영문(라틴 문자)이 2글자 이상 포함된 목적지는 해외로 간주
  if (/[a-zA-Z]{2,}/.test(d)) return true;

  return false;
}

const DESTINATION_CURRENCY_RULES: Array<{ keywords: string[]; currency: CurrencyCode }> = [
  { keywords: ['일본', '도쿄', '오사카', '교토', '후쿠오카', '삿포로', '오키나와', '나고야', '나라', '고베', '유후인', '벳푸'], currency: 'JPY' },
  { keywords: ['미국', '뉴욕', 'la', '로스앤젤레스', '하와이', '괌', '사이판', '샌프란시스코', '라스베가스'], currency: 'USD' },
  { keywords: ['프랑스', '파리', '이탈리아', '로마', '밀라노', '베네치아', '스페인', '바르셀로나', '독일', '베를린', '뮌헨', '유럽', '오스트리아', '비엔나'], currency: 'EUR' },
  { keywords: ['중국', '상하이', '베이징', '칭다오', '광저우', '선전'], currency: 'CNY' },
  { keywords: ['홍콩'], currency: 'HKD' },
  { keywords: ['태국', '방콕', '푸켓', '치앙마이', '파타야'], currency: 'THB' },
  { keywords: ['베트남', '하노이', '다낭', '호치민', '나트랑', '푸꾸옥', '달랏'], currency: 'VND' },
  { keywords: ['대만', '타이베이', '가오슝', '타이중'], currency: 'TWD' },
  { keywords: ['싱가포르'], currency: 'SGD' },
];

/**
 * 목적지 문자열로부터 기본 통화 코드를 추론한다.
 * 국내이거나 빈 값이면 'KRW', 매핑되지 않은 해외 목적지는 'USD' 반환.
 */
export function inferCurrencyFromDestination(destination?: string): CurrencyCode {
  if (!destination || !destination.trim()) return 'KRW';
  const d = destination.trim().toLowerCase();

  if (!destinationOverseas(d)) return 'KRW';

  for (const rule of DESTINATION_CURRENCY_RULES) {
    if (rule.keywords.some((kw) => d.includes(kw))) {
      // types.ts의 CURRENCY_RATES에 정의된 통화인지 안전 확인
      if (rule.currency in CURRENCY_RATES) {
        return rule.currency;
      }
    }
  }

  return 'USD';
}
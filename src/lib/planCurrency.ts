import { CURRENCY_RATES } from '../types';
import { findDestination } from '../data/destinations';
import { destinationOverseas } from './mapScope';

/**
 * 목적지 문자열로 여행 통화를 추정한다.
 *
 * '여행' 종류 일정이면 무조건 JPY로 잡던 기본값 때문에, 서울(국내) 일정에도 ¥ 환율 바가 뜨고
 * N빵에 18,000(원)을 넣으면 169,200원으로 환산되는 문제가 있었다(v16 QA).
 * 목적지에 나라·도시 이름이 있으면 그 통화, 국내면 KRW, 해외인데 모르면 USD.
 */
const DESTINATION_CURRENCY: Array<{ currency: string; words: string[] }> = [
  { currency: 'JPY', words: ['일본', '도쿄', '오사카', '교토', '후쿠오카', '삿포로', '오키나와', '나고야', '나라', '시부야', '신주쿠', '유니버설', 'japan', 'tokyo', 'osaka', 'kyoto', 'fukuoka', 'sapporo', 'okinawa'] },
  { currency: 'USD', words: ['미국', '뉴욕', '로스앤젤레스', '엘에이', '하와이', '괌', '사이판', '라스베가스', '샌프란시스코', 'usa', 'new york', 'hawaii', 'guam', 'saipan'] },
  { currency: 'EUR', words: ['프랑스', '파리', '이탈리아', '로마', '밀라노', '스페인', '바르셀로나', '독일', '베를린', '포르투갈', '리스본', '네덜란드', '암스테르담', '오스트리아', '비엔나', '벨기에', '브뤼셀', '그리스', '아테네', '핀란드', '헬싱키', '크로아티아', '유럽', 'france', 'paris', 'italy', 'rome', 'spain', 'germany', 'europe'] },
  { currency: 'CNY', words: ['중국', '상하이', '베이징', '칭다오', '광저우', 'china', 'shanghai', 'beijing'] },
  { currency: 'HKD', words: ['홍콩', 'hong kong', 'hongkong'] },
  { currency: 'THB', words: ['태국', '방콕', '푸켓', '치앙마이', 'thailand', 'bangkok', 'phuket'] },
  { currency: 'VND', words: ['베트남', '하노이', '다낭', '호치민', '나트랑', '푸꾸옥', 'vietnam', 'hanoi', 'danang', 'ho chi minh'] },
  { currency: 'TWD', words: ['대만', '타이베이', '가오슝', 'taiwan', 'taipei'] },
  { currency: 'PHP', words: ['필리핀', '세부', '보홀', '보라카이', '마닐라', '엘니도', '팡라오', '탁빌라란', '알로나', '나팔링', '오슬롭', '가와산', '발리카삭', '초콜릿힐', 'philippines', 'cebu', 'bohol', 'boracay', 'manila', 'panglao', 'el nido'] },
  { currency: 'MYR', words: ['말레이시아', '코타키나발루', '쿠알라룸푸르', 'malaysia', 'kota kinabalu', 'kuala lumpur'] },
  { currency: 'IDR', words: ['인도네시아', '발리', '덴파사르', '자카르타', 'indonesia', 'bali', 'denpasar', 'jakarta'] },
  { currency: 'AED', words: ['아랍에미리트', '두바이', '아부다비', 'uae', 'dubai', 'abu dhabi'] },
  { currency: 'GBP', words: ['영국', '런던', '잉글랜드', 'uk', 'united kingdom', 'london'] },
  { currency: 'AUD', words: ['호주', '시드니', '멜버른', 'australia', 'sydney', 'melbourne'] },
  { currency: 'NZD', words: ['뉴질랜드', '오클랜드', 'new zealand', 'auckland'] },
  { currency: 'TRY', words: ['튀르키예', '터키', '이스탄불', 'turkiye', 'turkey', 'istanbul'] },
  { currency: 'EGP', words: ['이집트', '카이로', 'egypt', 'cairo'] },
  { currency: 'MXN', words: ['멕시코', '칸쿤', '멕시코시티', '툴룸', 'mexico', 'cancun', 'tulum'] },
  { currency: 'SGD', words: ['싱가포르', 'singapore'] },
  { currency: 'CZK', words: ['체코', '프라하', 'czech', 'prague'] },
  { currency: 'CHF', words: ['스위스', '취리히', '인터라켄', 'switzerland', 'zurich'] },
  { currency: 'DKK', words: ['덴마크', '코펜하겐', 'denmark', 'copenhagen'] },
  { currency: 'SEK', words: ['스웨덴', '스톡홀름', 'sweden', 'stockholm'] },
  { currency: 'PLN', words: ['폴란드', '바르샤바', 'poland', 'warsaw'] },
  { currency: 'HUF', words: ['헝가리', '부다페스트', 'hungary', 'budapest'] },
  { currency: 'RUB', words: ['러시아', '모스크바', 'russia', 'moscow'] },
  { currency: 'CAD', words: ['캐나다', '토론토', '밴쿠버', 'canada', 'toronto', 'vancouver'] },
];

export function currencyForDestination(destination?: string | null): string {
  const text = (destination ?? '').trim().toLowerCase();
  if (!text) return 'KRW';
  // 새 일정에서 고른 나라·도시는 통화까지 사전에 정해져 있다 (예: 타이베이 → TWD, 보홀 → PHP).
  const known = findDestination(text);
  if (known) return withRate(known.currency, text);
  for (const row of DESTINATION_CURRENCY) {
    if (row.words.some((word) => text.includes(word))) return withRate(row.currency, text);
  }
  return destinationOverseas(text) ? 'USD' : 'KRW';
}

/**
 * 사전·키워드가 돌려준 통화가 CURRENCY_RATES 에 실제로 있는지 마지막으로 확인한다.
 * 없는 통화를 그대로 쓰면 환율이 1(원)로 잡혀 '₱18,000 → 18,000원' 같은 엉뚱한 계산이 된다.
 */
function withRate(currency: string, text: string): string {
  if (CURRENCY_RATES[currency]) return currency;
  return destinationOverseas(text) ? 'USD' : 'KRW';
}

/** 통화의 기준 환율(원). 모르는 통화는 1. */
export function rateForCurrency(currency: string): number {
  return CURRENCY_RATES[currency]?.rate ?? 1;
}

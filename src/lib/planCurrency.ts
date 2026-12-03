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
  { currency: 'EUR', words: ['프랑스', '파리', '이탈리아', '로마', '밀라노', '스페인', '바르셀로나', '독일', '베를린', '포르투갈', '리스본', '유럽', 'france', 'paris', 'italy', 'rome', 'spain', 'germany', 'europe'] },
  { currency: 'CNY', words: ['중국', '상하이', '베이징', '칭다오', '광저우', 'china', 'shanghai', 'beijing'] },
  { currency: 'HKD', words: ['홍콩', 'hong kong', 'hongkong'] },
  { currency: 'THB', words: ['태국', '방콕', '푸켓', '치앙마이', 'thailand', 'bangkok', 'phuket'] },
  { currency: 'VND', words: ['베트남', '하노이', '다낭', '호치민', '나트랑', '푸꾸옥', 'vietnam', 'hanoi', 'danang', 'ho chi minh'] },
  { currency: 'TWD', words: ['대만', '타이베이', '가오슝', 'taiwan', 'taipei'] },
  { currency: 'SGD', words: ['싱가포르', 'singapore'] },
];

export function currencyForDestination(destination?: string | null): string {
  const text = (destination ?? '').trim().toLowerCase();
  if (!text) return 'KRW';
  // 새 일정에서 고른 나라·도시는 통화까지 사전에 정해져 있다 (예: 타이베이 → TWD).
  const known = findDestination(text);
  if (known) return known.currency;
  for (const row of DESTINATION_CURRENCY) {
    if (row.words.some((word) => text.includes(word))) return row.currency;
  }
  return destinationOverseas(text) ? 'USD' : 'KRW';
}

/** 통화의 기준 환율(원). 모르는 통화는 1. */
export function rateForCurrency(currency: string): number {
  return CURRENCY_RATES[currency]?.rate ?? 1;
}

/**
 * 1초 환율 계산기 — 화면과 분리한 계산 규칙.
 *
 * 여행지 마트·식당에서 가격표를 보고 상단 환율 칩을 눌렀을 때, 숫자만 넣으면
 * 현지 금액 ↔ 원화가 바로 바뀌도록 하는 것이 목적이다.
 *
 * - 환율은 `exchangeRates` 가 정한 값(직접 입력 > 실시간 > 일정 저장값 > 기준값)을
 *   그대로 받아 쓴다. 그래서 인터넷이 끊겨도 마지막으로 받아 둔 환율로 계산된다.
 * - 통화별 소수 자릿수(엔·동은 정수, 달러·유로는 소수 둘째 자리)를 지켜 표시한다.
 */
import { CURRENCY_RATES } from '../types';
import { formatRateExact, ratePairLabel } from './exchangeRates';

/** 소수점을 쓰지 않는 통화(ISO 4217 기준 + 실무에서 정수로 쓰는 통화). */
const ZERO_DECIMAL = new Set([
  'KRW',
  'JPY',
  'VND',
  'IDR',
  'CLP',
  'COP',
  'HUF',
  'ISK',
  'PYG',
  'UGX',
  'RWF',
  'KHR',
  'LAK',
  'MMK',
  'NPR',
  'PKR',
  'XAF',
  'XOF',
]);

/** 통화 하나의 소수 자릿수 — 0 또는 2. */
export function currencyDecimals(currency: string): number {
  return ZERO_DECIMAL.has((currency || '').toUpperCase()) ? 0 : 2;
}

/**
 * 통화 단위에 맞는 빠른 금액 칩.
 * 자주 쓰는 통화는 실제 지폐·동전 단위로, 나머지는 환율 크기로 추정한다.
 */
const QUICK_AMOUNTS: Record<string, number[]> = {
  JPY: [100, 500, 1000, 5000, 10000],
  VND: [10000, 50000, 100000, 500000],
  USD: [5, 10, 20, 50, 100],
  EUR: [5, 10, 20, 50, 100],
  GBP: [5, 10, 20, 50, 100],
  CAD: [5, 10, 20, 50, 100],
  AUD: [5, 10, 20, 50, 100],
  NZD: [5, 10, 20, 50, 100],
  SGD: [5, 10, 20, 50, 100],
  CHF: [5, 10, 20, 50, 100],
  HKD: [50, 100, 500, 1000],
  TWD: [100, 500, 1000, 3000],
  THB: [50, 100, 300, 500, 1000],
  CNY: [10, 50, 100, 500],
  PHP: [100, 500, 1000, 5000],
  MYR: [10, 50, 100, 500],
  IDR: [10000, 50000, 100000, 500000],
  AED: [20, 50, 100, 500],
  TRY: [50, 100, 500, 1000],
  MXN: [50, 100, 500, 1000],
  BRL: [10, 50, 100, 500],
  INR: [100, 500, 1000, 5000],
  CZK: [100, 500, 1000, 5000],
  PLN: [20, 50, 100, 500],
  HUF: [1000, 5000, 10000, 50000],
};

export function quickAmounts(currency: string, rate = 0): number[] {
  const code = (currency || 'KRW').toUpperCase();
  const preset = QUICK_AMOUNTS[code];
  if (preset) return [...preset];
  // 모르는 통화는 1단위가 몇 원인지로 지폐 크기를 가늠한다.
  const perUnit = Number(rate);
  if (!Number.isFinite(perUnit) || perUnit <= 0) return [10, 50, 100, 500];
  if (perUnit >= 500) return [5, 10, 20, 50, 100];
  if (perUnit >= 50) return [10, 50, 100, 500];
  if (perUnit >= 5) return [100, 500, 1000, 5000];
  if (perUnit >= 0.5) return [1000, 5000, 10000, 50000];
  return [10000, 50000, 100000, 500000];
}

/** 칩에 쓰는 짧은 표기 — 한국어는 1만·5만처럼 만 단위로 줄인다. */
export function quickChipLabel(amount: number, lang: 'ko' | 'en' = 'ko'): string {
  const value = Math.round(Number(amount) || 0);
  if (lang === 'ko' && value >= 10000 && value % 10000 === 0) {
    return `${(value / 10000).toLocaleString('ko-KR')}만`;
  }
  return value.toLocaleString(lang === 'ko' ? 'ko-KR' : 'en-US');
}

/** 계산기가 다루는 최대 금액 — 이보다 큰 값은 오타로 본다(1,000조 원). */
export const MAX_AMOUNT = 1e15;
/** 정수부 최대 자릿수 — Number 안전 범위(15자리)까지만 받는다. */
export const MAX_INTEGER_DIGITS = 15;
/** 소수부 최대 자릿수 — 환율 계산에 4자리면 충분하다. */
export const MAX_DECIMAL_DIGITS = 4;

/**
 * 금액 입력 문자열을 계산기 표기로 정리한다.
 *
 * - 쉼표·공백·통화 기호는 버린다.
 * - 소수점이 여러 개(`1..2`, `..`, `1.2.3`)면 **첫 소수점만** 남긴다(두 번째부터는 무시).
 * - 정수부는 앞자리 0을 지우고 15자리까지만, 소수부는 4자리까지만 남긴다.
 * - 숫자가 하나도 없으면 빈 문자열을 돌려준다(화면에서 결과를 비운다).
 *
 * 화면 입력칸도 이 값으로 다시 그려, `1..2` 같은 문자열이 그대로 남지 않게 한다.
 */
export function normalizeAmountText(raw: string): string {
  const source = String(raw ?? '');
  // 음수는 금액이 아니다 — '-'를 지워 양수로 바꾸면 -5,000이 5,000처럼 보인다.
  if (/^\s*-/.test(source) || /^-/.test(source.replace(/[\s,₩¥$€£]/g, ''))) return '';
  const flat = source
    .replace(/,/g, '')
    .replace(/\s/g, '')
    .replace(/[^\d.]/g, '');
  if (!flat) return '';
  const dot = flat.indexOf('.');
  const intRaw = dot >= 0 ? flat.slice(0, dot) : flat;
  const fracRaw = dot >= 0 ? flat.slice(dot + 1).replace(/\./g, '') : '';
  let int = intRaw.replace(/^0+(?=\d)/, '');
  if (int.length > MAX_INTEGER_DIGITS) int = int.slice(0, MAX_INTEGER_DIGITS);
  const frac = fracRaw.slice(0, MAX_DECIMAL_DIGITS);
  if (!int && !frac) return '';
  if (dot < 0) return int || '';
  return `${int || '0'}.${frac}`;
}

/** 입력 문자열 → 숫자. 쉼표·공백·통화 기호는 버리고, 0보다 큰 값만 받는다. */
export function parseAmountInput(raw: string): number | null {
  const cleaned = normalizeAmountText(raw);
  if (!cleaned) return null;
  const value = Number(cleaned);
  if (!Number.isFinite(value) || value <= 0 || value > MAX_AMOUNT) return null;
  return value;
}

function roundTo(value: number, decimals: number): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/** 현지 금액 → 원화(반올림한 정수 원). */
export function krwFromLocal(amount: number, rate: number): number {
  const value = Number(amount);
  const perUnit = Number(rate);
  if (!Number.isFinite(value) || !Number.isFinite(perUnit) || value <= 0 || perUnit <= 0) return 0;
  return Math.round(value * perUnit);
}

/** 원화 → 현지 금액(통화 소수 자릿수에 맞춰 반올림). */
export function localFromKrw(krw: number, rate: number, currency: string): number {
  const value = Number(krw);
  const perUnit = Number(rate);
  if (!Number.isFinite(value) || !Number.isFinite(perUnit) || value <= 0 || perUnit <= 0) return 0;
  return roundTo(value / perUnit, currencyDecimals(currency));
}

/** 화면 표기 — 천 단위 쉼표, 통화에 맞는 소수 자릿수. */
export function formatAmount(value: number, currency = 'KRW', lang: 'ko' | 'en' = 'ko'): string {
  const decimals = currencyDecimals(currency);
  const safe = Number.isFinite(value) ? value : 0;
  return safe.toLocaleString(lang === 'ko' ? 'ko-KR' : 'en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
}

export function currencySymbol(currency: string): string {
  return CURRENCY_RATES[(currency || '').toUpperCase()]?.symbol ?? currency;
}

/**
 * '1 JPY = 8.21원' — 계산기 머리말.
 * 1단위가 20원 미만인 통화(엔·동)는 상단 칩과 같은 **100단위**로 적는다(v23.31).
 * 1단위를 8.22 처럼 반올림해 적으면 30,000엔에서 33원이 어긋나 계산기와 실제 환산이 갈린다.
 */
export function rateLine(rate: number, currency: string, lang: 'ko' | 'en' = 'ko'): string {
  const code = (currency || '').toUpperCase();
  if (!Number.isFinite(rate) || rate <= 0) return lang === 'ko' ? `1 ${code} = 0원` : `1 ${code} = ₩0`;
  if (code !== 'KRW') return ratePairLabel(code, rate, lang === 'en');
  const text = formatRateExact(rate);
  return lang === 'ko' ? `1 ${code} = ${text}원` : `1 ${code} = ₩${text}`;
}

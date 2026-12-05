import { useSyncExternalStore } from 'react';
import {
  getRateInfo,
  getRatesVersion,
  rateForPlan,
  subscribeRates,
  type RateInfo,
} from './exchangeRates';

/**
 * 실시간 환율을 화면에 연결하는 훅.
 * 환율이 도착하면(또는 사용자가 직접 입력하면) 이 훅을 쓴 컴포넌트가 다시 그려진다.
 */
export function useRatesVersion(): number {
  return useSyncExternalStore(subscribeRates, getRatesVersion, getRatesVersion);
}

export function usePlanRate(plan: { id: string; currency?: string | null; exchange_rate?: number | null }): RateInfo {
  useRatesVersion();
  return rateForPlan(plan);
}

export function useRateInfo(currency: string): RateInfo {
  useRatesVersion();
  return getRateInfo(currency);
}

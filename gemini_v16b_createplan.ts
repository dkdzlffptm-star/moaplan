import { inferCurrencyFromDestination } from '../lib/mapScope';
// ... 기존 imports ...

export async function createPlan(input: CreatePlanInput): Promise<Plan> {
  const kind = input.kind ?? 'travel';
  const resolvedCurrency = input.currency ?? inferCurrencyFromDestination(input.destination);
  // 국내 여행(KRW)일 때는 여행 모드(환율 바) 기본 비활성화, 해외 통화일 때만 활성화
  const resolvedTravelMode =
    typeof input.travel_mode === 'boolean'
      ? input.travel_mode
      : kind === 'travel' && resolvedCurrency !== 'KRW';

  const newPlan: Plan = {
    // ... 기존 필드 매핑 ...
    kind,
    destination: input.destination?.trim() ?? '',
    currency: resolvedCurrency,
    travel_mode: resolvedTravelMode,
    // ... 나머지 필드 ...
  };

  // 기존 저장 로직 그대로 유지 (이미 생성된 일정은 변경하지 않음)
  // ...
  return newPlan;
}
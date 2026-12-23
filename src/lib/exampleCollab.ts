import { isStarterPlan } from './starter';

/**
 * v23.112 ② — 예시(시드) 일정 카드의 협업 수치 보강.
 *
 * 왜 필요한가
 *   서버 RPC `seed_starter_plans` 가 만들어 주는 예시 일정에는 투표·일행이 비어 있어,
 *   라이브 홈의 예시 카드 두 장이 모두 '투표 0 · 일행 0' 으로 보였다(3자 외부 평가: Gemini Pro 신규 지적).
 *   협업(투표·일행)이 핵심 가치인 앱의 첫인상에서 예시 카드가 비어 보이면 그 가치가 전달되지 않는다.
 *   데모 시드는 이미 현실적인 투표·일행 수가 있어(오사카 투표 1·일행 2, 성수동 투표 2·일행 2),
 *   서버 시드처럼 **예시 일정이면서 투표·일행이 모두 0인 경우에만** 예시 수치를 보여 준다.
 *
 * 원칙
 *   · 표시 전용 — 저장 데이터·DB·복원에는 아무것도 쓰지 않는다.
 *   · '예시' 배지(plan-example-badge)는 그대로 둔다(예시 일정임을 숨기지 않는다).
 *   · 실제 활동이 있는 예시(데모 오사카·성수동, 제주는 일행 1)나 내 일정은 실제 수치를 그대로 보여 준다.
 */
export const EXAMPLE_POLL_COUNT = 3;
export const EXAMPLE_GUEST_COUNT = 2;

export type CollabCounts = { polls: number; guests: number; example: boolean };

export function exampleCollab(
  plan: { id?: string; share_slug?: string | null } | null | undefined,
  openPolls: number,
  guests: number,
): CollabCounts {
  if (isStarterPlan(plan) && openPolls === 0 && guests === 0) {
    return { polls: EXAMPLE_POLL_COUNT, guests: EXAMPLE_GUEST_COUNT, example: true };
  }
  return { polls: openPolls, guests, example: false };
}

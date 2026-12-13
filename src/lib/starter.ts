/**
 * 시작(시드) 일정인지 알아보기 — 카드에 `예시` 배지를 붙여 내가 만든 일정과 구분한다(v23.31).
 *
 * 새 계정에는 둘러보라고 일정 2건을 자동으로 만들어 준다(성수동 데이트·오사카 여행).
 * 그런데 홈 카드가 내 일정과 똑같이 생겨, 처음 온 사람이 "내가 만든 적 없는 일정"을
 * 자기 일정으로 오해했다(v23.30 외부 평가).
 *
 * 표식은 서버·데모가 함께 쓰는 `share_slug` 다.
 *   · 서버 RPC seed_starter_plans  → 'seongsu-date-xxxxx' / 'osaka-2n3d-xxxxx'
 *   · 데모 시드                    → id 'plan_seongsu'·'plan_osaka'·'plan_jeju', slug 'seongsu-saturday'·'osaka-2n3d'
 * 사용자가 새로 만든 일정의 slug 는 제목에서 만들므로 이 앞머리와 겹치지 않는다.
 * 사용자가 제목을 바꿔도 표식은 남고, 일정을 복제하면 새 slug 가 붙어 배지가 사라진다(내 일정이 된다).
 */
const STARTER_PLAN_IDS = new Set(['plan_seongsu', 'plan_osaka', 'plan_jeju']);
/*
 * 서버 RPC 는 `앞머리-` + md5 앞 5자(16진수)를 붙인다. 사용자가 직접 만든 일정의 slug 는
 * 제목에서 만들어지고 끝이 4자리라, 5자리 hex 까지 맞춰야 오탐이 사실상 없다.
 * 데모 slug(`seongsu-saturday`·`osaka-2n3d`)는 정확히 일치할 때만 인정한다.
 */
const STARTER_SLUGS = [/^(seongsu-date|osaka-2n3d)-[0-9a-f]{5}$/, /^(seongsu-saturday|osaka-2n3d)$/];

export function isStarterPlan(plan: { id?: string; share_slug?: string | null } | null | undefined): boolean {
  if (!plan) return false;
  if (plan.id && STARTER_PLAN_IDS.has(plan.id)) return true;
  const slug = String(plan.share_slug ?? '');
  return STARTER_SLUGS.some((re) => re.test(slug));
}

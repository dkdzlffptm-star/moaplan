/**
 * A10 실행기용 오프라인 팩 빌더 묶음 — 앱과 같은 코드(src/lib/offlinePack)로 팩을 만든다.
 *   node_modules/.bin/esbuild scripts/a10-pack-entry.ts --bundle --format=esm --platform=node \
 *     --outfile=qa-results/a10-pack.mjs --define:import.meta.env='{...}'
 */
import type { Expense, Member, Plan, PlanItem } from '../src/types';
import { buildOfflinePack, offlinePackSignature } from '../src/lib/offlinePack';

export function buildOfflinePackForA10(
  plan: Partial<Plan> & { id: string; title: string; start_date: string; end_date: string; destination: string; currency: string },
  items: PlanItem[],
  expenses: Expense[] = [],
  members: Member[] = [],
) {
  const pack = buildOfflinePack(plan as Plan, items, expenses, members, 'a10', 'a10-user');
  return {
    signature: offlinePackSignature(pack),
    dayCount: pack.days.length,
    placeCount: pack.placeCount,
    days: pack.days.map((d) => ({ day: d.day, stops: d.stops.length })),
  };
}

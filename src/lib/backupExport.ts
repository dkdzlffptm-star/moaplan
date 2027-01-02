/**
 * v23.77 ③ — 백업 파일 내보내기를 **한 곳**으로 모은다.
 *
 * 예전에는 마이 › 고급의 `exportBackup` 안에만 있었다. 게스트 저장 시트의 1단계 버튼
 * ('백업 파일 저장')을 누르면 마이 › 고급으로 보내기만 해서, 시트로 돌아온 사람이 백업을
 * 실제로 받았는지 알 수 없었다(3자 ⓐ). 이제 시트의 버튼이 **그 자리에서** 같은 파일을
 * 내려받고 1단계를 즉시 '완료'로 바꾼다 — 파일 내용·이름·기록(markBackupSaved)은 마이 › 고급의
 * 백업과 완전히 같다.
 *
 * 담는 것: 내가 주최자인 일정(장소·참여자·지출) · 내 보관함 · 내 장소 · `moaplan.*` 기기 설정.
 * 서버·계정과 무관한 파일 하나이며 자동 이관은 하지 않는다(보류 항목 불변).
 */
import { db, dataMode } from '../services/db';
import { APP_VERSION } from './version';
import { todayISO } from './date';
import { sortItemsForBackup } from './backupRestore';
import type { BackupData, BackupBoardBundle, BackupPlanBundle } from './backup';
import { markBackupSaved } from './backupMemory';
import { isStarterPlan } from './starter';
import type { AppUser } from '../types';

export interface BackupExportResult {
  plans: number;
  /** v23.205 ② — 백업에 포함된 예시(시드) 일정 수 — 알림 문구에 '(예시 포함)'을 사실대로 붙이기 위해 센다. */
  samples: number;
  items: number;
  boards: number;
  savedPlaces: number;
  fileName: string;
}

export async function exportBackupFile(user: Pick<AppUser, 'id' | 'name' | 'handle'>): Promise<BackupExportResult> {
  const items: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (key && key.startsWith('moaplan.')) items[key] = localStorage.getItem(key) ?? '';
  }

  // 내가 주최자인 일정만 담는다 — 함께 쓰는 남의 일정을 내 계정 사본으로 만들지 않는다.
  const plans = (await db.listPlans()).filter((plan) => !plan.is_preview);
  const owned = plans.filter((plan) => plan.owner_id === user.id);
  const planBundles: BackupPlanBundle[] = [];
  for (const plan of owned) {
    const [planItems, members, expenses] = await Promise.all([
      db.listItems(plan.id),
      db.listMembers(plan.id).catch(() => []),
      db.listExpenses(plan.id).catch(() => []),
    ]);
    planBundles.push({ plan, items: sortItemsForBackup(planItems), members, expenses });
  }

  const boards = await db.listBoards().catch(() => []);
  const boardBundles: BackupBoardBundle[] = [];
  for (const board of boards.filter((row) => row.owner_id === user.id)) {
    const stashItems = await db.listStashes(board.id).catch(() => []);
    boardBundles.push({ board, items: stashItems });
  }
  const savedPlaces = await db.listSavedPlaces().catch(() => []);

  const data: BackupData = {
    plans: planBundles,
    boards: boardBundles,
    saved_places: savedPlaces,
    shared_plans_skipped: plans.length - owned.length,
  };
  const payload = {
    app: 'moaplan',
    // 화면에 보이는 앱 버전과 같은 값 — 예전엔 '0.8.9' 로 굳어 있었다.
    version: APP_VERSION,
    exported_at: new Date().toISOString(),
    mode: dataMode,
    user: { id: user.id, name: user.name, handle: user.handle ?? '' },
    items,
    data,
  };
  const fileName = `moaplan-backup-${todayISO()}.json`;
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  const itemCount = planBundles.reduce((sum, bundle) => sum + bundle.items.length, 0);
  const sampleCount = planBundles.filter((bundle) => isStarterPlan(bundle.plan)).length;
  markBackupSaved();
  return { plans: planBundles.length, samples: sampleCount, items: itemCount, boards: boardBundles.length, savedPlaces: savedPlaces.length, fileName };
}

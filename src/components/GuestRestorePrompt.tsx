import { useEffect, useState } from 'react';
import { CheckCircle2, CloudDownload, FolderInput, X } from 'lucide-react';
import { Modal } from './ui/Modal';
import { useTranslate } from '../lib/i18n';
import { backupAgeLabel, formatBackupDay } from '../lib/backupMemory';

/**
 * v23.81 ① — **로그인 직후 한 번만** 뜨는 게스트 일정 복원 안내 시트.
 *
 * 왜 필요한가
 *   3자 평가가 세 회차 연속 1순위로 꼽은 병목: 게스트로 쓰다가 계정으로 로그인하면 그 일정은
 *   새 계정에 없다(자동 이관은 보류 항목 — 넣지 않는다). 홈의 '게스트 일정 가져오기' 카드는
 *   로그인 뒤 홈을 내려야 보이고, 백업 파일을 받아 둔 사람도 마이 › 고급 › '백업 파일에서 복원'까지
 *   스스로 찾아가야 했다. 그래서 전환 상황(다른 게스트 uid → 로그인 계정)에서 **기기에 백업 파일이
 *   있을 때만** 홈 위에 이 시트를 한 번 띄운다.
 *
 * 원칙
 *   · 자동 이관이 아니다 — '복원하러 가기'를 누르면 마이 › 고급의 기존 '백업 파일에서 복원' 줄을
 *     펼쳐 준다(새 복원 로직·스키마 없음, 기존 경로 재사용).
 *   · 한 번만 — 표시한 순간 `guestImport.markRestorePromptSeen()` 을 남기고, 홈의 가져오기 카드는 그대로 둔다.
 *   · 백업이 없으면 뜨지 않는다(홈 카드가 일반 안내를 맡는다).
 */
export function GuestRestorePrompt({
  open,
  lastBackupAt,
  onGoRestore,
  onClose,
}: {
  open: boolean;
  lastBackupAt: string | null;
  onGoRestore: () => void;
  onClose: () => void;
}) {
  const tr = useTranslate();
  /* 시트를 여는 순간의 백업 날짜를 고정해 둔다(다시 그릴 때 흔들리지 않게). */
  const [shownAt, setShownAt] = useState<string | null>(lastBackupAt);
  useEffect(() => {
    if (open) setShownAt(lastBackupAt);
  }, [open, lastBackupAt]);

  return (
    <Modal open={open} onClose={onClose} label={tr('게스트 일정 복원 안내', 'Bring in your guest plans')}>
      <div data-testid="guest-restore-prompt">
        <div className="flex items-start justify-between">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF5FF] px-2.5 py-1 text-[12px] font-extrabold text-brand-700">
              <FolderInput size={13} /> {tr('게스트 일정 가져오기', 'Bring in guest plans')}
            </p>
            <h2 className="mt-2 break-keep text-[18px] font-extrabold leading-snug tracking-tight text-ink">
              {tr('백업 파일이 있어요 — 이 계정에 불러올까요?', 'Your backup file is here — bring it into this account?')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="-mr-1.5 -mt-1 rounded-full p-2 text-ink-faint active:bg-[#F2F4F6]"
            aria-label={tr('닫기', 'Close')}
            data-testid="guest-restore-close"
          >
            <X size={18} />
          </button>
        </div>

        <p className="mt-2 break-keep text-[13px] leading-relaxed text-ink-soft" data-testid="guest-restore-body">
          {/* v23.111 ④ — GPT-6 제안: 게스트·로그인 전환 안내를 행동 동사 중심으로 통일.
              '옮겨요 → 누르면 불러와요'로 다음 행동을 먼저 말하고, 토큰(1/2 · 2/2)과 같은 순서(백업 저장 → 로그인 → 복원)를 유지한다. */}
          {tr(
            "게스트 때 받은 백업 파일을 이 계정으로 옮겨요 — 마이 › '백업 파일에서 복원'을 누르면 새 일정으로 불러와요.",
            "Move the guest backup file into this account — use My › 'Restore from backup file' to bring it in as new plans.",
          )}
        </p>

        {/* v23.88 ③ — 3단계 칩을 2단계 흐름 '1/2 백업 저장 → 2/2 로그인·복원'으로 정리(3자 공통: '1/2 → 2/2'). */}
        <p
          className="mt-2 flex flex-wrap items-center gap-1 text-[12px] font-bold leading-5 text-brand-700"
          data-testid="guest-restore-steps"
        >
          <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F7EF] px-2 py-[1px] text-[#0B6B4F] ring-1 ring-[#BFE3D2]">
            <CheckCircle2 size={12} /> {tr('1/2 백업 저장 완료', '1/2 Backup saved')}
          </span>
          <span aria-hidden="true" className="text-ink-faint">→</span>
          <span className="rounded-full bg-brand px-2 py-[1px] text-white">{tr('2/2 로그인 완료 · 복원 남음', '2/2 Signed in · restore pending')}</span>
        </p>

        {/* v23.112 ⑤ — GPT-6: '복원 완료' 를 무엇으로 확인하는지 알려 주지 않아 실수하기 쉬웠다.
            복원 후 보일 결과(홈 목록의 새 일정)를 단계 바로 아래 한 줄로 적어 끝났는지 스스로 확인하게 한다. */}
        <p
          className="mt-1.5 flex items-start gap-1.5 rounded-xl bg-[#F4F9FF] px-2.5 py-1.5 text-[12px] font-semibold leading-snug text-ink-soft"
          data-testid="guest-restore-check"
        >
          <CheckCircle2 size={13} className="mt-[1px] shrink-0 text-brand" aria-hidden="true" />
          <span className="min-w-0 break-keep">
            {tr(
              '복원 뒤 확인: 홈 일정 목록에 새 일정이 보이면 완료예요. 안 보이면 같은 자리에서 한 번 더 눌러요.',
              'After restoring: a new plan on Home means it worked. If not, tap it once more in the same place.',
            )}
          </span>
        </p>

        <p
          className="mt-1.5 flex items-center gap-1.5 rounded-xl bg-[#F7F8FA] px-2.5 py-1.5 text-[12px] font-semibold leading-snug text-ink-soft"
          data-testid="guest-restore-file"
        >
          <CloudDownload size={13} className="shrink-0 text-brand" />
          <span className="min-w-0 break-keep">
            {shownAt
              ? tr(
                  `마지막 백업 ${formatBackupDay(shownAt)} (${backupAgeLabel(shownAt)}) · 다운로드 › moaplan-backup-날짜.json`,
                  `Last backup ${formatBackupDay(shownAt)} (${backupAgeLabel(shownAt)}) · Downloads › moaplan-backup-date.json`,
                )
              : tr('다운로드 › moaplan-backup-날짜.json', 'Downloads › moaplan-backup-date.json')}
          </span>
        </p>

        <p className="mt-1.5 px-1 text-[13px] font-semibold leading-snug text-[#7A5A12]" data-testid="guest-restore-note">
          {tr(
            "자동으로 넘어오지 않아요 — '복원하러 가기'를 누르면 마이 맨 위 복원 버튼으로 가요.",
            "It does not move by itself — tap 'Go to restore' to jump to the restore button at the top of My.",
          )}
        </p>

        <div className="mt-2.5 space-y-1.5">
          <button type="button" onClick={onGoRestore} className="btn-primary w-full" data-testid="guest-restore-go">
            <FolderInput size={16} /> {tr('복원하러 가기', 'Go to restore')}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[40px] w-full items-center justify-center rounded-xl bg-[#F2F4F6] px-3 text-[12.5px] font-bold text-ink-soft active:bg-[#E5E8EB]"
            data-testid="guest-restore-later"
          >
            {tr('나중에 (홈에서 다시 볼게요)', 'Later (keep the card on Home)')}
          </button>
        </div>
      </div>
    </Modal>
  );
}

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

        <p className="mt-2 break-keep text-[12.5px] leading-relaxed text-ink-soft" data-testid="guest-restore-body">
          {tr(
            "게스트 때 받아 둔 백업 파일이 이 기기에 있어요. 마이 › 고급 › '백업 파일에서 복원'으로 이 계정에 새 일정으로 불러와요.",
            "The backup file from guest mode is on this device. Use My › Advanced › 'Restore from a backup file' to bring it into this account.",
          )}
        </p>

        <p
          className="mt-2 flex flex-wrap items-center gap-1 text-[12px] font-bold leading-5 text-brand-700"
          data-testid="guest-restore-steps"
        >
          <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F7EF] px-2 py-[1px] text-[#0B6B4F] ring-1 ring-[#BFE3D2]">
            <CheckCircle2 size={12} /> {tr('1 백업 저장 완료', '1 Backup saved')}
          </span>
          <span aria-hidden="true" className="text-ink-faint">→</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F7EF] px-2 py-[1px] text-[#0B6B4F] ring-1 ring-[#BFE3D2]">
            <CheckCircle2 size={12} /> {tr('2 로그인 완료', '2 Signed in')}
          </span>
          <span aria-hidden="true" className="text-ink-faint">→</span>
          <span className="rounded-full bg-brand px-2 py-[1px] text-white">{tr('3 복원 남음', '3 Restore pending')}</span>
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

        <p className="mt-1.5 px-1 text-[12px] font-semibold leading-snug text-[#7A5A12]" data-testid="guest-restore-note">
          {tr(
            '저절로 넘어오지는 않아요 — 아래 버튼을 누르면 복원할 자리를 펼쳐 드려요.',
            "Nothing moves by itself — the button below opens the place to restore it.",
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

import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, CloudDownload, Info, LogIn, Smartphone, X } from 'lucide-react';
import { Modal } from './ui/Modal';
import { useToast } from './ui/Toast';
import { db, dataMode } from '../services/db';
import { navigate } from '../lib/router';
import { useTranslate } from '../lib/i18n';
import { markGuestNudgeSeen, type GuestNudgeReason } from '../lib/guestNudge';
import { backupAgeLabel, formatBackupDay, isBackupConfirmed, markBackupConfirmed, readBackupConfirmedAt, readBackupCount, readLastBackupAt, BACKUP_RECOMMEND_AT } from '../lib/backupMemory';
import { kakaoLoginAvailable, startKakaoLogin } from '../lib/kakaoLogin';
import { exportBackupFile } from '../lib/backupExport';
import type { AppUser } from '../types';

/**
 * v23.47 ① — 홈의 '이 기기에 저장 중' 칩을 누르면 열리는 **저장·백업 안내 시트**.
 *
 * 왜 필요한가
 *   v23.45 의 24px 칩은 "이 기기에 저장 중"이라는 **사실**만 말하고, 칩을 누르면 마이페이지로
 *   바로 보냈다. 그런데 3자 외부 평가(Gemini·GPT-6 Luna·Claude Haiku)가 모두 같은 곳을 찍었다 —
 *   "게스트 데이터가 언제 사라지는지, 지금 무엇을 해 두면 안전한지"가 화면 어디에도 없다.
 *   칩을 누르는 사람의 질문은 "그래서 어떻게 해?"이므로, 그 자리에서 세 가지를 답한다.
 *     · 어디에 저장되나(이 휴대폰 브라우저, 서버 계정 아님)
 *     · 언제 사라지나(기록·사이트 데이터 삭제, 기기 변경)
 *     · 지금 할 수 있는 일(백업 파일 저장 / Google 연결)
 *   카카오 로그인은 게스트 일정을 이어받지 않으므로 그 자리에서 한 번 더 고지한다(카카오 탭 고지와 같은 말).
 *
 * v23.49 ② — 이 시트는 홈 칩(직접 열기)뿐 아니라 **자동 1회 유도**로도 열린다.
 *   `reason='places'`(장소 3곳 이상 담은 직후) / `reason='share'`(공유 직전). 자동으로 열린 경우에도
 *   같은 시트를 쓴다 — 다른 말을 새로 만들지 않고, 제목만 그 순간의 사실로 바꾼다.
 *   열리는 순간을 '봤다'로 기록해 같은 안내가 두 번 뜨지 않게 한다.
 */
export function GuestSaveSheet({
  open,
  onClose,
  reason,
  user = null,
}: {
  open: boolean;
  onClose: () => void;
  /** 자동 유도 이유 — 없으면 홈 칩에서 직접 연 경우 */
  reason?: GuestNudgeReason;
  /** v23.77 ③ — 시트 안에서 바로 백업 파일을 내려받을 때 쓴다(없으면 예전처럼 마이 › 고급으로 보낸다). */
  user?: AppUser | null;
}) {
  const tr = useTranslate();
  const toast = useToast();
  const [linking, setLinking] = useState(false);
  /* v23.77 ③ — 시트의 1단계 버튼으로 백업 파일을 바로 내려받는 동안의 상태. */
  const [backupBusy, setBackupBusy] = useState(false);
  /* 시트를 열 때마다 마지막 백업 시각을 새로 읽는다(시트에서 백업하러 갔다가 돌아올 수 있다). */
  const lastBackupAt = open ? readLastBackupAt() : null;
  /** v23.64 ⑤ — 이 기기에서 백업을 받은 횟수(세 번째에 '계정으로 옮겨 두기'를 한 번 권함). */
  const backupCount = open ? readBackupCount() : 0;
  /*
   * v23.62 ⑤ — 백업 **확인** 상태. 시트에서 '저장했어요'를 누르면 그 자리에서 확인됨으로 바뀌고,
   * 다음에 열 때도 마지막 백업 이후의 확인이면 그대로 확인됨이다(backupMemory 참고).
   */
  const [confirmedAt, setConfirmedAt] = useState<string | null>(null);
  /* 제미나이 교차검증(2026-12-17) 실결함 ① — 상태 초깃값이 null 이라 기본 인자(저장소 읽기)가
     쓰이지 않고, 시트를 닫았다 열면 '확인됨'이 사라졌다. 저장소 값을 함께 본다. */
  const storedConfirmedAt = open ? readBackupConfirmedAt() : null;
  const effectiveConfirmedAt = confirmedAt ?? storedConfirmedAt;
  const backupConfirmed = isBackupConfirmed(lastBackupAt, effectiveConfirmedAt);
  const confirmBackup = () => {
    markBackupConfirmed();
    setConfirmedAt(new Date().toISOString());
    toast.show(
      tr(
        '확인했어요. 다음에 앱을 지우거나 기기를 바꿔도 이 파일로 일정을 되살릴 수 있어요.',
        'Noted. If you change devices or clear the app, this file can restore your plans.',
      ),
      'success',
    );
  };

  /**
   * v23.77 ③ — 1단계 버튼('백업 파일로 저장')을 누르면 **그 자리에서** 백업 파일을 내려받는다(마이 › 고급의 백업과
   * 같은 함수 lib/backupExport). 받자마자 1단계 칩이 초록 '1 백업 저장 완료'로 바뀌고 2단계(로그인·복원) 안내로
   * 넘어간다 — 화면을 떠났다 돌아와야만 진행이 보이던 흐름을 없앤다(3자 ⓐ). 자동 이관은 여전히 보류다.
   * user 가 없으면(옛 호출부) 예전처럼 마이 › 고급으로 보낸다.
   */
  const runBackup = async () => {
    if (backupBusy) return;
    if (!user) {
      goBackup();
      return;
    }
    setBackupBusy(true);
    try {
      const result = await exportBackupFile(user);
      markBackupConfirmed();
      setConfirmedAt(new Date().toISOString());
      toast.show(
        tr(
          `일정 ${result.plans}개 · 장소 ${result.items}곳을 백업했어요. 이제 2단계 — Google로 로그인한 뒤 복원해 주세요.`,
          `Backed up ${result.plans} plans and ${result.items} places. Next, step 2 — sign in with Google, then restore.`,
        ),
        'success',
      );
    } catch (error) {
      toast.show(
        error instanceof Error
          ? error.message
          : tr('백업 파일을 만들지 못했어요. 잠시 후 다시 시도해 주세요.', "Couldn't create the backup file. Please try again."),
        'error',
      );
    } finally {
      setBackupBusy(false);
    }
  };

  /* 시트가 실제로 보이는 순간 '안내를 봤다'로 남긴다 — 자동 유도·직접 열기 모두 같은 키. */
  useEffect(() => {
    if (open) markGuestNudgeSeen();
  }, [open]);

  const headline =
    reason === 'places'
      ? tr('장소 3곳을 담았어요 — 아직 이 기기에만 있어요', 'Three places in — they still live on this device only')
      : reason === 'share'
        ? tr('공유하기 전에, 이 일정이 어디에 있는지 확인해 두세요', 'Before sharing, check where this plan lives')
        : reason === 'strip'
          ? tr('로그인 전, 백업 파일을 먼저 받아 두세요', 'Before signing in, save a backup file first')
          : tr('일정은 이 기기에만 있어요', 'Your plans live on this device only');

  const linkGoogle = async () => {
    setLinking(true);
    try {
      await db.linkGoogle?.();
      toast.show(tr('Google 계정으로 이동해 연결을 마쳐 주세요.', 'Continue on Google to finish linking.'), 'success');
    } catch (error) {
      toast.show(
        error instanceof Error && /manual linking|disabled/i.test(error.message)
          ? tr(
              '지금은 Google 연결 설정이 꺼져 있어요. 로그아웃 화면에서 Google 로그인을 이용해 주세요.',
              'Google linking is not enabled yet. Please use Google sign-in from the login screen.',
            )
          : tr('Google 연결을 시작하지 못했어요. 잠시 후 다시 시도해 주세요.', "Couldn't start Google linking. Please try again."),
        'error',
      );
    } finally {
      setLinking(false);
    }
  };

  /**
   * v23.52 ② — 카카오 로그인 진입.
   * 카카오는 이 게스트 일정을 승계하지 않는다(보류 항목) — **새 계정으로 시작**하고
   * 그때부터 만드는 일정이 계정에 남는다. 버튼 옆 한 줄이 그 사실을 먼저 말한다.
   */
  const signInKakao = () => {
    setLinking(true);
    try {
      startKakaoLogin();
    } catch (error) {
      toast.show(
        error instanceof Error ? error.message : tr('카카오 로그인을 시작하지 못했어요.', "Couldn't start Kakao sign-in."),
        'error',
      );
      setLinking(false);
    }
  };

  /**
   * v23.76 ① — 지금 해야 할 단계(1 백업 저장 → 2 로그인 → 3 복원)를 버튼 앞에서 한 줄로 강조한다.
   * 자동 이관은 여전히 보류 — 단계의 순서만 분명히 말한다(백업 전/확인 전 = 1단계, 확인 완료 = 2단계).
   * v23.91 ② — '지금 할 일' 띠가 상태 줄(guest-sheet-backup-status)의 몫까지 한 줄로 맡는다.
   * 단계 번호를 본문에서도 '1단계 / 2단계'로 분명히 적어 칩(1/2 → 2/2)·버튼 배지와 같은 흐름으로 읽히게 한다.
   */
  const nextStep = dataMode === 'supabase' && backupConfirmed ? 2 : 1;
  /* v23.76 ① — 시트 높이(≤743 · 스크롤 0)를 지키려고 한 줄에 들어가는 짧은 문장으로 둔다(390px 시트 안쪽 310px). */
  const nextStepText =
    dataMode !== 'supabase'
      ? lastBackupAt
        ? backupConfirmed
          ? tr('저장 확인 완료 — 데모에서는 계정 연결이 꺼져 있어요', 'Backup confirmed — linking is off in this demo')
          : tr("1단계 — 파일을 확인하고 '저장했어요'를 눌러 주세요", "Step 1 — tap 'I saved it' once you've checked the file")
        : tr('1단계 — 백업 파일을 먼저 저장해 두세요', 'Step 1 — save a backup file first')
      : !lastBackupAt
        ? tr('1단계 — 백업 파일을 먼저 저장해 두세요', 'Step 1 — save a backup file first')
        : !backupConfirmed
          ? tr("1단계 — 파일을 확인하고 '저장했어요'를 눌러 주세요", "Step 1 — tap 'I saved it' once you've checked the file")
          : tr("2단계 — Google로 로그인 → 마이 › '백업 파일에서 복원'", "Step 2 — sign in with Google → My › 'Restore from backup'")

  /* v23.121 ⑥ — 제목 아래 진행 알약 문구(1/2 백업 저장 · 2/2 로그인·복원). 다음 할 일 줄의 옛 '{nextStep}/2' 토큰을 되살리지
     않도록 두 상태를 리터럴로 둔다(v23.89·v23.82 계약). */
  const moveProgressKo = nextStep === 2 ? '계정으로 옮기기 2/2 — 로그인·복원' : '계정으로 옮기기 1/2 — 백업 저장';
  const moveProgressEn = nextStep === 2 ? 'Move to account 2/2 — sign in, restore' : 'Move to account 1/2 — save backup';

  /** 마이 화면으로 보낸다 — v23.84 ① 부터 백업·복원 카드가 마이 맨 위에 있어 고급을 펼칠 필요가 없다(기존 호환 신호는 남겨 둔다). */
  const goBackup = () => {
    try {
      sessionStorage.setItem('moaplan.me.openAdvanced', '1');
    } catch {
      /* 저장소를 못 쓰면 그냥 마이로 보낸다(고급은 한 번 더 누르면 된다) */
    }
    onClose();
    navigate('/me');
  };

  return (
    <Modal open={open} onClose={onClose} label={tr('저장·백업 안내', 'Where your plans are saved')}>
      <div data-testid="guest-save-sheet" data-nudge={reason ?? ''}>
        <div className="-mx-5 -mt-5 mb-0.5 flex items-start justify-between rounded-t-[24px] bg-gradient-to-b from-[#EDF4FF] via-[#F6F3FF] to-white px-5 pb-1.5 pt-4">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF1F5] px-2.5 py-0.5 text-[12px] font-extrabold text-ink-soft">
              <Info size={12} /> {tr('게스트로 둘러보는 중', 'Browsing as a guest')}
            </p>
            <h2 className="mt-1 break-keep text-[18px] font-extrabold leading-snug tracking-tight text-ink">
              {headline}
            </h2>
            {/* v23.121 ⑥ — GPT-6 Luna: 수동 이관이 지금 몇 단계인지 한 화면에서 먼저 보이게.
                시트를 열자마자 제목 아래에 현재 단계를 알약으로 적는다(1/2 백업 저장 · 2/2 로그인·복원 —
                백업 확인을 마치면 2/2 로 바뀐다). 자동 이관은 여전히 보류 — 직접 누르는 단계만 말한다. */}
            <p
              className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-white px-2 py-[2px] text-[12px] font-extrabold leading-4 text-brand-700 ring-1 ring-[#B9D6FF]"
              data-testid="guest-sheet-progress"
              data-progress={nextStep}
            >
              {tr(moveProgressKo, moveProgressEn)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="-mr-1.5 -mt-1 rounded-full p-2 text-ink-faint active:bg-[#F2F4F6]"
            aria-label={tr('닫기', 'Close')}
          >
            <X size={18} />
          </button>
        </div>

        {/*
         * v23.86 ① — 설명서형 3단 안내(어디에 저장되나요 / 이럴 때 사라져요 / 지금 해 두면 안전해요)를
         * 첫 화면에서는 **핵심 경고 한 블록**만 남기고, 나머지 설명은 '자세히 보기'(details)로 접는다.
         * 사실은 하나도 줄이지 않는다 — 임시 게스트 계정·사실과 맞춘 문구·① 백업 → ② 로그인 → ③ 복원 안내는
         * details 안에 그대로 있고, 진행 막대·단계 칩·경로·마지막 백업·확인 버튼은 아래 초록 카드에 그대로 있다.
         */}
        <ul className="mt-1 space-y-1">
          <li className="flex gap-2.5 rounded-[20px] bg-white px-3 py-1.5 ring-1 ring-[#E3E8EF] shadow-[0_2px_10px_rgba(17,24,39,0.04)]" data-testid="guest-save-summary">
            <AlertTriangle size={16} className="mt-0.5 shrink-0 text-ink-soft" />
            <div className="min-w-0">
              {/* v23.101 ③ — 12px 두 번째 줄을 13px 한 문장으로 합쳤다(같은 사실을 두 층으로 쌓지 않는다). */}
              {/* v23.106 ② — 상단 설명 20~30% 축약(60자 → 47자): '브라우저 기록·사이트 데이터' 같은 열거를 '기록'으로 줄이고
                  같은 사실은 '자세히 보기'(guest-save-risk) 안에 그대로 둔다. */}
              <p className="text-[13px] font-extrabold leading-snug text-ink">
                {tr(
                  '이 휴대폰의 임시 게스트 계정에만 저장돼요 — 기록을 지우거나 기기를 바꾸면 사라져요',
                  'Saved only in a temporary guest account on this phone — clearing history or switching devices erases it',
                )}
              </p>
            </div>
          </li>
          <li>
            <details className="group rounded-[18px] bg-[#F6F8FB] px-3 py-0.5" data-testid="guest-sheet-more">
              <summary className="flex min-h-[32px] cursor-pointer list-none items-center justify-between gap-1 text-[12px] font-bold text-ink-soft">
                <span className="inline-flex items-center gap-1">
                  <Info size={12} /> {tr('자세히 보기', 'More')}
                </span>
                <ChevronDown size={12} className="shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <div className="space-y-1.5 pb-1.5">
                <div data-testid="guest-save-where">
                  <p className="text-[12.5px] font-extrabold text-ink">{tr('어디에 저장되나요', 'Where it is saved')}</p>
                  <p className="mt-0.5 text-[12px] leading-snug text-ink-soft">
                    {/*
                      * v23.52 ② — 사실과 맞춘다. 실서버에서 게스트는 '익명 게스트 계정'을 갖고 그 계정에 저장된다
                      * (계정에 안 올라갔다고 적으면, 아래 카카오 로그인 고지와 앞뒤가 맞지 않는다).
                      * 사용자에게 중요한 사실은 **그 계정이 이 기기에서만 열린다**는 것이다.
                      */}
                    {tr(
                      '이 기기에서만 열리는 임시 게스트 계정에 저장돼요 · 로그인 계정과는 별개예요.',
                      'Saved in a temporary guest account only this device can open — separate from a signed-in account.',
                    )}
                  </p>
                </div>
                <div data-testid="guest-save-risk">
                  <p className="text-[12.5px] font-extrabold text-ink">{tr('이럴 때 사라져요', 'When it can disappear')}</p>
                  <p className="mt-0.5 text-[12px] leading-snug text-ink-soft">
                    {tr(
                      '브라우저 기록·사이트 데이터 삭제, 기기 변경, 시크릿 창을 닫으면 사라져요.',
                      'Clearing browser history/site data, switching devices, or closing a private window erases it.',
                    )}
                  </p>
                </div>
                <div data-testid="guest-save-keep">
                  <p className="text-[12.5px] font-extrabold text-ink">{tr('지금 해 두면 안전해요', 'Safe to do now')}</p>
                  <p className="mt-0.5 text-[12px] leading-snug text-ink-soft">
                    {tr(
                      "백업 파일을 한 번 받아 두고, 로그인 뒤 마이 › '백업 파일에서 복원'으로 불러오면 다른 기기에서도 이어져요. 받은 파일은 폰 다운로드 폴더에 남고, 복원할 때 파일 선택 창에서 그 파일을 골라요.",
                      "Save a backup file once, sign in, then restore from My › 'Restore from backup' to keep it on other devices. The file stays in your phone’s Downloads folder — pick it in the file picker when restoring.",
                    )}
                  </p>
                </div>
              </div>
            </details>
          </li>
        </ul>

        {/* 지금 해 두면 안전해요 — 슬림 카드: 진행 막대 · 단계 칩 · 경로 · 마지막 백업 · 확인 */}
        <div className="mt-1 rounded-[22px] bg-[#F3F8FF] px-3 py-1.5 ring-1 ring-inset ring-[#E1ECFB]" data-testid="guest-sheet-safe-card">
          {/*
           * v23.67 ⑤ — '백업 저장 → 로그인 → 복원' 3단계를 **한 줄**로(Claude 3순위).
           * v23.71 ④ — 3단계를 칩 3개 대신 **진행 막대 하나 + 한 줄 상태**로 단순화한다(Claude:
           * "3단계 문구가 복잡 — 진행 막대 하나로"). 첫 칸만 백업 상태에 따라 색이 바뀐다(전=연회색 · 확인 전=노랑 · 완료=초록).
           */}
            {/*
             * v23.88 ③ — 3단계(1 백업 저장 → 2 로그인 → 3 복원)를 **2단계 흐름** '1/2 백업 저장 → 2/2 로그인·복원'으로
             * 정리한다(GPT-6 Luna·Claude Haiku 5.5 공통: '1/2 → 2/2처럼 단계를 숫자로, 복원까지 흐름을 더 짧게').
             * 진행 막대도 2칸으로 줄이고, 첫 칸은 백업 상태에 따라 색이 바뀐다(전=연회색 · 확인 전=노랑 · 완료=초록).
             */}
          <div data-testid="guest-sheet-steps-wrap">
            {/*
             * v23.118 ⑤ — 1/2·2/2 단계 시각 대비 강화: 완료·현재·다음 세 상태가 한눈에 갈리도록
             *  · 현재 단계 = 흰 배경 + 브랜드 링(2px) + 브랜드 글자
             *  · 완료한 1단계 = 흰 배경 + 회색 링 + 초록 체크
             *  · 다음 2단계 = 투명 배경 + 옅은 링 + 흐린 글자
             * 진행 막대 첫 칸도 지금 단계(1단계)에 맞춰 브랜드 색을 살린다(완료 = 브랜드 · 확인 전 = 55%).
             */}
            <span className="flex items-center gap-1" aria-hidden="true" data-testid="guest-sheet-steps-bar">
              <span className={`h-1.5 flex-1 rounded-full ${backupConfirmed ? 'bg-brand' : lastBackupAt ? 'bg-brand/55' : 'bg-brand'}`} />
              <span className={`h-1.5 flex-1 rounded-full ${backupConfirmed ? 'bg-brand/70' : 'bg-[#D5DBE3]'}`} />
            </span>
            {/* v23.76 ① — 단계마다 칩을 입혀 지금 단계를 색으로 대비시킨다(백업 전/확인 전 = 현재, 완료 = 체크, 2/2 차례 = 브랜드 채움). */}
            <p className="mt-1 flex flex-wrap items-center gap-1 text-[12px] font-bold leading-4 text-ink-soft" data-testid="guest-sheet-steps">
              <span
                className={`rounded-full px-1.5 py-[1px] ${
                  backupConfirmed
                    ? 'bg-white text-ink ring-1 ring-[#8B95A1]'
                    : 'bg-white text-brand ring-2 ring-brand'
                }`}
                data-step="1"
                data-active={backupConfirmed ? 'false' : 'true'}
              >
                {/* v23.91 ② — 시각 토큰(1/2)은 그대로 두고, 스크린리더에는 '1단계'로 읽히게 한다. */}
                <span className="sr-only">{tr('1단계 ', 'Step 1 ')}</span>
                {lastBackupAt
                  ? backupConfirmed
                    ? tr('1/2 백업 저장 완료', '1/2 Backup saved')
                    : tr('1/2 백업 저장 확인 전', '1/2 Backup unconfirmed')
                  : tr('1/2 백업 저장', '1/2 Save backup')}
                {backupConfirmed && <CheckCircle2 size={11} className="ml-0.5 inline-block align-[-1px] text-[#0F8A4B]" aria-hidden="true" />}
              </span>
              <span aria-hidden="true" className="text-ink-faint">→</span>
              <span
                className={`rounded-full px-1.5 py-[1px] ${backupConfirmed ? 'bg-brand text-white' : 'text-ink-mute ring-1 ring-[#D5DBE3]'}`}
                data-step="2"
                data-active={backupConfirmed ? 'true' : 'false'}
              >
                <span className="sr-only">{tr('2단계 ', 'Step 2 ')}</span>
                {tr('2/2 로그인 → 복원', '2/2 Sign in → restore')}
              </span>
            </p>
          </div>
          {/*
           * v23.68 ⑥ — 로그인만으로는 이 기기의 게스트 일정이 옮겨지지 않고, *복원*까지 해야 새 계정에 들어간다
           * (자동 이관은 여전히 보류 — 직접 누르는 길만 안내). v23.73 ③ — 로그인 버튼 위 한 줄이 같은 사실을 말하므로 짧게.
           */}
          {/* v23.126 ① — 문장 경량화: 복원 안내와 완료 조건(finish)이 같은 말을 두 줄로 되풀이하던 것을
              한 문장으로 합친다(Gemini: 05-guest-save-sheet 문장 밀도). 단계·경로·버튼은 그대로다. */}
          {/* v23.129 ③ — '로그인 → 복원'은 바로 위 칩(2/2 로그인 → 복원)이 이미 말하므로 중복을 걷고
              390px 한 줄(290px ≤ 310)로 줄인다(Gemini: 05-guest-save-sheet 잔여 밀도). */}
          <p className="mt-1 text-[13px] leading-snug text-ink-soft" data-testid="guest-sheet-steps-note">
            {tr(
              '복원하면 계정에 남아요 — 홈에 새 일정이 보이면 완료',
              'Restoring keeps it in your account — a new plan on Home means you are done',
            )}
          </p>
          {/*
           * v23.101 ③ — 별도 파란 상자로 떠 있던 '지금 할 일 한 줄'(guest-sheet-next-step)을 녹색 카드 안으로 합쳐
           * 정보 층위를 하나 줄였다. 단계 칩 바로 아래에서 같은 흐름(칩 → 다음 할 일 → 버튼)으로 읽힌다.
           */}
          {/* v23.102 ② — 녹색 안전 카드 안에 파란 상자·흰 경로 상자가 겹쳐 '상자 속 상자'로 읽히던 것을 줄인다(Gemini).
              다음 할 일은 상자 없이 브랜드 글자 한 줄로, 경로는 상자 없이 12px 두 줄로 둔다(문구·testid·role 그대로). */}
          {/* v23.127 ② — Gemini: 진행 박스(칩·안내·1단계 소제목·경로 2줄)가 텍스트 덩어리처럼 밀집. 문구는 그대로 두고
              단계 칩 위 2px·안내 위 2px·1단계 위 4px·경로 위 4px·경로 행간 15→18px 로 숨통을 준다(+≈14px · 시트 h ≤ 743 유지). */}
          <div className="mt-1.5">
            <p
              className="flex items-center gap-1.5 text-[13px] font-bold leading-snug text-brand-700"
              data-testid="guest-sheet-next-step"
              data-step={nextStep}
              role="status"
            >
              <Info size={13} className="shrink-0" aria-hidden="true" />
              {nextStepText}
            </p>
          </div>
          {/*
           * v23.71 ④ — 백업 파일이 **어디에 어떤 이름으로** 저장되고, 로그인 후 **어디서** 불러오는지
           * 한 줄로 분명히 안내한다(GPT: "저장 위치·파일명·복원 진입 경로를 명확히"). 실제 파일 이름은
           * 마이 › 고급의 내보내기가 `moaplan-backup-<날짜>.json` 으로 만든다.
           * v23.81 ① — 두 줄로 늘어나던 경로를 한 줄 상자로 압축(중복 설명 제거)하고 12px 로 읽기 쉽게.
           */}
          <p className="mt-1.5 text-[12px] leading-[18px] text-ink-soft" data-testid="guest-sheet-backup-path">
            {/* v23.119 ④ — 처음 보는 사람도 1/2·2/2 단계와 같은 번호로 바로 따라가게: 줄 앞에 원 번호(1·2)를 그림으로 붙인다
                (CSS ::before — innerText 는 그대로라 기존 문구·계약 불변). */}
            <span className="block before:mr-1 before:inline-flex before:h-4 before:w-4 before:items-center before:justify-center before:rounded-full before:bg-brand before:text-[12px] before:font-extrabold before:leading-none before:text-white before:align-[-2px] before:content-['1']">
              {tr('다운로드 › moaplan-backup-날짜.json', 'Downloads › moaplan-backup-date.json')}
            </span>
            <span className="block before:mr-1 before:inline-flex before:h-4 before:w-4 before:items-center before:justify-center before:rounded-full before:bg-[#8B95A1] before:text-[12px] before:font-extrabold before:leading-none before:text-white before:align-[-2px] before:content-['2']">
              {tr("마이 › '백업 파일에서 복원'", "My › 'Restore from backup file'")}
            </span>
          </p>
          {/* v23.126 ① — 경로 도움 줄(guest-sheet-path-help)을 걷었다. '다운로드 폴더·파일 선택 창' 사실은
              위 '자세히 보기'의 안전 조치 문장 끝에 그대로 남겼다(같은 말을 첫 화면에 두 번 쌓지 않는다). */}
          {/* v23.92 ① — 백업 전에는 '아직 백업 파일을 받은 적이 없어요'를 띄우지 않는다. 1/2 칩과 다음 단계 띠가
              이미 '저장 전'을 말하므로 같은 말이 세 번 겹쳤다(Gemini Pro). 마지막 백업 시각이 있을 때만 사실을 보여 준다. */}
          {typeof lastBackupAt === 'string' && lastBackupAt && (
            <p className="mt-0.5 text-[12px] font-semibold leading-snug text-ink-soft" data-testid="guest-sheet-last-backup">
              {tr(
                `마지막 백업 ${formatBackupDay(lastBackupAt)} (${backupAgeLabel(lastBackupAt)})`,
                `Last backup ${formatBackupDay(lastBackupAt)} (${backupAgeLabel(lastBackupAt)})`,
              )}
            </p>
          )}
          {/*
            * v23.64 ⑤ — 같은 안내를 세 번 반복하면 '진전'이 없다. 받은 **횟수**를 사실로 적고,
            * 세 번째부터는 파일을 더 받는 대신 **계정으로 옮겨 두기**를 한 번 권인다
            * (자동 이관은 여전히 보류 — 직접 누르는 길만 안내한다).
            */}
          {backupCount > 0 && (
            <p className="text-[12px] font-semibold leading-snug text-ink-soft" data-testid="guest-sheet-backup-count">
              {backupCount >= BACKUP_RECOMMEND_AT
                ? tr(
                    `이 기기에서 백업 ${backupCount}번째 — 이제는 파일보다 계정으로 옮겨 두면 기기를 바꿔도 그대로 이어져요.`,
                    `Backup ${backupCount} on this device — at this point, moving to an account keeps it across devices.`,
                  )
                : tr(`이 기기에서 백업 ${backupCount}번째예요.`, `Backup ${backupCount} on this device.`)}
            </p>
          )}
          {/*
           * v23.62 ⑤ — 받기만 하고 끝나지 않게 **확인** 한 단계를 둔다(GPT: "백업 알림만 있고 확인이 없다").
           * 파일은 휴대폰 '다운로드' 폴더에 떨어지는데 그 사실을 모르면 잃어버리고도 백업했다고 믿는다.
           * '저장했어요'를 누르면 기기에 확인 시각이 남아, 다음에 열 때는 확인된 상태로 보인다(강제 없음).
           */}
          {lastBackupAt &&
            (backupConfirmed ? (
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5" data-testid="guest-sheet-backup-confirmed">
                <p className="flex items-center gap-1 text-[12px] font-bold text-ink">
                  <CheckCircle2 size={12} />
                  {tr(
                    `파일 저장 확인됨 · ${formatBackupDay(effectiveConfirmedAt ?? lastBackupAt)}`,
                    `File confirmed · ${formatBackupDay(effectiveConfirmedAt ?? lastBackupAt)}`,
                  )}
                </p>
                {/*
                 * v23.63 ② — '확인됨'은 **내가 받았다고 누른 사실**이지 파일이 있다는 증거가 아니다
                 * (Claude·GPT: "실제 파일 존재를 검증하지 않는다"). 다운로드를 못 찾은 사람이
                 * 바로 다시 받을 수 있게, 확인 뒤에도 한 번 더 저장하는 길을 같은 자리에 둔다.
                 */}
                <button
                  type="button"
                  onClick={goBackup}
                  className="min-h-[26px] rounded-full px-1.5 text-[12px] font-bold text-ink underline decoration-[#C5CED9] underline-offset-2 active:bg-[#EEF1F5]"
                  data-testid="guest-sheet-backup-again"
                >
                  {tr('파일이 없으면 다시 저장', 'No file? Save again')}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={confirmBackup}
                className="mt-1.5 inline-flex min-h-[32px] items-center gap-1 rounded-full bg-white px-2.5 text-[12px] font-bold text-ink ring-1 ring-[#D5DBE3] active:bg-[#F2F4F6]"
                data-testid="guest-sheet-backup-confirm"
              >
                <CheckCircle2 size={12} />
                {tr("휴대폰 '다운로드' 폴더에 저장했어요", "I saved it to 'Downloads'")}
              </button>
            ))}
        </div>

        <div className="mt-1 space-y-1">
          {/*
           * v23.71 ④ — v23.69 ②의 로그인 버튼 직전 3단계 파란 띠는 바로 위 안내 카드의 진행 막대와
           * 같은 말을 두 번 하고 있어 걷어냈다(Claude·GPT: "3단계 표시가 복잡 / 단순화"). 이제 시트에는
           * 진행 막대 하나와 저장 위치·파일명·불러오기 경로 한 줄만 남는다. 자동 이관 약속은 없다.
           */}
          {/*
           * v23.76 ① — '백업 저장 → 로그인 → 복원' 순서를 버튼 앞에서 한 줄로 강조한다(3자 1순위: 순서가 헷갈린다).
           * 단계 번호 원 + 지금 할 일 한 줄 — 자동 이관은 여전히 보류(직접 누르는 길만 안내).
           */}
          {/*
           * v23.89 ① — 단계 숫자(1/2·2/2)는 위 진행 막대·칩과 버튼 배지만 맡는다. 이 줄의 숫자 배지를 걷어
           * 같은 토큰이 시트 안에서 반복 노출되던 것을 줄인다(Claude Haiku 5.5: 단계 표기 과잉 안내).
           *
           * v23.101 ③ — 이 '지금 할 일' 줄은 위 녹색 카드 안으로 옮겼다(goes inside guest-sheet-safe-card).
           */}
          {dataMode === 'supabase' ? (
            <>
              {/*
               * v23.76 ① — 1단계(백업 저장)를 먼저·브랜드 채움으로 올리고 2단계(로그인)는 그 아래로 내린다.
               * 시트의 단계 순서와 버튼 순서를 같게 해 '로그인부터' 누르는 흐름을 줄인다(자동 이관 약속 없음).
               */}
              {/*
               * v23.78 ② — 1단계(백업)가 끝나면 2단계(Google)가 주된 파란 채움 버튼이 되고,
               * 백업 버튼은 흰 테두리 보조 버튼으로 물러난다(다음 행동이 한눈에 보이게).
               * 백업 전에는 지금처럼 1단계가 브랜드 채움이다.
               */}
              <button
                type="button"
                disabled={backupBusy}
                onClick={() => void runBackup()}
                className={
                  backupConfirmed
                    ? 'flex w-full items-center justify-center gap-1.5 rounded-box bg-white py-2.5 text-[13px] font-bold text-ink-soft ring-1 ring-[#E5E8EB] active:bg-[#F7F8FA] disabled:opacity-60'
                    : 'btn-primary disabled:opacity-70'
                }
                data-testid="guest-sheet-backup"
                data-emphasis={backupConfirmed ? 'secondary' : 'primary'}
              >
                <span
                  className={`flex h-4 min-w-[22px] shrink-0 items-center justify-center rounded-full px-1 text-[12px] font-black leading-none ${
                    backupConfirmed ? 'bg-brand-50 text-brand ring-1 ring-brand-200' : 'bg-white/25 text-white'
                  }`}
                >
                  1/2
                </span>
                <CloudDownload size={15} /> {backupBusy ? tr('백업 만드는 중…', 'Preparing backup…') : backupConfirmed ? tr('백업 파일 다시 저장', 'Save the backup again') : tr('백업 파일로 저장하러 가기', 'Go save a backup file')}
              </button>
                {/*
                 * v23.91 ② — 버튼 아래 '백업 상태' 줄을 걷어냈다. 바로 위 '1단계/2단계' 띠가 같은 상태를
                 * 한 곳에서 말하고(role=status), 시트에서 같은 말이 네 번 반복되던 것을 세 번으로 줄인다
                 * (Gemini Pro: 상단 경고·진행 바·파란 줄·버튼 하단 상태가 같은 말을 되풀이).
                 */}
              {/*
               * v23.73 ③ — 로그인 버튼 **바로 위**에서 자동 이관이 아님을 한 번 더 짚는다(GPT·Claude 공통:
               * "로그인하면 현재 기기의 일정은 자동으로 옮겨지지 않아요"를 버튼 주변에 명시).
               * 자동 이관은 여전히 보류 — 직접 복원하는 길만 안내한다.
               */}
              {/*
               * v23.73 ③ — 로그인 버튼 바로 위에서 자동 이관이 아님을 한 번 더 짚는다.
               * v23.74 ② — 시트 맨 아래 따로 있던 카카오 고지(guest-sheet-kakao)와 같은 말이 두 곳에
               * 흩어져 시선이 갈렸다(Gemini: 안내 위치 일원화). 로그인 버튼 공통 안내 한 줄이
               * Google·카카오 둘 다를 한 번에 말하고, 맨 아래 상자는 없앤다(자동 이관 아님 유지).
               * v23.83 ② — '③ 복원까지 해야 이 계정에 남아요'가 초록 카드·경로 상자·이 고지 세 곳에
               * 겹쳐 읽혔다(Gemini 2순위). 사실은 초록 카드 한 곳(③ 단계 안내)이 맡고, 이 줄은
               * 로그인 자체의 뜻(자동 이관 아님·카카오 새 계정)만 짧게 남긴다.
               */}
              {/* v23.84 ③ — 하단 밀도 정돈: 1단계(백업)와 2단계(로그인) 사이를 옅은 구분선으로 나누고,
                  로그인 고지는 핵심 경고라 13px 로 키운다(문장은 한 줄 그대로). */}
              {/*
               * v23.87 ② — 1단계(백업 저장) 완료 전에는 로그인 영역(Google·카카오)을 닫힌 '접기'
               * 안으로 넣는다(Gemini 1순위). 첫 화면에 주 버튼은 '백업 파일로 저장하러 가기' 하나만
               * 브랜드 채움으로 보이고, 로그인은 '② 로그인 — 백업 저장 후에' 한 줄로 낮춰 시선을 모은다.
               * 백업이 확인되면 접기가 사라지고 기존 로그인 영역이 열리며 Google 버튼이 주 버튼이 된다.
               */}
              {backupConfirmed ? (
                <div className="!mt-2 space-y-1.5 border-t border-[#EEF1F5] pt-2" data-testid="guest-sheet-login-group" data-state="open">
                  {/*
                   * v23.103 ④ — 로그인 버튼 바로 위에서 '옮기지 못한다'만 말하던 것을 '어떻게 옮기는지'까지
                   * 상시 한 줄로 잡아 준다(Haiku 5.5: "로그인 버튼 근처에 '기존 일정은 백업 파일로 옮길 수 있어요' 상시 안내").
                   * 긍정 경로가 앞, 주의(자동 이관 아님·카카오 새 계정)가 뒤. 이관 약속은 아니다.
                   */}
                  <p
                    className="px-1 text-[13px] font-semibold leading-snug text-ink-soft"
                    data-testid="guest-sheet-login-note"
                  >
                    {tr(
                      '로그인해도 이 일정은 계정으로 안 넘어가요 — 백업 파일로 옮기고 · 카카오는 새 계정이에요',
                      'Signing in does not move this plan — a backup file does; Kakao starts a new account',
                    )}
                  </p>
                  <button
                    type="button"
                    disabled={linking}
                    onClick={() => void linkGoogle()}
                    className="btn-primary disabled:opacity-60"
                    data-testid="guest-sheet-link-google"
                    data-emphasis="primary"
                  >
                    <span
                      className="flex h-4 min-w-[22px] shrink-0 items-center justify-center rounded-full bg-white/25 px-1 text-[12px] font-black leading-none text-white"
                    >
                      2/2
                    </span>
                    <Smartphone size={16} /> {linking ? tr('연결 중…', 'Linking…') : tr('Google로 로그인', 'Sign in with Google')}
                  </button>
                  {kakaoLoginAvailable && (
                    <button
                      type="button"
                      disabled={linking}
                      onClick={signInKakao}
                      className="flex w-full items-center justify-center gap-1.5 rounded-box bg-[#FEE500] py-2.5 text-[13px] font-bold text-[#191919] active:scale-[0.99] disabled:opacity-60"
                      data-testid="guest-sheet-signin-kakao"
                    >
                      {/* v23.118 ④ — Google의 2/2 배지와 같은 모양·크기·자리(맨 앞)로 맞춰 로그인 버튼 두 개의 시각 규칙을 통일한다. */}
                      <span className="flex h-4 min-w-[22px] shrink-0 items-center justify-center rounded-full bg-[#191919]/10 px-1 text-[12px] font-black leading-none text-[#191919]">
                        2/2
                      </span>
                      <LogIn size={15} /> {tr('카카오로 로그인 (새 계정으로 시작)', 'Sign in with Kakao (new account)')}
                    </button>
                  )}
                </div>
              ) : (
                <details
                  className="group !mt-2 rounded-box border border-[#EEF1F5] bg-[#FBFCFD] px-2.5"
                  data-testid="guest-sheet-login-fold"
                >
                  <summary
                    className="flex min-h-[36px] cursor-pointer list-none items-center justify-between gap-1 text-[12px] font-bold text-ink-soft"
                    data-testid="guest-sheet-login-fold-summary"
                    data-state={lastBackupAt ? 'unconfirmed' : 'none'}
                  >
                    <span className="inline-flex min-w-0 items-center gap-1.5">
                      <span
                        className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#E9EDF2] text-ink-mute"
                        aria-hidden="true"
                      >
                        <LogIn size={10} />
                      </span>
                      <span className="min-w-0 break-keep leading-snug">
                        {lastBackupAt
                          ? tr("로그인 — 위에서 '저장했어요'를 누르면 넘어가요", "Sign in — tap 'I saved it' above to unlock")
                          : tr('로그인 — 백업 파일을 저장한 뒤에 눌러요', 'Sign in — after saving a backup file')}
                      </span>
                    </span>
                    <ChevronDown size={12} className="shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
                  </summary>
                  <div className="space-y-1.5 pb-2" data-testid="guest-sheet-login-fold-body">
                    {/* v23.103 ④ — 접힌 로그인 안내를 펼쳤을 때도 같은 긍정 경로 문장을 유지한다(상시). */}
                    <p
                      className="px-1 text-[13px] font-semibold leading-snug text-ink-soft"
                      data-testid="guest-sheet-login-note"
                    >
                      {tr(
                        '로그인해도 이 일정은 계정으로 안 넘어가요 — 백업 파일로 옮기고 · 카카오는 새 계정이에요',
                        'Signing in does not move this plan — a backup file does; Kakao starts a new account',
                      )}
                    </p>
                    <button
                      type="button"
                      disabled={linking}
                      onClick={() => void linkGoogle()}
                      className="flex w-full items-center justify-center gap-1.5 rounded-box bg-white py-2.5 text-[13px] font-bold text-ink-soft ring-1 ring-[#E5E8EB] active:bg-[#F7F8FA] disabled:opacity-60"
                      data-testid="guest-sheet-link-google"
                      data-emphasis="outline"
                    >
                      <span
                        className="flex h-4 min-w-[22px] shrink-0 items-center justify-center rounded-full bg-brand-50 px-1 text-[12px] font-black leading-none text-brand ring-1 ring-brand-200"
                      >
                        2/2
                      </span>
                      <Smartphone size={16} /> {linking ? tr('연결 중…', 'Linking…') : tr('Google로 로그인', 'Sign in with Google')}
                    </button>
                    {kakaoLoginAvailable && (
                      <button
                        type="button"
                        disabled={linking}
                        onClick={signInKakao}
                        className="flex w-full items-center justify-center gap-1.5 rounded-box bg-[#FEE500] py-2.5 text-[13px] font-bold text-[#191919] active:scale-[0.99] disabled:opacity-60"
                        data-testid="guest-sheet-signin-kakao"
                      >
                        <span className="flex h-4 min-w-[22px] shrink-0 items-center justify-center rounded-full bg-[#191919]/10 px-1 text-[12px] font-black leading-none text-[#191919]">
                          2/2
                        </span>
                        <LogIn size={15} /> {tr('카카오로 로그인 (새 계정으로 시작)', 'Sign in with Kakao (new account)')}
                      </button>
                    )}
                  </div>
                </details>
              )}
            </>
          ) : (
            <>
              <p className="rounded-box bg-[#F4F5F7] px-3 py-1.5 text-[13px] font-semibold leading-snug text-ink-soft" data-testid="guest-sheet-demo-note">
                {tr(
                  '데모에서는 계정 연결이 꺼져 있어요 — 아래 백업 파일이 지금 쓸 수 있는 방법이에요.',
                  'Linking is off in this demo — the backup file below is the way to keep it.',
                )}
              </p>
              <button
                type="button"
                disabled={backupBusy}
                onClick={() => void runBackup()}
                className="btn-primary disabled:opacity-70"
                data-testid="guest-sheet-backup"
                data-emphasis={backupConfirmed ? 'secondary' : 'primary'}
              >
                <span
                  className={`flex h-4 min-w-[22px] shrink-0 items-center justify-center rounded-full px-1 text-[12px] font-black leading-none ${
                    backupConfirmed ? 'bg-brand-50 text-brand ring-1 ring-brand-200' : 'bg-white/25 text-white'
                  }`}
                >
                  1/2
                </span>
                <CloudDownload size={15} /> {backupBusy ? tr('백업 만드는 중…', 'Preparing backup…') : backupConfirmed ? tr('백업 파일 다시 저장', 'Save the backup again') : tr('백업 파일로 저장하러 가기', 'Go save a backup file')}
              </button>
              {/* v23.91 ② — 데모에서도 버튼 아래 '백업 상태' 줄은 걷어냈다(위 '1단계/2단계' 띠가 상태를 말한다). */}
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}

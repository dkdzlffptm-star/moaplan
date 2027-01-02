import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, CloudDownload, Download, FolderOpen, Info, X } from 'lucide-react';
import { GoogleGIcon } from './ui/GoogleGIcon';
import { KakaoBubbleIcon } from './ui/KakaoBubbleIcon';
import { Modal } from './ui/Modal';
import { useToast } from './ui/Toast';
import { db, dataMode } from '../services/db';
import { navigate } from '../lib/router';
import { useTranslate } from '../lib/i18n';
import { markGuestNudgeSeen, type GuestNudgeReason } from '../lib/guestNudge';
import { backupAgeLabel, formatBackupDay, isBackupConfirmed, markBackupConfirmed, readBackupConfirmedAt, readBackupCount, readLastBackupAt, BACKUP_RECOMMEND_AT } from '../lib/backupMemory';
import { kakaoLoginAvailable, startKakaoLogin } from '../lib/kakaoLogin';
import { exportBackupFile } from '../lib/backupExport';
import { clearLinkIntent, markLinkIntent } from '../lib/authErrors';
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
        ) +
          tr(' · 숙소 비번·예약번호가 들어 있으니 남에게 보내지 마세요', " · contains door codes and booking numbers — don't share it"),
        'success',
        { duration: 5200 },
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
    /* v23.201 ① — 로그인해 돌아왔을 때 성공/취소/충돌을 토스트로 알릴 수 있게 60초 표식을 남긴다. */
    markLinkIntent('google');
    try {
      await db.linkGoogle?.();
      toast.show(tr('Google 계정으로 이동해 연결을 마쳐 주세요.', 'Continue on Google to finish linking.'), 'success');
    } catch (error) {
      clearLinkIntent();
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
   * v23.144 ① — '1/2 백업 저장' 4중 문구 구조 압축(Gemini·GPT 1순위):
   *   제목 아래 진행 알약(계정으로 옮기기 1/2 — 백업 저장)과 '지금 할 일' 줄(1단계 — 백업 파일을 먼저 저장해 두세요)을 걷었다.
   *   남는 곳은 **단계 칩 한 줄**(1/2 백업 저장 → 2/2 로그인·복원 · role=status)과 **주 버튼 배지(1/2)** 두 곳뿐이다.
   *   data-step 은 단계 칩과 같은 기준(backupConfirmed)으로 정해 칩 색과 어긋나지 않게 한다(v23.144).
   *   지금 할 동작은 주 버튼 라벨이 직접 말한다(백업 파일 저장 · 누르면 이 자리에서 내려받는다).
   */
  const nextStep = backupConfirmed ? 2 : 1;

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
        {/* v23.139 ② — 인지 부하 다이어트: 헤더 워시·회색 게스트 알약을 걷어 평문 한 줄로 두고
            (첫눈에 제목 → 지금 단계 알약 → 해야 할 일 하나로 읽히게), 박스 층을 4개에서 CTA 하나로 줄인다. */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="flex items-center gap-1 text-[12px] font-bold leading-4 text-ink-soft">
              <Info size={12} aria-hidden="true" /> {tr('게스트로 둘러보는 중', 'Browsing as a guest')}
            </p>
            {/* v23.143 ② — 제목 위 여백을 1단계 줄여 시트 높이를 다이어트(433→~423). */}
            <h2 className="mt-0.5 break-keep text-[18px] font-extrabold leading-snug tracking-tight text-ink">
              {headline}
            </h2>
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
        {/* v23.139 ② — 경고 요약은 박스(테두리·그림자·곡률)를 걷어 평평한 한 줄로. 사실 문구·13px·testid 그대로. */}
        <div className="mt-2 flex gap-2 bg-white" data-testid="guest-save-summary">
          <AlertTriangle size={16} className="mt-0.5 shrink-0 text-ink-soft" />
          <div className="min-w-0">
            <p className="text-[13px] font-extrabold leading-snug text-ink">
              {tr(
                '이 휴대폰의 임시 게스트 계정에만 저장돼요 — 기록을 지우거나 기기를 바꾸면 사라져요',
                'Saved only in a temporary guest account on this phone — clearing history or switching devices erases it',
              )}
            </p>
          </div>
        </div>

        {/* 지금 해 두면 안전해요 — 슬림 카드: 진행 막대 · 단계 칩 · 경로 · 마지막 백업 · 확인 */}
        <div className="mt-1.5 border-t border-[#EEF1F5] pt-1.5" data-testid="guest-sheet-safe-card">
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
            {/* v23.144 ① — 이제 이 칩 한 줄이 시트의 유일한 단계 표시다(진행 알약·지금 할 일 줄 제거).
                role=status·data-step 을 이 줄로 옮겨 보조기기도 현재 단계를 한 곳에서 읽는다. */}
            {/*
             * v23.118 ⑤ — 1/2·2/2 단계 시각 대비 강화: 완료·현재·다음 세 상태가 한눈에 갈리도록
             *  · 현재 단계 = 흰 배경 + 브랜드 링(2px) + 브랜드 글자
             *  · 완료한 1단계 = 흰 배경 + 회색 링 + 초록 체크
             *  · 다음 2단계 = 투명 배경 + 옅은 링 + 흐린 글자
             * 진행 막대 첫 칸도 지금 단계(1단계)에 맞춰 브랜드 색을 살린다(완료 = 브랜드 · 확인 전 = 55%).
             */}
            {/* v23.164 ① — 단계 표기를 앱 전역 정수 체계(1 백업 저장 → 2 로그인 → 3 복원 · 06a 카드와 같은 번호)로 통일한다.
                분수(1/2·2/2)를 없애고 막대도 3칸(저장·로그인·복원)으로 맞춘다. */}
            {/* v23.165 ② — 세 칸의 상태 색을 분명히 나눈다(3자 2차 평가 · Gemini: 1·2칸 색 구분이 약함):
                1칸 완료 = 초록 #2E9E6B · 지금 단계 = 브랜드 #3186FF · 남은 단계 = 회색 #D5DBE3.
                백업 확인 전에는 1칸이 브랜드(지금), 확인 뒤에는 1칸 초록(완료) · 2칸 브랜드(지금 로그인) · 3칸 회색(남음).
                교차리뷰 [하] — 3째 칸에 남아 있던 중복 삼항(`confirmed ? A : A`)도 함께 정리한다. */}
            <span className="flex items-center gap-1" aria-hidden="true" data-testid="guest-sheet-steps-bar">
              <span
                data-seg="1"
                data-state={backupConfirmed ? 'done' : 'current'}
                className={`h-1.5 flex-1 rounded-full ${backupConfirmed ? 'bg-[#2E9E6B]' : 'bg-brand'}`}
              />
              <span
                data-seg="2"
                data-state={backupConfirmed ? 'current' : 'todo'}
                className={`h-1.5 flex-1 rounded-full ${backupConfirmed ? 'bg-brand' : 'bg-[#D5DBE3]'}`}
              />
              <span data-seg="3" data-state="todo" className="h-1.5 flex-1 rounded-full bg-[#D5DBE3]" />
            </span>
            {/* v23.76 ① — 단계마다 칩을 입혀 지금 단계를 색으로 대비시킨다(백업 전/확인 전 = 현재, 완료 = 체크, 2 로그인 차례 = 브랜드 채움). */}
            <p
              className="mt-1 flex flex-wrap items-center gap-1 text-[12px] font-bold leading-4 text-ink-soft"
              data-testid="guest-sheet-steps"
              data-step={nextStep}
              role="status"
            >
              <span
                className={`rounded-full px-1.5 py-[1px] ${
                  backupConfirmed
                    ? 'bg-white text-ink ring-1 ring-[#8B95A1]'
                    : 'bg-white text-brand ring-2 ring-brand'
                }`}
                data-step="1"
                data-active={backupConfirmed ? 'false' : 'true'}
              >
                {/* v23.91 ② — 스크린리더에는 '1단계'로 읽히게 한다. */}
                <span className="sr-only">{tr('1단계 ', 'Step 1 ')}</span>
                {lastBackupAt
                  ? backupConfirmed
                    ? tr('1 백업 파일 저장됨', '1 Backup file saved')
                    : tr('1 백업 파일 저장 확인 전', '1 Backup file unconfirmed')
                  : tr('1 백업 파일 저장', '1 Save backup file')}
                {backupConfirmed && <CheckCircle2 size={11} className="ml-0.5 inline-block align-[-1px] text-[#0B6E3B]" aria-hidden="true" />}
              </span>
              <span aria-hidden="true" className="text-ink-faint">→</span>
              <span
                className={`rounded-full px-1.5 py-[1px] ${backupConfirmed ? 'bg-brand text-white' : 'text-ink-mute ring-1 ring-[#B8C2CE]'}`}
                data-step="2"
                data-active={backupConfirmed ? 'true' : 'false'}
              >
                <span className="sr-only">{tr('2단계 ', 'Step 2 ')}</span>
                {tr('2 로그인', '2 Sign in')}
              </span>
              <span aria-hidden="true" className="text-ink-faint">→</span>
              <span
                className="rounded-full px-1.5 py-[1px] text-ink-mute ring-1 ring-[#B8C2CE]"
                data-step="3"
                data-active="false"
              >
                <span className="sr-only">{tr('3단계 ', 'Step 3 ')}</span>
                {tr('3 복원', '3 Restore')}
              </span>
            </p>
            {/* v23.193 ③ — Gemini 낮음: 상단 1→2→3 칩이 누구에게 필요한 순서인지 드러나지 않았다.
                Google 은 1탭(아래), 카카오·새 계정만 이 순서를 밟는다는 점을 칩 바로 아래 한 줄로 짚는다. */}
            <p className="mt-0.5 text-[12px] font-semibold leading-4 text-ink-mute" data-testid="guest-sheet-steps-scope">
              {tr('카카오·새 계정으로 옮길 때의 순서예요', 'The order for moving to Kakao or a new account')}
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
           * v23.193 ① — 'Google 로그인은 이 순서 없이 1탭이면 돼요.' 줄을 칩 바로 아래에서 로그인 묶음의
           * Google 버튼 바로 위로 옮겼다(Gemini 25장 중간: Google 1탭 문구 → 백업 경로 줄 → 백업 버튼으로
           * 이어지던 시선 동선이 꺾였다). 이제 칩 아래는 '복원 안내 → 백업 저장 경로 → 백업 버튼' 한 흐름이고,
           * 1탭 안내는 그 버튼이 있는 자리에서 읽힌다. 문구·testid 는 그대로다.
           */}
          {/* v23.144 ① — '지금 할 일' 줄(guest-sheet-next-step)을 걷었다. 단계 칩 다음은 곧바로 경로 · 주 버튼이다. */}
          {/*
           * v23.71 ④ — 백업 파일이 **어디에 어떤 이름으로** 저장되고, 로그인 후 **어디서** 불러오는지
           * 한 줄로 분명히 안내한다(GPT: "저장 위치·파일명·복원 진입 경로를 명확히"). 실제 파일 이름은
           * 마이 › 고급의 내보내기가 `moaplan-backup-<날짜>.json` 으로 만든다.
           * v23.81 ① — 두 줄로 늘어나던 경로를 한 줄 상자로 압축(중복 설명 제거)하고 12px 로 읽기 쉽게.
           */}
          <p className="mt-1 space-y-0.5 text-[12px] leading-[18px] text-ink-soft" data-testid="guest-sheet-backup-path">
            {/*
             * v23.119 ④ — 경로 줄 앞에 단계 번호를 붙여 위 단계 칩과 이어 준다.
             * v23.156 ④ — 번호 표식 통일(디자인·UI 개편 23탄 · Gemini): 경로 줄만 1·2 원형 숫자(❶·❷)를 쓰고
             * 단계 칩·버튼은 1/2·2/2 를 쓰던 혼용을 없앴다 — 시트 안 모든 번호 표식을 `1/2`·`2/2` 한 가지 체계로 맞춘다.
             * v23.156 ④ — 번호 배지 다이어트(디자인·UI 개편 24탄 · Gemini): 1/2·2/2 가 단계 칩·경로·버튼에 7번 반복되던 것을
             * **경로 줄 두 배지**만 남긴다. 버튼은 아이콘+문구로 깔끔하게 두고, 단계 칩이 1/2 → 2/2 흐름을 말한다.
             * 경로 문구는 그대로다.
             * v23.159 ② — 번호 배지 완전 정리(디자인·UI 개편 27탄 · Gemini·GPT·Haiku): 시트 안 번호(1/2·2/2·2)가
             * 단계 칩·경로·Google 버튼에 겹쳐 읽혔다. 번호는 **단계 칩 한 줄에만** 남기고(1/2 → 2/2),
             * 경로 두 줄은 작은 아이콘(다운로드 · 폴더)으로만 구분한다. 경로 문구는 그대로다.
             */}
            <span className="flex items-center gap-1">
              <Download size={12} className="shrink-0 text-ink-faint" aria-hidden="true" />
              <span className="min-w-0 break-keep">{tr('다운로드 › moaplan-backup-날짜.json', 'Downloads › moaplan-backup-date.json')}</span>
            </span>
            <span className="flex items-center gap-1">
              <FolderOpen size={12} className="shrink-0 text-ink-faint" aria-hidden="true" />
              <span className="min-w-0 break-keep">{tr("마이 › '백업 파일에서 복원'", "My › 'Restore from backup file'")}</span>
            </span>
          </p>
          {/* v23.126 ① — 경로 도움 줄(guest-sheet-path-help)을 걷었다. '다운로드 폴더·파일 선택 창' 사실은
              위 '자세히 보기'의 안전 조치 문장 끝에 그대로 남겼다(같은 말을 첫 화면에 두 번 쌓지 않는다). */}
          {/* v23.92 ① — 백업 전에는 '아직 백업 파일을 받은 적이 없어요'를 띄우지 않는다. 1/2 칩과 다음 단계 띠가
              이미 '저장 전'을 말하므로 같은 말이 세 번 겹쳤다(Gemini Pro). 마지막 백업 시각이 있을 때만 사실을 보여 준다. */}
          {/* v23.154 ④ — 백업 확인 상태에서는 날짜를 두 줄('마지막 백업 12월 28일' · '파일 저장 확인됨 · 12월 28일')로
              되풀이하지 않는다(회차 22탄 · Gemini). 확인 전 상태에서만 마지막 백업 날짜를 보여 준다. */}
          {typeof lastBackupAt === 'string' && lastBackupAt && !backupConfirmed && (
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
                    `백업 파일 저장됨 · ${formatBackupDay(effectiveConfirmedAt ?? lastBackupAt)}`,
                    `Backup file saved · ${formatBackupDay(effectiveConfirmedAt ?? lastBackupAt)}`,
                  )}
                </p>
                {/*
                 * v23.63 ② — '확인됨'은 **내가 받았다고 누른 사실**이지 파일이 있다는 증거가 아니다
                 * (Claude·GPT: "실제 파일 존재를 검증하지 않는다"). 다운로드를 못 찾은 사람이
                 * 바로 다시 받을 수 있게, 확인 뒤에도 한 번 더 저장하는 길을 같은 자리에 둔다.
                 */}
                {/*
                 * v23.154 ④ — 다시 저장 입구가 두 개였던 것을 하나로 — 아래 주 버튼 '백업 파일 다시 저장'
                 * (같은 자리에서 내려받기 runBackup)이 남고, 마이로 보내던 '파일이 없으면 다시 저장' 링크는 걷었다
                 * (과도한 반복 정리 · Gemini).
                 */}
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
                <CloudDownload size={15} /> {backupBusy ? tr('백업 만드는 중…', 'Preparing backup…') : backupConfirmed ? tr('백업 파일 다시 저장', 'Save the backup again') : tr('백업 파일 저장', 'Save backup file')}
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
              {/*
               * v23.187 ① — 접힌 로그인 아코디언(fold)을 걷고 로그인(2단계)을 **항상 보이는 보조 묶음**으로 둔다.
               * 3자 평가가 여러 회차 연속 "05-guest-save-sheet 내 접힌 로그인 아코디언"을 마찰로 지적했고
               * 게스트→계정 전환 병목(2번)도 그대로였다. 이제 첫 화면에서 1단계(백업 저장 · 브랜드 채움) 아래에
               * 2단계 로그인(Google·카카오)이 흰 테두리 버튼으로 함께 보인다 — 한눈에 순서를 읽고 바로 누른다.
               * 백업을 확인하면(backupConfirmed) Google 버튼이 48px primary(ring-brand-200)로 올라선다.
               * 두 상태 모두 같은 testid(guest-sheet-login-group · guest-sheet-login-note · guest-sheet-link-google)를 쓴다.
               */}
              <div
                className="!mt-2 space-y-1.5 border-t border-[#EEF1F5] pt-2"
                data-testid="guest-sheet-login-group"
                data-state="open"
                data-emphasis={backupConfirmed ? 'primary' : 'secondary'}
              >
                {/* v23.103 ④ — 로그인 버튼 바로 위에서 '옮기지 못한다'만 말하던 것을 '어떻게 옮기는지'까지
                    상시 한 줄로 잡아 준다(Haiku 5.5). 긍정 경로가 앞, 주의(자동 이관 아님·카카오 새 계정)가 뒤.
                    v23.187 ① — 사실과 다른 문구 정정: 이 시트의 Google 버튼은 db.linkGoogle() → auth.linkIdentity 로
                    **지금 익명(게스트) 계정에 Google 신원을 연결**(uid 유지 → 지금 일정 그대로 이어짐)한다.
                    06a 마이 구분선('Google은 지금 일정 그대로 이어져요 · 카카오는 새 계정이에요')과 같은 사실로 통일한다.
                    (로그아웃 뒤 로그인 화면의 Google 은 signInWithOAuth — 새 계정이라 그 화면 안내는 그대로 둔다.) */}
                {/*
                 * v23.193 ① — Gemini 중간 지적 해소: 공통 안내 두 문장('Google은 지금 일정 그대로 이어져요. 카카오는
                 * 새 계정이에요.')이 Google 버튼 위에 뭉쳐 '계정이에요.' 한 단어가 외톨이 줄로 떨어지고
                 * Google→카카오→Google 순서가 겹쳤다. 각 버튼 **바로 위** 자기 1줄로 나눈다 —
                 * Google 은 지금 일정을 그대로 이어 가는 1탭 길(linkIdentity), 카카오는 새 계정이라 위 1→2→3 백업으로
                 * 옮긴다는 사실만 짧게 말한다(두 줄 모두 390·360 에서 한 줄 유지).
                 */}
                <p className="break-keep px-1 text-[12px] font-semibold leading-snug text-ink-soft" data-testid="guest-sheet-google-track">
                  {tr('Google은 백업 없이 1탭으로 이어져요', 'Google carries on in one tap, no backup')}
                </p>
                {/* v23.158 ⑤ — 06a 마이 카드와 같은 G 15px·ring-brand-200·text-ink 로 맞췄다.
                    v23.187 ① — 백업 전에는 44px 보조, 백업 확인 뒤에는 48px primary.
                    v23.187 ① — 지금 일정을 그대로 이어 가는 길(linkIdentity)이므로 백업 전에도 브랜드 테두리·진한 글자로
                    카카오(새 계정)보다 한 단계 위에 둔다. 주 버튼(백업 파일 저장 · 파란 채움)과는 색면이 달라 위계는 그대로다. */}
                <button
                  type="button"
                  disabled={linking}
                  onClick={() => void linkGoogle()}
                  className={
                    backupConfirmed
                      ? 'flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-box bg-white px-2 py-2.5 text-[13px] font-bold text-ink ring-1 ring-brand-200 active:bg-[#F7F8FA] disabled:opacity-60'
                      : 'flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-box bg-white px-2 py-2.5 text-[13px] font-bold text-ink ring-1 ring-brand-200 active:bg-[#F7F8FA] disabled:opacity-60'
                  }
                  data-testid="guest-sheet-link-google"
                  data-emphasis={backupConfirmed ? 'primary' : 'secondary'}
                  aria-label={tr('Google로 로그인 — 백업 없이 1탭, 지금 일정 그대로 이어져요', 'Sign in with Google — one tap, no backup, keeps this plan as it is')}
                >
                  <GoogleGIcon size={15} /> {linking ? tr('연결 중…', 'Linking…') : tr('Google로 로그인', 'Sign in with Google')}
                  <span
                    className="ml-0.5 shrink-0 rounded-full bg-brand-50 px-1.5 py-[1px] text-[12px] font-extrabold leading-4 text-brand"
                    data-testid="guest-sheet-google-1tap"
                    aria-hidden="true"
                  >
                    {tr('1탭', '1 tap')}
                  </span>
                </button>
                {/* v23.187 ② — 노란 카카오 버튼(#FEE500 풀와이드 채움)이 화면에서 가장 강한 색면이라
                    주 CTA('백업 파일 저장')와 시각 경합을 했다(3자 평가 · 중간). 흰 바탕·회색 테두리 보조 버튼으로 낮추고
                    카카오 노란색은 왼쪽 작은 심볼 칩(20px)에만 남긴다 — 브랜드는 알아보되 시선은 주 버튼에 남는다. */}
                {kakaoLoginAvailable && (
                  <>
                  {/* v23.193 ① — 카카오 버튼 바로 위 1줄: 새 계정으로 시작하고, 옮기려면 위 1→2→3 백업을 거친다고 짚는다. */}
                  <p className="break-keep px-1 text-[12px] font-semibold leading-snug text-ink-soft" data-testid="guest-sheet-kakao-track">
                    {tr('카카오는 새 계정 — 위 1→2→3 백업으로 옮겨요', 'Kakao starts a new account — move plans with the 1→2→3 backup above')}
                  </p>
                  <button
                    type="button"
                    disabled={linking}
                    onClick={signInKakao}
                    className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-box bg-white py-2.5 text-[13px] font-bold text-ink-soft ring-1 ring-[#E5E8EB] active:bg-[#F7F8FA] disabled:opacity-60"
                    data-testid="guest-sheet-signin-kakao"
                    aria-label={tr('카카오로 로그인 — 새 계정으로 시작해요', 'Sign in with Kakao — starts a new account')}
                  >
                    <span
                      className="flex h-[20px] w-[20px] shrink-0 items-center justify-center rounded-[6px] bg-[#FEE500] text-[#191919]"
                      data-testid="kakao-symbol-chip-05"
                      aria-hidden="true"
                    >
                      <KakaoBubbleIcon size={12} />
                    </span>{' '}
                    {tr('카카오로 로그인', 'Sign in with Kakao')}
                  </button>
                  </>
                )}
              </div>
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
                <CloudDownload size={15} /> {backupBusy ? tr('백업 만드는 중…', 'Preparing backup…') : backupConfirmed ? tr('백업 파일 다시 저장', 'Save the backup again') : tr('백업 파일 저장', 'Save backup file')}
              </button>
              {/* v23.91 ② — 데모에서도 버튼 아래 '백업 상태' 줄은 걷어냈다(위 '1단계/2단계' 띠가 상태를 말한다). */}
            </>
          )}
        </div>

        {/* v23.139 ② — '자세히 보기'는 첫눈의 행동(단계 → 버튼)을 가리지 않게 맨 아래 평평한 접기 줄로 내린다. */}
        <details className="group mt-1.5 border-t border-[#F0F2F5] pt-0.5" data-testid="guest-sheet-more">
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
                    )}{' '}
                    {/* v23.201 ③ — 백업 JSON 에는 숙소 비번·예약번호가 평문으로 들어 있다(카드에는 새 줄 금지 — 자세히 안에만). */}
                    {tr(
                      '이 파일에는 숙소 비밀번호·예약번호도 들어 있으니 다른 사람에게 보내지 마세요.',
                      "It also contains door codes and booking numbers, so don't send it to anyone else.",
                    )}
                  </p>
                </div>
              </div>
        </details>
      </div>
    </Modal>
  );
}

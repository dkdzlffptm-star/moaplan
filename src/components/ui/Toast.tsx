import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { tr } from '../../lib/i18n';
import { LAYOUT } from '../../lib/layout';
import { glueToastDots, glueToastWords } from '../../lib/toastText';

type ToastTone = 'default' | 'success' | 'error';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastOptions {
  /** 실행 취소 같은 되돌림 버튼 */
  action?: ToastAction;
  /** 표시 시간(ms). 기본 2600, 되돌림이 있으면 기본 5200 */
  duration?: number;
  /**
   * v23.90 ① — 화면 아래 지도·바텀시트를 가리지 않게, 결과 알림을 상단 여백의 컴팩트 알약으로 띄운다.
   * 기본은 'bottom'(아래 88px · 홈 140px). 'top' 은 헤더 바로 아래(104px)에 붙고 눌러서 닫을 수 있다.
   * v23.91 ① — 'top' 알약이 뜨는 동안 `<html data-top-toast="1">` 를 켜서, 일정 화면 헤더 안의
   * 자리 확보 상자(`data-plan-toast-spacer`)가 같은 높이만큼 비어 현지 시각·환율 카드를 밀어 준다(겹침 0).
   */
  placement?: 'top' | 'bottom';
  /**
   * v23.128 ① — 'top' 알약의 첫 사용 조작법 안내('누르면 닫기 · 길게 누르면 유지')를 이번 토스트에서 건너뛴다.
   * 둘째 일정 백업 권유처럼 안내 튜토리얼 대상이 아닌 알약이 안내 횟수를 소모하지 않게 한다(기본 = 보여 줌).
   */
  hint?: boolean;
  /**
   * v23.205 ② — 'top' 알약이라도 한 줄 말줄임(truncate) 대신 두 줄까지 줄바꿈해 보여 준다.
   * 백업 성공처럼 문장이 길어 잘리면 뜻(숙소 비번·예약번호 주의)이 사라지는 알림 전용 — 기본 false(기존 한 줄 truncate 그대로).
   */
  wrap?: boolean;
  /**
   * v23.205 ① — 'top' 알약의 아래 방향 오프셋(px · safe-area 아래 기준). 생략하면 LAYOUT.toastTopOffset(104 · 헤더 바로 아래).
   * 마이페이지 백업 성공 알약처럼 헤더 아래에 경고 배너·보관/지우기 요약이 붙은 화면은 8(= LAYOUT.toastTopOffsetAboveBanner)로
   * 화면 맨 위에 띄워 배너와 요약 줄을 덮지 않게 한다.
   */
  topOffset?: number;
  /**
   * v23.123 ① — 하단 토스트를 기본 위치(--toast-bottom)보다 이만큼(px) 더 위로 올린다.
   * 일정 화면의 '상태만' 첫 안내가 하단 고정 액션 바('+ 장소 추가'·메모)를 덮던 것을 바 위 16px 로 피한다.
   */
  lift?: number;
}

interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
  action?: ToastAction;
  /** 표시 시간 — 되돌림 버튼이 사라지기까지의 남은 시간을 막대로 보여 준다. */
  duration: number;
  placement: 'top' | 'bottom';
  lift?: number;
  wrap?: boolean;
  topOffset?: number;
}

interface ToastContextValue {
  show: (message: string, tone?: ToastTone, options?: ToastOptions) => void;
  /**
   * v23.205 ② — 확인 모달(복원 미리보기 등)이 열릴 때 배경에 남아 있던 이전 토스트를 닫는다.
   * 모달(z-940)보다 토스트(z-1000)가 위라, 모달 아래에 이전 백업/일반 토스트가 겹쳐 보이던 문제(ev1·ev5).
   */
  dismissToast: () => void;
  /** v23.98 ④ — 상단 알약(placement='top')이 지금 떠 있는지. 일정 화면이 랜드마크 후속 안내 배너를 잠시 미루는 데 쓴다. */
  topActive: boolean;
}

const ToastContext = createContext<ToastContextValue>({ show: () => undefined, dismissToast: () => undefined, topActive: false });

/**
 * v23.94 ④ — 상단 알약의 조작법(누르면 닫기 · 길게 누르면 유지)을 **처음 1~2회**만 알약 아래
 * 작은 안내 줄로 보여 준다(Haiku 5.5: × 는 생겼어도 길게 누르기는 여전히 숨은 제스처).
 * 보여 준 횟수를 localStorage 에 적어 세 번째부터는 띄우지 않는다 — 스크린리더용 설명(sr-only
 * toast-usage-hint)과 aria-describedby 는 매번 그대로다.
 */
const TOAST_HINT_KEY = 'moaplan.toastHint.v1';
const TOAST_HINT_LIMIT = 2;

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastItem | null>(null);
  /** v23.94 ④ — 이번 토스트에서 첫 사용 안내 줄을 함께 보여 줄지. */
  const [firstHint, setFirstHint] = useState(false);
  const timer = useRef<number | null>(null);
  /* v23.92 ④ — 상단 알약을 길게 누르는 동안은 타이머를 멈춰 사라지지 않게 하고, 손을 떼면 남은 시간에
     읽을 여유(1.6초)를 더한다. 짧게 누르면 하던 대로 바로 닫힌다. */
  const remainingMs = useRef(0);
  const startedMs = useRef(0);
  const pressAt = useRef(0);
  const suppressClick = useRef(false);
  /** v23.92 교차검증 — suppressClick 해제 타이머도 ref 로 들고 다녀 show/dismiss/언마운트에서 함께 정리한다(경합 방지). */
  const suppressTimer = useRef<number | null>(null);
  const HOLD_MS = 400;
  const HOLD_EXTRA_MS = 1600;

  const clearSuppress = useCallback(() => {
    if (suppressTimer.current) window.clearTimeout(suppressTimer.current);
    suppressTimer.current = null;
    suppressClick.current = false;
  }, []);

  const show = useCallback((message: string, tone: ToastTone = 'default', options: ToastOptions = {}) => {
    if (timer.current) window.clearTimeout(timer.current);
    clearSuppress();
    /* v23.94 ④ — 상단 알약(닫을 수 있는 것)만 조작법을 처음 1~2회 보여 준다. */
    if (options.placement === 'top' && !options.action && options.hint !== false) {
      let seen = TOAST_HINT_LIMIT;
      try {
        const raw = localStorage.getItem(TOAST_HINT_KEY);
        seen = raw === null ? 0 : Number(raw) || 0;
      } catch {
        seen = TOAST_HINT_LIMIT;
      }
      if (seen < TOAST_HINT_LIMIT) {
        setFirstHint(true);
        try {
          localStorage.setItem(TOAST_HINT_KEY, String(seen + 1));
        } catch {
          /* 저장소를 못 쓰면 이번 한 번만 보여 준다 */
        }
      } else {
        setFirstHint(false);
      }
    } else {
      setFirstHint(false);
    }
    const duration = options.duration ?? (options.action ? 5200 : 2600);
    remainingMs.current = duration;
    startedMs.current = Date.now();
    pressAt.current = 0;
    setToast({ id: Date.now(), message, tone, action: options.action, duration, placement: options.placement ?? 'bottom', lift: options.lift, wrap: options.wrap, topOffset: options.topOffset });
    timer.current = window.setTimeout(() => setToast(null), duration);
  }, [clearSuppress]);

  /** v23.90 교차검증 — 탭·키보드(Enter/Space)로 닫을 때 타이머도 함께 정리한다(남은 타이머가 뒤 토스트를 지우지 않게).
      v23.92 ④ — 길게 누른 뒤 따라오는 **포인터** click 한 번은 닫기로 쓰지 않는다(읽는 동안 실수로 사라지지 않게).
      v23.92 교차검증 — 키보드로 생기는 click(detail=0)은 막지 않는다(터치 직후 Enter/Space 닫기가 한 번 무시되던 문제). */
  /** v23.205 ② — 남아 있는 토스트를 바로 닫는다(모달 오픈 시 배경 토스트 정리). */
  const dismissToast = useCallback(() => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
    pressAt.current = 0;
    clearSuppress();
    setFirstHint(false);
    setToast(null);
  }, [clearSuppress]);

  const dismiss = useCallback((event?: { detail?: number }) => {
    const fromPointer = typeof event?.detail === 'number' && event.detail > 0;
    if (fromPointer && suppressClick.current) {
      clearSuppress();
      return;
    }
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
    pressAt.current = 0;
    clearSuppress();
    setToast(null);
  }, [clearSuppress]);

  /** v23.92 ④ — 길게 누르기 시작: 남은 시간을 재 두고 타이머를 멈춘다. */
  const onPressStart = useCallback(() => {
    if (!timer.current) return;
    window.clearTimeout(timer.current);
    timer.current = null;
    clearSuppress();
    pressAt.current = Date.now();
    remainingMs.current = Math.max(0, remainingMs.current - (Date.now() - startedMs.current));
  }, [clearSuppress]);

  /** v23.92 ④ — 손을 뗐을 때: 길게(≥400ms) 눌렀으면 남은 시간+1.6초 뒤에 닫고, 짧게 눌렀으면 원래 남은 시간으로 다시 잇는다. */
  const onPressEnd = useCallback(() => {
    if (!pressAt.current) return;
    const held = Date.now() - pressAt.current;
    pressAt.current = 0;
    const wait = held >= HOLD_MS ? remainingMs.current + HOLD_EXTRA_MS : Math.max(remainingMs.current, 800);
    if (held >= HOLD_MS) {
      remainingMs.current = wait;
      clearSuppress();
      suppressClick.current = true;
      /* click 은 pointerup 직후에 따라오므로 그 한 번만 막고, 안 오면 0.7초 뒤 스스로 푼다. */
      suppressTimer.current = window.setTimeout(() => {
        suppressTimer.current = null;
        suppressClick.current = false;
      }, 700);
    }
    startedMs.current = Date.now();
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(null), wait);
  }, [clearSuppress]);

  useEffect(() => {
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
      if (suppressTimer.current) window.clearTimeout(suppressTimer.current);
    };
  }, []);

  /** v23.91 ① — 상단 알약이 떠 있는 동안만 루트에 표시를 켠다(헤더 안 자리 확보 상자의 CSS 켜기).
      v23.94 ④ — 첫 사용 안내 줄이 함께 뜨면 'hint' 로 켜서 자리 확보 상자가 그만큼 더 비운다. */
  useEffect(() => {
    const root = document.documentElement;
    if (toast && toast.placement === 'top') root.setAttribute('data-top-toast', firstHint ? 'hint' : '1');
    else root.removeAttribute('data-top-toast');
  }, [toast, firstHint]);
  useEffect(() => {
    const root = document.documentElement;
    return () => root.removeAttribute('data-top-toast');
  }, []);

  /** 상단 컴팩트 알약(되돌림 버튼 없음)만 눌러서/키보드로 닫힌다. */
  const toastDismissible = Boolean(toast && toast.placement === 'top' && !toast.action);

  /* v23.98 교차검증 [하] — boolean 을 먼저 계산해 의존성에 넣는다(하단 토스트·연속 상단 토스트 때 불필요한 하위 리렌더 방지). */
  const topActive = Boolean(toast && toast.placement === 'top');
  const value = useMemo(() => ({ show, dismissToast, topActive }), [show, dismissToast, topActive]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        /* v23.40: 기본 88px 은 홈의 `+ 새 일정` FAB(아래에서 70~120px)와 겹쳐 첫 진입 토스트가
           주 버튼을 2.6초 가렸다(390×844 실측 겹침 32px). App 이 화면별로 --toast-bottom 을 정한다
           — 홈 140px(등장 애니메이션 10px 포함), 나머지 88px.
           v23.90 ①: placement='top' 인 알림은 헤더(제목줄+목적지줄 약 101px) 바로 아래 104px 에 컴팩트 알약으로 뜬다 —
           일정 화면에서 지도·하단 영역을 가리지 않게 한다. */
        data-placement={toast?.placement ?? 'bottom'}
        /* v23.103 ⑤ — 상단 알약 위치는 layout.ts 공통 상수(LAYOUT.toastTopOffset = 104)로도 건다.
           Tailwind 클래스(정적 스캔)는 그대로 두고, 같은 값을 한 곳에서 읽는다. */
        /* v23.123 ① — lift 가 있으면 하단 기본 위치에 그만큼 더해 액션 바 위로 올린다(하단 고정 바와 겹침 0). */
        style={
          toast?.placement === 'top'
            ? { top: `calc(env(safe-area-inset-top, 0px) + ${toast.topOffset ?? LAYOUT.toastTopOffset}px)` }
            : toast?.lift
              ? { bottom: `calc(env(safe-area-inset-bottom, 0px) + var(--toast-bottom, 88px) + ${toast.lift}px)` }
              : undefined
        }
        className={`pointer-events-none fixed inset-x-0 z-[1000] flex justify-center ${
          toast?.placement === 'top'
            ? 'top-[calc(env(safe-area-inset-top,0px)+104px)] px-4'
            : 'bottom-[calc(env(safe-area-inset-bottom,0px)+var(--toast-bottom,88px))] px-6'
        }`}
      >
        {toast && toastDismissible && (
          <span id="toast-usage-hint" className="sr-only" data-testid="toast-usage-hint">
            {tr('누르면 닫기 · 길게 누르면 유지', 'Tap to close · hold to keep')}
          </span>
        )}
        {toast && (
          <div
            key={toast.id}
            data-testid="toast"
            data-placement={toast.placement}
            data-top-offset={toast.placement === 'top' ? String(toast.topOffset ?? LAYOUT.toastTopOffset) : undefined}
            /* v23.90 교차검증 — 상단 알약은 탭뿐 아니라 키보드(포커스 + Enter/Space)로도 닫히게 하고, 툴팁은 언어를 따른다. */
            onClick={toastDismissible ? dismiss : undefined}
            onPointerDown={toastDismissible ? onPressStart : undefined}
            onPointerUp={toastDismissible ? onPressEnd : undefined}
            onPointerCancel={toastDismissible ? onPressEnd : undefined}
            onPointerLeave={toastDismissible ? onPressEnd : undefined}
            onKeyDown={
              toastDismissible
                ? (event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      dismiss();
                    }
                  }
                : undefined
            }
            tabIndex={toastDismissible ? 0 : undefined}
            className={`animate-fade-up relative flex items-center gap-3 overflow-hidden backdrop-blur ${
              toast.placement === 'top'
                ? toast.wrap
                  ? 'max-w-full rounded-2xl px-3.5 py-1.5 text-[13px] font-bold leading-[18px] shadow-md'
                  : 'max-w-full rounded-full px-3.5 py-2 text-[13px] font-bold shadow-md'
                : 'rounded-xl px-4 py-3 text-[13.5px] font-semibold shadow-lg'
            } ${
              toast.tone === 'error'
                ? 'bg-[#3B1F22]/95 text-[#FFD9DC]'
                : toast.tone === 'success'
                  ? 'bg-[#123524]/95 text-[#C9F7DD]'
                  : 'bg-[#191F28]/95 text-white'
            } ${toast.action || toast.placement === 'top' ? 'pointer-events-auto' : ''} ${toastDismissible ? 'cursor-pointer' : ''}`}
            role="status"
            title={toastDismissible ? tr('눌러서 닫기', 'Tap to close') : undefined}
            /* v23.93 교차검증 — role=status 래퍼의 aria-label 은 자식 메시지·× 버튼의 접근성 이름을 가릴 수 있어
               (스크린 리더에 따라 자식을 건넌다) 래퍼에는 aria-label 을 두지 않고, 형제로 둔 sr-only 안내를
               aria-describedby 로만 연결한다. */
            aria-describedby={toastDismissible ? 'toast-usage-hint' : undefined}
          >
            {/* v23.91 ① — 상단 알약은 360px·긴 장소 이름에서도 한 줄(높이 36px)로 유지해 헤더 자리 확보(40px) 안에 반드시 들어오게 한다. */}
            {/* v23.205 — 하단 토스트 문구가 줄바꿈될 때 한 단어만 다음 줄에 외톨이로 남지 않게 균형 맞춤(break-keep + text-balance). */}
            {/* v23.205 ① — 하단 토스트는 가운뎃점(`·`) 앞 공백을 줄바꿈 금지(nbsp)로 묶어 '·' 가 2행 맨 앞으로 넘어가지 않게 한다(줄바꿈은 '·' 뒤에서만). */}
            {/* v23.205 ② — wrap 상단 알약은 두 줄까지 줄바꿈(glueToastDots 로 '·' 행두도 막는다) · 일반 상단 알약은 한 줄 truncate 그대로. */}
            <span className={toast.placement === 'top' && !toast.wrap ? 'min-w-0 truncate' : 'min-w-0 break-keep text-balance'}>
              {toast.placement === 'top' && !toast.wrap ? toast.message : glueToastWords(glueToastDots(toast.message))}
            </span>
            {/* v23.93 ③ — 길게 누르기는 숨은 제스처라, 정지 화면·보조기기에서도 닫을 길을 보이게 × 버튼을 둔다. */}
            {toastDismissible && (
              <button
                type="button"
                aria-label={tr('알림 닫기', 'Dismiss notification')}
                title={tr('알림 닫기', 'Dismiss notification')}
                data-testid="toast-close"
                className="relative -mr-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-current opacity-80 after:absolute after:-inset-2 after:content-[''] active:bg-white/15"
                onPointerDown={(event) => event.stopPropagation()}
                onPointerUp={(event) => event.stopPropagation()}
                onPointerCancel={(event) => event.stopPropagation()}
                onClick={(event) => {
                  event.stopPropagation();
                  dismiss();
                }}
              >
                <X size={12} strokeWidth={2.6} aria-hidden="true" />
              </button>
            )}
            {toast.action && (
              <button
                type="button"
                onClick={() => {
                  if (timer.current) window.clearTimeout(timer.current);
                  toast.action?.onClick();
                  setToast(null);
                }}
                className="shrink-0 rounded-lg bg-white/15 px-3 py-2 text-[13px] font-extrabold text-white underline-offset-2 active:bg-white/25"
                data-testid="toast-action"
              >
                {toast.action.label}
              </button>
            )}
            {toast.action && (
              <span
                aria-hidden="true"
                className="toast-progress pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-white/45"
                style={{ animationDuration: `${toast.duration}ms` }}
              />
            )}
          </div>
        )}
        {/*
         * v23.94 ④ — 처음 1~2회만 알약 바로 아래에 조작법을 짧은 안내 줄로 보여 준다(토스트 innerText 밖 형제).
         * v23.96 ② — 짙은 배경 알약이 완료 토스트에 바짝 붙어 아래 여행 정보 카드를 무겁게 누르던 것을
         * 가벼운 캡션 줄로 낮춘다(Gemini Pro: '알약 대신 가벼운 텍스트 줄').
         * 교차검증 [중] — 배경을 완전히 빼면 지도·사진·색 배너 위로 스크롤됐을 때 대비가 떨어지므로,
         * 그림자 없이 아주 옅은 흰 유리(白 80% · backdrop-blur-sm)만 깔아 배경이 흔들려도 읽히게 둔다.
         * 위치(알약 아래 38px)와 자리 확보 56px·sr-only 안내·횟수 제한은 그대로다.
         */}
        {toast && toastDismissible && firstHint && (
          <div
            aria-hidden="true"
            data-testid="toast-first-hint"
            className="pointer-events-none absolute left-1/2 top-[38px] -translate-x-1/2 whitespace-nowrap rounded-full bg-white/80 px-2 text-[12px] font-semibold leading-tight text-ink-soft backdrop-blur-sm"
          >
            {tr('누르면 닫기 · 길게 누르면 유지', 'Tap to close · hold to keep')}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}

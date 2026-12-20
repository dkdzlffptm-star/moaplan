import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { tr } from '../../lib/i18n';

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
}

interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
  action?: ToastAction;
  /** 표시 시간 — 되돌림 버튼이 사라지기까지의 남은 시간을 막대로 보여 준다. */
  duration: number;
  placement: 'top' | 'bottom';
}

interface ToastContextValue {
  show: (message: string, tone?: ToastTone, options?: ToastOptions) => void;
}

const ToastContext = createContext<ToastContextValue>({ show: () => undefined });

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastItem | null>(null);
  const timer = useRef<number | null>(null);

  const show = useCallback((message: string, tone: ToastTone = 'default', options: ToastOptions = {}) => {
    if (timer.current) window.clearTimeout(timer.current);
    const duration = options.duration ?? (options.action ? 5200 : 2600);
    setToast({ id: Date.now(), message, tone, action: options.action, duration, placement: options.placement ?? 'bottom' });
    timer.current = window.setTimeout(() => setToast(null), duration);
  }, []);

  /** v23.90 교차검증 — 탭·키보드(Enter/Space)로 닫을 때 타이머도 함께 정리한다(남은 타이머가 뒤 토스트를 지우지 않게). */
  const dismiss = useCallback(() => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
    setToast(null);
  }, []);

  useEffect(() => {
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, []);

  /** v23.91 ① — 상단 알약이 떠 있는 동안만 루트에 표시를 켠다(헤더 안 자리 확보 상자의 CSS 켜기). */
  useEffect(() => {
    const root = document.documentElement;
    if (toast && toast.placement === 'top') root.setAttribute('data-top-toast', '1');
    else root.removeAttribute('data-top-toast');
  }, [toast]);
  useEffect(() => {
    const root = document.documentElement;
    return () => root.removeAttribute('data-top-toast');
  }, []);

  /** 상단 컴팩트 알약(되돌림 버튼 없음)만 눌러서/키보드로 닫힌다. */
  const toastDismissible = Boolean(toast && toast.placement === 'top' && !toast.action);

  const value = useMemo(() => ({ show }), [show]);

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
        className={`pointer-events-none fixed inset-x-0 z-[1000] flex justify-center ${
          toast?.placement === 'top'
            ? 'top-[calc(env(safe-area-inset-top,0px)+104px)] px-4'
            : 'bottom-[calc(env(safe-area-inset-bottom,0px)+var(--toast-bottom,88px))] px-6'
        }`}
      >
        {toast && (
          <div
            key={toast.id}
            data-testid="toast"
            data-placement={toast.placement}
            /* v23.90 교차검증 — 상단 알약은 탭뿐 아니라 키보드(포커스 + Enter/Space)로도 닫히게 하고, 툴팁은 언어를 따른다. */
            onClick={toastDismissible ? dismiss : undefined}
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
                ? 'max-w-full rounded-full px-3.5 py-2 text-[13px] font-bold shadow-md'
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
          >
            {/* v23.91 ① — 상단 알약은 360px·긴 장소 이름에서도 한 줄(높이 36px)로 유지해 헤더 자리 확보(40px) 안에 반드시 들어오게 한다. */}
            <span className={toast.placement === 'top' ? 'min-w-0 truncate' : 'min-w-0'}>{toast.message}</span>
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
      </div>
    </ToastContext.Provider>
  );
}

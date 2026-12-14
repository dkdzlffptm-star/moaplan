import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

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
}

interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
  action?: ToastAction;
  /** 표시 시간 — 되돌림 버튼이 사라지기까지의 남은 시간을 막대로 보여 준다. */
  duration: number;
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
    setToast({ id: Date.now(), message, tone, action: options.action, duration });
    timer.current = window.setTimeout(() => setToast(null), duration);
  }, []);

  useEffect(() => {
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, []);

  const value = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        /* v23.40: 기본 88px 은 홈의 `+ 새 일정` FAB(아래에서 70~120px)와 겹쳐 첫 진입 토스트가
           주 버튼을 2.6초 가렸다(390×844 실측 겹침 32px). App 이 화면별로 --toast-bottom 을 정한다
           — 홈 140px(등장 애니메이션 10px 포함), 나머지 88px. */
        className={`pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom,0px)+var(--toast-bottom,88px))] z-[1000] flex justify-center px-6`}
      >
        {toast && (
          <div
            key={toast.id}
            className={`animate-fade-up relative flex items-center gap-3 overflow-hidden rounded-xl px-4 py-3 text-[13.5px] font-semibold shadow-lg backdrop-blur ${
              toast.tone === 'error'
                ? 'bg-[#3B1F22]/95 text-[#FFD9DC]'
                : toast.tone === 'success'
                  ? 'bg-[#123524]/95 text-[#C9F7DD]'
                  : 'bg-[#191F28]/95 text-white'
            } ${toast.action ? 'pointer-events-auto' : ''}`}
            role="status"
          >
            <span className="min-w-0">{toast.message}</span>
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

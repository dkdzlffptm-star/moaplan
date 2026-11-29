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
    setToast({ id: Date.now(), message, tone, action: options.action });
    const duration = options.duration ?? (options.action ? 5200 : 2600);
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
        className={`pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom,0px)+88px)] z-[1000] flex justify-center px-6`}
      >
        {toast && (
          <div
            key={toast.id}
            className={`animate-fade-up flex items-center gap-3 rounded-xl px-4 py-3 text-[13.5px] font-semibold shadow-lg backdrop-blur ${
              toast.tone === 'error'
                ? 'bg-[#3B1F22]/95 text-[#FFD9DC]'
                : toast.tone === 'success'
                  ? 'bg-[#123524]/95 text-[#C9F7DD]'
                  : 'bg-[#191F28]/92 text-white'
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
                className="shrink-0 rounded-lg bg-white/15 px-2.5 py-1.5 text-[12.5px] font-extrabold text-white underline-offset-2 active:bg-white/25"
                data-testid="toast-action"
              >
                {toast.action.label}
              </button>
            )}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}

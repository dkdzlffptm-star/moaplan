import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

type ToastTone = 'default' | 'success' | 'error';

interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastContextValue {
  show: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextValue>({ show: () => undefined });

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastItem | null>(null);
  const timer = useRef<number | null>(null);

  const show = useCallback((message: string, tone: ToastTone = 'default') => {
    if (timer.current) window.clearTimeout(timer.current);
    setToast({ id: Date.now(), message, tone });
    timer.current = window.setTimeout(() => setToast(null), 2600);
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
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom,0px)+88px)] z-[80] flex justify-center px-6">
        {toast && (
          <div
            key={toast.id}
            className={`animate-fade-up rounded-xl px-4 py-3 text-[13.5px] font-semibold shadow-lg backdrop-blur ${
              toast.tone === 'error'
                ? 'bg-[#3B1F22]/95 text-[#FFD9DC]'
                : toast.tone === 'success'
                  ? 'bg-[#123524]/95 text-[#C9F7DD]'
                  : 'bg-[#191F28]/92 text-white'
            }`}
            role="status"
          >
            {toast.message}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}

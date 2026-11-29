import { useEffect, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { applyUpdate } from '../../lib/pwa';
import { useTranslate } from '../../lib/i18n';

/**
 * 새 버전이 배포되면 화면 아래에 뜨는 '새로고침' 배너.
 * 서비스 워커가 새 파일을 받아 두었을 때만 나타나고, 닫으면 이번 세션에서는 숨긴다.
 */
export function UpdateBanner() {
  const tr = useTranslate();
  const [ready, setReady] = useState(false);
  const [closed, setClosed] = useState(false);

  useEffect(() => {
    const onUpdate = () => setReady(true);
    window.addEventListener('moaplan:update', onUpdate);
    return () => window.removeEventListener('moaplan:update', onUpdate);
  }, []);

  if (!ready || closed) return null;

  return (
    <div className="fixed inset-x-3 bottom-[84px] z-[1000] flex items-center gap-2 rounded-xl bg-ink px-3 py-2.5 text-white shadow-sheet">
      <RefreshCw size={14} className="shrink-0" />
      <p className="min-w-0 flex-1 text-[11.5px] font-semibold leading-snug">
        {tr('새 버전이 준비됐어요.', 'A new version is ready.')}
      </p>
      <button
        type="button"
        onClick={applyUpdate}
        className="shrink-0 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-ink"
        data-testid="update-apply"
      >
        {tr('새로고침', 'Reload')}
      </button>
      <button
        type="button"
        onClick={() => setClosed(true)}
        aria-label={tr('닫기', 'Close')}
        className="shrink-0 text-white/60"
      >
        <X size={13} />
      </button>
    </div>
  );
}

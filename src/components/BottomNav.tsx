import { BookmarkPlus, CalendarDays, Compass, Settings } from 'lucide-react';
import { navigate } from '../lib/router';
import { t, useLang } from '../lib/i18n';

type Tab = 'home' | 'stash' | 'explore' | 'me';

const TABS: { key: Tab; labelKey: string; icon: typeof CalendarDays; path: string }[] = [
  { key: 'home', labelKey: 'nav.home', icon: CalendarDays, path: '/' },
  { key: 'stash', labelKey: 'nav.stash', icon: BookmarkPlus, path: '/stash' },
  { key: 'explore', labelKey: 'nav.explore', icon: Compass, path: '/explore' },
  { key: 'me', labelKey: 'nav.me', icon: Settings, path: '/me' },
];

export function BottomNav({ active }: { active: Tab }) {
  useLang();
  // 하단 탭은 화면 안의 지도 조작(기본 지도/구글맵/카카오맵, z-500)·지도 크기 핸들(z-600)보다 위에 있어야 한다.
  // 아래에 두면 지도 카드가 스크롤로 하단에 걸칠 때 조작 버튼이 탭을 덮어 탭이 눌리지 않는다(v23.13).
  return (
    <nav className="fixed inset-x-0 bottom-0 z-[700] flex justify-center" aria-label={t('nav.label')}>
      <div className="safe-bottom w-full max-w-[480px] border-t border-[#EEF1F5] bg-white/95 px-2 pt-1.5 backdrop-blur-md">
        <div className="flex">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const on = tab.key === active;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => navigate(tab.path)}
                className={`flex min-h-[48px] flex-1 flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-[10px] font-bold transition-colors ${
                  on ? 'text-brand' : 'text-ink-faint'
                }`}
                aria-current={on ? 'page' : undefined}
              >
                <Icon size={20} strokeWidth={on ? 2.4 : 1.8} />
                {t(tab.labelKey)}
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}

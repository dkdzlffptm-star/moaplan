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
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 flex justify-center" aria-label={t('nav.label')}>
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
                className={`flex flex-1 flex-col items-center gap-0.5 rounded-lg py-1.5 text-[10px] font-bold transition-colors ${
                  on ? 'text-brand' : 'text-ink-faint'
                }`}
                aria-current={on ? 'page' : undefined}
              >
                <Icon size={19} strokeWidth={on ? 2.4 : 1.9} />
                {t(tab.labelKey)}
                <span className={`h-0.5 w-5 rounded-full ${on ? 'bg-brand' : 'bg-transparent'}`} />
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}

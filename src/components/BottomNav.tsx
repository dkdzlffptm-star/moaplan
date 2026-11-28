import { BookmarkPlus, CalendarDays, Compass, Settings } from 'lucide-react';
import { navigate } from '../lib/router';

type Tab = 'home' | 'stash' | 'explore' | 'me';

const TABS: { key: Tab; label: string; icon: typeof CalendarDays; path: string }[] = [
  { key: 'home', label: '내 일정', icon: CalendarDays, path: '/' },
  { key: 'stash', label: '공동보관함', icon: BookmarkPlus, path: '/stash' },
  { key: 'explore', label: '코스퍼가기', icon: Compass, path: '/explore' },
  { key: 'me', label: '마이', icon: Settings, path: '/me' },
];

export function BottomNav({ active }: { active: Tab }) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 flex justify-center" aria-label="주요 메뉴">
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
                {tab.label}
                <span className={`h-0.5 w-5 rounded-full ${on ? 'bg-brand' : 'bg-transparent'}`} />
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}

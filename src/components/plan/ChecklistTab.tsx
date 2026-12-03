import { useEffect, useState } from 'react';
import { Check, Plus, Trash2, UserRound } from 'lucide-react';
import { db } from '../../services/db';
import { useToast } from '../ui/Toast';
import { uid } from '../../lib/format';
import { useTranslate } from '../../lib/i18n';
import type { ChecklistEntry, Member, Plan } from '../../types';

/** 준비물 추천 묶음 — 한 번에 담아 타이핑을 줄인다. 담을 때 중복은 건너뛴다. */
const CHECKLIST_PACKS: { id: string; emoji: string; ko: string; en: string; items: [string, string][] }[] = [
  {
    id: 'overseas',
    emoji: '✈️',
    ko: '해외여행 기본팩',
    en: 'Overseas basics',
    items: [
      ['여권', 'Passport'],
      ['항공권·탑승권', 'Ticket'],
      ['유심·eSIM', 'SIM / eSIM'],
      ['충전기·보조배터리', 'Charger / power bank'],
      ['돼지코 어댑터', 'Plug adapter'],
      ['상비약', 'Medicines'],
      ['현금·카드', 'Cash / cards'],
    ],
  },
  {
    id: 'daytrip',
    emoji: '🎒',
    ko: '당일치기팩',
    en: 'Day trip',
    items: [
      ['보조배터리', 'Power bank'],
      ['우산', 'Umbrella'],
      ['물', 'Water'],
      ['간식', 'Snacks'],
      ['편한 신발', 'Comfortable shoes'],
    ],
  },
  {
    id: 'stay',
    emoji: '🛏️',
    ko: '1박 2일팩',
    en: 'One night',
    items: [
      ['세면도구', 'Toiletries'],
      ['여분 옷', 'Change of clothes'],
      ['충전기', 'Charger'],
      ['상비약', 'Medicines'],
      ['속옷·양말', 'Underwear / socks'],
    ],
  },
];

export function ChecklistTab({ plan, onChanged }: { plan: Plan; onChanged: (plan: Plan) => void }) {
  const toast = useToast();
  const tr = useTranslate();
  const [text, setText] = useState('');
  const [assignee, setAssignee] = useState('공통');
  const [members, setMembers] = useState<Member[]>([]);
  const [saving, setSaving] = useState(false);
  const list = plan.checklist ?? [];
  const done = list.filter((c) => c.done).length;
  const percent = list.length === 0 ? 0 : Math.round((done / list.length) * 100);

  useEffect(() => {
    let alive = true;
    db.listMembers(plan.id)
      .then((rows) => {
        if (alive) setMembers(rows);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [plan.id]);

  const persist = async (next: ChecklistEntry[]) => {
    setSaving(true);
    try {
      const updated = await db.updatePlan(plan.id, { checklist: next });
      onChanged(updated);
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '체크리스트를 저장하지 못했어요.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const add = async () => {
    const value = text.trim();
    if (!value) return;
    setText('');
    await persist([...list, { id: uid('ck'), text: value, done: false, assignee }]);
  };

  const cycleAssignee = (item: ChecklistEntry) => {
    const pool = ['공통', ...members.map((m) => m.name)];
    const current = item.assignee ?? '공통';
    const idx = pool.indexOf(current);
    const next = pool[(idx + 1) % pool.length];
    void persist(list.map((c) => (c.id === item.id ? { ...c, assignee: next } : c)));
    toast.show(`담당자: ${next}`);
  };

  /** 추천 묶음 한 번에 담기 — 이미 있는 준비물은 건너뛰고, 담은 개수를 알려 준다. */
  const addPack = async (pack: (typeof CHECKLIST_PACKS)[number]) => {
    const existing = new Set(list.map((c) => c.text.trim().toLowerCase()));
    const additions = pack.items
      .filter(([ko, en]) => !existing.has(tr(ko, en).trim().toLowerCase()))
      .map(([ko, en]) => ({ id: uid('ck'), text: tr(ko, en), done: false, assignee: '공통' }) as ChecklistEntry);
    if (additions.length === 0) {
      toast.show(tr('이미 다 담겨 있어요.', 'Everything is already on the list.'));
      return;
    }
    await persist([...list, ...additions]);
    toast.show(
      tr(
        `${pack.ko} ${additions.length}개를 담았어요.`,
        `Added ${additions.length} to “${pack.en}”.`,
      ),
      'success',
    );
  };

  return (
    <div className="space-y-3 pb-4">
      <div className="card p-4">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-[12px] font-semibold text-ink-mute">공용 준비물 체크</p>
            <p className="mt-0.5 text-[19px] font-extrabold text-ink">
              {done}
              <span className="text-[13px] font-bold text-ink-faint"> / {list.length} 완료</span>
            </p>
          </div>
          <span className="text-[13px] font-extrabold text-brand">{percent}%</span>
        </div>
        <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-[#EEF1F5]">
          <div className="h-full rounded-full bg-brand transition-all duration-500" style={{ width: `${percent}%` }} />
        </div>
      </div>

      <div className="flex gap-2">
        <select
          className="input w-[86px] shrink-0 px-2 py-3 text-[13px] font-bold"
          value={assignee}
          onChange={(e) => setAssignee(e.target.value)}
          aria-label="담당자"
        >
          <option value="공통">공통</option>
          {members.map((m) => (
            <option key={m.id} value={m.name}>
              {m.name}
            </option>
          ))}
        </select>
        <input
          className="input flex-1"
          placeholder="예) 여권, 상비약"
          value={text}
          maxLength={60}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void add();
            }
          }}
        />
        <button
          type="button"
          onClick={add}
          disabled={saving || !text.trim()}
          className="flex w-12 shrink-0 items-center justify-center rounded-xl bg-brand text-white disabled:opacity-40"
          aria-label="체크리스트 추가"
        >
          <Plus size={20} />
        </button>
      </div>
      <p className="px-1 text-[11px] text-ink-faint">담당자 배지를 탭하면 챙길 사람을 바로 바꿀 수 있어요.</p>

      <div data-testid="checklist-packs">
        <p className="mb-1.5 flex items-center gap-1 px-1 text-[11.5px] font-bold text-ink-soft">
          {tr('추천 묶음으로 한 번에 담기', 'Add a ready-made pack')}
          <span className="font-medium text-ink-faint">{tr('(중복은 건너뜀)', '(skips duplicates)')}</span>
        </p>
        <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
          {CHECKLIST_PACKS.map((pack) => (
            <button
              key={pack.id}
              type="button"
              onClick={() => void addPack(pack)}
              disabled={saving}
              className="flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-[#DCE9FF] bg-[#F4F9FF] px-3 text-left active:bg-[#E9F2FF] disabled:opacity-50"
              data-testid={`checklist-pack-${pack.id}`}
              aria-label={tr(`${pack.ko} ${pack.items.length}개 담기`, `Add ${pack.en} (${pack.items.length})`)}
            >
              <span className="text-[16px]">{pack.emoji}</span>
              <span className="min-w-0">
                <span className="block text-[12px] font-bold leading-tight text-[#1B6BE8]">{tr(pack.ko, pack.en)}</span>
                <span className="block text-[10px] font-semibold text-[#1B6BE8]/70">
                  {tr(`${pack.items.length}개`, `${pack.items.length} items`)}
                </span>
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        {list.length === 0 && (
          <div className="rounded-2xl bg-white/70 px-5 py-7 text-center" data-testid="checklist-empty">
            <span className="text-[26px]">🎒</span>
            <p className="mt-2 text-[13px] font-semibold text-ink-soft">
              {tr('챙길 것이 고민이면 위의 추천 묶음을 눌러 보세요', 'Tap a pack above to start your list')}
            </p>
            <p className="mt-0.5 text-[11.5px] leading-relaxed text-ink-mute">
              {tr('여권·상비약처럼 빠뜨리기 쉬운 것부터 담아 드려요.', 'We add the easy-to-forget things first.')}
            </p>
          </div>
        )}
        {list.map((item) => (
          <div key={item.id} className="flex items-center gap-2 rounded-xl bg-white px-3 py-3 shadow-card">
            <button
              type="button"
              onClick={() => persist(list.map((c) => (c.id === item.id ? { ...c, done: !c.done } : c)))}
              className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center"
              aria-label={item.done ? `${item.text} 완료 취소` : `${item.text} 완료`}
            >
              <span
                className={`flex h-[22px] w-[22px] items-center justify-center rounded-full border-2 transition-colors ${
                  item.done ? 'border-brand bg-brand text-white' : 'border-[#D5DCE4] bg-white'
                }`}
              >
                {item.done && <Check size={13} strokeWidth={3.2} />}
              </span>
            </button>
            <span className={`min-w-0 flex-1 truncate text-[13.5px] ${item.done ? 'text-ink-faint line-through' : 'font-medium text-ink'}`}>
              {item.text}
            </span>
            <button
              type="button"
              onClick={() => cycleAssignee(item)}
              className={`flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                (item.assignee ?? '공통') === '공통' ? 'bg-[#F2F4F6] text-ink-mute' : 'bg-brand-50 text-brand'
              }`}
              aria-label={`${item.text} 담당자 변경 (현재 ${item.assignee ?? '공통'})`}
            >
              <UserRound size={10} /> {item.assignee ?? '공통'}
            </button>
            <button
              type="button"
              onClick={() => persist(list.filter((c) => c.id !== item.id))}
              className="-mr-1.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-ink-faint active:bg-[#F2F4F6]"
              aria-label={`${item.text} 삭제`}
            >
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

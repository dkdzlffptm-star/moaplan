import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookmarkPlus, ChevronLeft, Heart, Map as MapIcon, MapPin, Plus, UserPlus, X } from 'lucide-react';
import { db } from '../../services/db';
import { useToast } from '../ui/Toast';
import { Sheet } from '../ui/Sheet';
import { Modal } from '../ui/Modal';
import { BottomNav } from '../BottomNav';
import { navigate } from '../../lib/router';
import { CATEGORY_META, type ItemCategory, type StashBoard, type StashItem } from '../../types';
import { copyText } from '../../lib/format';
import { LeafletMap, type MapMarker } from '../map/LeafletMap';
import { MapPickerSheet } from '../map/MapPickerSheet';
import { addDays, todayISO } from '../../lib/date';
import type { CreatePlanInput } from '../../services/types';
import { categoryLabel } from '../../lib/i18n';

function nextSaturday(): string {
  const d = new Date(`${todayISO()}T00:00:00`);
  const day = d.getDay();
  const add = (6 - day + 7) % 7;
  return addDays(todayISO(), add === 0 ? 7 : add);
}

export function StashScreen({ onBack }: { onBack: () => void }) {
  const toast = useToast();
  const [boards, setBoards] = useState<StashBoard[]>([]);
  const [stashes, setStashes] = useState<StashItem[]>([]);
  const [boardId, setBoardId] = useState<string | null>(null);
  const [region, setRegion] = useState('전체');
  const [selected, setSelected] = useState<string[]>([]);
  const [addOpen, setAddOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [showBoardMap, setShowBoardMap] = useState(true);
  const [boardOpen, setBoardOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [moveTarget, setMoveTarget] = useState('');

  const load = useCallback(async () => {
    try {
      const [b, s] = await Promise.all([db.listBoards(), db.listStashes()]);
      setBoards(b);
      setStashes(s);
      setBoardId((prev) => prev ?? b.find((x) => x.is_shared)?.id ?? b[0]?.id ?? null);
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '보관함을 불러오지 못했어요.', 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const activeBoard = boards.find((b) => b.id === boardId) ?? boards[0] ?? null;
  const boardStashes = useMemo(
    () => stashes.filter((s) => (s.board_id || boards[0]?.id) === activeBoard?.id),
    [stashes, activeBoard, boards],
  );
  const regions = useMemo(() => ['전체', ...new Set(boardStashes.map((s) => s.region))], [boardStashes]);
  const filtered = boardStashes.filter((s) => region === '전체' || s.region === region);
  const boardPins: MapMarker[] = useMemo(
    () =>
      boardStashes
        .filter((s) => typeof s.lat === 'number' && typeof s.lng === 'number')
        .map((s) => ({
          id: s.id,
          lat: s.lat as number,
          lng: s.lng as number,
          label: s.name.slice(0, 1),
          title: s.name,
          sub: `${s.region} · ${s.memo}`,
          tone: 'brand' as const,
        })),
    [boardStashes],
  );

  const toggle = (id: string) => setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  /** 선택한 장소를 다른 보드로 통째로 옮긴다. */
  const bulkMove = async () => {
    if (!moveTarget || selected.length === 0) return;
    const target = boards.find((b) => b.id === moveTarget);
    try {
      await Promise.all(selected.map((id) => db.moveStash(id, moveTarget)));
      setStashes((prev) => prev.map((s) => (selected.includes(s.id) ? { ...s, board_id: moveTarget } : s)));
      toast.show(`${selected.length}개 장소를 '${target?.name ?? '보드'}'로 옮겼어요.`, 'success');
      setSelected([]);
      setMoveTarget('');
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '장소를 옮기지 못했어요.', 'error');
    }
  };

  /** 선택한 장소를 한 번에 정리한다. */
  const bulkDelete = async () => {
    if (selected.length === 0) return;
    const count = selected.length;
    try {
      await Promise.all(selected.map((id) => db.deleteStash(id)));
      setStashes((prev) => prev.filter((s) => !selected.includes(s.id)));
      setSelected([]);
      toast.show(`${count}개 장소를 보관함에서 삭제했어요.`);
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '삭제하지 못했어요.', 'error');
    }
  };

  const buildCourse = async () => {
    if (selected.length === 0 || !activeBoard) return;
    const chosen = stashes.filter((s) => selected.includes(s.id));
    setCreating(true);
    try {
      const start = nextSaturday();
      const input: CreatePlanInput = {
        title: `${chosen[0]?.region ?? '찜한'} 찜한 맛집·스팟 맞춤 코스`,
        kind: 'daily',
        start_date: start,
        end_date: start,
        destination: chosen[0]?.region ?? '',
      };
      const plan = await db.createPlan(input);
      for (let idx = 0; idx < chosen.length; idx += 1) {
        const s = chosen[idx];
        await db.addItem(plan.id, {
          day_index: 1,
          time: `${String(12 + idx * 2).padStart(2, '0')}:00`,
          title: s.name,
          category: s.category,
          memo: `[${s.source}] ${s.memo}`,
          cost: s.cost,
          is_custom_place: !(typeof s.lat === 'number' && typeof s.lng === 'number'),
          lat: s.lat ?? null,
          lng: s.lng ?? null,
        });
      }
      const existing = new Set([(await db.listMembers(plan.id)).map((m) => m.name)].flat());
      for (const name of activeBoard.members) {
        if (!existing.has(name)) await db.addMember(plan.id, name);
      }
      setSelected([]);
      toast.show('찜해둔 장소들로 코스를 완성했어요!', 'success');
      navigate(`/plan/${plan.id}`);
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '코스를 만들지 못했어요.', 'error');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="app-shell relative">
      <header className="safe-top sticky top-0 z-30 border-b border-[#EEF1F5]/70 bg-surface/95 px-4 pb-3 backdrop-blur-md">
        <div className="flex items-start gap-1">
          <button type="button" onClick={onBack} className="-ml-2 mt-0.5 rounded-full p-2 text-ink-soft active:bg-[#EBEEF2]" aria-label="뒤로">
            <ChevronLeft size={20} />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="text-[18px] font-extrabold text-ink">공동 던져두기 보드</h1>
            <p className="mt-0.5 text-[11px] text-ink-mute">커플·친구와 릴스·맛집을 함께 쌓고 바로 코스로 조합</p>
          </div>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setMapOpen(true)}
            className="flex items-center justify-center gap-1 rounded-xl border border-brand-200 bg-white py-2 text-[11.5px] font-bold text-brand"
            data-testid="stash-map-add"
          >
            <MapPin size={12} /> 지도에서 추가
          </button>
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="flex items-center justify-center gap-1 rounded-xl bg-brand py-2 text-[11.5px] font-bold text-white"
          >
            <Plus size={12} /> 던져두기
          </button>
        </div>

        <div className="no-scrollbar mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-1">
          {boards.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => {
                setBoardId(b.id);
                setRegion('전체');
                setSelected([]);
              }}
              className={`shrink-0 rounded-xl border px-3 py-1.5 text-[11.5px] font-bold ${
                activeBoard?.id === b.id ? 'border-ink bg-ink text-white' : 'border-[#E5E8EB] bg-white text-ink-soft'
              }`}
            >
              {b.is_shared ? '👥 ' : '🔒 '}
              {b.name}
            </button>
          ))}
          <button type="button" onClick={() => setBoardOpen(true)} className="shrink-0 rounded-xl bg-brand-50 px-2.5 py-1.5 text-[11.5px] font-bold text-brand">
            + 새 보드
          </button>
        </div>

        {activeBoard && (
          <div className="mt-1 flex items-center justify-between gap-2 rounded-xl bg-[#F2F4F6] px-3 py-1.5 text-[10.5px]">
            <span className="min-w-0 truncate text-ink-mute">
              참여 멤버: <strong className="text-ink">{activeBoard.members.join(', ')}</strong>
            </span>
            <button
              type="button"
              onClick={async () => {
                const ok = await copyText(`${window.location.origin}/stash?board=${activeBoard.invite_slug}`);
                toast.show(ok ? '공동 보드 초대 링크를 복사했어요!' : '복사에 실패했어요.', ok ? 'success' : 'error');
              }}
              className="flex shrink-0 items-center gap-1 font-bold text-brand"
            >
              <UserPlus size={10} /> 보드 초대
            </button>
          </div>
        )}

        <div className="no-scrollbar mt-2 flex items-center gap-1.5 overflow-x-auto">
          {regions.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRegion(r)}
              className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                region === r ? 'bg-brand text-white' : 'bg-[#EBEEF2] text-ink-soft'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1 space-y-2.5 px-4 pb-[calc(env(safe-area-inset-bottom,0px)+92px)] pt-3">
        {activeBoard && (
          <section className="card overflow-hidden" data-testid="stash-map-card">
            <div className="flex items-center justify-between gap-2 border-b border-[#F2F4F6] px-3.5 py-2.5">
              <span className="flex min-w-0 items-center gap-1.5 text-[12px] font-extrabold text-ink">
                <MapIcon size={14} className="shrink-0 text-brand" /> 보관함 지도
                <span className="shrink-0 rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-bold text-brand">
                  핀 {boardPins.length}개
                </span>
              </span>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setMapOpen(true)}
                  className="flex items-center gap-0.5 rounded-lg bg-brand px-2 py-1 text-[10px] font-bold text-white"
                >
                  <Plus size={10} /> 지도에서 추가
                </button>
                <button type="button" onClick={() => setShowBoardMap((v) => !v)} className="text-[11px] font-bold text-ink-mute">
                  {showBoardMap ? '접기' : '지도 열기'}
                </button>
              </div>
            </div>
            {showBoardMap &&
              (boardPins.length > 0 ? (
                <LeafletMap
                  center={{ lat: boardPins[0].lat, lng: boardPins[0].lng }}
                  markers={boardPins}
                  height={210}
                  zoom={13}
                  fit="markers"
                  label="보관함 장소 지도"
                  className="rounded-none"
                />
              ) : (
                <div className="px-4 py-8 text-center">
                  <p className="text-[12px] font-semibold text-ink">아직 지도에 찍은 장소가 없어요</p>
                  <p className="mt-0.5 text-[10.5px] text-ink-mute">지도를 탭해 핀을 찍으면 보관함 카드로 바로 저장돼요.</p>
                  <button
                    type="button"
                    onClick={() => setMapOpen(true)}
                    className="mt-2.5 inline-flex items-center gap-1 rounded-xl border border-brand-200 bg-brand-50 px-3 py-2 text-[11.5px] font-bold text-brand"
                  >
                    <MapPin size={12} /> 지도에서 첫 장소 찍기
                  </button>
                </div>
              ))}
          </section>
        )}

        {selected.length > 0 ? (
          <div className="space-y-2 rounded-2xl border border-brand-200 bg-brand-50 p-3">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-bold text-brand">{selected.length}개 장소 선택됨</span>
              <button
                type="button"
                disabled={creating}
                onClick={buildCourse}
                className="rounded-xl bg-brand px-3 py-1.5 text-[11.5px] font-bold text-white disabled:opacity-50"
              >
                {creating ? '만드는 중…' : '선택한 곳으로 코스 만들기 →'}
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              {boards.length > 1 && (
                <>
                  <select
                    className="input flex-1 py-1.5 text-[11.5px]"
                    value={moveTarget}
                    onChange={(e) => setMoveTarget(e.target.value)}
                    aria-label="옮길 보드"
                    data-testid="stash-move-target"
                  >
                    <option value="">옮길 보드 선택</option>
                    {boards
                      .filter((b) => b.id !== activeBoard?.id)
                      .map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    disabled={!moveTarget}
                    onClick={() => void bulkMove()}
                    className="shrink-0 rounded-lg bg-white px-2.5 py-1.5 text-[11.5px] font-bold text-brand disabled:opacity-40"
                    data-testid="stash-bulk-move"
                  >
                    옮기기
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => void bulkDelete()}
                className="shrink-0 rounded-lg bg-[#FFF1F2] px-2.5 py-1.5 text-[11.5px] font-bold text-[#D14343]"
                data-testid="stash-bulk-delete"
              >
                선택 삭제
              </button>
            </div>
          </div>
        ) : (
          <p className="px-1 text-[10.5px] text-ink-mute">함께 찜한 장소에 ♥ 좋아요를 누르거나 체크해서 바로 일정으로 만드세요.</p>
        )}

        {loading && [0, 1].map((i) => <div key={i} className="h-24 animate-pulse rounded-2xl bg-white" />)}

        {!loading && filtered.length === 0 && (
          <div className="rounded-2xl border border-dashed border-[#DDE3EA] bg-white/70 px-5 py-10 text-center">
            <span className="text-[28px]">📌</span>
            <p className="mt-2 text-[13px] font-bold text-ink">이 보드에 저장된 장소가 없어요</p>
            <div className="mt-3 flex flex-col items-center gap-2">
              <button type="button" onClick={() => setAddOpen(true)} className="rounded-xl bg-brand px-4 py-2 text-[12px] font-bold text-white">
                + 첫 장소 던져두기
              </button>
              <button
                type="button"
                onClick={() => setMapOpen(true)}
                className="rounded-xl border border-brand-200 bg-brand-50 px-4 py-2 text-[11.5px] font-bold text-brand"
              >
                지도에서 핀 찍어 추가
              </button>
            </div>
          </div>
        )}

        {filtered.map((s) => {
          const meta = CATEGORY_META[s.category] ?? CATEGORY_META.etc;
          const checked = selected.includes(s.id);
          return (
            <div key={s.id} className={`rounded-2xl border bg-white p-3.5 shadow-card ${checked ? 'border-brand bg-brand-50/20' : 'border-[#EEF1F5]'}`}>
              <div className="flex items-start gap-2.5">
                <button
                  type="button"
                  onClick={() => toggle(s.id)}
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                    checked ? 'border-brand bg-brand text-white' : 'border-[#D5DCE4] bg-white'
                  }`}
                  aria-label={`${s.name} 선택`}
                >
                  {checked ? '✓' : ''}
                </button>
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex flex-wrap items-center gap-1.5">
                    <span className="rounded bg-ink px-1.5 py-0.5 text-[9.5px] font-bold text-white">{s.region}</span>
                    <span className={`chip ${meta.badge} text-[10px]`}>{categoryLabel(s.category)}</span>
                    {typeof s.lat === 'number' && (
                      <span className="chip bg-brand-50 text-[9.5px] font-bold text-brand">
                        <MapPin size={9} /> 지도 핀
                      </span>
                    )}
                    <span className="truncate text-[9.5px] text-ink-faint">
                      {s.added_by}님이 던짐 · {s.source}
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        await db.deleteStash(s.id);
                        setStashes((prev) => prev.filter((x) => x.id !== s.id));
                        toast.show('보관함에서 삭제했어요.');
                      }}
                      className="ml-auto shrink-0 text-ink-faint"
                      aria-label={`${s.name} 삭제`}
                    >
                      <X size={13} />
                    </button>
                  </div>
                  <h3 className="text-[13.5px] font-bold text-ink">{s.name}</h3>
                  <p className="mt-0.5 text-[11.5px] text-ink-mute">{s.memo}</p>
                  <button
                    type="button"
                    onClick={async () => {
                      const likes = await db.likeStash(s.id);
                      setStashes((prev) => prev.map((x) => (x.id === s.id ? { ...x, likes } : x)));
                    }}
                    className="mt-2 inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-[10.5px] font-semibold text-rose-500"
                  >
                    <Heart size={10} /> 같이 가고 싶어요 {s.likes}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </main>

      <BottomNav active="stash" />

      <MapPickerSheet
        open={mapOpen}
        mode="stash"
        boardId={activeBoard?.id ?? ''}
        existingMarkers={boardPins}
        onClose={() => setMapOpen(false)}
        onSaved={async () => {
          await load();
          setShowBoardMap(true);
        }}
      />

      <AddStashSheet
        open={addOpen}
        onClose={() => setAddOpen(false)}
        boardId={activeBoard?.id ?? ''}
        existing={boardStashes}
        onSaved={async () => {
          setAddOpen(false);
          await load();
        }}
      />

      <NewBoardSheet
        open={boardOpen}
        onClose={() => setBoardOpen(false)}
        onSaved={async (board) => {
          setBoards((prev) => [...prev, board]);
          setBoardId(board.id);
          setBoardOpen(false);
          setRegion('전체');
          toast.show(`'${board.name}' 보드를 만들었어요.`, 'success');
        }}
      />
    </div>
  );
}

function AddStashSheet({
  open,
  onClose,
  boardId,
  existing,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  boardId: string;
  existing: StashItem[];
  onSaved: () => void;
}) {
  const toast = useToast();
  const [name, setName] = useState('');
  const [region, setRegion] = useState('');
  const [category, setCategory] = useState<ItemCategory>('food');
  const [memo, setMemo] = useState('');
  const [cost, setCost] = useState('15000');
  const [saving, setSaving] = useState(false);
  /** 같은 보드에 같은 이름·지역 장소가 이미 있을 때 */
  const [duplicate, setDuplicate] = useState<StashItem | null>(null);

  useEffect(() => {
    if (!open) return;
    setName('');
    setRegion('');
    setCategory('food');
    setMemo('');
    setCost('15000');
    setDuplicate(null);
  }, [open]);

  const submit = async (force = false) => {
    if (!name.trim()) {
      toast.show('장소명이나 링크를 입력해 주세요.', 'error');
      return;
    }
    if (!force) {
      const norm = (s: string) => s.replace(/\s+/g, '').toLowerCase();
      const same = existing.find(
        (s) => norm(s.name) === norm(name.trim()) && norm(s.region) === norm(region.trim() || '기타'),
      );
      if (same) {
        setDuplicate(same);
        return;
      }
    }
    setSaving(true);
    try {
      const isLink = name.trim().startsWith('http');
      await db.addStash({
        board_id: boardId,
        name: isLink ? `${region.trim() || '링크'} 저장 맛집` : name.trim(),
        region: region.trim() || '기타',
        category,
        source: isLink ? '링크 자동추출' : '직접 던져두기',
        memo: memo.trim() || '보관함에 저장됨',
        cost: Number(cost) || 0,
      });
      toast.show('보관함에 저장했어요!', 'success');
      onSaved();
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '저장하지 못했어요.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="캡처·링크 던져두기"
      subtitle="인스타 릴스·블로그에서 본 맛집을 붙여넣으면 보관함에 쌓여요."
      footer={
        <button type="button" className="btn-primary" disabled={saving} onClick={() => void submit()}>
          <BookmarkPlus size={16} /> {saving ? '저장 중…' : '보관함에 저장하기'}
        </button>
      }
    >
      <div className="space-y-3 pb-2">
        {duplicate && (
          <div className="rounded-xl border border-[#F5E0AE] bg-[#FFF9EC] p-3" data-testid="stash-duplicate">
            <p className="text-[12px] font-bold text-[#8A5A12]">이미 보관함에 있는 장소예요</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-[#7A5A12]">
              '{duplicate.name}' ({duplicate.region}) 이 이미 이 보드에 있어요. 그래도 한 번 더 저장할까요?
            </p>
            <div className="mt-2 flex gap-2">
              <button type="button" className="btn-ghost flex-1 py-2 text-[11.5px]" onClick={() => setDuplicate(null)}>
                그만두기
              </button>
              <button
                type="button"
                className="flex-1 rounded-xl bg-brand py-2 text-[11.5px] font-bold text-white"
                onClick={() => {
                  setDuplicate(null);
                  void submit(true);
                }}
              >
                그래도 저장
              </button>
            </div>
          </div>
        )}
        <input className="input" placeholder="장소명 또는 인스타·블로그 링크 붙여넣기" value={name} onChange={(e) => setName(e.target.value)} aria-label="장소명 또는 링크" />
        <div className="grid grid-cols-2 gap-2">
          <input className="input" placeholder="지역 (예: 성수동, 오사카)" value={region} onChange={(e) => setRegion(e.target.value)} aria-label="지역" />
          <select className="input" value={category} onChange={(e) => setCategory(e.target.value as ItemCategory)} aria-label="카테고리">
            {(['food', 'cafe', 'sight', 'stay', 'etc'] as ItemCategory[]).map((key) => (
              <option key={key} value={key}>
                {categoryLabel(key)}
              </option>
            ))}
          </select>
        </div>
        <input className="input" placeholder="한 줄 메모 (예: 트러플 뇨끼 필수)" value={memo} onChange={(e) => setMemo(e.target.value)} aria-label="메모" />
        <input className="input" type="number" placeholder="예상 비용(원)" value={cost} onChange={(e) => setCost(e.target.value)} aria-label="예상 비용" />
      </div>
    </Sheet>
  );
}

function NewBoardSheet({
  open,
  onClose,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: (board: StashBoard) => void;
}) {
  const toast = useToast();
  const [name, setName] = useState('');
  const [members, setMembers] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName('');
    setMembers('');
  }, [open]);

  const submit = async () => {
    if (!name.trim()) {
      toast.show('보드 이름을 입력해 주세요.', 'error');
      return;
    }
    setSaving(true);
    try {
      const names = members
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);
      const board = await db.createBoard({ name: name.trim(), members: names.length > 0 ? names : ['나', '친구'] });
      onSaved(board);
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '보드를 만들지 못했어요.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} label="새 공동 보드">
      <h2 className="text-[17px] font-bold text-ink">새 공동 던져두기 보드</h2>
      <p className="mt-1 text-[12px] text-ink-mute">함께할 사람을 쉼표로 구분해 넣어 주세요.</p>
      <input className="input mt-3" placeholder="보드 이름 (예: 제주 우정여행 보드)" value={name} onChange={(e) => setName(e.target.value)} aria-label="보드 이름" />
      <input className="input mt-2" placeholder="멤버 (예: 민수, 수진, 태호)" value={members} onChange={(e) => setMembers(e.target.value)} aria-label="멤버" />
      <div className="mt-4 flex gap-2">
        <button type="button" className="btn-ghost flex-1" onClick={onClose}>
          취소
        </button>
        <button type="button" className="btn-primary flex-1" disabled={saving} onClick={submit}>
          만들기
        </button>
      </div>
    </Modal>
  );
}

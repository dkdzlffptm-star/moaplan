import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, ChevronLeft, Compass, Copy, DoorOpen, Heart, Link2, Map as MapIcon, MapPin, Plus, Share2, UserPlus, X } from 'lucide-react';
import { db, dataMode } from '../../services/db';
import { supabase, supabaseEnabled } from '../../services/supabaseClient';
import { useToast } from '../ui/Toast';
import { Sheet } from '../ui/Sheet';
import { Modal } from '../ui/Modal';
import { BottomNav } from '../BottomNav';
import { navigate, stashInviteUrl } from '../../lib/router';
import { CATEGORY_META, type AppUser, type Plan, type StashBoard, type StashItem } from '../../types';
import { copyText } from '../../lib/format';
import { MapView } from '../map/MapView';
import type { MapMarker } from '../map/LeafletMap';
import { MapPickerSheet } from '../map/MapPickerSheet';
import { StashAddSheet } from './StashAddSheet';
import { anyOverseas, isKoreaPoint } from '../../lib/mapScope';
import { findDestination, destinationCenter } from '../../data/destinations';
import { addDays, todayISO, planDateLine } from '../../lib/date';
import type { CreatePlanInput } from '../../services/types';
import { categoryLabel, getLang, useTranslate } from '../../lib/i18n';
import { useSubmitLock } from '../../hooks/useSubmitLock';
import { regionDisplayLabel } from '../../lib/region';
import { OPTIMISTIC_DELETE_MS, createOptimisticDeleteQueue } from '../../lib/optimisticDelete';
import { groupBoardsByName } from '../../lib/stashBoards';

/** 저장 경로(데이터는 한국어로 저장됨)를 화면 언어로 보여 준다. */
const STASH_SOURCE_EN: Record<string, string> = {
  '링크 자동추출': 'auto from link',
  '직접 던져두기': 'added by hand',
  '보관함에 저장됨': 'saved',
  '장소 검색': 'from search',
  '지도 핀': 'map pin',
  '메모 핀': 'memo pin',
  '일정에서 퍼옴': 'from a plan',
};

/**
 * v23.193 ② — 멤버 목록에서 같은 사람이 두 번 보이던 문제 정리.
 * 게스트가 보드를 만들면 서버가 [게스트이름, '나'] 로 저장해 '게스트6066, 나' 처럼 보였다.
 * 다른 이름이 이미 있으면 '나'/'Me' 자리표시는 빼고, 중복 이름도 한 번만 남긴다.
 */
function cleanMemberNames(members: string[] | null | undefined): string[] {
  const list = (members ?? []).map((m) => (m ?? '').trim()).filter(Boolean);
  if (list.length === 0) return [];
  const selfLabels = new Set(['나', 'Me', 'me', '我']);
  const out: string[] = [];
  for (const name of list) {
    if (list.length > 1 && selfLabels.has(name)) continue;
    if (!out.includes(name)) out.push(name);
  }
  return out.length > 0 ? out : list.slice(0, 1);
}

function nextSaturday(): string {
  const d = new Date(`${todayISO()}T00:00:00`);
  const day = d.getDay();
  const add = (6 - day + 7) % 7;
  return addDays(todayISO(), add === 0 ? 7 : add);
}

export function StashScreen({
  onBack,
  user,
  inviteSlug,
  addToPlanId,
  addToDay,
  onAddedToPlan,
}: {
  onBack: () => void;
  user: AppUser;
  inviteSlug?: string;
  /** 일정 화면에서 '보관함에서 담기'로 들어옴 — 고른 장소를 이 일정에 담는다(v23.25) */
  addToPlanId?: string;
  addToDay?: number;
  onAddedToPlan?: (planId: string) => void;
}) {
  const tr = useTranslate();
  const toast = useToast();
  const [boards, setBoards] = useState<StashBoard[]>([]);
  const [stashes, setStashes] = useState<StashItem[]>([]);
  const [boardId, setBoardId] = useState<string | null>(null);
  const [region, setRegion] = useState('전체');
  const [selected, setSelected] = useState<string[]>([]);
  const [addOpen, setAddOpen] = useState(false);
  /** v23.187 ① — 빈 보관함의 '여러 곳 한 번에 붙여넣어 담기'로 열면 StashAddSheet 의 목록 붙여넣기 칸을 펼친 채로 연다. */
  const [batchStart, setBatchStart] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [showBoardMap, setShowBoardMap] = useState(true);
  const [boardOpen, setBoardOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [moveTarget, setMoveTarget] = useState('');
  /** 초대 링크로 들어온 보드 미리보기 */
  const [invitePreview, setInvitePreview] = useState<StashBoard | null>(null);
  const [inviteError, setInviteError] = useState('');
  const [inviteLoading, setInviteLoading] = useState(Boolean(inviteSlug));
  const [joining, setJoining] = useState(false);
  /** 초대 링크를 보여 주는 시트 */
  const [inviteBoard, setInviteBoard] = useState<StashBoard | null>(null);
  const [leaveConfirm, setLeaveConfirm] = useState(false);
  /** 일정 → 보관함 '코스 퍼가기' 시트 */
  const [importOpen, setImportOpen] = useState(false);
  const [importPlans, setImportPlans] = useState<Plan[] | null>(null);
  const [importCounts, setImportCounts] = useState<Record<string, number> | null>(null);
  const [importingPlanId, setImportingPlanId] = useState<string | null>(null);
  /**
   * v23.193 ① — Gemini 높음(ev5): 일괄 저장 직후 'top' 토스트(104px)가 헤더 안 [내 일정 장소 가져오기] 버튼
   * 한가운데를 덮었다. 시트를 닫고 목록으로 돌아온 뒤에도 토스트가 남아 있는 동안 그 버튼이 가려졌다.
   * 토스트를 띄우는 대신 본문 흐름 맨 위의 **인라인 알림 띠**로 바꾼다 — 흐름 안이라 어떤 버튼·카드와도
   * 겹치지 않고(교차 0), 아래 지도·카드는 밀려 내려갈 뿐이다. 흰 헤더·버튼은 그대로 보인다.
   */
  const [saveNotice, setSaveNotice] = useState<{ id: number; text: string } | null>(null);
  const saveNoticeTimer = useRef<number | null>(null);
  const batchNoticeRef = useRef<string | null>(null);
  const showSaveNotice = useCallback((text: string) => {
    if (saveNoticeTimer.current) window.clearTimeout(saveNoticeTimer.current);
    setSaveNotice({ id: Date.now(), text });
    saveNoticeTimer.current = window.setTimeout(() => setSaveNotice(null), 3600);
  }, []);
  useEffect(
    () => () => {
      if (saveNoticeTimer.current) window.clearTimeout(saveNoticeTimer.current);
    },
    [],
  );

  const load = useCallback(async () => {
    try {
      const [b, s] = await Promise.all([db.listBoards(), db.listStashes()]);
      setBoards(b);
      /* v23.200 ③ — 8초 실행 취소 대기 중인 항목은 다시 불러오기에서도 숨긴다(지운 카드가 되살아나지 않게). */
      const pending = new Set(queueRef.current?.keys() ?? []);
      setStashes(pending.size > 0 ? s.filter((x) => !pending.has(x.id)) : s);
      setBoardId((prev) => prev ?? b.find((x) => x.is_shared)?.id ?? b[0]?.id ?? null);
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('보관함을 불러오지 못했어요.', "Couldn't load the stash."), 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  // 다른 사람이 보드에 장소를 담거나 멤버가 늘면 새로고침 없이 반영한다.
  useEffect(() => {
    const onFocus = () => void load();
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [load]);

  useEffect(() => {
    const client = supabase;
    if (!supabaseEnabled || !client || !boardId) return;
    const channel = client
      .channel(`moaplan-stash-${boardId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'stash_items', filter: `board_id=eq.${boardId}` },
        () => void load(),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'stash_boards', filter: `id=eq.${boardId}` },
        () => void load(),
      )
      .subscribe();
    return () => {
      void client.removeChannel(channel);
    };
  }, [boardId, load]);

  /** 초대 링크(#/stash?board=slug)로 들어온 경우: 보드 미리보기를 읽어 수락 시트를 띄운다. */
  useEffect(() => {
    if (!inviteSlug) {
      setInviteLoading(false);
      return;
    }
    let alive = true;
    setInviteLoading(true);
    setInviteError('');
    db.getBoardByInvite(inviteSlug)
      .then((found) => {
        if (!alive) return;
        if (!found) {
          setInviteError(tr('초대 링크를 찾을 수 없어요. 보낸 사람에게 새 링크를 받아 주세요.', 'This invite link was not found. Ask the sender for a new one.'));
          return;
        }
        setInvitePreview(found);
      })
      .catch((error) => {
        if (!alive) return;
        setInviteError(error instanceof Error ? error.message : tr('초대를 불러오지 못했어요.', "Couldn't load the invite."));
      })
      .finally(() => {
        if (alive) setInviteLoading(false);
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inviteSlug]);

  /** 초대 수락 — 멤버로 등록하고 그 보드를 연다. */
  const acceptInvite = async () => {
    if (!inviteSlug) return;
    setJoining(true);
    try {
      const joined = await db.joinBoard(inviteSlug);
      if (!joined) throw new Error(tr('초대를 찾을 수 없어요.', 'Invite not found.'));
      await load();
      setBoardId(joined.id);
      setRegion('전체');
      setInvitePreview(null);
      navigate('/stash', { replace: true });
      toast.show(tr(`'${joined.name}' 보관함에 참여했어요. 함께 장소를 담아 보세요!`, `Joined '${joined.name}'. Start saving places together!`), 'success');
    } catch (error) {
      const raw = error instanceof Error ? error.message : '';
      if (/login required|not authenticated|JWT/i.test(raw)) {
        // 세션이 풀린 채 수락을 누른 경우 — 링크를 기억해 두고 로그인으로 보낸다(App 이 로그인 뒤 되돌린다).
        sessionStorage.setItem('moaplan.pendingStashInvite', inviteSlug);
        toast.show(tr('로그인이 필요해요. 로그인하면 이 초대로 돌아옵니다.', 'Please sign in — we will bring you back to this invite.'), 'error');
        navigate('/login');
        return;
      }
      toast.show(raw || tr('초대를 수락하지 못했어요.', "Couldn't accept the invite."), 'error');
    } finally {
      setJoining(false);
    }
  };

  const openInvite = (board: StashBoard) => setInviteBoard(board);

  const leaveBoard = async () => {
    const board = boards.find((b) => b.id === boardId) ?? boards[0] ?? null;
    if (!board) return;
    try {
      await db.leaveBoard(board.id);
      setBoards((prev) => prev.filter((b) => b.id !== board.id));
      setBoardId(null);
      setLeaveConfirm(false);
      toast.show(tr('보관함에서 나왔어요.', 'Left the stash board.'));
      await load();
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('나가지 못했어요.', "Couldn't leave the board."), 'error');
    }
  };

  /**
   * v23.200 ② — 표시 목록 안전 가드: 같은 이름·같은 공유 여부의 보드가 중복으로 쌓였으면(예전 복원·동시 생성)
   * 알약은 하나만 그리고, 그 묶음에 속한 보드들의 장소를 모두 이 보관함의 것으로 보여 준다.
   */
  const boardGroups = useMemo(() => groupBoardsByName(boards), [boards]);
  const displayBoards = useMemo(() => boardGroups.map((g) => g.primary), [boardGroups]);
  const activeGroup = boardGroups.find((g) => g.ids.includes(boardId ?? '')) ?? boardGroups[0] ?? null;
  const activeBoard = activeGroup?.primary ?? null;
  const activeBoardIds = useMemo(
    () => new Set(activeGroup?.ids ?? (activeBoard ? [activeBoard.id] : [])),
    [activeGroup, activeBoard],
  );
  /** v23.200 ① — 저장 버튼을 빠르게 두 번 눌러도 '내 보관함'이 두 개 만들어지지 않게 진행 중인 생성을 재사용한다. */
  const ensureBoardRef = useRef<Promise<string> | null>(null);
  /**
   * 보드가 하나도 없는 신규 계정 — 저장 직전에 '내 보관함'을 만들어 그 id 를 돌려준다.
   * (v9.9 결함 L1: boardId="" 로 저장이 실패해 무반응처럼 보였다.)
   */
  const ensureBoardId = useCallback(async () => {
    if (activeBoard) return activeBoard.id;
    if (ensureBoardRef.current) return ensureBoardRef.current;
    // 보드 이름·멤버 이름은 사용자에게 보이는 값 — EN 화면에서는 영문으로 만든다(v23.11).
    const run = (async () => {
      const board = await db.createBoard({ name: tr('내 보관함', 'My stash'), members: [] });
      setBoards((prev) => [...prev, board]);
      setBoardId(board.id);
      toast.show(tr("'내 보관함' 보드를 만들고 장소를 저장할게요.", "Created 'My stash' and saving there."), 'success');
      return board.id;
    })();
    ensureBoardRef.current = run;
    try {
      return await run;
    } finally {
      ensureBoardRef.current = null;
    }
  }, [activeBoard, toast, tr]);
  const boardStashes = useMemo(() => {
    const fallbackId = displayBoards[0]?.id;
    return stashes.filter((s) => activeBoardIds.has(s.board_id || fallbackId || ''));
  }, [stashes, activeBoardIds, displayBoards]);
  /**
   * 이 보드의 여행지 힌트 — 보드 이름('오사카 맛집')이나 이미 담은 장소들로 찾는다.
   * '오사카 맛집' 보드에서 '이치란 라멘'을 찾았는데 창원 지점만 나오던 문제를 막는다.
   */
  const stashHint = useMemo(() => {
    const name = activeBoard?.name ?? '';
    const dest = findDestination(name);
    const center = destinationCenter(name);
    // 보드 이름이 영문('Osaka picks')이어도 EN 화면에서는 도시명을 영문으로 (v23.10)
    if (dest && center) return { label: getLang() === 'en' ? dest.cityEn || dest.city : dest.city, lat: center.lat, lng: center.lng };
    const pins = boardStashes.filter((s) => typeof s.lat === 'number' && typeof s.lng === 'number');
    const abroad = pins.filter((s) => !isKoreaPoint({ lat: s.lat as number, lng: s.lng as number }));
    if (pins.length > 0 && abroad.length * 2 >= pins.length) {
      const lat = abroad.reduce((sum, s) => sum + (s.lat as number), 0) / abroad.length;
      const lng = abroad.reduce((sum, s) => sum + (s.lng as number), 0) / abroad.length;
      return { label: name.replace(/\s*\d+$/, '') || tr('여행지', 'your trip'), lat, lng };
    }
    return null;
  }, [activeBoard, boardStashes]);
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
          label: (s.name ?? '').slice(0, 1),
          title: s.name ?? '',
          sub: `${regionDisplayLabel(s.region)} · ${s.memo}`,
          tone: 'brand' as const,
        })),
    [boardStashes],
  );

  const toggle = (id: string) => setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  /**
   * v23.200 ③ — 삭제 실행 취소 큐(토요 컨설팅 Q4). 8초 지연 커밋 · 연속 N · pagehide 확정 · 실패 시 재불러오기.
   * 단건 X 와 선택 삭제가 같은 큐를 쓴다 — 실행 취소 한 번에 둘 다 되살아난다.
   */
  const removedRankRef = useRef<Map<string, number>>(new Map());
  const liveRef = useRef({ toast, tr, load });
  liveRef.current = { toast, tr, load };
  const queueRef = useRef<ReturnType<typeof createOptimisticDeleteQueue<StashItem>> | null>(null);
  if (!queueRef.current) {
    queueRef.current = createOptimisticDeleteQueue<StashItem>({
      commit: (item) => db.deleteStash(item.id),
      onError: (item, error) => {
        const { toast: tst, tr: tt, load: reload } = liveRef.current;
        tst.show(
          error instanceof Error ? `${error.message}${item?.name ? ` · ${item.name}` : ''}` : tt('삭제하지 못했어요.', "Couldn't delete."),
          'error',
        );
        void reload();
      },
      onUndo: (items) => {
        setStashes((prev) => {
          const have = new Set(prev.map((x) => x.id));
          const add = items
            .filter((it) => !have.has(it.id))
            .sort((a, b) => (removedRankRef.current.get(a.id) ?? 1e9) - (removedRankRef.current.get(b.id) ?? 1e9));
          if (add.length === 0) return prev;
          const next = [...prev];
          add.forEach((it) => {
            const pos = Math.min(removedRankRef.current.get(it.id) ?? next.length, next.length);
            next.splice(pos, 0, it);
          });
          return next;
        });
      },
    });
  }
  useEffect(
    () => () => {
      queueRef.current?.dispose();
    },
    [],
  );
  /** 대기 중인 삭제를 되살린다 — 토스트 [실행 취소] 버튼. */
  const undoStashDeletes = useCallback(() => {
    queueRef.current?.undo();
  }, []);
  const undoLabel = (n: number) => (n > 1 ? tr(`실행 취소 (${n})`, `Undo (${n})`) : tr('실행 취소', 'Undo'));
  /** 보관함 단건 X — 화면에서 즉시 빼고 8초 뒤에 지운다(그 사이 실행 취소). */
  const deleteStashWithUndo = (s: StashItem) => {
    const idx = stashes.findIndex((x) => x.id === s.id);
    if (idx >= 0) removedRankRef.current.set(s.id, idx);
    setStashes((prev) => prev.filter((x) => x.id !== s.id));
    setSelected((prev) => prev.filter((id) => id !== s.id));
    const queued = queueRef.current?.enqueue(s) ?? 0;
    toast.show(
      tr(`보관함에서 삭제했어요 · ${s.name}`, `Deleted from the stash · ${s.name}`),
      'success',
      { duration: OPTIMISTIC_DELETE_MS, action: { label: undoLabel(queued), onClick: undoStashDeletes } },
    );
  };

  /** 선택한 장소를 다른 보드로 통째로 옮긴다. */
  const bulkMove = async () => {
    if (!moveTarget || selected.length === 0) return;
    const target = boards.find((b) => b.id === moveTarget);
    try {
      await Promise.all(selected.map((id) => db.moveStash(id, moveTarget)));
      setStashes((prev) => prev.map((s) => (selected.includes(s.id) ? { ...s, board_id: moveTarget } : s)));
      toast.show(tr(`${selected.length}개 장소를 '${target?.name ?? '보드'}'로 옮겼어요.`, `Moved ${selected.length} places to '${target?.name ?? 'the board'}'.`), 'success');
      setSelected([]);
      setMoveTarget('');
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('장소를 옮기지 못했어요.', "Couldn't move the places."), 'error');
    }
  };

  /** 선택한 장소를 한 번에 정리한다 — 8초 지연 후 일괄 삭제, 그 사이 [실행 취소]로 한 번에 되살리기(v23.200 ③). */
  const bulkDelete = (targets?: string[]) => {
    const ids = targets ?? selected;
    if (ids.length === 0) return;
    const chosen = stashes.filter((s) => ids.includes(s.id));
    if (chosen.length === 0) {
      setSelected([]);
      return;
    }
    chosen.forEach((s) => {
      const idx = stashes.findIndex((x) => x.id === s.id);
      if (idx >= 0) removedRankRef.current.set(s.id, idx);
    });
    setStashes((prev) => prev.filter((s) => !ids.includes(s.id)));
    setSelected([]);
    const count = chosen.length;
    queueRef.current?.enqueueMany(chosen);
    toast.show(
      tr(`${count}개 장소를 보관함에서 삭제했어요`, `Deleted ${count} places from the stash`),
      'success',
      { duration: OPTIMISTIC_DELETE_MS, action: { label: tr('실행 취소', 'Undo'), onClick: undoStashDeletes } },
    );
  };

  const buildCourse = async () => {
    if (selected.length === 0 || !activeBoard) return;
    const chosen = stashes.filter((s) => selected.includes(s.id));
    setCreating(true);
    try {
      const start = nextSaturday();
      const input: CreatePlanInput = {
        title: tr(`${chosen[0]?.region ?? '찜한'} 찜한 맛집·스팟 맞춤 코스`, `Saved places course in ${chosen[0]?.region ?? 'your list'}`),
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
          // 시간은 선택 — 보관함에서 담을 때는 시간 없이 순서대로 넣고, 나중에 정할 수 있게 한다.
          time: '',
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
      toast.show(
        tr(
          '찜해둔 장소들로 코스를 완성했어요! 시간은 미정으로 넣었으니 핸들을 끌어 순서를 바꾸거나 눌러서 시간을 정해 보세요.',
          'Course built from your saved places! Times are left open — drag to reorder or tap a place to set a time.',
        ),
        'success',
      );
      navigate(`/plan/${plan.id}`);
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('코스를 만들지 못했어요.', "Couldn't build the course."), 'error');
    } finally {
      setCreating(false);
    }
  };

  /** 일정 화면에서 들어온 경우 — 고른 보관함 장소를 그 일정의 Day에 바로 담는다. */
  const addSelectedToPlan = async () => {
    if (!addToPlanId || selected.length === 0) return;
    const chosen = stashes.filter((s) => selected.includes(s.id));
    setCreating(true);
    try {
      const day = addToDay ?? 1;
      for (const s of chosen) {
        await db.addItem(addToPlanId, {
          day_index: day,
          // 시간은 미정으로 — 순서·시간은 일정 화면에서 정한다.
          time: '',
          title: s.name,
          category: s.category,
          memo: `[${s.source}] ${s.memo}`,
          cost: s.cost,
          is_custom_place: !(typeof s.lat === 'number' && typeof s.lng === 'number'),
          lat: s.lat ?? null,
          lng: s.lng ?? null,
        });
      }
      setSelected([]);
      toast.show(
        tr(
          `${chosen.length}곳을 Day ${day} 맨 뒤에 담았어요 · 시간은 일정에서 정해요.`,
          `Added ${chosen.length} place(s) to the end of Day ${day} — set times in the plan.`,
        ),
        'success',
      );
      onAddedToPlan?.(addToPlanId);
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('일정에 담지 못했어요.', "Couldn't add to the plan."), 'error');
    } finally {
      setCreating(false);
    }
  };

  /** 일정 → 보관함 '코스 퍼가기' — 고른 일정의 장소를 지금 보드에 담는다. */
  const openImport = async () => {
    setImportOpen(true);
    if (importPlans) return;
    try {
      const list = await db.listPlans();
      setImportPlans(list);
      const pairs = await Promise.all(
        list.map(async (plan) => [plan.id, (await db.listItems(plan.id).catch(() => [])).length] as const),
      );
      setImportCounts(Object.fromEntries(pairs));
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('일정을 불러오지 못했어요.', "Couldn't load your plans."), 'error');
      setImportPlans([]);
      setImportCounts({});
    }
  };

  const importPlanPlaces = async (plan: Plan) => {
    setImportingPlanId(plan.id);
    try {
      const boardId = await ensureBoardId();
      const rows = await db.listItems(plan.id);
      const have = new Set(boardStashes.map((s) => s.name.trim()));
      const regionFallback = plan.destination?.trim() || tr('기타', 'Other');
      const targets = rows.filter((item) => {
        const key = item.title?.trim();
        if (!key || have.has(key)) return false;
        have.add(key);
        return true;
      });
      // 장소가 많아도 한 번에 담아 기다림을 줄인다.
      await Promise.all(
        targets.map((item) =>
          db.addStash({
            board_id: boardId,
            region: regionFallback,
            name: item.title,
            category: item.category,
            source: '일정에서 퍼옴',
            memo: item.memo || plan.title,
            cost: item.cost || 0,
            lat: item.lat ?? null,
            lng: item.lng ?? null,
          }),
        ),
      );
      const added = targets.length;
      await load();
      setImportOpen(false);
      toast.show(
        added > 0
          ? tr(`'${plan.title}'의 장소 ${added}곳을 보관함에 담았어요.`, `Added ${added} places from '${plan.title}' to the stash.`)
          : tr('이미 보관함에 있는 장소예요.', 'Those places are already in the stash.'),
        added > 0 ? 'success' : undefined,
      );
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('장소를 담지 못했어요.', "Couldn't save the places."), 'error');
    } finally {
      setImportingPlanId(null);
    }
  };

  return (
    <div className="app-shell relative">
      <header className="safe-top sticky top-0 z-30 border-b border-[#EEF1F5]/70 bg-surface/95 px-4 pb-3 backdrop-blur-md">
        <div className="flex items-start gap-1">
          <button type="button" onClick={onBack} className="-ml-2 mt-0.5 rounded-full p-2 text-ink-soft active:bg-[#EBEEF2]" aria-label={tr('뒤로', 'Back')}>
            <ChevronLeft size={20} />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="text-[18px] font-extrabold text-ink">{tr('공동 장소 보관함', 'Shared place stash')}</h1>
            <p className="mt-0.5 text-[11px] text-ink-mute">
              {addToPlanId
                ? tr('담을 곳을 고른 뒤 ‘이 일정에 담기’로 한 번에 넣어요 · 담고 돌아오면 일정에 보여요', "Pick places, then tap ‘Add to this plan’ — they show up when you go back")
                : tr('마음에 든 맛집·릴스 장소를 함께 모아두고 코스로 조합', 'Collect places you like with friends, then build a course')}
            </p>
          </div>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setMapOpen(true)}
            className="flex items-center justify-center gap-1 rounded-xl border border-brand-200 bg-white py-2 text-[11.5px] font-bold text-brand"
            data-testid="stash-map-add"
          >
            <MapPin size={12} /> {tr('지도에서 담기', 'Add on map')}
          </button>
          <button
            type="button"
            onClick={() => { setBatchStart(false); setAddOpen(true); }}
            /* v23.193 ② — 빈 보관함에서는 아래 빈 카드의 '여러 곳 한 번에 담기'가 주 버튼이라
               여기는 보조(흰 바탕·브랜드 테두리)로 낮춰 파란 주 버튼 2개가 경합하지 않게 한다. */
            className={`flex items-center justify-center gap-1 rounded-xl py-2 text-[11.5px] font-bold ${
              !loading && filtered.length === 0 && region === '전체'
                ? 'border border-brand-200 bg-white text-brand'
                : 'bg-brand text-white'
            }`}
            data-testid="stash-add-open"
            data-variant={!loading && filtered.length === 0 && region === '전체' ? 'secondary' : 'primary'}
          >
            <Plus size={12} /> {tr('장소 담기', 'Add place')}
          </button>
          <button
            type="button"
            onClick={() => void openImport()}
            className="col-span-2 flex min-h-[36px] items-center justify-center gap-1 rounded-xl border border-brand-200 bg-white py-2 text-[11px] font-bold text-brand"
            data-testid="stash-course-import"
          >
            <Compass size={11} /> {tr('내 일정 장소 가져오기', 'Bring places from a plan')}
          </button>
        </div>

        <div className="no-scrollbar mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-1">
          {displayBoards.map((b) => (
            <button
              key={b.id}
              type="button"
              data-testid="stash-board-pill"
              onClick={() => {
                setBoardId(b.id);
                setRegion('전체');
                setSelected([]);
              }}
              className={`flex min-h-[32px] shrink-0 items-center rounded-xl border px-3 text-[11.5px] font-bold ${
                activeBoard?.id === b.id ? 'border-ink bg-ink text-white' : 'border-[#E5E8EB] bg-white text-ink-soft'
              }`}
            >
              {b.is_shared ? '👥 ' : '🔒 '}
              {b.name}
            </button>
          ))}
          <button type="button" onClick={() => setBoardOpen(true)} className="flex min-h-[32px] shrink-0 items-center rounded-xl bg-brand-50 px-3 text-[11.5px] font-bold text-brand">
            + {tr('새 보드', 'New board')}
          </button>
        </div>

        {activeBoard && (
          <div className="mt-1 flex items-center justify-between gap-2 rounded-xl bg-[#F2F4F6] px-3 py-1.5 text-[10.5px]">
            <span className="min-w-0 truncate text-ink-mute">
              <strong className="text-ink" data-testid="stash-active-board">{activeBoard.name}</strong>
              <span className="mx-1 text-ink-faint">·</span>
              {tr('멤버', 'Members')}: <strong className="text-ink" data-testid="stash-board-members">{cleanMemberNames(activeBoard.members).join(', ')}</strong>
            </span>
            <div className="flex shrink-0 items-center gap-2">
              {dataMode === 'supabase' && activeBoard.owner_id !== user.id && (
                <button
                  type="button"
                  onClick={() => setLeaveConfirm(true)}
                  className="flex items-center gap-1 font-bold text-ink-mute"
                  data-testid="stash-leave-board"
                >
                  <DoorOpen size={10} /> {tr('나가기', 'Leave')}
                </button>
              )}
              <button
                type="button"
                onClick={() => openInvite(activeBoard)}
                className="-my-1.5 flex min-h-[32px] items-center gap-1 px-1.5 py-2 font-bold text-brand"
                data-testid="stash-invite-open"
              >
                <UserPlus size={10} /> {tr('보드 초대', 'Invite')}
              </button>
            </div>
          </div>
        )}

        {/* 지역이 하나뿐이면(전체) 고를 것이 없으니 줄을 숨긴다(v23.24) */}
        {regions.length > 1 && (
          <div className="no-scrollbar mt-2 flex items-center gap-1.5 overflow-x-auto">
            {regions.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRegion(r)}
                className={`flex min-h-[32px] shrink-0 items-center rounded-full px-3 text-[11px] font-semibold ${
                  region === r ? 'bg-brand text-white' : 'bg-[#EBEEF2] text-ink-soft'
                }`}
              >
                {/* 지역 칩도 EN 에서는 영문 도시·구 이름으로(저장값 유지, v23.11) */}
                {r === '전체' ? tr('전체', 'All') : regionDisplayLabel(r)}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* v23.200 ② — 하단 '실행 취소' 토스트(88px + 높이 ~66px)가 마지막 카드 하단을 덮지 않게 스크롤 여유를 92→164px 로 늘린다(토스트 위끝 ≈154px). */}
      <main className={`flex-1 space-y-2.5 px-4 pt-3 ${selected.length > 0 ? 'pb-[calc(env(safe-area-inset-bottom,0px)+240px)]' : 'pb-[calc(env(safe-area-inset-bottom,0px)+164px)]'}`}>
        {/* v23.193 ① — 일괄 저장 결과 인라인 알림 띠(흐름 안 · 헤더 버튼·카드 교차 0). */}
        {saveNotice && (
          <div
            role="status"
            data-testid="stash-save-notice"
            data-placement="inline"
            className="flex items-center gap-2 rounded-2xl border border-[#BFE3D2] bg-[#F2F8F4] px-3.5 py-2 text-[12.5px] font-bold leading-snug text-[#0B6B4F]"
          >
            <CheckCircle2 size={15} className="shrink-0 text-[#0F8A65]" aria-hidden="true" />
            <span className="min-w-0 flex-1 break-keep">{saveNotice.text}</span>
            <button
              type="button"
              onClick={() => {
                if (saveNoticeTimer.current) window.clearTimeout(saveNoticeTimer.current);
                setSaveNotice(null);
              }}
              aria-label={tr('알림 닫기', 'Dismiss notification')}
              title={tr('알림 닫기', 'Dismiss notification')}
              data-testid="stash-save-notice-close"
              className="-mr-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[#0B6B4F]/80 active:bg-[#DDEBE3]"
            >
              <X size={13} strokeWidth={2.6} aria-hidden="true" />
            </button>
          </div>
        )}
        {activeBoard && boardStashes.length > 0 && (
          <section className="card overflow-hidden" data-testid="stash-map-card">
            <div className="flex items-center justify-between gap-2 border-b border-[#F2F4F6] px-3.5 py-2.5">
              <span className="flex min-w-0 items-center gap-1.5 text-[12px] font-extrabold text-ink">
                <MapIcon size={14} className="shrink-0 text-brand" /> {tr('보관함 지도', 'Stash map')}
                <span className="shrink-0 rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-bold text-brand">
                  {tr('핀 {n}개', '{n} pins', { n: boardPins.length })}
                </span>
              </span>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setMapOpen(true)}
                  className="flex min-h-[32px] items-center gap-0.5 rounded-lg bg-brand px-2.5 py-1 text-[10px] font-bold text-white"
                >
                  <Plus size={10} /> {tr('지도에서 추가', 'Add on map')}
                </button>
                <button type="button" onClick={() => setShowBoardMap((v) => !v)} className="-my-2 inline-flex min-h-[32px] items-center px-1.5 text-[11px] font-bold text-ink-mute">
                  {showBoardMap ? tr('접기', 'Hide') : tr('지도 열기', 'Show map')}
                </button>
              </div>
            </div>
            {showBoardMap &&
              (boardPins.length > 0 ? (
                <MapView
                  center={{ lat: boardPins[0].lat, lng: boardPins[0].lng }}
                  markers={boardPins}
                  height={210}
                  zoom={13}
                  fit="markers"
                  label={tr('보관함 장소 지도', 'Stash places map')}
                  className="rounded-none"
                  overseas={anyOverseas(boardPins)}
                />
              ) : (
                <div className="px-4 py-8 text-center" data-testid="stash-map-empty">
                  <p className="text-[12px] font-semibold text-ink">{tr('아직 지도에 찍은 장소가 없어요', 'No places on the map yet')}</p>
                  <p className="mt-0.5 text-[12px] text-ink-mute">
                    {tr('‘지도에서 첫 장소 찍기’를 누르면 지도가 열려요. 지도를 탭해 핀을 찍으면 보관함에 바로 저장돼요.', 'Tap “Drop the first pin” to open the map — tap the map to save a place right here.')}
                  </p>
                  <button
                    type="button"
                    onClick={() => setMapOpen(true)}
                    className="mt-2.5 inline-flex items-center gap-1 rounded-xl border border-brand-200 bg-brand-50 px-3 py-2 text-[12px] font-bold text-brand"
                  >
                    <MapPin size={12} /> {tr('지도에서 첫 장소 찍기', 'Drop the first pin')}
                  </button>
                </div>
              ))}
          </section>
        )}

        {selected.length > 0 ? (
          /* 고른 장소가 있으면 선택 바를 하단 탭바 위에 고정한다 — 목록 끝까지 스크롤해야
             '이 일정에 담기'를 찾던 동선을 없앤다(v23.36). */
          <div className="fixed inset-x-4 bottom-[calc(env(safe-area-inset-bottom,0px)+80px)] z-30 space-y-2 rounded-2xl border border-brand-200 bg-brand-50 p-3 shadow-float">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="text-[12px] font-bold text-brand">{tr('{n}개 장소 선택됨', '{n} places selected', { n: selected.length })}</span>
              <div className="flex items-center gap-1.5">
                {addToPlanId && (
                  <button
                    type="button"
                    disabled={creating}
                    onClick={() => void addSelectedToPlan()}
                    className="min-h-[34px] rounded-xl bg-brand px-3 py-2 text-[11.5px] font-bold text-white disabled:opacity-50"
                    data-testid="stash-add-to-plan"
                  >
                    {creating ? tr('담는 중…', 'Adding…') : tr('이 일정에 담기 →', 'Add to this plan →')}
                  </button>
                )}
                <button
                  type="button"
                  disabled={creating}
                  onClick={buildCourse}
                  className={`min-h-[34px] rounded-xl px-3 py-2 text-[11.5px] font-bold disabled:opacity-50 ${
                    addToPlanId ? 'bg-white text-brand ring-1 ring-brand/30' : 'bg-brand text-white'
                  }`}
                >
                  {creating ? tr('만드는 중…', 'Building…') : tr('선택한 곳으로 코스 만들기 →', 'Build a course →')}
                </button>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {displayBoards.length > 1 && (
                <>
                  <select
                    className="input flex-1 min-h-[34px] py-2 text-[11.5px]"
                    value={moveTarget}
                    onChange={(e) => setMoveTarget(e.target.value)}
                    aria-label={tr('옮길 보드', 'Target board')}
                    data-testid="stash-move-target"
                  >
                    <option value="">{tr('옮길 보드 선택', 'Choose a board')}</option>
                    {displayBoards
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
                    className="shrink-0 min-h-[34px] rounded-lg bg-white px-2.5 py-2 text-[11.5px] font-bold text-brand disabled:opacity-40"
                    data-testid="stash-bulk-move"
                  >
                    {tr('옮기기', 'Move')}
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => void bulkDelete()}
                className="shrink-0 min-h-[34px] rounded-lg bg-[#FFF1F2] px-2.5 py-2 text-[11.5px] font-bold text-[#B92F2F]"
                data-testid="stash-bulk-delete"
              >
                {tr('선택 삭제', 'Delete selected')}
              </button>
            </div>
          </div>
        ) : filtered.length > 0 ? (
          <p className="px-1 text-[10.5px] text-ink-mute">
            {tr('함께 찜한 장소에 ♥ 좋아요를 누르거나 체크해서 바로 일정으로 만드세요.', 'Like ♥ a saved place or tick a few to turn them into a plan.')}
          </p>
        ) : null}

        {loading && [0, 1].map((i) => <div key={i} className="h-24 animate-pulse rounded-2xl bg-white" />)}

        {!loading && filtered.length === 0 && (
          <div className="rounded-2xl border border-dashed border-[#DDE3EA] bg-white/70 px-5 py-10 text-center" data-testid="stash-empty" data-empty-scope={region === '전체' ? 'board' : 'region'}>
            <span className="text-[28px]">{region === '전체' ? '📌' : '🔎'}</span>
            <p className="mt-2 text-[13px] font-bold text-ink">
              {region === '전체'
                ? tr('아직 담은 장소가 없어요', 'No places saved yet')
                : tr(`‘${regionDisplayLabel(region)}’에 담은 장소가 없어요`, `No places in “${regionDisplayLabel(region)}”`)}
            </p>
            <p className="mt-1 text-[12px] leading-relaxed text-ink-mute">
              {region === '전체'
                ? tr('목록을 붙여넣어 한 번에 담거나, 친구를 초대해 함께 모아 보세요.', 'Paste a list to add many at once, or invite friends to collect together.')
                : tr('다른 지역을 고르거나 전체 장소를 보세요.', 'Pick another region or view all places.')}
            </p>
            {region !== '전체' && (
              <button
                type="button"
                onClick={() => setRegion('전체')}
                className="mt-2.5 inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-brand-200 bg-brand-50 px-3 py-2 text-[12px] font-bold text-brand"
                data-testid="stash-empty-all"
              >
                {tr('전체 장소 보기', 'View all places')}
              </button>
            )}
            {/* v23.187 ① — 공동보관함 콜드스타트: 빈 화면에서 바로 다음 행동 둘(목록 붙여넣어 한 번에 담기 · 친구와 함께 담기 초대). */}
            {region === '전체' && (
              <div className="mt-3 flex flex-col gap-1.5" data-testid="stash-empty-actions">
                <button
                  type="button"
                  onClick={() => {
                    setBatchStart(true);
                    setAddOpen(true);
                  }}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-brand px-3 py-2 text-[12px] font-bold text-white shadow-[0_2px_8px_rgba(49,134,255,0.20)] active:bg-brand-600"
                  data-testid="stash-empty-batch"
                >
                  <Plus size={12} /> {tr('여러 곳 한 번에 붙여넣어 담기', 'Paste a list — add many at once')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (activeBoard) openInvite(activeBoard);
                    else setBoardOpen(true);
                  }}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-brand-200 bg-white px-3 py-2 text-[12px] font-bold text-brand active:bg-brand-50"
                  data-testid="stash-empty-invite"
                >
                  <UserPlus size={12} />{' '}
                  {activeBoard
                    ? tr('친구와 함께 담기 — 초대 링크 보내기', 'Collect together — send an invite link')
                    : tr('친구와 함께 담기 — 공동 보드 만들기', 'Collect together — create a shared board')}
                </button>
              </div>
            )}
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
                  // 터치 타깃 36×36 — 체크박스(20×20)는 그대로 두고 누를 수 있는 면적만 넓혔다(v23.22).
                  className="-ml-1.5 -mt-1.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl active:bg-[#F2F4F6]"
                  aria-label={tr(`${s.name} 선택`, `Select ${s.name}`)}
                  aria-pressed={checked}
                  data-testid="stash-select"
                >
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-md border text-[11px] font-bold ${
                      checked ? 'border-brand bg-brand text-white' : 'border-[#D5DCE4] bg-white'
                    }`}
                  >
                    {checked ? '✓' : ''}
                  </span>
                </button>
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex flex-wrap items-center gap-1.5">
                    <span className="rounded bg-ink px-1.5 py-0.5 text-[9.5px] font-bold text-white">{regionDisplayLabel(s.region)}</span>
                    <span className={`chip ${meta.badge} text-[10px]`}>{categoryLabel(s.category)}</span>
                    {typeof s.lat === 'number' && (
                      <span className="chip bg-brand-50 text-[9.5px] font-bold text-brand">
                        <MapPin size={9} /> {tr('지도 위치', 'On map')}
                      </span>
                    )}
                    <span className="truncate text-[9.5px] text-ink-faint">
                      {tr('{who}님이 담음', 'added by {who}', { who: s.added_by === '나' ? tr('나', 'me') : s.added_by })} ·{' '}
                      {tr(s.source, STASH_SOURCE_EN[s.source] ?? s.source)}
                    </span>
                    <button
                      type="button"
                      onClick={() => deleteStashWithUndo(s)}
                      // 아이콘은 13px 그대로, 누를 수 있는 면적만 32×32로 넓힌다(v23.22).
                      className="-my-1 ml-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-faint active:bg-[#FFF1F2] active:text-[#B92F2F]"
                      aria-label={tr(`${s.name} 삭제`, `Delete ${s.name}`)}
                      data-testid="stash-delete"
                    >
                      <X size={15} />
                    </button>
                  </div>
                  <h3 className="text-[13.5px] font-bold text-ink">{s.name}</h3>
                  {s.memo && s.memo !== '보관함에 저장됨' && s.memo !== 'Saved to the stash' && (
                    <p className="mt-0.5 text-[11.5px] text-ink-mute">{s.memo}</p>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      const likes = await db.likeStash(s.id);
                      setStashes((prev) => prev.map((x) => (x.id === s.id ? { ...x, likes } : x)));
                    }}
                    className="mt-2 inline-flex min-h-[32px] items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-[10.5px] font-semibold text-rose-500"
                  >
                    <Heart size={10} /> {tr('같이 가고 싶어요 {n}', 'Want to go {n}', { n: s.likes })}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </main>

      <BottomNav active="stash" />

      <Sheet
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={tr('내 일정 장소 가져오기', 'Bring places from a plan')}
        subtitle={tr('내 일정에 담긴 장소를 지금 보관함으로 가져와요.', 'Bring the places from one of your plans into this stash.')}
      >
        <div className="space-y-2 pb-3" data-testid="stash-import-sheet">
          {importPlans === null && <div className="h-16 animate-pulse rounded-2xl bg-[#F2F4F6]" />}
          {importPlans !== null && importPlans.length === 0 && (
            <p className="rounded-2xl bg-[#F7F8FA] px-4 py-6 text-center text-[12px] text-ink-mute">
              {tr('아직 일정이 없어요. 일정을 먼저 만들어 보세요.', 'No plans yet. Create one first.')}
            </p>
          )}
          {(importPlans ?? []).map((plan) => {
            const count = importCounts?.[plan.id];
            const empty = count === 0;
            return (
            <button
              key={plan.id}
              type="button"
              disabled={importingPlanId !== null || empty || count === undefined}
              onClick={() => void importPlanPlaces(plan)}
              className="flex w-full items-center gap-2.5 rounded-2xl border border-[#EEF1F5] bg-white p-3 text-left active:bg-[#F7F8FA] disabled:opacity-60"
              data-testid="stash-import-plan"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#EEF5FF] to-[#F4F0FF] text-[20px]">{plan.emoji}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-bold text-ink">{plan.title}</span>
                <span className="mt-0.5 block truncate text-[10.5px] text-ink-mute">
                  {planDateLine(plan)}
                  {count !== undefined && (
                    <span className={empty ? 'ml-1 text-ink-faint' : 'ml-1 text-brand'}>
                      · {tr(`장소 ${count}곳`, `${count} places`)}
                    </span>
                  )}
                </span>
              </span>
              <span className={`shrink-0 text-[10.5px] font-bold ${empty ? 'text-ink-faint' : 'text-brand'}`}>
                {importingPlanId === plan.id
                  ? tr('담는 중…', 'Adding…')
                  : empty
                    ? tr('장소 없음', 'No places')
                    : tr('장소 담기', 'Add places')}
              </span>
            </button>
            );
          })}
          <p className="px-1 text-[10.5px] leading-relaxed text-ink-faint">
            {tr('일정 화면의 ‘보관함에서 담기’로 후보 장소를 바로 꺼내 쓸 수 있어요.', 'Use “Add from stash” on a plan to pull saved places straight in.')}
          </p>
        </div>
      </Sheet>

      <MapPickerSheet
        open={mapOpen}
        mode="stash"
        boardId={activeBoard?.id ?? ''}
        ensureBoardId={ensureBoardId}
        existingMarkers={boardPins}
        onClose={() => setMapOpen(false)}
        onSaved={async () => {
          await load();
          setShowBoardMap(true);
        }}
      />

      <StashAddSheet
        open={addOpen}
        onClose={() => {
          setAddOpen(false);
          setBatchStart(false);
          /* 시트를 닫는 순간이 인라인 알림을 볼 시점 — 저장 결과가 있으면 그때부터 3.6초 다시 보여 준다. */
          if (batchNoticeRef.current) {
            const text = batchNoticeRef.current;
            batchNoticeRef.current = null;
            showSaveNotice(text);
          }
        }}
        startBatch={batchStart}
        boardId={activeBoard?.id ?? ''}
        ensureBoardId={ensureBoardId}
        existing={boardStashes}
        hint={stashHint}
        onBatchSaved={(text) => {
          batchNoticeRef.current = text;
          showSaveNotice(text);
        }}
        onAdded={async () => {
          await load();
        }}
      />
      <NewBoardSheet
        open={boardOpen}
        onClose={() => setBoardOpen(false)}
        myName={user.name}
        onSaved={async (board) => {
          setBoards((prev) => [...prev, board]);
          setBoardId(board.id);
          setBoardOpen(false);
          setRegion('전체');
          toast.show(tr(`'${board.name}' 보드를 만들었어요.`, `Created the '${board.name}' board.`), 'success');
          // 만든 직후 바로 초대 링크를 보낼 수 있게 열어 준다(예전에는 링크가 어디 있는지도 몰랐다).
          setInviteBoard(board);
        }}
      />

      <InviteBoardSheet board={inviteBoard} onClose={() => setInviteBoard(null)} />

      {/* 초대 링크로 들어온 사람 — 미리보기 후 수락 */}
      <Sheet
        open={Boolean(invitePreview) || Boolean(inviteError) || (inviteLoading && Boolean(inviteSlug))}
        onClose={() => setInvitePreview(null)}
        title={invitePreview ? tr(`${invitePreview.owner_name ?? '친구'}님의 보관함에 초대받았어요`, `You're invited to ${invitePreview.owner_name ?? 'a friend'}'s stash`) : tr('공동보관함 초대', 'Stash invite')}
        subtitle={invitePreview ? tr('수락하면 함께 장소를 담고 코스를 만들 수 있어요.', 'Accept to save places and build courses together.') : undefined}
        footer={
          invitePreview ? (
            boards.some((b) => b.id === invitePreview.id) ? (
              <button
                type="button"
                className="btn-primary"
                data-testid="stash-invite-open-board"
                onClick={() => {
                  setBoardId(invitePreview.id);
                  setInvitePreview(null);
                  navigate('/stash', { replace: true });
                }}
              >
                {tr('보관함 열기', 'Open the stash')}
              </button>
            ) : (
              <div className="flex gap-2">
                <button type="button" className="btn-ghost flex-1" data-testid="stash-invite-later" onClick={() => setInvitePreview(null)}>
                  {tr('나중에', 'Later')}
                </button>
                <button
                  type="button"
                  className="btn-primary flex-1"
                  disabled={joining}
                  data-testid="stash-invite-accept"
                  onClick={() => void acceptInvite()}
                >
                  {joining ? tr('참여 중…', 'Joining…') : tr('초대 수락하고 함께 담기', 'Accept & join')}
                </button>
              </div>
            )
          ) : undefined
        }
      >
        <div className="space-y-3 pb-3" data-testid="stash-invite-sheet">
          {inviteLoading && <div className="h-16 animate-pulse rounded-2xl bg-[#F2F4F6]" />}
          {inviteError && (
            <div className="rounded-2xl border border-[#F5D3D3] bg-[#FFF5F5] p-4 text-center" data-testid="stash-invite-error">
              <span className="text-[26px]">🔗</span>
              <p className="mt-1 text-[12.5px] font-bold text-[#B23B3B]">{inviteError}</p>
              <p className="mt-1 text-[11px] leading-relaxed text-[#8A5555]">
                {tr('링크가 일부 잘렸거나 보드가 삭제됐을 수 있어요.', 'The link may be truncated, or the board was deleted.')}
              </p>
            </div>
          )}
          {invitePreview && (
            <>
              <div className="rounded-2xl border border-brand-200 bg-brand-50/60 p-3.5">
                <p className="text-[14px] font-extrabold text-ink" data-testid="stash-invite-board-name">{invitePreview.name}</p>
                <p className="mt-1 text-[11.5px] text-ink-soft">
                  {tr('함께 담은 장소 {n}곳', '{n} places saved', { n: invitePreview.item_count ?? 0 })}
                  <span className="mx-1 text-ink-faint">·</span>
                  {tr('멤버', 'Members')}: {invitePreview.members.length > 0 ? cleanMemberNames(invitePreview.members).join(', ') : tr('나 혼자', 'just me')}
                </p>
              </div>
              <p className="px-1 text-[11px] leading-relaxed text-ink-mute">
                {tr(
                  '수락하면 이 보관함이 내 보관함 목록에 추가되고, 서로 담은 장소가 바로 보여요.',
                  'Once you accept, this stash appears in your list and you see each other\'s places right away.',
                )}
              </p>
            </>
          )}
        </div>
      </Sheet>

      <Modal open={leaveConfirm} onClose={() => setLeaveConfirm(false)} label={tr('보관함에서 나가기', 'Leave the stash board')}>
        <h2 className="text-[17px] font-bold text-ink">{tr('이 보관함에서 나갈까요?', 'Leave this stash board?')}</h2>
        <p className="mt-1 text-[12px] leading-relaxed text-ink-mute">
          {tr('담긴 장소는 보드에 그대로 남고, 내 목록에서만 사라져요.', 'Saved places stay on the board; it just disappears from your list.')}
        </p>
        <div className="mt-4 flex gap-2">
          <button type="button" className="btn-ghost flex-1" onClick={() => setLeaveConfirm(false)}>
            {tr('취소', 'Cancel')}
          </button>
          <button type="button" className="flex-1 rounded-xl bg-[#B92F2F] py-3 text-[13.5px] font-bold text-white" onClick={() => void leaveBoard()} data-testid="stash-leave-confirm">
            {tr('나가기', 'Leave')}
          </button>
        </div>
      </Modal>
    </div>
  );
}

function InviteBoardSheet({ board, onClose }: { board: StashBoard | null; onClose: () => void }) {
  const tr = useTranslate();
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const link = board ? stashInviteUrl(board.invite_slug) : '';

  useEffect(() => {
    setCopied(false);
  }, [board?.id]);

  const copy = async () => {
    const ok = await copyText(link);
    setCopied(ok);
    toast.show(
      ok
        ? tr('초대 링크를 복사했어요. 카톡·문자로 붙여넣어 보내세요!', 'Invite link copied — paste it into your chat app!')
        : tr('복사에 실패했어요. 링크를 길게 눌러 직접 복사해 주세요.', "Couldn't copy. Press and hold the link to copy it."),
      ok ? 'success' : 'error',
    );
  };

  const share = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: board?.name ?? tr('공동보관함 초대', 'Stash invite'),
          text: tr(`'${board?.name ?? '공동보관함'}'에 함께 장소를 담아요!`, `Let's save places in '${board?.name ?? 'our stash'}' together!`),
          url: link,
        });
        return;
      } catch {
        // 사용자가 공유 창을 닫은 경우에는 복사로 대신한다.
      }
    }
    await copy();
  };

  return (
    <Sheet
      open={Boolean(board)}
      onClose={onClose}
      title={tr('보드 초대 링크', 'Board invite link')}
      subtitle={tr('링크를 받은 사람은 로그인 후 바로 이 보관함에 참여할 수 있어요.', 'Anyone with this link can join the stash after signing in.')}
      footer={
        <div className="flex gap-2">
          <button type="button" className="btn-ghost flex-1" onClick={() => void copy()} data-testid="stash-invite-copy">
            <Copy size={15} /> {copied ? tr('복사됨', 'Copied') : tr('링크 복사', 'Copy link')}
          </button>
          <button type="button" className="btn-primary flex-1" onClick={() => void share()} data-testid="stash-invite-share">
            <Share2 size={15} /> {tr('공유하기', 'Share')}
          </button>
        </div>
      }
    >
      <div className="space-y-3 pb-3">
        <div className="rounded-2xl border border-brand-200 bg-brand-50/60 p-3.5">
          <p className="text-[13px] font-extrabold text-ink">{board?.name}</p>
          <p className="mt-0.5 text-[11px] text-ink-soft">
            {tr('멤버', 'Members')}: {board?.members?.length ? cleanMemberNames(board.members).join(', ') : tr('나', 'me')}
          </p>
          <p className="mt-2 break-all rounded-xl bg-white px-2.5 py-2 text-[10.5px] leading-relaxed text-ink-soft" data-testid="stash-invite-link">
            {link}
          </p>
        </div>
        <p className="flex items-start gap-1.5 px-1 text-[11px] leading-relaxed text-ink-mute">
          <Link2 size={13} className="mt-0.5 shrink-0 text-brand" />
          {tr(
            '링크를 받은 사람이 열어 수락하면 이 보관함이 그 사람 목록에 추가되고, 서로 담은 장소가 실시간으로 보여요.',
            'When they open the link and accept, the stash is added to their list and both of you see new places live.',
          )}
        </p>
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
  myName: string;
  onSaved: (board: StashBoard) => void;
}) {
  const tr = useTranslate();
  const toast = useToast();
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const submitLock = useSubmitLock();

  useEffect(() => {
    if (!open) return;
    setName('');
  }, [open]);

  const submit = async () => {
    if (!submitLock.tryEnter()) return;
    if (!name.trim()) {
      toast.show(tr('보드 이름을 입력해 주세요.', 'Enter a board name.'), 'error');
      submitLock.release();
      return;
    }
    setSaving(true);
    try {
      const board = await db.createBoard({
        name: name.trim(),
        // 멤버는 초대 링크로 들어온 사람이 수락할 때 채워진다(이름을 직접 입력하면 계정 없는 유령 멤버가 생기던 문제를 덮었다).
        // v23.193 ② — 서버(createBoard)가 내 이름을 먼저 넣으므로 '나'까지 넘겨 [게스트, 나] 중복이 되지 않게 비운다.
        members: [],
      });
      onSaved(board);
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('보드를 만들지 못했어요.', "Couldn't create the board."), 'error');
    } finally {
      setSaving(false);
      submitLock.release();
    }
  };

  return (
    <Modal open={open} onClose={onClose} label={tr('새 공동 보드', 'New shared board')}>
      <h2 className="text-[17px] font-bold text-ink">{tr('새 공동 던져두기 보드', 'New shared board')}</h2>
      <p className="mt-1 text-[12px] leading-relaxed text-ink-mute">
        {tr('보드를 만든 뒤 초대 링크를 보내면 함께 담을 수 있어요.', 'Create the board, then send the invite link to save places together.')}
      </p>
      <input
        className="input mt-3"
        placeholder={tr('보드 이름 (예: 제주 우정여행 보드)', 'Board name (e.g. Jeju trip)')}
        value={name}
        onChange={(e) => setName(e.target.value)}
        aria-label={tr('보드 이름', 'Board name')}
        data-testid="stash-board-name"
      />
      <div className="mt-4 flex gap-2">
        <button type="button" className="btn-ghost flex-1" onClick={onClose}>
          {tr('취소', 'Cancel')}
        </button>
        <button type="button" className="btn-primary flex-1" disabled={saving} onClick={submit} data-testid="stash-board-create">
          {saving ? tr('만드는 중…', 'Creating…') : tr('만들기', 'Create')}
        </button>
      </div>
    </Modal>
  );
}

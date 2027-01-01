import { useEffect, useMemo, useRef, useState } from 'react';
import { BookmarkPlus, Check, ChevronDown, ChevronUp, Link2, Loader2, MapPin, Plus, Search, X } from 'lucide-react';
import { Sheet } from '../ui/Sheet';
import { useToast } from '../ui/Toast';
import { db } from '../../services/db';
import { localizePlace, searchPlaces } from '../../data/places';
import { isSamePlace, searchKakaoContextual, type KakaoResult } from '../../lib/geocode';
import { parseStashBatch } from '../../lib/stashBatch';
import { resolveBatchPlace, type ResolvedBatchPlace } from '../../lib/batchPlaceResolve';
import { searchOverseasPlaces, type OverseasHit } from '../../lib/overseasSearch';
import { guessCategory } from '../../lib/placeCategory';
import { regionFromAddress } from '../../lib/region';
import { isKoreaPoint } from '../../lib/mapScope';
import { categoryLabel, useLang, useTranslate } from '../../lib/i18n';
import { CATEGORY_META, CATEGORY_ORDER, type ItemCategory, type StashItem } from '../../types';
import { stashKeyOf } from '../map/MapPickerSheet';
import { PlaceDetailSheet } from '../place/PlaceDetailSheet';
import { useSubmitLock } from '../../hooks/useSubmitLock';

type QuickRow = {
  key: string;
  name: string;
  address: string;
  category: ItemCategory;
  lat?: number;
  lng?: number;
  source: '추천' | '카카오' | 'Photon' | 'OSM' | 'Wikidata';
};

const isUrl = (value: string) => /^https?:\/\//i.test(value.trim());

/**
 * 보관함에 장소를 담는 시트 (v21.5).
 *
 * - 검색 결과 카드를 누르면 **바로 담기지 않고** 장소 설명 시트가 열린다(사진·카테고리·주소·좌표·지도 앱).
 *   담기는 카드 오른쪽 **`+ 담기` 버튼** 또는 설명 시트의 **`이 장소 담기`** 로만 한다.
 * - 이미 담은 곳은 `담김 ✓` 로 바뀌고, 시트는 열린 채로 다음 장소를 이어서 담는다.
 * - '이름만으로 바로 담기'로 지도에 없는 곳도 한 번에, 지역·카테고리·메모는 '더 적기'를 펼쳤을 때만.
 */
export function StashAddSheet({
  open,
  onClose,
  boardId,
  ensureBoardId,
  existing,
  onAdded,
  onBatchSaved,
  hint,
  startBatch = false,
}: {
  open: boolean;
  onClose: () => void;
  boardId: string;
  ensureBoardId?: () => Promise<string>;
  existing: StashItem[];
  /** 저장 직후 목록을 새로 읽는다(시트는 닫지 않는다). */
  onAdded: () => Promise<void> | void;
  /**
   * v23.192 ① — 일괄 저장 결과 알림. 부모 화면의 **인라인 알림 띠**로 넘긴다(예전에는 상단 토스트가
   * 헤더의 [내 일정 장소 가져오기] 버튼을 덮었다). 없으면 기존처럼 토스트로 띄운다.
   */
  onBatchSaved?: (text: string) => void;
  /** 이 보드의 여행지 — '오사카 맛집' 보드에서 '이치란 라멘'을 찾으면 창원 지점만 나오던 문제를 막는다. */
  hint?: { label: string; lat: number; lng: number } | null;
  /** v23.187 ① — 빈 보관함의 '여러 곳 한 번에 붙여넣어 담기'로 열면 목록 붙여넣기 칸을 펼친 채로 연다. */
  startBatch?: boolean;
}) {
  const tr = useTranslate();
  const lang = useLang();
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [remote, setRemote] = useState<QuickRow[]>([]);
  const [searching, setSearching] = useState(false);
  const [busyKey, setBusyKey] = useState('');
  const [addedCount, setAddedCount] = useState(0);
  /** 이번 시트에서 담은 곳 — 목록이 새로고침되기 전에도 '담김 ✓'로 바로 보여 준다. */
  const [addedKeys, setAddedKeys] = useState<string[]>([]);
  /** 지역·카테고리·메모까지 적는 선택 입력 */
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [formName, setFormName] = useState('');
  const [formRegion, setFormRegion] = useState('');
  const [formCategory, setFormCategory] = useState<ItemCategory>('food');
  const [formMemo, setFormMemo] = useState('');
  const [formCost, setFormCost] = useState('');
  const [saving, setSaving] = useState(false);
  const [linkBusy, setLinkBusy] = useState(false);
  /** 장소명을 눌렀을 때 여는 장소 설명 시트 — 이 시트 안에서 담지는 않는다. */
  const [detailRow, setDetailRow] = useState<QuickRow | null>(null);
  /** v23.187 ① — 여러 곳 한 번에 붙여넣기(줄 단위 목록·링크) */
  const [batchOpen, setBatchOpen] = useState(false);
  const [batchText, setBatchText] = useState('');
  const [batchBusy, setBatchBusy] = useState(false);
  /** v23.192 ① — 이번에 담은 이름 줄 중 위치를 못 찾아 '기타'·핀 없이 담은 수 (정직한 보조 안내) */
  const [batchMissed, setBatchMissed] = useState(0);
  const searchRef = useRef<HTMLInputElement | null>(null);
  /** 연타로 같은 장소가 두 번 담기지 않게 — 키별로 요청이 끝날 때까지 잠근다. */
  const savingKeys = useRef(new Set<string>());
  const formLock = useSubmitLock();

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setRemote([]);
    setSearching(false);
    setBusyKey('');
    setAddedCount(0);
    setAddedKeys([]);
    setDetailsOpen(false);
    setFormName('');
    setFormRegion('');
    setFormCategory('food');
    setFormMemo('');
    setFormCost('');
    setSaving(false);
    setLinkBusy(false);
    setDetailRow(null);
    setBatchOpen(Boolean(startBatch));
    setBatchText('');
    setBatchBusy(false);
    setBatchMissed(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // 이 보드에 이미 담긴 곳 — 검색 결과에 '담김 ✓'로 보여 준다.
  const savedKeys = useMemo(
    () => new Set([...existing.map((item) => stashKeyOf(item.name, item.lat, item.lng)), ...addedKeys]),
    [existing, addedKeys],
  );

  const localRows: QuickRow[] = useMemo(
    () =>
      searchPlaces(query, 5).map((raw) => {
        // 추천 목록도 화면 언어에 맞춰 영문 이름·주소로(v23.11).
        const place = localizePlace(raw);
        return {
          key: `local:${place.id}`,
          name: place.name,
          address: place.address,
          category: place.category,
          lat: place.lat,
          lng: place.lng,
          source: '추천' as const,
        };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [query, lang],
  );

  /**
   * 검색어가 바뀌면 카카오(국내) → 해외 소스(Photon·OSM·Wikidata) 순으로 찾는다.
   * 카카오가 0건이면 '서대문구 나오스시'처럼 지역명이 붙은 질의에서 지역명을 떼어 한 번 더 찾는다
   * (`searchKakaoRelaxed`) — 같은 상호의 다른 지역 장소도 함께 보여 준다.
   */
  useEffect(() => {
    const q = query.trim();
    if (!open || q.length < 2 || isUrl(q)) {
      setRemote([]);
      setSearching(false);
      return;
    }
    let alive = true;
    const timer = window.setTimeout(() => {
      setSearching(true);
      void (async () => {
        let rows: QuickRow[] = [];
        try {
          const kakao = await searchKakaoContextual(q, { center: hint ? { lat: hint.lat, lng: hint.lng } : null });
          if (kakao.length > 0) rows = kakao.map((row: KakaoResult) => toRow(row, '카카오'));
        } catch {
          rows = [];
        }
        // 여행지 힌트가 있는 보드(예: '오사카 맛집')는 국내 결과가 있어도 해외 결과를 **함께** 찾는다.
        // 예전에는 카카오가 1건이라도 주면 해외를 건너뛰어, '이치란 라멘'이 창원 지점 하나로 끝났다.
        if (hint) {
          try {
            const found = await searchOverseasPlaces({ query: q, center: { lat: hint.lat, lng: hint.lng }, destination: hint.label });
            rows = [
              ...rows,
              ...found.map((row: OverseasHit) =>
                toRow(row, row.source === 'osm' ? 'OSM' : row.source === 'wikidata' ? 'Wikidata' : row.source === 'curated' ? '추천' : 'Photon'),
              ),
            ];
          } catch {
            /* 해외 소스가 죽어도 국내 결과는 보여 준다 */
          }
        } else if (rows.length === 0) {
          try {
            const found = await searchOverseasPlaces({ query: q });
            rows = found.map((row: OverseasHit) =>
              toRow(row, row.source === 'osm' ? 'OSM' : row.source === 'wikidata' ? 'Wikidata' : row.source === 'curated' ? '추천' : 'Photon'),
            );
          } catch {
            rows = [];
          }
        }
        if (!alive) return;
        setRemote(rows.slice(0, 6));
        setSearching(false);
      })();
    }, 450);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [query, open]);

  /**
   * 화면에 보여 줄 결과 — 추천(내장) + 지도 검색을 합친다.
   *
   * 중복은 **같은 이름이 아니라 같은 자리(좌표 150m 이내)** 일 때만 지운다.
   * 예전에는 이름만 같으면 지워서, 부산 해운대 '나오스시'가 먼저 나오면 서울 서대문 '나오스시'가
   * 검색 결과에서 통째로 사라졌다.
   */
  const rows: QuickRow[] = useMemo(() => {
    const merged: QuickRow[] = [...localRows];
    // 검색어에 들어 있는 지역명(구·동·역)이 주소에 있는 결과를 먼저 — '서대문구 스시' 같은 복합 질의용.
    const tokens = query
      .trim()
      .split(/\s+/)
      .filter((token) => token.length >= 2 && /[가-힣]/.test(token));
    const regionScore = (row: QuickRow) => (tokens.some((token) => row.address.includes(token)) ? 1 : 0);
    // 여행지 힌트(오사카 등)가 있으면 그 근처 결과를 먼저 — 창원 이치란보다 오사카 이치란이 위로.
    const nearHint = (row: QuickRow) => {
      if (!hint || row.lat == null || row.lng == null) return 0;
      const dy = (row.lat - hint.lat) * 111;
      const dx = (row.lng - hint.lng) * 88;
      return Math.sqrt(dx * dx + dy * dy) <= 60 ? 1 : 0;
    };
    // 검색어의 이름이 결과 이름에 들어 있으면 먼저 — '이치란 라멘'에서 'Ramen Kiou'보다 '이치란'이 위.
    const nameHit = (row: QuickRow) => {
      const name = row.name.replace(/\s+/g, '').toLowerCase();
      return tokens.some((token) => name.includes(token.toLowerCase())) ? 1 : 0;
    };
    const rank = (row: QuickRow) => (nameHit(row) && nearHint(row) ? 3 : nearHint(row) ? 2 : nameHit(row) ? 1 : 0);
    // 여행지 힌트가 있는데 150km 넘게 떨어진 결과(예: 오사카 보드의 창원 라멘집)는 목록에서 뺀다.
    const inScope = (row: QuickRow) => {
      if (!hint || row.lat == null || row.lng == null) return true;
      const dy = (row.lat - hint.lat) * 111;
      const dx = (row.lng - hint.lng) * 88;
      return Math.sqrt(dx * dx + dy * dy) <= 150;
    };
    const ordered = [...remote]
      .filter(inScope)
      .sort((a, b) => rank(b) - rank(a) || regionScore(b) - regionScore(a));
    for (const row of ordered) {
      const dup = merged.some((kept) => isSamePlace(kept, row));
      if (!dup) merged.push(row);
    }
    return merged.slice(0, 8);
  }, [localRows, remote, query, hint]);

  const addedNames = useMemo(() => existing.slice(0, 3).map((item) => item.name), [existing]);

  /**
   * v23.187 ① — 공동보관함 콜드스타트: 카톡·메모의 장소 목록을 통째로 붙여넣어 한 번에 담는다.
   * 한 줄에 한 곳(이름 또는 지도 링크) · 이미 담긴 이름은 빼고 센다(parseStashBatch).
   */
  const batch = useMemo(
    () => parseStashBatch(batchText, { existing: existing.map((item) => item.name) }),
    [batchText, existing],
  );

  /**
   * 붙여넣은 목록을 한 번에 저장한다.
   *  - 링크 줄: 기존 parseMapLink 로 읽어 이름·좌표를 채운다.
   *  - 이름 줄(v23.192 ①): resolveBatchPlace 로 지역·좌표를 찾아 채운다(무료 검색 데이터).
   *    못 찾은 줄은 '기타'·핀 없이 담고, 그 수를 정직하게 알린다(예전에는 전부 '기타'·핀 0개인데
   *    '자동으로 채워요'라고 안내해 모순이었다).
   */
  const saveBatch = async () => {
    if (batchBusy || batch.addable === 0) return;
    setBatchBusy(true);
    setBatchMissed(0);
    try {
      const board = await targetBoard();
      const nameItems = batch.items.filter((i) => i.state === 'new');
      /** 이름 줄 자동 보완 — 전체 34초 예산 · 동시 4개(v23.192 ③: 20줄 대량·번역 지연 대비 · 같은 이름은 세션 캐시로 즉시). */
      const resolved = new Array<ResolvedBatchPlace | null>(nameItems.length).fill(null);
      if (nameItems.length > 0) {
        const deadline = Date.now() + 34000;
        let cursor = 0;
        const worker = async () => {
          while (cursor < nameItems.length) {
            const idx = cursor++;
            const remain = deadline - Date.now();
            if (remain < 400) continue;
            try {
              resolved[idx] = await resolveBatchPlace(nameItems[idx].name, hint ?? null, {
                timeoutMs: Math.min(26000, remain),
                lang: lang === 'en' ? 'en' : 'ko',
              });
            } catch {
              resolved[idx] = null;
            }
          }
        };
        await Promise.all(Array.from({ length: Math.min(4, nameItems.length) }, () => worker()));
      }
      let saved = 0;
      let missed = 0;
      let nameIdx = 0;
      for (const item of batch.items) {
        if (item.state === 'existing') continue;
        try {
          if (item.state === 'link' && item.url) {
            const info = await db.parseMapLink(item.url);
            const name = (info.name || '').trim();
            const address = (info.address || '').trim();
            if (!name && !address) continue;
            await db.addStash({
              board_id: board,
              name: name || tr('링크에서 담은 장소', 'Saved from a link'),
              region: regionFromAddress(address),
              category: guessCategory(name) ?? 'food',
              source: '링크 자동추출',
              memo: '',
              cost: 0,
              lat: typeof info.lat === 'number' ? info.lat : null,
              lng: typeof info.lng === 'number' ? info.lng : null,
            });
            saved += 1;
          } else {
            const hit = resolved[nameIdx++] ?? null;
            if (hit) {
              await db.addStash({
                board_id: board,
                name: item.name,
                region: hit.region || hint?.label || '기타',
                category: hit.category ?? guessCategory(item.name) ?? 'food',
                source: '여러 곳 붙여넣기',
                memo: '',
                cost: 0,
                lat: hit.lat,
                lng: hit.lng,
              });
            } else {
              missed += 1;
              await db.addStash({
                board_id: board,
                name: item.name,
                region: hint?.label || '기타',
                category: guessCategory(item.name) ?? 'food',
                source: '여러 곳 붙여넣기',
                memo: '',
                cost: 0,
                lat: null,
                lng: null,
              });
            }
            saved += 1;
          }
        } catch {
          /* 한 줄이 실패해도 나머지 줄은 계속 담는다 */
        }
      }
      if (saved > 0) {
        setAddedCount((prev) => prev + saved);
        setBatchText('');
        setBatchMissed(missed);
        /* v23.192 ① — 상단 토스트는 시트를 닫으면 헤더 [내 일정 장소 가져오기] 버튼을 덮었다(Gemini 높음).
           부모(StashScreen)가 있으면 결과를 본문 흐름 안 인라인 알림 띠로 보여 준다(겹침 0). */
        const savedText =
          missed > 0
            ? tr(`${saved}곳을 담았어요 · ${missed}곳은 위치를 찾지 못했어요.`, `Saved ${saved} · couldn't locate ${missed}.`)
            : tr(`${saved}곳을 보관함에 담았어요.`, `Saved ${saved} places to the stash.`);
        if (onBatchSaved) onBatchSaved(savedText);
        else toast.show(savedText, 'success', { duration: 3200, placement: 'top', hint: false });
        await onAdded();
      } else {
        toast.show(tr('붙여넣은 줄에서 담을 장소를 찾지 못했어요.', 'No places to save in the pasted text.'), 'error');
      }
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('담지 못했어요.', "Couldn't save it."), 'error');
    } finally {
      setBatchBusy(false);
    }
  };

  /** 저장할 보드 — 보드가 하나도 없는 신규 계정이면 그 자리에서 '내 보관함'을 만든다. */
  const targetBoard = async () => {
    if (boardId) return boardId;
    if (!ensureBoardId) {
      throw new Error(tr('보관함을 찾을 수 없어요. 보드를 먼저 만들어 주세요.', 'No stash board found. Create one first.'));
    }
    return ensureBoardId();
  };

  /** 검색 결과·이름만 입력 → 폼 없이 바로 저장. */
  const quickSave = async (payload: {
    key: string;
    name: string;
    region: string;
    category: ItemCategory;
    memo: string;
    cost?: number;
    lat?: number;
    lng?: number;
    source: string;
  }) => {
    if (busyKey || savingKeys.current.has(payload.key)) return;
    if (savedKeys.has(payload.key)) {
      toast.show(tr('이미 담은 장소예요.', 'This place is already saved.'));
      return;
    }
    savingKeys.current.add(payload.key);
    setBusyKey(payload.key);
    try {
      const board = await targetBoard();
      await db.addStash({
        board_id: board,
        name: payload.name,
        region: payload.region || '기타',
        category: payload.category,
        source: payload.source,
        memo: payload.memo,
        cost: payload.cost ?? 0,
        lat: payload.lat ?? null,
        lng: payload.lng ?? null,
      });
      setAddedKeys((prev) => [...prev, payload.key]);
      setAddedCount((prev) => prev + 1);
      toast.show(tr(`‘${payload.name}’ 담았어요 · 계속 담을 수 있어요.`, `Saved “${payload.name}” — keep adding.`), 'success');
      await onAdded();
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('담지 못했어요.', "Couldn't save it."), 'error');
    } finally {
      savingKeys.current.delete(payload.key);
      setBusyKey('');
    }
  };

  const addRow = (row: QuickRow) =>
    void quickSave({
      key: stashKeyOf(row.name, row.lat, row.lng),
      name: row.name,
      region: regionFromAddress(row.address),
      category: row.category ?? guessCategory(row.name) ?? 'food',
      memo: '',
      lat: row.lat,
      lng: row.lng,
      source: '장소 검색',
    });

  const addByName = () => {
    const name = query.trim();
    if (!name) return;
    void quickSave({
      key: stashKeyOf(name),
      name,
      region: '기타',
      category: guessCategory(name) ?? 'food',
      memo: '',
      source: '직접 던져두기',
    });
  };

  /** 지도 앱 공유 링크를 읽어 바로 담는다(예전 '링크 던져두기' 그대로, 폼 없이). */
  const addByLink = async () => {
    const raw = query.trim();
    if (!raw || linkBusy) return;
    setLinkBusy(true);
    try {
      const info = await db.parseMapLink(raw);
      const name = (info.name || '').trim();
      const address = (info.address || '').trim();
      const lat = typeof info.lat === 'number' ? info.lat : undefined;
      const lng = typeof info.lng === 'number' ? info.lng : undefined;
      if (!name && !address) {
        toast.show(
          tr(
            '링크에서 장소 정보를 찾지 못했어요. 장소 이름을 직접 적어 주세요.',
            "Couldn't read that link. Type the place name instead.",
          ),
          'error',
        );
        return;
      }
      await quickSave({
        key: stashKeyOf(name || address, lat, lng),
        name: name || tr('링크에서 담은 장소', 'Saved from a link'),
        region: regionFromAddress(address),
        category: guessCategory(name) ?? 'food',
        memo: '',
        lat,
        lng,
        source: '링크 자동추출',
      });
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('링크를 읽지 못했어요.', "Couldn't read the link."), 'error');
    } finally {
      setLinkBusy(false);
    }
  };

  /** '더 적기' 폼 — 적은 값만 반영하고, 저장하면 시트를 닫는다(직접 입력은 한 번에 끝). */
  const saveForm = async () => {
    if (!formLock.tryEnter()) return;
    const name = formName.trim() || query.trim();
    if (!name) {
      toast.show(tr('장소명을 입력해 주세요.', 'Enter a place name.'), 'error');
      formLock.release();
      return;
    }
    setSaving(true);
    try {
      const board = await targetBoard();
      await db.addStash({
        board_id: board,
        name,
        region: formRegion.trim() || '기타',
        category: formCategory,
        source: '직접 던져두기',
        memo: formMemo.trim(),
        cost: Number(formCost.replace(/[^0-9]/g, '')) || 0,
      });
      setAddedCount((prev) => prev + 1);
      toast.show(tr('보관함에 담았어요!', 'Saved to the stash!'), 'success');
      await onAdded();
      onClose();
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('저장하지 못했어요.', "Couldn't save."), 'error');
    } finally {
      setSaving(false);
      formLock.release();
    }
  };

  const openDetails = () => {
    setFormName(query.trim());
    setFormRegion('');
    setFormCategory(guessCategory(query) ?? 'food');
    setFormMemo('');
    setFormCost('');
    setDetailsOpen(true);
    window.setTimeout(() => searchRef.current?.blur(), 0);
  };

  const urlMode = isUrl(query);

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        title={tr('장소 담기', 'Save a place')}
        subtitle={tr(
          '장소명을 누르면 설명을 볼 수 있어요 · ＋ 담기를 눌러야 보관함에 담겨요',
          'Tap a name to see details · use + Save to keep it',
        )}
        escapeDisabled={Boolean(detailRow)}
      footer={
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1" data-testid="stash-add-count">
            {batchMissed > 0 ? (
              <span className="text-[10.5px] font-semibold leading-snug text-[#8A5A12]" data-testid="stash-batch-missed">
                {hint?.label
                  ? tr(
                      `핀이 없는 장소 ${batchMissed}곳 — 이름·지역만 담았어요. 지도에서 추가로 핀을 찍어 보세요`,
                      `${batchMissed} saved without a pin — name and area only. Drop a pin on the map`,
                    )
                  : tr(
                      `핀이 없는 장소 ${batchMissed}곳 — 이름만 담았어요. 지도에서 추가로 핀을 찍어 보세요`,
                      `${batchMissed} saved without a pin — name only. Drop a pin on the map`,
                    )}
              </span>
            ) : addedCount > 0 ? (
              <span className="text-[12px] font-bold text-brand">{tr(`이번에 ${addedCount}곳 담았어요`, `${addedCount} saved now`)}</span>
            ) : (
              <span className="text-[10.5px] leading-snug text-ink-faint">
                {tr('지역·좌표는 이름으로 찾아 자동으로 채워요', 'We look up the area and map pin from the name')}
              </span>
            )}
          </div>
          <button
            type="button"
            className="shrink-0 rounded-btn bg-brand px-5 py-2.5 text-[13.5px] font-bold text-white shadow-[0_4px_12px_rgba(49,134,255,0.22)] active:bg-brand-600"
            onClick={onClose}
            data-testid="stash-add-done"
          >
            {tr('완료', 'Done')}
          </button>
        </div>
      }
    >
      <div className="space-y-3 pb-2" data-testid="stash-add-sheet">
        <div className="relative">
          <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-faint" />
          <input
            ref={searchRef}
            className="input pl-10 pr-9"
            placeholder={tr('장소·주소 검색 (예: 성수 카페)', 'Search a place (e.g. Seongsu cafe)')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoComplete="off"
            autoFocus
            aria-label={tr('장소 검색', 'Search places')}
            data-testid="stash-add-search"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-ink-faint"
              aria-label={tr('검색어 지우기', 'Clear search')}
            >
              <X size={14} />
            </button>
          )}
        </div>

        {hint && (
          <div className="flex items-center gap-1.5 rounded-xl bg-[#F7F8FA] px-2.5 py-1.5 text-[10.5px] text-ink-soft" data-testid="stash-add-hint">
            <MapPin size={11} className="shrink-0 text-brand" />
            <span className="truncate">
              {tr(`📍 ${hint.label} 근처를 먼저 보여 드려요`, `📍 Showing places near ${hint.label} first`)}
            </span>
          </div>
        )}

        {/* v23.187 ① — 여러 곳 한 번에 붙여넣기: 검색 한 곳씩 대신 목록을 통째로 담는다 */}
        <button
          type="button"
          onClick={() => setBatchOpen((v) => !v)}
          aria-expanded={batchOpen}
          className="flex w-full items-center justify-between rounded-xl bg-[#F7F8FA] px-3 py-2.5 text-[11.5px] font-bold text-ink-soft"
          data-testid="stash-batch-toggle"
        >
          <span className="flex items-center gap-1.5">
            <Plus size={13} className="text-brand" /> {tr('여러 곳 한 번에 담기 — 목록 붙여넣기', 'Add several at once — paste a list')}
          </span>
          {batchOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
        {batchOpen && (
          <div className="space-y-1.5 rounded-xl border border-[#EEF1F5] p-2.5" data-testid="stash-batch-panel">
            <textarea
              className="input min-h-[92px] resize-y text-[12.5px] leading-relaxed"
              placeholder={tr('장소 이름을 한 줄에 하나씩 붙여넣어요 (지도 링크도 돼요)\n예) 도톤보리\n구로몬 시장\n오코노미야키 미즈노', 'Paste one place per line (map links work too)\ne.g. Dotonbori\nKuromon Market')}
              value={batchText}
              onChange={(e) => setBatchText(e.target.value)}
              aria-label={tr('여러 곳 한 번에 붙여넣기', 'Paste several places')}
              data-testid="stash-batch-input"
            />
            {batchText.trim().length > 0 && (
              <div className="rounded-lg bg-[#F7F8FA] px-2 py-1.5" data-testid="stash-batch-preview" data-addable={batch.addable}>
                <p className="text-[11.5px] font-bold text-ink">
                  {tr(`담을 곳 ${batch.addable}곳`, `${batch.addable} to save`)}
                  {batch.existing > 0 && (
                    <span className="ml-1 font-semibold text-ink-faint">{tr(`· 이미 담김 ${batch.existing}`, `· ${batch.existing} already saved`)}</span>
                  )}
                  {batch.overflow > 0 && (
                    <span className="ml-1 font-semibold text-ink-faint">{tr(`· 한도 밖 ${batch.overflow}줄`, `· ${batch.overflow} over the limit`)}</span>
                  )}
                </p>
                <div className="mt-1 flex flex-wrap gap-1">
                  {batch.items.slice(0, 8).map((it, i) => (
                    <span
                      key={`${it.name}-${i}`}
                      className={`max-w-full truncate rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        it.state === 'existing' ? 'bg-[#EBEEF2] text-ink-faint line-through' : 'bg-white text-ink-soft ring-1 ring-[#E5E8EB]'
                      }`}
                      data-testid="stash-batch-chip"
                      data-state={it.state}
                    >
                      {it.state === 'link' ? `🔗 ${it.name}` : it.name}
                    </span>
                  ))}
                  {batch.items.length > 8 && <span className="text-[10px] font-semibold text-ink-faint">+{batch.items.length - 8}</span>}
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={() => void saveBatch()}
              disabled={batchBusy || batch.addable === 0}
              className="btn-primary flex w-full items-center justify-center gap-1 py-2 text-[12px] disabled:opacity-50"
              data-testid="stash-batch-save"
            >
              {batchBusy ? <Loader2 size={13} className="animate-spin motion-reduce:animate-none" /> : <Plus size={13} />}
              {batchBusy
                ? tr('담는 중…', 'Saving…')
                : batch.addable > 0
                  ? tr(`${batch.addable}곳 한 번에 담기`, `Save ${batch.addable} at once`)
                  : tr('붙여넣으면 담을 곳을 찾아요', 'Paste a list to add places')}
            </button>
          </div>
        )}

        {addedCount > 0 && addedNames.length > 0 && (
          <div className="flex items-center gap-1.5 rounded-xl bg-brand-50/70 px-2.5 py-1.5 text-[10.5px] text-brand">
            <Check size={11} className="shrink-0" />
            <span className="truncate">
              {tr('방금 담음', 'Just saved')}: {addedNames.join(' · ')}
            </span>
          </div>
        )}

        {/* 검색 결과 — 누르면 그 자리에서 저장 */}
        {query.trim().length >= 2 && !urlMode && (
          <div className="space-y-1" data-testid="stash-add-results">
            {rows.map((row) => {
              const key = stashKeyOf(row.name, row.lat, row.lng);
              const saved = savedKeys.has(key);
              const busy = busyKey === key;
              return (
                <div
                  key={row.key}
                  className={`flex items-stretch gap-1 rounded-xl border transition-colors ${
                    saved ? 'border-brand-200 bg-brand-50/50' : 'border-[#EEF1F5] bg-white'
                  }`}
                  data-testid="stash-add-result"
                  data-name={row.name}
                  data-saved={saved ? '1' : '0'}
                >
                  <button
                    type="button"
                    onClick={() => setDetailRow(row)}
                    className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl p-2.5 text-left outline-none active:bg-[#F7F8FA] focus-visible:ring-2 focus-visible:ring-brand/40"
                    data-testid="stash-add-result-body"
                    aria-label={tr(`${row.name} 설명 보기`, `See details for ${row.name}`)}
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F2F4F6] text-[15px]">
                      {CATEGORY_META[row.category]?.emoji ?? '📍'}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-semibold text-ink">{row.name}</span>
                      <span className="mt-0.5 flex items-center gap-0.5 truncate text-[10.5px] text-ink-mute">
                        <MapPin size={9} className="shrink-0" /> {row.address || tr('주소 없음', 'No address')}
                      </span>
                      <span className="mt-0.5 block truncate text-[9.5px] text-ink-faint">
                        {regionFromAddress(row.address)} · {categoryLabel(row.category)}
                      </span>
                    </span>
                  </button>
                  {saved ? (
                    <span
                      className="mr-2 flex h-7 shrink-0 items-center gap-0.5 self-center rounded-full bg-brand px-2 text-[10px] font-bold text-white"
                      data-testid="stash-add-saved"
                    >
                      <Check size={10} /> {tr('담김', 'Saved')}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => addRow(row)}
                      disabled={Boolean(busyKey)}
                      className="mr-2 flex h-7 shrink-0 items-center gap-0.5 self-center rounded-full border border-brand-200 bg-white px-2 text-[10px] font-bold text-brand active:bg-brand-50 disabled:opacity-50"
                      data-testid="stash-add-add"
                      aria-label={tr(`${row.name} 바로 담기`, `Save ${row.name} now`)}
                    >
                      {busy ? <Loader2 size={10} className="animate-spin motion-reduce:animate-none" /> : <Plus size={10} />}
                      {tr('담기', 'Save')}
                    </button>
                  )}
                </div>
              );
            })}
            {searching && rows.length === 0 && (
              <p className="flex items-center justify-center gap-1 px-2 py-3 text-[11px] text-ink-faint">
                <Loader2 size={12} className="animate-spin motion-reduce:animate-none" /> {tr('장소를 찾는 중…', 'Looking for places…')}
              </p>
            )}
            {rows.length > 0 && (
              <p className="px-1 text-[9.5px] text-ink-faint">
                {tr('카카오맵 · OpenStreetMap 검색 결과 · 장소명을 누르면 설명, ＋ 담기로 저장', 'Kakao Map · OpenStreetMap · tap a name for details, + to save')}
              </p>
            )}
          </div>
        )}

        {/* 지도에 없는 곳 — 이름만으로 바로 담기 */}
        {query.trim().length > 0 && !urlMode && (
          <button
            type="button"
            onClick={addByName}
            disabled={savedKeys.has(stashKeyOf(query.trim())) || Boolean(busyKey)}
            className="flex w-full items-center gap-2.5 rounded-xl border border-dashed border-brand/40 bg-brand-50/40 p-2.5 text-left disabled:opacity-60"
            data-testid="stash-add-direct"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
              {savedKeys.has(stashKeyOf(query.trim())) ? <Check size={16} /> : <Plus size={16} />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12.5px] font-bold text-brand-700">
                {savedKeys.has(stashKeyOf(query.trim()))
                  ? tr('이미 담았어요', 'Already saved')
                  : tr(`‘${query.trim()}’ 이름만으로 바로 담기`, `Save “${query.trim()}” with just the name`)}
              </span>
              <span className="text-[10.5px] text-brand-600/80">
                {tr('지도에 없어도 이름만 있으면 담겨요', 'Not on the map? A name is enough')}
              </span>
            </span>
          </button>
        )}

        {/* 지도 링크 붙여넣기 — 읽어서 바로 담기 */}
        {urlMode && (
          <div className="rounded-xl border border-brand-200 bg-brand-50/50 p-2.5" data-testid="stash-add-link-panel">
            <p className="flex items-center gap-1 text-[12px] font-bold text-brand-700">
              <Link2 size={12} /> {tr('링크에서 장소 정보를 읽어 바로 담기', 'Read the link and save it now')}
            </p>
            <p className="mt-1 break-all rounded-lg bg-white px-2 py-1.5 text-[10px] text-ink-mute">{query.trim()}</p>
            <button
              type="button"
              onClick={() => void addByLink()}
              disabled={linkBusy}
              className="btn-primary mt-1.5 flex w-full items-center justify-center gap-1 py-2 text-[12px]"
              data-testid="stash-add-link"
            >
              {linkBusy ? <Loader2 size={13} className="animate-spin motion-reduce:animate-none" /> : <BookmarkPlus size={13} />}
              {linkBusy ? tr('링크 읽는 중…', 'Reading link…') : tr('링크 읽어서 담기', 'Read & save')}
            </button>
          </div>
        )}

        {/* 선택 입력 — 지역·카테고리·메모는 펼쳤을 때만 */}
        {!detailsOpen ? (
          <button
            type="button"
            onClick={openDetails}
            className="flex w-full items-center justify-between rounded-xl bg-[#F7F8FA] px-3 py-2.5 text-[11.5px] font-bold text-ink-soft"
            data-testid="stash-add-details-toggle"
            aria-expanded={false}
          >
            <span>{tr('지역·카테고리·메모까지 적기 (선택)', 'Add area, category, note (optional)')}</span>
            <ChevronDown size={14} />
          </button>
        ) : (
          <div className="space-y-2.5 rounded-xl border border-[#EEF1F5] p-3" data-testid="stash-add-details" id="stash-add-details">
            <div className="flex items-center justify-between">
              <p className="text-[11.5px] font-bold text-ink-mute">{tr('직접 입력', 'Enter by hand')}</p>
              <button
                type="button"
                onClick={() => setDetailsOpen(false)}
                className="flex items-center gap-0.5 text-[10.5px] font-bold text-ink-faint"
                aria-expanded={true}
                aria-controls="stash-add-details"
              >
                {tr('접기', 'Hide')} <ChevronUp size={12} />
              </button>
            </div>
            <input
              className="input"
              placeholder={tr('장소명 또는 인스타·블로그 링크', 'Place name or a reel/blog link')}
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              aria-label={tr('장소명 또는 링크', 'Place name or link')}
              data-testid="stash-add-name"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                className="input"
                placeholder={tr('지역 (예: 성수동, 오사카)', 'Area (e.g. Seongsu, Osaka)')}
                value={formRegion}
                onChange={(e) => setFormRegion(e.target.value)}
                aria-label={tr('지역', 'Area')}
                data-testid="stash-add-region"
              />
              <select
                className="input"
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value as ItemCategory)}
                aria-label={tr('카테고리', 'Category')}
                data-testid="stash-add-category"
              >
                {CATEGORY_ORDER.map((key) => (
                  <option key={key} value={key}>
                    {categoryLabel(key)}
                  </option>
                ))}
              </select>
            </div>
            <input
              className="input"
              placeholder={tr('한 줄 메모 (예: 트러플 뇨끼 필수)', 'One-line note (e.g. try the truffle gnocchi)')}
              value={formMemo}
              onChange={(e) => setFormMemo(e.target.value)}
              aria-label={tr('메모', 'Note')}
              data-testid="stash-add-memo"
            />
            <input
              className="input"
              inputMode="numeric"
              placeholder={tr('예상 비용(원) — 비워도 돼요', 'Est. cost (KRW) — optional')}
              value={formCost}
              onChange={(e) => setFormCost(e.target.value)}
              aria-label={tr('예상 비용', 'Estimated cost')}
              data-testid="stash-add-cost"
            />
            <button
              type="button"
              className="btn-primary w-full py-2.5 text-[12.5px]"
              disabled={saving}
              onClick={() => void saveForm()}
              data-testid="stash-add-save"
            >
              {saving ? tr('저장 중…', 'Saving…') : tr('보관함에 저장하기', 'Save to the stash')}
            </button>
          </div>
        )}

        {!detailsOpen && !query.trim() && (
          <p className="px-1 text-[10px] leading-relaxed text-ink-faint">
            {tr(
              '인스타·블로그·지도 링크를 붙여넣으면 장소 정보를 읽어 바로 담아요.',
              'Paste an Instagram, blog or map link and we save it straight away.',
            )}
          </p>
        )}
      </div>
      </Sheet>

      <PlaceDetailSheet
        open={Boolean(detailRow)}
        onClose={() => setDetailRow(null)}
        place={
          detailRow
            ? {
                name: detailRow.name,
                address: detailRow.address,
                category: detailRow.category ?? guessCategory(detailRow.name) ?? 'food',
                lat: detailRow.lat,
                lng: detailRow.lng,
                source: detailRow.source,
              }
            : null
        }
        saved={Boolean(detailRow && savedKeys.has(stashKeyOf(detailRow.name, detailRow.lat, detailRow.lng)))}
        busy={Boolean(detailRow && busyKey === stashKeyOf(detailRow.name, detailRow.lat, detailRow.lng))}
        onSave={() => {
          if (detailRow) addRow(detailRow);
        }}
      />
    </>
  );
}

function toRow(
  row: { id?: string; name: string; address: string; lat: number; lng: number; category?: ItemCategory },
  source: QuickRow['source'],
): QuickRow {
  return {
    key: `${source}:${row.id ?? `${row.lat.toFixed(4)},${row.lng.toFixed(4)}`}`,
    name: row.name,
    address: row.address,
    category: row.category ?? guessCategory(row.name) ?? (isKoreaPoint(row) ? 'food' : 'sight'),
    lat: row.lat,
    lng: row.lng,
    source,
  };
}


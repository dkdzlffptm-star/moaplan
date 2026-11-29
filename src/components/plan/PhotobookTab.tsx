import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Camera, Download, MapPin, Star, Trash2 } from 'lucide-react';
import type { Plan, PlanItem, PlanPhoto } from '../../types';
import { compressImageFile, makeSamplePhoto } from '../../lib/photobook';
import { Sheet } from '../ui/Sheet';
import { Modal } from '../ui/Modal';
import { useToast } from '../ui/Toast';
import { uid } from '../../lib/format';

interface CompressedPreview {
  data_url: string;
  orig_kb: number;
  comp_kb: number;
  saved_pct: number;
  width: number;
  height: number;
}

export function PhotobookTab({
  plan,
  items,
  memberNames,
  pro,
  openItemId,
  onOpenItemHandled,
  onSavePhotos,
  onSetCover,
  onOpenPaywall,
}: {
  plan: Plan;
  items: PlanItem[];
  memberNames: string[];
  pro: boolean;
  openItemId?: string | null;
  onOpenItemHandled?: () => void;
  onSavePhotos: (photos: PlanPhoto[]) => Promise<boolean>;
  onSetCover: (photoId: string | null) => void;
  onOpenPaywall: (headline: string) => void;
}) {
  const toast = useToast();
  const photos = plan.photos ?? [];
  const [uploadOpen, setUploadOpen] = useState(false);
  const [preselect, setPreselect] = useState<string | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [captionDraft, setCaptionDraft] = useState('');

  const totalOrig = photos.reduce((sum, p) => sum + (p.orig_kb || 3500), 0);
  const totalComp = photos.reduce((sum, p) => sum + (p.comp_kb || 140), 0);
  const savedPct = totalOrig > 0 ? Math.round((1 - totalComp / totalOrig) * 100) : 95;
  const usedBytes = photos.reduce((sum, p) => sum + (p.data_url?.length ?? 0), 0);
  const usedMb = usedBytes / (1024 * 1024);
  const remaining = Math.max(0, 30 - photos.length);

  const grouped = useMemo(() => {
    const map = new Map<string, PlanPhoto[]>();
    photos.forEach((ph) => {
      const key = `Day ${ph.day_index || 1} · ${ph.place_name}`;
      const list = map.get(key) ?? [];
      list.push(ph);
      map.set(key, list);
    });
    return [...map.entries()];
  }, [photos]);

  const openUpload = (itemId: string | null) => {
    if (!pro && photos.length >= 30) {
      onOpenPaywall('무료 포토북 한도(30장)에 도달했어요!');
      return;
    }
    setPreselect(itemId);
    setUploadOpen(true);
  };

  useEffect(() => {
    if (!openItemId) return;
    setPreselect(openItemId);
    setUploadOpen(true);
    onOpenItemHandled?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openItemId]);

  const shown = photos.find((p) => p.id === viewing) ?? null;

  useEffect(() => {
    setCaptionDraft(photos.find((p) => p.id === viewing)?.caption ?? '');
  }, [viewing, photos]);

  /** 사진을 포토북에서 뺄 때 대표사진이 가리키지 않도록 정리한다. */
  const removePhoto = async (photo: PlanPhoto) => {
    const next = photos.filter((p) => p.id !== photo.id);
    if (plan.cover_photo_id === photo.id) onSetCover(next[0]?.id ?? null);
    await onSavePhotos(next);
    if (viewing === photo.id) setViewing(null);
  };

  /** 좌·우로 한 칸씩 순서를 바꾼다. */
  const movePhoto = async (photo: PlanPhoto, dir: -1 | 1) => {
    const arr = [...photos];
    const idx = arr.findIndex((p) => p.id === photo.id);
    const next = idx + dir;
    if (idx < 0 || next < 0 || next >= arr.length) return;
    [arr[idx], arr[next]] = [arr[next], arr[idx]];
    await onSavePhotos(arr);
  };

  const saveCaption = async (photo: PlanPhoto) => {
    const caption = captionDraft.trim().slice(0, 60);
    if (caption === photo.caption) return;
    await onSavePhotos(photos.map((p) => (p.id === photo.id ? { ...p, caption: caption || p.place_name } : p)));
    toast.show('사진 설명을 저장했어요.');
  };

  return (
    <div className="space-y-3 pb-4">
      <div className="rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-600 p-4 text-white shadow-card">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-bold">공용 포토북 · WebP 자동압축</span>
          <span className="text-[11.5px] font-bold">
            {photos.length} / {pro ? '무제한' : '30장'}
          </span>
        </div>
        <p className="text-[14px] font-extrabold">장소별로 자동 정리되는 우리만의 추억 앨범</p>
        <p className="mt-1 text-[11px] text-emerald-100">
          기기에서 WebP 압축 · 용량 {savedPct}% 절감 ({Math.max(0, totalOrig / 1024).toFixed(1)}MB → {(totalComp / 1024).toFixed(2)}MB)
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
          <span className="rounded-full bg-white/15 px-2 py-0.5">
            {pro ? 'PRO: 장수 제한 없음' : `무료 ${remaining}장 남음`}
          </span>
          <span className={`rounded-full px-2 py-0.5 ${usedMb > 2.6 ? 'bg-rose-500/80 text-white' : 'bg-white/15'}`}>
            기기 저장 약 {usedMb.toFixed(1)}MB / 4MB
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => openUpload(null)}
          className="flex items-center justify-center gap-1.5 rounded-xl bg-brand py-2.5 text-[12px] font-bold text-white"
        >
          <Camera size={14} /> 사진 올리기
        </button>
        <button
          type="button"
          onClick={() => {
            if (!pro) {
              onOpenPaywall('PDF 포토북 · 원본 ZIP 저장은 PRO 전용이에요!');
              return;
            }
            toast.show('PRO: 장소별 PDF 포토북 내보내기를 준비했어요.', 'success');
          }}
          className="flex items-center justify-center gap-1.5 rounded-xl border border-[#E5E8EB] bg-white py-2.5 text-[12px] font-bold text-ink-soft"
        >
          <Download size={14} /> PDF·ZIP 저장 {pro ? '' : '(PRO)'}
        </button>
      </div>

      {photos.length === 0 && (
        <div className="rounded-2xl border border-dashed border-[#DDE3EA] bg-white/70 px-5 py-10 text-center">
          <span className="text-[30px]">📷</span>
          <p className="mt-2 text-[13px] font-bold text-ink">아직 올라온 사진이 없어요</p>
          <p className="mt-1 text-[12px] text-ink-mute">사진을 올리면 장소·시간순으로 자동 정리돼요.</p>
          <button type="button" onClick={() => openUpload(null)} className="mt-4 rounded-xl bg-brand px-4 py-2 text-[12.5px] font-bold text-white">
            + 첫 추억 올리기
          </button>
        </div>
      )}

      {grouped.map(([title, list]) => (
        <section key={title} className="space-y-2">
          <h3 className="flex items-center gap-1 text-[12px] font-extrabold text-ink-soft">
            <MapPin size={12} className="text-brand" /> {title} ({list.length})
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {list.map((ph) => (
              <div key={ph.id} className="overflow-hidden rounded-2xl border border-[#EEF1F5] bg-white shadow-card">
                <button type="button" onClick={() => setViewing(ph.id)} className="block aspect-[4/3] w-full overflow-hidden bg-[#F2F4F6]">
                  {ph.data_url ? (
                    <img src={ph.data_url} alt={ph.caption || ph.place_name} className="h-full w-full object-cover" />
                  ) : (
                    <span className="flex h-full items-center justify-center text-[24px]">🖼️</span>
                  )}
                </button>
                <div className="p-2.5">
                  <p className="truncate text-[11.5px] font-bold text-ink">{ph.caption || ph.place_name}</p>
                  <div className="mt-1 flex items-center justify-between text-[10px] text-ink-faint">
                    <span>
                      {ph.uploader} · {ph.comp_kb}KB
                    </span>
                    <span className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void movePhoto(ph, -1)}
                        className="p-1 text-ink-faint"
                        aria-label={`${ph.caption || ph.place_name} 앞으로`}
                      >
                        <ArrowLeft size={11} />
                      </button>
                      <button
                        type="button"
                        onClick={() => void movePhoto(ph, 1)}
                        className="p-1 text-ink-faint"
                        aria-label={`${ph.caption || ph.place_name} 뒤로`}
                      >
                        <ArrowRight size={11} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onSetCover(ph.id);
                          toast.show('앨범 대표사진으로 지정했어요.', 'success');
                        }}
                        className={`p-1 ${plan.cover_photo_id === ph.id ? 'text-amber-500' : 'text-ink-faint'}`}
                        aria-label={`${ph.caption || ph.place_name} 대표사진 지정`}
                        aria-pressed={plan.cover_photo_id === ph.id}
                      >
                        <Star size={11} fill={plan.cover_photo_id === ph.id ? '#F59E0B' : 'none'} />
                      </button>
                      <button
                        type="button"
                        onClick={() => void removePhoto(ph)}
                        className="flex items-center gap-0.5 text-[#D14343]"
                        aria-label={`${ph.caption || ph.place_name} 삭제`}
                      >
                        <Trash2 size={10} /> 삭제
                      </button>
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}

      <PhotoUploadSheet
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        items={items}
        preselect={preselect}
        memberNames={memberNames}
        pro={pro}
        photos={photos}
        onOpenPaywall={onOpenPaywall}
        onSave={async (photo) => {
          const ok = await onSavePhotos([photo, ...photos]);
          if (!ok) return false;
          setUploadOpen(false);
          toast.show(`포토북에 저장했어요. (용량 ${photo.saved_pct}% 절감)`, 'success');
          return true;
        }}
      />

      <Modal open={Boolean(shown)} onClose={() => setViewing(null)} label="추억 사진 보기">
        {shown && (
          <div>
            <div className="mb-2 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-[14px] font-bold text-ink">
                  Day {shown.day_index} · {shown.place_name}
                </p>
                <p className="text-[11px] text-ink-mute">
                  {shown.uploader} 업로드 · WebP {shown.comp_kb}KB (원본 {shown.orig_kb}KB)
                </p>
              </div>
              <button type="button" onClick={() => setViewing(null)} className="shrink-0 rounded-full p-1 text-ink-faint" aria-label="닫기">
                ✕
              </button>
            </div>
            {shown.data_url && <img src={shown.data_url} alt={shown.caption} className="max-h-[56vh] w-full rounded-2xl bg-[#F2F4F6] object-contain" />}
            <label className="label mt-3" htmlFor="photo-caption">
              사진 설명
            </label>
            <input
              id="photo-caption"
              className="input"
              value={captionDraft}
              maxLength={60}
              placeholder="예) 첫날 저녁, 도톤보리"
              onChange={(e) => setCaptionDraft(e.target.value)}
              onBlur={() => void saveCaption(shown)}
              data-testid="photo-caption-input"
            />
            <div className="mt-2 flex gap-2">
              <button type="button" className="btn-ghost flex-1" onClick={() => void saveCaption(shown)}>
                설명 저장
              </button>
              <button
                type="button"
                className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#FFF8EC] py-2.5 text-[12px] font-bold text-[#8A5A12]"
                onClick={() => {
                  onSetCover(shown.id);
                  toast.show('앨범 대표사진으로 지정했어요.', 'success');
                }}
              >
                <Star size={13} /> 대표사진으로
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function PhotoUploadSheet({
  open,
  onClose,
  items,
  preselect,
  memberNames,
  pro,
  photos,
  onOpenPaywall,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  items: PlanItem[];
  preselect: string | null;
  memberNames: string[];
  pro: boolean;
  photos: PlanPhoto[];
  onOpenPaywall: (headline: string) => void;
  onSave: (photo: PlanPhoto) => Promise<boolean>;
}) {
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [itemId, setItemId] = useState(preselect ?? items[0]?.id ?? '');
  const [uploader, setUploader] = useState(memberNames[0] ?? '나');
  const [caption, setCaption] = useState('');
  const [preview, setPreview] = useState<CompressedPreview | null>(null);
  const [busy, setBusy] = useState(false);
  /** 사진 접근 권한을 요청하기 전에 이유를 먼저 설명한다(Play 심사 권장). */
  const [permOpen, setPermOpen] = useState(false);
  const permKey = 'moaplan.photoPermNotice.v1';

  useEffect(() => {
    if (!open) return;
    setItemId(preselect ?? items[0]?.id ?? '');
    setUploader(memberNames[0] ?? '나');
    setPreview(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, preselect]);

  const current = items.find((i) => i.id === itemId) ?? items[0] ?? null;

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const result = await compressImageFile(file, pro ? 1920 : 1080);
      setPreview(result);
      toast.show(`압축 완료: ${result.orig_kb.toLocaleString()}KB → ${result.comp_kb.toLocaleString()}KB (${result.saved_pct}% 절감)`);
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '사진을 압축하지 못했어요.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const useSample = () => {
    const title = current?.title ?? '모아플랜 추억';
    const url = makeSamplePhoto(title, caption || '함께 남긴 베스트 컷!', '#3186FF', '#10B981');
    setPreview({ data_url: url, orig_kb: 3920, comp_kb: 136, saved_pct: 97, width: 640, height: 420 });
    toast.show('샘플 추억 카드로 압축을 체험해 보세요.');
  };

  const save = async () => {
    if (!preview) {
      toast.show('사진을 선택하거나 샘플 테스트를 눌러 주세요.', 'error');
      return;
    }
    if (!pro && itemId) {
      const perPlace = photos.filter((p) => p.item_id === itemId).length;
      if (perPlace >= 3) {
        onOpenPaywall('장소당 무료 사진 3장 한도에 도달했어요!');
        return;
      }
    }
    const photo: PlanPhoto = {
      id: uid('ph'),
      item_id: itemId || null,
      place_name: current?.title ?? '추억 사진',
      day_index: current?.day_index ?? 1,
      uploader: uploader || '나',
      caption: caption.trim() || '함께한 순간',
      orig_kb: preview.orig_kb,
      comp_kb: preview.comp_kb,
      saved_pct: preview.saved_pct,
      width: preview.width,
      height: preview.height,
      data_url: preview.data_url,
      created_at: new Date().toISOString(),
    };
    const usedBytes = photos.reduce((sum, p) => sum + (p.data_url?.length ?? 0), 0);
    if (usedBytes + preview.data_url.length > 3_400_000) {
      toast.show(
        '이 기기의 임시 저장 공간(약 4MB)이 거의 찼어요. 사진을 몇 장 지우거나 더 작은 사진으로 올려 주세요.',
        'error',
      );
      return;
    }
    const ok = await onSave(photo);
    if (!ok) return;
    setPreview(null);
    setCaption('');
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="장소 카드 사진 올리기"
      subtitle="업로드 전 기기에서 WebP로 압축해 서버 저장 비용을 아껴요."
      footer={
        <button type="button" className="btn-primary" disabled={busy} onClick={save}>
          {busy ? '압축 중…' : '공용 포토북에 올리기'}
        </button>
      }
    >
      <div className="space-y-3 pb-2">
        <div>
          <label className="label" htmlFor="ph-item">
            어느 장소의 사진인가요?
          </label>
          <select id="ph-item" className="input" value={itemId} onChange={(e) => setItemId(e.target.value)}>
            {items.map((it) => (
              <option key={it.id} value={it.id}>
                Day {it.day_index} · {it.title}
              </option>
            ))}
            {items.length === 0 && <option value="">일반 추억 사진</option>}
          </select>
        </div>

        <div className="rounded-2xl border-2 border-dashed border-emerald-200 bg-emerald-50/40 p-4 text-center">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              void handleFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => {
              let seen = false;
              try {
                seen = localStorage.getItem(permKey) === 'done';
              } catch {
                seen = false;
              }
              if (seen) fileRef.current?.click();
              else setPermOpen(true);
            }}
            className="mb-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-[12px] font-bold text-white"
          >
            내 사진 선택 (자동 WebP 압축)
          </button>
          <p className="text-[11px] text-ink-mute">긴 변 {pro ? '1,920' : '1,080'}px · 품질 75%로 자동 압축돼요</p>
          <button type="button" onClick={useSample} className="mt-2 text-[11.5px] font-bold text-emerald-700 underline">
            사진 없이 샘플 추억 카드로 테스트하기
          </button>
        </div>

        <Modal open={permOpen} onClose={() => setPermOpen(false)} label="사진 접근 안내">
          <h2 className="text-[16.5px] font-bold text-ink">사진 접근 권한이 필요해요</h2>
          <p className="mt-1.5 text-[12px] leading-relaxed text-ink-mute">
            고른 사진을 기기에서 WebP로 압축해 공용 포토북에 저장하려고 해요. 사진은 압축한 뒤 이 기기(또는 연결된 저장소)에만 저장되고,
            동의하지 않으면 앨범 사진을 올릴 수 없어요(샘플 카드로 체험은 가능).
          </p>
          <div className="mt-4 flex gap-2">
            <button type="button" className="btn-ghost flex-1" onClick={() => setPermOpen(false)}>
              나중에
            </button>
            <button
              type="button"
              className="btn-primary flex-1 py-3 text-[13px]"
              data-testid="photo-perm-continue"
              onClick={() => {
                try {
                  localStorage.setItem(permKey, 'done');
                } catch {
                  /* 저장을 못 해도 이번에는 진행 */
                }
                setPermOpen(false);
                window.setTimeout(() => fileRef.current?.click(), 120);
              }}
            >
              계속하기
            </button>
          </div>
        </Modal>

        {preview && (
          <div className="space-y-2 rounded-2xl bg-[#F7F8FA] p-3">
            <img src={preview.data_url} alt="미리보기" className="h-36 w-full rounded-xl object-cover" />
            <p className="text-[11px] font-bold text-emerald-700">
              압축 완료: {preview.orig_kb.toLocaleString()}KB → {preview.comp_kb.toLocaleString()}KB ({preview.saved_pct}% 절감 · {preview.width}×{preview.height})
            </p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <select className="input py-2.5" value={uploader} onChange={(e) => setUploader(e.target.value)} aria-label="올린 사람">
            {(memberNames.length > 0 ? memberNames : ['나']).map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
          <input className="input py-2.5" placeholder="한 줄 추억 메모" value={caption} maxLength={40} onChange={(e) => setCaption(e.target.value)} aria-label="추억 메모" />
        </div>
        <p className="text-[10.5px] text-ink-faint">
          무료: 장소당 3장 · 일정당 30장 / PRO: 무제한·고화질
        </p>
      </div>
    </Sheet>
  );
}

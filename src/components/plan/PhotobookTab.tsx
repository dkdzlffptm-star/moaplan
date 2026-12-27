import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Camera, Download, MapPin, Star, Trash2 } from 'lucide-react';
import type { Plan, PlanItem, PlanPhoto } from '../../types';
import { compressImageFile, makeSamplePhoto } from '../../lib/photobook';
import { downloadAlbumZip, printAlbum } from '../../lib/albumExport';
import { Sheet } from '../ui/Sheet';
import { Modal } from '../ui/Modal';
import { useToast } from '../ui/Toast';
import { uid } from '../../lib/format';
import { useTranslate } from '../../lib/i18n';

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
  const tr = useTranslate();
  const toast = useToast();
  const photos = plan.photos ?? [];
  const [uploadOpen, setUploadOpen] = useState(false);
  const [preselect, setPreselect] = useState<string | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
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
      onOpenPaywall(tr('무료 포토북 한도(30장)에 도달했어요!', 'You reached the free photo book limit (30 photos).'));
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
    toast.show(tr('사진 설명을 저장했어요.', 'Caption saved.'));
  };

  return (
    <div className="space-y-3 pb-4">
      {/* v23.143 ① — 흰 글씨 AA: emerald-600(3.7:1)·teal-600 → 700(5.5:1) + 고체 배경색. */}
      <div className="rounded-2xl bg-emerald-700 bg-gradient-to-br from-emerald-700 to-teal-700 p-4 text-white shadow-card">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-bold">{tr('공용 포토북 · WebP 자동압축', 'Shared photo book · WebP auto-compress')}</span>
          <span className="text-[11.5px] font-bold">
            {/*
             * v23.65 ④ — '몇 장 담았나'만 있으면 '더 몇 장 담을 수 있나'를 머리로 뻘샘해야 한다.
             * 무료는 남은 장수를 같은 자리에 적는다(팀 패스는 '무제한').
             */}
            {pro
              ? tr('{n}장 · 무제한', '{n} photos · unlimited', { n: photos.length })
              : tr('{n}장 담음 · 남은 {m}장', '{n} photos · {m} left', { n: photos.length, m: remaining })}
          </span>
        </div>
        <p className="text-[14px] font-extrabold">{tr('장소별로 자동 정리되는 우리만의 추억 앨범', 'Our album, sorted by place automatically')}</p>
        {photos.length > 0 ? (
          <p className="mt-1 text-[11px] text-emerald-100">
            {tr('기기에서 WebP 압축', 'WebP compressed on device')} · {tr('용량 {p}% 절감', '{p}% smaller', { p: savedPct })} ({Math.max(0, totalOrig / 1024).toFixed(1)}MB → {(totalComp / 1024).toFixed(2)}MB)
          </p>
        ) : (
          <p className="mt-1 text-[11px] text-emerald-100">
            {tr('사진을 올리면 장소·시간순으로 자동 정리되고, 기기에서 가볍게 압축해요.', 'Add photos and they are sorted by place and time, compressed on device.')}
          </p>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
          {pro ? (
            <span className="rounded-full bg-white/20 px-2 py-0.5">{tr('팀 패스 무제한 · 고화질(1,920px)', 'Team Pass unlimited · HD (1,920px)')}</span>
          ) : (
            /* 남은 장수가 얼마 안 남았을 때만 알린다 — 0/30 같은 장수 표시와 같은 말을 두 번 하지 않는다(v23.24) */
            remaining <= 5 && (
              <span className="rounded-full bg-amber-300/90 px-2 py-0.5 text-amber-950">
                {tr('무료 한도까지 {n}장 남았어요 · 팀 패스는 무제한', '{n} left in the free limit · Team Pass is unlimited', { n: remaining })}
              </span>
            )
          )}
          {photos.length > 0 && (
            <span className={`rounded-full px-2 py-0.5 ${usedMb > 2.6 ? 'bg-rose-500/80 text-white' : 'bg-white/15'}`}>
              {tr('기기 저장 약 {v}MB / 4MB', 'Device storage {v}MB / 4MB', { v: usedMb.toFixed(1) })}
            </span>
          )}
        </div>
      </div>

      {photos.length > 0 && (
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => openUpload(null)}
          className="flex items-center justify-center gap-1.5 rounded-xl bg-brand py-2.5 text-[12px] font-bold text-white"
        >
          <Camera size={14} /> {tr('사진 올리기', 'Add photos')}
        </button>
        <button
          type="button"
          onClick={() => {
            if (!pro) {
              onOpenPaywall(tr('포토북 앨범 PDF·ZIP 저장은 팀 패스 전용이에요!', 'Album PDF/ZIP export is part of the Team Pass.'));
              return;
            }
            if (photos.length === 0) {
              toast.show(tr('먼저 사진을 올려 주세요.', 'Add photos first.'), 'error');
              return;
            }
            setExportOpen(true);
          }}
          className="flex items-center justify-center gap-1.5 rounded-xl border border-[#E5E8EB] bg-white py-2.5 text-[12px] font-bold text-ink-soft"
        >
          <Download size={14} /> {tr('포토북 앨범 저장', 'Save photo album')} {pro ? '' : '(팀 패스)'}
        </button>
      </div>
      )}

      {photos.length === 0 && (
        <div className="rounded-2xl border border-dashed border-[#DDE3EA] bg-white/70 px-5 py-10 text-center">
          <span className="text-[30px]">📷</span>
          <p className="mt-2 text-[13px] font-bold text-ink">{tr('아직 올라온 사진이 없어요', 'No photos yet')}</p>
          <p className="mt-1 text-[12px] leading-relaxed text-ink-mute">
            {pro ? tr('팀 패스: 장수 제한 없이 고화질로 담아요.', 'Team Pass: unlimited photos in high resolution.') : tr('무료로 일정당 30장까지 올릴 수 있어요.', 'Free plans include up to 30 photos.')}
          </p>
          <button type="button" onClick={() => openUpload(null)} className="mt-4 rounded-xl bg-brand px-5 py-2.5 text-[13px] font-bold text-white" data-testid="photobook-first-upload">
            + {tr('첫 사진 올리기', 'Add the first photo')}
          </button>

          {/* 사진이 0장이어도 팀 패스로 무엇이 달라지는지 미리 보여 준다(무료 기능은 그대로 무료). */}
          {!pro && (
            <div className="mt-4 rounded-xl border border-hairline bg-[#FAFBFD] p-3 text-left" data-testid="photobook-pro-preview">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11.5px] font-extrabold text-ink">{tr('사진을 담으면 이렇게 남아요', 'When you add photos')}</span>
                <span className="rounded-full bg-brand-50 px-1.5 py-0.5 text-[9.5px] font-bold text-brand">
                  {/* v23.120 ⑤ — 결제 상태 문구 통일: 한도 도달 안내와 같은 말('실결제 없음 · 30일 체험').
                      v23.122 ⑤ — 영수증·오프라인 팩·정산 리포트와 같은 '베타 · 실결제 없음 · 30일 체험'으로 맞춘다(베타만 빠져 있었다). */}
                  {tr('베타 · 실결제 없음 · 30일 체험', 'Beta · no real payment · 30-day trial')}
                </span>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                <div className="rounded-lg border border-[#E6E9EF] bg-white px-2 py-1.5">
                  <p className="text-[10px] font-bold text-ink-mute">{tr('무료', 'Free')}</p>
                  <p className="mt-0.5 text-[11px] font-semibold leading-snug text-ink-soft">
                    {tr('표준 화질 1,080px', 'Standard 1,080px')}
                  </p>
                </div>
                <div className="rounded-lg border border-brand-200 bg-brand-50/60 px-2 py-1.5">
                  <p className="text-[10px] font-bold text-brand">팀 패스</p>
                  <p className="mt-0.5 text-[11px] font-semibold leading-snug text-brand-700">
                    {tr('장수 제한 없음', 'Unlimited photos')}
                    <br />
                    {tr('고화질 1,920px · PDF/ZIP', '1,920px · PDF/ZIP')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  onOpenPaywall(
                    tr('포토북을 무제한·고화질로 담아 보세요.', 'Keep every photo, in high resolution.'),
                  )
                }
                className="mt-2 flex w-full items-center justify-center gap-1 rounded-lg border border-hairline bg-white py-2 text-[11.5px] font-bold text-ink-soft active:bg-subtle"
                data-testid="photobook-pro-preview-cta"
              >
                {tr('팀 패스 혜택·가격 보기', 'See Team Pass benefits & price')}
              </button>
            </div>
          )}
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
                        aria-label={tr(`${ph.caption || ph.place_name} 앞으로`, `Move ${ph.caption || ph.place_name} earlier`)}
                      >
                        <ArrowLeft size={11} />
                      </button>
                      <button
                        type="button"
                        onClick={() => void movePhoto(ph, 1)}
                        className="p-1 text-ink-faint"
                        aria-label={tr(`${ph.caption || ph.place_name} 뒤로`, `Move ${ph.caption || ph.place_name} later`)}
                      >
                        <ArrowRight size={11} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onSetCover(ph.id);
                          toast.show(tr('앨범 대표사진으로 지정했어요.', 'Set as the cover photo.'), 'success');
                        }}
                        className={`p-1 ${plan.cover_photo_id === ph.id ? 'text-amber-500' : 'text-ink-faint'}`}
                        aria-label={tr(`${ph.caption || ph.place_name} 대표사진 지정`, `Set ${ph.caption || ph.place_name} as cover`)}
                        aria-pressed={plan.cover_photo_id === ph.id}
                      >
                        <Star size={11} fill={plan.cover_photo_id === ph.id ? '#F59E0B' : 'none'} />
                      </button>
                      <button
                        type="button"
                        onClick={() => void removePhoto(ph)}
                        className="flex items-center gap-0.5 text-[#B92F2F]"
                        aria-label={tr(`${ph.caption || ph.place_name} 삭제`, `Delete ${ph.caption || ph.place_name}`)}
                      >
                        <Trash2 size={10} /> {tr('삭제', 'Delete')}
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
          toast.show(tr(`포토북에 저장했어요. (용량 ${photo.saved_pct}% 절감)`, `Saved to the photo book (${photo.saved_pct}% smaller).`), 'success');
          return true;
        }}
      />

      <Modal open={Boolean(shown)} onClose={() => setViewing(null)} label={tr('추억 사진 보기', 'View photo')}>
        {shown && (
          <div>
            <div className="mb-2 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-[14px] font-bold text-ink">
                  Day {shown.day_index} · {shown.place_name}
                </p>
                <p className="text-[11px] text-ink-mute">
                  {tr('{who} 업로드', 'uploaded by {who}', { who: shown.uploader })} · WebP {shown.comp_kb}KB ({tr('원본', 'original')} {shown.orig_kb}KB)
                </p>
              </div>
              <button type="button" onClick={() => setViewing(null)} className="shrink-0 rounded-full p-1 text-ink-faint" aria-label={tr('닫기', 'Close')}>
                ✕
              </button>
            </div>
            {shown.data_url && <img src={shown.data_url} alt={shown.caption} className="max-h-[56vh] w-full rounded-2xl bg-[#F2F4F6] object-contain" />}
            <label className="label mt-3" htmlFor="photo-caption">
              {tr('사진 설명', 'Caption')}
            </label>
            <input
              id="photo-caption"
              className="input"
              value={captionDraft}
              maxLength={60}
              placeholder={tr('예) 첫날 저녁, 도톤보리', 'e.g. First night in Dotonbori')}
              onChange={(e) => setCaptionDraft(e.target.value)}
              onBlur={() => void saveCaption(shown)}
              data-testid="photo-caption-input"
            />
            <div className="mt-2 flex gap-2">
              <button type="button" className="btn-ghost flex-1" onClick={() => void saveCaption(shown)}>
                {tr('설명 저장', 'Save caption')}
              </button>
              <button
                type="button"
                className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#FFF8EC] py-2.5 text-[12px] font-bold text-[#8A5A12]"
                onClick={() => {
                  onSetCover(shown.id);
                  toast.show(tr('앨범 대표사진으로 지정했어요.', 'Set as the cover photo.'), 'success');
                }}
              >
                <Star size={13} /> {tr('대표사진으로', 'Set as cover')}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={exportOpen} onClose={() => setExportOpen(false)} label={tr('포토북 앨범 저장', 'Save photo album')}>
        <h2 className="text-[17px] font-extrabold text-ink">{tr('포토북 앨범 저장', 'Save photo album')}</h2>
        <p className="mt-1 text-[12px] leading-relaxed text-ink-mute">
          {tr('사진과 장소·설명을 한 권으로 묶어요. 인쇄 창에서 PDF로 저장하거나, 원본 ZIP으로 받을 수 있어요.', 'Bundle photos, places and captions. Save as PDF from the print dialog or download the original ZIP.')}
        </p>
        <div className="mt-3 space-y-2">
          <button
            type="button"
            onClick={() => {
              const ok = printAlbum(plan, photos);
              setExportOpen(false);
              toast.show(
                ok
                  ? tr('인쇄 창에서 PDF로 저장을 골라 주세요.', 'Choose Save as PDF in the print dialog.')
                  : tr('팝업이 차단됐어요. 브라우저의 팝업 허용 후 다시 시도해 주세요.', 'Popup blocked. Allow popups and try again.'),
                ok ? 'success' : 'error',
              );
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-brand py-2.5 text-[12.5px] font-bold text-white"
            data-testid="album-export-pdf"
          >
            <Download size={14} /> {tr('PDF 앨범 만들기 (인쇄)', 'Make PDF album (print)')}
          </button>
          <button
            type="button"
            onClick={() => {
              downloadAlbumZip(plan, photos);
              setExportOpen(false);
              toast.show(tr('포토북 ZIP을 내려받았어요.', 'Photo book ZIP downloaded.'), 'success');
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-brand-200 bg-brand-50 py-2.5 text-[12.5px] font-bold text-brand"
            data-testid="album-export-zip"
          >
            <Download size={14} /> {tr('원본 사진 ZIP 받기', 'Download original ZIP')}
          </button>
        </div>
        <p className="mt-2 text-[10.5px] leading-relaxed text-ink-faint">
          {tr('ZIP에는 사진 원본과 captions.txt(장소·설명 목록)가 들어 있어요.', 'The ZIP includes the original photos and captions.txt.')}
        </p>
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
  const tr = useTranslate();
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
      toast.show(tr(`압축 완료: ${result.orig_kb.toLocaleString()}KB → ${result.comp_kb.toLocaleString()}KB (${result.saved_pct}% 절감)`, `Compressed: ${result.orig_kb.toLocaleString()}KB → ${result.comp_kb.toLocaleString()}KB (${result.saved_pct}% smaller)`));
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('사진을 압축하지 못했어요.', "Couldn't compress the photo."), 'error');
    } finally {
      setBusy(false);
    }
  };

  const useSample = () => {
    const title = current?.title ?? tr('모아플랜 추억', 'MoaPlan memories');
    const url = makeSamplePhoto(title, caption || tr('함께 남긴 베스트 컷!', 'Our best shots together!'), '#3186FF', '#10B981');
    setPreview({ data_url: url, orig_kb: 3920, comp_kb: 136, saved_pct: 97, width: 640, height: 420 });
    toast.show(tr('샘플 추억 카드로 압축을 체험해 보세요.', 'Try compression with a sample memory card.'));
  };

  const save = async () => {
    if (!preview) {
      toast.show(tr('사진을 선택하거나 샘플 테스트를 눌러 주세요.', 'Choose a photo or try the sample.'), 'error');
      return;
    }
    if (!pro && itemId) {
      const perPlace = photos.filter((p) => p.item_id === itemId).length;
      if (perPlace >= 3) {
        onOpenPaywall(tr('장소당 무료 사진 3장 한도에 도달했어요!', 'You reached the free limit of 3 photos per place.'));
        return;
      }
    }
    const photo: PlanPhoto = {
      id: uid('ph'),
      item_id: itemId || null,
      place_name: current?.title ?? tr('추억 사진', 'Memory'),
      day_index: current?.day_index ?? 1,
      uploader: uploader || tr('나', 'Me'),
      caption: caption.trim() || tr('함께한 순간', 'Together'),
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
        tr(
          '이 기기의 임시 저장 공간(약 4MB)이 거의 찼어요. 사진을 몇 장 지우거나 더 작은 사진으로 올려 주세요.',
          'This device is almost out of photo space (about 4MB). Delete a few photos or add smaller ones.',
        ),
        'error',
      );
      return;
    }
    const ok = await onSave(photo);
    if (!ok) return;
    toast.show(
      pro
        ? tr('팀 패스 고화질(1,920px)로 저장했어요 · 장수 제한 없음', 'Saved in Team Pass HD (1,920px) · no photo limit')
        : tr('사진을 저장했어요. 무료는 일정당 30장까지 담을 수 있어요.', 'Photo saved. Free plans hold up to 30 photos.'),
      'success',
    );
    setPreview(null);
    setCaption('');
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={tr('장소 카드 사진 올리기', 'Add a place photo')}
      subtitle={tr('업로드 전 기기에서 WebP로 압축해 서버 저장 비용을 아껴요.', 'Compressed to WebP on device before upload to save server space.')}
      footer={
        <button type="button" className="btn-primary" disabled={busy} onClick={save}>
          {busy ? tr('압축 중…', 'Compressing…') : tr('공용 포토북에 올리기', 'Add to the photo book')}
        </button>
      }
    >
      <div className="space-y-3 pb-2">
        <div>
          <label className="label" htmlFor="ph-item">
            {tr('어느 장소의 사진인가요?', 'Which place is this photo from?')}
          </label>
          <select id="ph-item" className="input" value={itemId} onChange={(e) => setItemId(e.target.value)}>
            {items.map((it) => (
              <option key={it.id} value={it.id}>
                Day {it.day_index} · {it.title}
              </option>
            ))}
            {items.length === 0 && <option value="">{tr('일반 추억 사진', 'General memory')}</option>}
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
            {tr('내 사진 선택 (자동 WebP 압축)', 'Choose my photo (auto WebP)')}
          </button>
          <p className="text-[11px] text-ink-mute">{tr('긴 변 {n}px · 품질 75%로 자동 압축돼요', 'Long side {n}px · auto-compressed at 75% quality', { n: pro ? '1,920' : '1,080' })}</p>
          <button type="button" onClick={useSample} className="mt-2 text-[11.5px] font-bold text-emerald-700 underline">
            {tr('사진 없이 샘플 추억 카드로 테스트하기', 'Try a sample memory card instead')}
          </button>
        </div>

        <Modal open={permOpen} onClose={() => setPermOpen(false)} label={tr('사진 접근 안내', 'Photo access notice')}>
          <h2 className="text-[16.5px] font-bold text-ink">{tr('사진 접근 권한이 필요해요', 'Photo access is needed')}</h2>
          <p className="mt-1.5 text-[12px] leading-relaxed text-ink-mute">
            {tr(
              '고른 사진을 기기에서 WebP로 압축해 공용 포토북에 저장하려고 해요. 사진은 압축한 뒤 이 기기(또는 연결된 저장소)에만 저장되고, 동의하지 않으면 앨범 사진을 올릴 수 없어요(샘플 카드로 체험은 가능).',
              'We compress the photo to WebP on your device before saving it to the shared photo book. Photos stay on this device (or your connected storage). Without consent you can still use the sample card.',
            )}
          </p>
          <div className="mt-4 flex gap-2">
            <button type="button" className="btn-ghost flex-1" onClick={() => setPermOpen(false)}>
              {tr('나중에', 'Not now')}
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
              {tr('계속하기', 'Continue')}
            </button>
          </div>
        </Modal>

        {preview && (
          <div className="space-y-2 rounded-2xl bg-[#F7F8FA] p-3">
            <img src={preview.data_url} alt={tr('미리보기', 'Preview')} className="h-36 w-full rounded-xl object-cover" />
            <p className="text-[11px] font-bold text-emerald-700">
              {tr('압축 완료', 'Compressed')}: {preview.orig_kb.toLocaleString()}KB → {preview.comp_kb.toLocaleString()}KB ({preview.saved_pct}% {tr('절감', 'smaller')} · {preview.width}×{preview.height})
            </p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <select className="input py-2.5" value={uploader} onChange={(e) => setUploader(e.target.value)} aria-label={tr('올린 사람', 'Uploader')}>
            {(memberNames.length > 0 ? memberNames : [tr('나', 'Me')]).map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
          <input className="input py-2.5" placeholder={tr('한 줄 추억 메모', 'One-line memory')} value={caption} maxLength={40} onChange={(e) => setCaption(e.target.value)} aria-label={tr('추억 메모', 'Memory note')} />
        </div>
        <p className="text-[10.5px] text-ink-faint">
          {tr('무료: 장소당 3장 · 일정당 30장 / 팀 패스: 무제한·고화질', 'Free: 3 per place · 30 per plan / Team Pass: unlimited, high resolution')}
        </p>
      </div>
    </Sheet>
  );
}

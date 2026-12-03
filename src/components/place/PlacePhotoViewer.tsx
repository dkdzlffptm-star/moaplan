import { X, MapPin, ExternalLink } from 'lucide-react';
import { Modal } from '../ui/Modal';
import type { PlacePhoto } from '../../lib/placePhoto';
import { tr } from '../../lib/i18n';

/**
 * 장소 사진 크게 보기 — 검색 결과의 작은 썸네일을 눌렀을 때.
 * 사진 + 장소명·주소 + 출처를 함께 보여 '다른 가게 사진'으로 오해하지 않게 한다.
 */
export function PlacePhotoViewer({
  photo,
  name,
  address,
  onClose,
}: {
  photo: PlacePhoto | null;
  name: string;
  address?: string;
  onClose: () => void;
}) {
  const src = photo?.fullUrl || photo?.url || '';
  return (
    <Modal open={Boolean(photo?.url)} onClose={onClose} label={tr('장소 사진 크게 보기', 'Place photo')}>
      <div data-testid="place-photo-viewer">
        <div className="relative overflow-hidden rounded-2xl bg-subtle">
          <img
            src={src}
            alt={name}
            referrerPolicy="no-referrer"
            className="max-h-[52dvh] w-full object-contain"
            data-testid="place-photo-viewer-img"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('닫기', 'Close')}
            className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur"
          >
            <X size={17} />
          </button>
        </div>
        <p className="mt-3 text-[15px] font-extrabold leading-snug text-ink">{name}</p>
        {address && (
          <p className="mt-1 flex items-start gap-1 text-[11.5px] leading-relaxed text-ink-mute">
            <MapPin size={11} className="mt-0.5 shrink-0" /> {address}
          </p>
        )}
        <p className="mt-2 text-[10.5px] text-ink-faint">
          {tr('사진 출처', 'Photo')}: {photo?.credit ?? tr('확인되지 않음', 'unknown')}
          {photo?.pageUrl && (
            <a
              href={photo.pageUrl}
              target="_blank"
              rel="noreferrer"
              className="ml-1 inline-flex items-center gap-0.5 font-semibold text-brand underline underline-offset-2"
            >
              {tr('원본 보기', 'Open source')} <ExternalLink size={9} />
            </a>
          )}
        </p>
        <button type="button" onClick={onClose} className="btn-ghost mt-3 w-full py-2.5 text-[13px] font-bold">
          {tr('닫기', 'Close')}
        </button>
      </div>
    </Modal>
  );
}

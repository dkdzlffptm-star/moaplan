import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, Copy, MapPin, Plus, Search, Trash2, X } from 'lucide-react';
import { Sheet } from '../ui/Sheet';
import { Modal } from '../ui/Modal';
import { useToast } from '../ui/Toast';
import { db } from '../../services/db';
import { searchPlaces } from '../../data/places';
import { copyText } from '../../lib/format';
import {
  DRIVER_LANGS,
  DRIVER_PHRASES,
  getDriverLang,
  setDriverLang,
  t,
  useLang,
  useTranslate,
  type DriverLang,
} from '../../lib/i18n';
import { CATEGORY_META, CATEGORY_ORDER, type ItemCategory, type PlanItem } from '../../types';

const CATEGORIES = CATEGORY_ORDER;

export function PlaceSheet({
  open,
  planId,
  dayIndex,
  item,
  defaultTime,
  onClose,
  onSaved,
}: {
  open: boolean;
  planId: string;
  dayIndex: number;
  item?: PlanItem | null;
  defaultTime?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const tr = useTranslate();
  const [step, setStep] = useState<'search' | 'form'>('search');
  const [query, setQuery] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ItemCategory>('food');
  const [time, setTime] = useState('10:00');
  const [address, setAddress] = useState('');
  const [localAddress, setLocalAddress] = useState('');
  const [memo, setMemo] = useState('');
  const [cost, setCost] = useState('');
  const [isCustom, setIsCustom] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [driverOpen, setDriverOpen] = useState(false);
  const [driverLang, setDriverLangState] = useState<DriverLang>(() => getDriverLang());
  useLang();
  const initialRef = useRef('');

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setConfirmDelete(false);
    setLeaveOpen(false);
    if (item) {
      setStep('form');
      setTitle(item.title);
      setCategory(item.category);
      setTime(item.time || '10:00');
      setAddress(item.address);
      setLocalAddress(item.local_address ?? '');
      setMemo(item.memo);
      setCost(item.cost ? String(item.cost) : '');
      setIsCustom(item.is_custom_place);
    } else {
      setStep('search');
      setTitle('');
      setCategory('food');
      setTime(defaultTime || '10:00');
      setAddress('');
      setLocalAddress('');
      setMemo('');
      setCost('');
      setIsCustom(false);
    }
  }, [open, item, defaultTime]);

  // 입력 중 실수로 닫아도 내용이 사라지지 않도록, 시트를 연 시점의 값과 비교한다.
  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      initialRef.current = JSON.stringify([step, title, category, time, address, localAddress, memo, cost]);
    }, 0);
    return () => window.clearTimeout(timer);
    // 값이 바뀔 때마다 초기값을 다시 잡지 않는다(최초 1회만).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, item]);

  const dirty =
    open && step === 'form' && initialRef.current !== '' &&
    initialRef.current !== JSON.stringify([step, title, category, time, address, localAddress, memo, cost]);

  const requestClose = () => {
    if (dirty) setLeaveOpen(true);
    else onClose();
  };

  const results = useMemo(() => searchPlaces(query), [query]);

  const pick = (name: string, cat: ItemCategory, addr: string, custom: boolean) => {
    setTitle(name);
    setCategory(cat);
    setAddress(addr);
    setIsCustom(custom);
    setStep('form');
  };

  const save = async () => {
    if (!title.trim()) {
      toast.show(tr('장소명을 입력해 주세요.', 'Enter a place name.'), 'error');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        category,
        time: time || '10:00',
        address,
        local_address: localAddress.trim(),
        memo,
        cost: Number(cost.replace(/[^0-9]/g, '')) || 0,
        is_custom_place: isCustom,
      };
      if (item) {
        await db.updateItem(item.id, payload);
      } else {
        await db.addItem(planId, { ...payload, day_index: dayIndex });
      }
      toast.show(item ? '장소를 수정했어요.' : '장소를 추가했어요.', 'success');
      onSaved();
      onClose();
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '저장하지 못했어요.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!item) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    try {
      await db.deleteItem(item.id);
      toast.show(tr('장소를 삭제했어요.', 'Place deleted.'));
      onSaved();
      onClose();
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '삭제하지 못했어요.', 'error');
    }
  };

  return (
    <>
    <Sheet
      open={open}
      onClose={requestClose}
      title={item ? '장소 수정' : step === 'search' ? '장소 추가' : '장소 정보'}
      subtitle={step === 'search' ? '검색하거나 내 장소를 직접 입력할 수 있어요.' : '시간과 카테고리를 정리해 두세요.'}
      footer={
        step === 'form' ? (
          <div className="flex gap-2">
            {item && (
              <button
                type="button"
                onClick={remove}
                className={`flex items-center justify-center gap-1 rounded-xl px-4 text-[13px] font-semibold ${
                  confirmDelete ? 'bg-[#FFECEE] text-[#D14343]' : 'bg-[#F2F4F6] text-ink-mute'
                }`}
              >
                <Trash2 size={15} /> {confirmDelete ? '정말 삭제' : '삭제'}
              </button>
            )}
            <button type="button" className="btn-primary flex-1" disabled={saving} onClick={save}>
              {saving ? '저장 중…' : item ? '수정 완료' : '이 장소 추가'}
            </button>
          </div>
        ) : undefined
      }
    >
      {step === 'search' ? (
        <div className="pb-2">
          <div className="relative">
            <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-faint" />
            <input
              className="input pl-10"
              placeholder="장소명, 지역으로 검색 (예: 성수 카페)"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoComplete="off"
            />
          </div>

          <div className="mt-3 space-y-1">
            {query.trim().length > 0 && (
              <button
                type="button"
                onClick={() => pick(query.trim(), 'etc', '', true)}
                className="flex w-full items-center gap-3 rounded-xl border border-dashed border-brand/40 bg-brand-50/50 p-3 text-left"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand/10 text-brand">
                  <Plus size={18} />
                </span>
                <span className="flex-1">
                  <span className="block text-[13.5px] font-bold text-brand-700">‘{query.trim()}’ 내 장소로 직접 입력</span>
                  <span className="text-[11px] text-brand-600/80">지도에 없는 장소도 자유롭게 등록할 수 있어요</span>
                </span>
              </button>
            )}

            {results.map((place) => {
              const meta = CATEGORY_META[place.category];
              return (
                <button
                  key={place.id}
                  type="button"
                  onClick={() => pick(place.name, place.category, place.address, false)}
                  className="flex w-full items-center gap-3 rounded-xl p-3 text-left transition-colors active:bg-[#F7F8FA]"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F7F8FA] text-[16px]">{meta.emoji}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-semibold text-ink">{place.name}</span>
                    <span className="mt-0.5 flex items-center gap-0.5 truncate text-[11px] text-ink-mute">
                      <MapPin size={10} className="shrink-0" /> {place.address}
                    </span>
                  </span>
                  <span className={`chip ${meta.badge}`}>{meta.label}</span>
                </button>
              );
            })}

            {query.trim().length === 0 && (
              <div className="space-y-2 pt-1">
                <p className="text-[11.5px] font-semibold text-ink-mute">자주 찾는 장소</p>
                {['성수', '오사카', '제주'].map((area) => (
                  <button
                    key={area}
                    type="button"
                    onClick={() => setQuery(area)}
                    className="mr-1.5 rounded-full bg-[#F2F4F6] px-3 py-1.5 text-[12px] font-medium text-ink-soft"
                  >
                    {area}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => pick('', 'etc', '', true)}
                  className="mt-2 flex w-full items-center gap-2 rounded-xl border border-[#E9EDF2] p-3 text-[13px] font-semibold text-ink-soft"
                >
                  <Plus size={16} className="text-brand" /> 내 장소 직접 입력
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4 pb-2">
          {!item && (
            <button
              type="button"
              onClick={() => setStep('search')}
              className="-ml-1 flex items-center gap-0.5 text-[12.5px] font-semibold text-ink-mute"
            >
              <ChevronLeft size={15} /> 장소 다시 검색
            </button>
          )}

          <div>
            <label className="label" htmlFor="place-title">
              장소명
            </label>
            <input
              id="place-title"
              className="input"
              placeholder="예) 어니언 성수"
              value={title}
              maxLength={40}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div>
            <span className="label">카테고리</span>
            <div className="grid grid-cols-3 gap-1.5">
              {CATEGORIES.map((cat) => {
                const meta = CATEGORY_META[cat];
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`rounded-xl px-2 py-2.5 text-[12px] font-semibold transition-all ${
                      active ? 'bg-ink text-white shadow-sm' : 'bg-[#F2F4F6] text-ink-soft'
                    }`}
                  >
                    {meta.emoji} {meta.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label" htmlFor="place-time">
                시간
              </label>
              <input id="place-time" type="time" className="input px-3" value={time} onChange={(e) => setTime(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="place-cost">
                예상 비용 <span className="font-normal text-ink-faint">(원)</span>
              </label>
              <input
                id="place-cost"
                className="input px-3 text-right"
                inputMode="numeric"
                placeholder="0"
                value={cost}
                onChange={(e) => setCost(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="label" htmlFor="place-address">
              주소 <span className="font-normal text-ink-faint">(선택)</span>
            </label>
            <input
              id="place-address"
              className="input"
              placeholder="지도 검색용 주소"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </div>

          <div>
            <label className="label" htmlFor="place-local-address">
              현지어 주소 <span className="font-normal text-ink-faint">(선택 · 해외에서 기사님께 보여줄 때)</span>
            </label>
            <input
              id="place-local-address"
              className="input"
              placeholder="예) 大阪市中央区難波1-2-3 / 1-2-3 Namba, Osaka"
              value={localAddress}
              onChange={(e) => setLocalAddress(e.target.value)}
              data-testid="place-local-address"
            />
          </div>

          {(title.trim() || address.trim() || localAddress.trim()) && (
            <button
              type="button"
              onClick={() => setDriverOpen(true)}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0B1220] py-2.5 text-[12.5px] font-bold text-white"
              data-testid="place-driver-view"
            >
              🚕 {t('driver.entry')}
            </button>
          )}

          <div>
            <label className="label" htmlFor="place-memo">
              메모 <span className="font-normal text-ink-faint">(선택)</span>
            </label>
            <textarea
              id="place-memo"
              className="input min-h-[64px] resize-none"
              placeholder="예) 웨이팅 30분, 2층 창가 자리"
              value={memo}
              maxLength={160}
              onChange={(e) => setMemo(e.target.value)}
            />
          </div>

          {isCustom && (
            <p className="rounded-xl bg-[#FFF8EC] p-2.5 text-[11px] leading-relaxed text-[#8A5A12]">
              직접 입력한 장소는 자유 핀으로 저장돼요. 지도 검색이 되지 않을 수 있어요.
            </p>
          )}
        </div>
      )}
    </Sheet>

    <Modal open={leaveOpen} onClose={() => setLeaveOpen(false)} label="작성 중인 내용">
      <h2 className="text-[16.5px] font-bold text-ink">작성 중인 내용이 있어요</h2>
      <p className="mt-1 text-[12px] leading-relaxed text-ink-mute">
        지금 닫으면 방금 입력한 장소명·시간·메모가 저장되지 않고 사라져요.
      </p>
      <div className="mt-4 flex gap-2">
        <button type="button" className="btn-ghost flex-1" onClick={() => setLeaveOpen(false)}>
          계속 작성
        </button>
        <button
          type="button"
          className="flex-1 rounded-xl bg-[#FFF1F2] py-3 text-[13px] font-bold text-[#D14343]"
          onClick={() => {
            setLeaveOpen(false);
            onClose();
          }}
          data-testid="place-discard"
        >
          작성 취소
        </button>
      </div>
    </Modal>

    {driverOpen && (
      <DriverScreen
        open
        title={title}
        address={address}
        localAddress={localAddress}
        coords={{ lat: item?.lat ?? null, lng: item?.lng ?? null }}
        time={time}
        lang={driverLang}
        onLang={(next) => {
          setDriverLangState(next);
          setDriverLang(next);
        }}
        onClose={() => setDriverOpen(false)}
        onCopied={() => toast.show(t('driver.copied'), 'success')}
      />
    )}
    </>
  );
}

/**
 * '기사님께 보여주기' 큰 글씨 화면.
 * 장소명·주소는 입력한 그대로 두고, 안내 문구만 8개 언어로 바꿔 보여 준다.
 * 해외여행(일본·대만·중국·베트남·태국·인도네시아)과 국내(한국어) 모두 한 화면에서 전환.
 */
function DriverScreen({
  open,
  title,
  address,
  localAddress,
  coords,
  time,
  lang,
  onLang,
  onClose,
  onCopied,
}: {
  open: boolean;
  title: string;
  address: string;
  localAddress: string;
  coords: { lat: number | null; lng: number | null };
  time: string;
  lang: DriverLang;
  onLang: (next: DriverLang) => void;
  onClose: () => void;
  onCopied: () => void;
}) {
  if (!open) return null;
  const phrase = DRIVER_PHRASES[lang];
  const place = title.trim() || phrase.placeLabel;
  // 현지어 주소를 적어 두었으면 그것부터, 없으면 평소 주소를 보여 준다.
  const local = localAddress.trim();
  const plain = address.trim();
  const lines = [phrase.please, place, local || plain, `${phrase.arrival} ${time}`].filter(Boolean);
  const mapQuery =
    typeof coords.lat === 'number' && typeof coords.lng === 'number'
      ? `${coords.lat},${coords.lng}`
      : local || plain || place;
  const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(mapQuery)}&travelmode=driving`;
  // 글자 높이가 큰 태국어·베트남어 성조가 잘리지 않도록 언어별로 넉넉한 줄 간격을 준다.
  // 태국어·베트남어 성조와 일본어·중국어 문장부호가 잘리지 않도록 넉넉한 줄 간격을 준다.
  const tallScript = lang !== 'ko' && lang !== 'en';
  return (
    <div
      className="fixed inset-0 z-[980] flex flex-col bg-white"
      role="dialog"
      aria-modal="true"
      aria-label={t('driver.hint')}
      data-testid="driver-screen"
    >
      <div className="flex items-center justify-between px-3 pb-1 pt-[calc(env(safe-area-inset-top,0px)+10px)]">
        <p className="text-[11.5px] font-bold text-ink-faint">{t('driver.hint')}</p>
        <button
          type="button"
          onClick={onClose}
          className="rounded-full p-2 text-ink-soft active:bg-[#F2F4F6]"
          aria-label={t('common.close')}
        >
          <X size={20} />
        </button>
      </div>

      <div className="no-scrollbar flex gap-1.5 overflow-x-auto px-3 pb-2" role="group" aria-label="Language">
        {DRIVER_LANGS.map((item) => {
          const on = item.code === lang;
          return (
            <button
              key={item.code}
              type="button"
              onClick={() => onLang(item.code)}
              aria-pressed={on}
              data-testid={`driver-lang-${item.code}`}
              className={`flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1.5 text-[11.5px] font-bold transition-colors ${
                on ? 'bg-ink text-white' : 'bg-[#F2F4F6] text-ink-soft'
              }`}
            >
              <span className={`text-[9.5px] font-extrabold ${on ? 'text-white/70' : 'text-ink-faint'}`}>{item.short}</span>
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="flex min-h-0 flex-1 flex-col justify-center gap-3 px-5 pb-[calc(env(safe-area-inset-bottom,0px)+16px)]">
        <p
          lang={lang}
          className={`text-[17px] font-bold leading-relaxed text-brand ${tallScript ? 'leading-[1.8]' : ''}`}
          data-testid="driver-phrase"
        >
          {phrase.please}
        </p>
        <p className="break-keep text-[34px] font-black leading-[1.25] text-ink">{place}</p>
        {local ? (
          <div>
            <p lang={lang} className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-faint">
              {phrase.addressLabel}
            </p>
            <p lang={lang} className="break-words text-[23px] font-bold leading-[1.5] text-ink">
              {local}
            </p>
            {plain && plain !== local && (
              <p className="mt-1 break-words text-[13px] leading-relaxed text-ink-mute">{plain}</p>
            )}
          </div>
        ) : (
          <p className={`break-words text-[21px] font-bold leading-[1.5] text-ink-soft ${tallScript ? 'leading-[1.75]' : ''}`}>
            {plain || phrase.addressHint}
          </p>
        )}
        {!local && lang !== 'ko' && (
          <p
            className="rounded-xl bg-[#FFF9EC] px-3 py-2 text-[11.5px] font-semibold leading-relaxed text-[#7A5A12]"
            data-testid="driver-local-address-hint"
          >
            {t('driver.localEmpty')}
          </p>
        )}
        <p lang={lang} className="text-[15px] font-semibold text-ink-mute">
          {phrase.arrival} {time}
        </p>
        <div className="flex flex-wrap gap-2">
          <a
            href={mapsUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-xl bg-[#EEF5FF] px-3 py-2 text-[11.5px] font-bold text-brand"
            data-testid="driver-maps"
          >
            <MapPin size={13} /> {t('driver.openMaps')}
          </a>
          <span className="inline-flex items-center rounded-xl bg-[#F7F8FA] px-3 py-2 text-[10.5px] font-medium text-ink-faint">
            {t('driver.langNote')}
          </span>
        </div>
      </div>

      <div className="px-4 pb-[calc(env(safe-area-inset-bottom,0px)+14px)]">
        <button
          type="button"
          onClick={() => {
            void copyText(lines.join('\n')).then((ok) => {
              if (ok) onCopied();
            });
          }}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0B1220] py-3 text-[13px] font-bold text-white"
          data-testid="driver-copy"
        >
          <Copy size={15} /> {t('driver.copy')}
        </button>
      </div>
    </div>
  );
}

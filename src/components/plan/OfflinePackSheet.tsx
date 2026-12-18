import { useMemo, useState } from 'react';
import {
  Check,
  CloudDownload,
  CloudOff,
  Crown,
  Download,
  ExternalLink,
  FileCode2,
  Lock,
  MapPin,
  Plane,
  RefreshCw,
  ShieldAlert,
  Ticket,
  Trash2,
} from 'lucide-react';
import { Sheet } from '../ui/Sheet';
import { useToast } from '../ui/Toast';
import { SamplePreviewSheet } from './SamplePreviewSheet';
import { useTranslate } from '../../lib/i18n';
import type { Expense, Member, Plan, PlanItem } from '../../types';
import {
  buildOfflinePack,
  deleteOfflinePack,
  downloadOfflinePackHtml,
  formatBytes,
  notifyOfflinePackChanged,
  offlinePackSignature,
  saveOfflinePack,
  type OfflinePack,
} from '../../lib/offlinePack';

function fmtSaved(iso: string): string {
  try {
    return new Date(iso).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch {
    return iso;
  }
}

/**
 * 오프라인 팩 시트 — 무료는 '담기는 것' 비교와 미리보기를 보여 주고 저장에서 패스로 연결한다.
 * 패스(베타 체험 포함)는 원클릭 저장, HTML 뷰어 다운로드, 삭제까지 이 시트에서 끝난다.
 */
export function OfflinePackSheet({
  open,
  onClose,
  plan,
  items,
  expenses,
  members,
  pro,
  savedPack,
  userId,
  onSaved,
  onOpenPack,
  onPreview,
  onUpgrade,
}: {
  open: boolean;
  onClose: () => void;
  plan: Plan;
  items: PlanItem[];
  expenses: Expense[];
  members: Member[];
  pro: boolean;
  savedPack: OfflinePack | null;
  userId: string;
  onSaved: (pack: OfflinePack) => void;
  onOpenPack: () => void;
  onPreview: (pack: OfflinePack) => void;
  onUpgrade: () => void;
}) {
  const trText = useTranslate();
  const toast = useToast();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  /* v23.71 ① — 예시 데이터로 만든 오프라인 팩 견본 모달 */
  const [sampleOpen, setSampleOpen] = useState(false);

  const built = useMemo(() => buildOfflinePack(plan, items, expenses, members, '', userId), [plan, items, expenses, members, userId]);
  const pinCount = built.pins.length;
  const flightCount = built.flights.length;
  const coordCount = built.days.reduce((sum, d) => sum + d.stops.filter((s) => s.lat != null).length, 0);
  const bytesNow = useMemo(() => {
    try {
      return new TextEncoder().encode(JSON.stringify(built)).length;
    } catch {
      return 0;
    }
  }, [built]);

  /**
   * 저장한 팩과 지금 일정이 다른지 — 여행 중 일정을 고치고 다시 저장하지 않은 채
   * 비행기에 타면 현지에서 옛 일정을 보게 된다. 내용이 달라졌으면 저장 시트에서 바로 알린다.
   */
  const stale = Boolean(savedPack) && offlinePackSignature(savedPack as never) !== offlinePackSignature(built as never);

  const doSave = () => {
    setBusy(true);
    const pack = { ...built, savedAt: new Date().toISOString(), savedBy: members.find((m) => m.is_me)?.name ?? '', userId };
    const result = saveOfflinePack(pack);
    setBusy(false);
    if (!result.ok) {
      toast.show(
        result.error === 'too-large'
          ? trText('팩이 너무 커요. 장소 메모를 줄인 뒤 다시 저장해 주세요.', 'This pack is too large. Shorten place notes and try again.')
          : trText('기기에 저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.', "Couldn't save on this device. Check the browser storage."),
        'error',
      );
      return;
    }
    notifyOfflinePackChanged();
    onSaved(pack);
    toast.show(
      trText(
        `오프라인 팩 저장 완료 · ${formatBytes(result.bytes)}. 인터넷이 끊겨도 일정 화면에서 바로 열려요.`,
        `Offline pack saved · ${formatBytes(result.bytes)}. It opens from the plan even without internet.`,
      ),
      'success',
    );
  };

  const doHtml = () => {
    const pack = savedPack ?? { ...built, savedAt: new Date().toISOString() };
    const ok = downloadOfflinePackHtml(pack);
    toast.show(
      ok
        ? trText('HTML 파일을 저장했어요. 파일 앱에서 열면 인터넷 없이 볼 수 있어요.', 'HTML file saved. Open it from Files to view offline.')
        : trText('파일을 만들지 못했어요. 브라우저 다운로드 설정을 확인해 주세요.', "Couldn't create the file. Check the browser download settings."),
      ok ? 'success' : 'error',
    );
  };

  const doDelete = () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    deleteOfflinePack(plan.id);
    notifyOfflinePackChanged();
    setConfirmDelete(false);
    toast.show(trText('오프라인 팩을 지웠어요. 일정 원본은 그대로예요.', 'Offline pack deleted. The original plan is untouched.'));
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={trText('오프라인 팩', 'Offline pack')}
      subtitle={trText('비행기·지하철에서도 이 일정을 통째로 열어요.', 'Open the whole plan even on a plane or underground.')}
    >
      <div className="space-y-3 pb-2" data-testid="offline-pack-sheet">
        <div className="rounded-2xl border border-[#DCE7F7] bg-[#F4F9FF] p-3.5">
          <div className="flex items-center gap-1.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-[#1B6BE8] shadow-sm">
              <CloudDownload size={16} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-extrabold text-ink">{trText('이 일정이 그대로 담겨요', 'Everything in this plan goes in')}</p>
              <p className="text-[10.5px] font-semibold text-ink-mute">
                {trText(`약 ${formatBytes(bytesNow)} · 사진은 담지 않아요`, `About ${formatBytes(bytesNow)} · photos are not included`)}
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-white px-2 py-1 text-[10px] font-extrabold text-[#1B6BE8]">
              {pro ? trText('패스 사용 중', 'Pass active') : trText('팀 패스', 'Team Pass')}
            </span>
          </div>
          <ul className="mt-2.5 grid grid-cols-2 gap-1.5 text-[11px] text-ink-soft">
            <li className="flex items-center gap-1.5">
              <Check size={11} className="text-[#1B6BE8]" /> {trText(`타임라인 ${items.length}개`, `${items.length} stops`)}
            </li>
            <li className="flex items-center gap-1.5">
              <MapPin size={11} className="text-[#1B6BE8]" /> {trText(`현지어 주소·좌표`, 'Local addresses & pins')}
            </li>
            <li className="flex items-center gap-1.5">
              <Lock size={11} className="text-[#1B6BE8]" /> {trText(`고정 정보 ${pinCount}개`, `${pinCount} pinned items`)}
            </li>
            <li className="flex items-center gap-1.5">
              <Plane size={11} className="text-[#1B6BE8]" /> {trText(`항공편 ${flightCount}개`, `${flightCount} flights`)}
            </li>
            <li className="flex items-center gap-1.5">
              <FileCode2 size={11} className="text-[#1B6BE8]" /> {trText('동선 스케치', 'Route sketch')}
            </li>
            <li className="flex items-center gap-1.5">
              <Ticket size={11} className="text-[#1B6BE8]" /> {trText('바우처 번호', 'Voucher codes')}
            </li>
          </ul>
          {coordCount === 0 && (
            <p className="mt-2 rounded-lg bg-white px-2.5 py-1.5 text-[10.5px] leading-relaxed text-ink-mute">
              {trText(
                '지도 좌표가 있는 장소가 없어 동선 스케치는 비어 있어요. 장소에 지도 위치를 지정하면 함께 담겨요.',
                'No stop has map coordinates yet, so the route sketch stays empty. Add a map location to include it.',
              )}
            </p>
          )}
        </div>

        {savedPack ? (
          <div className="rounded-2xl border border-[#BFE8D2] bg-[#E8F7EF]/60 p-3.5" data-testid="offline-pack-saved">
            <p className="flex items-center gap-1.5 text-[12.5px] font-extrabold text-[#0F8A4B]">
              <Check size={13} strokeWidth={3} /> {trText('이 기기에 저장돼 있어요', 'Saved on this device')}
            </p>
            <p className="mt-0.5 text-[11px] text-ink-soft">
              {fmtSaved(savedPack.savedAt)} · {trText(`장소 ${savedPack.placeCount}곳 · ${savedPack.days.length}일`, `${savedPack.placeCount} places · ${savedPack.days.length} days`)}
            </p>
            {stale && (
              <div className="mt-2 rounded-xl border border-[#F3DFB8] bg-[#FFF8EC] px-2.5 py-2" data-testid="offline-pack-stale">
                <p className="text-[11px] font-bold text-[#8A5A12]">
                  {trText('저장한 뒤 일정이 바뀌었어요', 'The plan changed after you saved')}
                </p>
                <p className="mt-0.5 text-[10.5px] leading-relaxed text-[#8A5A12]/80">
                  {pro
                    ? trText('지금 일정으로 새로 저장하면 현지에서 최신 일정을 볼 수 있어요.', 'Save again to see the latest plan offline.')
                    : trText('팀 패스로 다시 저장하면 최신 일정이 담겨요.', 'Team Pass can refresh this pack with the latest plan.')}
                </p>
              </div>
            )}
            <div className="mt-2.5 grid grid-cols-2 gap-1.5">
              <button type="button" className="btn-primary py-2.5 text-[12px]" onClick={onOpenPack} data-testid="offline-pack-open">
                <ExternalLink size={13} /> {trText('오프라인으로 열기', 'Open offline')}
              </button>
              <button
                type="button"
                onClick={doHtml}
                className="flex items-center justify-center gap-1 rounded-xl bg-white py-2.5 text-[12px] font-bold text-ink-soft ring-1 ring-[#E5E8EB]"
                data-testid="offline-pack-html"
              >
                <Download size={13} /> HTML 파일
              </button>
            </div>
            <div className="mt-1.5 flex items-center gap-2">
              {pro ? (
                <button
                  type="button"
                  onClick={doSave}
                  className="flex items-center gap-1 text-[11px] font-bold text-[#0F8A4B] underline underline-offset-2"
                  data-testid="offline-pack-resave"
                >
                  <RefreshCw size={11} /> {trText('지금 일정으로 새로 저장', 'Refresh with current plan')}
                </button>
              ) : (
                <span className="text-[10.5px] text-ink-mute">{trText('새로 저장은 팀 패스 전용이에요', 'Re-saving needs the Team Pass')}</span>
              )}
              <button
                type="button"
                onClick={doDelete}
                className={`ml-auto flex items-center gap-1 text-[11px] font-bold ${confirmDelete ? 'text-[#D14343]' : 'text-ink-faint'}`}
                data-testid="offline-pack-delete"
              >
                <Trash2 size={11} /> {confirmDelete ? trText('정말 지우기', 'Really delete') : trText('지우기', 'Delete')}
              </button>
            </div>
          </div>
        ) : pro ? (
          <div className="space-y-2">
            <button type="button" className="btn-primary" onClick={doSave} disabled={busy} data-testid="offline-pack-save">
              <CloudDownload size={16} /> {busy ? trText('저장 중…', 'Saving…') : trText('이 기기에 원클릭 저장', 'Save on this device')}
            </button>
            <button
              type="button"
              onClick={() => onPreview(built)}
              className="btn-ghost w-full py-2.5 text-[12px]"
              data-testid="offline-pack-preview"
            >
              <ExternalLink size={13} /> {trText('저장될 화면 미리보기', 'Preview what gets saved')}
            </button>
          </div>
        ) : (
          <div className="space-y-2" data-testid="offline-pack-gate">
            <div className="rounded-2xl border border-[#F5E0AE] bg-[#FFF9EC] p-3">
              <p className="flex items-center gap-1.5 text-[12px] font-extrabold text-[#7A5A12]">
                <Crown size={13} /> {trText('저장·HTML 파일은 팀 패스에 포함돼요', 'Saving and HTML export are part of Team Pass')}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-[#7A5A12]/90">
                {trText(
                  '무료로도 일정·지도·공유·N빵·AI 10초 코스는 그대로 써요. 팀 패스는 "인터넷이 끊겼을 때"를 위한 기능이고, 지금은 베타라 무료예요(정식 출시 후 3,900원 1회).',
                  'Plans, maps, sharing, splitting and AI courses stay free. Team Pass covers when the internet drops — free during the beta (₩3,900 once after launch).',
                )}
              </p>
            </div>
            <button type="button" className="btn-primary" onClick={onUpgrade} data-testid="offline-pack-upgrade">
              <Crown size={16} /> {trText('팀 패스로 저장하기 (베타 무료)', 'Save with Team Pass (free in beta)')}
            </button>
            <button
              type="button"
              onClick={() => onPreview(built)}
              className="btn-ghost w-full py-2.5 text-[12px]"
              data-testid="offline-pack-preview"
            >
              <ExternalLink size={13} /> {trText('먼저 미리보기 (무료)', 'Preview first (free)')}
            </button>
            {/* v23.71 ① — 지금 일정이 아닌 **예시 데이터** 견본(저장하면 어떤 화면·파일이 되는지) */}
            <button
              type="button"
              onClick={() => setSampleOpen(true)}
              className="flex min-h-[36px] w-full items-center justify-center gap-1 rounded-xl bg-[#F7F8FA] px-2 text-[11px] font-bold text-ink-soft ring-1 ring-[#E7EBF0] active:bg-[#EEF1F5]"
              data-testid="offline-pack-sample"
            >
              {trText('샘플 견본 보기 (예시 데이터)', 'See a sample (example data)')}
            </button>
            <p className="text-center text-[10px] text-ink-faint">
              {trText('베타 기간에는 결제 없이 체험할 수 있어요.', 'During beta you can try it with no payment.')}
            </p>
          </div>
        )}

        <div className="rounded-xl bg-[#F7F8FA] p-2.5">
          <p className="flex items-start gap-1.5 text-[10.5px] leading-relaxed text-ink-mute">
            <ShieldAlert size={12} className="mt-0.5 shrink-0 text-[#B3760A]" />
            {trText(
              '사본에는 숙소 비밀번호·예약번호가 담겨요. 파일을 다른 사람에게 보내지 말고, 여행이 끝나면 지워 주세요.',
              'The copy holds door codes and booking numbers. Do not share the file, and delete it after the trip.',
            )}
          </p>
        </div>

        {!savedPack && (
          <p className="flex items-center justify-center gap-1 text-[10px] text-ink-faint">
            <CloudOff size={11} /> {trText('서비스 워커가 앱을 캐시해, 비행기 모드에서도 앱이 열려요.', 'The service worker caches the app so it opens in airplane mode.')}
          </p>
        )}
      </div>
      <SamplePreviewSheet open={sampleOpen} initial="offline" onClose={() => setSampleOpen(false)} onTryPass={() => onUpgrade()} />
    </Sheet>
  );
}

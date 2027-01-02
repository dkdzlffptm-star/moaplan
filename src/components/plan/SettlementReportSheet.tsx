import { useMemo } from 'react';
import {
  ArrowRight,
  Check,
  Crown,
  Download,
  FileSpreadsheet,
  Printer,
  ReceiptText,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { Sheet } from '../ui/Sheet';
import { useToast } from '../ui/Toast';
import { useTranslate } from '../../lib/i18n';
import type { Expense, Member, Plan, SettledTransfer } from '../../types';
import {
  buildSettlementReport,
  downloadSettlementCsv,
  formatMoney,
  printSettlementReport,
} from '../../lib/settlementReport';
import { isAutoGuestName, memberDisplayNames } from '../../lib/format';

/**
 * 다통화 정산 리포트 시트.
 * 무료 사용자도 리포트 전체를 미리 볼 수 있고, 내보내기(CSV·PDF)에서만 팀 패스로 연결한다.
 */
export function SettlementReportSheet({
  open,
  onClose,
  plan,
  members,
  expenses,
  account,
  pro,
  settled,
  onUpgrade,
}: {
  open: boolean;
  onClose: () => void;
  plan: Plan;
  members: Member[];
  expenses: Expense[];
  account: string;
  pro: boolean;
  settled: Record<string, SettledTransfer>;
  onUpgrade: () => void;
}) {
  const tr = useTranslate();
  const toast = useToast();
  const report = useMemo(
    () => buildSettlementReport({ plan, members, expenses, account, settled }),
    [plan, members, expenses, account, settled],
  );
  const foreign = report.currencies.filter((c) => c.code !== 'KRW');
  /** 리포트도 화면과 같은 이름으로 — 자동 이름(`게스트8983`)은 `이름 미정`(v23.29). */
  const names = useMemo(() => {
    const map = memberDisplayNames(members);
    // 내 줄은 이름을 정하지 않았어도 '나' — 리포트에서 자기 이름만 '이름 미정'이면 어색하다(v23.29).
    members.forEach((m) => {
      if (m.is_me && isAutoGuestName(m.name)) map[m.id] = tr('나', 'Me');
    });
    return map;
  }, [members, tr]);
  const nm = (id: string, fallback: string) => names[id] ?? fallback;

  const onCsv = () => {
    if (!pro) {
      onUpgrade();
      return;
    }
    const ok = downloadSettlementCsv(report);
    toast.show(
      ok
        ? tr('엑셀용 CSV를 내려받았어요. 엑셀에서 바로 열려요.', 'CSV downloaded. It opens straight in Excel.')
        : tr('CSV를 만들지 못했어요. 브라우저 다운로드 설정을 확인해 주세요.', "Couldn't create the CSV. Check the browser download settings."),
      ok ? 'success' : 'error',
    );
  };

  const onPrint = () => {
    if (!pro) {
      onUpgrade();
      return;
    }
    const ok = printSettlementReport(report);
    toast.show(
      ok
        ? tr('인쇄 창을 열었어요. "PDF로 저장"을 고르면 파일로 남아요.', 'Print window opened. Choose "Save as PDF" to keep a file.')
        : tr('인쇄 창이 차단됐어요. 팝업을 허용한 뒤 다시 눌러 주세요.', 'The print window was blocked. Allow pop-ups and try again.'),
      ok ? 'success' : 'error',
    );
  };

  const footer = (
    <div className="space-y-1.5">
      {pro ? (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn-primary py-3 text-[12.5px]" onClick={onCsv} data-testid="report-csv">
            <FileSpreadsheet size={15} /> {tr('엑셀 CSV', 'Excel CSV')}
          </button>
          <button
            type="button"
            className="flex items-center justify-center gap-1.5 rounded-xl bg-ink py-3 text-[12.5px] font-bold text-white"
            onClick={onPrint}
            data-testid="report-print"
          >
            <Printer size={15} /> {tr('PDF · 인쇄', 'PDF · Print')}
          </button>
        </div>
      ) : (
        <div className="space-y-2" data-testid="report-gate">
          <button type="button" className="btn-primary" onClick={onUpgrade} data-testid="report-upgrade">
            <Crown size={16} /> {tr('팀 패스로 내보내기 (베타 무료)', 'Export with Team Pass (free in beta)')}
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onCsv}
              className="flex items-center justify-center gap-1 rounded-xl bg-[#F2F4F6] py-2.5 text-[11.5px] font-bold text-ink-soft"
              data-testid="report-csv"
            >
              <Download size={13} /> {tr('CSV (패스)', 'CSV (pass)')}
            </button>
            <button
              type="button"
              onClick={onPrint}
              className="flex items-center justify-center gap-1 rounded-xl bg-[#F2F4F6] py-2.5 text-[11.5px] font-bold text-ink-soft"
            >
              <Printer size={13} /> {tr('PDF (패스)', 'PDF (pass)')}
            </button>
          </div>
          <p className="text-center text-[10px] leading-relaxed text-ink-faint">
            {tr('미리보기는 무료예요. 내보내기만 팀 패스에 포함돼요 · 베타 · 실결제 없음 · 30일 체험', 'Preview is free. Only export needs the pass · beta · no real payment · 30-day trial')}
          </p>
        </div>
      )}
      {pro && (
        <p className="flex items-center justify-center gap-1 text-[10px] text-ink-faint">
          <Check size={10} /> {tr('엑셀·한글 모두에서 깨지지 않게 UTF-8로 저장해요.', 'Saved as UTF-8 so Excel and Hangul apps open it cleanly.')}
        </p>
      )}
    </div>
  );

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={tr('다통화 정산 리포트', 'Multi-currency settlement report')}
      subtitle={tr('통화별 합계·환율·최소 이체를 한 장으로 정리했어요.', 'Currency totals, rates and fewest transfers on one page.')}
      footer={footer}
    >
      <div className="space-y-3 pb-2" data-testid="settlement-report-sheet">
        <div className="rounded-2xl border border-brand-200 bg-brand-50/60 p-3.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[10.5px] font-extrabold tracking-wide text-brand">MOAPLAN · TEAM PASS</p>
              <h3 className="truncate text-[15px] font-extrabold text-ink">{report.title}</h3>
              <p className="mt-0.5 text-[10.5px] text-ink-mute">
                {report.period}
                {report.destination ? ` · ${report.destination}` : ''} · {tr(`참여자 ${report.memberCount}명`, `${report.memberCount} members`)}
              </p>
            </div>
            <span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-extrabold ${pro ? 'bg-[#E8F7EF] text-[#0B6E3B]' : 'bg-[#FFF3D6] text-[#7A5200]'}`}>
              {pro ? tr('패스 사용 중', 'Pass active') : tr('미리보기', 'Preview')}
            </span>
          </div>
          <div className="mt-2.5 grid grid-cols-3 gap-1.5">
            <div className="rounded-xl bg-white px-2 py-1.5">
              <p className="text-[9.5px] font-bold text-ink-faint">{tr('총 지출', 'Total')}</p>
              <p className="tnum text-[12.5px] font-extrabold text-ink">{formatMoney(report.totalKrw)}</p>
            </div>
            <div className="rounded-xl bg-white px-2 py-1.5">
              <p className="text-[9.5px] font-bold text-ink-faint">{tr('1인당 평균', 'Per person')}</p>
              <p className="tnum text-[12.5px] font-extrabold text-ink">{formatMoney(report.perPerson)}</p>
            </div>
            <div className="rounded-xl bg-white px-2 py-1.5">
              <p className="text-[9.5px] font-bold text-ink-faint">{tr('통화', 'Currencies')}</p>
              <p className="tnum text-[12.5px] font-extrabold text-ink">{report.currencies.length}종</p>
            </div>
          </div>
          {foreign.length > 0 ? (
            <div className="mt-2 space-y-1" data-testid="report-currency-rows">
              {report.currencies.map((c) => (
                <div key={c.code} className="flex items-center justify-between gap-2 rounded-lg bg-white/80 px-2 py-1 text-[10.5px]">
                  <span className="font-bold text-ink-soft">
                    {c.code} {c.symbol} <span className="font-normal text-ink-faint">· {c.count}건</span>
                  </span>
                  <span className="tnum text-ink-mute">
                    {c.originalTotal.toLocaleString('ko-KR', { maximumFractionDigits: 2 })} {c.symbol}
                    {c.code !== 'KRW' ? (
                      <span className="ml-1 text-[9.5px] text-ink-faint">
                        (1{c.code} = {c.rate.toLocaleString('ko-KR')}원)
                      </span>
                    ) : null}
                    <span className="ml-1.5 font-bold text-ink">= {formatMoney(c.krwTotal)}</span>
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-2 rounded-lg bg-white/80 px-2 py-1.5 text-[10.5px] text-ink-mute">
              {tr('원화만 기록돼 있어요. 해외 지출을 현지 통화로 넣으면 통화별 환율이 함께 정리돼요.', 'All in KRW. Log overseas spending in local currency to see per-currency rates.')}
            </p>
          )}
        </div>

        <div className="card p-3.5">
          <h3 className="flex items-center gap-1.5 text-[12.5px] font-extrabold text-ink">
            <ReceiptText size={14} className="text-brand" /> {tr('최소 이체로 정산', 'Settle with fewest transfers')}
          </h3>
          {report.transfers.length === 0 ? (
            <p className="mt-1.5 text-[11.5px] text-ink-mute">{tr('서로 낼 돈이 같아 이체할 금액이 없어요.', 'Everyone is even — nothing to transfer.')}</p>
          ) : (
            <div className="mt-1.5 divide-y divide-[#F2F4F6]" data-testid="report-transfer-rows">
              {report.transfers.map((t) => (
                <div key={`${t.from_id}>${t.to_id}`} className={`flex items-center gap-1.5 py-1.5 text-[11.5px] ${t.done ? 'opacity-60' : ''}`}>
                  <span className="font-semibold text-ink">{nm(t.from_id, t.from_name)}</span>
                  <ArrowRight size={10} className="text-ink-faint" />
                  <span className="font-semibold text-ink">{nm(t.to_id, t.to_name)}</span>
                  <span className="ml-auto font-extrabold text-brand">{formatMoney(t.amount)}</span>
                  <span className={`ml-1 rounded px-1 py-0.5 text-[9px] font-bold ${t.done ? 'bg-[#E8F7EF] text-[#0B6E3B]' : 'bg-[#FFF1F2] text-[#B92F2F]'}`}>
                    {/* v23.204 ④ — 축약 '전'(송금 전?)은 잘린 글자처럼 읽힌다 → SplitTab 과 같은 '송금 전'. */}
                    {t.done ? tr('완료', 'Sent') : tr('송금 전', 'Due')}
                  </span>
                </div>
              ))}
            </div>
          )}
          {report.account ? (
            <p className="mt-1 text-[10px] text-ink-mute">{tr(`받을 계좌 · ${report.account}`, `Account · ${report.account}`)}</p>
          ) : null}
        </div>

        <div className="card p-3.5">
          <h3 className="flex items-center gap-1.5 text-[12.5px] font-extrabold text-ink">
            <Users size={14} className="text-brand" /> {tr('참여자별 정산', 'By member')}
          </h3>
          <div className="mt-1.5 overflow-hidden rounded-xl border border-[#EEF1F5]">
            <div className="grid grid-cols-[1fr_62px_62px_62px] bg-[#F7F8FA] px-2 py-1.5 text-[9.5px] font-bold text-ink-mute">
              <span>{tr('이름', 'Name')}</span>
              <span className="text-right">{tr('냄', 'Paid')}</span>
              <span className="text-right">{tr('부담', 'Share')}</span>
              <span className="text-right">{tr('잔액', 'Balance')}</span>
            </div>
            <div className="divide-y divide-[#F2F4F6]" data-testid="report-member-rows">
              {report.members.map((m) => (
                <div key={m.id} className="grid grid-cols-[1fr_62px_62px_62px] items-center px-2 py-1.5 text-[10.5px]">
                  <span className="truncate font-semibold text-ink">{nm(m.id, m.name)}</span>
                  <span className="tnum text-right text-ink-soft">{m.paid.toLocaleString('ko-KR')}</span>
                  <span className="tnum text-right text-ink-soft">{m.share.toLocaleString('ko-KR')}</span>
                  <span className={`tnum text-right font-extrabold ${m.balance < 0 ? 'text-[#B92F2F]' : m.balance > 0 ? 'text-[#0B6E3B]' : 'text-ink-faint'}`}>
                    {m.balance > 0 ? '+' : ''}
                    {m.balance.toLocaleString('ko-KR')}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <p className="mt-1.5 text-[9.5px] text-ink-faint">
            {tr('잔액 +는 받을 돈, -는 보낼 돈이에요. 원 단위 미만은 반올림했어요.', 'Positive is to receive, negative is to pay. Below 1 KRW is rounded.')}
          </p>
        </div>

        <div className="card p-3.5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-[12.5px] font-extrabold text-ink">
              <Wallet size={14} className="text-brand" /> {tr('지출 상세', 'Expenses')}
            </h3>
            <span className="text-[10.5px] font-semibold text-ink-mute">{tr(`${report.expenses.length}건`, `${report.expenses.length} items`)}</span>
          </div>
          <div className="mt-1.5 max-h-56 space-y-1 overflow-y-auto">
            {report.expenses.length === 0 && <p className="py-3 text-center text-[12px] text-ink-mute" data-testid="report-expenses-empty">{tr('기록된 지출이 없어요.', 'No expenses yet.')}</p>}
            {report.expenses.map((e) => (
              <div key={e.no} className="flex items-center gap-2 rounded-lg bg-[#FBFCFD] px-2 py-1.5">
                <span className="w-4 shrink-0 text-[9.5px] text-ink-faint">{e.no}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] font-semibold text-ink">{e.title}</p>
                  <p className="truncate text-[9.5px] text-ink-faint">
                    {e.date} · {e.payer} · {e.mode}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="tnum text-[11px] font-extrabold text-ink">{formatMoney(e.krw)}</p>
                  {e.currency !== 'KRW' ? (
                    <p className="tnum text-[9px] text-ink-faint">
                      {e.originalAmount.toLocaleString('ko-KR', { maximumFractionDigits: 2 })} {e.currency} · {e.rate.toLocaleString('ko-KR')}원
                    </p>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-[#F7F8FA] p-2.5">
          <p className="flex items-start gap-1.5 text-[10px] leading-relaxed text-ink-mute">
            <ShieldCheck size={12} className="mt-0.5 shrink-0 text-[#0B6E3B]" />
            {tr(
              '환율은 각 지출을 저장할 때의 값이라 지금 환율과 다를 수 있어요. 리포트에는 계좌번호(직접 저장한 경우)가 담기니 공유 대상을 확인하세요.',
              'Rates are captured when each expense was logged. The report includes your saved account number, so check who you share it with.',
            )}
          </p>
        </div>
      </div>
    </Sheet>
  );
}

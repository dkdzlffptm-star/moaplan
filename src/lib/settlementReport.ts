/**
 * 다통화 정산 리포트 — 여행 패스 전용.
 *
 * 여러 통화(KRW·JPY·VND·USD…)가 섞인 지출을
 * ① 엑셀에서 바로 열리는 CSV(UTF-8 BOM) ② 총무가 단톡방에 올리기 좋은 인쇄/PDF 한 장
 * 으로 내보낸다. 환율은 지출을 기록할 때 저장한 스냅샷(applied_rate)을 그대로 쓴다.
 */
import type { Expense, Member, Plan } from '../types';
import { CURRENCY_RATES, EXPENSE_CATEGORY_META } from '../types';
import { getRate } from './exchangeRates';
import { settleExpenses, type Transfer } from './settlement';
import { transferKey } from './group';
import { getLang } from './i18n';
import { formatRange, localISODate } from './date';

export interface ReportCurrency {
  code: string;
  symbol: string;
  label: string;
  originalTotal: number;
  krwTotal: number;
  /** 1단위 → 원. 원화는 1 */
  rate: number;
  count: number;
}

export interface ReportExpense {
  no: number;
  date: string;
  title: string;
  category: string;
  payer: string;
  currency: string;
  originalAmount: number;
  rate: number;
  krw: number;
  mode: string;
  participants: string;
}

export interface ReportMember {
  id: string;
  name: string;
  paid: number;
  share: number;
  balance: number;
}

export interface SettlementReport {
  title: string;
  destination: string;
  period: string;
  generatedAt: string;
  account: string;
  totalKrw: number;
  perPerson: number;
  memberCount: number;
  currencies: ReportCurrency[];
  members: ReportMember[];
  transfers: (Transfer & { done: boolean })[];
  expenses: ReportExpense[];
  /** 환율을 하나도 기록하지 않은 원화 전용 리포트인지 */
  krwOnly: boolean;
}

function rateOf(e: Expense): number {
  if (e.original_currency && e.original_currency !== 'KRW') {
    const applied = Number(e.applied_rate);
    if (applied > 0) return applied;
    // 적용 환율이 저장되지 않은 예전 지출만 — 오늘의 실시간 환율(없으면 고정값)로 계산한다.
    return getRate(e.original_currency);
  }
  return 1;
}

function originalOf(e: Expense): number {
  if (e.original_currency && e.original_currency !== 'KRW' && Number.isFinite(Number(e.original_amount))) {
    return Number(e.original_amount);
  }
  return Number(e.amount) || 0;
}

export function buildSettlementReport({
  plan,
  members,
  expenses,
  account = '',
  settled = {},
}: {
  plan: Plan;
  members: Member[];
  expenses: Expense[];
  account?: string;
  settled?: Record<string, unknown>;
}): SettlementReport {
  const settlement = settleExpenses(expenses, members);
  const memberName = (id: string) => members.find((m) => m.id === id)?.name ?? '—';
  const byCurrency = new Map<string, ReportCurrency>();

  expenses.forEach((e) => {
    const code = e.original_currency || 'KRW';
    const meta = CURRENCY_RATES[code];
    const row =
      byCurrency.get(code) ??
      ({
        code,
        symbol: meta?.symbol ?? '',
        label: meta?.label ?? code,
        originalTotal: 0,
        krwTotal: 0,
        rate: code === 'KRW' ? 1 : rateOf(e),
        count: 0,
      } as ReportCurrency);
    row.originalTotal += originalOf(e);
    row.krwTotal += Number(e.amount) || 0;
    row.count += 1;
    byCurrency.set(code, row);
  });

  const currencies = [...byCurrency.values()]
    .map((row) => ({
      ...row,
      originalTotal: Math.round(row.originalTotal * 100) / 100,
      // 여러 건의 환율이 조금씩 달라도, 실제 원화 합계 ÷ 현지 합계를 보여 주는 게 정직하다.
      rate: row.code === 'KRW' ? 1 : row.originalTotal > 0 ? Math.round((row.krwTotal / row.originalTotal) * 100) / 100 : row.rate,
    }))
    .sort((a, b) => b.krwTotal - a.krwTotal);

  const rows: ReportExpense[] = expenses
    .slice()
    .sort((a, b) => (a.created_at < b.created_at ? -1 : 1))
    .map((e, idx) => ({
      no: idx + 1,
      date: (e.created_at ?? '').slice(0, 10),
      title: e.title,
      category: EXPENSE_CATEGORY_META[(e.category ?? 'etc') as keyof typeof EXPENSE_CATEGORY_META]?.label ?? '기타',
      payer: memberName(e.payer_id),
      currency: e.original_currency || 'KRW',
      originalAmount: originalOf(e),
      rate: rateOf(e),
      krw: Number(e.amount) || 0,
      mode: e.split_mode === 'exact' ? '직접 분담' : '균등 N빵',
      participants: (Array.isArray(e.participant_ids) && e.participant_ids.length > 0 ? e.participant_ids : members.map((m) => m.id)).map(memberName).join(' · '),
    }));

  return {
    title: plan.title,
    destination: plan.destination || '',
    period: formatRange(plan.start_date, plan.end_date),
    generatedAt: new Date().toISOString(),
    account,
    totalKrw: settlement.total,
    perPerson: settlement.per_person,
    memberCount: members.length,
    currencies,
    members: members.map((m) => ({
      id: m.id,
      name: m.name,
      paid: settlement.paid[m.id] ?? 0,
      share: settlement.share[m.id] ?? 0,
      balance: Math.round(settlement.balance[m.id] ?? 0),
    })),
    transfers: settlement.transfers.map((t) => {
      // 완료로 찍은 뒤 금액이 달라졌으면 '완료'로 보고하지 않는다(v23.12) — 실제 보낼 돈과 어긋나지 않게.
      const row = settled[transferKey(t.from_id, t.to_id)] as { amount?: number } | undefined;
      const stale = row && Number.isFinite(Number(row.amount)) && Math.abs(Number(row.amount) - t.amount) > 0.5;
      return { ...t, done: Boolean(row) && !stale };
    }),
    expenses: rows,
    krwOnly: currencies.every((c) => c.code === 'KRW'),
  };
}

const KO = () => getLang() !== 'en';

export function formatMoney(amount: number, code = 'KRW'): string {
  const meta = CURRENCY_RATES[code];
  const abs = Math.abs(amount);
  const digits = code === 'KRW' || code === 'VND' || code === 'JPY' ? 0 : abs < 100 ? 2 : 0;
  const text = abs.toLocaleString(KO() ? 'ko-KR' : 'en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const sign = amount < 0 ? '-' : '';
  return code === 'KRW' ? `${sign}${text}원` : `${sign}${meta?.symbol ?? ''}${text}`;
}

function csvCell(value: string | number): string {
  let text = String(value ?? '');
  // 엑셀·구글시트의 수식 실행(CSV injection)을 막는다. 이름·제목·계좌는 사용자가 적는 값이라
  // '=HYPERLINK(...)' 같은 셀이 그대로 수식이 되면 파일을 연 사람이 위험해진다(v23.7).
  // 순수한 숫자(-5000, 12.5)는 수식이 아니므로 그대로 둔다.
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text) && !/^-?\d+(\.\d+)?$/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function csvLine(cells: (string | number)[]): string {
  return cells.map(csvCell).join(',');
}

/** 엑셀에서 한글 깨짐 없이 열리는 CSV 문자열(요약 → 통화 → 참여자 → 이체 → 상세). */
export function settlementReportCsv(report: SettlementReport): string {
  const ko = KO();
  const lines: string[] = [];
  lines.push(csvLine([ko ? '모아플랜 다통화 정산 리포트' : 'MoaPlan multi-currency settlement report']));
  lines.push(csvLine([ko ? '일정' : 'Plan', report.title]));
  if (report.destination) lines.push(csvLine([ko ? '목적지' : 'Destination', report.destination]));
  lines.push(csvLine([ko ? '기간' : 'Dates', report.period]));
  lines.push(csvLine([ko ? '발행' : 'Generated', new Date(report.generatedAt).toLocaleString(ko ? 'ko-KR' : 'en-US')]));
  lines.push(csvLine([ko ? '참여자' : 'Members', `${report.memberCount}${ko ? '명' : ''}`, report.members.map((m) => m.name).join(' · ')]));
  lines.push(csvLine([ko ? '총 지출(원화)' : 'Total (KRW)', report.totalKrw, ko ? '1인당' : 'per person', report.perPerson]));
  if (report.account) lines.push(csvLine([ko ? '받을 계좌' : 'Account', report.account]));
  lines.push('');

  lines.push(csvLine([ko ? '[통화별 합계]' : '[Totals by currency]']));
  lines.push(csvLine([ko ? '통화' : 'Currency', ko ? '현지 합계' : 'Local total', ko ? '적용 환율(1단위=원)' : 'Rate (KRW per unit)', ko ? '원화 합계' : 'KRW total', ko ? '건수' : 'Count']));
  report.currencies.forEach((c) => {
    lines.push(csvLine([`${c.code} ${c.symbol}`.trim(), c.originalTotal, c.rate, c.krwTotal, c.count]));
  });
  lines.push(csvLine([ko ? '합계' : 'Total', '', '', report.totalKrw, report.expenses.length]));
  lines.push('');

  lines.push(csvLine([ko ? '[참여자별 정산]' : '[By member]']));
  lines.push(csvLine([ko ? '이름' : 'Name', ko ? '낸 돈(원)' : 'Paid (KRW)', ko ? '부담액(원)' : 'Share (KRW)', ko ? '잔액(원, +받을/-보낼)' : 'Balance (+receive/-pay)']));
  report.members.forEach((m) => lines.push(csvLine([m.name, m.paid, m.share, m.balance])));
  lines.push('');

  lines.push(csvLine([ko ? '[최소 이체]' : '[Fewest transfers]']));
  lines.push(csvLine([ko ? '보내는 사람' : 'From', ko ? '받는 사람' : 'To', ko ? '보낼 금액(원)' : 'Amount (KRW)', ko ? '상태' : 'Status']));
  if (report.transfers.length === 0) lines.push(csvLine([ko ? '정산할 금액 없음' : 'Nothing to settle']));
  report.transfers.forEach((t) => lines.push(csvLine([t.from_name, t.to_name, t.amount, t.done ? (ko ? '송금 완료' : 'Sent') : ko ? '송금 전' : 'Not sent'])));
  lines.push('');

  lines.push(csvLine([ko ? '[지출 상세]' : '[Expense detail]']));
  lines.push(
    csvLine([
      ko ? '번호' : 'No',
      ko ? '날짜' : 'Date',
      ko ? '항목' : 'Item',
      ko ? '분류' : 'Category',
      ko ? '결제자' : 'Paid by',
      ko ? '결제 통화' : 'Currency',
      ko ? '현지 금액' : 'Local amount',
      ko ? '적용 환율' : 'Rate',
      ko ? '원화 금액' : 'KRW',
      ko ? '분담 방식' : 'Split',
      ko ? '참여자' : 'Shared by',
    ]),
  );
  report.expenses.forEach((e) => {
    lines.push(csvLine([e.no, e.date, e.title, e.category, e.payer, e.currency, e.originalAmount, e.rate, e.krw, e.mode, e.participants]));
  });
  lines.push('');
  lines.push(csvLine([ko ? '환율은 각 지출을 기록할 때의 값이며, 지금 환율과 다를 수 있어요.' : 'Rates are captured when each expense was logged and may differ from today.']));
  return lines.join('\r\n');
}

function safe(name: string): string {
  return name.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 48) || 'moaplan';
}

/** UTF-8 BOM을 붙여 다운로드한다 — 엑셀에서 한글이 깨지지 않는 유일한 방법. */
export function downloadSettlementCsv(report: SettlementReport): boolean {
  try {
    const csv = settlementReportCsv(report);
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    // 파일 이름 날짜는 기기 시간대 기준 — 새벽에 만들면 UTC 날짜가 하루 앞서 보이던 문제를 고친다.
  a.download = `${safe(report.title)}-${KO() ? '정산리포트' : 'settlement'}-${localISODate(new Date(report.generatedAt))}.csv`;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 15000);
    return true;
  } catch {
    return false;
  }
}

function esc(value: string): string {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);
}

function wonText(n: number): string {
  return `${Math.round(n).toLocaleString('ko-KR')}원`;
}

/** 인쇄/PDF용 정산 리포트 HTML. 새 창에서 바로 인쇄 대화상자를 연다. */
export function printSettlementReport(report: SettlementReport): boolean {
  const win = window.open('', '_blank');
  if (!win) return false;
  const rows = report.expenses
    .map(
      (e) => `<tr>
      <td class="num">${e.no}</td>
      <td>${esc(e.date)}</td>
      <td class="item">${esc(e.title)}</td>
      <td>${esc(e.category)}</td>
      <td>${esc(e.payer)}</td>
      <td class="num">${e.currency === 'KRW' ? '' : esc(e.currency)} ${e.originalAmount.toLocaleString('ko-KR', { maximumFractionDigits: 2 })}</td>
      <td class="num">${e.currency === 'KRW' ? '—' : `${e.rate.toLocaleString('ko-KR')}원`}</td>
      <td class="num strong">${e.krw.toLocaleString('ko-KR')}</td>
      <td>${esc(e.mode)}</td>
      <td class="part">${esc(e.participants)}</td>
    </tr>`,
    )
    .join('');
  const currencyRows = report.currencies
    .map(
      (c) => `<tr>
      <td><b>${esc(c.code)}</b> ${esc(c.symbol)}</td>
      <td class="num">${c.originalTotal.toLocaleString('ko-KR', { maximumFractionDigits: 2 })} ${esc(c.symbol)}</td>
      <td class="num">${c.code === 'KRW' ? '—' : `${c.rate.toLocaleString('ko-KR')}원`}</td>
      <td class="num strong">${c.krwTotal.toLocaleString('ko-KR')}원</td>
      <td class="num">${c.count}건</td>
    </tr>`,
    )
    .join('');
  const memberRows = report.members
    .map(
      (m) => `<tr>
      <td>${esc(m.name)}</td>
      <td class="num">${m.paid.toLocaleString('ko-KR')}원</td>
      <td class="num">${m.share.toLocaleString('ko-KR')}원</td>
      <td class="num ${m.balance > 0 ? 'pos' : m.balance < 0 ? 'neg' : ''}">${m.balance > 0 ? '+' : ''}${m.balance.toLocaleString('ko-KR')}원</td>
    </tr>`,
    )
    .join('');
  const transferRows = report.transfers.length
    ? report.transfers
        .map(
          (t) => `<li class="${t.done ? 'done' : ''}">${esc(t.from_name)} → <b>${esc(t.to_name)}</b> <span class="amount">${wonText(t.amount)}</span> <span class="state">${t.done ? '송금 완료' : '송금 전'}</span></li>`,
        )
        .join('')
    : '<li class="none">서로 낼 돈이 같아 이체할 금액이 없습니다.</li>';
  const accountLine = report.account ? `<p class="account">받을 계좌 · ${esc(report.account)}</p>` : '';

  win.document.write(`<!doctype html><html lang="ko"><head><meta charset="utf-8" />
  <title>${esc(report.title)} 정산 리포트</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    * { box-sizing: border-box; }
    body { margin: 0; color: #111827; font-family: -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', sans-serif; font-size: 10.5px; line-height: 1.45; }
    header { border-bottom: 2px solid #3186ff; padding-bottom: 9px; margin-bottom: 12px; }
    .brand { color: #3186ff; font-size: 9px; font-weight: 800; letter-spacing: .08em; }
    h1 { margin: 3px 0 2px; font-size: 19px; letter-spacing: -.02em; }
    .meta { color: #6b7280; font-size: 10px; }
    .cards { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 6px; margin-bottom: 12px; }
    .card { border: 1px solid #e5e7eb; border-radius: 8px; padding: 7px 9px; background: #f9fafb; }
    .card b { display: block; font-size: 14px; margin-top: 1px; }
    .card span { color: #6b7280; font-size: 9px; font-weight: 700; }
    h2 { font-size: 11.5px; margin: 14px 0 5px; }
    table { width: 100%; border-collapse: collapse; }
    th { background: #f3f4f6; color: #4b5563; font-size: 9px; text-align: left; padding: 4px 5px; border-bottom: 1px solid #e5e7eb; }
    td { padding: 4px 5px; border-bottom: 1px solid #f3f4f6; vertical-align: top; }
    .num { text-align: right; white-space: nowrap; }
    .strong { font-weight: 800; }
    .item { font-weight: 700; }
    .part { color: #6b7280; font-size: 9px; }
    .pos { color: #0f8a4b; font-weight: 800; }
    .neg { color: #d14343; font-weight: 800; }
    ul.transfers { list-style: none; margin: 0; padding: 8px 10px; border: 1px solid #f5e0ae; background: #fff9ec; border-radius: 8px; }
    ul.transfers li { padding: 2px 0; font-size: 11px; }
    ul.transfers .amount { font-weight: 800; margin-left: 4px; }
    ul.transfers .state { color: #9a6a00; font-size: 9px; margin-left: 4px; }
    ul.transfers li.done { color: #6b7280; text-decoration: line-through; }
    ul.transfers li.none { color: #6b7280; }
    .account { margin: 4px 0 0; font-size: 10px; color: #4b5563; }
    .note { margin-top: 10px; color: #9ca3af; font-size: 9px; }
    footer { margin-top: 14px; padding-top: 7px; border-top: 1px solid #e5e7eb; color: #9ca3af; font-size: 9px; text-align: center; }
    tr { break-inside: avoid; }
    @media print { .noprint { display: none; } }
  </style></head><body>
  <header>
    <p class="brand">MOAPLAN · TRAVEL PASS</p>
    <h1>${esc(report.title)} · 정산 리포트</h1>
    <p class="meta">${esc(report.period)}${report.destination ? ` · ${esc(report.destination)}` : ''} · 발행 ${esc(new Date(report.generatedAt).toLocaleString('ko-KR'))}</p>
    <p class="meta">참여자 ${report.memberCount}명 · ${esc(report.members.map((m) => m.name).join(', '))}</p>
  </header>
  <div class="cards">
    <div class="card"><span>총 지출</span><b>${wonText(report.totalKrw)}</b></div>
    <div class="card"><span>1인당 평균</span><b>${wonText(report.perPerson)}</b></div>
    <div class="card"><span>통화</span><b>${report.currencies.length}종</b></div>
  </div>
  <h2>통화별 합계 · 적용 환율</h2>
  <table><thead><tr><th>통화</th><th class="num">현지 합계</th><th class="num">환율(1단위)</th><th class="num">원화 합계</th><th class="num">건수</th></tr></thead>
  <tbody>${currencyRows}<tr><td colspan="3"><b>합계</b></td><td class="num strong">${wonText(report.totalKrw)}</td><td class="num">${report.expenses.length}건</td></tr></tbody></table>
  <h2>최소 이체로 정산</h2>
  <ul class="transfers">${transferRows}</ul>
  ${accountLine}
  <h2>참여자별 정산</h2>
  <table><thead><tr><th>이름</th><th class="num">낸 돈</th><th class="num">부담액</th><th class="num">잔액 (+받을 / -보낼)</th></tr></thead><tbody>${memberRows}</tbody></table>
  <h2>지출 상세 (${report.expenses.length}건)</h2>
  <table><thead><tr><th>#</th><th>날짜</th><th>항목</th><th>분류</th><th>결제자</th><th class="num">현지 금액</th><th class="num">환율</th><th class="num">원화</th><th>분담</th><th>참여자</th></tr></thead>
  <tbody>${rows || '<tr><td colspan="10">기록된 지출이 없습니다.</td></tr>'}</tbody></table>
  <p class="note">· 환율은 각 지출을 기록할 때 저장한 값이며, 지금 환율과 다를 수 있습니다.<br />· 원 단위 미만은 반올림했고, 1원 차이는 참여자 순서대로 배분했습니다.<br />· '송금 전' 항목은 아직 정산이 끝나지 않았습니다.</p>
  <footer>모아플랜 여행 패스 · 다통화 정산 리포트</footer>
  <script>window.addEventListener('load', function () { setTimeout(function () { window.print(); }, 350); });</script>
  </body></html>`);
  win.document.close();
  return true;
}

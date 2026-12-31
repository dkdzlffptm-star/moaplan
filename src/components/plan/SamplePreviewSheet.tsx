import { useEffect, useState } from 'react';
import { CloudDownload, FileText, Lock, Sparkles, X } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useTranslate } from '../../lib/i18n';

type SampleTab = 'report' | 'offline';

/**
 * v23.71 ① — 팀 패스 결과물 **샘플 미리보기**(정산 PDF 리포트 · 오프라인 팩).
 *
 * 왜 만들었나
 *   v23.70 3자 외부 평가 공통 1순위: "오프라인 팩·PDF 리포트 샘플이 없어 잠금 기능의 결과물을
 *   미리 판단하기 어렵다 — 무료 '미리보기'는 내 일정만 보여 줄 뿐, 팀 패스에서 **어떤 모양의 파일**이
 *   나오는지 보여 주지 않는다." 이 모달은 **예시 데이터만**으로 만든 견본을 보여 준다 —
 *   내 일정의 실제 금액·이름·예약번호는 담기지 않는다(무료 범위 · 외부 호출 0 · 실결제 없음).
 *
 * 정산 탭의 '샘플 미리보기' 버튼, 팀 패스 페이월의 경계 카드 항목, 오프라인 팩 시트에서 열린다.
 * 팀 패스 모달(Modal, z-940) 위에 겹쳐 떠야 하므로 Sheet(z-900) 대신 Modal 을 쓴다.
 */
export function SamplePreviewSheet({
  open,
  onClose,
  initial = 'report',
  onTryPass,
}: {
  open: boolean;
  onClose: () => void;
  initial?: SampleTab;
  /** v23.73 ② — '팀 패스 무료로 써 보기' CTA: 페이월을 열거나(정산·오프라인 팩 진입) 팀 패스 체험을 바로 연결한다(ProModal 진입). */
  onTryPass?: () => void;
}) {
  const tr = useTranslate();
  const [tab, setTab] = useState<SampleTab>(initial);

  useEffect(() => {
    if (open) setTab(initial);
  }, [open, initial]);

  return (
    <Modal open={open} onClose={onClose} label={tr('샘플 미리보기', 'Sample preview')}>
      <div data-testid="sample-preview-sheet">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-[17px] font-extrabold tracking-tight text-ink">{tr('샘플 미리보기', 'Sample preview')}</h2>
            <p className="mt-0.5 text-[11px] leading-snug text-ink-mute">
              {tr(
                '예시 데이터로 만든 견본이에요 · 내 일정의 이름·금액·예약번호는 담기지 않아요.',
                'A sample built from example data — none of your plan names, amounts or booking codes are used.',
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="-mr-1.5 -mt-1 rounded-full p-2 text-ink-faint active:bg-[#F2F4F6]"
            aria-label={tr('닫기', 'Close')}
            data-testid="sample-preview-close"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-xl bg-[#F2F4F6] p-1" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'report'}
            onClick={() => setTab('report')}
            data-testid="sample-preview-tab-report"
            className={`flex min-h-[36px] items-center justify-center gap-1 rounded-lg text-[11.5px] font-bold transition-colors ${
              tab === 'report' ? 'bg-white text-brand-700 shadow-sm' : 'text-ink-soft'
            }`}
          >
            <FileText size={13} /> {tr('정산 리포트 PDF', 'Report PDF')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'offline'}
            onClick={() => setTab('offline')}
            data-testid="sample-preview-tab-offline"
            className={`flex min-h-[36px] items-center justify-center gap-1 rounded-lg text-[11.5px] font-bold transition-colors ${
              tab === 'offline' ? 'bg-white text-brand-700 shadow-sm' : 'text-ink-soft'
            }`}
          >
            <CloudDownload size={13} /> {tr('오프라인 팩', 'Offline pack')}
          </button>
        </div>

        {tab === 'report' ? (
          <div
            className="mt-2 rounded-2xl border border-[#DDE3EA] bg-white p-2.5 shadow-sm"
            data-testid="sample-report-page"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] font-extrabold tracking-wide text-brand">
                MOAPLAN · {tr('정산 리포트 (예시)', 'SETTLEMENT REPORT (SAMPLE)')}
              </p>
              <span
                className="shrink-0 rounded-full bg-[#FFF3D6] px-1.5 py-0.5 text-[9px] font-extrabold text-[#8A5A08]"
                data-testid="sample-preview-badge"
              >
                {tr('샘플 · 예시 데이터', 'Sample · example data')}
              </span>
            </div>
            <h3 className="mt-1 text-[14px] font-extrabold text-ink">
              {tr('오사카 2박 3일 정산 리포트', 'Osaka 3-day settlement report')}
            </h3>
            <p className="mt-0.5 text-[10px] text-ink-mute">
              {tr('2026. 3. 14 – 3. 16 · 오사카 · 참여자 4명 (민지 · 도윤 · 서연 · 나)', '14–16 Mar 2026 · Osaka · 4 people (Minji, Doyun, Seoyeon, Me)')}
            </p>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5">
              {[
                { label: tr('총 지출', 'Total'), value: '₩1,284,500' },
                { label: tr('1인당 평균', 'Per person'), value: '₩321,125' },
                { label: tr('통화', 'Currencies'), value: tr('2종', '2') },
              ].map((cell) => (
                <div key={cell.label} className="rounded-lg bg-[#F7F8FA] px-2 py-1">
                  <p className="text-[9px] font-bold text-ink-faint">{cell.label}</p>
                  <p className="tnum text-[11.5px] font-extrabold text-ink">{cell.value}</p>
                </div>
              ))}
            </div>
            <div className="mt-1.5 space-y-1">
              <div className="flex items-center justify-between rounded-lg bg-[#F7F8FA] px-2 py-0.5 text-[10px]">
                <span className="font-bold text-ink-soft">JPY ¥ · 12{tr('건', ' items')}</span>
                <span className="tnum text-ink-mute">
                  ¥98,400 <span className="text-[9px] text-ink-faint">(¥100 = 927원)</span> ≈ <b className="text-ink">₩912,000</b>
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-[#F7F8FA] px-2 py-0.5 text-[10px]">
                <span className="font-bold text-ink-soft">KRW ₩ · 5{tr('건', ' items')}</span>
                <span className="tnum text-ink-mute">₩372,500</span>
              </div>
            </div>
            <div className="mt-1.5 rounded-xl border border-[#EEF1F5] p-1.5" data-testid="sample-report-transfers">
              <p className="text-[10.5px] font-extrabold text-ink">{tr('최소 이체로 정산 (3건)', 'Settle with fewest transfers (3)')}</p>
              {[
                { from: tr('도윤', 'Doyun'), amount: '₩201,125' },
                { from: tr('서연', 'Seoyeon'), amount: '₩191,125' },
                { from: tr('나', 'Me'), amount: '₩186,625' },
              ].map((row) => (
                <div key={row.from} className="mt-0.5 flex items-center justify-between text-[10.5px]">
                  <span className="font-semibold text-ink">
                    {row.from} <span className="text-ink-faint">→</span> {tr('민지', 'Minji')}
                  </span>
                  <span className="tnum font-extrabold text-brand">{row.amount}</span>
                </div>
              ))}
              <p className="mt-0.5 text-[9.5px] text-ink-faint">{tr('받을 계좌 · 예시 000-0000-0000', 'Account · sample 000-0000-0000')}</p>
            </div>
            <div className="mt-1.5 overflow-hidden rounded-xl border border-[#EEF1F5]" data-testid="sample-report-members">
              {/* v23.163 ④ — 정산 표 헤더에 원화 단위(₩)를 명시한다(숫자만 있어 통화 단위가 모호하던 지적). */}
              <div className="grid grid-cols-[1fr_62px_62px_62px] bg-[#F7F8FA] px-2 py-0.5 text-[9px] font-bold text-ink-mute" data-testid="sample-report-members-head">
                <span>{tr('이름', 'Name')}</span>
                <span className="text-right">{tr('지출(₩)', 'Paid (₩)')}</span>
                <span className="text-right">{tr('부담(₩)', 'Share (₩)')}</span>
                <span className="text-right">{tr('잔액(₩)', 'Balance (₩)')}</span>
              </div>
              {[
                { name: tr('민지', 'Minji'), paid: '900,000', balance: '+578,875' },
                { name: tr('도윤', 'Doyun'), paid: '120,000', balance: '-201,125' },
                { name: tr('서연', 'Seoyeon'), paid: '130,000', balance: '-191,125' },
                { name: tr('나', 'Me'), paid: '134,500', balance: '-186,625' },
              ].map((m) => (
                <div key={m.name} className="grid grid-cols-[1fr_62px_62px_62px] items-center border-t border-[#F2F4F6] px-2 py-0.5 text-[10px]">
                  <span className="truncate font-semibold text-ink">{m.name}</span>
                  <span className="tnum text-right text-ink-soft">{m.paid}</span>
                  <span className="tnum text-right text-ink-soft">321,125</span>
                  <span className={`tnum text-right font-extrabold ${m.balance.startsWith('+') ? 'text-[#0B6E3B]' : 'text-[#B92F2F]'}`}>{m.balance}</span>
                </div>
              ))}
            </div>
            {/* v23.164 ⑥ — '엑셀 / 표로 내보내요.' 어색한 줄바꿈을 문장 단위 두 줄로 정리한다(가운뎃점 제거 · 사실 그대로). */}
            <p className="mt-1.5 rounded-lg bg-[#F7F8FA] px-2 py-1 text-[9.5px] leading-snug text-ink-mute" data-testid="sample-report-export-note">
              {/* v23.165 ④ — 두 문장 마침표 통일(Gemini: 첫 줄만 마침표가 없었다). */}
              <span className="block">{tr('PDF·인쇄로 저장하면 A4 한 장에 이렇게 담겨요.', 'Save as PDF or print and this lands on one A4 page.')}</span>
              <span className="block">{tr('CSV는 같은 숫자를 엑셀 표로 내보내요.', 'CSV exports the same numbers as a spreadsheet.')}</span>
            </p>
            {/* v23.158 ⑤ — '≈' 환산의 천 원 반올림 주석(GPT·Haiku·Gemini). ¥98,400 × 9.27 = ₩912,168 → ≈ ₩912,000. */}
            <p className="mt-1 px-1 text-[9.5px] leading-snug text-ink-mute" data-testid="sample-report-rounding-note">
              {tr(
                '≈ 는 천 원 미만을 반올림한 값이에요 — ¥98,400 ÷ 100 × 927 = ₩912,168.',
                '≈ rounds to the nearest ₩1,000 — ¥98,400 ÷ 100 × 927 = ₩912,168.',
              )}
            </p>
            {/* v23.175 ④ — 견본의 9.27원이 라이브 환율 칩(예: ¥100 = 818.35원)과 달라 보이던 지적(Gemini)에 대한 설명.
                v23.175 ③ — 단위 표기를 라이브 환율 칩과 같은 100단위(¥100 = 927원)로 통일(100단위 혼용 해소 · 반올림 주석 산술도 ÷100×927).
                견본은 고정 기준 환율로 계산한 예시이고, 실제 정산은 지출을 기록한 날의 환율을 쓴다는 사실을 한 줄로 밝힌다. */}
            <p className="mt-0.5 px-1 text-[9.5px] leading-snug text-ink-mute" data-testid="sample-report-fx-note">
              {tr(
                '견본은 기준 환율(¥100 = 927원)로 계산한 예시예요 — 실제 정산은 지출을 기록한 날의 환율을 써요.',
                'This sample uses a fixed reference rate (¥100 = 927 KRW) — real settlements use the rate on the day each expense was logged.',
              )}
            </p>
          </div>
        ) : (
          <div
            className="mt-2.5 rounded-2xl border border-[#DDE3EA] bg-white p-3 shadow-sm"
            data-testid="sample-offline-page"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-1 text-[10px] font-extrabold tracking-wide text-brand">
                <CloudDownload size={12} /> MOAPLAN · {tr('오프라인 팩 (예시)', 'OFFLINE PACK (SAMPLE)')}
              </p>
              <span className="shrink-0 rounded-full bg-[#FFF3D6] px-1.5 py-0.5 text-[9px] font-extrabold text-[#8A5A08]">
                {tr('샘플 · 예시 데이터', 'Sample · example data')}
              </span>
            </div>
            <h3 className="mt-1 text-[14px] font-extrabold text-ink">{tr('오사카 2박 3일 (예시)', 'Osaka 3 days (sample)')}</h3>
            <p className="mt-0.5 text-[10px] text-ink-mute">
              {tr('약 42KB · 사진은 담지 않아요 · 인터넷 없이 이 화면 그대로 열려요', 'About 42 KB · no photos · opens like this without internet')}
            </p>
            <div className="mt-2 rounded-xl bg-[#F4F9FF] p-2.5">
              <p className="text-[10px] font-extrabold text-brand">{tr('Day 1 · 3. 14 (토)', 'Day 1 · 14 Mar')}</p>
              <ul className="mt-1 space-y-1.5">
                {[
                  { time: '10:00', title: tr('간사이공항 도착', 'Arrive at Kansai Airport'), sub: tr('항공편 KE123 · 터미널 1', 'Flight KE123 · Terminal 1') },
                  { time: '13:30', title: tr('난바 호텔 체크인', 'Check in at Namba hotel'), sub: tr('현지어 주소 大阪市中央区… · 숙소 출입번호 포함', 'Local address · door code included') },
                  { time: '15:00', title: tr('도톤보리 산책', 'Walk Dotonbori'), sub: tr('메모 핀 · 저녁 18:30 예약', 'Note pin · dinner booked 18:30') },
                ].map((row) => (
                  <li key={row.time} className="flex gap-2 text-[10.5px]">
                    <span className="tnum shrink-0 font-extrabold text-brand">{row.time}</span>
                    <span className="min-w-0">
                      <span className="block font-bold text-ink">{row.title}</span>
                      <span className="block text-[9.5px] text-ink-mute">{row.sub}</span>
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-2 flex items-center gap-1 border-t border-[#DCE9FF] pt-1.5 text-[9.5px] font-semibold text-brand">
                <Lock size={10} /> {tr('고정 정보 2개 · 동선 스케치 1 → 2 → 3 · 바우처 번호', '2 pinned items · route sketch 1 → 2 → 3 · voucher codes')}
              </div>
            </div>
            <p className="mt-2 rounded-lg bg-[#F7F8FA] px-2 py-1.5 text-[9.5px] leading-relaxed text-ink-mute">
              {tr(
                '저장한 오프라인 팩은 비행기·지하철에서도 이 모양 그대로 열리고, HTML 파일로 내보낼 수도 있어요.',
                'A saved offline pack opens like this on a plane or underground, and can also export as an HTML file.',
              )}
            </p>
          </div>
        )}

        {/* v23.99 ③ — 하단 안내가 10px ink-faint 로 옅어 묻히던 것(Gemini Pro 05c 지적) → 11px ink-soft 로 대비 상향.
            v23.100 ④ — Haiku 5.5 '11px도 작다, 최소 12px' 의견 반영 → 12px ink-soft.
            v23.107 ① — '무료' 반복 정리(Gemini Pro 05c 지적): '지금은 전부 무료예요 · 팀 패스(지금 무료 · 베타)…'의
            무료 표기를 걷어 내고 페이월 기준 줄('지금은 베타 기간 · 이 기기 1대에서 30일 체험')과 같은 톤으로 맞춘다. */}
        {/* v23.175 ③ — 390 화면에서 대화상자 아래 끝에 CTA 버튼 윗줄이 반쯤 잘려 보이던 지적(Gemini):
            안내 줄과 버튼 두 개를 대화상자 바닥에 sticky 로 고정해 스크롤과 무관하게 온전히 보이게 한다. */}
        <div className="sticky -bottom-5 -mx-5 -mb-5 mt-2.5 border-t border-[#EEF1F5] bg-white px-5 pb-5 pt-0.5 max-[340px]:pb-4" data-testid="sample-preview-footer-bar">
        <p className="mt-2.5 text-center text-[12px] leading-relaxed text-ink-soft" data-testid="sample-preview-footer">
          {tr(
            '베타 기간 중 팀 패스를 켜면 내 일정으로 이 모양을 만들 수 있어요.',
            'During the beta, turn on Team Pass to make this from your own plan.',
          )}
        </p>
        {/*
         * v23.73 ② — 견본을 본 뒤 자연스럽게 이어지게(Gemini): '닫기' 옆에 CTA를 나란히 둔다.
         * v23.74 ① — 문구를 '무료로 써 보기'로 줄여 390px/360px에서 버튼 안 여백·균형을 확보(무료 체험임은 위 안내 줄이 말한다).
         * v23.108 ① — CTA 문구를 페이월 CTA('30일 체험 켜기')와 같은 용어로 통일한다(Gemini Pro 05c 지적:
         * v23.115 ⑤ — CTA 가 '결제 없이 30일 체험 켜기'로 길어져 360px 에서 오른쪽 여백이 14px 로 줄었다 → flex 1.5→1.7 로 CTA 몫을 넓혀 여백 ≥16px 확보.
         *   바로 위 안내 줄은 '팀 패스'라 말하는데 버튼만 '무료로 써 보기'라 다른 동작처럼 읽혔다).
         * 100% 무료 범위(베타 체험·페이월 열기) — 실결제·카드 등록 없음. 페이월에서는 체험을 바로 켜고,
         * 정산 탭·오프라인 팩 시트에서는 페이월을 연다. '닫기'(sample-preview-done) 동작은 그대로다.
         */}
        <div className="mt-2 flex gap-1.5">
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[40px] flex-1 items-center justify-center rounded-xl bg-[#F2F4F6] py-2.5 text-[12px] font-bold text-ink-soft active:bg-[#E5E8EB]"
            data-testid="sample-preview-done"
          >
            {tr('닫기', 'Close')}
          </button>
          {onTryPass && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onTryPass();
              }}
              className="flex min-h-[40px] flex-[1.7] items-center justify-center gap-1 rounded-xl bg-brand py-2.5 text-[12px] font-extrabold text-white active:bg-brand-600"
              data-testid="sample-preview-try-pass"
            >
              <Sparkles size={14} /> {tr('결제 없이 30일 체험 켜기', 'Start the 30-day trial')}
            </button>
          )}
        </div>
        </div>
      </div>
    </Modal>
  );
}

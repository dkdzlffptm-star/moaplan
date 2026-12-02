# v18.3 · 영수증 스캔 다통화·원화 환산

## 고친 것
영수증 스캔이 해외 영수증도 "숫자만" 읽어 원화로 저장해, `¥1,800` 이 `1,800원` 으로 9.4배 어긋나게 기록되던 문제.

| 위치 | 변경 |
| --- | --- |
| `supabase/functions/scan-receipt/index.ts` | 응답에 `currency`(KRW·JPY·USD·EUR·CNY·THB·VND·TWD·HKD·SGD)·`amount_krw` 추가. 통화 기호·언어(消費税/增值税/부가세)·일정 통화 힌트 순으로 판별. `amount` 는 현지 통화 기준. |
| `src/services/aiService.ts` | `scanReceipt(dataUrl, mimeType, hintCurrency)` — `currency`·`amount_krw` 전달 |
| `src/components/plan/ReceiptScanSheet.tsx` | 통화 셀렉트(`scan-currency-select`)·현지 통화 배지·원화 환산 카드. 저장 시 `amount`=원화, `original_amount/original_currency/applied_rate` 동시 기록. 판독 실패 시에도 일정 통화로 남김. |
| `src/components/plan/CurrencyConvertCard.tsx` | 30px 환산 카드를 공용으로 분리 — 지출 추가 시트와 스캔 확인이 같은 카드·같은 문구 사용 |
| `src/components/plan/SplitTab.tsx` | `AddExpenseSheet` 에 `initial` 프리필 추가. 스캔 확인의 「참여자·나누는 방식까지 조정하기」가 항목명·현지 금액·통화·분류를 그대로 채워 연다. |

기존 「N빵 정산에 바로 반영」 흐름과 `exp-currency-preview`·`exp-currency-badge` testid 는 그대로 두어 기존 회귀가 깨지지 않는다.

## 실측 (2026-12-03)
- Edge Function 직접 호출: 한국어 영수증 26,500 → `KRW 26500`, 일본어 영수증(¥1,800) → `JPY 1800` (`scripts/verify-receipt-currency.mjs`, 결과 `receipt-currency-verification.json`)
- 라이브 390×844 오사카 일정: `scripts/v18-receipt-check.mjs` 11개 항목 전부 PASS
  - `¥ JPY 현지 통화` 배지, `JPY 1,800 → ≈ 약 16,920원`, 저장 후 정산 총액 16,920원·`1,800 JPY · 당시 9.4원` 기록
  - 스크린샷 `v18_receipt_currency.png`, `v18_receipt_currency_saved.png`
- 회귀: `verify:ui` · `verify:qa` · `verify:share`(40) · `v17-pass-check`(27) · `v18-ux2-check`(14) 전부 PASS

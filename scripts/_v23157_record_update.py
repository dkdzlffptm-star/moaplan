#!/usr/bin/env python3
# v23.157 기록 갱신 — INDEX.md · progress.json · notes.md
import json, io, os, sys

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NOTES = os.path.abspath(os.path.join(BASE, '..', '..', 'scheduled-actions', '🧪-모아플랜-정기-테스트', 'notes.md'))

# ---------- INDEX.md ----------
idx_path = os.path.join(BASE, 'qa-matrix', 'INDEX.md')
idx = io.open(idx_path, encoding='utf-8').read()
marker = '## v23.156 (0.8.156) — 2026-12-29 03:30 새벽 집중 회차'
section = '''## v23.157 (0.8.157) — 2026-12-29 05:33 정기 회차 · **디자인·UI 개편 25탄** (1시간 주기 · 완료)

| 항목 | 내용 |
| --- | --- |
| 회차 연원 | 2026-12-28 20:32 UTC(12-29 05:32 KST) 정기 회차 `runs/20261228T203241Z` · handoff `🎨-모아플랜-디자인-ui-개편-25탄-v23-157` · 사용자 12-26 05:28 · 목표 9.5 · 가중 20/40/40 · 무료·웹 범위 |
| 기준선 | v23.156(0.8.156) 3자 가중 7.74 · 단순 7.80 · Gemini 8.1 / GPT-6 Luna 8.0 / Haiku 5.5 7.3 · 목표 9.5까지 −1.76 |
| ① 05-guest-save-sheet Google 버튼 흰 바탕 통일 | **GuestSaveSheet.tsx** 열림(백업 확인) Google 버튼 `btn-primary` → **흰 바탕 rgb(255,255,255) + ring-brand-200 rgb(185,214,255) + text-ink rgb(25,31,40) + 4색 G** · h 48 · data-emphasis=primary 유지 · 위 '백업 파일 다시 저장'(40px 회색 테두리·ink-soft)과 위계 구분 · active:bg-[#F7F8FA] · 접힘 본문 Google 버튼도 동일 · 시트 488px · 스크롤 0 · 연결 문구 2곳 '…백업 파일로 옮기고' → **'…옮겨요 · 카카오는 새 계정이에요'** |
| ② 05h 360px 슬림 띠 날씨 상태 문구 잘림 해소 | **TravelBar.tsx** 상태 span `compactWeatherNow ? 'max-[380px]:hidden' : ''` + `data-testid="travelbar-weather-text"` · 360 실측 **'현지 06:49 현재 ☀️ 7° ¥ 100 = 824.47원'**(display none · dest cw=sw 58/58 · row 306/306 · 잘림 0) · 390 전문 유지(115/115) |
| ③ 05 접힘 페이월 '(정식 결제 후)' 가운데 정렬 | **ProModal.tsx** `pro-footer-meta` `mt-0.5 flex items-center justify-center gap-1.5` · `pro-restore-hint` 절대 위치 제거 → `pointer-events-none whitespace-nowrap text-[12px] font-semibold leading-none text-ink-faint` · 390 알약 126~194·힌트 200~264 · 360 111~179/185~249 · 겹침 0 · groupCenterOff 34→**0** · 509px · 380자 · 약관 12사실 |
| ④ 3자 잔여 소품 | **SamplePreviewSheet.tsx** `tr('냄','Paid')`→**`tr('지출','Paid')`** · `= <b>₩912,000</b>`→**`≈ <b>₩912,000</b>`** · **HomeScreen.tsx** 히어로 제목 행 `<ChevronRight size={18} aria-hidden>` 추가 · 예시 토글 열림 **'예시 일정 접기'**(개수 제거, 닫힘 N개 더 보기 유지) · **RouteMap.tsx** 페이드 `w-9`→**`w-16`(64px)** · `via-white/80`→`via-white/90`(dark 동일) |
| ⑤ 기각 | 05h 지구본 토글 캡션 — 헤더 예산 390: 위치 공유 55 + 여행 토글 72 = 133 · 목적지 241(계약 ≥240 · 여유 1px) · 캡션 12px(24px) 시 토글 78~80 → 목적지 233~235 < 240 위반 → **기각**(title·sr-only '여행 모드'·role=switch 유지) · 홈 통계 예시 카운트는 다음 후보 |
| ⑥ 구계약 갱신 | 버전 0.8.157/v23.157(scripts 158파일) · 단위 v2377/2378/2387/2388/2399/23103/23105/23110/23137/23138/23142 등 · 화면 v23100~03/23117/23126/23136/23137/23138/2399 · 신규 verify:v23157:unit(5/5) · verify:v23157(12/12) · v23157-live-shots(36/36) |
| 검증 | typecheck · build:demo · verify:directions **26/26** · verify:ui **42/0** · verify:qa **49/0** · 단위 **123종 실패 0** · 화면 회귀 **121종 121/121** · build:pages:demo+verify:pages **44/44** · prod build+verify:v2334 **13/13** · verify:invite **47/47** · directions:live **17/17** · 라이브 **36/36**(게스트 204) |
| 분할 누적 | 단위 **16r9 1,900/1,900**(475×4 · seed 0x16a9 · 1~8차 16,300 제외 잔여 풀 6,137 · 앱 결함 0 · 16r 누적 **18,200/22,437**) · A10 실서버 **25r5 180/180**(91+89 · 166s·146s · rls 125·rpc 26·limit 29 · seed 0x25b5 · 게스트 204 → DB 7계정 보호 7/7·보호 외 0 · 25r **900/1,004**) |
| 교차검증 | Gemini 코드 리뷰(`.v23157_review_out.md` · 3.8-flash 1회 25.5s · 2,233자) **LGTM(결함 없음)** |
| 외부 평가 | Gemini Pro 이미지 **20장**(1차 10 + 2차 10 · 교체 없음 · Helium 높음) **7.8**(8.1/8.3/8.0/7.5/7.2/7.8 · 1차 7.9 → 2차 7.8 · 직전 8.1 −0.3) · GPT-6 Luna **8.0**(7.8/8.5/8.2/8.0/7.2/8.0 · 0.0) · Haiku 5.5 **7.5**(7.4/8.4/7.6/7.9/6.4/7.5 · +0.2) → **공식 가중 7.76(+0.02)** · 단순 7.77(−0.03) · 목표 9.5까지 −1.74 |
| 배포 | 소스 `8912dd3` → Vercel `assets/index-BRm5lsAj.js` · gh-pages `assets/index-B-RtcjBe.js` · 둘 다 0.8.157 (v23.157) · SW `moaplan-v23.157` |
| DB | `auth.users` **7계정(보호 7/7 · 보호 외 0)** — A10 25r5 게스트 204 ×2 · 라이브 36건 게스트 204 · sweep |
| 다음 후보 | v23.159: ① 04b 홈 히어로 카드 2줄 제목·하단 '백업 파일 저장' 중복 정리 ② 홈 통계 예시 카운트 분리 ③ 저장 위치 문구 통일('이 기기와 서버에 임시 저장' vs '이 기기에만 저장') ④ 05d 약관 문체 통일·'아이폰' 위치 · demo-01/02 데모 제한 문구 정합 ⑤ 06a·시트 Google 테두리/배지 외형 일치 · 05h '길 찾기' vs 배너 문구 · 방패/경고 아이콘 톤 ⑥ 05h 지구본 토글 대안(헤더 밖 라벨) · 05c 천 원 반올림 주석 ⑦ (보류 유지) 게스트 자동 이관·실지도/이동 시간·실결제 |
| 산출물 | `qa-results/external_ai_evaluation_v23157.md` · `.v23157_eval_fact.md` · `.v23157_eval_prompt_b1/b2/text.md` · `.v23157_eval_gemini_b1.md`/`_b2.md` · `_gpt6luna.md` · `_haiku55.md` · `.v23157_review_prompt.md`/`_out.md`/`_src.diff` · `qa-results/v23157-live-1x/`(20장) · `qa-results/v23157-live/raw/`(22장) · `round16b9-c1~c4.json` · `a10-r25b5-c1/c2.json` |

'''
if '## v23.157 (0.8.157)' not in idx:
    if marker not in idx:
        raise SystemExit('INDEX marker not found')
    idx = idx.replace(marker, section + marker, 1)
    io.open(idx_path, 'w', encoding='utf-8').write(idx)
    print('INDEX updated')
else:
    print('INDEX already has v23.157')

# ---------- progress.json ----------
p_path = os.path.join(BASE, 'qa-matrix', 'progress.json')
d = json.load(io.open(p_path, encoding='utf-8'))
d['updated_at'] = '2026-12-28T21:10:00.000Z'
d['version'] = '0.8.157 (v23.157)'
d['note_v23157'] = ('v23.157(0.8.157) — 2026-12-29 05:33 정기 회차 · 디자인·UI 개편 25탄. '
    '① 05-guest-save-sheet Google 버튼 흰 바탕 통일(흰 바탕 rgb(255,255,255)·ring-brand-200·text-ink·h 48·data-emphasis primary 유지 · 06a와 일관 · 연결 문구 2곳 "…옮겨요") '
    '② 05h 360px 슬림 띠 날씨 상태 문구 숨김(compactWeatherNow 시 max-[380px]:hidden · 360 "현지 06:49 현재 ☀️ 7° ¥ 100 = 824.47원" 잘림 0 · 390 전문 유지) '
    '③ 05 접힘 페이월 알약+힌트 한 덩어리 가운데 정렬(groupCenterOff 34→0 · 겹침 0 · 509px · 380자) '
    '④ 05c "지출"·"≈ ₩912,000" · 홈 히어로 ChevronRight · 예시 토글 "예시 일정 접기" · 구간 칩 페이드 w-16(64px) · ⑤ 지구본 토글 캡션 기각(목적지 241/240 · 여유 1px). '
    '검증: 단위 123종 실패 0(신규 verify:v23157:unit 5/5) · 화면 121종 121/121(신규 v23157 12/12) · 라이브 36/36 · directions 26/26 · ui 42/0 · qa 49/0 · pages 44/44 · v2334 13/13 · invite 47/47 · directions:live 17/17. '
    '분할: 단위 16r9 1,900/1,900(seed 0x16a9 → 16r 누적 18,200/22,437 · 잔여 4,237) · A10 25r5 180/180(seed 0x25b5 → 25r 900/1,004 · 잔여 104) · DB 7/7·보호 외 0. '
    '배포: 소스 8912dd3 · Vercel assets/index-BRm5lsAj.js · gh-pages assets/index-B-RtcjBe.js · SW moaplan-v23.157. '
    '교차리뷰 3.8-flash LGTM. 3자 평가: Gemini 7.8(−0.3 · 8.1/8.3/8.0/7.5/7.2/7.8) · GPT 8.0(0.0) · Haiku 7.5(+0.2) → 가중 7.76(+0.02) · 단순 7.77(−0.03) · 목표 9.5까지 −1.74.')
bnames = {b.get('batch') for b in d['batches']}
new_batches = [
  {'batch': 'v23.157-r16b9', 'size': 1900, 'passed': 1900, 'failed': 0,
   'axes': ['A01','A02','A03','A04','A05','A06','A07','A08','A09','A11','A12','A13'],
   'at': '2026-12-28T20:46:00.000Z',
   'note': '단위 16라운드 9차 — 16라운드 1~8차(16,300) 제외 잔여 풀 6,137에서 축별 비례 층화 1,900건(seed 0x16a9 · 475×4 청크 --only · scripts/_pick-round16b9-unit.mjs · qa-results/round16b9-c1~c4.json) · 1,900/1,900 통과 · 앱 결함 0 · 16r 누적 18,200/22,437(잔여 4,237)'},
  {'batch': 'v23.157-a10-r25b5', 'size': 180, 'passed': 180, 'failed': 0,
   'axes': ['A10'], 'at': '2026-12-28T20:50:00.000Z',
   'note': 'A10 실서버 25라운드 5차 — 25라운드 1~4차 720건 제외 잔여 풀 284에서 가족별 비례 층화 180(rls 125·rpc 26·limit 29 · seed 0x25b5 · qa-results/a10-r25b5-ids.json · scripts/_pick-round25b5.mjs) · 91+89 두 회차(166s·146s) · 게스트 204 · DB 7/7·보호 외 0 · 25r 900/1,004(잔여 104)'},
]
for nb in new_batches:
    if nb['batch'] not in bnames:
        d['batches'].append(nb)
json.dump(d, io.open(p_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('progress.json updated')

# ---------- notes.md ----------
notes = io.open(NOTES, encoding='utf-8').read()
head_marker = '## [사용자 지시 2026-12-26 05:28] 디자인·UI 사용자 친화적 대폭 개편'
note_sec = '''## 2026-12-29 05:33 (디자인·UI 개편 25탄 · 정기 회차 v23.157 · 사용자 12-26 05:28 "디자인 및 사용자ui를 사용자 친화적이게 대폭 개선해줘" · 12-25 12:26 목표 9.5·1시간 주기 · 12-25 14:31 가중 20/40/40 · 12-22 19:50 무료·웹 범위)

- **회차 연원**: 2026-12-28 20:32 UTC(12-29 05:32 KST) 정기 회차(`runs/20261228T203241Z` · handoff `🎨-모아플랜-디자인-ui-개편-25탄-v23-157`) · 직전 v23.156 평가(Gemini 8.1 · GPT 8.0 · Haiku 7.3 → 가중 7.74) 기준선.
- **채택·기각(전→후 실측)**:
  - ① **05-guest-save-sheet Google 버튼 흰 바탕 통일 채택** — 파란 채움(#175FD6) 위 4색 G → **흰 바탕 rgb(255,255,255) + ring-brand-200 rgb(185,214,255) + text-ink rgb(25,31,40) + 4색 G** · h 48 · data-emphasis=primary 유지 · 위 '백업 파일 다시 저장'(40px·회색 테두리·ink-soft)과 위계 구분 · active:bg-[#F7F8FA] · 접힘 본문도 동일 · 시트 488px · 스크롤 0 · 연결 문구 2곳 '…백업 파일로 옮기고' → **'…옮겨요 · 카카오는 새 계정이에요'**.
  - ② **05h 360px 슬림 띠 날씨 상태 문구 숨김 채택** — 상태 span `compactWeatherNow ? 'max-[380px]:hidden' : ''`(travelbar-weather-text) · 360 **'현지 06:49 현재 ☀️ 7° ¥ 100 = 824.47원'**(display none · dest cw=sw 58/58 · row 306/306 · 잘림 0) · 390 전문 유지(115/115) · emoji·기온·'현재'·환율 유지.
  - ③ **05 접힘 페이월 '(정식 결제 후)' 한 덩어리 가운데 정렬 채택** — 절대 위치 제거 → `mt-0.5 flex items-center justify-center gap-1.5` + `pro-restore-hint` `pointer-events-none whitespace-nowrap text-[12px] font-semibold leading-none text-ink-faint` · 390 알약 126~194·힌트 200~264 · 360 111~179/185~249 · 겹침 0 · groupCenterOff 34→**0** · 509px · 380자 · 약관 12사실.
  - ④ **3자 잔여 소품 채택** — 05c `'냄'→'지출'` · `'= ₩912,000'→'≈ ₩912,000'` · 홈 히어로 ChevronRight(aria-hidden) · 예시 토글 열림 **'예시 일정 접기'**(개수 제거 · 닫힘 N개 더 보기 유지) · 구간 칩 페이드 **w-9→w-16(64px) · via-white/90**.
  - ⑤ **기각**: 05h 지구본 토글 캡션 — 헤더 예산 390: 위치 공유 55 + 여행 토글 72 = 133 · 목적지 241(계약 ≥240 · 여유 1px) · '여행' 12px(24px) 시 토글 78~80 → 목적지 233~235 < 240 위반 → 기각(title·sr-only '여행 모드'·role=switch 유지). 홈 통계 예시 카운트는 다음 후보.
  - **구계약 갱신**: 버전 0.8.157/v23.157(scripts 158파일) · 단위 10여 종 · 화면 10종 · 신규 `v23157-unit-entry.ts`(5/5) · `v23157-check.mjs`(12/12) · `v23157-live-shots.mjs`(36/36).
- **검증**: typecheck · build:demo · verify:directions **26/26** · verify:ui **42/0** · verify:qa **49/0** · 단위 **123종 실패 0** · 화면 회귀 **121종 121/121** · build:pages:demo+verify:pages **44/44** · prod build+verify:v2334 **13/13** · verify:invite **47/47** · directions:live **17/17** · 라이브 **36/36**(게스트 204) · 교차리뷰(3.8-flash 1회 25.5s · 2,233자) **LGTM**.
- **분할 누적**: 단위 **16r9 1,900/1,900**(475×4 · seed 0x16a9 · 1~8차 16,300 제외 잔여 풀 6,137 · 앱 결함 0 → **16r 18,200/22,437**) · A10 실서버 **25r5 180/180**(91+89 · 166s·146s · rls 125·rpc 26·limit 29 · seed 0x25b5 · 게스트 204 → **25r 900/1,004** · DB 7계정 보호 7/7·보호 외 0).
- **배포**: 소스 `8912dd3` → Vercel `assets/index-BRm5lsAj.js` · gh-pages `assets/index-B-RtcjBe.js` · 둘 다 0.8.157 (v23.157) · SW `moaplan-v23.157`.
- **3자 외부 평가(라이브 v23.157)**: Gemini Pro(이미지 20장 · Google AI Pro · Helium 높음) **7.8**(8.1/8.3/8.0/7.5/7.2/7.8 · 1차 7.9 → 2차 7.8 · 직전 8.1 −0.3) · GPT-6 Luna(duck.ai 텍스트) **8.0**(7.8/8.5/8.2/8.0/7.2/8.0 · 0.0) · Haiku 5.5(duck.ai 텍스트) **7.5**(7.4/8.4/7.6/7.9/6.4/7.5 · +0.2) → **공식 가중 7.76(+0.02)** · 단순 7.77(−0.03) · **목표 9.5까지 −1.74**. 25탄 4건 판정: ① [실제 개선·폭 중] ② [실제 개선·폭 소 / 2차 360 컷 보류→확정] ③ [실제 개선·폭 소] ④ [실제 개선·폭 소~중] · 지구본 캡션 기각 3자 모두 타당(Haiku·GPT: 헤더 밖 대안 검토). Gemini 2차 신규 지적: 04b 홈 히어로 제목 말줄임·하단 '백업 파일 저장' 중복 · '이 기기와 서버에 임시 저장' vs '이 기기에만 저장' 문구 불일치 · 05d 약관 문체 혼용·'아이폰' 항목 위치 · demo-01/02 데모 제한 문구.
- **다음 v23.159 후보(무료·웹 범위)**: ① 04b 히어로 2줄 제목·중복 백업 링크 ② 홈 통계 예시 카운트 분리 ③ 저장 위치 문구 통일 ④ 05d 약관 문체·데모 문구 정합 ⑤ 06a·시트 Google 외형 일치·05h '길 찾기' vs 배너·방패/경고 톤 ⑥ 지구본 토글 대안·05c 반올림 주석 (보류 유지: 게스트 자동 이관·실지도/이동 시간·실결제).
- **정직 기록**: ① 직전 v23.156 GPT 프롬프트 A10 '720/1,012' 오타 → 이번에 정정 명시(720/1,004 → 900/1,004 · 두 duck.ai 모델 확인). ② Gemini 1차 프롬프트 05h 'D-20' 표기(실제 D-21)는 Gemini가 2차에서 지적. ③ 구글맵 데모 키 한도 소진 지속(OSM 폴백 · 신규 실지도 캡처 없음) · Open-Meteo 200 · photon 200. ④ 점수 하락(Gemini −0.3 · 단순 −0.03)을 재시도·선별로 덮지 않았다.
- **산출물**: `qa-results/external_ai_evaluation_v23157.md` · `.v23157_eval_*` · `.v23157_review_*` · `qa-results/v23157-live-1x/`(20장) · `qa-results/v23157-live/raw/`(22장) · `qa-results/round16b9-c1~c4.json` · `a10-r25b5-c1/c2.json`.

'''
if '## 2026-12-29 05:33 (디자인·UI 개편 25탄' not in notes:
    if head_marker not in notes:
        raise SystemExit('notes marker not found')
    notes = notes.replace(head_marker, note_sec + head_marker, 1)
    io.open(NOTES, 'w', encoding='utf-8').write(notes)
    print('notes updated')
else:
    print('notes already has v23.157')

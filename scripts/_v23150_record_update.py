import json, io, os

ROOT = '/workspace'
NOTES = f'{ROOT}/scheduled-actions/🧪-모아플랜-정기-테스트/notes.md'
INDEX = f'{ROOT}/work/moaplan/qa-matrix/INDEX.md'
PROG = f'{ROOT}/work/moaplan/qa-matrix/progress.json'

notes_sec = '''## 2026-12-28 12:30 (디자인·UI 개편 18탄 · 정기 회차 v23.150 · 사용자 12-26 05:28 "디자인 및 사용자ui를 사용자 친화적이게 대폭 개선해줘" · 12-25 12:26 목표 9.5·1시간 주기 · 14:31 가중치 20/40/40 · 12-22 19:50 무료·웹 범위)

- **회차 연원**: 2026-12-28 00:32 UTC(09:32 KST) 정기 회차(`runs/20261228T003241Z` · handoff `🎨-모아플랜-디자인-ui-개편-18탄-v23-150`) · 직전 v23.149 3자 평가 후보 중 무료·웹 범위 실행분 ① 05 페이월 기본 모달 정보 과밀 다이어트(Gemini 1순위) ② 05h 해외 상세 상단 적재 높이 완화(Gemini·Haiku) ③ 홈 게스트 백업 띠 다음 행동(GPT·Haiku) ④ 분할 누적(단위 16r2 1,900 · A10 24r4 180) ⑤ 구글맵 키·Open-Meteo 확인.
- **채택·기각 사유**:
  - ① 05 페이월 기본 모달(`05-paywall-boundary`) 정보 과밀 다이어트 **채택(1순위 응답)** — `ProModal.tsx` 재구성: 기본(접힘) = ① 헤더 ② 옵션 카드('팀 패스 · 지금 무료 · 출시 후 3,900원') ③ 혜택 카드(맨 위 한 줄 상태 띠 `pro-pass-free-box` 19px rgb(244,247,251) — '지금 베타 · 이 기기만' / '출시 후 1명 결제 · 최대 10명' → '패스에서 열려요' 2열 5칸 AI 코스 2회↑ 무제한 · 영수증 3장↑ 무제한 · 정산 리포트 CSV·PDF · 오프라인팩 저장·열람 · 포토북 사진 담기 30장↑ 무제한 → 맨 아래 '계속 무료 · 약속 라이브·일정 공유·기본 지도·N빵 정산' 한 줄 21px) ④ **새 접이식 `pro-more-details` '무료 비교 · 베타 조건 · 견본 보기 ▾'**(기본 닫힘 — 기준 문단 '무료는 이 기기 기준 · 항목별 한도는 위 표 참고' 12px · 효용 예시 '마지막 날 정산 — 총무 정산을 파일로 남겨요' · 견본 미리보기 버튼 2개 정산 리포트 ↗ / 오프라인 팩 ↗) ⑤ 약관 아코디언 '자세한 이용 안내 (가격·결제·환불)'(12사실 글자 그대로 — 지금(베타) 4 · 정식 출시 후 6 · 데이터·복원 2, **누락 0**) ⑥ 고정 단일 CTA '결제 없이 30일 체험 켜기' + '실결제 없음' 칩·고지 한 줄. 실측(전 → 후): 390×844 대화상자 **588 → 536px(−52px)** · 360×800 **604 → 552px** · 가시 글자 **454 → 397자** · details 2개 기본 닫힘 · 혜택 칸 24/24/24/24/24(5칸) · '베타' 1·'3,900원' 1.
  - ② 05h 해외 상세(랜드마크 1탭 직후) 상단 적재 높이 완화 **채택** — `TravelBar` compact 한 줄 슬림 띠 **34px**(row 24 · `data-compact=1` — 현지 시각 · 목적지/날씨 · 환율만, 설정 톱니·D-day·예보 칩·예보 줄은 일반 상태에서 그대로) + `wrap pt-1` · `guest-device-chip mb-0` · `landmark-next-action mb-1.5 py-1`. 실측 390·360 모두 헤더 **101px 유지** · **첫 장소 카드 top 333 → 275px(−58px)** · **지도 카드 top 598 → 540px(−58px)** · 가로 넘침 0.
  - ③ 홈 게스트 백업 띠 다음 행동 **채택(GPT·Haiku)** — `HomeScreen.tsx` `home-guest-backup-cta`: 백업이 확인된 게스트는 상태 '백업 완료 (1/2)' + 버튼 **'로그인 · 복원'**(`data-next=login`)으로 바뀜 · 백업 전에는 '백업 저장' 그대로 · 누르면 어느 쪽이든 게스트 저장 시트가 열리고 시트 단계 칩 1/2 ↔ 2/2 같은 기준(`nextStep=backupConfirmed?2:1`) · aria-label 3단계 안내 유지.
  - ④ 분할 누적 **채택** — 단위 **16라운드 2차 1,900/1,900**(475×4 · seed 0x16a2 · 1차 제외 풀 20,537 · 앱 결함 0 · `scripts/_pick-round16b2-unit.mjs` · `round16b2-c1~c4.json` · 16r 누적 3,800/22,437) · **A10 실서버 24라운드 4차 180/180**(90+90 · 161s·153s · limit 28·rls 126·rpc 26 · `scripts/_pick-round24b4.mjs` · `a10-r24b4-c1/c2.json` · **24r 720/1,004** · 게스트 delete_my_account 204×3 → `_a10-cleanup.mjs` · `verify:accounts --sweep` → auth.users 7).
  - ⑤ 구글맵 데모 키 **일일 한도 소진 지속**(12:00 KST 검증 `Maps Demo Key limit reached` · data-map-active=basic OSM 폴백 · 신규 실지도 캡처 없음) · **Open-Meteo HTTP 200 정상** · photon.komoot.io 000(0건 검색 검사는 빈 결과 스텁 계약 · v2358-check 스텁 추가).
  - 기각·변경 없음: 점검 항목 없음(3건 모두 채택) · Gemini 코드 리뷰 지적 4건은 아래와 같이 오탐/현행 유지.
- **검증**: typecheck · 단위 **117종 실패 0**(신규 verify:v23150:unit 4/4 · `qa-results/_v23150_units.log` · ProModal 구조 변경으로 깨진 구단위 21개 + 화면 20여 스크립트를 v23.150 계약으로 갱신 — 접힘 안 내용 `innerText || textContent` 폴백 · `pro-free-basis` '위 표' · `pro-pass-free-box` 한 줄(21px) · baseline border-b bg-[#F4F7FB] · v23150-unit-entry 정규식 창) · 화면 회귀 **114종 114/114**(신규 verify:v23150 9/9 · `_v23150_screen_status.json`) · 라이브 **17/17**(신규 `v23150-live-shots.mjs` 초점형 새 작성 · 게스트 정리 204 · `_v23150_live_shots.log`) · `verify:directions` **26/26** · verify:ui 42/0 · verify:qa 49/0 · verify:pages 44/44(build:pages:demo 후) · verify:v2334 13/13(prod build 후) · directions:live 17/17 · invite 47 PASS(0 fail).
- **분할 누적**: 단위 16r2 1,900/1,900 · A10 24r4 180/180 (위 ④).
- **교차검증**: `scripts/gemini-ask.mjs` `.v23150_review_prompt.md`(`.v23150_src.diff` 477줄) → gemini-3.8-flash 503(고부하) → **gemini-3.5-flash-lite 6.2s(3,059자)** — [중]① 접이식 안 견본 버튼 접근성 → 표준 `<details>` 공개 위젯(오탐) [중]② `pro-pass-free-box` truncate 정보 손실 → 실측 `_v23150_trunc_check.mjs` 390/360 모두 scrollWidth=clientWidth=190 잘림 0(오탐) [하]③ travelbar testid 공용 → 기존 계약 유지 [하]④ 홈 CTA 라벨 vs 시트 → nextStep=backupConfirmed?2:1 일관 · aria 3단계 유지. 전부 근거 기록, 변경 없음.
- **배포**: 소스 `307b5c7`(main·origin push) → Vercel **`assets/index-CPC5zGct.js`**(CSS `index-buflmRXL.css`) · gh-pages **`assets/index-duq0Vb5J.js`**(CSS `index-hmeb1FXz.css`) · 둘 다 0.8.150 (v23.150) · SW **`moaplan-v23.150`**.
- **3자 외부 평가(v23.150)**: Gemini Pro(이미지 **20장 전부** · 1차 10 → 같은 대화 2차 10 교차 최종 · Neon 모드 · 1차 9.2/9.4/9.4/8.7/8.8/9.1 → 최종 **9.1** = 9.2/9.4/**9.5**/8.7/8.8/9.1 · +0.1 · UI/UX +0.1 — "페이월 숨통 확보, 불투명함 없음" · 05h "체감 큰 개선" · 백업 띠 "논리적 어긋남 해소") · GPT-6 Luna **8.4**(8.2/8.8/8.4/8.5/7.6/8.4 · +0.2 · 웹 검색 1회 후 응답 · "실제 개선은 맞지만 폭은 제한적 · 세 지점의 마찰을 줄인 정밀 조정") · Claude Haiku 5.5 **6.8**(6.8/7.5/6.5/7.8/5.5/6.8 · +0.7 회복 · "실제 개선이나 '대폭'이라 부르기 어려움 · 페이월 접이식 안 접이식 중첩 남음 · 테스트는 안정성 증거이지 사용자 친화성 증거 아님") → **공식 가중 7.52→7.90 (+0.38)** · 단순 7.77→8.10 (+0.33) · **목표 9.5까지 −1.60** (직전 −1.98).
- **DB**: `auth.users` **7계정 유지(보호 7/7 · 보호 외 0)** — A10 24r4 게스트 204×3 · 라이브 17건 게스트 204 · `verify:accounts --sweep` 확인.
- **v23.151 후보**: ① (Gemini·Haiku) 페이월 중첩 구조 한 단계 정리(접이식 안 견본 버튼 or 약관 아코디언 중 한 축을 밖으로/하나로 · 법적 고지 12사실 그대로 · 기본 536px 이하 유지) ② (Gemini) 페이월 혜택 2열 5칸 시선 리듬(마지막 칸 문구 정리) · 지도 카드 '지도 크게 보기' vs 확대 아이콘 역할 중복 점검 · 360 지도 카드 제목 말줄임 문구 ③ (GPT·Haiku) 첫 화면·홈 우선순위(새 일정·기존 일정 참여 우선 · 가치 문장 한 줄) ④ (GPT·Haiku) 게스트→계정 이관 '로그인 직전 1회 안내' 보강(자동 이관 보류 유지 · 기존 시트·힌트와 중복 점검) ⑤ (GPT) 초보 사용자 첫 사용 성공률 체크리스트 ⑥ (Gemini) 팀 패스 가치 비교 한 줄(무료 대안 대비) ⑦ 단위 16r3 ~1,900 + A10 24r5 180건(24r 900/1,004) ⑧ 구글맵 키·Open-Meteo.
- **정직 기록/미해결**: ① 구글맵 데모 키 일일 한도 소진 지속 → 평가 캡처 전부 OSM 폴백 계약 세트(구글 스크립트 차단 · 신규 실지도 캡처 없음) ② photon.komoot.io 이 환경에서 000 → 0건 검색 검사는 빈 결과 스텁 계약 ③ 평가 20장 중 데모 보조 7장은 같은 컴포넌트·CSS 데모 빌드 컷(팩트 시트·프롬프트에 명시) ④ Gemini 응답 원문은 대화 페이지 스냅샷에서 옮겨 적은 사본 ⑤ GPT-6 Luna 웹 검색 1회(moaplan-app.vercel.app 링크 확인) 후 응답 · 텍스트 전용 2모델은 화면을 보지 못함 · 1회 평가(재시도·점수 선별 없음) ⑥ Gemini 3.8-flash 503 → 3.5-flash-lite 코드 리뷰 대체 ⑦ 게스트→계정 자동 이관·실결제·유료 지도 API 보류 유지 ⑧ 실사용자 행동 지표 부재(GPT·Haiku 2회 연속 지적).

'''

with open(NOTES, 'r', encoding='utf-8') as f:
    n = f.read()
marker = '## 2026-12-28 08:40 (디자인·UI 개편 17탄'
assert marker in n, 'notes marker missing'
if '## 2026-12-28 12:30 (디자인·UI 개편 18탄' not in n:
    n = n.replace(marker, notes_sec + marker, 1)
    with open(NOTES, 'w', encoding='utf-8') as f:
        f.write(n)
    print('notes updated')
else:
    print('notes already has v23.150 section')

index_sec = '''## v23.150 (0.8.150) — 2026-12-28 12:30 정기 회차 · **디자인·UI 개편 18탄** (1시간 주기 · 완료)

| 항목 | 내용 |
| --- | --- |
| 회차 연원 | 2026-12-28 00:32 UTC(12-28 09:32 KST) 정기 회차 `runs/20261228T003241Z` · handoff `🎨-모아플랜-디자인-ui-개편-18탄-v23-150` · 사용자 12-26 05:28 "디자인 및 사용자ui를 사용자 친화적이게 대폭 개선해줘" · 12-25 12:26 목표 9.5·1시간 주기 · 14:31 가중치 20/40/40 · 12-22 19:50 무료·웹 범위 |
| 기준선 | v23.149(0.8.149) 3자 가중 7.52 · 단순 7.77 · Gemini 9.0 / GPT-6 Luna 8.2 / Haiku 5.5 6.1 · 목표 9.5까지 −1.98 |
| ① 05 페이월 기본 모달 정보 과밀 다이어트 | **ProModal.tsx** 기본(접힘) = 헤더 → 옵션 카드 → 혜택 카드(상태 띠 `pro-pass-free-box` 19px → '패스에서 열려요' 2열 5칸 → '계속 무료' 한 줄 21px) → 새 접이식 `pro-more-details` '무료 비교 · 베타 조건 · 견본 보기'(기준 문단 '위 표' · 효용 예시 · 견본 버튼 2개) → 약관 아코디언 12사실 글자 그대로 → 고정 단일 CTA + '실결제 없음' · 실측 390 대화상자 **588→536px(−52px)** · 360 **604→552px** · 가시 글자 **454→397자** · details 2 닫힘 · 법적 고지 12문장 누락 0 |
| ② 05h 해외 상세 상단 적재 완화 | **TravelBar** compact 한 줄 슬림 띠 34px(row 24 · `data-compact=1` · 현지 시각·목적지/날씨·환율만) + `wrap pt-1` · `guest-device-chip mb-0` · `landmark-next-action mb-1.5 py-1` · 헤더 **101px 유지** · **첫 장소 카드 top 333→275px(−58px)** · **지도 카드 top 598→540px(−58px)** · 390·360 동일 · 가로 넘침 0 |
| ③ 홈 게스트 백업 띠 다음 행동 | **HomeScreen.tsx** `home-guest-backup-cta` — 백업 확인 상태 '백업 완료 (1/2)' + 버튼 **'로그인 · 복원'**(`data-next=login`) · 백업 전 '백업 저장' 그대로 · 시트 단계 칩 1/2 ↔ 2/2 같은 기준 · aria 3단계 유지 |
| ⑤ 외부 API | 구글맵 데모 키 **일일 한도 소진 지속**(12:00 KST 검증 `Maps Demo Key limit reached` · OSM 폴백) · **Open-Meteo HTTP 200 정상** · photon.komoot.io 000(빈 결과 스텁 계약) |
| 구계약 갱신 | 버전 0.8.150/v23.150 · SW moaplan-v23.150 · 신규 `v23150-unit-entry.ts`(4) · `v23150-check.mjs`(9) · `v23150-live-shots.mjs`(17) · ProModal 구조 변경 깨진 구단위 21개 + 화면 20여 스크립트 갱신(`innerText \\|\\| textContent` 폴백 · '위 표' · 한 줄 상태 띠 · baseline `border-b bg-[#F4F7FB]`) · v2358-check photon 빈 결과 스텁 |
| 검증 | 단위 **117종 실패 0**(신규 verify:v23150:unit 4/4) · 화면 회귀 **114종 114/114**(신규 verify:v23150 9/9) · 라이브 **17/17** · verify:directions 26/26 · verify:ui 42/0 · verify:qa 49/0 · verify:pages 44/44 · verify:v2334 13/13 · directions:live 17/17 · invite 47/47 |
| 분할 누적 | 단위 **16r2 1,900/1,900**(475×4 · seed 0x16a2 · 1차 제외 풀 20,537 · `scripts/_pick-round16b2-unit.mjs` · 16r 3,800/22,437) · A10 실서버 **24r4 180/180**(90+90 · 161s·153s · limit 28·rls 126·rpc 26 · `scripts/_pick-round24b4.mjs` · 24r 720/1,004) |
| 교차검증 | Gemini 코드 리뷰(`.v23150_gemini_review_raw.md` · 3.8-flash 503 → 3.5-flash-lite 6.2s · 3,059자 · diff 477줄) **[중]2·[하]2 전부 오탐/현행 유지 근거 기록**(표준 details · 실측 잘림 0 sw=cw=190 · 기존 testid 계약 · nextStep 일관) |
| 외부 평가 | Gemini Pro 이미지 **20장 전부** **9.1**(9.2/9.4/9.5/8.7/8.8/9.1 · +0.1 · 1차 UI/UX 9.4 → 2차 9.5) · GPT-6 Luna **8.4**(8.2/8.8/8.4/8.5/7.6/8.4 · +0.2) · Haiku 5.5 **6.8**(6.8/7.5/6.5/7.8/5.5/6.8 · +0.7 회복) → **공식 가중 7.52→7.90 (+0.38)** · 단순 7.77→8.10 (+0.33) · 목표 9.5까지 **−1.60** |
| 배포 | 소스 `307b5c7` → Vercel `assets/index-CPC5zGct.js`(CSS `index-buflmRXL.css`) · gh-pages `assets/index-duq0Vb5J.js`(CSS `index-hmeb1FXz.css`) · 둘 다 0.8.150 (v23.150) · SW `moaplan-v23.150` |
| DB | `auth.users` **7계정(보호 7/7 · 보호 외 0)** — A10 24r4 게스트 204×3 · 라이브 17건 게스트 204 |
| 다음 후보 | v23.151: ① (Gemini·Haiku) 페이월 중첩 구조 한 단계 정리(접이식 안 견본/약관 중 한 축 · 고지 12사실 그대로) ② (Gemini) 혜택 2열 5칸 시선 리듬 · 지도 카드 확대 버튼 중복 · 360 제목 말줄임 ③ (GPT·Haiku) 첫 화면·홈 우선순위 ④ (GPT·Haiku) 게스트 이관 로그인 직전 안내 보강 ⑤ (GPT) 첫 사용 성공률 체크리스트 ⑥ 단위 16r3 ~1,900 + A10 24r5 180건 ⑦ 구글맵 키·Open-Meteo |
| 산출물 | `qa-results/external_ai_evaluation_v23150.md` · `.v23150_eval_prompt_b1/b2/text.md` · `.v23150_eval_fact.md` · `.v23150_eval_gemini_img.md`(+`_turn1/_turn2`) / `_gpt_text.md` / `_haiku_text.md` · `.v23150_gemini_review_raw.md` · `.v23150_src.diff` · `qa-results/v23150-live-1x/`(20장) · `qa-results/v23150-live/raw/`(15장) · `scripts/v23150-{unit-entry.ts,check.mjs,live-shots.mjs}` · `scripts/_pick-round16b2-unit.mjs` · `scripts/_pick-round24b4.mjs` · `scripts/_mk-v23150-1x.mjs` |

'''

with open(INDEX, 'r', encoding='utf-8') as f:
    idx = f.read()
im = '## v23.149 (0.8.149) — 2026-12-28 08:40 정기 회차'
assert im in idx, 'index marker missing'
if '## v23.150 (0.8.150)' not in idx:
    idx = idx.replace(im, index_sec + im, 1)
    with open(INDEX, 'w', encoding='utf-8') as f:
        f.write(idx)
    print('index updated')
else:
    print('index already has v23.150 section')

with open(PROG, 'r', encoding='utf-8') as f:
    d = json.load(f)
d['updated_at'] = '2026-12-28T03:35:00.000Z'
d['version'] = '0.8.150 (v23.150)'
d['note_v23150'] = ("v23.150 (0.8.150) — 디자인·UI 개편 18탄(정기 회차 · 사용자 지시 12-26 05:28 · 무료·웹 범위): "
 "① 05 페이월 기본 모달 정보 과밀 다이어트(ProModal.tsx · 기본 접힘 = 상태 띠 pro-pass-free-box 19px → '패스에서 열려요' 2열 5칸 → '계속 무료' 한 줄 → 새 접이식 pro-more-details '무료 비교 · 베타 조건 · 견본 보기'(기준 '위 표' · 효용 예시 · 견본 버튼 2개) → 약관 12사실 그대로 → 단일 CTA + '실결제 없음' · 실측 390 대화상자 588→536px(−52px) · 360 604→552px · 가시 글자 454→397자 · details 2 닫힘 · 법적 고지 12문장 누락 0). "
 "② 05h 해외 상세(랜드마크 1탭 직후) 상단 적재 완화(TravelBar compact 34px 한 줄 슬림 띠 data-compact=1 · wrap pt-1 · guest-device-chip mb-0 · landmark-next-action mb-1.5 py-1 · 헤더 101 유지 · 첫 장소 카드 top 333→275px(−58px) · 지도 카드 598→540px(−58px) · 390·360 · 넘침 0). "
 "③ 홈 게스트 백업 띠 다음 행동(HomeScreen home-guest-backup-cta — 백업 확인 상태 '백업 완료 (1/2)' + '로그인 · 복원' data-next=login · 백업 전 '백업 저장' · 시트 칩 1/2↔2/2 nextStep=backupConfirmed?2:1 · aria 3단계 유지). "
 "④ 검증: 단위 117종 실패 0(신규 verify:v23150:unit 4/4 · 구단위 21개·화면 20여 스크립트 v23.150 계약 갱신) · 화면 114종 114/114(신규 verify:v23150 9/9) · 라이브 17/17(신규 v23150-live-shots · 게스트 204) · verify:ui 42/0 · qa 49/0 · pages 44/44 · v2334 13/13 · directions 26/26 · directions:live 17/17 · invite 47/47 · 단위 16r2 1,900/1,900(seed 0x16a2 · 475×4 · 1차 제외 풀 20,537 · 앱 결함 0 · 16r 3,800/22,437) · A10 24r4 180/180(90+90 · limit 28·rls 126·rpc 26 · 24r 720/1,004 · 게스트 204×3 + sweep) · DB 7/7. "
 "⑤ Gemini 코드 리뷰(gemini-3.8-flash 503 → gemini-3.5-flash-lite 6.2s · 3,059자 · diff 477줄): [중]2·[하]2 전부 오탐/현행 유지 근거 기록(표준 details · 실측 잘림 0 sw=cw=190 · 기존 testid 계약 · nextStep 일관). "
 "⑥ 배포: 소스 307b5c7 → Vercel assets/index-CPC5zGct.js(CSS index-buflmRXL.css) · gh-pages assets/index-duq0Vb5J.js(CSS index-hmeb1FXz.css) · SW moaplan-v23.150. "
 "⑦ 3자 외부 평가: Gemini Pro 이미지 20장 전부 9.1(9.2/9.4/9.5/8.7/8.8/9.1 · +0.1 · 1차 UI/UX 9.4→2차 9.5) · GPT-6 Luna 8.4(8.2/8.8/8.4/8.5/7.6/8.4 · +0.2) · Haiku 5.5 6.8(6.8/7.5/6.5/7.8/5.5/6.8 · +0.7 회복) → 공식 가중 7.52→7.90(+0.38) · 단순 7.77→8.10(+0.33) · 목표 9.5까지 −1.60. "
 "⑧ 구글맵 데모 키 일일 한도 소진 지속(OSM 폴백) · Open-Meteo HTTP 200 정상 · photon.komoot.io 000(빈 결과 스텁 계약).")
bnames = [b['batch'] for b in d['batches']]
if 'v23.150-r16b2' not in bnames:
    d['batches'].append({
        'batch': 'v23.150-r16b2', 'size': 1900, 'passed': 1900, 'failed': 0,
        'axes': ['A01', 'A02', 'A03', 'A04', 'A05', 'A06', 'A07', 'A08', 'A09', 'A11', 'A12', 'A13'],
        'at': '2026-12-28T03:35:00.000Z',
        'note': '단위 16라운드 2차 — 16라운드 1차(1,900) 제외 잔여 풀 20,537에서 축별 비례 층화 1,900건(seed 0x16a2 · 475×4 청크 --only · qa-results/round16b2-c1~c4.json · scripts/_pick-round16b2-unit.mjs) · 통과 1,900/1,900 · 앱 결함 0 · 16r 누적 3,800/22,437(잔여 18,637)'
    })
if 'v23.150-a10-r24b4' not in bnames:
    d['batches'].append({
        'batch': 'v23.150-a10-r24b4', 'size': 180, 'passed': 180, 'failed': 0, 'axes': ['A10'],
        'at': '2026-12-28T03:35:00.000Z',
        'note': 'A10 실서버 24라운드 4차 — 24라운드 1~3차(720) 제외 잔여에서 가족별 비례 층화 180(limit 28·rls 126·rpc 26 · seed 0x24b4 · qa-results/a10-r24b4-ids.json · scripts/_pick-round24b4.mjs) · 90+90 두 회차(161s·153s) · 통과 180/180 · 게스트 delete_my_account 204×3 + _a10-cleanup + verify:accounts --sweep → auth.users 7 · 24r 누적 720/1,004(잔여 284)'
    })
with open(PROG, 'w', encoding='utf-8') as f:
    json.dump(d, f, ensure_ascii=False, indent=2)
print('progress updated', d['version'], d['updated_at'], len(d['batches']))

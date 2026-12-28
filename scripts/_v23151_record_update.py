import json

ROOT = '/workspace'
NOTES = f'{ROOT}/scheduled-actions/🧪-모아플랜-정기-테스트/notes.md'
INDEX = f'{ROOT}/work/moaplan/qa-matrix/INDEX.md'
PROG = f'{ROOT}/work/moaplan/qa-matrix/progress.json'

notes_sec = '''## 2026-12-28 15:30 (디자인·UI 개편 19탄 · 정기 회차 v23.151 · 사용자 12-26 05:28 "디자인 및 사용자ui를 사용자 친화적이게 대폭 개선해줘" · 12-25 12:26 목표 9.5·1시간 주기 · 12-25 14:31 가중 20/40/40 · 12-22 19:50 무료·웹 범위)

- **회차 연원**: 2026-12-28 04:32 UTC(13:32 KST) 정기 회차(`runs/20261228T043241Z` · handoff `🎨-모아플랜-디자인-ui-개편-19탄-v23-151`) · 직전 v23.150 3자 평가(Gemini 9.1 · GPT 8.4 · Haiku 6.8 · 가중 7.90) 후보 중 무료·웹 범위에서 실행 가능한 4개(① 페이월 접이식 위계 ② 2열 5칸 리듬+가치 한 줄 ③ 지도 컨트롤 중복·360 제목 ④ 이관 안내·첫 화면 점검) + 분할 누적(16r3 · A10 24r5) + 외부 API 상태 확인을 수행.
- **채택·기각 사유**:
  - ① 05 페이월 접이식 위계 단정화 **채택(Haiku·Gemini)** — `ProModal.tsx`: v23.150 의 접이식 두 줄(pro-more-details '무료 비교 · 베타 조건 · 견본 보기' + pro-terms-accordion '자세한 이용 안내')을 **한 줄** `<details data-testid="pro-terms-accordion">` 로 통합. summary = '견본 · 무료 비교 · 이용 안내 (가격·결제·환불) ▾' / 'Samples · free compare · details (price, billing, refunds)' · 기본 닫힘 · `{!pro &&}` 밖 유지(pro 사용자도 보임). body(`pro-more-body`) = 견본 버튼 2개(pro-sample-report · pro-sample-offline) → 기준 문단(pro-free-basis '무료 한도는 이 기기 기준 · 항목별 한도는 위 표') → 마지막 날 정산(pro-pass-paid-box) → 약관 3묶음 12불릿(글자 그대로 · 누락 0 · space-y-0.5 12px/17px ink). pro-more-details testid 제거. 실측 390 대화상자 **536→526px(−10)** · 360 **552→542px(−10)** · details 2→1 · 가시 글자 397→414자(+17 · 요약 라벨 길어짐+가치 한 줄) · 펼친 높이 512px(약관 묶음 379).
  - ② 05 페이월 2열 5칸 홀수 칸 리듬 **채택(Gemini)** — 5번째 li(포토북 사진 담기) 안 span 을 `flex h-6 items-center justify-center gap-1.5 px-1` 로 가운데 정렬(이전 space-between 좌우 끝) · 문구·높이 24 그대로 · 앞 4칸 유지.
  - ③ 05 페이월 무료 대안 대비 가치 한 줄 **채택(Gemini·Haiku)** — 격자 아래·계속 무료 위 `<p data-testid="pro-vs-alt">` = '카톡 투표·구글 시트 대신 — ' + 굵은 브랜드 '한도 없이, 정산 파일까지'(12px · 390 292px · 360 262px · h 16 한 줄).
  - ④ 05h 지도 상단 컨트롤 중복 정리 **채택(Gemini)** — `RouteMap.tsx`: '지도 크게 보기' 1회 힌트를 칩 버튼(82×28)에서 ⤢ 버튼의 글자 라벨 span(66×16 · right = imm.left−8 · 같은 toggleImmersive · aria-hidden · text-brand-700)으로 바꿔 버튼 2→1(확장 32×32 ⤢ + 조작) · 사용 후 라벨 '크게'·몰입 중 '원래' 유지 · 44px 히트 띠 유지.
  - ⑤ 05h 360px 지도 카드 제목 말줄임 해소 **채택(Gemini)** — stat span `data-testid="route-map-stat"` + aria-label 온전한 문장 · 머리말('지도에 '/'총 ') `hidden min-[380px]:inline` · 360 '1곳'(제목 73/81 잘림 → **81/81 말줄임 0**) · 390 '지도에 1곳' · 가운뎃점(·) 구분자로 `Day 1 동선 지도 · 1곳` 자연 표기.
  - ⑥ 게스트 이관 로그인 직전 1회 안내·첫 화면 우선순위 **점검·변경 없음(GPT·Haiku)** — `login-guest-backup-note` · `guest-restore-prompt`(백업 있을 때 1회) · `home-guest-import` · 홈 히어로+3단계 흐름 이미 반영 확인.
  - ⑦ 분할 누적 **채택** — 단위 **16라운드 3차 1,900/1,900**(475×4 · seed 0x16a3 · 1~2차 제외 잔여 풀 18,637 · 앱 결함 0 · `scripts/_pick-round16b3-unit.mjs` · `round16b3-c1~c4.json` · 16r 누적 5,700/22,437) · **A10 실서버 24라운드 5차 180/180**(91+89 · 142s·135s · limit 27·rls 127·rpc 26 · seed 0x24b5 · `a10-r24b5-c1/c2.json` · 24r 실행 누계 900/1,004 · 게스트 delete_my_account 204 → `auth.users` 7계정 보호 7/7).
  - ⑧ 외부 상태 — 구글맵 데모 키 **일일 한도 소진 지속**(15:08 KST `verify:ui` 실행 `Maps Demo Key limit reached` · data-map-active=basic OSM 폴백 · 신규 실지도 캡처 없음) · **Open-Meteo HTTP 200 정상** · photon.komoot.io curl 200(전회 000) · 유료 지도·실결제·커스텀 도메인·게스트 자동 이관은 보류 유지.
- **검증**: typecheck · 단위 **118종 실패 0**(신규 verify:v23151:unit 6/6 · 버전 리터럴 98개 파일 151 치환 · 페이월 구조 단위 18개 v23.151 계약 갱신 · `qa-results/_v23151_units.log`) · 화면 회귀 **115종 115/115**(신규 verify:v23151 18/18 · `_v23151_screen_status.json` · 구스크립트 16개 계약 갱신: 약관 묶음 높이 기준·접이식 열기·금액 1곳(약관 제외)·360 제목/수치·포토북 가운데 정렬·버전) · 라이브 **21/21**(`v23151-live-shots` · Vercel+Pages 0.8.151/SW · 390/360 페이월 접힘 526/542·펼침 12불릿 · 제목 81/81 · 컨트롤 span+⤢ 1버튼 · 게스트 204) · verify:directions 26/26 · directions:live 17/17 · invite 47/47 · verify:ui 42/0 · verify:qa 49/0 · verify:pages 44/44 · verify:v2334 13/13.
- **분할 누적**: 단위 16r3 1,900/1,900 · A10 24r5 180/180 (위 ⑦).
- **교차검증**: `scripts/gemini-ask.mjs` `.v23151_review_prompt.md`(`.v23151_src.diff` 248줄) → gemini-3.8-flash 503×3 → **gemini-3.5-flash-lite 48.1s(1,861자)** — [중] 힌트 span aria-hidden+onClick → 의도된 설계: 실제 조작은 옆 32×32 ⤢ `<button aria-label="지도 크게 보기">` 하나(키보드·SR 이름·Enter)이며 span 클릭은 마우스 보조 타깃 → 현행 유지. [하] 360 '· 1곳' 가운뎃점 고아 → 라이브 360 캡처에서 제목·수치 구분자로 자연 표기(`Day 1 동선 지도 · 1곳`) → 오탐. ①②③⑥ 결함 없음.
- **배포**: 소스 `2ad66ce`(main·origin push) → Vercel **`assets/index-C6VVwZBd.js`**(CSS `index-buflmRXL.css`) · gh-pages **`assets/index-DtZ1DbEU.js`**(CSS `index-hmeb1FXz.css`) · 둘 다 0.8.151 (v23.151) · SW **`moaplan-v23.151`** (라이브 확인) · 기록 커밋은 별도.
- **3자 외부 평가(v23.151)**: Gemini Pro(이미지 **20장 전부** · 1차 10 → 같은 대화 2차 10 교차 최종 · Google AI Pro · Neon · 1차 9.1/9.2/9.2/8.1/8.0/8.7 → 최종 **8.7** = 9.1/9.2/**9.3**(+0.1)/8.1/8.0/8.7 · 직전 9.1 −0.4 — 이번 응답에서 비UI 항목을 낮게 매김) · GPT-6 Luna(텍스트 전용 · 웹 검색 1회) **8.4** = 8.5/8.8/8.4/8.5/7.5/8.4(변동 없음) · Claude Haiku 5.5(텍스트 전용) **7.7** = 7.8/8.0/7.6/8.3/6.8/7.7(+0.9 회복) → **공식 가중 7.90 → 8.18(+0.28)** · 단순 8.10 → 8.27(+0.17) · **목표 9.5까지 −1.32**(직전 −1.60) · 항목별 가중 첫인상 7.84→8.34 · 핵심 8.40→8.56 · UI/UX 7.86→8.26 · 실용 8.26→8.34 · 수익 7.00→7.32. 판정: Gemini "시각 노이즈 뚜렷하게 줄어(체감 중)·방향 정확한 폴리싱(+0.1 내외)" · GPT "문제와 대응 직접 연결·합리적 개선" · Haiku "정리는 되었지만 다이어트는 아직 아님(체감 ①④)". 각 1회·재시도/점수 선별 없음.
- **DB**: `auth.users` **7계정 유지(보호 7/7 · 보호 외 0)** — A10 24r5 게스트 204(90건→89건 두 회차 각각 정리) · 라이브 21건 게스트 204 · `verify:accounts --sweep`(잔존 익명 4 삭제) 후 확인.
- **v23.153 후보**: ① (Haiku 1순위·Gemini) 페이월 기본 정보 총량 한 번 더 줄여 가시 글자 414→400자 아래로 다이어트(법적 고지 12사실 그대로 · 기본 536 이하 유지) ② (GPT·Haiku 공통) 게스트→계정 이관 마찰 완화 '한 화면 안내'(자동 이관 보류 유지) ③ (Gemini) 지도 카드 하단 '구글맵 동선 보기'·'외부 지도 길찾기' 역할 겹침 정리 ④ (GPT·Haiku) 첫 화면 핵심 행동(새 일정·참여) 우선순위 점검 ⑤ 접근성 자동 점검·복구/실패 상태(네트워크·링크 만료·백업 불일치·검색 0건) 점검. 보류 유지: 게스트 자동 이관·해외 장소 구조화·유료 지도·실결제·커스텀 도메인·상세 헤더 축소.
- **정직 기록/미해결**: ① 실사용자 지표(설치·재방문·전환) 없음 — 모든 점수는 AI 정적 평가 ② 구글맵 데모 키 일일 한도 소진 지속 → 평가 캡처 전부 OSM 폴백 계약 세트(신규 실지도 캡처 없음) ③ 데모 보조 컷 7장(`_v23151_extra_shots.mjs`)은 데모 빌드 캡처(라이브와 같은 코드) ④ Gemini 9.1→8.7 변동은 같은 입력의 단일 응답 판정 변동(UI/UX 항목은 9.3) ⑤ A10 24r b1·b2 31건 겹침으로 고유 실행 869건(실행 누계 900/1,004) · `a10-r24b4-ids.json` 은 b4 결과에서 복원(고유 제외 집합 보존) ⑥ Gemini 평문 전송 중 백틱·굵게 표시 일부 그대로 노출(판정 영향 없음).

'''

index_sec = '''## v23.151 (0.8.151) — 2026-12-28 15:30 정기 회차 · **디자인·UI 개편 19탄** (1시간 주기 · 완료)

| 항목 | 내용 |
| --- | --- |
| 회차 연원 | 2026-12-28 04:32 UTC(12-28 13:32 KST) 정기 회차 `runs/20261228T043241Z` · handoff `🎨-모아플랜-디자인-ui-개편-19탄-v23-151` · 사용자 12-26 05:28 "디자인 및 사용자ui를 사용자 친화적이게 대폭 개선해줘" · 목표 9.5 · 가중 20/40/40 · 무료·웹 범위 |
| 기준선 | v23.150(0.8.150) 3자 가중 7.90 · 단순 8.10 · Gemini 9.1 / GPT-6 Luna 8.4 / Haiku 5.5 6.8 · 목표 9.5까지 −1.60 |
| ① 05 페이월 접이식 한 줄 통합 | **ProModal.tsx** 접이식 2줄(`pro-more-details`+`pro-terms-accordion`) → 한 줄 `pro-terms-accordion`('견본 · 무료 비교 · 이용 안내 (가격·결제·환불) ▾' · 기본 닫힘 · pro 사용자도 보임) · 펼침 = 견본 버튼 2개 → 기준 문단 → 마지막 날 정산 → 약관 3묶음 12불릿(글자 그대로 누락 0) · 390 536→**526px** · 360 552→**542px** · details 2→1 · 가시 글자 397→414 |
| ② 05 페이월 2열 5칸 리듬 | 5번째 li(포토북 사진 담기) 가운데 정렬(`justify-center gap-1.5 · h-6 24px · px-1`) · 앞 4칸 space-between 유지 |
| ③ 05 페이월 가치 한 줄 | `pro-vs-alt` '카톡 투표·구글 시트 대신 — 한도 없이, 정산 파일까지' 12px 한 줄(390 292px · 360 262px · h 16) · 격자 아래·계속 무료 위 |
| ④ 05h 지도 컨트롤 중복 정리 | **RouteMap.tsx** 1회 힌트 칩 버튼(82×28) → ⤢ 버튼 글자 라벨 span(66×16 · right=imm.left−8 · 같은 토글 · aria-hidden) · 버튼 2→1(확장 32×32 + 조작) · 사용 후 '크게'·몰입 중 '원래' 유지 |
| ⑤ 05h 360px 제목 말줄임 해소 | `route-map-stat` + aria-label 온전한 문장 · 머리말만 `hidden min-[380px]:inline` · 360 제목 **81/81(잘림 0)** · 360 수치 '1곳' / 390 '지도에 1곳' |
| ⑥ 이관 안내·첫 화면 점검 | 변경 없음 — `login-guest-backup-note`·`guest-restore-prompt`(1회)·`home-guest-import`·히어로+3단계 흐름 이미 반영 확인 |
| ⑦ 외부 API | 구글맵 데모 키 **일일 한도 소진 지속**(15:08 KST `Maps Demo Key limit reached` · OSM 폴백) · **Open-Meteo HTTP 200 정상** · photon.komoot.io curl 200 |
| 구계약 갱신 | 버전 0.8.151/v23.151 · SW moaplan-v23.151 · 신규 `v23151-unit-entry.ts`(6) · `v23151-check.mjs`(18) · `v23151-live-shots.mjs`(21) · unit-entry 98개 버전 리터럴 · 페이월 구조 단위 18개·화면 16개 스크립트 v23.151 계약(약관 묶음 높이 기준 · 한 줄 접이식 열기 · 약관 제외 금액 1곳 · 360 제목/수치 · 가운데 정렬 · 버전) |
| 검증 | 단위 **118종 실패 0**(신규 verify:v23151:unit 6/6) · 화면 회귀 **115종 115/115**(신규 verify:v23151 18/18) · 라이브 **21/21** · verify:directions 26/26 · directions:live 17/17 · invite 47/47 · verify:ui 42/0 · verify:qa 49/0 · verify:pages 44/44 · verify:v2334 13/13 · typecheck |
| 분할 누적 | 단위 **16r3 1,900/1,900**(475×4 · seed 0x16a3 · 1~2차 제외 풀 18,637 · `scripts/_pick-round16b3-unit.mjs` · 16r 5,700/22,437) · A10 실서버 **24r5 180/180**(91+89 · 142s·135s · limit 27·rls 127·rpc 26 · seed 0x24b5 · `scripts/_pick-round24b5.mjs` · 24r 실행 누계 900/1,004) |
| 교차검증 | Gemini 코드 리뷰(`.v23151_review_out.md` · 3.8-flash 503×3 → 3.5-flash-lite 48.1s · 1,861자 · diff 248줄) **[중]1·[하]1 오탐/현행 유지 근거 기록**(옆 ⤢ `<button aria-label>` 이 조작 담당 · 360 `Day 1 동선 지도 · 1곳` 자연 표기) |
| 외부 평가 | Gemini Pro 이미지 **20장 전부** **8.7**(9.1/9.2/**9.3**/8.1/8.0/8.7 · UI/UX +0.1 · 직전 9.1 −0.4) · GPT-6 Luna **8.4**(8.5/8.8/8.4/8.5/7.5/8.4 · 변동 없음) · Haiku 5.5 **7.7**(7.8/8.0/7.6/8.3/6.8/7.7 · +0.9) → **공식 가중 8.18(+0.28)** · 단순 8.27(+0.17) · 목표 9.5까지 **−1.32** |
| 배포 | 소스 `2ad66ce` → Vercel `assets/index-C6VVwZBd.js`(CSS `index-buflmRXL.css`) · gh-pages `assets/index-DtZ1DbEU.js`(CSS `index-hmeb1FXz.css`) · 둘 다 0.8.151 (v23.151) · SW `moaplan-v23.151` |
| DB | `auth.users` **7계정(보호 7/7 · 보호 외 0)** — A10 24r5 게스트 204 ×2회차 · 라이브 21건 게스트 204 · sweep 잔존 익명 4 삭제 |
| 다음 후보 | v23.153: ① (Haiku·Gemini) 페이월 기본 정보 총량 한 번 더 다이어트(가시 글자 414→400 아래 · 고지 12사실 그대로) ② (GPT·Haiku) 게스트 이관 '한 화면 안내'(자동 이관 보류) ③ (Gemini) 지도 카드 하단 두 버튼 역할 정리 ④ (GPT·Haiku) 첫 화면 핵심 행동 우선순위 ⑤ 접근성 자동 점검·복구/실패 상태 점검 |
| 산출물 | `qa-results/external_ai_evaluation_v23151.md` · `.v23151_eval_prompt_b1/b2/text.md` · `.v23151_eval_fact.md` · `.v23151_eval_gemini_turn1.md`/`_turn2.md` · `_gpt_text.md` · `_haiku_text.md` · `.v23151_review_prompt.md`/`_out.md`/`_src.diff` · `v23151-live-1x/` 22장 · `v23151-live/raw/` 22장 · `v23151/` · `_v23151_*.log` |

'''

with open(NOTES, 'r', encoding='utf-8') as f:
    n = f.read()
marker = '## 2026-12-28 12:30 (디자인·UI 개편 18탄'
assert marker in n, 'notes marker missing'
if '## 2026-12-28 15:30 (디자인·UI 개편 19탄' not in n:
    n = n.replace(marker, notes_sec + marker, 1)
    with open(NOTES, 'w', encoding='utf-8') as f:
        f.write(n)
    print('notes updated')
else:
    print('notes already has v23.151 section')

with open(INDEX, 'r', encoding='utf-8') as f:
    idx = f.read()
im = '## v23.150 (0.8.150) — 2026-12-28 12:30 정기 회차'
assert im in idx, 'index marker missing'
if '## v23.151 (0.8.151)' not in idx:
    idx = idx.replace(im, index_sec + im, 1)
    with open(INDEX, 'w', encoding='utf-8') as f:
        f.write(idx)
    print('index updated')
else:
    print('index already has v23.151 section')

with open(PROG, 'r', encoding='utf-8') as f:
    d = json.load(f)
d['updated_at'] = '2026-12-28T06:40:00.000Z'
d['version'] = '0.8.151 (v23.151)'
d['note_v23151'] = ("v23.151 (0.8.151) — 디자인·UI 개편 19탄(정기 회차 · 사용자 지시 12-26 05:28 · 무료·웹 범위): "
 "① 05 페이월 접이식 한 줄 통합(ProModal.tsx · pro-more-details+pro-terms-accordion → 한 줄 pro-terms-accordion '견본 · 무료 비교 · 이용 안내 (가격·결제·환불)' · 펼침 = 견본 버튼 2 → 기준 문단 → 마지막 날 정산 → 약관 3묶음 12사실 그대로 · 390 536→526px · 360 552→542px · details 2→1 · 가시 글자 397→414) "
 "② 05 페이월 2열 5칸 마지막 홀수 칸(포토북) 가운데 정렬(justify-center gap-1.5 · h 24) "
 "③ 05 페이월 무료 대안 대비 가치 한 줄 pro-vs-alt('카톡 투표·구글 시트 대신 — 한도 없이, 정산 파일까지' 12px 한 줄) "
 "④ 05h 지도 컨트롤 중복 정리(RouteMap.tsx · '지도 크게 보기' 칩 버튼 → ⤢ 버튼 글자 라벨 span 66×16 · 버튼 2→1 · 사용 후 '크게' 유지) "
 "⑤ 05h 360px 제목 말줄임 해소(머리말만 hidden min-[380px]:inline · 제목 81/81 · 360 '1곳'/390 '지도에 1곳' · aria-label 온전) "
 "⑥ 이관 안내·첫 화면 우선순위는 기존 반영 확인(변경 없음) "
 "⑦ 검증: 단위 118종 실패 0(신규 verify:v23151:unit 6/6) · 화면 115종 115/115(신규 verify:v23151 18/18) · 라이브 21/21(신규 v23151-live-shots · 게스트 204) · verify:directions 26/26 · directions:live 17/17 · invite 47/47 · verify:ui 42/0 · verify:qa 49/0 · verify:pages 44/44 · verify:v2334 13/13 · typecheck "
 "⑧ 분할 누적: 단위 16r3 1,900/1,900(seed 0x16a3 · 잔여 18,637 · 16r 누계 5,700/22,437) · A10 24r5 180/180(91+89 · limit 27·rls 127·rpc 26 · seed 0x24b5 · 24r 실행 누계 900/1,004) · DB 7계정 보호 7/7 "
 "⑨ Gemini 코드 리뷰(gemini-3.8-flash 503×3 → gemini-3.5-flash-lite 48.1s · 1,861자 · diff 248줄): [중]1·[하]1 오탐/현행 유지 근거 기록(옆 ⤢ button aria-label 이 조작 담당 · 360 'Day 1 동선 지도 · 1곳' 자연 표기) "
 "⑩ 배포: 소스 2ad66ce → Vercel assets/index-C6VVwZBd.js(CSS index-buflmRXL.css) · gh-pages assets/index-DtZ1DbEU.js(CSS index-hmeb1FXz.css) · SW moaplan-v23.151 "
 "⑪ 3자 외부 평가: Gemini Pro 이미지 20장 전부 8.7(9.1/9.2/9.3/8.1/8.0/8.7 · UI/UX +0.1 · 직전 9.1 −0.4) · GPT-6 Luna 8.4(8.5/8.8/8.4/8.5/7.5/8.4 · 변동 없음) · Haiku 5.5 7.7(7.8/8.0/7.6/8.3/6.8/7.7 · +0.9) → 공식 가중 7.90→8.18(+0.28) · 단순 8.10→8.27 · 목표 9.5까지 −1.32 "
 "⑫ 구글맵 데모 키 일일 한도 소진 지속(OSM 폴백) · Open-Meteo HTTP 200 정상 · photon.komoot.io curl 200.")
bnames = [b['batch'] for b in d['batches']]
if 'v23.151-r16b3' not in bnames:
    d['batches'].append({
        'batch': 'v23.151-r16b3', 'size': 1900, 'passed': 1900, 'failed': 0,
        'axes': ['A01', 'A02', 'A03', 'A04', 'A05', 'A06', 'A07', 'A08', 'A09', 'A11', 'A12', 'A13'],
        'at': '2026-12-28T06:40:00.000Z',
        'note': '단위 16라운드 3차 — 16라운드 1~2차(각 1,900) 제외 잔여 풀 18,637에서 축별 비례 층화 1,900건(seed 0x16a3 · 475×4 청크 --only · qa-results/round16b3-c1~c4.json · scripts/_pick-round16b3-unit.mjs) · 통과 1,900/1,900 · 실패 0 · 16r 누적 5,700/22,437',
    })
if 'v23.151-a10-r24b5' not in bnames:
    d['batches'].append({
        'batch': 'v23.151-a10-r24b5', 'size': 180, 'passed': 180, 'failed': 0, 'axes': ['A10'],
        'at': '2026-12-28T06:40:00.000Z',
        'note': 'A10 실서버 24라운드 5차 — 24라운드 1~4차 제외 잔여에서 가족별 비례 층화 180(rls 127·limit 27·rpc 26 · seed 0x24b5 · qa-results/a10-r24b5-ids.json · scripts/_pick-round24b5.mjs) · 91+89 두 회차(142s·135s) · 통과 180/180 · 게스트 delete_my_account 204 → auth.users 7계정 보호 7/7 · 24r 실행 누계 900/1,004(고유 869)',
    })
with open(PROG, 'w', encoding='utf-8') as f:
    json.dump(d, f, ensure_ascii=False, indent=2)
print('progress updated', d['version'], d['updated_at'], len(d['batches']))

import json, pathlib

ROOT = pathlib.Path('/workspace/work/moaplan')
INDEX = ROOT / 'qa-matrix/INDEX.md'
PROG = ROOT / 'qa-matrix/progress.json'
NOTES = pathlib.Path('/workspace/scheduled-actions/🧪-모아플랜-정기-테스트/notes.md')

index_section = """## v23.155 (0.8.155) — 2026-12-29 01:30 정기 회차 · **디자인·UI 개편 23탄** (1시간 주기 · 완료)

| 항목 | 내용 |
| --- | --- |
| 회차 연원 | 2026-12-28 15:32 UTC(12-29 00:32 KST) 정기 회차 `runs/20261228T153241Z` · handoff `🎨-모아플랜-디자인-ui-개편-23탄-v23-155` · 사용자 12-26 05:28 · 목표 9.5 · 가중 20/40/40 · 무료·웹 범위 |
| 기준선 | v23.154(0.8.154) 3자 가중 7.68 · 단순 7.80 · Gemini 8.4 / GPT-6 Luna 8.0 / Haiku 5.5 7.0 · 목표 9.5까지 −1.82 |
| ① 06a 마이 백업·복원 카드 1→2→3 동선 + Google G·카카오 | **SettingsScreen.tsx · ui/GoogleGIcon.tsx** 게스트에게 세 버튼을 세로 흐름(`me-backup-flow` · space-y-2)으로 ① `me-backup-export`(브랜드 채움 44px · 번호 배지 1) → ② `me-backup-login`(흰 바탕 44px · 공식 스타일 4색 Google 'G' 인라인 SVG viewBox 48 aria-hidden `google-g-icon` · 배지 2) + `me-backup-login-kakao`(노랑 #FEE500 44px · `kakaoLoginAvailable` 조건부 · '카카오로 로그인 (새 계정으로 시작)' · 배지 2) 또는 데모 `me-backup-login-demo-note`(배지 2 · '2단계 로그인은 데모에서 꺼져 있어요') → ③ `me-restore-file`(brand-50 44px · 배지 3). `backupSavePrimary = user.is_guest` 유지 · 로그인 계정 2열 그리드 유지 · 게스트 경고 카드 `guest-link-google` 아이콘도 GoogleGIcon. 실서버 실측: 328×44 ×4 @489~689 · 카드 313→373px · bottom 763px(≤844) · 넘침 0. 데모 313px. 카카오 OAuth(.env `VITE_KAKAO_REST_API_KEY` 32자 · `VITE_SOCIAL_LOGIN_ENABLED=1`) 확인 → 설정됨이라 조건부 버튼 반영(보류 아님) |
| ② 05 페이월 화살표 통일 + 베타 1↔12 문맥 | **ProModal.tsx** 격자 '2회↑/3장↑/30장↑' → **'2회 → / 3장 → / 30장 →'**(en 2 → / 3 → / 30 →) · 범례 '무료 → 팀 패스'와 통일(↑ 0) · 약관 12번 불릿 끝에 "30일 베타 체험은 이 기기에만 열려 복원 대상이 아니에요."(en 포함) 추가 → 1번('이 기기에서만 30일 체험')과 12번('패스 복원') 문맥 연결. 불릿 12건·12사실·모두 마침표 · 대화상자 509px(390·360) · 가시 글자 367→370자(<400) · 칸 cw=sw(390 144/292 · 360 129/262) · 3,900원 1곳 · 베타 1곳 |
| ③ 05h 여행 모드 지구본 + 헤더 외톨이 줄바꿈 + 360 지도 제목 | **PlanScreen.tsx** 여행 모드 아이콘 Plane → **Globe2(지구본 · lucide-earth)**(12px · data-testid `plan-travel-icon` · 켜짐 brand-700 rgb(22,85,186)·틴트 rgb(238,245,255) · aria/title/sr-only/72×32/위치 공유 55/목적지 241 유지) · 헤더 h1 `text-balance` — '오사카 2박 3일 먹방 & 감성 여행' 390·360 모두 ['오사카 2박 3일']/['먹방 & 감성 여행'] 2줄 균형(외톨이 '여행' 0 · h 40/38 · cw=sw). **RouteMap.tsx** 지도 카드 헤더 좌측 묶음 `max-[380px]:gap-1` → 360 다구간 제목 'Day 1 동선 지도' 79/81→**81/81** |
| ④ 05-guest-save-sheet 번호 표식 통일 | **GuestSaveSheet.tsx** 경로 두 줄 앞 ::before 원형 1·2 제거 → 같은 자리에 `1/2`·`2/2` 배지(1/2 흰 바탕+브랜드 ring · 2/2 #F2F4F6+ink-soft ring · aria-hidden 제거로 SR 읽힘) · 경로 문구 그대로 · ::before none · 단독 숫자 토큰 0 · 시트 396px 데모 / 488px 라이브 · 스크롤 0. Google 버튼 아이콘 2곳 GoogleGIcon 16 |
| ⑤ 구계약 갱신 | 버전 0.8.155/v23.155(스크립트 130파일 — 이스케이프 리터럴 `v23\\.154` 포함) · 화살표 리터럴 100여 파일 · `<Plane size={12}` 6개 unit → `<Globe2` · 단위 20여 종(v2344 카드 창·v2370 ↑→ / v2388·v2389 표식 수 / v23127·v23137·v23143 경로 mt-1 space-y-0.5 / v23128 h1 text-balance / v23154 카드 창) · 화면 12종(v23115·v23119·v23125·v23126·v23129·v23138·v23144 count12/경로 계약) · 신규 `v23155-unit-entry.ts`(5) · `v23155-check.mjs`(12) · `v23155-live-shots.mjs`(34) · `_v23155_probe.mjs` · `_v23155_extra_shots.mjs` · `_mk-v23155-1x.mjs` |
| 검증 | 단위 **122종 실패 0**(신규 5/5) · 화면 회귀 **120종 120/120**(신규 12/12) · 라이브 **34/34**(게스트 204) · verify:directions 26/26 · directions:live 17/17 · invite 47/47 · verify:ui 42/0 · verify:qa 49/0 · verify:pages 44/44 · verify:v2334 13/13 · typecheck 통과 |
| 분할 누적 | 단위 **16r7 1,900/1,900**(475×4 · seed 0x16a7 · 1~6차 11,400 제외 잔여 풀 11,037 · 16r 누적 **13,300/22,437**) · A10 실서버 **25r3 180/180**(90+90 · 163s·159s · rls 126·rpc 26·limit 28 · seed 0x25b3 · 게스트 delete_my_account 204 → auth.users 7계정 보호 7/7 · 보호 외 0 · 25r **540/1,004**) |
| 교차검증 | Gemini 코드 리뷰(`.v23155_review_out.md` · 3.8-flash 503 → 3.5-flash-lite 8.2s · 1,047자 · diff 9파일 516줄) — [하] 카카오 aria-label 과장 → '2단계 — 카카오로 로그인, 새 계정으로 시작'으로 축약 반영 · [중] signInKakao finally 제안은 오탐(동기 window.location.assign — 성공 시 페이지 이탈 · GuestSaveSheet 기존 패턴과 동일) |
| 외부 평가 | Gemini Pro 이미지 **20장**(1차 10 + 2차 10 · ⑩ 1차 ④ 수정본) **8.4**(8.7/8.8/8.6/7.8/8.1/8.4 · 1차 8.3 → 2차 8.4 · 직전 8.4 0.0) · GPT-6 Luna **8.1**(8.2/8.6/8.4/7.8/7.1/8.1 · +0.1) · Haiku 5.5 **7.5**(7.5/8.0/8.0/7.5/6.5/7.5 · +0.5) → **공식 가중 7.92 (+0.24)** · 단순 8.00 (+0.20) · 목표 9.5까지 −1.58. 정직: 1차 ④ 컷이 예시 일정으로 오첨부(스크립트 덮어쓰기) → 스크립트 수정·재촬영 후 2차 ⑩ 수정본으로 정정(이미지 10장 상한으로 03-map-bottom-390 1장 미업로드) |
| 배포 | 소스 `1d02ff6` → Vercel `assets/index-B_SgZFXX.js`(CSS `index-D6wtTGd5.css`) · gh-pages `assets/index-C8UoWF4u.js`(CSS `index-CqisPjp6.css`) · 둘 다 0.8.155 (v23.155) · SW `moaplan-v23.155` |
| DB | `auth.users` **7계정(보호 7/7 · 보호 외 0)** — A10 25r3 게스트 204 ×2회차 · 라이브 34건 게스트 204(러너 4회 포함) · directions:live 게스트 204 · invite 안전망 1건 삭제 · sweep |
| 다음 후보 | v23.156: ① 카카오 공식 말풍선 아이콘·'(새 계정으로 시작)' 양쪽 공통 안내·2번 선택지 사이 '또는' ② 05h 지구본 토글 짧은 라벨·지도 내 ✈️ 칩 통일·슬림 띠 '예보 밖'·'참고' 표기 ③ 접힌 페이월 '↻ 패스 복원' 옆 '(정식 결제 후)' 힌트 ④ 저장 시트 1/2·2/2 배지 7회 다이어트·'백업 파일로 옮기고 · 카카오는' 문장 정리 ⑤ 구간 칩 우측 페이드 마스크·홈 '예시 일정 N개 접기' 문구·데모 '② 2단계' 중복 숫자 ⑥ (보류 유지) 게스트 자동 이관·실지도/이동 시간·실결제 |
| 산출물 | `qa-results/external_ai_evaluation_v23155.md` · `.v23155_eval_prompt_b1/b2/text.md` · `.v23155_eval_fact.md` · `.v23155_eval_gemini_b1.md`/`_b2.md` · `_gpt6luna.md` · `_haiku55.md` · `.v23155_review_prompt.md`/`_out.md`/`_src.diff` · `qa-results/v23155-live-1x/`(20장) · `qa-results/v23155-live/raw/` · `qa-results/runs/20261228T153241Z` |

"""

s = INDEX.read_text(encoding='utf-8')
marker = '## v23.154 (0.8.154)'
assert marker in s and '## v23.155 (0.8.155)' not in s
s = s.replace(marker, index_section + marker, 1)
INDEX.write_text(s, encoding='utf-8')

# progress.json
d = json.loads(PROG.read_text(encoding='utf-8'))
d['updated_at'] = '2026-12-28T16:30:00.000Z'
d['version'] = '0.8.155 (v23.155)'
d['note_v23155'] = ('v23.155(0.8.155) — 2026-12-29 01:30 정기 회차 · 디자인·UI 개편 23탄. ① 06a 마이 백업·복원 카드 1→2→3 세로 동선(저장 → Google G 4색·카카오 → 복원 · 번호 배지 1·2·3 · 실서버 373px) '
  '② 05 페이월 화살표 → 통일(↑ 0) + 약관 12번 불릿에 30일 베타 체험 문맥 문장(12불릿·12사실·마침표) ③ 05h 여행 모드 지도 지구본(Globe2)·헤더 h1 text-balance 2줄 균형·360 다구간 제목 81/81 '
  '④ 05 게스트 저장 시트 경로 줄 1/2·2/2 배지 통일. 검증: 단위 122종 0실패(신규 v23155:unit 5/5) · 화면 120/120(신규 12/12) · 라이브 34/34(게스트 204) · 방향 26/26·라이브 17/17·초대 47/47·ui 42/0·qa 49/0·pages 44/44·v2334 13/13. '
  '분할: 16r7 1,900/1,900(seed 0x16a7 · 16r 누적 13,300/22,437) · A10 25r3 180/180(90+90 · 163s·159s · rls 126·rpc 26·limit 28 · seed 0x25b3 · 25r 540/1,004 · DB 7계정 보호 7/7·보호 외 0). '
  '배포 main 1d02ff6 → Vercel index-B_SgZFXX.js(CSS index-D6wtTGd5.css)·Pages index-C8UoWF4u.js(CSS index-CqisPjp6.css)·SW moaplan-v23.155. '
  '제3자 평가: Gemini Pro(20장·Google AI Pro) 8.4(1차 8.3→2차 8.4) · GPT-6 Luna 8.1 · Haiku 5.5 7.5 → 가중 7.92(+0.24) · 단순 8.00 · 목표 9.5까지 −1.58. '
  '정직: 1차 ④ 03d 컷 오첨부(스크립트 덮어쓰기)→수정·재촬영 후 2차 ⑩으로 정정(이미지 10장 상한으로 03-map-bottom-390 1장 미업로드) · 구글맵 데모 키 한도 소진 지속(OSM 폴백) · Open-Meteo 200·photon 200.')
if isinstance(d.get('batches'), list):
    have = {b.get('batch') for b in d['batches']}
    if 'v23.155-r16b7' not in have:
        d['batches'].append({"batch": "v23.155-r16b7", "size": 1900, "passed": 1900, "failed": 0,
          "axes": ["A01","A02","A03","A04","A05","A06","A07","A08","A09","A11","A12","A13"],
          "at": "2026-12-28T16:30:00.000Z",
          "note": "단위 16라운드 7차 — 16라운드 1~6차(11,400) 제외 잔여 풀 11,037에서 축별 비례 층화 1,900건(seed 0x16a7 · 475×4 청크 --only · scripts/_pick-round16b7-unit.mjs · round16b7-c1~c4.json) · 앱 결함 0 · 16r 누적 13,300/22,437"})
    if 'v23.155-a10-r25b3' not in have:
        d['batches'].append({"batch": "v23.155-a10-r25b3", "size": 180, "passed": 180, "failed": 0,
          "axes": ["A10"], "at": "2026-12-28T16:30:00.000Z",
          "note": "A10 실서버 25라운드 3차 — 25라운드 1~2차 360건 제외 잔여 풀 644에서 가족별 비례 층화 180(rls 126·rpc 26·limit 28 · seed 0x25b3 · qa-results/a10-r25b3-ids.json · scripts/_pick-round25b3.mjs) · 90+90 두 회차(163s·159s) · 게스트 204 · DB 7/7 · 25r 540/1,004"})
PROG.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding='utf-8')

# notes.md
notes_section = """## 2026-12-29 01:30 (디자인·UI 개편 23탄 · 정기 회차 v23.155 · 사용자 12-26 05:28 "디자인 및 사용자ui를 사용자 친화적이게 대폭 개선해줘" · 12-25 12:26 목표 9.5·1시간 주기 · 12-25 14:31 가중 20/40/40 · 12-22 19:50 무료·웹 범위)

- **회차 연원**: 2026-12-28 15:32 UTC(00:32 KST) 정기 회차(`runs/20261228T153241Z` · handoff `🎨-모아플랜-디자인-ui-개편-23탄-v23-155`) · 직전 v23.154 3자 평가(Gemini 8.4 · GPT 8.0 · Haiku 7.0 · 가중 7.68 · 단순 7.80 · 목표 9.5까지 −1.82) 기준선.
- **채택·기각(전→후 실측)**:
  - ① 06a 마이 백업·복원 카드 1→2→3 동선 + Google G·카카오 **채택** — 게스트에게 세 버튼 세로 흐름(`me-backup-flow`): ① 저장(브랜드 채움 · 배지 1) → ② Google(흰 바탕 · 공식 스타일 4색 Google G SVG `GoogleGIcon` viewBox 48 aria-hidden · 배지 2) + 카카오(노랑 #FEE500 · `kakaoLoginAvailable` 조건부 — `.env` 키 확인됨 · '새 계정으로 시작' · 배지 2) 또는 데모 안내(`me-backup-login-demo-note` · 배지 2) → ③ 복원(brand-50 · 배지 3). **전**: 저장·복원 같은 줄(t 489 · w160) + 로그인 아래(t 541) → **후**(실서버): 328×44 ×4 @489~689 · 카드 313→373px · bottom 763(≤844) · 넘침 0 · 데모 313px. 위계(backupSavePrimary=게스트=저장) 유지 · 계정 2열 그리드 유지 · 경고 카드·시트 Google 아이콘 통일. Gemini 리뷰 [하] aria-label 축약 반영.
  - ② 05 페이월 화살표 → 통일 + 베타 1↔12 문맥 **채택** — 격자 `2회↑/3장↑/30장↑` → **`2회 → / 3장 → / 30장 →`**(↑ 0 · 범례 '무료 → 팀 패스'와 통일 · cw=sw 144/292 · 129/262). 약관 12번 불릿에 "30일 베타 체험은 이 기기에만 열려 복원 대상이 아니에요." 추가(12건·12사실·모두 마침표 · 509px · 가시 글자 367→370자). Gemini 1차 "12번 가림" → 2차 05d 로 모순 없음 확인.
  - ③ 05h 여행 모드 지구본 + 헤더 외톨이 줄바꿈 **채택** — Plane → **Globe2(lucide-earth)**(12px · 켜짐 rgb(22,85,186)·틴트 유지 · 72×32 · 목적지 241). h1 `text-balance`: 390 외톨이 ['오사카 2박 3일 먹방 & 감성','여행'] → **['오사카 2박 3일']/['먹방 & 감성 여행']**(390·360 동일 · h 40/38 · cw=sw). RouteMap 헤더 `max-[380px]:gap-1` → 360 다구간 제목 79/81→**81/81**. **기각**: 지구본 글자 라벨 추가(헤더 폭 예산 241/240 여유 1px · Gemini 와 동일 한계 유지) · 지도 내 ✈️ 칩 변경(4차 후보).
  - ④ 05-guest-save-sheet 번호 표식 통일 **채택** — 경로 줄 ::before 원형 1·2 제거(전 beforeContent "1" → 후 none) → `1/2 다운로드 › … 2/2 마이 › '백업 파일에서 복원'` 배지(1/2 흰 바탕+브랜드 ring — v23115 색상 다이어트의 옛 틴트 rgb(238,245,255) 검사 0 유지 목적 · 2/2 #F2F4F6+ink-soft ring) · aria-hidden 제거(SR 읽힘) · 시트 396px 데모 / 488px 라이브 그대로 · 단독 숫자 토큰 0. 색상 다이어트(옛 노랑/초록/파랑 틴트 0) 유지.
  - ⑤ 카카오 OAuth 확인 **기록** — `.env` `VITE_KAKAO_REST_API_KEY`(32자)·`VITE_SOCIAL_LOGIN_ENABLED=1` → `kakaoLoginAvailable` true(조건부 버튼 반영 · 보류 아님).
  - ⑥ 구계약 갱신 **필수** — 버전 리터럴(이스케이프 `v23\\.154` 포함 130파일) · 화살표 리터럴 100여 파일 · `<Plane size={12}` unit 6개 → `<Globe2` · 단위 20여 종(v2344 카드 탐색 창 7200→13000 · v2370 ↑→ · v2388/2389 1/2·2/2 배지 수(버튼 2+경로 1=3 · 4+1=5 · 총 토큰 16) · v23127/23137/23143 경로 mt-1 space-y-0.5 · v23128 h1 text-balance · v23154 카드 창 13000) · 화면 12종(v23115 틴트 · v23119 ::before→1/2·2/2 · v23125/23126/23129/23138/23144 count12 3 · v23129 경로 정규식 · v2389 경로·토큰 수). 신규 `v23155-unit-entry.ts`(5/5) · `v23155-check.mjs`(12/12) · `v23155-live-shots.mjs`(34/34) · `_v23155_probe.mjs` · `_v23155_extra_shots.mjs` · `_mk-v23155-1x.mjs`.
- **검증**: typecheck · build:demo · verify:directions **26/26** · verify:ui **42/0** · verify:qa **49/0** · build:pages:demo+verify:pages **44/44** · prod build+verify:v2334 **13/13** · verify:invite **47/47** · verify:directions:live **17/17**(게스트 204) · 단위 **122종 0실패** · 화면 회귀 **120종 120/120** · 라이브 **34/34**(게스트 204) · verify:accounts sweep **7계정(보호 7/7 · 보호 외 0)**.
- **분할 누적**: 단위 **16r7 1,900/1,900**(475×4 · seed 0x16a7 · 잔여 풀 11,037 · 앱 결함 0 → **16r 13,300/22,437**) · A10 실서버 **25r3 180/180**(90+90 · 163s·159s · rls 126·rpc 26·limit 28 · seed 0x25b3 · 게스트 204 ×2회 · **25r 540/1,004**).
- **교차검증**: Gemini 코드 리뷰(3.8-flash 503 → 3.5-flash-lite 8.2s · diff 9파일 516줄) — [하] 카카오 aria-label 축약 반영 · [중] signInKakao finally 제안은 오탐(동기 assign · 기존 패턴).
- **배포**: 소스 `1d02ff6` → Vercel `assets/index-B_SgZFXX.js`(CSS `index-D6wtTGd5.css`) · gh-pages `assets/index-C8UoWF4u.js`(CSS `index-CqisPjp6.css`) · 둘 다 0.8.155 (v23.155) · SW `moaplan-v23.155`.
- **3자 외부 평가(라이브 v23.155)**: Gemini Pro(이미지 20장 · Google AI Pro · Helium 높음) **8.4**(8.7/8.8/8.6/7.8/8.1/8.4 · 1차 8.3 → 2차 8.4) · GPT-6 Luna(duck.ai 텍스트) **8.1**(8.2/8.6/8.4/7.8/7.1/8.1 · +0.1) · Claude Haiku 5.5 **7.5**(7.5/8.0/8.0/7.5/6.5/7.5 · +0.5) → **공식 가중 7.92 (+0.24)** · 단순 8.00 (+0.20) · 목표 9.5까지 −1.58. 정직: 1차 ④ `03d-multi-title-390` 컷이 스크립트 파일명 덮어쓰기로 예시 일정(1줄)으로 오첨부됨(Gemini 1차 즉시 지적) → 스크립트를 `03d-sample-title-390` 로 분리·재촬영 후 2차 ⑩ 수정본으로 정정(이미지 10장 상한으로 03-map-bottom-390 1장은 미업로드). 외부 상태: 구글맵 데모 키 일일 한도 소진 지속(Maps Demo Key limit reached ×5 · OSM 폴백) · Open-Meteo 200 · photon.komoot.io 200.
- **다음 v23.156 후보(3자 지적 · 무료·웹 범위)**: ① 카카오 공식 말풍선 아이콘·'(새 계정으로 시작)' 양쪽 공통 안내·2번 선택지 사이 '또는' ② 05h 지구본 토글 짧은 라벨·지도 내 ✈️ 칩 통일·슬림 띠 '예보 밖'·'참고' 표기 ③ 접힌 페이월 '↻ 패스 복원' 옆 '(정식 결제 후)' 힌트 ④ 저장 시트 1/2·2/2 배지 7회 다이어트·'백업 파일로 옮기고 · 카카오는' 문장 정리 ⑤ 구간 칩 우측 페이드 마스크·홈 '예시 일정 N개 접기' 문구·데모 '② 2단계' 중복 숫자. 보류 유지: 게스트 자동 이관·카카오 승계·해외 평점·대중교통 시간·실결제·커스텀 도메인.
- **산출물**: `qa-results/external_ai_evaluation_v23155.md` · `.v23155_eval_*` · `.v23155_review_*` · `qa-results/v23155-live-1x/`(20장) · `qa-results/v23155-live/raw/` · `qa-results/round16b7-c1~c4.json` · `a10-r25b3-c1/c2.json`.

"""
n = NOTES.read_text(encoding='utf-8')
marker = '## 2026-12-28 23:30 (디자인·UI 개편 22탄'
assert marker in n and '## 2026-12-29 01:30 (디자인·UI 개편 23탄' not in n
n = n.replace(marker, notes_section + marker, 1)
NOTES.write_text(n, encoding='utf-8')
print('INDEX, progress.json, notes.md updated')

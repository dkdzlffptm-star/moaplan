import json, pathlib

ROOT = pathlib.Path('/workspace/work/moaplan')
INDEX = ROOT / 'qa-matrix/INDEX.md'
PROG = ROOT / 'qa-matrix/progress.json'
NOTES = pathlib.Path('/workspace/scheduled-actions/🧪-모아플랜-정기-테스트/notes.md')

index_section = """## v23.156 (0.8.156) — 2026-12-29 03:30 새벽 집중 회차 · **디자인·UI 개편 24탄** (완료)

| 항목 | 내용 |
| --- | --- |
| 회차 연원 | 2026-12-28 15:32 UTC(12-29 00:32 KST) 정기 회차 `runs/20261228T153241Z` · handoff `🌙-모아플랜-새벽-집중-테스트-v23-156` · 사용자 12-26 05:28 · 목표 9.5 · 가중 20/40/40 · 무료·웹 범위 |
| 기준선 | v23.155(0.8.155) 3자 가중 7.92 · 단순 8.00 · Gemini 8.4 / GPT-6 Luna 8.1 / Haiku 5.5 7.5 · 목표 9.5까지 −1.58 |
| ① 06a 카카오 공식 말풍선 + 선택지 대칭 | **ui/KakaoBubbleIcon.tsx 신규**(viewBox 24 · currentColor · aria-hidden · data-testid `kakao-bubble-icon`) · SettingsScreen 카카오 버튼 LogIn 화살표 → **말풍선 + '카카오로 로그인'**(aria-label '2단계 — 카카오로 로그인, 새 계정으로 시작' 유지) · Google·카카오 사이 구분선 **'또는 · Google은 기존 계정, 카카오는 새 계정이에요'**(`me-backup-login-or` · 12px · 후속 `6caf722` 11→12px) · 데모 안내 `me-backup-login-demo-note` '2 2단계 로그인은…' → **'로그인은 데모에서 꺼져 있어요'** · 실서버 카드 397px · bottom 787px(≤844) · 넘침 0 |
| ② 05h 슬림 띠 '현재' + 지도 칩 지구본 | **TravelBar.tsx** `compactWeatherNow = hasForecastRange && (selectedDate ? !dayForecast : startIn > 15)` · 예보 범위 밖이면 기온 앞 **'현재'**(`travelbar-weather-now` · 12px rgb(95,107,122) · title '예보가 아니라 지금 이곳 날씨예요') — 실서버 '현지 04:20 현재 ☀️ 6° 대체로 맑음 ¥ 100 = 824.47원' · row 24px · cw=sw 336/336 · 390 넘침 0 · **MapAutoNotice.tsx** Plane → **Globe2(lucide-earth 10px)** · 칩 153×22 |
| ③ 05 접힘 페이월 '(정식 결제 후)' 힌트 | **ProModal.tsx** `pro-footer-meta` relative · `pro-restore-hint` 절대 위치(12px ink-faint · EN '(after paid launch)') · 알약 가운데 정렬 유지 68×32 · 메타 행 32px · 대화상자 509px(390·360) · 가시 글자 380자(<400) · 3,900원 1곳 |
| ④ 05-guest-save-sheet 배지 다이어트 | **GuestSaveSheet.tsx** 버튼의 1/2·2/2 배지 6개 제거 → **경로 줄 두 배지만**(1/2 흰 바탕+브랜드 ring · 2/2 #F2F4F6+ink-soft ring) · 카카오 말풍선·'카카오로 로그인' 대칭 라벨 · 시트 토큰 5→4회 · 시트 376/396/488px · 스크롤 0 · 단계 칩 유지 |
| ⑤ 구계약 갱신 | 버전 0.8.156/v23.156(153파일 — 이스케이프 `0\\.8\\.155` 포함) · 단위 v2352/2376/2388/2389/23118/23152/23154 · check v2384/2385/2388/2389/2391/2392/23117/23121/23125/23126/23129/23136/23137/23144/23152/23154 · 신규 verify:v23156:unit(5) · verify:v23156(9) · v23156-live-shots(36) |
| 검증 | 단위 **122종 실패 0**(신규 5/5) · 화면 회귀 **120종 120/120**(신규 9/9) · 라이브 **36/36**(게스트 204) · verify:directions 26/26 · directions:live 17/17 · invite 47/47 · verify:ui 42/0 · verify:qa 49/0 · verify:pages 44/44 · verify:v2334 13/13 · typecheck 통과 |
| 분할 누적 | 단위 **16r8 3,000/3,000**(500×6 · seed 0x16a8 · 1~7차 13,300 제외 잔여 풀 9,137 · 16r 누적 **16,300/22,437**) · A10 실서버 **25r4 180/180**(91+89 · 162s·140s · rls 126·rpc 25·limit 29 · seed 0x25b4 · 게스트 delete_my_account 204 → DB 7계정 보호 7/7·보호 외 0 · 25r **720/1,004**) |
| 교차검증 | Gemini 코드 리뷰(`.v23156_review_out.md` · 3.8-flash 503×2 → 3.5-flash-lite 48.2s · 1,935자) — [상] `compactWeatherNow` 중복식 단순화 반영 · [하] `<p>` role=separator/aria-label 충돌 제거 · [중] 절대 위치 힌트 겹침은 실측(360 힌트 끝 256 ≤ 메타 280 · 390 271 ≤ 310)으로 유지 |
| 외부 평가 | Gemini Pro 이미지 **20장**(1차 10 + 2차 10 · 교체 없음) **8.1**(8.4/8.6/8.1/7.7/7.9/8.1 · 1차 8.1 → 2차 8.1 · 직전 8.4 −0.3) · GPT-6 Luna **8.0**(8.1/8.5/8.2/7.8/7.0/8.0 · −0.1) · Haiku 5.5 **7.3**(7.2/7.8/7.6/8.0/5.5/7.3 · −0.2) → **공식 가중 7.74(−0.18)** · 단순 7.80 · 목표 9.5까지 −1.76 |
| 배포 | 소스 `8a520d3` + 후속 `6caf722`(구분선 12px) → Vercel `assets/index-DSf65jwy.js` · gh-pages `assets/index-B_gSzJD3.js` · 둘 다 0.8.156 (v23.156) · SW `moaplan-v23.156` |
| DB | `auth.users` **7계정(보호 7/7 · 보호 외 0)** — A10 25r4 게스트 204 ×2 · 라이브 36건 게스트 204 · sweep |
| 다음 후보 | v23.157: ① 05-guest-save-sheet Google 버튼 흰 바탕 통일(파란 배경 위 4색 G 저대비) ② 360 슬림 띠 '현재' 시 날씨 문구 잘림 방지 ③ 저장 시트 연결 문구 호흡·05h 지구본 토글 짧은 캡션 ④ '(정식 결제 후)' 시각 균형 ⑤ 홈 예시 카드 화살표·'1개 접기' 문구·구간 칩 페이드·05c '낸'/'≈' |
| 산출물 | `qa-results/external_ai_evaluation_v23156.md` · `.v23156_eval_prompt_b1/b2/text.md` · `.v23156_eval_fact.md` · `.v23156_eval_gemini_b1.md`/`_b2.md` · `_gpt6luna.md` · `_haiku55.md` · `.v23156_review_prompt.md`/`_out.md` · `qa-results/v23156-live-1x/`(20장) · `round16b8-c1~c6.json` · `a10-r25b4-c1/c2.json` |

"""

s = INDEX.read_text(encoding='utf-8')
marker = '## v23.155 (0.8.155)'
assert marker in s and '## v23.156 (0.8.156)' not in s
s = s.replace(marker, index_section + marker, 1)
INDEX.write_text(s, encoding='utf-8')

d = json.loads(PROG.read_text(encoding='utf-8'))
d['updated_at'] = '2026-12-28T19:53:00.000Z'
d['version'] = '0.8.156 (v23.156)'
d['note_v23156'] = (
 'v23.156(0.8.156) — 2026-12-29 03:30 새벽 집중 회차 · 디자인·UI 개편 24탄. '
 '① 06a 카카오 공식 말풍선 SVG(KakaoBubbleIcon) + Google·카카오 선택지 대칭(구분선 \'또는 · Google은 기존 계정, 카카오는 새 계정이에요\' · 라벨 \'카카오로 로그인\' · 데모 중복 숫자 정리) '
 '② 05h 슬림 띠 \'현재\' 12px 표기(예보 범위 밖 출발일) + 지도 좌상단 해외 안내 칩 Globe2(지구본) '
 '③ 05 접힘 페이월 \'패스 복원\' 옆 \'(정식 결제 후)\' 12px 힌트(절대 위치 · 알약 가운데 유지) '
 '④ 05 게스트 저장 시트 버튼 배지 6개 제거 → 경로 줄 1/2·2/2 두 곳만(토큰 5→4회 · 카카오 말풍선). '
 '검증: 단위 122종 0실패(신규 v23156:unit 5/5) · 화면 120/120(신규 9/9) · 라이브 36/36(게스트 204) · 방향 26/26·라이브 17/17·초대 47/47·ui 42/0·qa 49/0·pages 44/44·v2334 13/13. '
 '분할: 16r8 3,000/3,000(500×6 · seed 0x16a8 · 16r 누적 16,300/22,437) · A10 25r4 180/180(91+89 · 162s·140s · rls 126·rpc 25·limit 29 · seed 0x25b4 · 25r 720/1,004 · DB 7계정 보호 7/7·보호 외 0). '
 '배포 main 8a520d3 + 후속 6caf722(구분선 12px) → Vercel index-DSf65jwy.js·Pages index-B_gSzJD3.js·SW moaplan-v23.156. '
 '제3자 평가: Gemini Pro(20장·Google AI Pro) 8.1(직전 8.4 −0.3) · GPT-6 Luna 8.0(−0.1) · Haiku 5.5 7.3(−0.2) → 가중 7.74(−0.18) · 단순 7.80 · 목표 9.5까지 −1.76. '
 '정직: 세 모델 모두 소폭 하락 — Gemini는 "방향은 맞지만 미세 마감 +0.1 내외" 판정과 새 결함(시트 Google 버튼 파란 배경 위 4색 G 저대비 · 360 슬림 띠 날씨 문구 잘림 · \'(정식 결제 후)\' 우측 치우침) 지적. '
 '구글맵 데모 키 한도 소진 지속(OSM 폴백) · Open-Meteo 200·photon 200. 후속: 구분선 11→12px 재배포·재촬영 후 평가.'
)
if isinstance(d.get('batches'), list):
    have = {b.get('batch') for b in d['batches']}
    if 'v23.156-r16b8' not in have:
        d['batches'].append({"batch": "v23.156-r16b8", "size": 3000, "passed": 3000, "failed": 0,
          "axes": ["A01","A02","A03","A04","A05","A06","A07","A08","A09","A11","A12","A13"],
          "at": "2026-12-28T19:53:00.000Z",
          "note": "단위 16라운드 8차 — 16라운드 1~7차(13,300) 제외 잔여 풀 9,137에서 3,000건(seed 0x16a8 · 500×6 청크 --only · scripts/_pick-round16b8-unit.mjs · round16b8-c1~c6.json) · 3,000/3,000 통과 · 앱 결함 0 · 16r 누적 16,300/22,437"})
    if 'v23.156-a10-r25b4' not in have:
        d['batches'].append({"batch": "v23.156-a10-r25b4", "size": 180, "passed": 180, "failed": 0,
          "axes": ["A10"], "at": "2026-12-28T19:53:00.000Z",
          "note": "A10 실서버 25라운드 4차 — 25라운드 1~3차 540건 제외 잔여 풀 464에서 가족별 비례 층화 180(rls 126·rpc 25·limit 29 · seed 0x25b4 · qa-results/a10-r25b4-ids.json · scripts/_pick-round25b4.mjs) · 91+89 두 회차(162s·140s) · 게스트 204 · DB 7/7·보호 외 0 · 25r 720/1,004"})
PROG.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding='utf-8')

notes_section = """## 2026-12-29 03:30 (디자인·UI 개편 24탄 · 새벽 집중 회차 v23.156 · 사용자 12-26 05:28 "디자인 및 사용자ui를 사용자 친화적이게 대폭 개선해줘" · 12-25 12:26 목표 9.5 · 가중 20/40/40)

- **회차 연원**: 2026-12-28 15:32 UTC(12-29 00:32 KST) 정기 회차(`runs/20261228T153241Z` · handoff `🌙-모아플랜-새벽-집중-테스트-v23-156`) · 직전 v23.155 평가(Gemini 8.4 · GPT 8.1 · Haiku 7.5 → 가중 7.92)에서 남긴 UI 항목 반영.
- **채택·기각(전→후 실측)**:
  - ① **06a 카카오 공식 말풍선 아이콘 + 선택지 대칭 정리 채택** — `KakaoBubbleIcon.tsx` 신규(viewBox 24 · currentColor · data-testid `kakao-bubble-icon`) · 카카오 버튼 LogIn 화살표+'(새 계정으로 시작)' → 말풍선+'카카오로 로그인'(aria-label 에 새 계정 유지) · 버튼 사이 구분선 '또는 · Google은 기존 계정, 카카오는 새 계정이에요'(`me-backup-login-or` · 12px — 초기 11px 후속 `6caf722` 에서 12px) · 데모 안내 '2 2단계 로그인은…' → '로그인은 데모에서 꺼져 있어요' · 카드 373→397px · bottom 787px(≤844) · 넘침 0.
  - ② **05h 슬림 띠 '현재' 표기 + 지도 칩 지구본 채택** — TravelBar `compactWeatherNow`(예보 범위 밖: selectedDate 없으면 startIn>15, 있으면 !dayForecast) · `travelbar-weather-now` 12px rgb(95,107,122) · 실서버 '현지 04:20 현재 ☀️ 6° 대체로 맑음 ¥ 100 = 824.47원' · row 24px · cw=sw 336 · MapAutoNotice Plane → Globe2(lucide-earth 10px) · 칩 153×22 · 390 넘침 0.
  - ③ **05 접힘 페이월 '패스 복원' 옆 '(정식 결제 후)' 힌트 채택** — `pro-restore-hint` 절대 위치 12px(알약 가운데 정렬 유지 68×32 · 겹침 0: 360 힌트 끝 256 ≤ 메타 280) · 대화상자 509px · 가시 글자 370→380자 · 3,900원 1곳.
  - ④ **05-guest-save-sheet 번호 배지 다이어트 채택** — 버튼 배지 6개 제거 · 경로 줄 1/2·2/2 두 배지만 · 시트 내 1/2·2/2 토큰 5→4회 · 카카오 말풍선·대칭 라벨 · 시트 376/396/488px · 스크롤 0.
  - ⑤ **구계약 갱신** — 버전 0.8.156/v23.156 153파일 · 단위 7종·check 16종 계약 갱신 · 신규 verify:v23156:unit(5)·verify:v23156(9)·v23156-live-shots(36).
  - **기각/보류**: 구조적 병목(게스트 자동 이관·OSM 폴백·교통 시간·실결제)은 무료·웹 범위 밖 보류 유지.
- **검증**: typecheck · build:demo · verify:directions **26/26** · verify:ui **42/0** · verify:qa **49/0** · build:pages:demo+verify:pages **44/44** · prod build+verify:v2334 **13/13** · verify:invite **47/47** · directions:live **17/17** · 단위 **122종 실패 0**(신규 5/5) · 화면 회귀 **120종 120/120**(신규 9/9) · 라이브 **36/36**(게스트 204) · 교차코드리뷰(3.8-flash 503×2 → 3.5-flash-lite 48.2s · 1,935자 · [상] 중복식 단순화 반영 · [하] role=separator 제거 · [중] 절대 힌트 실측 유지).
- **분할 누적**: 단위 **16r8 3,000/3,000**(500×6 · seed 0x16a8 · 잔여 풀 9,137 · 앱 결함 0 → **16r 16,300/22,437**) · A10 실서버 **25r4 180/180**(91+89 · 162s·140s · rls 126·rpc 25·limit 29 · seed 0x25b4 · 게스트 204 → **25r 720/1,004** · DB 7계정 보호 7/7·보호 외 0).
- **배포**: 소스 `8a520d3` + 후속 `6caf722` → Vercel `assets/index-DSf65jwy.js` · gh-pages `assets/index-B_gSzJD3.js` · 둘 다 0.8.156 (v23.156) · SW `moaplan-v23.156`.
- **3자 외부 평가(라이브 v23.156)**: Gemini Pro(이미지 20장 · Google AI Pro · Helium 높음) **8.1**(8.4/8.6/8.1/7.7/7.9/8.1 · 1차 8.1 → 2차 8.1 · 직전 8.4 −0.3) · GPT-6 Luna(duck.ai 텍스트) **8.0**(8.1/8.5/8.2/7.8/7.0/8.0 · −0.1) · Haiku 5.5(duck.ai 텍스트) **7.3**(7.2/7.8/7.6/8.0/5.5/7.3 · −0.2) → **공식 가중 7.74(−0.18)** · 단순 7.80(−0.20) · **목표 9.5까지 −1.76**. 세 모델 모두 소폭 하락 — Gemini "방향은 4건 모두 실제 개선이나 미세 마감(+0.1 내외)", 새 결함 지적: 시트 Google 버튼 파란 배경 위 4색 G 저대비·06a와 불일치 · 360 슬림 띠 날씨 문구 잘림 · '(정식 결제 후)' 우측 치우침 · 위치 공유 옆 무라벨 지구본 토글 · 03-map-multi 2→3 잘림 · 05c '낸'·환산 ≈.
- **다음 v23.157 후보(무료·웹 범위)**: ① 05-guest-save-sheet Google 버튼 흰 바탕 통일(파란 배경 위 4색 G 저대비) ② 360 슬림 띠 '현재' 시 날씨 상태 문구 조건부 숨김/축약 ③ 저장 시트 연결 문구 호흡('…옮겨요')·05h 지구본 토글 짧은 캡션 ④ '(정식 결제 후)' 시각 균형(비활성 톤/한 덩어리 중앙) ⑤ 홈 예시 카드 화살표·'1개 접기' 문구·구간 칩 페이드 마스크·05c '낸'→'지출'/'≈'.
- **정직 기록**: ① 첫 배포 후 '또는' 구분선 11px → 12px 후속 커밋·재배포·재촬영 후 평가(라이브 36/36 재통과). ② GPT 프롬프트에 A10 누적 '720/1,012' 오타 → 다음 조각에 정정 명시(Haiku 는 정확). ③ 구글맵 데모 키 한도 소진 지속(OSM 폴백 · 신규 실지도 캡처 없음) · Open-Meteo 200 · photon 200. ④ 점수 하락을 재시도·선별로 덮지 않았다.
- **산출물**: `qa-results/external_ai_evaluation_v23156.md` · `.v23156_eval_*` · `.v23156_review_*` · `qa-results/v23156-live-1x/`(20장) · `qa-results/v23156-live/raw/` · `qa-results/round16b8-c1~c6.json` · `a10-r25b4-c1/c2.json`.

"""

n = NOTES.read_text(encoding='utf-8')
marker = '## 2026-12-29 01:30 (디자인·UI 개편 23탄'
assert marker in n and '## 2026-12-29 03:30 (디자인·UI 개편 24탄' not in n
n = n.replace(marker, notes_section + marker, 1)
NOTES.write_text(n, encoding='utf-8')
print('INDEX, progress.json, notes.md updated')

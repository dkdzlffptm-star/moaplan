
import json
ROOT='/workspace'
NOTES=f'{ROOT}/scheduled-actions/🧪-모아플랜-정기-테스트/notes.md'
INDEX=f'{ROOT}/work/moaplan/qa-matrix/INDEX.md'
PROG=f'{ROOT}/work/moaplan/qa-matrix/progress.json'

notes_sec = """## 2026-12-28 21:30 (디자인·UI 개편 21탄 · 정기 회차 v23.153 · 사용자 12-26 05:28 "디자인 및 사용자ui를 사용자 친화적이게 대폭 개선해줘" · 12-25 12:26 목표 9.5·1시간 주기 · 12-25 14:31 가중 20/40/40 · 12-22 19:50 무료·웹 범위)

- **회차 연원**: 2026-12-28 10:32 UTC(19:32 KST) 정기 회차(`runs/20261228T103241Z` · handoff `🎨-모아플랜-디자인-ui-개편-21탄-v23-153`) · 직전 v23.152 3자 평가(Gemini 8.2 · GPT 8.6 · Haiku 7.6 · 가중 8.12) 후보 중 무료·웹 범위에서 실행 가능한 3개(① 지도 1곳 상태 분기 + 해외 알약 앱 단서 ② 페이월 가치 한 줄 복원 + 중복 베타 고지 제거 + 표기 통일 ③ 마이 백업·복원 카드 버튼 위계)와 분할 누적(16r5 · A10 25r1), 외부 상태 확인을 수행.
- **채택·기각 사유**:
  - ① 05h 지도 1곳(구간 0개) 상태 분기 + 해외 알약 앱 단서 **채택(Gemini 1순위·Haiku)** — `RouteMap.tsx`: `singlePlace = segments.length === 0`. 1곳: 도크 '구간 탭 시 길찾기' → **'구간 길찾기는 2곳부터'** (title '장소 1곳 · 구간 길찾기는 2곳부터 · 대중교통·운전은 미계산') · 알약을 활성 파랑 → **보조 톤(흰 바탕 bg-white · 글자 brand-700 rgb(22,85,186) · ring #D6E4FA) '구글맵에서 보기'** (aria '구글맵에서 이 장소 열기 — 무료 · 새 창' · data-single=true · 36px · href 목적지만) → 바로 아래 '+ 장소 추가' 주 CTA와 다툼 해소. 2곳 이상: 기존 '구간 탭 시 길찾기' + 브랜드 채움 알약(해외 라벨 **'구글맵 길찾기'** aria '구글맵에서 이 동선 길찾기 열기 — 무료 · 새 창' · 국내 '외부 지도 길찾기' 유지 · data-overseas). 실측: 1곳 카드 506px 유지(390·360) · 알약 105×36 흰 바탕 · href 목적지만 · 넘침 0 · 2곳 이상(오사카 예시 6곳·5구간) 560px · 구간 5 · 알약 '구글맵 길찾기' 95×36 브랜드 rgb(27,107,232) · 경유지 4.
  - ② 05 페이월 가치 한 줄 복원 + 중복 베타 고지 제거 + 표기 통일 **채택(Gemini·Haiku)** — `ProModal.tsx`: v23.152 에 접이식 안으로 내렸던 `pro-vs-alt`('카톡 투표·구글 시트 대신 — 한도 없이, 정산 파일까지' 12px 한 줄 · 문구·testid·클래스 그대로)를 **기본(접힘) 화면 격자 바로 아래 · 계속 무료 위로 복원**. 대신 접힘에서 약관 불릿과 같은 사실을 두 번 말하던 두 줄을 걷었다 — CTA 아래 `pro-cta-after`('30일 뒤 자동으로 무료 플랜으로 돌아가요') · 푸터 `pro-iphone-webapp-hint`('아이폰은 스토어 결제 전까지 웹앱 체험으로 켜져요')와 구분 점(푸터는 가운데 '패스 복원' 32px 알약 하나). 약관 3묶음 12사실 글자 그대로(누락 0 · 지금(베타) 4 / 정식 출시 후 6 / 데이터·복원 2) · 3,900원 1곳 · 베타 1. 격자 라벨 '오프라인팩' → **'오프라인 팩'** 띄어쓰기 통일. 실측: 접힘 가시 글자 **382 → 361자**(390·360) · 대화상자 **390 508 → 509px · 360 524 → 509px(−15)** · 펼침 743px · vs 격자 아래~계속 무료 위(361자 <400 유지).
  - ③ 06a 마이 백업·복원 카드 버튼 위계 역전 수정 **채택(Gemini·Haiku 공통)** — `SettingsScreen.tsx`: `backupSavePrimary = user.is_guest` (이전 `user.is_guest && !lastBackupAt`). 게스트는 백업 전·후 모두 1단계 **'백업 파일 저장'이 주 버튼**(rgb(23,95,214) · 44px), 3단계 '백업 파일에서 복원'은 보조(brand-50 rgb(238,245,255) · 44px) · 로그인 계정만 복원 주 버튼 · data-backup-primary=save|restore. 실측(게스트·백업 기록 있음) primary=save · 저장/복원 44px.
  - ④ 분할 누적 **채택** — 단위 **16라운드 5차 1,900/1,900**(475×4 · seed 0x16a5 · 1~4차 7,600 제외 잔여 풀 14,837 · 앱 결함 0 · `scripts/_pick-round16b5-unit.mjs` · `round16b5-c1~c4.json` · 16r 누적 **9,500/22,437**) · **A10 실서버 25라운드 1차 180/180**(91+89 · 180s·143s · live.rls 125 · live.rpc 26 · live.limit 29 · seed 0x25b1 · `scripts/_pick-round25b1.mjs` · `a10-r25b1-c1/c2.json` · 25r 180/1,004 · 게스트 delete_my_account 204 → `auth.users` 7계정 보호 7/7 · 보호 외 0).
  - ⑤ 외부 상태 — 구글맵 데모 키 **일일 한도 소진 지속**(19:40 KST `verify:ui` `Maps Demo Key limit reached` · data-map-active=basic OSM 폴백 · 신규 실지도 캡처 없음) · **Open-Meteo HTTP 200 정상** · photon.komoot.io 200 · 유료 지도·실결제·커스텀 도메인·게스트 자동 이관 보류 유지.
- **검증**: typecheck · 단위 **120종 실패 0**(신규 verify:v23153:unit 4/4 · `_v23153_units.log` · 구계약 갱신 v2358/68/69/70/71/72/75/79/80/83/84/85/89/90/94/95/23117/21/23/33/35/36/37/38/41/48/50/51/52 unit) · 화면 회귀 **118종 118/118**(신규 verify:v23153 14/14 · `_v23153_screen_status.json` · 구계약 갱신 v23147/v23151/v23152/v23117/v23121/v23123/v23124/v23135~23138/v23141/v23116/v2363/v2380/v2387~2398 check · 주요: v23152 21/21 · v23151 18/18 · v23141 12/12 · v23116 20/20) · 라이브 **24/24**(`v23153-live-shots` · Vercel `assets/index-Bnj8UogW.js` CSS `index-CoC93F4a.css` · Pages `assets/index-DSPJekpJ.js` CSS `index-D4EeBiVZ.css` · SW `moaplan-v23.153` · 1곳 알약 흰 바탕 105×36 · 페이월 390/360 509px·361자 · 게스트 204) · verify:directions 26/26 · directions:live 17/17 · invite 47/47 · verify:ui 42/0 · verify:qa 49/0 · verify:pages 44/44 · verify:v2334 13/13.
- **교차검증**: `scripts/gemini-ask.mjs` `.v23153_review_prompt.md`(`.v23153_src.diff` 251줄) → gemini-3.8-flash 503 → **gemini-3.5-flash-lite 4.2s(1,359자)** — [중] 1곳/0곳 판정 확인 요청 → 실측 확인 결함 없음(1곳 googleRoute 목적지만·0곳 알약 없음) · [하] 360 페이월 여백/스크롤 우려 → 실측 509px · 361자 · 스크롤 0 · LGTM.
- **배포**: 소스 `a25da76`(main·origin push) → Vercel `assets/index-Bnj8UogW.js`(CSS `index-CoC93F4a.css`) · gh-pages `assets/index-DSPJekpJ.js`(CSS `index-D4EeBiVZ.css`) · 둘 다 0.8.153 (v23.153) · SW `moaplan-v23.153` (라이브 확인) · 기록 커밋은 별도.
- **3자 외부 평가(v23.153)**: Gemini Pro(이미지 **20장 전부** · 1차 10 → 같은 대화 2차 10 교차 최종 · Google AI Pro · Helium 높음 · 세션 `ef0ffdcd6533b80d`) **8.4** = 8.8/9.0/8.6/**8.0**(1차 7.9→+0.1)/7.8/8.4(직전 8.2 +0.2) · GPT-6 Luna(텍스트 전용 · 이번엔 웹 검색 없음) **8.5** = 8.4/8.8/8.6/8.7/7.8/8.5(직전 8.6 −0.1) · Claude Haiku 5.5(텍스트 전용) **7.6** = 7.8/8.2/7.6/8.3/6.5/7.6(직전 7.6 0) → **공식 가중 8.12 → 8.12(0.00)** · 단순 8.13 → **8.17(+0.04)** · **목표 9.5까지 −1.38** · 항목별 가중 첫인상 8.20→8.24 · 핵심 8.56→8.60 · UI/UX 8.10→8.20 · 실용 8.40→8.40 · 수익 7.20→7.28. 판정: Gemini "확실한 정방향 개선이나 폭은 소폭(+0.1 수준) · 1곳 분기 확실한 개선 · 페이월 실효성 높은 개선 · 백업 위계 자연스러우나 2단계 로그인 버튼 부재로 반쪽 수정" · GPT "실제 개선은 맞지만 폭은 작고 국소적" · Haiku "작은 결함을 정확히 고친 유지보수형 회차(체감 0.1~0.3)". 각 1회·재시도/점수 선별 없음.
  - 정직 기록: Gemini 첫 시도 세션(`68789e94c1a28e29`)은 `_mk-v23153-1x.mjs` RAW 경로가 `v23152-live/raw` 로 남아 **직전 v23.152 캡처 20장이 업로드**돼 Gemini 가 불일치를 지적(8.1) → 입력 파일 오류로 무효 처리(점수 선별 아님) · RAW 경로 수정 후 v23.153 1x 세트로 새 대화에서 1회 재실행.
- **DB**: `auth.users` **7계정 유지(보호 7/7 · 보호 외 0)** — A10 25r1 게스트 204(91·89 두 회차 각각 정리) · 라이브 24건 게스트 204 · sweep 확인.
- **v23.154 후보**: ① (Gemini·Haiku) 06a 백업 카드 2단계 '로그인' 버튼 부재 보완(백업 저장 → 로그인 → 복원 흐름 완결 · 반쪽 수정 해소) ② (Gemini) 05h 위치 공유 옆 무라벨 비행기 토글 라벨/분리 + 다구간 파란 CTA 3중 경합 완화('구글맵에서 보기' 아이콘 ↗ 정밀도) ③ (Gemini) 05 페이월 '실결제 없음 · 누르면 바로 켜져요' → '실결제·자동 전환 없음' 수준 문구 · 360 좌우 여백 · 약관 불릿 마침표 통일 ④ (Gemini·Haiku) 05-guest-save-sheet 백업 완료 확인 3곳·재저장 액션 2회 압축 · 04b 상단 띠와 하단 백업 내보내기 중복·용어 정리 ⑤ (Haiku) 게스트 이관 '한 화면 안내'·사용성 테스트·익명 이탈 지표(보류 유지 항목과 함께).
- **정직 기록/미해결**: ① 실사용자 지표(설치·재방문·전환) 없음 ② 구글맵 데모 키 일일 한도 소진 지속 → 평가 캡처 전부 OSM 폴백 계약 세트 ③ 데모 보조 컷 7장(`_v23153_extra_shots.mjs`)은 데모 빌드 캡처 ④ Gemini 첫 시도 무효(v23.152 캡처 오업로드) → 정상 세트로 1회 재실행 ⑤ GPT-6 Luna 이번 회차는 웹 검색 없이 팩트 시트만으로 응답(직전 회차는 moaplan-app.vercel.app 웹 검색 1회) ⑥ A10 25r1 은 24r 와 같은 1,004 풀에서 새 시드로 다시 시작한 새 라운드 첫 180건.

"""

index_sec = """## v23.153 (0.8.153) — 2026-12-28 21:30 정기 회차 · **디자인·UI 개편 21탄** (1시간 주기 · 완료)

| 항목 | 내용 |
| --- | --- |
| 회차 연원 | 2026-12-28 10:32 UTC(12-28 19:32 KST) 정기 회차 `runs/20261228T103241Z` · handoff `🎨-모아플랜-디자인-ui-개편-21탄-v23-153` · 사용자 12-26 05:28 · 목표 9.5 · 가중 20/40/40 · 무료·웹 범위 |
| 기준선 | v23.152(0.8.152) 3자 가중 8.12 · 단순 8.13 · Gemini 8.2 / GPT-6 Luna 8.6 / Haiku 5.5 7.6 · 목표 9.5까지 −1.38 |
| ① 05h 지도 1곳 상태 분기 + 해외 알약 앱 단서 | **RouteMap.tsx** `singlePlace = segments.length === 0` · 1곳: 도크 '구간 길찾기는 2곳부터'(title 포함) + 보조 톤 흰 바탕 알약 '구글맵에서 보기'(aria '구글맵에서 이 장소 열기' · data-single=true · 105×36 · href 목적지만) · 2곳 이상: '구간 탭 시 길찾기' + 브랜드 채움 알약(해외 '구글맵 길찾기' 95×36 aria · 국내 '외부 지도 길찾기' · data-overseas) · 1곳 카드 506px · 2곳 이상 560px |
| ② 05 페이월 가치 한 줄 복원 + 중복 고지 제거 | **ProModal.tsx** `pro-vs-alt` 를 기본(접힘) 격자 아래·계속 무료 위로 복원 · `pro-cta-after`('30일 뒤 자동으로 무료 플랜으로 돌아가요')·`pro-iphone-webapp-hint`·구분 점 접힘에서 제거(약관 12사실에 그대로 보존 · 누락 0) · 푸터 '패스 복원' 32px 하나 · 격자 '오프라인팩'→'오프라인 팩' · 접힘 382→**361자** · 대화상자 390 508→**509px** · 360 524→**509px** |
| ③ 06a 마이 백업 카드 위계 | **SettingsScreen.tsx** `backupSavePrimary = user.is_guest` — 게스트 백업 전·후 모두 '백업 파일 저장' 주 버튼(rgb(23,95,214)·44px) · 복원 보조(brand-50) · 로그인 계정만 복원 주 버튼 · data-backup-primary |
| ④ 구계약 갱신 | 버전 0.8.153/v23.153 · SW moaplan-v23.153 · 신규 `v23153-unit-entry.ts`(4) · `v23153-check.mjs`(14) · `v23153-live-shots.mjs`(24) · check 17종·unit 29종 계약 갱신 · 버전 리터럴 113파일 |
| 검증 | 단위 **120종 실패 0**(신규 4/4) · 화면 회귀 **118종 118/118**(신규 14/14) · 라이브 **24/24** · verify:directions 26/26 · directions:live 17/17 · invite 47/47 · verify:ui 42/0 · verify:qa 49/0 · verify:pages 44/44 · verify:v2334 13/13 · typecheck |
| 분할 누적 | 단위 **16r5 1,900/1,900**(475×4 · seed 0x16a5 · 잔여 풀 14,837 · 16r 누적 **9,500/22,437**) · A10 실서버 **25r1 180/180**(91+89 · 180s·143s · rls 125·rpc 26·limit 29 · seed 0x25b1 · 25r 180/1,004) |
| 교차검증 | Gemini 코드 리뷰(`.v23153_review_out.md` · 3.8-flash 503 → 3.5-flash-lite 4.2s · 1,359자 · diff 251줄) [중]1·[하]1 실측으로 결함 없음 확인 · LGTM |
| 외부 평가 | Gemini Pro 이미지 **20장 전부** **8.4**(8.8/9.0/8.6/8.0/7.8/8.4 · 직전 8.2 +0.2) · GPT-6 Luna **8.5**(8.4/8.8/8.6/8.7/7.8/8.5 · −0.1) · Haiku 5.5 **7.6**(7.8/8.2/7.6/8.3/6.5/7.6 · 0) → **공식 가중 8.12(0.00)** · 단순 8.17(+0.04) · 목표 9.5까지 **−1.38** |
| 배포 | 소스 `a25da76` → Vercel `assets/index-Bnj8UogW.js`(CSS `index-CoC93F4a.css`) · gh-pages `assets/index-DSPJekpJ.js`(CSS `index-D4EeBiVZ.css`) · 둘 다 0.8.153 (v23.153) · SW `moaplan-v23.153` |
| DB | `auth.users` **7계정(보호 7/7 · 보호 외 0)** — A10 25r1 게스트 204 ×2회차 · 라이브 24건 게스트 204 · sweep 확인 |
| 다음 후보 | v23.154: ① 06a 백업 카드 2단계 '로그인' 버튼 보완 ② 05h 비행기 토글 라벨 + 다구간 파란 CTA 3중 경합 ③ 페이월 문구('실결제·자동 전환 없음')·360 여백·약관 마침표 통일 ④ guest-save-sheet 확인·재저장 반복 압축 ⑤ 게스트 이관 안내·사용성 테스트·익명 이탈 지표 |
| 산출물 | `qa-results/external_ai_evaluation_v23153.md` · `.v23153_eval_prompt_b1/b2/text.md` · `.v23153_eval_fact.md` · `.v23153_eval_gemini_turn1.md`/`_turn2.md`/`_INVALID_stale_shots.md` · `_gpt_text.md` · `_haiku_text.md` · `.v23153_review_prompt.md`/`_out.md`/`_src.diff` · `v23153-live-1x/` 20장 · `v23153-live/raw/` 20장 · `_v23153_*.log` |

"""

with open(NOTES,'r',encoding='utf-8') as f: n=f.read()
marker='## 2026-12-28 18:30 (디자인·UI 개편 20탄'
assert marker in n, 'notes marker missing'
if '## 2026-12-28 21:30 (디자인·UI 개편 21탄' not in n:
    n=n.replace(marker, notes_sec+marker, 1)
    open(NOTES,'w',encoding='utf-8').write(n); print('notes updated')
else: print('notes already has v23.153')

with open(INDEX,'r',encoding='utf-8') as f: idx=f.read()
im='## v23.152 (0.8.152) — 2026-12-28 18:30'
assert im in idx, 'index marker missing'
if '## v23.153 (0.8.153)' not in idx:
    idx=idx.replace(im, index_sec+im, 1)
    open(INDEX,'w',encoding='utf-8').write(idx); print('index updated')
else: print('index already has v23.153')

with open(PROG,'r',encoding='utf-8') as f: d=json.load(f)
d['updated_at']='2026-12-28T12:30:00.000Z'
d['version']='0.8.153 (v23.153)'
d['note_v23153']=("v23.153 (0.8.153) — 디자인·UI 개편 21탄(정기 회차 · 사용자 지시 12-26 05:28 · 무료·웹 범위): "
 "① 05h 지도 1곳(구간 0개) 상태 분기 + 해외 알약 앱 단서(RouteMap.tsx · singlePlace · 1곳 '구간 길찾기는 2곳부터' + 흰 바탕 보조 알약 '구글맵에서 보기' data-single=true 105×36 · 2곳 이상 '구간 탭 시 길찾기' + 브랜드 알약 · 해외 '구글맵 길찾기' 95×36 · 국내 '외부 지도 길찾기' · 카드 506/560px) "
 "② 05 페이월 pro-vs-alt 기본(접힘) 복원(격자 아래·계속 무료 위) + pro-cta-after·pro-iphone-webapp-hint·구분 점 제거(약관 12사실에 보존) + '오프라인 팩' 통일(361자 · 390 509px · 360 524→509px) "
 "③ 06a 마이 백업 카드 위계(backupSavePrimary = user.is_guest · 게스트 백업 전·후 '백업 파일 저장' 주 버튼 · 복원 보조 · data-backup-primary) "
 "④ 검증: 단위 120종 실패 0(신규 4/4) · 화면 118종 118/118(신규 14/14) · 라이브 24/24(게스트 204) · directions 26/26 · directions:live 17/17 · invite 47/47 · ui 42/0 · qa 49/0 · pages 44/44 · v2334 13/13 · typecheck "
 "⑤ 분할 누적: 단위 16r5 1,900/1,900(seed 0x16a5 · 잔여 14,837 · 16r 누적 9,500/22,437) · A10 25r1 180/180(91+89 · rls 125·rpc 26·limit 29 · seed 0x25b1 · 25r 180/1,004) · DB 7계정 보호 7/7 "
 "⑥ Gemini 코드 리뷰(3.8-flash 503 → 3.5-flash-lite 4.2s · 1,359자 · diff 251줄): [중]1·[하]1 실측 결함 없음 · LGTM "
 "⑦ 배포: 소스 a25da76 → Vercel assets/index-Bnj8UogW.js(CSS index-CoC93F4a.css) · gh-pages assets/index-DSPJekpJ.js(CSS index-D4EeBiVZ.css) · SW moaplan-v23.153 "
 "⑧ 3자 외부 평가: Gemini Pro 이미지 20장 전부 8.4(8.8/9.0/8.6/8.0/7.8/8.4 · 직전 8.2 +0.2 · 첫 시도는 v23.152 캡처 오업로드로 무효 8.1) · GPT-6 Luna 8.5(8.4/8.8/8.6/8.7/7.8/8.5 · −0.1 · 웹 검색 없음) · Haiku 5.5 7.6(7.8/8.2/7.6/8.3/6.5/7.6 · 0) → 공식 가중 8.12→8.12(0.00) · 단순 8.13→8.17 · 목표 9.5까지 −1.38 "
 "⑨ 구글맵 데모 키 일일 한도 소진 지속(OSM 폴백) · Open-Meteo HTTP 200 정상 · photon.komoot.io 200.")
bnames=[b['batch'] for b in d['batches']]
if 'v23.153-r16b5' not in bnames:
    d['batches'].append({'batch':'v23.153-r16b5','size':1900,'passed':1900,'failed':0,
      'axes':['A01','A02','A03','A04','A05','A06','A07','A08','A09','A11','A12','A13'],
      'at':'2026-12-28T12:30:00.000Z',
      'note':'단위 16라운드 5차 — 16라운드 1~4차(7,600) 제외 잔여 풀 14,837에서 축별 비례 층화 1,900건(seed 0x16a5 · 475×4 청크 --only · qa-results/round16b5-c1~c4.json · scripts/_pick-round16b5-unit.mjs) · 통과 1,900/1,900 · 실패 0 · 16r 누적 9,500/22,437'})
if 'v23.153-a10-r25b1' not in bnames:
    d['batches'].append({'batch':'v23.153-a10-r25b1','size':180,'passed':180,'failed':0,'axes':['A10'],
      'at':'2026-12-28T12:30:00.000Z',
      'note':'A10 실서버 25라운드 1차 — 25라운드 풀 1,004 전체에서 가족별 비례 층화 180(rls 125·rpc 26·limit 29 · seed 0x25b1 · qa-results/a10-r25b1-ids.json · scripts/_pick-round25b1.mjs) · 91+89 두 회차(180s·143s) · 통과 180/180 · 게스트 delete_my_account 204 → auth.users 7계정 보호 7/7 · 25r 180/1,004'})
open(PROG,'w',encoding='utf-8').write(json.dumps(d,ensure_ascii=False,indent=2))
print('progress updated', d['version'], d['updated_at'], len(d['batches']))

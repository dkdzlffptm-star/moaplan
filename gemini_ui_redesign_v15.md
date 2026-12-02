# 모아플랜 UI 리디자인 v15 (제미나이 협업 설계안)

- 작성: 2026-12-02, Pickle × 제미나이(웹 Pro) 협업
- 입력: 라이브 0.3.3 스크린샷 4장(홈·일정 상세 타임라인·코스 퍼가기·N빵 정산, 390×844)
  - `v15_before_01_home_top.png`, `v15_before_03_plan_top.png`, `v15_before_10_explore.png`, `v15_before_07_plan_split.png`
- 제미나이 대화: `https://gemini.google.com/app/277fb79b15169364` (모아플랜 UI 개편 설계)
- 제미나이 코드 원본: `gemini_v15_tailwind.config.js`, `gemini_v15_index.css`, `gemini_v15_home_hero.tsx`, `gemini_v15_timeline_card.tsx`, `gemini_v15_plan_header.tsx`
- 적용: 이 문서의 토큰·컴포넌트를 `tailwind.config.js` + `src/index.css` + 홈/일정/타임라인/정산/탐색/하단탭에 반영 (아래 §5)

---

## 1. 제미나이 화면별 진단 요지

**홈**
- 첫 뷰포트 우선순위 전도: 헤더+인사말+가이드+AI 배너+보관함 배너가 상단 ~440px를 점유, 핵심 콘텐츠(내 일정)가 하단 45%로 밀림
- 고채도 블루 그라데이션 AI 배너가 실제 관리 대상 일정보다 시각 비중이 2배 이상 큼
- 카드 경계가 흐릿한 광역 그림자만으로 구분되어 뿌옇고, PRO 뱃지 보라 그라데이션이 브랜드 블루와 불협화음
- FAB가 리스트·하단 문구와 겹침

**일정 상세 타임라인**
- 상단 4단 누적(~300px)으로 첫 카드가 화면 36% 지점에서 시작
- `요약 PDF`·`공유` 텍스트 버튼이 제목을 12자 수준으로 압축
- 카드 우상단 액션 4개(댓글·하트·삭제·수정)가 24~28px 터치 영역으로 밀집
- 금액이 제목과 주소 사이 우측에 단독 배치되어 시선 흐름 단절
- 카테고리 칩의 이모지(🍜📸☕)가 칩 색 체계를 깨고, 플랜 B·지도 버튼 32px은 터치 미달

**코스 퍼가기**
- 필터 5단(320px) 누적으로 첫 뷰포트에 카드 1.2개만 노출
- 깨지는 국기 이모지(🇰🇷)와 lucide 체계 충돌, 활성 칩이 블랙/블루 이중 강조
- 카드 메타 5요소 과밀, 링크공유:퍼가기 50:50 위계 부족

**N빵 정산**
- 같은 0원 수치를 두 카드가 이중 강조, 짙은 블루 블록 헤더는 구형 뱅킹 UI 인상
- 영수증 스캔(퍼플)+지출 추가(블루) 이중 primary로 CTA 분산, 빈 상태 2회 반복

## 2. 디자인 시스템 v15

### 컬러 (Light / Dark)
| 역할 | 토큰 | Light | Dark |
| --- | --- | --- | --- |
| L0 배경 | `surface`(canvas) | `#F4F6F9` | `#10141A`(기존 유지) |
| L1 표면 | 카드/시트 | `#FFFFFF` | `#161C24` |
| L2 서브표면 | `subtle` | `#EEF1F6` | `#1F2630` |
| L3 강조표면 | `elevated` | `#FFFFFF` | `#242C37` |
| 보더 기본 | `hairline` | `#E6E9EF` | `#28313E` |
| 보더 강조 | `strongline` | `#D1D6DF` | `#394556` |
| 텍스트 4단계 | ink | `#191F28/#4E5968/#8B95A1/#B0B8C1` | 기존 다크 규칙 유지 |
| 브랜드 | `brand` | `#3186FF`(pressed `#1B6CE5`) | `#4B96FF` |
| 성공/경고/위험 | `ok`/`warn`/`danger` | `#14A44D`/`#E58A00`/`#F04452` | `#34D374`/`#FBB03B`/`#FF6470` |

카테고리 6종 틴트(이모지 대신 lucide 아이콘): food `#FFF1E8/#D95B16`, cafe `#F7F1E7/#8C5A2B`, sight `#EBF3FF/#226CE0`, stay `#F3EEFF/#6E46D6`, move `#E8F7F2/#0F8A65`, etc `#EEF1F6/#4E5968` (각각 -dark 변형 포함, `cat-*` 토큰).

### 타이포 7단계 (`text-t1`~`text-t7`, 숫자는 `.tnum`/`tabular-nums`)
| 단계 | px/lh | weight | ls | 용도 |
| --- | --- | --- | --- | --- |
| t1 | 26/34 | 700 | -0.03em | 정산 총액, 히어로 제목 |
| t2 | 22/30 | 700 | -0.025em | 홈 인사말 |
| t3 | 18/25 | 700 | -0.02em | 섹션 헤더 |
| t4 | 16/22 | 600 | -0.015em | 카드 제목 |
| t5 | 14/20 | 500 | -0.01em | 본문 |
| t6 | 13/18 | 500 | -0.005em | 캡션 |
| t7 | 11/15 | 600 | 0 | 뱃지·탭 라벨 |

### 규칙
- 스페이싱: 4px 그리드, 화면 좌우 20px, 카드 간격 12px, 카드 패딩 16px(히어로 20px)
- 라디우스: 히어로/시트 24px(`rounded-hero`), 카드 20px(`rounded-card`), 입력·버튼 14px(`rounded-box/btn`), 칩 pill
- 보더 우선: Light 카드 = `1px hairline` + `0 2px 8px rgba(25,31,40,.05)`, 히어로 = `#DDE8FA` 보더 + `shadow-hero`. Dark는 그림자 없이 보더만
- 터치: 모든 인터랙티브 요소 최소 44×44px(`.icon-btn`, `min-h-[44px]`)
- 모션: press `scale-[0.98]/150ms`, 시트 240ms `cubic-bezier(0.22,1,0.36,1)`, 필터 180ms

## 3. 화면별 설계 (적용된 것)

- **홈**: 가장 임박한 일정을 **히어로 카드**(D-day 칩+제목+기간·목적지+항목수)로 승격, 목록에서 중복 숨김. AI 배너+보관함 배너(194px)를 **퀵 2타일(96px)**로 압축 — "AI 10초 코스 생성"·"장소 보관함" 문구와 기능 유지. PRO 뱃지는 브랜드 틴트 필로 통일. 필터는 `.seg` 세그먼트. 빈 화면은 `.empty-art`(원형 틴트+라인 아이콘).
- **일정 상세**: 헤더를 1단 슬림으로 — 공유·더보기는 44px 아이콘 버튼, 요약 PDF는 컴팩트 필(문구·기능 유지). Day 필은 44px 보더 칩, 일괄 버튼 정돈. 하단 서브탭은 44px+ 라벨 위계 정리(`plan-subtab-*` 유지).
- **타임라인**: 카테고리 칩을 lucide 아이콘+티ント으로 교체, 요약 바를 보더 카드로, 빈 화면 `.empty-art`. 기능(testid·좋아요·플랜B·지도·거리 칩) 유지.
- **N빵 정산**: `함께 쓴 돈` 블루 블록을 흰 카드+t1 숫자로 정리, 영수증 스캔은 `.btn-secondary`/지출 추가는 `.btn-primary`로 단일 강조, 빈 상태 통합.
- **코스 퍼가기**: 카테고리 칩 이모지 → lucide 아이콘, 활성 칩 블랙 통일, 카드 보더/섀도우 토큰화.
- **하단 탭**: 48px+ 터치 영역, 라벨 위계 정리.

## 4. 하지 않은 것 (사유)

- 서브탭 구조 변경, 신규 라이브러리, 글래스모피즘·과한 그라데이션: 계약 유지 원칙에 반해 제외
- `data-testid`·버튼 문구(`AI 10초 코스 생성`, `장소 보관함`, `요약 PDF`, `총 예산 대비 지출 현황`, `영수증 1초 스캔` 등)는 E2E 계약이라 전부 유지
- 다크모드: 신규 토큰에 `html.dark` 규칙 추가로 기존 다크 규칙과 병행

## 5. 적용 파일

| 파일 | 내용 |
| --- | --- |
| `tailwind.config.js` | v15 컬러/타이포/라디우스/섀도우 토큰 추가(기존 키 유지) |
| `src/index.css` | `.card/.hero-card/.list-card/.seg/.pill/.icon-btn/.btn-primary/.btn-secondary/.btn-ghost/.input/.empty-art` 갱신+신규, 다크 규칙 추가 |
| `src/components/HomeScreen.tsx` | 히어로 카드 + 퀵 2타일 + 세그먼트 필터 + 빈 화면 |
| `src/components/plan/PlanScreen.tsx` | 슬림 헤더 + Day 필 + 서브탭 |
| `src/components/plan/TimelineTab.tsx` | 카테고리 아이콘 칩, 요약 바, 빈 화면 |
| `src/components/plan/SplitTab.tsx` | 합계 카드 톤 정리, CTA 위계, 빈 상태 |
| `src/components/explore/ExploreScreen.tsx` | 카테고리 칩 아이콘화 |
| `src/components/BottomNav.tsx` | 48px 터치 영역 |

## 6. 검증

- `npx tsc --noEmit` 통과, 프로덕션 빌드 성공
- 로컬 전체 회귀(데모 빌드): `verify:ui` 42/42 · `verify:qa` 49/49 · `qa-v11` 21/21 · `_v13` 16/16 · `_v14` 11/11 · `verify:share` 41/41 — **전부 통과**
- 라이브(`https://dkdzlffptm-star.github.io/moaplan/`, v15 배포 완료): `VERIFY_LIVE=1 npm run verify:backend` **9/10 통과**
  - 유일한 FAIL은 Google Maps Demo Key 일일 한도 콘솔 안내 2건(외부 요인, 앱 오류 아님)
  - 검증 스크립트 2곳을 함께 보완: 첫 로그인 게스트의 프로필 설정 모달 완료 후 진행, AI 결과 제목을 모달 내부 h3에서 읽도록 수정(기존에는 홈 뒷배경 제목을 잘못 읽어 실패)
- 라이브 전/후 스크린샷: `v15_before_*.png` / `v15_*.png` (홈·일정·타임라인·준비물·정산·포토북·보관함·탐색·설정, 390×844 @2x)
- 테스트 게스트 계정 정리: 오늘(12/02) 생성된 테스트 계정 12개 전부 삭제(RPC/SQL cascade) — 12/01 이전 계정은 건드리지 않음

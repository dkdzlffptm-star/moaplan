#!/usr/bin/env python3
"""v23.98 회차(round 55) progress.json 갱신 — 단위 10라운드 5차 1,900(누적 9,500/19,068) + A10 14라운드 4차 180(14라운드 720/1,004) + 3자 외부 평가(Gemini Pro 이미지 18장 8.3 · GPT-6 Luna 8.2 · Claude Haiku 5.5 7.8 · 평균 8.1)."""
import json
from pathlib import Path

P = Path('qa-matrix/progress.json')
d = json.loads(P.read_text(encoding='utf-8'))

AT = '2026-12-21T03:45:00.000Z'  # 2026-12-21 12:45 KST
VERSION = '0.8.98 (v23.98)'

pick = json.loads(Path('qa-results/round10b5-ids.json').read_text(encoding='utf-8'))
per_axis = {k: v['picked'] for k, v in pick['per'].items()}
assert sum(per_axis.values()) == 1900, per_axis
a10 = json.loads(Path('qa-results/a10-r14b4-ids.json').read_text(encoding='utf-8'))
by_family = a10['per_counts']
assert sum(by_family.values()) == 180 and by_family == {'live.rls': 128, 'live.rpc': 26, 'live.limit': 26}, by_family

d['updated_at'] = AT
d['version'] = VERSION

d['batches'].append({
    'batch': 'v23.98-r10b5', 'size': 1900, 'passed': 1900, 'failed': 0,
    'axes': list(per_axis.keys()),
    'at': AT,
    'note': '단위 10라운드 4차 — 10라운드 1~3차(round10b1+round10b2+round10b3 5,700)를 제외한 잔여 13,368에서 축별 비례 층화 1,900건(seed 0x10b4 · qa-results/round10b5-ids.json, scripts/_pick-round10b4-unit.mjs, 1~3차와 겹침 0), 475×4 --only(r10b4-c1~c4). 앱 결함 0. 10라운드 누적 7,600/19,068.',
})
d['batches'].append({
    'batch': 'v23.98-a10-r14b4', 'size': 180, 'passed': 180, 'failed': 0,
    'axes': ['A10'], 'at': AT,
    'note': 'A10 실서버 14라운드 3차 — 1,004 풀에서 14라운드 1·2차(360 — a10-r14b1/a10-r14b2)를 제외한 잔여 644에서 층화 180건(rls 128·rpc 26·limit 26 · seed 0x14b3 · qa-results/a10-r14b4-ids.json, scripts/_pick-round14b3.mjs) → 90×2(chunk1·chunk2, --no-cleanup, accounts a10-r14b3-accounts.json) → _a10-cleanup 204×3, auth.users 7 복귀. 14라운드 누적 540/1,004.',
})

d['rounds'].append({
    'round': 55,
    'batch': 'v23.98-r10b5 / a10-r14b4',
    'at': AT,
    'version': VERSION,
    'unit': {
        'executed': 1900, 'passed': 1900, 'failed': 0, 'per_axis': per_axis,
        'selection': 'qa-results/round10b5-ids.json — 10라운드 1~3차(5,700) 제외 잔여 13,368에서 축별 비례 층화 1,900건(scripts/_pick-round10b4-unit.mjs · seed 0x10b4 셔플 · 1~3차와 겹침 0) → 475×4 --only(r10b4-c1~c4) → qa-results/round10b4-c1~c4.json (batch v23.97-r10b4-c1~c4). 앱 결함 0. 10라운드 누적 7,600/19,068.',
    },
    'live': {
        'a10': {
            'executed': 180, 'passed': 180, 'failed': 0,
            'byFamily': by_family,
            'files': ['qa-results/a10-r14b4-c1.json', 'qa-results/a10-r14b4-c2.json'],
            'note': 'A10 실서버 14라운드 3차 — 1,004 풀에서 14라운드 1·2차 360건 제외 잔여 644에서 층화 180건(rls 128·rpc 26·limit 26, qa-results/a10-r14b4-ids.json, scripts/_pick-round14b3.mjs) → 90×2(--no-cleanup, accounts a10-r14b3-accounts.json) → _a10-cleanup 204×3 → auth.users 7. 14라운드 누적 540/1,004.',
        },
    },
    'guests': 'auth.users 7계정 유지(6e6744d7·681900d1·beef658d·2d828ae7·94ca3c8f·8532998f·534ac790) — 회차 시작 7 · A10 종료(_a10-cleanup 204×3 → 7) · v2334 뒤(7) · 라이브 검사 뒤(게스트 정리 204 → 7) · directions:live 뒤(204 → 7) · invite 뒤(204×4 · 안전망 0) · 최종 확인(auth.users 7 · 보호 7/7 · 보호 외 0).',
    'ux': "v23.98 — v23.97 3자 평가 후속 무료 범위 UX 5묶음 + 교차검증 정리: ① 03c 지도 폴백 설명 상자 문구 동기화(RouteMap sourceDetail — OSM 폴백('activeMap==='basic' && storedChoice!=='basic'')일 때 'OpenStreetMap(오픈스트리트맵) · 구글맵이 지금 안 떠서 기본 지도로 보는 중이에요. 거리·도보는 어림값이고 영업시간·평점은 담기지 않아요.', 배지 title 도 sourceDetail, 비폴백·구글맵·카카오맵 종전 유지, fallbackWhy 46자 상수 유지) · ② 05c 견본 리포트 용어 통일(SamplePreviewSheet 하단 '지금은 전부 무료예요 · 팀 패스(지금 무료 · 베타)에서 내 일정으로 이 모양을 만들 수 있어요.'/en 'Team Pass (free now · beta)') · ③ 05h 랜드마크 후속 배너 지연(Toast topActive + PlanScreen landmarkFollowUpReady·landmarkFollowTimer 4.2초 안전 타이머 — 토스트·힌트 표시 중 배너 미루고(미니 칩만) 토스트 자동 종료/탭 닫기/타임아웃 뒤 배너 표시, TimelineTab 에 준비된 값만 전달, Day/일정 변경 리셋·언마운트 정리·dismiss 정리) · ④ 페이월 '베타' 문구 한 곳(ProModal CTA '30일 무료 체험 켜기'/en 'Start 30-day free trial' · 칩 '지금 무료 · 실결제 없음'/en 'Free now · no real payment' · 기준 줄 '지금은 베타 기간 · 이 기기 1대에서 무료' 만 · 약관 밖 베타 1곳) · ⑤ 접근성·정리(PlaceDetailSheet Check/Loader2/Plus/Maximize2×2/MapPin aria-hidden · MapOpenRow Navigation size 12 + aria-hidden · ExternalLink aria-hidden · PlanOption hint/hintSub 제거 · PlanScreen 게스트 띠 aria-label '이 기기에만 있어요 · 백업 받기 안내 열기') · Gemini Pro 교차검증 [하]2 반영(Toast topActive boolean 분리 useMemo deps [show, topActive] · 4.2초 타이머 콜백에서 landmarkFollowTimer.current=null). 버전 0.8.98 (v23.98)/moaplan-v23.98 · v2398 단위 8/8·화면 25/25·라이브 69/69 · 구계약 갱신(페이월 CTA·칩·베타 1곳, 05c 문구, 랜드마크 후속 배너 지연 타이밍 v2387/v2389/v2390/v2391 — 토스트 시점·배너 시점 분리 실측 · v2391 ②-6 신설, v2337 2400자, 버전 리터럴).",
    'evals': {
        'gemini': 8.3,
        'gemini_model': 'Google AI Pro 계정 · 브라우저 gemini.google.com · 헬륨 모드 · 이미지 18장(고정 10 + 보조 8, 390px 1x) 1차 10장 8.2 + 보조 컷 8장 2번째 메시지 최종 8.3 (대화 685d3ddf3395782e · 프롬프트 4,256자 6분할)',
        'gemini_first': 8.2,
        'gpt6luna': 8.2,
        'claude': 7.8,
        'avg': 8.1,
        'prev_avg': 7.9,
        'note': '3자 전원 실시 — Gemini Pro 이미지 10장 1차 8.2(8.4/8.3/8.3/8.0/8.2/8.2) → 보조 컷 8장 포함 최종 8.3(8.4/8.3/8.4/8.0/8.2/8.3 · v23.97 8.2 ▲0.1). Duck.ai GPT-6 Luna 텍스트 8.2(8.1/8.7/7.9/8.3/7.8/8.2 · v23.97 8.0 ▲0.2) · Claude Haiku 5.5 텍스트 7.8(7.6/8.3/7.8/8.1/7.0/7.8 · v23.97 7.4 ▲0.4) → 3자 평균 8.1(v23.97 7.9 ▲0.2). 목표 8.5 대비 −0.4. 직전 후보: ① 03c 폴백 설명 상자 해소 · ② 05c 용어 통일 해소(Gemini: 대비 상향 제안) · ③ 05h 후속 배너 지연 해소 · ④ 페이월 베타 1곳 해소(Haiku: 결제 문구 한 문장 고정 제안) · ⑤ aria-hidden/미사용 필드 정리(비시각, 코드 확인). 새 후보(v23.99): 결제 문구 한 문장 고정 · 외부 API 실패 상태 표시(날씨) · 05c 하단 대비 상향 · 04b 예시 일정 접기 · 03c 배지 펼침 높이 절감 · 게스트 이전 안내 로그인/공유 시점 재노출 · 무료/팀 패스 경계 흐름 내 설명. 교차검증 Gemini Pro 코드 diff: [상]0/[중]0/[하]3(Toast topActive 의존성·타이머 ref·testid 이름) → [하]2 반영 후 배포.',
    },
})

d['note_v2397'] = (
    "v23.97 (0.8.97) — 무료 범위 UX 4묶음+캡처 보완: 장소 상세/직접 입력 안내 12px·출처/메모 활용 안내(place-detail-memo-hint) · "
    "게스트 띠 '이 기기에만 있어요' + '백업 받기' 칩으로 중복 정리 · 지도 폴백 이유에 거리·도보 어림값 추가 · "
    "페이월 옵션 카드 '지금 무료/출시 후 3,900원'·힌트 두 줄 제거(기준 줄에 기기 1대·1명 결제·최대 10명)·칩 '베타 · 실결제 없음'·고지 '누르면 30일 기능이 바로 켜져요' · "
    "마이 버전 줄 me-version-row 12.5px 캡처 보완. "
    "단위 10라운드 4차 1,900/1,900(잔여 13,368 · 475×4 · 누적 7,600/19,068) · A10 14라운드 3차 180/180(90×2 · rls 128·rpc 26·limit 26 · 14라운드 540/1,004). "
    "v2397 단위 8/8·화면 25/25·라이브 66/66(게스트 204 · DB 7) · 회귀 단위 64종·화면 62종(v2335·v2337~v2397 데모)·v2334 실서버 13/13·directions 26·directions:live 17·invite 47·ui 42·qa 49·pages 44 전부 통과(Open-Meteo 429 외부 한도 예외 처리) · build:demo 복원. "
    "Gemini Pro 교차검증 [상]0/[중]0/[하]3(아이콘 aria-hidden·미사용 타입 정리 제안). "
    "3자 외부 평가: Gemini Pro 이미지 18장 1차 8.2 → 최종 8.2(8.4/8.3/8.3/8.0/8.2/8.2 · 8.24) · Duck.ai GPT-6 Luna 8.0(7.8/8.5/8.0/7.8/7.4/8.0) · Claude Haiku 5.5 7.4(7.0/7.8/7.2/7.9/6.8/7.4) → 3자 평균 7.9(v23.96 7.8 ▲0.1). "
    "배포 main e596cad → Vercel assets/index-Db5RIH2_.js · gh-pages ae370ab assets/index-DDzZGMvo.js, 둘 다 0.8.97 (v23.97)·SW moaplan-v23.97."
)

d['note_v2398'] = (
    "v23.98 (0.8.98) — v23.97 평가 후속 무료 범위 UX 5묶음+교차검증 정리: 03c 지도 폴백 설명 상자에 이유·한계 문구 동기화(거리·도보 어림값·영업시간·평점 없음 · 배지 title 동일) · "
    "05c 견본 리포트 하단 '팀 패스(지금 무료 · 베타)' 용어 통일 · 05h 랜드마크 후속 배너를 토스트(topActive) 동안 미루고 토스트 종료/닫기 뒤 표시(4.2초 안전 타이머 · 미니 칩만 유지) · "
    "페이월 '베타' 기준 줄 한 곳으로(CTA '30일 무료 체험 켜기' · 칩 '지금 무료 · 실결제 없음') · 장식 아이콘 aria-hidden·게스트 띠 aria-label 문구 일치·PlanOption hint/hintSub 제거. "
    "단위 10라운드 5차 1,900/1,900(잔여 11,468 · 475×4 · 누적 9,500/19,068) · A10 14라운드 4차 180/180(90×2 · rls 128·rpc 26·limit 26 · 14라운드 720/1,004). "
    "v2398 단위 8/8·화면 25/25·라이브 69/69(게스트 204 · DB 7) · 회귀 단위 65종·화면 63종(v2335·v2337~v2398 데모)·v2334 실서버 13/13·directions 26·directions:live 17·invite 47·ui 42·qa 49·pages 44 전부 통과 · build:demo 복원. "
    "Gemini Pro 교차검증 [상]0/[중]0/[하]3(Toast topActive 의존성·타이머 ref·testid 이름 → [하]2 반영). "
    "3자 외부 평가: Gemini Pro 이미지 18장 1차 8.2 → 최종 8.3(8.4/8.3/8.4/8.0/8.2/8.3) · Duck.ai GPT-6 Luna 8.2(8.1/8.7/7.9/8.3/7.8/8.2) · Claude Haiku 5.5 7.8(7.6/8.3/7.8/8.1/7.0/7.8) → 3자 평균 8.1(v23.97 7.9 ▲0.2 · 목표 8.5 대비 −0.4). "
    "배포 main 2df5176 → Vercel assets/index-tA9P6IeH.js · gh-pages ad32978 assets/index-fd2DhzVY.js, 둘 다 0.8.98 (v23.98)·SW moaplan-v23.98."
)

P.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding='utf-8')
print('progress updated: rounds', len(d['rounds']), 'batches', len(d['batches']), 'version', d['version'])

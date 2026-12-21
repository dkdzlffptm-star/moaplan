#!/usr/bin/env python3
"""v23.101 회차(round 58) progress.json 갱신 — 단위 10라운드 8차 1,900(누적 15,200/19,068) + A10 15라운드 2차 180(15라운드 360/1,004) + 3자 외부 평가(Gemini Pro 이미지 24장 8.4 · GPT-6 Luna 8.4 · Haiku 5.5 8.0 → 평균 8.3)."""
import json
from pathlib import Path

P = Path('qa-matrix/progress.json')
d = json.loads(P.read_text(encoding='utf-8'))

AT = '2026-12-21T09:50:00.000Z'  # 2026-12-21 18:50 KST
VERSION = '0.8.101 (v23.101)'

pick = json.loads(Path('qa-results/round10b8-ids.json').read_text(encoding='utf-8'))
per_axis = {k: v['picked'] for k, v in pick['per'].items()}
assert sum(per_axis.values()) == 1900, per_axis
assert pick['pool_total'] == 5768
a10 = json.loads(Path('qa-results/a10-r15b2-ids.json').read_text(encoding='utf-8'))
by_family = a10['per_counts']
assert sum(by_family.values()) == 180 and by_family == {'live.rls': 116, 'live.rpc': 24, 'live.limit': 40}, by_family

d['updated_at'] = AT
d['version'] = VERSION

d['batches'].append({
    'batch': 'v23.101-r10b8', 'size': 1900, 'passed': 1900, 'failed': 0,
    'axes': list(per_axis.keys()),
    'at': AT,
    'note': '단위 10라운드 8차 — 10라운드 1~7차(13,300)를 제외한 잔여 5,768에서 축별 비례 층화 1,900건(seed 0x10b8 · qa-results/round10b8-ids.json, scripts/_pick-round10b8-unit.mjs · 475×4 청크 · 누적 15,200/19,068). 전부 통과.',
})
d['batches'].append({
    'batch': 'v23.101-a10-r15b2', 'size': 180, 'passed': 180, 'failed': 0,
    'axes': ['A10'], 'at': AT,
    'note': 'A10 실서버 15라운드 2차 — 15r1차(180)를 제외한 잔여 824에서 층화(rls 116·rpc 24·limit 40 · qa-results/a10-r15b2-ids.json, scripts/_pick-round15b2.mjs · 90+90 두 회차 159s·173s · --accounts a10-r15b2-accounts.json --no-cleanup → _a10-cleanup 204×3 · 15라운드 360/1,004). 전부 통과.',
})

d['rounds'].append({
    'round': 58,
    'batch': 'v23.101-r10b8 / a10-r15b2',
    'at': AT,
    'version': VERSION,
    'unit': {
        'executed': 1900, 'passed': 1900, 'failed': 0, 'per_axis': per_axis,
        'selection': 'qa-results/round10b8-ids.json — 10라운드 1~7차(13,300) 제외 잔여 5,768에서 축별 비례 층화 1,900건(scripts/_pick-round10b8-unit.mjs · seed 0x10b8 셔플 · 이전 차수와 겹침 0) → 475×4 청크(round10b8-c1~c4.json, batch v23.101-r10b8-c1~c4) 전부 DONE 475/475.',
    },
    'live': {
        'a10': {
            'executed': 180, 'passed': 180, 'failed': 0,
            'byFamily': by_family,
            'files': ['qa-results/a10-r15b2-c1.json', 'qa-results/a10-r15b2-c2.json'],
            'note': 'A10 실서버 15라운드 2차 — 15r1차 제외 잔여 824에서 층화(rls 116·rpc 24·limit 40, qa-results/a10-r15b2-ids.json, scripts/_pick-round15b2.mjs). 90+90 두 회차(159s·173s, accounts a10-r15b2-accounts.json · --no-cleanup, DB 7→10→10) → _a10-cleanup 204×3 → auth.users 7(보호 7/7 · 보호 외 0). 15라운드 360/1,004.',
        },
    },
    'guests': 'auth.users 7계정 유지(6e6744d7·681900d1·beef658d·2d828ae7·94ca3c8f·8532998f·534ac790) — 회차 시작 7 · A10 15r2차 게스트 3 생성→10 · _a10-cleanup 204×3 → 7 · v23101 라이브 검사(최종 83/83 · 게스트 1 생성→delete_my_account 204) → 7 · directions:live 17/17 게스트 삭제 204 → 7 · invite 47/47 → 7 · 종료 verify:accounts 7.',
    'ux': "v23.101 — v23.100 3자 평가 후속 무료 범위 UX + 교차검증 반영: ① 첫 일정 저장 순간 백업 안내 한 줄(guestNudge FIRST_PLAN_NUDGE_KEY·takeFirstPlanNudge(isGuest) 브라우저당 1회 · NewPlanSheet 일반/빠른 시작 두 경로에서 생성 토스트 대신 단일 토스트 '이 기기에만 저장돼요 · 1/2 백업 저장' 4200ms · App isGuest 전달) ② 날씨 폴백 연속성(weather.ts LastGoodWeather·readLastGood 최대 7일·weatherStaleLabel '2시간 전 기준 · 맑음 18°' · ChecklistTab checklist-weather-stale·checklist-weather-retry-result · TravelBar travelbar-weather-stale-chip · PlanScreen weatherRetryFailed 상태 + 재시도 결과 토스트 성공/실패) ③ 05-guest-save-sheet 층위 단순화(요약 13px 한 문장 · '자세히 보기' 짧은 토글 · guest-sheet-next-step 을 guest-sheet-safe-card 안으로 role=status 유지) ④ 이동 추정치 의미 강화(TimelineTab route-gap-estimate 12px '4km/h 추정'·title '실제 이동시간 아님…'·flex-wrap / RouteMap 구간 배지 '4km/h 추정'·title / 지도 메타 배지 px-1.5→px-1 로 Google 포함 4개 한 줄) ⑤ 05-paywall-boundary 베타 고지 회귀 확인. 교차검증(Gemini Pro · diff 13파일) [상]0/[중]3/[하]3 → [중]1(첫 일정 토스트 연속 호출 제거)·[하]3(미래 시각 5분 축소) 반영, 나머지 리렌더·360px 실측으로 무결 확인. v23101-check 33/33 · v23101-live 83/83.",
    'evals': {
        'gemini': 8.4,
        'gemini_model': 'Google AI Pro 계정 · 브라우저 gemini.google.com · 헬륨 모드 · 이미지 24장(고정 10 + 보조 14, 390px 1x) 1차 10장 8.3 → 보조 10장 8.3 → 마지막 4장 최종 8.4 (대화 ac1d0b34a64029ef · 최종 8.4/8.6/8.3/8.4/8.2/8.4)',
        'gemini_first': 8.3,
        'gpt6luna': 8.4,
        'claude': 8.0,
        'avg': 8.3,
        'prev_avg': 8.2,
        'note': '3자 전원 실시 — Gemini Pro 이미지 24장 최종 8.4(8.4/8.6/8.3/8.4/8.2/8.4 · 0.0). Duck.ai GPT-6 Luna 텍스트 8.4(8.3/8.7/8.2/8.4/7.9/8.4 · ▲0.3). Duck.ai Claude Haiku 5.5 텍스트 8.0(7.8/8.3/8.0/8.2/7.4/8.0 · ▼0.1). 3자 평균 8.3(▲0.1) · 목표 8.5까지 −0.2. 후보 5건 모두 양호/통과. 새 후보(v23.102): ① 14-weather-retry-failed 토스트 하단 CTA 가림·03c 펼침 카드 탭 바 가림 보정 ② 05-guest-save-sheet 남은 박스 중첩 축소 ③ 05h 상단 고지 압축 ④ 로그인 직후 백업 복원 안내 한 줄 ⑤ 페이월 무료 vs 팀 패스 비교 카드 ⑥ 외부 API 호출 빈도·캐시 강화.',
    },
})

d['note_v23101'] = (
    "v23.101 (0.8.101) — v23.100 평가 후속 무료 범위 UX + 교차검증 [중]3/[하]3 반영: 첫 일정 저장 백업 안내 토스트(1회) · 날씨 폴백 마지막 성공 값·갱신 시각 + 재시도 결과 피드백 · GuestSaveSheet 층위 단순화 · 구간 '4km/h 추정' 12px·'실제 이동시간 아님' · 지도 메타 배지 Google 한 줄. "
    "교차검증(Gemini Pro · diff 13파일) [상]0/[중]3/[하]3 → [중]1·[하]3 반영(토스트 단일 호출·미래 시각 5분), [중]2는 useTranslate 리렌더로 오탐, [하] 360px 실측 무결. "
    "단위 10라운드 8차 1,900/1,900(잔여 5,768 · 475×4 · 누적 15,200/19,068) · A10 15라운드 2차 180/180(90×2 · rls 116·rpc 24·limit 40 · 15라운드 360/1,004). "
    "v23101 단위 7/7·화면 33/33·라이브 83/83(게스트 204 · DB 7) · 회귀 단위 66종·화면 66종·v2334 13/13·directions 26/26·directions:live 17/17·invite 47/47·ui 42/0·qa 49/49·pages 44/44. "
    "3자 외부 평가: Gemini Pro 이미지 24장 최종 8.4(8.4/8.6/8.3/8.4/8.2/8.4) · GPT-6 Luna 8.4(8.3/8.7/8.2/8.4/7.9/8.4) · Haiku 5.5 8.0(7.8/8.3/8.0/8.2/7.4/8.0) → 3자 평균 8.3(▲0.1 · 목표 8.5까지 −0.2). "
    "배포 main 7ba481f → Vercel assets/index-Hpo49soe.js · gh-pages assets/index-KhoqlirY.js, 둘 다 0.8.101 (v23.101)·SW moaplan-v23.101."
)

P.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding='utf-8')
print('progress updated: rounds', len(d['rounds']), 'batches', len(d['batches']), 'version', d['version'])

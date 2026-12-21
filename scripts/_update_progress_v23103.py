#!/usr/bin/env python3
"""v23.103 회차(round 60) progress.json 갱신 — 단위 10라운드 10차 잔여 전량 1,968(누적 19,068/19,068 · 100% 완주) + A10 15라운드 4차 180(15라운드 720/1,004) + 3자 외부 평가(Gemini Pro 이미지 25장 8.5 · GPT-6 Luna 8.3 · Haiku 5.5 7.8 → 평균 8.2)."""
import json
from pathlib import Path

P = Path('qa-matrix/progress.json')
d = json.loads(P.read_text(encoding='utf-8'))

AT = '2026-12-21T14:18:00.000Z'  # 2026-12-21 23:18 KST
VERSION = '0.8.103 (v23.103)'

pick = json.loads(Path('qa-results/round10b10-ids.json').read_text(encoding='utf-8'))
per_axis = {k: v['picked'] for k, v in pick['per'].items()}
assert sum(per_axis.values()) == 1968, per_axis
assert pick['pool_total'] == 1968
a10 = json.loads(Path('qa-results/a10-r15b4-ids.json').read_text(encoding='utf-8'))
by_family = a10['per_counts']
assert sum(by_family.values()) == 180 and by_family == {'live.rls': 116, 'live.rpc': 24, 'live.limit': 40}, by_family

d['updated_at'] = AT
d['version'] = VERSION

d['batches'].append({
    'batch': 'v23.103-r10b10', 'size': 1968, 'passed': 1968, 'failed': 0,
    'axes': list(per_axis.keys()),
    'at': AT,
    'note': '단위 10라운드 10차 — 10라운드 1~9차(17,100)를 제외한 잔여 전량 1,968건(seed 없음 · qa-results/round10b10-ids.json, scripts/_pick-round10b10-unit.mjs · 492×4 청크 · 누적 19,068/19,068 · **10라운드 100% 완주**). 전부 통과(A01 368·A02 152·A03 138·A04 23·A05 691·A06 201·A07 122·A08 79·A09 100·A11 45·A12 49).',
})
d['batches'].append({
    'batch': 'v23.103-a10-r15b4', 'size': 180, 'passed': 180, 'failed': 0,
    'axes': ['A10'], 'at': AT,
    'note': 'A10 실서버 15라운드 4차 — 15r1~3차(540)를 제외한 잔여 464에서 층화(rls 116·rpc 24·limit 40 · qa-results/a10-r15b4-ids.json, scripts/_pick-round15b4.mjs · 90+90 두 회차 180s·150s · --accounts a10-r15b4-accounts.json --no-cleanup → _a10-cleanup 204×3 · 15라운드 누적 720/1,004 · 잔여 284). 전부 통과 · 보호 7계정 유지.',
})

d['rounds'].append({
    'round': 60,
    'batch': 'v23.103-r10b10 / a10-r15b4',
    'at': AT,
    'version': VERSION,
    'unit': {
        'executed': 1968, 'passed': 1968, 'failed': 0, 'per_axis': per_axis,
        'selection': 'qa-results/round10b10-ids.json — 10라운드 1~9차(17,100)를 제외한 잔여 전량 1,968건(scripts/_pick-round10b10-unit.mjs · 이전 차수와 겹침 0) → 492×4 청크(round10b10-c1~c4.json · qa-results/_round10b10-c1~c4.log · 전부 통과 · 누적 19,068/19,068 · 10라운드 100% 완주).',
    },
    'live': {
        'a10': {
            'executed': 180, 'passed': 180, 'failed': 0,
            'byFamily': by_family,
            'files': ['qa-results/a10-r15b4-c1.json', 'qa-results/a10-r15b4-c2.json'],
            'note': 'A10 실서버 15라운드 4차 — 15r1~3차 제외 잔여 464에서 층화(rls 116·rpc 24·limit 40, qa-results/a10-r15b4-ids.json, scripts/_pick-round15b4.mjs). 90+90 두 회차(180s·150s, accounts a10-r15b4-accounts.json · --no-cleanup → _a10-cleanup 204×3). 15라운드 누적 720/1,004(잔여 284).',
        },
    },
    'guests': 'auth.users 7계정 유지(6e6744d7·681900d1·beef658d·2d828ae7·94ca3c8f·8532998f·534ac790) — 회차 시작 7 · A10 15r4차 게스트 3 생성→10 · _a10-cleanup 204×3 → 7 · v23103 라이브 검사 92/92(게스트 1 생성→204) → 7 · directions:live 게스트 204 → 7 · verify:invite 게스트 4건 204 → 7 · 최종 verify:accounts 7.',
    'ux': 'v23.103 — v23.102 3자 평가 후속 무료 범위 UX + 교차검증 반영: ① retryWeather 실패 토스트 축약(다시 시도했지만 아직 못 불러왔어요 · 말줄임 0) + html[data-top-toast] [data-testid=live-hint] margin-top 12px(실측 여유 22px) ② ProModal 하단 고지 축약(누르면 30일 기능이 바로 켜져요 · 출시 후 조건은 기준 줄 한 곳) + 포토북 행을 다른 칸과 같은 한 칸(col-span-2 · flex h-6 justify-between)으로 정렬 통일 ③ 상단 띠 2겹 정리 — live-hint 조건에 !(guestStripShown && subTab === timeline)로 게스트 백업 띠 우선(닫지 않고 미룸 · 띠 닫으면 복귀) ④ 게스트 로그인 전환 안내 상시화 — GuestSaveSheet guest-sheet-login-note 2곳·SettingsScreen guest-warn-login-note 에 기존 일정은 백업 파일로 옮길 수 있어요 앞세움 ⑤ LAYOUT 공통 상수(src/lib/layout.ts · toastTopOffset 104·toastBottom 88/140·spacer 38/56·stripGap 16·bottomNavClearance 92·navTopGap 10·scrollCorrectionDelay 60·toastStripGapOk) → App·Toast·RouteMap 이 읽음 ⑥ weather.fetchForecast inflight 묶기(동시 1회)·FAIL_RETRY_MS 30초 실패 간격(force 즉시)·finally clearTimeout·memory.set(key, parsed). 교차검증(Gemini Pro · diff 13파일 +164/−56) [상]0/[중]1/[하]2 → [중] 타이머 finally 해제·캐시 유지, [하] key 재사용 반영.',
    'evals': {
        'gemini': 8.5,
        'gemini_model': 'Google AI Pro 계정 · 브라우저 gemini.google.com · 헬륨 모드 · 이미지 25장(고정 10 + 보조 10 + 마지막 5 · 06b-me-login-restore-hint 포함, 390px 1x) 1차 10장 8.3 → 20장 8.4 → 25장 최종 8.5 (대화 0494f35bb4869478 · 8.5/8.6/8.5/8.8/7.9/8.5).',
        'gemini_first': 8.3,
        'gpt6luna': 8.3,
        'claude': 7.8,
        'avg': 8.2,
        'prev_avg': 8.2,
        'note': '3자 전원 실시 — Gemini Pro 이미지 25장 최종 8.5(8.5/8.6/8.5/8.8/7.9/8.5 · ▲0.1 · 목표 8.5 달성). Duck.ai GPT-6 Luna 텍스트 8.3(8.4/8.7/8.2/8.2/7.8/8.3 · 0.0). Duck.ai Claude Haiku 5.5 텍스트 7.8(7.6/8.4/7.8/8.3/6.9/7.8 · 0.0). 3자 평균 8.2(0.0 · 목표 8.5까지 −0.3) — 후보 7건 중 6건 해결 확인·1건 부분(⑦ 실결제 없는 체험 버튼 UI 혼동 잔존). 병목: 결제 UI 혼동(3자 공통 7.5) · 외부 무료 API 의존/데이터 한계 · 게스트 수동 이관/사용자 검증 데이터 부재·첫 화면 밀도. 다음 후보: 페이월 CTA 체험 문구·상단 안내 통합 · 14 실패 피드백 중복 축소 · 00-home 상단 헤더 다이어트 · 로그인 직후 이전 3단계 체크리스트 · 장소 카드 데이터 출처 한 줄 · 360 대표 컷 추가.',
    },
})

d['note_v23103'] = (
    'v23.103 (0.8.103) — v23.102 평가 후속 무료 범위 UX + 교차검증 [중]1/[하]2 반영: 상단 토스트 문구 축약·위치 공유 띠 간격 12px · 페이월 하단 고지 중복 축약·포토북 행 한 칸 정렬 통일 · 상단 띠 2겹 정리(게스트 백업 띠 우선, 위치 공유 말풍선 미룸) · 게스트 로그인 전환 안내 상시화 · LAYOUT 공통 상수(layout.ts) · 날씨 동시 요청 1회·실패 30초 간격. '
    '교차검증(Gemini Pro · diff 13파일 +164/−56) [상]0/[중]1/[하]2 → [중] 타이머 finally 해제·캐시 유지, [하] key 재사용 반영 후 재배포. '
    '단위 10라운드 10차 잔여 전량 1,968/1,968(492×4 · 누적 19,068/19,068 · 10라운드 100% 완주) · A10 15라운드 4차 180/180(90×2 · rls 116·rpc 24·limit 40 · 15라운드 720/1,004 · 잔여 284). '
    'v23103 단위 9/9·화면 49/49·라이브 92/92(게스트 204 · DB 7) · 회귀 단위 70종(66+v23100~103)·화면 68/68(구 67+v23103)·v2334 13/13·directions 26/26·directions:live 17/17·invite 47/47·ui 42/0·qa 49/49·pages 44/44. '
    '3자 외부 평가: Gemini Pro 이미지 25장 최종 8.5(8.5/8.6/8.5/8.8/7.9/8.5) · GPT-6 Luna 8.3(8.4/8.7/8.2/8.2/7.8/8.3) · Haiku 5.5 7.8(7.6/8.4/7.8/8.3/6.9/7.8) → 3자 평균 8.2(0.0 · 목표 8.5까지 −0.3 · Gemini 목표 달성). '
    '배포 main 9dab9a7 → Vercel·gh-pages 둘 다 0.8.103 (v23.103)·SW moaplan-v23.103 (poll 3회차 정착 확인).'
)

P.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding='utf-8')
print('progress updated: rounds', len(d['rounds']), 'batches', len(d['batches']), 'version', d['version'])

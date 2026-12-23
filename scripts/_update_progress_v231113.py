#!/usr/bin/env python3
"""v23.113 회차(round 70) progress.json 갱신 — 12라운드 9차 단위 1,900(1~8차 제외 잔여 6,137 비례 층화 · 475×4) +
A10 17라운드 2차 180(rls 125·limit 29·rpc 26 · 17r1 제외 잔여 824) + 3자 외부 평가(Gemini Pro 이미지 18장 8.4 · GPT-6 Luna 8.3 · Haiku 5.5 7.7 → 평균 8.1)."""
import json
from pathlib import Path

P = Path('qa-matrix/progress.json')
d = json.loads(P.read_text(encoding='utf-8'))

AT = '2026-12-23T03:20:00.000Z'  # 2026-12-23 12:20 KST
VERSION = '0.8.113 (v23.113)'

r12 = json.loads(Path('qa-results/round12b9-ids.json').read_text(encoding='utf-8'))
per_axis = {k: (v['picked'] if isinstance(v, dict) else v) for k, v in r12['per'].items()}
assert sum(per_axis.values()) == 1900, per_axis
assert r12['pool_total'] == 6137, r12['pool_total']
a10 = json.loads(Path('qa-results/a10-r17b2-ids.json').read_text(encoding='utf-8'))
by_family = a10['per_counts']
assert sum(by_family.values()) == 180, by_family

d['updated_at'] = AT
d['version'] = VERSION

d['axes']['A10']['batches'].append({
    'batch': 'v23.113-a10-r17b2', 'count': 180, 'passed': 180, 'failed': 0, 'at': AT,
    'note': 'A10 실서버 17라운드 2차 — 17라운드 1차(a10-r17b1 180건) 제외 잔여 824건 풀에서 가족별 비례 층화 180(live.rls 125·live.limit 29·live.rpc 26 · seed 0x17b2 · qa-results/a10-r17b2-ids.json) · 91+89 두 회차(173s·128s · --accounts a10-r17b2-accounts.json --no-cleanup → _a10-cleanup 204×3 + verify:accounts --sweep → 7). 17라운드 누적 360/1,004.',
})

d['batches'].append({
    'batch': 'v23.113-r12b9', 'size': 1900, 'passed': 1900, 'failed': 0,
    'axes': sorted(per_axis.keys()), 'at': AT,
    'note': '12라운드 9차(단위) — 12라운드 1~8차(r12b1~r12b8 합 16,300) 제외 잔여 6,137(A01~A09·A11~A13)에서 축별 비례 층화 1,900건(seed 0x12b9 · qa-results/round12b9-ids.json · scripts/_pick-round12b9-unit.mjs · 1~8차 겹침 0), 475×4 --only 순차. per_axis: ' + ', '.join(f'{k} {v}' for k, v in per_axis.items()) + '. 앱 결함 0.',
})
d['batches'].append({
    'batch': 'v23.113-a10-r17b2', 'size': 180, 'passed': 180, 'failed': 0,
    'axes': ['A10'], 'at': AT,
    'note': 'A10 실서버 17라운드 2차(180 · rls 125·limit 29·rpc 26 · 91+89 · 17r1 제외 잔여 824). _a10-cleanup 204×3 + verify:accounts --sweep → auth.users 7.',
})

d['rounds'].append({
    'round': 70,
    'batch': 'v23.113-r12b9 / a10-r17b2',
    'at': AT,
    'version': VERSION,
    'unit': {
        'executed': 1900, 'passed': 1900, 'failed': 0, 'per_axis': per_axis,
        'selection': '12라운드 9차 — 12라운드 1~8차(r12b1~r12b8 합 16,300) 제외 잔여 6,137 풀(A01~A09·A11~A13)에서 축별 비례 층화 1,900건(seed 0x12b9 · qa-results/round12b9-ids.json · scripts/_pick-round12b9-unit.mjs · 1~8차 겹침 0) → 475×4 청크(round12b9-c1~c4.json · qa-results/_round12b9-c1~c4.log · 전부 통과 · 순차 실행). 누적 23,441/23,441(100%) 유지.',
    },
    'live': {
        'a10': {
            'executed': 180, 'passed': 180, 'failed': 0,
            'byFamily': by_family,
            'files': ['qa-results/a10-r17b2-c1.json', 'qa-results/a10-r17b2-c2.json'],
            'note': 'A10 실서버 17라운드 2차 — 17r1 180건 제외 잔여 824건 풀 비례 층화 180(rls 125·limit 29·rpc 26 · seed 0x17b2). 91+89 두 회차(173s·128s, accounts a10-r17b2-accounts.json · --no-cleanup → _a10-cleanup 204×3 + verify:accounts --sweep). 17라운드 누적 360/1,004.',
        },
    },
    'guests': 'auth.users 7계정 유지 — 회차 시작 7 · A10 17r2 게스트 3 생성·재로그인(DB 10) → _a10-cleanup 204×3 + verify:accounts --sweep → 7 · directions:live 17/17(게스트 1 → 204) → 7 · verify:invite 47/47 → 7 · v23113 라이브 109/109(게스트 1 → delete_my_account 204) → 7 · 최종 verify:accounts 7.',
    'ux': 'v23.113 — v23.112 3자 평가(평균 8.2) 공통 병목과 Haiku 감점 해소(무료 범위, 구글맵 데모 키 한도·유료/보류 항목 미접촉): ① 00-home 예시 카드 협업 수치 진정성 회복 — 표시 전용 "투표 3 · 일행 2"(data-example·툴팁) 전부 제거 · exampleCollab.ts 삭제 · 실제 값 그대로(서버 시드 예시는 "투표 0 · 일행 0" 흐린 0 상태 힌트 · "예시" 배지 유지 · 데모 예시는 실제 수치) ② 05-paywall-boundary 접힌 상태 요약 다이어트 — 초록·호박 두 띠 → 한 줄 상태 띠("지금 베타 · 이 기기만 → 출시 후 1명 결제 · 최대 10명" · 같은 줄 · 12px · 잘림 0 · bg #F4F9F6 · 색 점 유지) · 중복 "유료 전환 예정" 제거 · 상단 보조문 2줄(12.5px)→1줄(12px) "링크 하나로 일행과 함께 — 팀 패스는 한도 없이" · 법적·환불·조건 문장 11개 아코디언 그대로 · 3,900원 표기 1곳 ③ 06a·06b 백업 카드 하단 설명 불릿화 — 3줄 줄글 → 불릿 3개(12px) ④ 04b 홈 게스트 백업 배너 1줄 슬림화 — 3줄 카드(~76px) → 1줄 인라인 띠(실측 30px · 상태 문구 aria-label/title/sr-only 유지) ⑤ 06b "복원 뒤 확인" 줄 노출 — 06b-me-login-restore-hint 체크리스트 아래 me-login-restore-check + 06b-guest-restore-prompt 대화상자 guest-restore-check 둘 다 캡처. v23113 단위 7/7 · 화면 10/10 · 라이브 109/109(게스트 204 · quotaHit=true · 11b-weather-normal 미캡처는 추천 묶음 0 정상). 회귀 단위 80종 실패 0 · 화면 78종 78/78(v2375 포함 — 직전 회차 map-note 이슈 재현 없음). Gemini 코드 교차검증(503×3 → gemini-3.5-flash-lite) [상]0/[중]0/[하]0 — 승인.',
    'evals': {
        'gemini': 8.4,
        'gemini_model': 'Google AI Pro 계정 · 브라우저 gemini.google.com · 헬륨 모드 · 이미지 18장(고정 10 + 보조 5 + 360×800 3) — 10장 8.3 → 18장 최종 8.4 (대화 e15dc56917451858 · 8.5/8.6/8.5/8.3/8.2/8.4).',
        'gemini_first': 8.3,
        'gpt6luna': 8.3,
        'claude': 7.7,
        'avg': 8.1,
        'prev_avg': 8.2,
        'note': '3자 전원 실시 — Gemini Pro 이미지 18장 최종 8.4(8.5/8.6/8.5/8.3/8.2/8.4 · ▼0.1). Duck.ai GPT-6 Luna 텍스트 8.3(8.3/8.7/8.1/8.4/7.8/8.3 · ─0.0). Duck.ai Claude Haiku 5.5 텍스트 7.7(7.4/8.0/7.7/8.2/7.0/7.7 · ▼0.2 — 텍스트 전용 보수 채점 · 실사용/수익 검증 부재 반영 · 예시 수치 감점은 해소). 3자 평균 8.1(▼0.1 · 목표 8.5까지 −0.4). 이미지 실측 Gemini + GPT-6 2자 평균 8.35→8.4. 후보 5건 판정(18장 기준): ① 완료(3자) ② 완료 ③ 완료 ④ 완료 ⑤ 완료(06b 2종 모두 확인). Gemini 코드 교차검증(gemini-3.8-flash 503×3 → gemini-3.5-flash-lite 대체) [상]0/[중]0/[하]0 — 승인(Approve).',
    },
})

d['note_v231113'] = (
    'v23.113 (0.8.113) — v23.112 3자 평가(평균 8.2) 공통 병목·Haiku 감점 해소(무료 범위): '
    '① 00-home 예시 카드 협업 수치 진정성 회복 — 표시 전용 투표 3·일행 2(data-example) 제거 · exampleCollab.ts 삭제 · 실제 값(투표 0·일행 0) + 예시 배지 유지 · '
    '② 05-paywall-boundary 접힌 요약 다이어트 — 한 줄 상태 띠(지금 베타 · 이 기기만 → 출시 후 1명 결제 · 최대 10명) · 중복 "유료 전환 예정" 제거 · 보조문 1줄(12px) · 약관 11문장 유지 · '
    '③ 06a·06b 백업 카드 설명 불릿 3개 · ④ 04b 홈 게스트 배너 1줄 슬림 띠(30px · aria/title/sr-only 유지) · ⑤ 06b "복원 뒤 확인" 줄 노출(me-login-restore-check + guest-restore-prompt). '
    'Gemini 코드 교차검증(gemini-ask · gemini-3.8-flash 503×3 → gemini-3.5-flash-lite) [상]0/[중]0/[하]0 — 승인(Approve). '
    '12라운드 9차 단위 1,900/1,900(1~8차 16,300 제외 잔여 6,137 비례 층화 · 475×4 · 누적 23,441/23,441) · '
    'A10 17라운드 2차 180/180(rls 125·limit 29·rpc 26 · 91+89 · 17r 누적 360/1,004). '
    'v23113 단위 7/7 · 화면 10/10 · 라이브 109/109(게스트 204 · quotaHit=true · 11b-weather-normal 미캡처는 추천 묶음 0 정상) · '
    '회귀 단위 80종 실패 0 · 화면 78종 78/78(v2375 포함) · directions 26/26 · directions:live 17/17 · invite 47/47 · ui 42/0 · qa 49/49 · pages 44/44 · v2334 prod 13/13. '
    '3자 외부 평가: Gemini Pro 이미지 18장 8.4(8.5/8.6/8.5/8.3/8.2/8.4) · GPT-6 Luna 8.3(8.3/8.7/8.1/8.4/7.8/8.3) · Haiku 5.5 7.7(7.4/8.0/7.7/8.2/7.0/7.7) → 3자 평균 8.1(▼0.1 · 목표 8.5까지 −0.4). '
    '배포 main a003ba5 → Vercel index-nKW_xfxy.js · gh-pages index-DwD4cpaP.js, 둘 다 0.8.113 (v23.113)·SW moaplan-v23.113. '
    'auth.users 7계정 유지.'
)

P.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding='utf-8')
print('progress updated: total', d['total'], 'rounds', len(d['rounds']), 'batches', len(d['batches']), 'version', d['version'])

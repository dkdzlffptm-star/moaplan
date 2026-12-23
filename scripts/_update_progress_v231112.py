#!/usr/bin/env python3
"""v23.112 회차(round 69) progress.json 갱신 — 12라운드 8차 단위 1,900(1~7차 제외 잔여 8,037 비례 층화 · 475×4) +
A10 17라운드 1차 180(rls 125·limit 29·rpc 26 · 새 순환 1차) + 3자 외부 평가(Gemini Pro 이미지 18장 8.5 · GPT-6 Luna 8.3 · Haiku 5.5 7.9 → 평균 8.2)."""
import json
from pathlib import Path

P = Path('qa-matrix/progress.json')
d = json.loads(P.read_text(encoding='utf-8'))

AT = '2026-12-23T02:45:00.000Z'  # 2026-12-23 11:45 KST
VERSION = '0.8.112 (v23.112)'

r12 = json.loads(Path('qa-results/round12b8-ids.json').read_text(encoding='utf-8'))
per_axis = {k: (v['picked'] if isinstance(v, dict) else v) for k, v in r12['per'].items()}
assert sum(per_axis.values()) == 1900, per_axis
assert r12['pool_total'] == 8037, r12['pool_total']
a10 = json.loads(Path('qa-results/a10-r17b1-ids.json').read_text(encoding='utf-8'))
by_family = a10['per_counts']
assert sum(by_family.values()) == 180, by_family

d['updated_at'] = AT
d['version'] = VERSION

d['axes']['A10']['batches'].append({
    'batch': 'v23.112-a10-r17b1', 'count': 180, 'passed': 180, 'failed': 0, 'at': AT,
    'note': 'A10 실서버 17라운드 1차(새 순환) — 16라운드 1,004/1,004 완주 뒤 전체 1,004 풀에서 가족별 비례 층화 180(live.rls 125·live.limit 29·live.rpc 26 · seed 0x17b1 · qa-results/a10-r17b1-ids.json) · 91+89 두 회차(159s·171s · --accounts a10-r17b1-accounts.json --no-cleanup → _a10-cleanup 204×3 + verify:accounts --sweep → 7). 17라운드 누적 180/1,004.',
})

d['batches'].append({
    'batch': 'v23.112-r12b8', 'size': 1900, 'passed': 1900, 'failed': 0,
    'axes': sorted(per_axis.keys()), 'at': AT,
    'note': '12라운드 8차(단위) — 12라운드 1~7차(r12b1~r12b7 합 14,400) 제외 잔여 8,037(A01~A09·A11~A13)에서 축별 비례 층화 1,900건(seed 0x12b8 · qa-results/round12b8-ids.json · scripts/_pick-round12b8-unit.mjs · 1~7차 겹침 0), 475×4 --only 순차. per_axis: ' + ', '.join(f'{k} {v}' for k, v in per_axis.items()) + '. 앱 결함 0.',
})
d['batches'].append({
    'batch': 'v23.112-a10-r17b1', 'size': 180, 'passed': 180, 'failed': 0,
    'axes': ['A10'], 'at': AT,
    'note': 'A10 실서버 17라운드 1차(180 · rls 125·limit 29·rpc 26 · 91+89 · 새 순환). _a10-cleanup 204×3 + verify:accounts --sweep → auth.users 7.',
})

d['rounds'].append({
    'round': 69,
    'batch': 'v23.112-r12b8 / a10-r17b1',
    'at': AT,
    'version': VERSION,
    'unit': {
        'executed': 1900, 'passed': 1900, 'failed': 0, 'per_axis': per_axis,
        'selection': '12라운드 8차 — 12라운드 1~7차(r12b1~r12b7 합 14,400) 제외 잔여 8,037 풀(A01~A09·A11~A13)에서 축별 비례 층화 1,900건(seed 0x12b8 · qa-results/round12b8-ids.json · scripts/_pick-round12b8-unit.mjs · 1~7차 겹침 0) → 475×4 청크(round12b8-c1~c4.json · qa-results/_round12b8-c1~c4.log · 전부 통과 · 순차 실행). 누적 23,441/23,441(100%) 유지.',
    },
    'live': {
        'a10': {
            'executed': 180, 'passed': 180, 'failed': 0,
            'byFamily': by_family,
            'files': ['qa-results/a10-r17b1-c1.json', 'qa-results/a10-r17b1-c2.json'],
            'note': 'A10 실서버 17라운드 1차(새 순환) — 16r 1,004/1,004 완주 뒤 전체 1,004 풀 비례 층화 180(rls 125·limit 29·rpc 26 · seed 0x17b1). 91+89 두 회차(159s·171s, accounts a10-r17b1-accounts.json · --no-cleanup → _a10-cleanup 204×3 + verify:accounts --sweep). 17라운드 누적 180/1,004.',
        },
    },
    'guests': 'auth.users 7계정 유지 — 회차 시작 7 · A10 17r1 게스트 3 생성·재로그인 → _a10-cleanup 204×3 + verify:accounts --sweep → 7 · directions:live 17/17(게스트 1 → 204) → 7 · verify:invite 47/47 → 7 · v23112 라이브 107/107(게스트 1 → delete_my_account 204) → 7 · 최종 verify:accounts 7.',
    'ux': 'v23.112 — v23.111 3자 평가 후보 5건 반영(무료 범위, 구글맵 데모 키 한도·유료/보류 항목 미접촉): ① 05b-paywall-example 아코디언 문단 불릿화 — 3묶음(지금 (베타) 3불릿 · 정식 출시 후 6불릿 · 데이터 · 복원 2불릿, 총 11불릿 · 12px/18px · 법적·환불·조건 문장 글자 그대로 · 아코디언 높이 262→398px, 접힘 기본 높이 유지) ② 00-home 예시 카드 협업 수치 보강 — 시드 예시 일정이 투표 0·일행 0일 때만 표시 전용으로 투표 3·일행 2 + 예시 배지 유지 + data-example="1" + 배지 툴팁(내 일정·실제 활동 있는 예시는 실제 수치 그대로) ③ 00-home-360 스크롤 전 하단 버튼 여백 — 380px 이하 home-footer-row mt-5→mt-1(20→4px, 버튼 16px 위로 · 실측 탭바와 간격 4→12px · FAB 겹침 0 유지 · 390+ 기존) ④ 03-map-basic 폴백 힌트 담백화 — "구글맵이 지금 안 떠서 기본 지도로 보여요" → "구글맵 연결이 안 돼 기본 지도로 보여요"(같은 22자·13px · 카카오 대응 · en "Google Maps unavailable — basic map") ⑤ 게스트 이전 실수 방지·상태 문구 일관성 — 로그인 직후 복원 안내 시트에 "복원 뒤 확인" 줄 추가(홈 일정 목록에 새 일정이 보이면 완료예요. 안 보이면 같은 자리에서 한 번 더 눌러요.) · 날씨 폴백 "날씨를 잠시 불러올 수 없어요" → "날씨 연결이 안 돼요"(TravelBar 동일 · en "Weather connection is down"). v23112 단위 7/7 · 화면 10/10 · 라이브 107/107(게스트 204 · quotaHit=true). 화면 77종 76/77 — verify:v2375 3건은 기준선 d643c34 에서도 동일 실패(헤드리스 Chromium map-note 텍스트 레이아웃 이슈, v23.112 회귀 아님).',
    'evals': {
        'gemini': 8.5,
        'gemini_model': 'Google AI Pro 계정 · 브라우저 gemini.google.com · 헬륨 모드 · 이미지 18장(고정 10 + 보조 5 + 360×800 3) — 10장 8.3 → 18장 최종 8.5 (대화 05328baa7cfd557e · 8.6/8.6/8.5/8.4/8.2/8.5).',
        'gemini_first': 8.3,
        'gpt6luna': 8.3,
        'claude': 7.9,
        'avg': 8.2,
        'prev_avg': 8.3,
        'note': '3자 전원 실시 — Gemini Pro 이미지 18장 최종 8.5(8.6/8.6/8.5/8.4/8.2/8.5 · ─0.0). Duck.ai GPT-6 Luna 텍스트 8.3(8.2/8.6/8.2/8.3/7.9/8.3 · ▲0.1). Duck.ai Claude Haiku 5.5 텍스트 7.9(7.6/8.4/8.0/8.2/7.2/7.9 · ▼0.2 — 예시 수치를 가짜 협업 흔적으로 보고 정보량 증가 감점). 3자 평균 8.2(▼0.1 · 목표 8.5까지 −0.3). 이미지 실측 Gemini·GPT-6 2자 평균 8.4. 후보 5건 판정(18장 기준): ① 완료 ② 완료(Haiku 감점) ③ 완료 ④ 완료 ⑤ 부분 확인(복원 뒤 확인 줄이 06b 캡처에 안 보임 · 날씨 폴백 미캡처). Gemini 코드 교차검증(gemini-3.8-flash 503×3 → gemini-3.5-flash-lite 대체) [상]0/[중]0/[하]0 — 수정 불필요.',
    },
})

d['note_v231112'] = (
    'v23.112 (0.8.112) — v23.111 평가 후보 무료 범위 UX 5건: '
    '① 05b-paywall-example 아코디언 문단 불릿화(지금 3·출시 후 6·복원 2 = 11불릿 · 문장 그대로 · 높이 262→398px) · '
    '② 00-home 예시 카드 협업 수치(시드 0/0 만 투표 3·일행 2 · 표시 전용 · 예시 배지·툴팁 유지) · '
    '③ 00-home-360 하단 버튼 여백(max-[380px]:mt-1 · 탭바 간격 실측 12px · FAB 겹침 0) · '
    '④ 03-map-basic 폴백 힌트 담백화("구글맵 연결이 안 돼 기본 지도로 보여요" · 카카오·en 대응) · '
    '⑤ 복원 뒤 확인 줄 추가 · 날씨 폴백 "날씨 연결이 안 돼요" 통일. '
    'Gemini 코드 교차검증(gemini-ask · gemini-3.8-flash 503×3 → gemini-3.5-flash-lite) [상]0/[중]0/[하]0 — 수정 불필요. '
    '12라운드 8차 단위 1,900/1,900(1~7차 14,400 제외 잔여 8,037 비례 층화 · 475×4 · 누적 23,441/23,441) · '
    'A10 17라운드 1차 180/180(rls 125·limit 29·rpc 26 · 91+89 · 새 순환 17r 누적 180/1,004). '
    'v23112 단위 7/7 · 화면 10/10 · 라이브 107/107(게스트 204 · quotaHit=true) · '
    '회귀 단위 79종 실패 0 · 화면 77종 76/77(v2375 3건은 기준선 d643c34 동일 실패 환경 이슈) · directions 26/26 · directions:live 17/17 · invite 47/47 · ui 42/0 · qa 49/49 · pages 44/44 · v2334 prod 13/13. '
    '3자 외부 평가: Gemini Pro 이미지 18장 8.5(8.6/8.6/8.5/8.4/8.2/8.5) · GPT-6 Luna 8.3(8.2/8.6/8.2/8.3/7.9/8.3) · Haiku 5.5 7.9(7.6/8.4/8.0/8.2/7.2/7.9) → 3자 평균 8.2(▼0.1 · 목표 8.5까지 −0.3). '
    '배포 main eb6766d(1d4709f + 조정) → Vercel index-By1I3FbL.js · gh-pages index-BCeZRHH6.js, 둘 다 0.8.112 (v23.112)·SW moaplan-v23.112. '
    'auth.users 7계정 유지.'
)

P.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding='utf-8')
print('progress updated: total', d['total'], 'rounds', len(d['rounds']), 'batches', len(d['batches']), 'version', d['version'])

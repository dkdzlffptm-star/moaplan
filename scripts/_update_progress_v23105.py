#!/usr/bin/env python3
"""v23.105 회차(round 62) progress.json 갱신 — 12라운드 1차 단위 1,900(A01~A13 22,437 풀 비례 층화 · 475×4) +
A10 15라운드 6차 104(15라운드 1,004/1,004 완주) + 3자 외부 평가(Gemini Pro 이미지 18장 8.5 · GPT-6 Luna 8.3 · Haiku 5.5 7.5 → 평균 8.1)."""
import json
from pathlib import Path

P = Path('qa-matrix/progress.json')
d = json.loads(P.read_text(encoding='utf-8'))

AT = '2026-12-21T20:30:00.000Z'  # 2026-12-22 05:30 KST
VERSION = '0.8.105 (v23.105)'

r12 = json.loads(Path('qa-results/round12b1-ids.json').read_text(encoding='utf-8'))
per_axis = {k: (v['picked'] if isinstance(v, dict) else v) for k, v in r12['per'].items()}
assert sum(per_axis.values()) == 1900, per_axis
assert r12['pool_total'] == 22437
a10 = json.loads(Path('qa-results/a10-r15b6-ids.json').read_text(encoding='utf-8'))
by_family = a10['per_counts']
assert sum(by_family.values()) == 104 and by_family == {'live.rls': 86, 'live.rpc': 18}, by_family

d['updated_at'] = AT
d['version'] = VERSION

d['axes']['A10']['batches'].append({
    'batch': 'v23.105-a10-r15b6', 'count': 104, 'passed': 104, 'failed': 0, 'at': AT,
    'note': 'A10 실서버 15라운드 6차(완주) — 15r1~5차(900) 제외 잔여 전량 104(live.rls 86·live.rpc 18 · qa-results/a10-r15b6-ids.json · scripts/_pick-round15b6.mjs · 52+52 두 회차 115s·96s · --accounts a10-r15b6-accounts.json --no-cleanup → _a10-cleanup 204×3 + verify:accounts --sweep → 7). **15라운드 1,004/1,004 100% 완주**.',
})

d['batches'].append({
    'batch': 'v23.105-r12b1', 'size': 1900, 'passed': 1900, 'failed': 0,
    'axes': sorted(per_axis.keys()), 'at': AT,
    'note': f'12라운드 1차(단위) — 11라운드 100% 완주 뒤 새 순환. A10 제외 22,437 풀(A01~A09·A11~A13)에서 축별 비례 층화 1,900건(seed 0x12b1 · qa-results/round12b1-ids.json · scripts/_pick-round12b1-unit.mjs), 475×4 --only. per_axis: ' + ', '.join(f'{k} {v}' for k, v in per_axis.items()) + '. 앱 결함 0.',
})
d['batches'].append({
    'batch': 'v23.105-a10-r15b6', 'size': 104, 'passed': 104, 'failed': 0,
    'axes': ['A10'], 'at': AT,
    'note': 'A10 실서버 15라운드 6차(잔여 전량 104 · rls 86·rpc 18 · 52+52). 15라운드 1,004/1,004 완주. _a10-cleanup 204×3 + verify:accounts --sweep → auth.users 7.',
})

d['rounds'].append({
    'round': 62,
    'batch': 'v23.105-r12b1 / a10-r15b6',
    'at': AT,
    'version': VERSION,
    'unit': {
        'executed': 1900, 'passed': 1900, 'failed': 0, 'per_axis': per_axis,
        'selection': '12라운드 1차 — A10 제외 22,437 풀(A01~A09·A11~A13, A13 3,369 포함)에서 축별 비례 층화 1,900건(seed 0x12b1 · qa-results/round12b1-ids.json · scripts/_pick-round12b1-unit.mjs) → 475×4 청크(round12b1-c1~c4.json · qa-results/_round12b1-c1~c4.log · 전부 통과). 누적 23,441/23,441(100%) 유지.',
    },
    'live': {
        'a10': {
            'executed': 104, 'passed': 104, 'failed': 0,
            'byFamily': by_family,
            'files': ['qa-results/a10-r15b6-c1.json', 'qa-results/a10-r15b6-c2.json'],
            'note': 'A10 실서버 15라운드 6차(완주) — 15r1~5차 제외 잔여 전량 104. rls 86·rpc 18. 52+52 두 회차(115s·96s, accounts a10-r15b6-accounts.json · --no-cleanup → _a10-cleanup 204×3 + verify:accounts --sweep). 15라운드 1,004/1,004 100% 완주.',
        },
    },
    'guests': 'auth.users 7계정 유지 — 회차 시작 7 · A10 15r6 게스트 3 생성→10? (로그 9→12·누적 12) · _a10-cleanup 204×3 → 9 · verify:accounts --sweep(익명 잔존 2: 재로그인 C′ 게스트4392·게스트9792) → 7 · v23105 라이브 98/98(게스트 1 생성→204) → 7 · directions:live 17/17(204) → 7 · verify:invite 47/47(204) → 7 · 최종 verify:accounts 7.',
    'ux': 'v23.105 — v23.104 3자 평가 후보 반영(무료 범위): ① 360px 하단 여백 — HomeScreen main pb 150→190px(+40, 스크롤 끝에서 마지막 줄이 FAB 위 70px) · ProModal 고정 CTA mt-4 pt-2.5 pb-4(약관 마지막 줄 위 23px 여유) ② 중복 문구 다이어트 — 06b 로그인 직후 마이의 파란 한 줄(me-login-restore-hint) 제거(3단계 체크리스트에 흡수) · home.purpose "장소 투표 · 지도 · N빵 정산을 일정 한곳에" ③ 타임라인 출처 줄 1줄 축약 "OSM 기반 · 평점·영업시간 없음 · 직선거리 추정"(item-data-source truncate 12px + title · place-data-source 12px) ④ GuestSaveSheet guest-sheet-login-note 문장 정리("로그인해도 이 일정은 계정으로 넘어가지 않아요 — 기존 일정은 백업 파일로 옮길 수 있어요 · 카카오 로그인은 새 계정으로 시작돼요") ⑤ 정상 상태 장면 — Open-Meteo HTTP 200 정상이라 11b-weather-normal(390·360) 대표 세트 추가, 구글맵 데모 키는 한도 소진 지속으로 OSM 폴백 정직 기록. 교차검증(gemini-ask · diff 8파일 +33/−29) [상]0/[중]0/[하]1(스타일 · 반영 안 함).',
    'evals': {
        'gemini': 8.5,
        'gemini_model': 'Google AI Pro 계정 · 브라우저 gemini.google.com · 헬륨 모드 · 이미지 18장(고정 10 + 보조 5 + 360×800 3) — 10장 8.4 → 18장 최종 8.5 (대화 e6311fdeb92cecfb · 8.5/8.7/8.5/8.4/8.5/8.5).',
        'gemini_first': 8.4,
        'gpt6luna': 8.3,
        'claude': 7.5,
        'avg': 8.1,
        'prev_avg': 8.2,
        'note': '3자 전원 실시 — Gemini Pro 이미지 18장 최종 8.5(8.5/8.7/8.5/8.4/8.5/8.5 · 0.0 · 목표 8.5 유지). Duck.ai GPT-6 Luna 텍스트 8.3(8.3/8.6/8.2/8.4/7.8/8.3 · 0.0). Duck.ai Claude Haiku 5.5 텍스트 7.5(7.5/8.0/7.5/8.0/6.5/7.5 · ▼0.3 — 이미지 미첨부 보수적). 3자 평균 8.1(▼0.1 · 목표 8.5까지 −0.4). 후보 5건: ①②③⑤ 통과 · ④ 부분 통과(05-guest-save-sheet 로그인 아코디언 접힘 캡처). Gemini 새 지적: 페이월·게스트 시트 문구 과밀("지금 무료 · 실결제 없음" 4회 반복) · 공유 시트 상단 설명 축약 · 게스트 시트 로그인 아코디언 펼친 컷. 다음 회차 후보.',
    },
})

d['note_v23105'] = (
    'v23.105 (0.8.105) — v23.104 평가 후보 무료 범위 UX + 교차검증 반영: 360px 하단 여백(HomeScreen pb 190px · ProModal CTA mt-4/pt-2.5/pb-4) · 중복 문구 다이어트(06b 파란 한 줄 제거 · home.purpose "장소 투표 · 지도 · N빵 정산을 일정 한곳에") · 타임라인 출처 줄 1줄 축약("OSM 기반 · 평점·영업시간 없음 · 직선거리 추정") · 게스트 로그인 직전 안내 문장 정리 · 정상 날씨 장면(11b-weather-normal 390·360) 추가. '
    '교차검증(gemini-ask · diff 8파일 +33/−29) [상]0/[중]0/[하]1(스타일 · 반영 안 함). '
    '12라운드 1차 단위 1,900/1,900(22,437 풀 비례 층화 · 475×4 · 누적 23,441/23,441) · A10 15라운드 6차 104/104(15라운드 1,004/1,004 완주). '
    'v23105 단위 6/6 · 화면 11/11 · 라이브 98/98(게스트 204 · DB 7) · 회귀 단위 72종 실패 0 · 화면 70/70 · v2334 13/13 · directions 26/26 · directions:live 17/17 · invite 47/47 · ui 42/0 · qa 49/49 · pages 44/44. '
    '3자 외부 평가: Gemini Pro 이미지 18장 최종 8.5(8.5/8.7/8.5/8.4/8.5/8.5) · GPT-6 Luna 8.3(8.3/8.6/8.2/8.4/7.8/8.3) · Haiku 5.5 7.5(7.5/8.0/7.5/8.0/6.5/7.5) → 3자 평균 8.1(▼0.1 · 목표 8.5까지 −0.4 · Gemini 목표 8.5 유지). '
    '배포 main 4e0fa1b → Vercel index-DQtF9zph.js · gh-pages index-BRXUQvv_.js, 둘 다 0.8.105 (v23.105)·SW moaplan-v23.105.'
)

P.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding='utf-8')
print('progress updated: total', d['total'], 'rounds', len(d['rounds']), 'batches', len(d['batches']), 'version', d['version'])

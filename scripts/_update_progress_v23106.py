#!/usr/bin/env python3
"""v23.106 회차(round 63) progress.json 갱신 — 12라운드 2차 단위 1,900(12r1 제외 잔여 20,537 비례 층화 · 475×4) +
A10 16라운드 1차 180(새 순환 · rls 116·rpc 24·limit 40) + 3자 외부 평가(Gemini Pro 이미지 17장 8.4 · GPT-6 Luna 8.2 · Haiku 5.5 8.0 → 평균 8.2)."""
import json
from pathlib import Path

P = Path('qa-matrix/progress.json')
d = json.loads(P.read_text(encoding='utf-8'))

AT = '2026-12-22T03:50:00.000Z'  # 2026-12-22 12:50 KST
VERSION = '0.8.106 (v23.106)'

r12 = json.loads(Path('qa-results/round12b2-ids.json').read_text(encoding='utf-8'))
per_axis = {k: (v['picked'] if isinstance(v, dict) else v) for k, v in r12['per'].items()}
assert sum(per_axis.values()) == 1900, per_axis
assert r12['pool_total'] == 20537, r12['pool_total']
a10 = json.loads(Path('qa-results/a10-r16b1-ids.json').read_text(encoding='utf-8'))
by_family = a10['per_counts']
assert sum(by_family.values()) == 180 and by_family == {'live.rls': 116, 'live.rpc': 24, 'live.limit': 40}, by_family

d['updated_at'] = AT
d['version'] = VERSION

d['axes']['A10']['batches'].append({
    'batch': 'v23.106-a10-r16b1', 'count': 180, 'passed': 180, 'failed': 0, 'at': AT,
    'note': 'A10 실서버 16라운드 1차(새 순환) — 1,004 풀에서 층화 180(live.rls 116·live.rpc 24·live.limit 40 · seed 0x16b1 · qa-results/a10-r16b1-ids.json · scripts/_pick-round16b1.mjs · 90+90 두 회차 175s·145s · --accounts a10-r16b1-accounts.json --no-cleanup → _a10-cleanup 204×3 + verify:accounts --sweep → 7). 16라운드 누적 180/1,004.',
})

d['batches'].append({
    'batch': 'v23.106-r12b2', 'size': 1900, 'passed': 1900, 'failed': 0,
    'axes': sorted(per_axis.keys()), 'at': AT,
    'note': '12라운드 2차(단위) — 12라운드 1차 v23.105-r12b1 1,900 제외 잔여 20,537(A01~A09·A11~A13)에서 축별 비례 층화 1,900건(seed 0x12b2 · qa-results/round12b2-ids.json · scripts/_pick-round12b2-unit.mjs · 1차 겹침 0), 475×4 --only. per_axis: ' + ', '.join(f'{k} {v}' for k, v in per_axis.items()) + '. 앱 결함 0.',
})
d['batches'].append({
    'batch': 'v23.106-a10-r16b1', 'size': 180, 'passed': 180, 'failed': 0,
    'axes': ['A10'], 'at': AT,
    'note': 'A10 실서버 16라운드 1차(새 순환 180 · rls 116·rpc 24·limit 40 · 90+90). 16라운드 누적 180/1,004. _a10-cleanup 204×3 + verify:accounts --sweep → auth.users 7.',
})

d['rounds'].append({
    'round': 63,
    'batch': 'v23.106-r12b2 / a10-r16b1',
    'at': AT,
    'version': VERSION,
    'unit': {
        'executed': 1900, 'passed': 1900, 'failed': 0, 'per_axis': per_axis,
        'selection': '12라운드 2차 — 12라운드 1차(v23.105-r12b1 1,900) 제외 잔여 20,537 풀(A01~A09·A11~A13)에서 축별 비례 층화 1,900건(seed 0x12b2 · qa-results/round12b2-ids.json · scripts/_pick-round12b2-unit.mjs · 1차 겹침 0) → 475×4 청크(round12b2-c1~c4.json · qa-results/_round12b2-c1~c4.log · 전부 통과). 누적 23,441/23,441(100%) 유지.',
    },
    'live': {
        'a10': {
            'executed': 180, 'passed': 180, 'failed': 0,
            'byFamily': by_family,
            'files': ['qa-results/a10-r16b1-c1.json', 'qa-results/a10-r16b1-c2.json'],
            'note': 'A10 실서버 16라운드 1차(새 순환) — 1,004 풀 층화 180(rls 116·rpc 24·limit 40 · seed 0x16b1). 90+90 두 회차(175s·145s, accounts a10-r16b1-accounts.json · --no-cleanup → _a10-cleanup 204×3 + verify:accounts --sweep). 16라운드 누적 180/1,004.',
        },
    },
    'guests': 'auth.users 7계정 유지 — 회차 시작 7 · A10 16r1 게스트 3 생성+재로그인 2 → _a10-cleanup 204×3 → verify:accounts --sweep(익명 잔존 1 Guest5093) → 7 · v23106 라이브 100/100(각 시도 게스트 1 생성→204 ×4) → 7 · 날씨 프로브 2회(게스트 1→204) → 7 · v2334 13/13 · verify:ui 42/0 · verify:qa 49/49 · verify:pages 44/44 → 최종 verify:accounts 7.',
    'ux': 'v23.106 — v23.105 3자 평가 후보 반영(무료 범위): ① 페이월 무료 문구 다이어트(4곳→2곳) — 가격 박스 "지금 무료" + CTA 칩 "지금 무료 · 실결제 없음"만, 기준 줄 "지금은 베타 기간 · 이 기기 1대에서 30일 체험", CTA "결제 없이 30일 체험 켜기" ② 게스트 저장 시트 상단 설명 60→47자(−21.7%) "이 휴대폰의 임시 게스트 계정에만 저장돼요 — 기록을 지우거나 기기를 바꾸면 사라져요" + 로그인 아코디언 펼친 컷(05i-guest-sheet-login-open) 추가 ③ 공유 시트 상단 설명 1줄 — 부제 "링크를 아는 사람은 일정을 보고 좋아요를 남겨요." · 링크 패널 "링크로 바로 보고, 함께 장소를 추가하려면 닉네임으로 참여해요."(Gemini [하] 반영) ④ 구계약 갱신(버전 리터럴 93파일 · 페이월 문구 · 게스트 요약 · 공유 부제). 교차검증(gemini-ask · diff 11파일 +28/−18) [상]0/[중]0/[하]1(반영).',
    'evals': {
        'gemini': 8.4,
        'gemini_model': 'Google AI Pro 계정 · 브라우저 gemini.google.com · 헬륨 모드 · 이미지 17장(고정 10 + 보조 5 + 360×800 2) — 10장 8.3 → 17장 최종 8.4 (대화 81ec860891a1ed2a · 8.5/8.7/8.4/8.3/8.1/8.4).',
        'gemini_first': 8.3,
        'gpt6luna': 8.2,
        'claude': 8.0,
        'avg': 8.2,
        'prev_avg': 8.1,
        'note': '3자 전원 실시 — Gemini Pro 이미지 17장 최종 8.4(8.5/8.7/8.4/8.3/8.1/8.4 · ▼0.1 · 10장 8.3 → 17장 8.4). Duck.ai GPT-6 Luna 텍스트 8.2(8.3/8.6/8.0/8.4/7.8/8.2 · ▼0.1). Duck.ai Claude Haiku 5.5 텍스트 8.0(7.6/8.3/8.0/8.4/7.4/8.0 · ▲0.5). 3자 평균 8.2(▲0.1 · 목표 8.5까지 −0.3). 후보 3건 모두 통과(①②③ 완료). Gemini 새 후보: 05c-sample-report 하단 무료 반복 정리 · 모달 backdrop 딤 대비 · 00-home-360 오사카 카드 배지 줄바꿈. 외부 API: 구글맵 데모 키 한도 소진 지속(OSM 폴백) · Open-Meteo 200 정상(현지 11°로 추천 묶음 0 → 날씨 카드 숨김 정상).',
    },
})

d['note_v23106'] = (
    'v23.106 (0.8.106) — v23.105 평가 후보 무료 범위 UX + 교차검증 반영: 페이월 무료 문구 다이어트(4곳→2곳 · "지금 무료" 가격 박스 + "지금 무료 · 실결제 없음" 칩 · 기준 줄 "지금은 베타 기간 · 이 기기 1대에서 30일 체험" · CTA "결제 없이 30일 체험 켜기") · '
    '게스트 저장 시트 상단 설명 60→47자(−21.7%) + 로그인 아코디언 펼친 컷(05i-guest-sheet-login-open) · '
    '공유 시트 상단 설명 1줄(부제 "링크를 아는 사람은 일정을 보고 좋아요를 남겨요." · 링크 패널 "링크로 바로 보고, 함께 장소를 추가하려면 닉네임으로 참여해요."). '
    '교차검증(gemini-ask · diff 11파일 +28/−18) [상]0/[중]0/[하]1(문장 인과 — 반영). '
    '12라운드 2차 단위 1,900/1,900(12r1 제외 잔여 20,537 비례 층화 · 475×4 · 누적 23,441/23,441) · A10 16라운드 1차 180/180(새 순환 · rls 116·rpc 24·limit 40 · 누적 180/1,004). '
    'v23106 단위 5/5 · 화면 11/11 · 라이브 100/100(게스트 204 · DB 7) · 회귀 단위 73종 실패 0 · 화면 71/71 · v2334 13/13 · directions 26/26 · directions:live 17/17 · invite 47/47 · ui 42/0 · qa 49/49 · pages 44/44. '
    '3자 외부 평가: Gemini Pro 이미지 17장 8.4(8.5/8.7/8.4/8.3/8.1/8.4) · GPT-6 Luna 8.2(8.3/8.6/8.0/8.4/7.8/8.2) · Haiku 5.5 8.0(7.6/8.3/8.0/8.4/7.4/8.0) → 3자 평균 8.2(▲0.1 · 목표 8.5까지 −0.3). '
    '배포 main 157ce20 → Vercel index-BOx6ruRn.js · gh-pages index-CgLmalRC.js, 둘 다 0.8.106 (v23.106)·SW moaplan-v23.106.'
)

P.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding='utf-8')
print('progress updated: total', d['total'], 'rounds', len(d['rounds']), 'batches', len(d['batches']), 'version', d['version'])

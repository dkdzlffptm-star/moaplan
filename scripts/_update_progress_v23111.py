#!/usr/bin/env python3
"""v23.111 회차(round 68) progress.json 갱신 — 12라운드 7차 단위 1,900(1~6차 제외 잔여 9,937 비례 층화 · 475×4) +
A10 16라운드 6차 104(rls 86·rpc 18 · 16라운드 1,004/1,004 완주) + 교차검증 반영 + 3자 외부 평가(Gemini Pro 이미지 18장 8.5 · GPT-6 Luna 8.2 · Haiku 5.5 8.1 → 평균 8.3)."""
import json
from pathlib import Path

P = Path('qa-matrix/progress.json')
d = json.loads(P.read_text(encoding='utf-8'))

AT = '2026-12-23T00:20:00.000Z'  # 2026-12-23 09:20 KST
VERSION = '0.8.111 (v23.111)'

r12 = json.loads(Path('qa-results/round12b7-ids.json').read_text(encoding='utf-8'))
per_axis = {k: (v['picked'] if isinstance(v, dict) else v) for k, v in r12['per'].items()}
assert sum(per_axis.values()) == 1900, per_axis
assert r12['pool_total'] == 9937, r12['pool_total']
a10 = json.loads(Path('qa-results/a10-r16b6-ids.json').read_text(encoding='utf-8'))
by_family = a10['per_counts']
assert sum(by_family.values()) == 104 and by_family == {'live.rls': 86, 'live.rpc': 18}, by_family

d['updated_at'] = AT
d['version'] = VERSION

d['axes']['A10']['batches'].append({
    'batch': 'v23.111-a10-r16b6', 'count': 104, 'passed': 104, 'failed': 0, 'at': AT,
    'note': 'A10 실서버 16라운드 6차(완주) — 16라운드 1~5차(합 900) 제외 잔여 전량 104(live.rls 86·live.rpc 18 · seed 0x16b6 · qa-results/a10-r16b6-ids.json · 1~5차 겹침 0 · 52+52 두 회차 132s·99s · --accounts a10-r16b6-accounts.json --no-cleanup → _a10-cleanup 204×3 + verify:accounts --sweep → 7). 16라운드 누적 1,004/1,004(100% 완주).',
})

d['batches'].append({
    'batch': 'v23.111-r12b7', 'size': 1900, 'passed': 1900, 'failed': 0,
    'axes': sorted(per_axis.keys()), 'at': AT,
    'note': '12라운드 7차(단위) — 12라운드 1~6차(r12b1~r12b6 합 12,500) 제외 잔여 9,937(A01~A09·A11~A13)에서 축별 비례 층화 1,900건(seed 0x12b7 · qa-results/round12b7-ids.json · scripts/_pick-round12b7-unit.mjs · 1~6차 겹침 0), 475×4 --only 순차. per_axis: ' + ', '.join(f'{k} {v}' for k, v in per_axis.items()) + '. 앱 결함 0.',
})
d['batches'].append({
    'batch': 'v23.111-a10-r16b6', 'size': 104, 'passed': 104, 'failed': 0,
    'axes': ['A10'], 'at': AT,
    'note': 'A10 실서버 16라운드 6차(104 · rls 86·rpc 18 · 52+52). 16라운드 1,004/1,004 완주. _a10-cleanup 204×3 + verify:accounts --sweep → auth.users 7.',
})

d['rounds'].append({
    'round': 68,
    'batch': 'v23.111-r12b7 / a10-r16b6',
    'at': AT,
    'version': VERSION,
    'unit': {
        'executed': 1900, 'passed': 1900, 'failed': 0, 'per_axis': per_axis,
        'selection': '12라운드 7차 — 12라운드 1~6차(r12b1~r12b6 합 12,500) 제외 잔여 9,937 풀(A01~A09·A11~A13)에서 축별 비례 층화 1,900건(seed 0x12b7 · qa-results/round12b7-ids.json · scripts/_pick-round12b7-unit.mjs · 1~6차 겹침 0) → 475×4 청크(round12b7-c1~c4.json · qa-results/_round12b7-c1~c4.log · 전부 통과 · 순차 실행). 누적 23,441/23,441(100%) 유지.',
    },
    'live': {
        'a10': {
            'executed': 104, 'passed': 104, 'failed': 0,
            'byFamily': by_family,
            'files': ['qa-results/a10-r16b6-c1.json', 'qa-results/a10-r16b6-c2.json'],
            'note': 'A10 실서버 16라운드 6차(완주) — 16r1~5(합 900) 제외 잔여 전량 104(rls 86·rpc 18 · seed 0x16b6). 52+52 두 회차(132s·99s, accounts a10-r16b6-accounts.json · --no-cleanup → _a10-cleanup 204×3 + verify:accounts --sweep). 16라운드 누적 1,004/1,004 완주.',
        },
    },
    'guests': 'auth.users 7계정 유지 — 회차 시작 7 · A10 16r6 게스트 3 생성·재로그인 → _a10-cleanup 204×3 + verify:accounts --sweep → 7 · directions:live 17/17(게스트 1 → 204) → 7 · verify:invite 47/47 → 7 · v23111 라이브 106/106(게스트 1 → delete_my_account 204) → 7 · 최종 verify:accounts 7.',
    'ux': 'v23.111 — v23.110 3자 평가 후보 4건 반영(무료 범위, 구글맵 데모 키 한도·유료/보류 항목 미접촉) + 교차검증 [중]2 반영: ① 00-home-360 기본 뷰포트 FAB 겹침 해소 — 하단 두 버튼 줄에 max-[380px]:flex-col items-start pr-[112px](360 실측 버튼 16~124/16~232 · FAB 246~344 · 겹침 0px · 390+ 기존 가운데 한 줄) ② 03-map-basic 하단 폴백 상자 이중 고지 해소 — 보이는 \"기본 지도로 보는 중\" 제거(sr-only · map-route-fallback-why 유지 · role=status 는 힌트 한 곳만 → 이중 낭독 제거) · \"지도 안내 ▾\"+\"지도 · OSM\" 가운데 한 줄(28px) · 탭 직하단 힌트 12→13px(360 ko 205/205 · en 축약 \"Google Maps not loading — basic map\") ③ 페이월 초록·호박 띠 톤 다운 — 초록 띠 \"지금은 베타 기간 · 이 기기에서만 체험\"(#3A7B64/#F4F9F6 · bold · 4.70:1) 호박 띠 #8A6A24/#FDFAF3·semibold(4.83:1) · 경계 #F3E6CE ④ 게스트 백업 안내 행동 동사 통일 — 복원 안내 시트 본문/노트·홈 게스트 가져오기 카드 문구를 \"옮겨요 — …누르면 …불러와요\" 체계로(자동 이관 약속 0 · 1/2→2/2 토큰·경로 유지). 교차검증(gemini-ask · 3.8-flash 154.6s) [상]0/[중]2(role=status 이중 낭독 제거 · 영문 힌트 말줄임 → 반영)/[하]2(구분자 공백 복원 반영 · sr-only title 유지).',
    'evals': {
        'gemini': 8.5,
        'gemini_model': 'Google AI Pro 계정 · 브라우저 gemini.google.com · 헬륨 모드 · 이미지 18장(고정 10 + 보조 5 + 360×800 3) — 10장 8.4 → 18장 최종 8.5 (대화 8d2e7dd018b01ff2 · 8.5/8.6/8.3/8.4/8.5/8.5).',
        'gemini_first': 8.4,
        'gpt6luna': 8.2,
        'claude': 8.1,
        'avg': 8.3,
        'prev_avg': 8.2,
        'note': '3자 전원 실시 — Gemini Pro 이미지 18장 최종 8.5(8.5/8.6/8.3/8.4/8.5/8.5 · ▲0.1). Duck.ai GPT-6 Luna 텍스트 8.2(8.2/8.5/8.2/8.1/7.8/8.2 · ─0.0). Duck.ai Claude Haiku 5.5 텍스트 8.1(7.8/8.4/8.3/8.2/7.6/8.1 · ▲0.1). 3자 평균 8.3(▲0.1 · 목표 8.5까지 −0.2). 후보 4건 판정(전원 해소 확인): ① 360 FAB 겹침 해소 ② 지도 하단 이중 고지 해소 ③ 페이월 띠 톤 다운 ④ 게스트 백업 안내 통일. 신규 후보: 05b 아코디언 불릿화 · 00-home 예시 카드 협업 수치 · 00-home-360 하단 버튼 여백 · 지도 폴백 힌트 담백하게. 외부 API: 구글맵 데모 키 일일 한도 소진 지속(캡처 OSM 폴백) · Open-Meteo 200 정상.',
    },
})

d['note_v231111'] = (
    'v23.111 (0.8.111) — v23.110 평가 후보 무료 범위 UX 4건 + 교차검증 반영: '
    '① 00-home-360 기본 뷰포트 FAB 겹침 해소(380px 이하 두 버튼 왼쪽 세로 배치 · pr 112px · 겹침 0px) · '
    '② 03-map-basic 하단 폴백 상자 이중 고지 해소(보이는 \"기본 지도로 보는 중\" 제거 → sr-only · \"지도 안내 ▾\"+\"지도 · OSM\" 가운데 한 줄 28px · 힌트 13px · en 축약) · '
    '③ 페이월 초록·호박 띠 톤 다운(\"이 기기에서만 체험\" · 4.70:1/4.83:1 · bold/semibold) · '
    '④ 게스트 백업 안내 행동 동사 통일(옮겨요 → 누르면 불러와요 · 자동 이관 약속 0). '
    '교차검증(gemini-ask · gemini-3.8-flash) [상]0/[중]2/[하]2 → 중 2건 반영(sr-only 고지 role=status 제거로 이중 낭독 방지 · 영문 힌트 \"Google Maps not loading — basic map\") + 구분자 공백 복원. '
    '12라운드 7차 단위 1,900/1,900(1~6차 12,500 제외 잔여 9,937 비례 층화 · 475×4 · 누적 23,441/23,441) · '
    'A10 16라운드 6차 104/104(rls 86·rpc 18 · 52+52 · 누적 1,004/1,004 완주). '
    'v23111 단위 6/6 · 화면 11/11 · 라이브 106/106(게스트 204 · quotaHit=true) · '
    '회귀 단위 78종 실패 0 · 화면 76종 76/76 · directions 26/26 · directions:live 17/17 · invite 47/47 · ui 42/0 · qa 49/49 · pages 44/44 · v2334 prod 13/13. '
    '3자 외부 평가: Gemini Pro 이미지 18장 8.5(8.5/8.6/8.3/8.4/8.5/8.5) · GPT-6 Luna 8.2(8.2/8.5/8.2/8.1/7.8/8.2) · Haiku 5.5 8.1(7.8/8.4/8.3/8.2/7.6/8.1) → 3자 평균 8.3(▲0.1 · 목표 8.5까지 −0.2). '
    '배포 main d643c34 → Vercel index-43G4X_5-.js · gh-pages index-C-f_nwk0.js, 둘 다 0.8.111 (v23.111)·SW moaplan-v23.111. '
    'auth.users 7계정 유지.'
)

P.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding='utf-8')
print('progress updated: total', d['total'], 'rounds', len(d['rounds']), 'batches', len(d['batches']), 'version', d['version'])

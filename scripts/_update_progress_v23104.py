#!/usr/bin/env python3
"""v23.104 회차(round 61) progress.json 갱신 — 신설 11라운드 A13 3,369(첫 배치 전량 통과) + A10 15라운드 5차 180(15라운드 900/1,004 · 잔여 104) + 3자 외부 평가(Gemini Pro 이미지 27장 8.5 · GPT-6 Luna 8.3 · Haiku 5.5 7.8 → 평균 8.2)."""
import json
from pathlib import Path

P = Path('qa-matrix/progress.json')
d = json.loads(P.read_text(encoding='utf-8'))

AT = '2026-12-21T18:05:00.000Z'  # 2026-12-22 03:05 KST
VERSION = '0.8.104 (v23.104)'

r11 = json.loads(Path('qa-results/round11-ids.json').read_text(encoding='utf-8'))
per_family = {k: (v['picked'] if isinstance(v, dict) else v) for k, v in r11['per'].items()}
assert sum(per_family.values()) == 3369, per_family
assert r11['pool_total'] == 3369
a10 = json.loads(Path('qa-results/a10-r15b5-ids.json').read_text(encoding='utf-8'))
by_family = a10['per_counts']
assert sum(by_family.values()) == 180 and by_family == {'live.rls': 150, 'live.rpc': 30}, by_family

d['updated_at'] = AT
d['version'] = VERSION
d['total'] = d['total'] + 3369
d['completed'] = d['completed'] + 3369
d['passed'] = d['passed'] + 3369

# ── 새 축 A13 (11라운드 — 최근 기능·신규 엣지) ──────────────────────────────
d['axes']['A13'] = {
    'name': '11라운드 — v23.94~v23.104 최신 기능·신규 엣지',
    'slug': 'round11-recent-edge',
    'total': 3369, 'completed': 3369, 'passed': 3369, 'failed_fixed': 0, 'next_offset': 3369,
    'batches': [
        {'batch': 'v23.104-r11b1', 'count': 3369, 'passed': 3369, 'failed': 0, 'at': AT,
         'note': '11라운드 1차 — 신설 풀 전량(axes/A13-recent-edge.jsonl · 3,369건 · qa-matrix/axes/A13 생성 스크립트 scripts/_gen-round11-pool.mjs · 843+843+843+840 네 청크 --only).'},
    ],
    'families': sorted(per_family.keys()),
}
d['axes']['A10']['batches'].append({
    'batch': 'v23.104-a10-r15b5', 'count': 180, 'passed': 180, 'failed': 0, 'at': AT,
    'note': 'A10 실서버 15라운드 5차 — 15r1~4차(720) 제외 잔여 284에서 층화(rls 150·rpc 30 · qa-results/a10-r15b5-ids.json · scripts/_pick-round15b5.mjs · 90+90 두 회차 182s·142s · --accounts a10-r15b5-accounts.json --no-cleanup → _a10-cleanup 204×3 · 15라운드 누적 900/1,004 · 잔여 104). 전부 통과 · 보호 7계정 유지.',
})

d['batches'].append({
    'batch': 'v23.104-r11b1', 'size': 3369, 'passed': 3369, 'failed': 0,
    'axes': sorted(per_family.keys()), 'at': AT,
    'note': f'11라운드 1차 신설 풀 전량 3,369건 — v23.94~v23.104 로직(LAYOUT 상수·날씨 캐시/동시요청/실패30초·lastGood 7일 TTL·미래시각 5분 가드·첫 일정 guestNudge·상단 띠 우선순위·카톡 요약 110자·랜드마크 칩 후속·구간 4km/h 추정·게스트 로그인 전환 안내·카테고리 OSM 등)을 겨냥한 신규 케이스. 4청크(843×3+840) --only 전부 통과(0 실패). family: ' + ', '.join(f'{k} {v}' for k, v in per_family.items()),
})
d['batches'].append({
    'batch': 'v23.104-a10-r15b5', 'size': 180, 'passed': 180, 'failed': 0,
    'axes': ['A10'], 'at': AT,
    'note': 'A10 실서버 15라운드 5차 — 잔여 284에서 층화(rls 150·rpc 30 · 90+90). 15라운드 누적 900/1,004 · 잔여 104. _a10-cleanup 204×3 → auth.users 7.',
})

d['rounds'].append({
    'round': 61,
    'batch': 'v23.104-r11b1 / a10-r15b5',
    'at': AT,
    'version': VERSION,
    'unit': {
        'executed': 3369, 'passed': 3369, 'failed': 0, 'per_axis': per_family,
        'selection': '신설 11라운드 풀 qa-matrix/axes/A13-recent-edge.jsonl — 3,369건(16 family · scripts/_gen-round11-pool.mjs · qa-results/round11-ids.json) → 843×3+840 네 청크(round11-c1~c4.json · qa-results/_round11-c1~c4.log · 전부 통과). 기존 10라운드 19,068 풀은 소진 상태 유지.',
    },
    'live': {
        'a10': {
            'executed': 180, 'passed': 180, 'failed': 0,
            'byFamily': by_family,
            'files': ['qa-results/a10-r15b5-c1.json', 'qa-results/a10-r15b5-c2.json'],
            'note': 'A10 실서버 15라운드 5차 — 15r1~4차 제외 잔여 464→284. rls 150·rpc 30. 90+90 두 회차(182s·142s, accounts a10-r15b5-accounts.json · --no-cleanup → _a10-cleanup 204×3). 15라운드 누적 900/1,004(잔여 104).',
        },
    },
    'guests': 'auth.users 7계정 유지 — 회차 시작 7 · A10 15r5차 게스트 3 생성→10 · _a10-cleanup 204×3 → 7 · v23104 라이브 94/94(게스트 1 생성→204) → 7 · directions:live 17/17(204) → 7 · verify:invite 47/47(204) → 7 · 최종 verify:accounts 7.',
    'ux': 'v23.104 — v23.103 3자 평가 후보 반영(무료 범위): ① 05 페이월 — CTA 를 "결제 없이 30일 무료 체험 켜기"(영문 Start 30-day free trial — no payment)로, 상단 회색 무료 한도 상자를 걷고 "패스에서 열려요" 격자 안으로 통합("무료 한도는 지금 쓰는 기기에서 세요 · 항목별 무료 한도는 아래 표에 모았어요."), 기준 줄을 지금(초록 #F1F8F3 띠 pro-status-now-row)/출시 후(호박 #FFFBF2 띠 pro-status-launch-row) 두 띠로 분리(기준 줄 h=38≤56) ② 14 날씨 재시도 실패 인라인 "잠시 뒤 다시 시도해 주세요." 한 줄(상단 토스트와 역할 분리) ③ 00-home 헤더 다이어트 — 날짜+일정 수 한 줄(home-date-row·home-stats, 144/144 말줄임 0), pt-3→pt-2(home-head), purpose mt-0, 필터 바 mt-2 py-1.5, light 띠 py-0.5, 저장 칩은 plans 0 일 때만 제목 아래 오른쪽 ④ 06b 로그인 직후 마이 백업·복원 카드 안 3단계 체크리스트(me-login-restore-steps ol · ② 로그인 done ✓) + 기존 한 줄 유지 ⑤ 타임라인 좌표 장소 카드(item-data-source 12px)와 PlaceSheet(place-data-source 12px)에 데이터 출처 한 줄(해외 "장소 정보 · OpenStreetMap 기반 · 평점·영업시간 없음 · 직선거리 추정" / 국내 "이름·좌표만 저장") ⑥ 평가 자료에 360×800 대표 컷 2장 추가. 교차검증(Gemini Pro · diff 9파일 +155/−67) [상]0(오탐 2)/[중]0(실측 무결 3)/[하]3.',
    'evals': {
        'gemini': 8.5,
        'gemini_model': 'Google AI Pro 계정 · 브라우저 gemini.google.com · 헬륨 모드 · 이미지 27장(고정 10 + 보조 10 + 마지막 7 · 390×844 24 + 360×800 2 + 1) — 10장 8.4 → 20장 8.4 → 27장 최종 8.5 (대화 19934c669465039c · 8.5/8.7/8.3/8.6/8.3/8.5).',
        'gemini_first': 8.4,
        'gpt6luna': 8.3,
        'claude': 7.8,
        'avg': 8.2,
        'prev_avg': 8.2,
        'note': '3자 전원 실시 — Gemini Pro 이미지 27장 최종 8.5(8.5/8.7/8.3/8.6/8.3/8.5 · 0.0 · 목표 8.5 유지). Duck.ai GPT-6 Luna 텍스트 8.3(8.3/8.7/8.2/8.4/7.9/8.3 · 0.0). Duck.ai Claude Haiku 5.5 텍스트 7.8(7.6/7.9/8.0/8.4/7.0/7.8 · 0.0). 3자 평균 8.2(0.0 · 목표 8.5까지 −0.3 · 텍스트 2곳이 이미지 미첨부로 보수적). 6건 후보 전부 해소 확인(Gemini 27장: ①~⑥ 확인 완료). 새 지적(Gemini 360px): 00-home-360 하단 "+ 새 일정" 플로팅이 "홈 화면에 추가" 버튼을 가림 · 05b-paywall-example-360 아코디언 펼침 시 하단 여백 압박 · 06b 체크리스트 아래 파란 한 줄 중복 · 타임라인 출처 줄이 390px 에서 2줄 · 00-home 부제 단어 중복("링크로 함께 짜고 … 여행·모임 일정"). 다음 후보.',
    },
})

d['note_v23104'] = (
    'v23.104 (0.8.104) — v23.103 평가 후보 무료 범위 UX + 교차검증 반영: 페이월 CTA "결제 없이 30일 무료 체험 켜기"·무료 한도 기준 줄을 "패스에서 열려요" 격자 안으로 통합·지금(초록)/출시 후(호박) 두 띠 분리 · 14 날씨 재시도 인라인 "잠시 뒤 다시 시도해 주세요." 한 줄 · 00-home 헤더 다이어트(날짜+일정 수 한 줄) · 로그인 직후 3단계 체크리스트 · 장소 카드/상세 데이터 출처 한 줄. '
    '교차검증(Gemini Pro · diff 9파일 +155/−67) [상]0(오탐 2)/[중]0(실측 무결 3)/[하]3 → 코드 수정 없음. '
    '신설 11라운드 풀 A13 3,369/3,369(16 family · 843×4 청크 · 누적 23,441/23,441) · A10 15라운드 5차 180/180(90×2 · rls 150·rpc 30 · 15라운드 900/1,004 · 잔여 104). '
    'v23104 단위 7/7 · 화면 11/11 · 라이브 94/94(360×800 대표 컷 2장 포함 · 게스트 204 · DB 7) · 회귀 단위 71종(66+v23100~104) 실패 0 · 화면 69/69(구 68+v23104) · v2334 13/13 · directions 26/26 · directions:live 17/17 · invite 47/47 · ui 42/0 · qa 49/49 · pages 44/44. '
    '3자 외부 평가: Gemini Pro 이미지 27장 최종 8.5(8.5/8.7/8.3/8.6/8.3/8.5) · GPT-6 Luna 8.3(8.3/8.7/8.2/8.4/7.9/8.3) · Haiku 5.5 7.8(7.6/7.9/8.0/8.4/7.0/7.8) → 3자 평균 8.2(0.0 · 목표 8.5까지 −0.3 · Gemini 목표 8.5 유지). '
    '배포 main d2a7645 → Vercel index-DBfnflyO.js · gh-pages index-JR63vAh9.js, 둘 다 0.8.104 (v23.104)·SW moaplan-v23.104.'
)

P.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding='utf-8')
print('progress updated: total', d['total'], 'rounds', len(d['rounds']), 'batches', len(d['batches']), 'version', d['version'])

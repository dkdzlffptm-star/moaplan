#!/usr/bin/env python3
"""v23.109 회차(round 66) progress.json 갱신 — 12라운드 5차 단위 3,000(12r1~4 제외 잔여 14,837 비례 층화 · 750×4) +
A10 16라운드 4차 180(rls 116·rpc 24·limit 40 · 16라운드 누적 720/1,004) + 3자 외부 평가(Gemini Pro 이미지 17장 8.4 · GPT-6 Luna 8.0 · Haiku 5.5 8.1 → 평균 8.2)."""
import json
from pathlib import Path

P = Path('qa-matrix/progress.json')
d = json.loads(P.read_text(encoding='utf-8'))

AT = '2026-12-22T16:55:00.000Z'  # 2026-12-23 01:55 KST
VERSION = '0.8.109 (v23.109)'

r12 = json.loads(Path('qa-results/round12b5-ids.json').read_text(encoding='utf-8'))
per_axis = {k: (v['picked'] if isinstance(v, dict) else v) for k, v in r12['per'].items()}
assert sum(per_axis.values()) == 3000, per_axis
assert r12['pool_total'] == 14837, r12['pool_total']
a10 = json.loads(Path('qa-results/a10-r16b4-ids.json').read_text(encoding='utf-8'))
by_family = a10['per_counts']
assert sum(by_family.values()) == 180 and by_family == {'live.rls': 116, 'live.rpc': 24, 'live.limit': 40}, by_family

d['updated_at'] = AT
d['version'] = VERSION

d['axes']['A10']['batches'].append({
    'batch': 'v23.109-a10-r16b4', 'count': 180, 'passed': 180, 'failed': 0, 'at': AT,
    'note': 'A10 실서버 16라운드 4차 — 16라운드 1~3차(v23.106-r16b1·v23.107-r16b2·v23.108-r16b3 합 540) 제외 잔여 464에서 층화 180(live.rls 116·live.rpc 24·live.limit 40 · seed 0x16b4 · qa-results/a10-r16b4-ids.json · scripts/_pick-round16b4.mjs · 1~3차 겹침 0 · 90+90 두 회차 194s·170s · --accounts a10-r16b4-accounts.json --no-cleanup → _a10-cleanup 204×3 + verify:accounts --sweep → 7). 16라운드 누적 720/1,004(잔여 284).',
})

d['batches'].append({
    'batch': 'v23.109-r12b5', 'size': 3000, 'passed': 3000, 'failed': 0,
    'axes': sorted(per_axis.keys()), 'at': AT,
    'note': '12라운드 5차(단위) — 12라운드 1~4차(r12b1~r12b4 합 7,600) 제외 잔여 14,837(A01~A09·A11~A13)에서 축별 비례 층화 3,000건(seed 0x12b5 · qa-results/round12b5-ids.json · scripts/_pick-round12b5-unit.mjs · 1~4차 겹침 0), 750×4 --only 순차. per_axis: ' + ', '.join(f'{k} {v}' for k, v in per_axis.items()) + '. 앱 결함 0.',
})
d['batches'].append({
    'batch': 'v23.109-a10-r16b4', 'size': 180, 'passed': 180, 'failed': 0,
    'axes': ['A10'], 'at': AT,
    'note': 'A10 실서버 16라운드 4차(180 · rls 116·rpc 24·limit 40 · 90+90). 16라운드 누적 720/1,004. _a10-cleanup 204×3 + verify:accounts --sweep → auth.users 7.',
})

d['rounds'].append({
    'round': 66,
    'batch': 'v23.109-r12b5 / a10-r16b4',
    'at': AT,
    'version': VERSION,
    'unit': {
        'executed': 3000, 'passed': 3000, 'failed': 0, 'per_axis': per_axis,
        'selection': '12라운드 5차 — 12라운드 1~4차(r12b1~r12b4 합 7,600) 제외 잔여 14,837 풀(A01~A09·A11~A13)에서 축별 비례 층화 3,000건(seed 0x12b5 · qa-results/round12b5-ids.json · scripts/_pick-round12b5-unit.mjs · 1~4차 겹침 0) → 750×4 청크(round12b5-c1~c4.json · qa-results/_round12b5-c1~c4.log · 전부 통과 · 순차 실행). 누적 23,441/23,441(100%) 유지.',
    },
    'live': {
        'a10': {
            'executed': 180, 'passed': 180, 'failed': 0,
            'byFamily': by_family,
            'files': ['qa-results/a10-r16b4-c1.json', 'qa-results/a10-r16b4-c2.json'],
            'note': 'A10 실서버 16라운드 4차 — 16r1~3(합 540) 제외 잔여 464에서 층화 180(rls 116·rpc 24·limit 40 · seed 0x16b4 · limit 40 은 잔여 전량). 90+90 두 회차(194s·170s, accounts a10-r16b4-accounts.json · --no-cleanup → _a10-cleanup 204×3 + verify:accounts --sweep). 16라운드 누적 720/1,004(잔여 284).',
        },
    },
    'guests': 'auth.users 7계정 유지 — 회차 시작 7 · A10 16r4 게스트 3 생성·재로그인 → _a10-cleanup 204×3 + verify:accounts --sweep → 7 · directions:live 17/17(게스트 1 → 204) → 7 · verify:invite 47/47 → 7 · v23109 라이브 104/104(게스트 1 → delete_my_account 204) → 7 · 최종 verify:accounts 7.',
    'ux': 'v23.109 — v23.108 3자 평가 후보 4건 반영(무료 범위, 구글맵 데모 키 한도·유료/보류 항목 미접촉): ① 05b-360 페이월 하단 노란 알약 1줄 — 고지 "누르면 30일 기능이 바로 켜져요"→"누르면 바로 켜져요"(en "Turns on right away") + whitespace-nowrap → 390·360 모두 한 줄(상자 h 52→28px · 칩 122+고지 94) ② 03c 펼침 OSM 표기 중복 정리 — metaOpen 일 때 헤더 map-source-badge 숨김(배지 줄 map-badge-source 1회), 폴백 근거 상자 문구 "OpenStreetMap(오픈스트리트맵) · 무료 공개 지도예요. 거리·도보는 어림값이고 영업시간·평점은 담기지 않아요."로 경량화 ③ 지도 폴백 이유 한 줄 — 폴백 상자 안 12px map-fallback-reason "구글맵이 지금 안 떠서예요"(aria-hidden — sr-only 와 중복 낭독 방지) · 상자 h 32→50px · map-note 91→109px ④ 06b 백업 안내 조건 정리 — guestTransition=loginRestoreHint||readRestorePromptSeen() · 체크리스트 "!is_guest && guestTransition && Boolean(lastBackupAt) && !restoreNotice"(①✓②✓③ 남음) · 백업 기록 없으면 조건부 한 줄(me-guest-restore-hint · loginRestoreHint) · 일반 계정 0 · 복원 성공/홈 닫기 시 clearGuestImportHint+clearRestorePromptSeen. 교차검증(gemini-ask · diff 7파일 +78/−35 · 3.8-flash 503 → 3.5-flash-lite 대체) [상]0/[중]1(오탐 — readLastBackupAt 매 렌더 호출) /[하]2(aria-hidden 반영 · 영문 360 실측 overflow 0). 구계약 갱신(버전·문구 리터럴 122파일 · 지도 폴백 높이 8스크립트 · 06b 조건 5스크립트·단위 4종 · 지도 문구 1종).',
    'evals': {
        'gemini': 8.4,
        'gemini_model': 'Google AI Pro 계정 · 브라우저 gemini.google.com · 헬륨 모드 · 이미지 17장(고정 10 + 보조 5 + 360×800 2) — 10장 8.3 → 17장 최종 8.4 (대화 99fba330e0f6962b · 8.4/8.6/8.6/8.0/8.3/8.4).',
        'gemini_first': 8.3,
        'gpt6luna': 8.0,
        'claude': 8.1,
        'avg': 8.2,
        'prev_avg': 8.0,
        'note': '3자 전원 실시 — Gemini Pro 이미지 17장 최종 8.4(8.4/8.6/8.6/8.0/8.3/8.4 · ▲0.1). Duck.ai GPT-6 Luna 텍스트 8.0(8.0/8.5/7.8/8.1/7.6/8.0 · ▼0.2). Duck.ai Claude Haiku 5.5 텍스트 8.1(7.8/8.4/7.9/8.6/7.6/8.1 · ▲0.7). 3자 평균 8.2(▲0.2 · 목표 8.5까지 −0.3). 후보 4건 판정: ① 통과(05b-360·390 한 줄) ② 통과(펼침 OSM 1회) ③ 통과(이유 줄 12px) ④ 통과(06b 3단계 체크리스트·05i/시트 1/2→2/2 일관). Gemini 새 후보: 페이월 중복 문구·띠 압축 · 05i 로그인 아코디언 문구 압축 · 구글맵 대체 탭 근처 비활성 이유 힌트 · 00-home-360 최상단 안내 윗줄 클리핑. 외부 API: 구글맵 데모 키 일일 한도 소진 지속(미회복 · 캡처 OSM 폴백) · Open-Meteo 200 정상.',
    },
})

d['note_v231109'] = (
    'v23.109 (0.8.109) — v23.108 평가 후보 무료 범위 UX + 교차검증 반영: '
    '① 05b-360 페이월 하단 노란 알약 1줄("누르면 바로 켜져요" · en "Turns on right away" · nowrap · 390/360 상자 h 28) · '
    '② 03c 펼침 OSM 중복 정리(헤더 map-source-badge 숨김 · 근거 상자 "무료 공개 지도예요" 경량화) · '
    '③ 지도 폴백 이유 한 줄(map-fallback-reason "구글맵이 지금 안 떠서예요" 12px · aria-hidden · 상자 50px) · '
    '④ 06b 백업 안내 조건 정리(체크리스트 ①✓②✓③ · 백업 없으면 한 줄 · 일반 계정 0 · 복원/닫기 후 기록 정리). '
    '교차검증(gemini-ask · diff 7파일 +78/−35 · gemini-3.5-flash-lite 대체) [상]0/[중]1(오탐)/[하]2(1 반영). '
    '12라운드 5차 단위 3,000/3,000(1~4차 7,600 제외 잔여 14,837 비례 층화 · 750×4 · 누적 23,441/23,441) · '
    'A10 16라운드 4차 180/180(rls 116·rpc 24·limit 40 · 누적 720/1,004 · 잔여 284). '
    'v23109 단위 6/6 · 화면 10/10 · 라이브 104/104(게스트 204 · quotaHit=true · ⑤f 토스트 대기 12s 보강) · '
    '회귀 단위 76종 실패 0 · 화면 73종(v2334 prod 별도 13/13) · directions 26/26 · directions:live 17/17 · invite 47/47 · ui 42/0 · qa 49/49 · pages 44/44. '
    '3자 외부 평가: Gemini Pro 이미지 17장 8.4(8.4/8.6/8.6/8.0/8.3/8.4) · GPT-6 Luna 8.0(8.0/8.5/7.8/8.1/7.6/8.0) · Haiku 5.5 8.1(7.8/8.4/7.9/8.6/7.6/8.1) → 3자 평균 8.2(▲0.2 · 목표 8.5까지 −0.3). '
    '배포 main 65f2b1e → Vercel index-CXYdTIRh.js · gh-pages index-yLMly4vR.js, 둘 다 0.8.109 (v23.109)·SW moaplan-v23.109. '
    'auth.users 7계정 유지.'
)

P.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding='utf-8')
print('progress updated: total', d['total'], 'rounds', len(d['rounds']), 'batches', len(d['batches']), 'version', d['version'])

#!/usr/bin/env python3
"""v23.97 회차(round 54) progress.json 갱신 — 단위 10라운드 4차 1,900(누적 7,600/19,068) + A10 14라운드 3차 180(14라운드 540/1,004) + 3자 외부 평가(Gemini Pro 이미지 18장 8.2 · GPT-6 Luna 8.0 · Claude Haiku 5.5 7.4 · 평균 7.9)."""
import json
from pathlib import Path

P = Path('qa-matrix/progress.json')
d = json.loads(P.read_text(encoding='utf-8'))

AT = '2026-12-20T22:15:00.000Z'  # 2026-12-21 07:15 KST
VERSION = '0.8.97 (v23.97)'

pick = json.loads(Path('qa-results/round10b4-ids.json').read_text(encoding='utf-8'))
per_axis = {k: v['picked'] for k, v in pick['per'].items()}
assert sum(per_axis.values()) == 1900, per_axis
a10 = json.loads(Path('qa-results/a10-r14b3-ids.json').read_text(encoding='utf-8'))
by_family = a10['per_counts']
assert sum(by_family.values()) == 180 and by_family == {'live.rls': 128, 'live.rpc': 26, 'live.limit': 26}, by_family

d['updated_at'] = AT
d['version'] = VERSION

d['batches'].append({
    'batch': 'v23.97-r10b4', 'size': 1900, 'passed': 1900, 'failed': 0,
    'axes': list(per_axis.keys()),
    'at': AT,
    'note': '단위 10라운드 4차 — 10라운드 1~3차(round10b1+round10b2+round10b3 5,700)를 제외한 잔여 13,368에서 축별 비례 층화 1,900건(seed 0x10b4 · qa-results/round10b4-ids.json, scripts/_pick-round10b4-unit.mjs, 1~3차와 겹침 0), 475×4 --only(r10b4-c1~c4). 앱 결함 0. 10라운드 누적 7,600/19,068.',
})
d['batches'].append({
    'batch': 'v23.97-a10-r14b3', 'size': 180, 'passed': 180, 'failed': 0,
    'axes': ['A10'], 'at': AT,
    'note': 'A10 실서버 14라운드 3차 — 1,004 풀에서 14라운드 1·2차(360 — a10-r14b1/a10-r14b2)를 제외한 잔여 644에서 층화 180건(rls 128·rpc 26·limit 26 · seed 0x14b3 · qa-results/a10-r14b3-ids.json, scripts/_pick-round14b3.mjs) → 90×2(chunk1·chunk2, --no-cleanup, accounts a10-r14b3-accounts.json) → _a10-cleanup 204×3, auth.users 7 복귀. 14라운드 누적 540/1,004.',
})

d['rounds'].append({
    'round': 54,
    'batch': 'v23.97-r10b4 / a10-r14b3',
    'at': AT,
    'version': VERSION,
    'unit': {
        'executed': 1900, 'passed': 1900, 'failed': 0, 'per_axis': per_axis,
        'selection': 'qa-results/round10b4-ids.json — 10라운드 1~3차(5,700) 제외 잔여 13,368에서 축별 비례 층화 1,900건(scripts/_pick-round10b4-unit.mjs · seed 0x10b4 셔플 · 1~3차와 겹침 0) → 475×4 --only(r10b4-c1~c4) → qa-results/round10b4-c1~c4.json (batch v23.97-r10b4-c1~c4). 앱 결함 0. 10라운드 누적 7,600/19,068.',
    },
    'live': {
        'a10': {
            'executed': 180, 'passed': 180, 'failed': 0,
            'byFamily': by_family,
            'files': ['qa-results/a10-r14b3-c1.json', 'qa-results/a10-r14b3-c2.json'],
            'note': 'A10 실서버 14라운드 3차 — 1,004 풀에서 14라운드 1·2차 360건 제외 잔여 644에서 층화 180건(rls 128·rpc 26·limit 26, qa-results/a10-r14b3-ids.json, scripts/_pick-round14b3.mjs) → 90×2(--no-cleanup, accounts a10-r14b3-accounts.json) → _a10-cleanup 204×3 → auth.users 7. 14라운드 누적 540/1,004.',
        },
    },
    'guests': 'auth.users 7계정 유지(6e6744d7·681900d1·beef658d·2d828ae7·94ca3c8f·8532998f·534ac790) — 회차 시작 7 · A10 종료(_a10-cleanup 204×3 → 7) · v2334 뒤(7) · 라이브 검사 뒤(게스트 정리 204 → 7) · directions:live 뒤(204 → 7) · invite 뒤(204×4 · 안전망 0) · 최종 확인(auth.users 7 · 보호 7/7 · 보호 외 0).',
    'ux': "v23.97 — 기존 v23.96 평가 후속 무료 범위 UX 4묶음: ① 장소 상세/직접 입력(09·07b·07) 가독성·정보 정돈(PlaceDetailSheet 배지·주소·출처 12px, 정보 상자 12.5px 값 ink, '지도 크게 보기' 12px, 구분선+Info 아이콘 아래 place-detail-memo-hint '영업시간·평점은 장소 정보에 없어요 — 메모에 적어 두면 일정에서 바로 보여요.' 추가 · PlaceSheet 잔여 안내 11곳 12px ink-soft/mute·라벨 (선택)/(원화 기준) ink-mute·폼 간격 14→12px · MapOpenRow 라벨/해외 안내 12px ink-soft) · ② 게스트 띠 중복 정리(guest-first-save-strip — '이 기기에만 있어요'(12px ink-soft) + '백업 받기' 칩(12px brand-700·bg-brand-50·ChevronRight), 긴 부연 문장 제거, aria-label·GuestSaveSheet 1/2→2/2 설명 유지) · ③ 지도 폴백 이유 한계 보강(mapCopy fallbackWhy 33→46자 '구글맵이 지금 안 떠서예요 · 거리·도보는 어림값이고 영업시간·평점은 담기지 않아요', RouteMap title/sr-only·MapPickerSheet 표시 줄 공통 · fallbackNotice 첫 줄 유지) · ④ 페이월 문구 명료화·반복 제거(ProModal 옵션 카드 price '지금 무료'/priceSub '출시 후 3,900원', hint/hintSub 두 줄 제거→기준 줄 pro-status-now '지금은 베타 기간 · 이 기기 1대에서 무료' / pro-status-launch '출시 후 1명 결제로 최대 10명 · 유료 전환 예정', 칩 '베타 · 실결제 없음', 고지 '누르면 30일 기능이 바로 켜져요', 3,900원 약관 밖 1곳 유지) · ⑤ 06-me-version 캡처 보완(SettingsScreen MenuRow valueClassName·me-version-row 12.5px semibold ink-soft, 라이브 검사 scrollIntoView+inView 실측 row 398~446). 버전 0.8.97 (v23.97)/moaplan-v23.97 · v2397 단위 8/8·화면 25/25·라이브 66/66 · 구계약 갱신(페이월·띠·출처 12px·폼 12px·fallbackWhy 48자·버전 리터럴).",
    'evals': {
        'gemini': 8.2,
        'gemini_model': 'Google AI Pro 계정 · 브라우저 gemini.google.com · 헬륨 모드 · 이미지 18장(고정 10 + 보조 8, 390px 1x) 1차 10장 8.2 + 보조 컷 8장 2번째 메시지 최종 8.24→8.2 (대화 055ae83d13294954 · 프롬프트 4,374자 5분할)',
        'gemini_first': 8.2,
        'gpt6luna': 8.0,
        'claude': 7.4,
        'avg': 7.9,
        'prev_avg': 7.8,
        'note': '3자 전원 실시 — Gemini Pro 이미지 10장 1차 8.2(8.3/8.3/8.1/7.9/8.2/8.2) → 보조 컷 8장 포함 최종 8.2(8.4/8.3/8.3/8.0/8.2/8.2 · 8.24 · v23.96 최종 8.2 유지). Duck.ai GPT-6 Luna 텍스트 8.0(7.8/8.5/8.0/7.8/7.4/8.0 · v23.96 7.9 ▲0.1) · Claude Haiku 5.5 텍스트 7.4(7.0/7.8/7.2/7.9/6.8/7.4 · 유지) → 3자 평균 7.9(v23.96 7.8 ▲0.1). 직전 후보: ① 장소 상세/직접 입력 해소 · ② 게스트 띠 해소 · ③ 지도 폴백 이유 부분 해소(03c 아코디언 설명 상자가 다른 문구·46자 문구 미노출 지적 → 다음 회차 후보) · ④ 페이월 문구 해소(Haiku는 베타 3회 반복 추가 감축 제안) · ⑤ 06-me-version 해소. 새 후보: 03c 폴백 설명 상자 동기화 · 05c 팀 패스(베타 무료) 용어 통일 · 05h 안내 배너 순차 노출 · 페이월 베타 문구 1회 · 아이콘 aria-hidden/미사용 타입 정리. 교차검증 Gemini Pro 코드 diff: [상]0/[중]0/[하]3(접근성·타입 정리 수준) → [상] 0 확인 후 배포.',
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

P.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding='utf-8')
print('progress updated: rounds', len(d['rounds']), 'batches', len(d['batches']), 'version', d['version'])

#!/usr/bin/env python3
"""v23.91 회차(round 48) progress.json 갱신 — 9라운드 8차 단위 1,900 + A10 13라운드 2차 180 + 3자 외부 평가."""
import json
from pathlib import Path

P = Path('qa-matrix/progress.json')
d = json.loads(P.read_text(encoding='utf-8'))

AT = '2026-12-20T08:35:00.000Z'  # 17:35 KST
VERSION = '0.8.91 (v23.91)'

per_axis = {'A01': 357, 'A02': 146, 'A03': 133, 'A04': 22, 'A05': 669, 'A06': 194, 'A07': 117, 'A08': 76, 'A09': 96, 'A11': 43, 'A12': 47}
assert sum(per_axis.values()) == 1900
by_family = {'live.rls': 100, 'live.rpc': 40, 'live.limit': 40}
assert sum(by_family.values()) == 180

d['updated_at'] = AT
d['version'] = VERSION

d['batches'].append({
    'batch': 'v23.91-r9b8', 'size': 1900, 'passed': 1900, 'failed': 0,
    'axes': ['A01', 'A02', 'A03', 'A04', 'A05', 'A06', 'A07', 'A08', 'A09', 'A11', 'A12'],
    'at': AT,
    'note': '9라운드 8차(단위) — 9라운드 1~7차(13,300) 제외 잔여 5,768건에서 축별 비례 층화 1,900건(qa-results/round9b8-ids.json, scripts/_pick-round9b8-unit.mjs), 475×4 --only(r9b8-c1~c4). 앱 결함 0. 9라운드 누적 15,200/19,068(잔여 3,868).',
})
d['batches'].append({
    'batch': 'v23.91-a10-r13b2', 'size': 180, 'passed': 180, 'failed': 0,
    'axes': ['A10'], 'at': AT,
    'note': 'A10 실서버 13라운드 2차 — 1,004 풀에서 13라운드 1차(180) 제외 잔여 824건에서 층화 180건(rls 100·rpc 40·limit 40, qa-results/a10-r13b2-ids.json, scripts/_pick-round13b2.mjs, seed 0x13b2) → 90×2(chunk1·chunk2, --no-cleanup, accounts a10-r13b2-accounts.json) → _a10-cleanup 204×3, auth.users 7 복귀. 13라운드 누적 360/1,004.',
})

d['rounds'].append({
    'round': 48,
    'batch': 'v23.91-r9b8 / a10-r13b2',
    'at': AT,
    'version': VERSION,
    'unit': {
        'executed': 1900, 'passed': 1900, 'failed': 0, 'per_axis': per_axis,
        'selection': 'qa-results/round9b8-ids.json — 19,068(비A10) 풀에서 9라운드 1~7차(13,300, round9b1~round9b7-ids.json)를 제외한 잔여 5,768건에서 축별 비례 층화 1,900건(scripts/_pick-round9b8-unit.mjs) → 475×4 --only(r9b8-c1~c4) → qa-results/round9b8-c1~c4.json (batch v23.91-r9b8-c1~c4). 앱 결함 0. 9라운드 누적 15,200/19,068(잔여 3,868).',
    },
    'live': {
        'a10': {
            'executed': 180, 'passed': 180, 'failed': 0,
            'byFamily': by_family,
            'files': ['qa-results/a10-r13b2-c1.json', 'qa-results/a10-r13b2-c2.json'],
            'note': 'A10 실서버 13라운드 2차 — 1,004 풀에서 13라운드 1차(180) 제외 잔여 824건에서 층화 180건(rls 100·rpc 40·limit 40, qa-results/a10-r13b2-ids.json, scripts/_pick-round13b2.mjs) → 90×2(--no-cleanup, accounts a10-r13b2-accounts.json) → _a10-cleanup 204×3 → auth.users 7. 13라운드 누적 360/1,004.',
        },
    },
    'guests': 'auth.users 7계정 유지(6e6744d7·681900d1·beef658d·2d828ae7·94ca3c8f·8532998f·534ac790) — 회차 시작 확인(보호 7/7) · v2334 뒤(7) · A10 종료(_a10-cleanup 204×3 → 7) · 라이브 검사 뒤(204 → 7) · directions:live 뒤(204 → 7) · invite 뒤 · 최종 확인(auth.users 7 · 보호 7/7 · 보호 외 0).',
    'ux': "v23.91 — 외부 평가 v23.90 후속 무료 범위 4건+교차검증: ① 상단 완료 토스트 12.5→13px·3초→3.8초 + 토스트 동안 헤더 안 자리 확보(html[data-top-toast] → .plan-toast-spacer 38+2=40px)로 헤더 101→141 · 토스트 104~140 · TravelBar 149 → '현지 시각' 카드 겹침 0 · 긴 장소명 한 줄 고정(truncate)으로 360px 도 36px · 미니 칩 '이 기기에만 저장' 10→11.5px(20px · after -6/-18=44px) · ② 게스트 저장 시트 버튼 아래 '백업 상태' 줄 제거(supabase·데모) → 다음 단계 띠 role=status + '1단계 — …' / '2단계 — Google로 로그인 → 마이 › 백업 파일에서 복원' + 단계 칩 sr-only '1단계/2단계' + 백업 토스트 '이제 2단계 — …' · ③ 페이월 이용 안내 3묶음 '지금 (베타) / 정식 출시 후 / 데이터·복원'(사실 9개 유지 · 3,900원 1곳 · h 244) · ④ 마이 복원 전 미리보기 모달(restore-preview · 저장 날짜 exported_at · 일정 N건·장소 N곳·보관함·내 장소 · [취소]/[복원하기]) + 시험 안내 한 줄 + PlaceSheet 출처 한 줄 '장소 정보 출처 — 국내 카카오맵 · 해외 OpenStreetMap(오픈스트리트맵)'(Photon 약어 제거).",
    'evals': {
        'gemini': 8.0, 'gemini_model': 'Google AI Pro 계정 · 브라우저 gemini.google.com · 헬륨 모드 · 이미지 10장(390px 1x) + 보조 컷 2장(2번째 메시지) + 프롬프트 3,567자 (대화 0de5888e6665f129)',
        'gpt6luna': 7.8, 'claude': 7.1, 'avg': 7.6, 'prev_avg': 7.6,
        'note': 'Gemini Pro 이미지 8.0(7.9/8.3/7.7/8.0/7.8 · 보조 컷 반영 전 1차 7.9) · Duck.ai GPT-6 Luna 텍스트 7.8(7.8/8.2/7.7/7.9/7.1) · Duck.ai Claude Haiku 5.5 텍스트 7.1(7.0/7.9/7.0/7.6/6.2). 3자 평균 7.6(비반올림 7.57→7.63 — Gemini ±0.0, GPT +0.2, Claude ±0.0). 직전 4건 판정: ①토스트 해소 3/3 ②게스트 시트 해소 2·부분 1(녹색 박스 반복) ③이용 안내 해소 3/3 ④복원·출처 이미지 실측 해소(모달 확인 불가). 새 후보: 녹색 박스 축약 · 페이월 상단 카드 한 줄 명료화 · 07 지도 링크 설명 말줄임 · 상세 출처 표기 확장 · 게스트 진입 한 문장 고지 · 토스트 헤더 40px 공간 부담 · 복원 미리보기 캡처 · 표시 일관성.',
    },
})

d['note_v2391'] = (
    "v23.91 (0.8.91) — 무료 범위 UX 4건: 상단 완료 토스트 13px·3.8초 + 헤더 안 자리 확보 40px로 '현지 시각' 카드 겹침 0(360px 한 줄 고정) · 미니 칩 11.5px · "
    "게스트 시트 버튼 아래 '백업 상태' 줄 제거(다음 단계 띠 role=status · '1단계 / 2단계' · sr-only 단계 번호) · 페이월 이용 안내 '지금 (베타) / 정식 출시 후 / 데이터·복원' 3묶음 · "
    "마이 복원 전 미리보기 모달(저장 날짜·담긴 양 → 취소/복원하기) + 시험 안내 한 줄 + 장소 출처 한 줄(Photon 약어 제거). "
    "9라운드 8차 1,900/1,900(누적 15,200/19,068 · 잔여 3,868) · A10 13라운드 2차 180/180(rls 100·rpc 40·limit 40 · 누적 360/1,004) · v2391 단위 7/7·화면 17/17·라이브 49/49(게스트 204 · 구글맵 데모 키 한도 회복 실측) · "
    "회귀 단위 58종·화면 누적 56종(v2335~v2391 데모)·v2334 실서버 13/13·directions 26·directions:live 17·invite 47·ui 42·qa 49·pages 44 전부 통과(구글맵 회복 대비 지도 출처 검사 제공자 허용·v2380 구글 차단). "
    "Gemini Pro 교차검증 [하] 2건 중 1건(13px 알약 줄바꿈) + 제안 1건(exported_at 날짜만) 반영, sr-only 중복은 v23.88 계약 유지 → 재검증·재배포. "
    "3자 외부 평가 Gemini Pro 이미지 8.0 + GPT-6 Luna 7.8 + Claude Haiku 5.5 7.1 → 평균 7.6(비반올림 7.57→7.63 · Gemini 8.0 최고). "
    "배포 main 1e3f78e → Vercel assets/index-DJvWFUdm.js · gh-pages assets/index-D6G2t3CA.js, 둘 다 0.8.91 (v23.91)·SW moaplan-v23.91."
)

P.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding='utf-8')
print('progress updated: rounds', len(d['rounds']), 'batches', len(d['batches']), 'version', d['version'])

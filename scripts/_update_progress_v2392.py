#!/usr/bin/env python3
"""v23.92 회차(round 49) progress.json 갱신 — 9라운드 9차 단위 1,900 + A10 13라운드 3차 180 + 3자 외부 평가."""
import json
from pathlib import Path

P = Path('qa-matrix/progress.json')
d = json.loads(P.read_text(encoding='utf-8'))

AT = '2026-12-20T10:20:00.000Z'  # 19:20 KST
VERSION = '0.8.92 (v23.92)'

per_axis = {'A01': 356, 'A02': 146, 'A03': 133, 'A04': 22, 'A05': 668, 'A06': 196, 'A07': 117, 'A08': 76, 'A09': 96, 'A11': 43, 'A12': 47}
assert sum(per_axis.values()) == 1900
by_family = {'live.rls': 100, 'live.rpc': 40, 'live.limit': 40}
assert sum(by_family.values()) == 180

d['updated_at'] = AT
d['version'] = VERSION

d['batches'].append({
    'batch': 'v23.92-r9b9', 'size': 1900, 'passed': 1900, 'failed': 0,
    'axes': ['A01', 'A02', 'A03', 'A04', 'A05', 'A06', 'A07', 'A08', 'A09', 'A11', 'A12'],
    'at': AT,
    'note': '9라운드 9차(단위) — 9라운드 1~8차(15,200) 제외 잔여 3,868건에서 축별 비례 층화 1,900건(qa-results/round9b9-ids.json, scripts/_pick-round9b9-unit.mjs), 475×4 --only(r9b9-c1~c4). 앱 결함 0. 9라운드 누적 17,100/19,068(잔여 1,968).',
})
d['batches'].append({
    'batch': 'v23.92-a10-r13b3', 'size': 180, 'passed': 180, 'failed': 0,
    'axes': ['A10'], 'at': AT,
    'note': 'A10 실서버 13라운드 3차 — 1,004 풀에서 13라운드 1~2차(360) 제외 잔여 644건에서 층화 180건(rls 100·rpc 40·limit 40, qa-results/a10-r13b3-ids.json, scripts/_pick-round13b3.mjs, seed 0x13b3) → 90×2(chunk1·chunk2, --no-cleanup, accounts a10-r13b3-accounts.json) → _a10-cleanup 204×3, auth.users 7 복귀. 13라운드 누적 540/1,004.',
})

d['rounds'].append({
    'round': 49,
    'batch': 'v23.92-r9b9 / a10-r13b3',
    'at': AT,
    'version': VERSION,
    'unit': {
        'executed': 1900, 'passed': 1900, 'failed': 0, 'per_axis': per_axis,
        'selection': 'qa-results/round9b9-ids.json — 19,068(비A10) 풀에서 9라운드 1~8차(15,200, round9b1~round9b8-ids.json)를 제외한 잔여 3,868건에서 축별 비례 층화 1,900건(scripts/_pick-round9b9-unit.mjs) → 475×4 --only(r9b9-c1~c4) → qa-results/round9b9-c1~c4.json (batch v23.92-r9b9-c1~c4). 앱 결함 0. 9라운드 누적 17,100/19,068(잔여 1,968).',
    },
    'live': {
        'a10': {
            'executed': 180, 'passed': 180, 'failed': 0,
            'byFamily': by_family,
            'files': ['qa-results/a10-r13b3-c1.json', 'qa-results/a10-r13b3-c2.json'],
            'note': 'A10 실서버 13라운드 3차 — 1,004 풀에서 13라운드 1~2차(360) 제외 잔여 644건에서 층화 180건(rls 100·rpc 40·limit 40, qa-results/a10-r13b3-ids.json, scripts/_pick-round13b3.mjs) → 90×2(--no-cleanup, accounts a10-r13b3-accounts.json) → _a10-cleanup 204×3 → auth.users 7. 13라운드 누적 540/1,004.',
        },
    },
    'guests': 'auth.users 7계정 유지(6e6744d7·681900d1·beef658d·2d828ae7·94ca3c8f·8532998f·534ac790) — 회차 시작 확인(보호 7/7) · v2334 뒤(7) · A10 종료(_a10-cleanup 204×3 → 7) · 라이브 검사 뒤(204 → 7) · directions:live 뒤(204 → 7) · invite 뒤 · 최종 확인(auth.users 7 · 보호 7/7 · 보호 외 0).',
    'ux': "v23.92 — 외부 평가 v23.91 후속 무료 범위 4건+교차검증: ① 게스트 시트 녹색 박스 축약 — 칩 '1/2 백업 저장'(전 없음) · 백업 전 '아직 백업 파일을 받은 적이 없어요' 0(마지막 백업 줄은 typeof lastBackupAt==='string' && lastBackupAt 일 때만) · 시트 높이 464→445(라이브 실측) · 경로 2줄·복원 안내·다음 단계 띠 role=status 유지 · ② 페이월 옵션 카드 두 줄 '베타 기간: 이 기기 1대 무료 체험' / '출시 후: 1명 결제·최대 10명'(pro-option-hint / -hint-sub) + 여백 축소(옵션 카드 py-2·기간 mt-0·힌트 leading-[15px]·무료 한도 상자 py-0.5·기준 줄 py-0.5)로 390에서 경계 카드 아래 598 ≤ CTA 위 642 · ③ '지도 링크 붙여넣기' 설명 truncate 제거(두 줄 전체 문장, 288×29) · ④ 장소 상세 출처 확장(placeSourceInfo: 카카오맵/국내 카카오맵 · OpenStreetMap/해외 OpenStreetMap · 추천 장소/앱 추천 목록 · Wikidata 명소 · 배지 -source-pill + 정보 상자 '출처' 행 -source, 원시 source 제거) · ⑤ 상단 토스트 길게 누르면 유지(HOLD_MS 400 · HOLD_EXTRA_MS 1600 · suppressTimer ref + clearSuppress · 포인터 click detail>0 만 suppress, 키보드 click 즉시 닫힘 · onClick/title 식 유지) + 보조 컷 08-restore-preview(복원 전 미리보기 모달) 추가.",
    'evals': {
        'gemini': 8.0, 'gemini_model': 'Google AI Pro 계정 · 브라우저 gemini.google.com · 헬륨 모드 · 이미지 10장(390px 1x) + 보조 컷 3장(2번째 메시지) + 프롬프트 3,636자 (대화 1dddce5bd2ef2ba0)',
        'gpt6luna': 7.8, 'claude': 7.1, 'avg': 7.6, 'prev_avg': 7.6,
        'note': 'Gemini Pro 이미지 최종 8.0(8.2/8.4/8.2/7.7/7.8 · 1차 10장 7.9 → 보조 컷 3장 반영 8.0) · Duck.ai GPT-6 Luna 텍스트 7.8(7.8/8.2/7.7/7.8/7.2) · Duck.ai Claude Haiku 5.5 텍스트 7.1(7.0/7.5/6.8/7.8/6.0). 3자 평균 7.6(비반올림 7.63 유지 — 항목 평균 7.7/8.0/7.6/7.8/7.0/7.6). 직전 후보: ①게스트 시트 해소 3/3 · ②페이월 두 줄 해소 3/3 · ③지도 링크 말줄임 해소 3/3 · ④장소 상세 출처 부분 2·해소 1(상세 시트 컷 없음) · ⑤토스트 길게 누르기 부분 3/3(정지 캡처·숨은 제스처). 새 후보: 08-restore-preview 일정 제목 미리보기 · 07b 원화 비용·현지어 주소 플레이스홀더 잘림 · 토스트 길게 누르기 발견 가능성·접근성 · 지도 폴백 안내 일관성 · 검색 결과 출처 일관성 · 게스트 백업·복원 한 흐름 점검. 조건: 구글맵 데모 키 한도 소진으로 ③④ OSM 폴백.',
    },
})

d['note_v2392'] = (
    "v23.92 (0.8.92) — 무료 범위 UX 4건: 게스트 시트 녹색 박스 축약('1/2 백업 저장'·'아직 없어요' 제거·마지막 백업은 백업 후만·시트 445) · "
    "페이월 옵션 카드 두 줄('베타 기간: 이 기기 1대 무료 체험' / '출시 후: 1명 결제·최대 10명') + 여백 축소로 경계 카드 598 ≤ CTA 642 · "
    "지도 링크 설명 말줄임 제거(두 줄) · 장소 상세 출처 확장(placeSourceInfo 카카오맵/OpenStreetMap/추천 장소/Wikidata 명소 + 출처 행) · "
    "상단 토스트 길게 누르면 유지(HOLD 400ms · +1.6초 · 포인터 전용 suppress · suppressTimer 정리) + 라이브 보조 컷 08-restore-preview. "
    "9라운드 9차 1,900/1,900(누적 17,100/19,068 · 잔여 1,968) · A10 13라운드 3차 180/180(rls 100·rpc 40·limit 40 · 누적 540/1,004) · v2392 단위 6/6·화면 20/20·라이브 54/54(게스트 204 · OSM 폴백 실측) · "
    "회귀 단위 58종·화면 누적 57종(v2335~v2392 데모)·v2334 실서버 13/13·directions 26·directions:live 17·invite 47·ui 42·qa 49·pages 44 전부 통과. "
    "Gemini Pro 교차검증 [하] 1건(suppressTimer·키보드/포인터 click 분리) + 제안 3건 반영 후 재검증 [상]0/[중]0/[하]0. "
    "3자 외부 평가 Gemini Pro 이미지 8.0(1차 7.9 → 보조 컷 반영 8.0) + GPT-6 Luna 7.8 + Claude Haiku 5.5 7.1 → 평균 7.6(비반올림 7.63 유지 · 8.0 목표 미달). "
    "배포 main e4d358c → Vercel assets/index-DAY4JKBd.js · gh-pages assets/index-B2lRwa0q.js, 둘 다 0.8.92 (v23.92)·SW moaplan-v23.92."
)

P.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding='utf-8')
print('progress updated: rounds', len(d['rounds']), 'batches', len(d['batches']), 'version', d['version'])

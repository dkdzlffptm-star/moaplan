#!/usr/bin/env python3
"""v23.93 회차(round 50) progress.json 갱신 — 9라운드 10차(잔여 1,968 전수 → 9라운드 100% 완주) + A10 13라운드 4차 180 + 3자 외부 평가."""
import json
from pathlib import Path

P = Path('qa-matrix/progress.json')
d = json.loads(P.read_text(encoding='utf-8'))

AT = '2026-12-20T12:45:00.000Z'  # 21:45 KST
VERSION = '0.8.93 (v23.93)'

per_axis = {'A01': 368, 'A02': 152, 'A03': 138, 'A04': 23, 'A05': 691, 'A06': 201, 'A07': 122, 'A08': 79, 'A09': 100, 'A11': 45, 'A12': 49}
assert sum(per_axis.values()) == 1968
by_family = {'live.rls': 100, 'live.rpc': 40, 'live.limit': 40}
assert sum(by_family.values()) == 180

d['updated_at'] = AT
d['version'] = VERSION

d['batches'].append({
    'batch': 'v23.93-r9b10', 'size': 1968, 'passed': 1968, 'failed': 0,
    'axes': ['A01', 'A02', 'A03', 'A04', 'A05', 'A06', 'A07', 'A08', 'A09', 'A11', 'A12'],
    'at': AT,
    'note': '9라운드 10차(단위) — 19,068(비A10) 풀에서 9라운드 1~9차(17,100)를 제외한 잔여 1,968건 **전수**(qa-results/round9b10-ids.json, scripts/_pick-round9b10-unit.mjs), 492×4 --only(r9b10-c1~c4). 앱 결함 0. 9라운드 누적 19,068/19,068 · 100% 완주(잔여 0).',
})
d['batches'].append({
    'batch': 'v23.93-a10-r13b4', 'size': 180, 'passed': 180, 'failed': 0,
    'axes': ['A10'], 'at': AT,
    'note': 'A10 실서버 13라운드 4차 — 1,004 풀에서 13라운드 1~3차(540) 제외 잔여 464건에서 층화 180건(rls 100·rpc 40·limit 40 = 남은 rpc·limit 전수 + rls 100, qa-results/a10-r13b4-ids.json, scripts/_pick-round13b4.mjs, seed 0x13b4) → 90×2(chunk1·chunk2, --no-cleanup, accounts a10-r13b4-accounts.json) → _a10-cleanup 204×3, auth.users 7 복귀. 13라운드 누적 720/1,004(잔여 284).',
})

d['rounds'].append({
    'round': 50,
    'batch': 'v23.93-r9b10 / a10-r13b4',
    'at': AT,
    'version': VERSION,
    'unit': {
        'executed': 1968, 'passed': 1968, 'failed': 0, 'per_axis': per_axis,
        'selection': 'qa-results/round9b10-ids.json — 19,068(비A10) 풀에서 9라운드 1~9차(17,100, round9b1~round9b9-ids.json)를 제외한 잔여 1,968건 전수(scripts/_pick-round9b10-unit.mjs) → 492×4 --only(r9b10-c1~c4) → qa-results/round9b10-c1~c4.json (batch v23.93-r9b10-c1~c4). 앱 결함 0. 9라운드 누적 19,068/19,068 · 100% 완주(잔여 0).',
    },
    'live': {
        'a10': {
            'executed': 180, 'passed': 180, 'failed': 0,
            'byFamily': by_family,
            'files': ['qa-results/a10-r13b4-c1.json', 'qa-results/a10-r13b4-c2.json'],
            'note': 'A10 실서버 13라운드 4차 — 1,004 풀에서 13라운드 1~3차(540) 제외 잔여 464건에서 층화 180건(rls 100·rpc 40·limit 40, qa-results/a10-r13b4-ids.json, scripts/_pick-round13b4.mjs) → 90×2(--no-cleanup, accounts a10-r13b4-accounts.json) → _a10-cleanup 204×3 → auth.users 7. 13라운드 누적 720/1,004(잔여 284·rls).',
        },
    },
    'guests': 'auth.users 7계정 유지(6e6744d7·681900d1·beef658d·2d828ae7·94ca3c8f·8532998f·534ac790) — 회차 시작 확인(보호 7/7) · A10 종료(_a10-cleanup 204×3 → 7) · v2334 뒤(7) · 라이브 검사 뒤(게스트 정리 204 → 7) · directions:live 뒤(204 → 7) · invite 뒤 · 최종 확인(auth.users 7 · 보호 7/7 · 보호 외 0).',
    'ux': "v23.93 — 외부 평가 v23.92 후속 무료 범위 후보+교차검증: ① 복원 전 미리보기 모달에 일정 제목 — SettingsScreen planTitles · restore-preview-titles '복원될 일정' 최대 3개(' · ' 연결) + 4건 이상 ' + N건', 빈 제목 '이름 없는 일정', 기존 저장 날짜·건수·취소/복원하기 유지 · ② 07b 직접 입력 — 예상 비용 '(원)'→'(원화 기준)' + 해외 일정 한정 10px '해외도 원화로 환산해 적어요'(place-cost-hint) · 현지어 주소 input px-3 + 짧은 플레이스홀더 '예) 大阪市中央区難波1-2-3'/영문, 390/360px 끝 글자 잘림 0 · 해외 안내 줄 691~707 ≤ 본문/푸터 708 유지 · ③ 상단 토스트 × 닫기 버튼(toast-close · lucide X 12px · 보이는 20×20 h-5 w-5 + after:-inset-2 36px · aria-label/title '알림 닫기' · onPointerDown/Up/Cancel/Click stopPropagation · 높이 36px 유지) + role=status 래퍼 aria-label 0 → sr-only 형제 toast-usage-hint('누르면 닫기 · 길게 누르면 유지')를 aria-describedby 로 연결 · ④ 지도 로딩 상태 — GoogleMapView 로딩 중 mp-map-fallback 도로 패턴 배경(!tilesOk && !failed) · 로딩 알약 '지도 타일 불러오는 중…' role=status bg-white/95 left-1/2 top-[46px] -translate-x-1/2 가운데(배지·상단 탭 32+8=40 아래 6px, Leaflet 동일) · RouteMap 국내 폴백 한 줄 스트립·해외 동선 링크 유지 · ⑤ 보조 컷 09-place-detail(장소 상세 시트 — 배지 '추천 장소' · '출처 | 앱 추천 목록') 추가(10장 고정 세트 유지).",
    'evals': {
        'gemini': 8.2, 'gemini_model': 'Google AI Pro 계정 · 브라우저 gemini.google.com · 헬륨 모드 · 이미지 10장(390px 1x) + 보조 컷 4장(2번째 메시지) + 프롬프트 3,726자 (대화 cee7ab0f1d7903bd)',
        'gpt6luna': 7.8, 'claude': 7.2, 'avg': 7.7, 'prev_avg': 7.6,
        'note': 'Gemini Pro 이미지 최종 8.2(8.0/8.4/8.3/8.1/8.0 · 1차 10장 8.0 → 보조 컷 4장 반영 8.2) · Duck.ai GPT-6 Luna 텍스트 7.8(7.7/8.2/7.6/7.8/7.3) · Duck.ai Claude Haiku 5.5 텍스트 7.2(7.0/7.5/7.0/8.0/6.0). 3자 평균 7.7(비반올림 7.63→7.73 · 항목 평균 7.6/8.0/7.6/8.0/7.1/7.7). 직전 후보 6건: ①07b 원화 기준 해소 3/3 · ②07b 현지어 주소 잘림 해소 3/3 · ③08 복원 제목 해소 3/3(이미지 실측) · ④토스트 닫기·길게 유지 해소 2·부분 1(숨은 제스처) · ⑤05h 지도 로딩 해소 2·부분 1(도로 패턴 오인 가능) · ⑥09 장소 상세 출처 해소 3/3. 새 후보: 지도 하단 안내 1줄 통합 · 페이월 가격 표기 단순화 · 08 라벨·목록 구분+07b 안내 대비 · 토스트 조작법 첫 노출 · 도로 패턴 배경 오인 방지 · 게스트 저장 시점 백업 안내. 조건: 구글맵 데모 키 한도 소진 — 05h 로딩(mp-map-fallback·알약)·03/03c OSM 폴백 실측.',
    },
})

d['note_v2393'] = (
    "v23.93 (0.8.93) — 무료 범위 UX+교차검증: 복원 미리보기 일정 제목('복원될 일정' 최대 3개 + '+ N건' · 이름 없는 일정) · "
    "07b 직접 입력 '예상 비용 (원화 기준)'+해외 원화 환산 안내+현지어 주소 px-3/짧은 예시(390/360 잘림 0) · "
    "상단 토스트 × 닫기 버튼(20×20 보임·36px 누름·'알림 닫기'·stopPropagation·높이 36px) + sr-only toast-usage-hint aria-describedby(래퍼 aria-label 0) · "
    "구글맵 로딩 mp-map-fallback 도로 패턴+로딩 알약 role=status top-[46px](Leaflet 동일·상단 탭 40px 아래) · 보조 컷 09-place-detail(출처 '추천 장소'·'앱 추천 목록'). "
    "9라운드 10차 1,968/1,968(잔여 0 → 9라운드 19,068/19,068 100% 완주) · A10 13라운드 4차 180/180(rls 100·rpc 40·limit 40 · 누적 720/1,004) · v2393 단위 6/6·화면 14/14·라이브 58/58(게스트 204 · 05h 로딩 mp-map-fallback 실측 · DB 7) · "
    "회귀 단위 60종·화면 누적 58종(v2335~v2393 데모)·v2334 실서버 13/13·directions 26·directions:live 17·invite 47·ui 42·qa 49·pages 44 전부 통과. "
    "Gemini Pro 교차검증 [하] 2건(토스트 래퍼 aria-label → sr-only 형제+aria-describedby · 로딩 알약 top 38→46px) 반영 후 재검증 [상]0/[중]0/[하]0. "
    "3자 외부 평가 Gemini Pro 이미지 8.2(1차 8.0 → 보조 컷 4장 반영 8.2) + GPT-6 Luna 7.8 + Claude Haiku 5.5 7.2 → 평균 7.7(비반올림 7.73 · 직전 7.6 대비 ▲0.1 · 8.0 목표 미달). "
    "배포 main c3c1222 → Vercel assets/index-B09YsTQw.js · gh-pages 4f2501d assets/index-Bc2Jd1y7.js, 둘 다 0.8.93 (v23.93)·SW moaplan-v23.93."
)

P.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding='utf-8')
print('progress updated: rounds', len(d['rounds']), 'batches', len(d['batches']), 'version', d['version'])

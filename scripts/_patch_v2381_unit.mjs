/** v23.81 낡은 단위 계약 갱신(지도 축약·12px·정산 3,900원 가치 줄). 한 번만 실행한다. */
import { readFileSync, writeFileSync } from 'node:fs';

const edits = {
  'scripts/v2337-unit-entry.ts': [
    [
      "ok(route.includes('· 지도 출처 OpenStreetMap'), '국내 하단이 출처만 적지 않는다');",
      "ok(route.includes('OpenStreetMap(오픈스트리트맵)'), '국내 하단이 출처를 말하지 않는다(v23.81 — 전체 이름은 배지 근거 상자)');",
    ],
  ],
  'scripts/v2350-unit-entry.ts': [
    [
      "ok(/직선거리와 도보 시속 4km로 어림한 값이라 실제와 다를 수 있어요/.test(rm), '지도 하단 줄에 한계 고지가 없다');",
      "ok(/직선거리 4km\\/h 어림값 · 실제와 다를 수 있어요/.test(rm), '지도 하단 줄에 한계 고지가 없다');",
    ],
  ],
  'scripts/v2358-unit-entry.ts': [
    [
      "ok(/번호 핀을 누르면 장소 정보 · 배지를 누르면 근거 · 거리·도보는 어림값/.test(line), '한 줄 요지가 없다');",
      "ok(/번호 핀을 누르면 장소 정보 · 배지를 누르면 근거 · 📝는 메모 핀/.test(line), '한 줄 요지가 없다');",
    ],
    [
      "ok(/data-testid=\"map-note-detail\"/.test(rm) && /직선거리와 도보 시속 4km로 어림한 값이라 실제와 다를 수 있어요/.test(rm), '펼침 본문 안에 4km 기준 문구가 없다');",
      "ok(/data-testid=\"map-note-detail\"/.test(rm) && /직선거리 4km\\/h 어림값 · 실제와 다를 수 있어요/.test(rm), '펼침 본문 안에 4km 기준 문구가 없다');",
    ],
    [
      "ok(/지도 출처 OpenStreetMap/.test(rm.slice(detailAt, detailAt + 2200)), '지도 출처가 자세히 안으로 옮겨지지 않았다');",
      "ok(/OpenStreetMap\\(오픈스트리트맵\\)/.test(rm), '지도 출처 전체 이름이 배지 근거에 없다');",
    ],
  ],
  'scripts/v2362-unit-entry.ts': [
    [
      "ok(/map-note-detail[\\s\\S]{0,900}MAP_TEXT\\.fallbackWhy\\.ko/.test(rm), \"이유가 '자세히'(map-note-detail)로 옮겨지지 않았다\");",
      "ok(/title=\\{trText\\(MAP_TEXT\\.fallbackWhy\\.ko, MAP_TEXT\\.fallbackWhy\\.en\\)\\}/.test(rm), '폴백 이유가 배지 title 에 없다(v23.81 — 상세 중복 제거)');",
    ],
  ],
  'scripts/v2371-unit-entry.ts': [
    [
      "ok(rm.includes('번호 핀을 누르면 장소 정보 · 배지를 누르면 근거 · 거리·도보는 어림값'), '기본 안내 문구가 바뀌었다(v2358 계약)');",
      "ok(rm.includes('번호 핀을 누르면 장소 정보 · 배지를 누르면 근거 · 📝는 메모 핀'), '기본 안내 문구가 바뀌었다(v2358 계약)');",
    ],
  ],
  'scripts/v2373-unit-entry.ts': [
    [
      "ok(body.includes('data-testid=\"map-note-detail\"') && body.includes('지도 출처 OpenStreetMap'.replace('OpenStreetMap', '')) && !/noteDetail/.test(rm), \"'자세히' 내용(map-note-detail)이 펼침 본문에 없다\");",
      "ok(body.includes('data-testid=\"map-note-detail\"') && !/noteDetail/.test(rm), \"'자세히' 내용(map-note-detail)이 펼침 본문에 없다\");",
    ],
    [
      "ok(/직선거리와 도보 시속 4km로 어림한 값이라 실제와 다를 수 있어요/.test(rm), \"'자세히' 안 4km 기준 문구가 사라졌다\");",
      "ok(/직선거리 4km\\/h 어림값 · 실제와 다를 수 있어요/.test(rm), \"'자세히' 안 4km 기준 문구가 사라졌다\");",
    ],
  ],
  'scripts/v2380-unit-entry.ts': [
    [
      "ok(/id=\"map-note-detail\"/.test(body) && /4km로 어림한 값이라 실제와 다를 수 있어요/.test(body), '상세 안내 문구가 본문에 없다');",
      "ok(/id=\"map-note-detail\"/.test(body) && /4km\\/h 어림값 · 실제와 다를 수 있어요/.test(body), '상세 안내 문구가 본문에 없다');",
    ],
    [
      "ok(/지도 출처 OpenStreetMap/.test(body) && /MAP_TEXT\\.fallbackWhy/.test(body), '상세 안내의 출처·폴백 이유가 사라졌다');",
      "ok(/OpenStreetMap\\(오픈스트리트맵\\)/.test(rm) && /MAP_TEXT\\.fallbackWhy/.test(rm), '출처 전체 이름·폴백 이유가 사라졌다(v23.81 — 배지 근거·폴백 title)');",
    ],
    [
      "ok((rm.match(/px-2 py-0\\.5 text-\\[11px\\] font-bold/g) ?? []).length === 3, '겹침·누락·범위밖 칩이 11px 가 아니다');",
      "ok((rm.match(/px-2 py-0\\.5 text-\\[12px\\] font-bold/g) ?? []).length === 3, '겹침·누락·범위밖 칩이 12px 가 아니다(v23.81 ③)');",
    ],
  ],
  'scripts/v2376-unit-entry.ts': [
    [
      "ok(/text-\\[11\\.5px\\]/.test(next) && /bg-\\[#EEF5FF\\]/.test(next), 'next-step 스타일이 아니다');",
      "ok(/text-\\[12px\\]/.test(next) && /bg-\\[#EEF5FF\\]/.test(next), 'next-step 스타일이 아니다(v23.81 — 12px)');",
    ],
    [
      "ok(/gap-y-0\\.5 text-\\[11\\.5px\\] font-medium text-ink-soft/.test(hs), '홈 0 상태 힌트가 11.5px ink-soft 가 아니다');",
      "ok(/gap-y-0\\.5 text-\\[12px\\] font-medium text-ink-soft/.test(hs), '홈 0 상태 힌트가 12px ink-soft 가 아니다(v23.81 ③)');",
    ],
    [
      "ok(/text-\\[11\\.5px\\] font-bold/.test(conn), '연결 줄 글자가 11.5px 가 아니다');",
      "ok(/text-\\[12px\\] font-bold/.test(conn), '연결 줄 글자가 12px 가 아니다(v23.81 ③)');",
    ],
  ],
  'scripts/v2377-unit-entry.ts': [
    [
      "ok(/gap-y-0\\.5 text-\\[11\\.5px\\] font-medium text-ink-soft/.test(hs), '카드 0 상태 힌트가 ink-soft 가 아니다');",
      "ok(/gap-y-0\\.5 text-\\[12px\\] font-medium text-ink-soft/.test(hs), '카드 0 상태 힌트가 ink-soft 12px 가 아니다(v23.81 ③)');",
    ],
  ],
  'scripts/v2378-unit-entry.ts': [
    [
      "ok(/gap-y-0\\.5 text-\\[11\\.5px\\] font-medium text-ink-soft/.test(hs), '카드 0 상태 힌트 컨테이너가 11.5px ink-soft 가 아니다');",
      "ok(/gap-y-0\\.5 text-\\[12px\\] font-medium text-ink-soft/.test(hs), '카드 0 상태 힌트 컨테이너가 12px ink-soft 가 아니다(v23.81 ③)');",
    ],
  ],
  'scripts/v2363-unit-entry.ts': [
    [
      "ok(!/3,900원/.test(block), '정산 화면에 금액 리터럴이 들어갔다(페이월 1회 계약)');",
      "ok(/정식 출시 후 팀 패스 3,900원/.test(block), '정산 화면의 3,900원 가치 근거 줄이 없다(v23.81 ④)');",
    ],
  ],
};

let total = 0;
for (const [file, pairs] of Object.entries(edits)) {
  let s = readFileSync(file, 'utf8');
  for (const [from, to] of pairs) {
    if (!s.includes(from)) {
      console.log('MISS', file, '::', from.slice(0, 70));
      continue;
    }
    s = s.replace(from, to);
    total += 1;
  }
  writeFileSync(file, s);
}
console.log('patched replacements:', total);

/**
 * v23.23 단위 검증 — 이번 회차에 바꾼 순수 로직.
 *
 *   node_modules/.bin/esbuild scripts/v2323-unit-entry.ts --bundle --format=esm --platform=node --outfile=qa-results/v2323-unit.mjs --define:import.meta.env='{"BASE_URL":"/","PROD":false,"VITE_SUPABASE_URL":"","VITE_SUPABASE_ANON_KEY":"","VITE_GOOGLE_MAPS_API_KEY":"","VITE_KAKAO_MAPS_API_KEY":"","VITE_SOCIAL_LOGIN_ENABLED":""}'
 *   node qa-results/v2323-unit.mjs qa-results/v2323-unit.json
 */
import { writeFileSync } from 'node:fs';
import { offsetCoord, metersPerPixel, spreadOverlapping } from '../src/lib/pinSpread';
import { distanceLabel, haversineKm } from '../src/lib/geo';
import { setLang } from '../src/lib/i18n';
import { APP_VERSION, BUILD_TAG, APP_VERSION_LABEL, SW_CACHE_VERSION } from '../src/lib/version';

const results: { name: string; ok: boolean; detail: string }[] = [];
function check(name: string, fn: () => string | Promise<string>) {
  return Promise.resolve()
    .then(fn)
    .then((detail) => {
      results.push({ name, ok: true, detail });
      console.log(`PASS · ${name} — ${detail}`);
    })
    .catch((error) => {
      const detail = error instanceof Error ? error.message : String(error);
      results.push({ name, ok: false, detail });
      console.log(`FAIL · ${name} — ${detail}`);
    });
}
function eq(actual: unknown, expected: unknown, label: string) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`${label}: ${JSON.stringify(actual)} ≠ ${JSON.stringify(expected)}`);
  }
}
function ok(cond: boolean, message: string) {
  if (!cond) throw new Error(message);
}

/** 우메다 스카이빌딩 — 이번 점검에서 실제로 3개 핀이 겹쳤던 자리. */
const UMEDA: [number, number] = [34.70545, 135.49029];
const OSAKA_CASTLE: [number, number] = [34.68732, 135.52584];
const DOTONBORI: [number, number] = [34.66872, 135.50128];

async function main() {
  // 이 검증은 한국어 문구를 기준으로 본다(node 기본 navigator 언어는 en).
  setLang('ko');

  await check('VER-1 버전 문자열 0.8.23 (v23.23)', () => {
    eq(APP_VERSION, '0.8.23', 'APP_VERSION');
    eq(BUILD_TAG, 'v23.23', 'BUILD_TAG');
    eq(APP_VERSION_LABEL, '0.8.23 (v23.23)', '라벨');
    eq(SW_CACHE_VERSION, 'moaplan-v23.23', 'SW 캐시');
    return APP_VERSION_LABEL;
  });

  // ① 겹친 핀 흩뿌리기 — 12m 이내 3곳은 서로 다른 자리로 벌어진다
  await check('PIN-1 같은 자리 3곳(우메다)이 원형으로 벌어진다', () => {
    const rows = [
      { id: 'a', coord: UMEDA },
      { id: 'b', coord: [UMEDA[0] + 0.00003, UMEDA[1] + 0.00004] as [number, number] },
      { id: 'c', coord: [UMEDA[0] - 0.00002, UMEDA[1] + 0.00001] as [number, number] },
    ];
    const spread = spreadOverlapping(rows);
    eq(spread.map((r) => r.groupSize), [3, 3, 3], '묶음 크기');
    const offsets = spread.map((r) => r.offset);
    ok(new Set(offsets.map((o) => o.join(','))).size === 3, `오프셋이 겹친다: ${JSON.stringify(offsets)}`);
    const radius = Math.hypot(offsets[0][0], offsets[0][1]);
    ok(radius >= 17 && radius <= 24, `원 반지름이 19px 근처가 아니다: ${radius.toFixed(1)}`);
    return JSON.stringify(offsets);
  });

  await check('PIN-1b 이웃 핀 중심 간격이 30px 이상(오터치 방지)', () => {
    const rows = [0, 1, 2].map((i) => ({ id: String(i), coord: [UMEDA[0] + i * 0.00001, UMEDA[1]] as [number, number] }));
    const offsets = spreadOverlapping(rows).map((r) => r.offset);
    let min = Infinity;
    for (let i = 0; i < offsets.length; i += 1) {
      for (let j = i + 1; j < offsets.length; j += 1) {
        min = Math.min(min, Math.hypot(offsets[i][0] - offsets[j][0], offsets[i][1] - offsets[j][1]));
      }
    }
    ok(min >= 30, `이웃 핀 간격이 ${min.toFixed(1)}px — 30px 이상이어야 겹치지 않는다`);
    return `최소 간격 ${min.toFixed(1)}px`;
  });

  await check('PIN-2 떨어진 장소는 오프셋 0 (지도가 흔들리지 않는다)', () => {
    const spread = spreadOverlapping([
      { id: 'umeda', coord: UMEDA },
      { id: 'castle', coord: OSAKA_CASTLE },
      { id: 'dotonbori', coord: DOTONBORI },
    ]);
    eq(spread.map((r) => r.offset), [[0, 0], [0, 0], [0, 0]], '오프셋');
    eq(spread.map((r) => r.groupSize), [1, 1, 1], '묶음 크기');
    return '3곳 모두 그대로';
  });

  await check('PIN-3 12m 를 넘는 두 곳은 묶지 않는다', () => {
    // 약 22m 떨어진 두 점(위도 0.0002 ≈ 22m)
    const spread = spreadOverlapping([
      { id: 'a', coord: [35.0, 139.0] as [number, number] },
      { id: 'b', coord: [35.0002, 139.0] as [number, number] },
    ]);
    eq(spread.map((r) => r.groupSize), [1, 1], '묶음 크기');
    return '22m 떨어진 두 곳은 겹치지 않음';
  });

  await check('PIN-4 사슬처럼 이어진 3곳도 한 묶음', () => {
    // a-b 8m, b-c 8m (a-c 16m) — 이웃끼리 이어지면 한 묶음으로 흩뿌린다.
    const spread = spreadOverlapping([
      { id: 'a', coord: [35.0, 139.0] as [number, number] },
      { id: 'b', coord: [35.00007, 139.0] as [number, number] },
      { id: 'c', coord: [35.00014, 139.0] as [number, number] },
    ]);
    eq(spread.map((r) => r.groupSize), [3, 3, 3], '묶음 크기');
    return '8m+8m 사슬 → 한 묶음';
  });

  await check('PIN-5 픽셀→위경도 환산(구글맵)이 배율에 맞는다', () => {
    const zoom = 15;
    const mpp = metersPerPixel(UMEDA[0], zoom);
    ok(mpp > 3.5 && mpp < 4.5, `zoom 15·오사카 1px ≈ 4m 여야 한다: ${mpp.toFixed(2)}`);
    const moved = offsetCoord(UMEDA, [15, 0], zoom);
    const meters = haversineKm(UMEDA[0], UMEDA[1], moved[0], moved[1]) * 1000;
    ok(Math.abs(meters - 15 * mpp) < 0.5, `오른쪽 15px 이동이 ${meters.toFixed(1)}m — 기대 ${(15 * mpp).toFixed(1)}m`);
    const down = offsetCoord(UMEDA, [0, 15], zoom);
    ok(down[0] < UMEDA[0], '아래(남쪽)로 15px 이면 위도가 줄어야 한다');
    return `1px=${mpp.toFixed(2)}m · 15px=${meters.toFixed(1)}m`;
  });

  await check('PIN-6 흩뿌려도 좌표 자체는 그대로(거리·동선 불변)', () => {
    const rows = [
      { id: 'a', coord: UMEDA },
      { id: 'b', coord: [UMEDA[0] + 0.00003, UMEDA[1]] as [number, number] },
    ];
    const spread = spreadOverlapping(rows);
    eq(spread.map((r) => r.row.coord), rows.map((r) => r.coord), '좌표');
    return '좌표 보존';
  });

  // ② 100m 안쪽 거리 문구 — '도보 약 2분' 대신 '걸어서 바로'
  await check('DIST-1 5m·10m 는 "걸어서 바로"', () => {
    eq(distanceLabel(0.005), '5m · 걸어서 바로', '5m');
    eq(distanceLabel(0.01), '10m · 걸어서 바로', '10m');
    return '5m/10m';
  });

  await check('DIST-2 420m·3.8km 기존 표기는 그대로', () => {
    eq(distanceLabel(0.42), '420m · 도보 약 6분', '420m');
    eq(distanceLabel(3.8), '3.8km · 차량 약 13분', '3.8km');
    return '회귀 없음';
  });

  const failed = results.filter((r) => !r.ok).length;
  writeFileSync(
    process.argv[2] ?? 'qa-results/v2323-unit.json',
    JSON.stringify({ at: new Date().toISOString(), total: results.length, passed: results.length - failed, failed, results }, null, 1),
  );
  console.log(`\n==== v23.23 단위 ${results.length - failed}/${results.length} ====`);
  if (failed > 0) process.exitCode = 1;
}

await main();

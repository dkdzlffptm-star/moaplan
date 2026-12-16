/**
 * 2라운드 표본 선택기 — 1라운드에서 전량 실행한 20,072건 중 **고위험/경계** 케이스를 축별로 다시 뽑는다.
 *
 *   node scripts/qa-pool-round2-select.mjs --size 1800 --out qa-results/round2-ids.json
 *
 * 선택 방식(결정적 — 같은 풀·같은 size 면 같은 케이스)
 *   1) 케이스마다 '경계성 점수'를 계산한다: 극단 수치(0·1·15·31·50·2000·120·8), 음수,
 *      특수문자·이모지·null·빈 값, 긴 문자열, 위험 mutation/모드, 패밀리별 위험 조건.
 *   2) 축마다 점수 상위 60% 를 먼저 담고, 남은 자리는 축 전체에 고르게 퍼진(stride) 케이스로 채운다.
 *      → 경계 케이스에 무게를 두면서도 축 전 구간을 훑는다.
 *   3) 같은 패밀리에서 몰리지 않도록 패밀리별 상한을 둔다(패밀리 크기에 비례).
 *
 * 출력: { total, perAxis: {A01: [ids...]}, ids: [...] }
 */
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = '/workspace/work/moaplan';
const POOL = path.join(ROOT, 'qa-matrix');
const args = process.argv.slice(2);
const argOf = (name, fallback) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  if (hit) return hit.slice(name.length + 3);
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : fallback;
};
const SIZE = Number(argOf('size', '1800'));
const OUT = argOf('out', path.join(ROOT, 'qa-results/round2-ids.json'));
/* --exclude qa-results/round2-ids.json[,다른파일] : 앞선 배치에서 이미 뽑은 케이스를 빼고 새 표본을 만든다.
   파일은 선택기 출력(JSON 의 ids) 또는 콤마로 이어진 id 목록(.txt) 어느 쪽이어도 된다. */
const EXCLUDE_FILES = argOf('exclude', '') ? argOf('exclude', '').split(',').map((s) => s.trim()).filter(Boolean) : [];
/* --proportional : 남은 풀이 몇 축에만 몰려 있을 때(5라운드 후반부) 고정 QUOTA 대신
   **남은 풀 크기에 비례**해 SIZE 를 나눈다. 풀이 작은 축은 전량이 들어간다. */
const PROPORTIONAL = args.includes('--proportional');
const excluded = new Set();
for (const file of EXCLUDE_FILES) {
  const raw = readFileSync(path.isAbsolute(file) ? file : path.join(ROOT, file), 'utf8');
  try {
    const parsed = JSON.parse(raw);
    (parsed.ids ?? []).forEach((id) => excluded.add(id));
  } catch {
    raw.split(/[,\s]+/).filter(Boolean).forEach((id) => excluded.add(id));
  }
}

/* 축별 목표 건수 — 큰 축(A05·A01)은 넓게, 작은 축(A04·A11·A12)은 거의 전량 경계 구간. */
const QUOTA = {
  A01: 0.10, A02: 0.11, A03: 0.07, A04: 0.065, A05: 0.17, A06: 0.14,
  A07: 0.11, A08: 0.07, A09: 0.08, A11: 0.055, A12: 0.045,
};

const numericExtremes = new Set([0, 1, 15, 31, 50, 2000, 1800, 120, 8, 40, 6, 14]);
const riskyStrings = [',', '/', '=', '"', '<', '>', '&', '#', '%', '😀', '🏝', '🇯🇵', 'null', '\n', '\t'];
const FAMILY_BOOST = {
  'date.leap': 3,
  'settle.exact': 2,
  'settle.removed': 3,
  'report.csv': 2,
  'share.encode': 2,
  'poll.vote': 2,
  'summary.mask': 2,
  'backup.validate': 2,
  'map.scope': 2,
  'tz.offset': 2,
  'pro.gate': 2,
  'submit.lock': 2,
  'input.edge': 2,
  'destination.guess': 1,
  'group.notice': 1,
};

function scoreCase(c) {
  let s = FAMILY_BOOST[c.family] ?? 0;
  const p = c.params ?? {};
  const walk = (v, key) => {
    if (typeof v === 'number') {
      if (v < 0) s += 2;
      if (numericExtremes.has(v)) s += 1;
      if (v >= 15) s += 1;
    } else if (typeof v === 'string') {
      if (v.length > 60) s += 1;
      if (riskyStrings.some((t) => v.includes(t))) s += 1;
      if (v === '') s += 1;
    } else if (Array.isArray(v)) {
      if (v.length >= 6) s += 1;
      v.forEach((x) => walk(x, key));
    } else if (v && typeof v === 'object') {
      Object.entries(v).forEach(([k, x]) => walk(x, k));
    }
  };
  walk(p, '');
  /* 패밀리별 위험 조건 */
  if (c.family === 'date.range' && [1, 31].includes(p.days)) s += 2;
  if (c.family === 'item.order') {
    if ((p.n ?? 0) >= 10) s += 1;
    if ((p.times ?? []).some((t) => t === '' || t === '23:59')) s += 1;
  }
  if (c.family === 'place.context') {
    if ((p.dayItems ?? []).length >= 4) s += 1;
    if (p.anchor) s += 1;
  }
  if (c.family === 'map.link' && (p.target?.lat === null || p.target?.lng === null)) s += 2;
  if (c.family === 'map.link' && (p.target?.lat === 0 || p.target?.lng === 0)) s += 2;
  if (c.family.startsWith('settle.')) {
    if ((p.n ?? 0) >= 10) s += 1;
    if ([0, 1].includes(p.amount)) s += 1;
  }
  if (c.family === 'share.encode') {
    if ((p.count ?? 0) >= 40) s += 2;
    if ((p.memoLen ?? 0) >= 1500) s += 2;
  }
  if (c.family === 'poll.vote' && (p.round ?? 1) >= 2) s += 1;
  if (c.family === 'pack.build') {
    if ((p.days ?? 0) >= 14) s += 1;
    if ((p.memoLen ?? 0) >= 100) s += 1;
    if (p.coords === false) s += 1;
  }
  if (c.family === 'backup.validate' && p.mutation && p.mutation !== 'valid') s += 2;
  if (c.family === 'flight.timing' && typeof p.arrTime === 'string' && /^(00|23|0\d):/.test(p.arrTime)) s += 1;
  if (c.family === 'tz.offset' && /-(03-2[0-9]|03-29|10-2[0-9]|11-01)/.test(String(p.instant ?? ''))) s += 2;
  if (c.family === 'pro.pass' && [-1, 0, 1].includes(p.offset)) s += 2;
  if (c.family === 'pro.gate' && p.daysLeft === 0) s += 2;
  if (c.family === 'packing') {
    if ((p.weather?.tMin ?? 0) <= 0 || (p.weather?.tMax ?? 0) >= 30 || (p.weather?.precip ?? 0) >= 50) s += 1;
  }
  if (c.family === 'summary.mask' && (p.limit ?? 99) <= 10) s += 1;
  if (c.family === 'input.edge') s += 1;
  return s;
}

const files = readdirSync(path.join(POOL, 'axes')).filter((f) => f.endsWith('.jsonl')).sort();
const pool = {};
files.forEach((f) => {
  const code = f.slice(0, 3);
  if (code === 'A10') return; // A10 은 실서버 실행기로 따로 돈다
  pool[code] = readFileSync(path.join(POOL, 'axes', f), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l))
    .filter((c) => !excluded.has(c.id));
});

const perAxis = {};
const ids = [];
const summary = [];
const poolTotalRemaining = Object.values(pool).reduce((s, rows) => s + rows.length, 0);
for (const [code, rows] of Object.entries(pool)) {
  const quota = PROPORTIONAL
    ? Math.min(rows.length, Math.max(1, Math.round((SIZE * rows.length) / Math.max(1, poolTotalRemaining))))
    : Math.min(rows.length, Math.max(20, Math.round(SIZE * (QUOTA[code] ?? 0.05))));
  /* 1) 패밀리별 몫 — 패밀리 크기에 비례하되 작은 패밀리도 최소 6건은 들어가게 */
  const fams = [...new Set(rows.map((r) => r.family))];
  const famQuota = {};
  fams.forEach((f) => {
    const size = rows.filter((r) => r.family === f).length;
    famQuota[f] = Math.max(Math.min(size, 6), Math.round((quota * size) / rows.length));
  });
  /* 합이 quota 를 넘거나 모자라면 큰 패밀리부터 조정 */
  const order = fams.slice().sort((a, b) => rows.filter((r) => r.family === b).length - rows.filter((r) => r.family === a).length);
  const sumQ = () => fams.reduce((s, f) => s + famQuota[f], 0);
  for (const f of order) {
    if (sumQ() <= quota) break;
    const size = rows.filter((r) => r.family === f).length;
    famQuota[f] = Math.max(Math.min(size, 6), famQuota[f] - Math.min(famQuota[f] - 6, sumQ() - quota));
  }
  for (const f of order) {
    if (sumQ() >= quota) break;
    const size = rows.filter((r) => r.family === f).length;
    const add = Math.min(size - famQuota[f], quota - sumQ());
    if (add > 0) famQuota[f] += add;
  }
  /* 2) 패밀리 안에서 점수 상위 60% + 나머지는 패밀리 전체에 고르게(stride) */
  const picked = new Map();
  for (const f of fams) {
    const famRows = rows.filter((r) => r.family === f);
    const want = Math.min(famRows.length, famQuota[f]);
    if (want <= 0) continue;
    const scored = famRows.map((c) => ({ c, s: scoreCase(c) })).sort((a, b) => b.s - a.s || a.c.id.localeCompare(b.c.id));
    const topCount = Math.min(want, Math.max(1, Math.round(want * 0.6)));
    for (const { c } of scored.slice(0, topCount)) picked.set(c.id, 'boundary');
    const before = picked.size;
    const need = want - (picked.size - (picked.size - [...picked.keys()].filter((id) => famRows.some((r) => r.id === id)).length));
    void before;
    void need;
    let added = [...picked.keys()].filter((id) => famRows.some((r) => r.id === id)).length;
    if (added < want) {
      const needN = want - added;
      const stride = famRows.length / needN;
      for (let i = 0; added < want && i < needN; i += 1) {
        const c = famRows[Math.min(famRows.length - 1, Math.round(i * stride))];
        if (!picked.has(c.id)) {
          picked.set(c.id, 'spread');
          added += 1;
        }
      }
      for (const c of famRows) {
        if (added >= want) break;
        if (!picked.has(c.id)) {
          picked.set(c.id, 'spread');
          added += 1;
        }
      }
    }
  }
  const list = [...picked.keys()];
  perAxis[code] = list;
  ids.push(...list);
  const byFamily = {};
  list.forEach((id) => {
    const f = rows.find((r) => r.id === id)?.family ?? '?';
    byFamily[f] = (byFamily[f] ?? 0) + 1;
  });
  const famsPool = {};
  rows.forEach((r) => { famsPool[r.family] = (famsPool[r.family] ?? 0) + 1; });
  summary.push({ axis: code, pool: rows.length, selected: list.length, boundary: [...picked.values()].filter((v) => v === 'boundary').length, byFamily, poolByFamily: famsPool });
}

mkdirSync(path.dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify({ generated_at: new Date().toISOString(), size: ids.length, excluded: excluded.size, excludeFiles: EXCLUDE_FILES, perAxis, ids, summary }, null, 1));
/* 결과 옆에 같은 이름의 .txt 를 쓴다 — 예전에는 늘 'round2-ids.txt' 로 써서, 다른 --out 으로 돌리면
   정본 표본 목록(round2-ids.txt)을 덮어썼다(2026-12-15 회차에 두 번 발생·백업으로 복원). */
writeFileSync(path.join(path.dirname(OUT), `${path.basename(OUT).replace(/\.json$/, '')}.txt`), ids.join(','));
summary.forEach((s) => console.log(`${s.axis} 풀 ${s.pool} → ${s.selected} (경계 ${s.boundary}) ${JSON.stringify(s.byFamily)}`));
console.log(`합계 ${ids.length}건 → ${OUT}`);

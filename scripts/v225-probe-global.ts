/**
 * v22.5 실시간 전 세계 검색 실측(네트워크) — Photon/Nominatim/Gemini/Open-Meteo 를 실제로 부른다.
 *   node_modules/.bin/esbuild scripts/v225-probe-global.ts --bundle --format=esm --platform=node \
 *     --outfile=/tmp/v225-probe.mjs --define:import.meta.env='{}' && node /tmp/v225-probe.mjs
 */
class MemoryStorage {
  map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  key(i: number) {
    return [...this.map.keys()][i] ?? null;
  }
  getItem(k: string) {
    return this.map.has(k) ? (this.map.get(k) as string) : null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, String(v));
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
  clear() {
    this.map.clear();
  }
}
const store = new MemoryStorage();
(globalThis as any).localStorage = store;
(globalThis as any).window = {
  localStorage: store,
  dispatchEvent: () => true,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
  matchMedia: () => ({ matches: false, addEventListener: () => undefined }),
  location: { href: 'http://localhost/', search: '' },
  navigator: { language: 'ko-KR' },
  setTimeout: (fn: () => void, ms?: number) => setTimeout(fn, ms),
  clearTimeout: (id: number) => clearTimeout(id),
};

async function main() {
  const { searchGlobalCities, prepareDestination } = await import('../src/lib/globalCities');
  const { findDestination } = await import('../src/data/destinations');
  const { currencyForDestination } = await import('../src/lib/planCurrency');
  const { timezoneForDestination, localTimeHHMM, utcOffsetLabel } = await import('../src/lib/timezone');
  const { areaCenter } = await import('../src/data/places');

  const queries = ['레이캬비크', '트빌리시', '아스완', '코타바루', '레이카비크', 'Reims', 'Chefchaouen', '다윈', '앵커리지'];
  for (const q of queries) {
    const t0 = Date.now();
    const rows = await searchGlobalCities(q, { limit: 6 });
    console.log(`\n=== ${q} (${Date.now() - t0}ms) → ${rows.length}건`);
    for (const row of rows.slice(0, 4)) {
      console.log(`  ${row.flag} ${row.label} (${row.cityEn}) ${row.lat},${row.lng} · ${row.currency} · ${row.tz}`);
    }
    if (rows[0]) {
      const prepared = await prepareDestination(rows[0]);
      console.log(
        `  → 준비: tz=${prepared.tz} (${utcOffsetLabel(prepared.tz)} ${localTimeHHMM(prepared.tz)}) ` +
          `통화=${currencyForDestination(prepared.label)} 시간대해석=${timezoneForDestination(prepared.label)} ` +
          `지도중심=${JSON.stringify(areaCenter(prepared.label))} 저장후찾기=${findDestination(prepared.label)?.city}`,
      );
    }
  }
}

main().catch((e) => {
  console.error('probe crashed', e);
  process.exit(1);
});

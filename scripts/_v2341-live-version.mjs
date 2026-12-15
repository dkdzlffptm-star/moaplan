/** v23.41 라이브 확인 — 두 주소가 0.8.41 (v23.41)을 서빙하는지(번들 문구 + sw.js VERSION). */
const targets = [
  { name: 'vercel', base: 'https://moaplan-app.vercel.app/' },
  { name: 'pages', base: 'https://dkdzlffptm-star.github.io/moaplan/' },
];
for (const t of targets) {
  const html = await fetch(t.base + (t.name === 'pages' ? 'index.html' : '')).then((r) => r.text());
  const bundle = (html.match(/assets\/index-[A-Za-z0-9_-]+\.js/) ?? [])[0];
  const js = bundle ? await fetch(t.base.replace(/\/$/, '') + '/' + (t.name === 'pages' ? bundle : bundle)).then((r) => r.text()) : '';
  const sw = await fetch(t.base.replace(/\/$/, '') + '/sw.js').then((r) => r.text()).catch(() => '');
  const swVer = (sw.match(/const VERSION = '([^']+)'/) ?? [])[1] ?? null;
  console.log(
    JSON.stringify({
      name: t.name,
      bundle,
      has0841: js.includes('0.8.41'),
      hasV2341: js.includes('v23.41'),
      swVer,
      swMatch: swVer === 'moaplan-v23.41',
      bytes: js.length,
    }),
  );
}

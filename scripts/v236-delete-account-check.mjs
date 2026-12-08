/**
 * 계정 탈퇴(delete_my_account) 실제 동작 확인 — 새 게스트로 가입해 앱 UI 로 탈퇴까지.
 */
import { chromium, devices } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
const BASE='https://dkdzlffptm-star.github.io/moaplan';
const env={}; for(const line of readFileSync('/workspace/.secrets/moaplan.env','utf8').split('\n')){const m=line.match(/^([A-Z0-9_]+)=(.*)$/); if(m) env[m[1]]=m[2].trim();}
async function sql(q){const r=await fetch(`https://api.supabase.com/v1/projects/${env.SUPABASE_PROJECT_REF}/database/query`,{method:'POST',headers:{Authorization:`Bearer ${env.SUPABASE_ACCESS_TOKEN}`,'Content-Type':'application/json'},body:JSON.stringify({query:q})});return await r.json();}

const b=await chromium.launch();
const c=await b.newContext({...devices['Pixel 7'],locale:'ko-KR'});
const p=await c.newPage();
p.on('console',m=>{if(m.type()==='error')console.log('ERR',m.text().slice(0,140));});
await p.goto(`${BASE}/#/login`,{waitUntil:'networkidle'});
await p.getByRole('button',{name:/로그인 없이 둘러보기/}).click();
await p.getByText('내 일정',{exact:true}).first().waitFor({timeout:30000});
await p.getByTestId('profile-later').click().catch(()=>{});
await p.waitForTimeout(2500);
const uid = await p.evaluate(()=>{for(const k of Object.keys(localStorage)){if(k.includes('auth-token')){try{const v=JSON.parse(localStorage.getItem(k)||'{}');return v?.user?.id||v?.currentSession?.user?.id||null;}catch{return null;}}}return null;});
console.log('uid', uid);
const before = await sql(`select (select count(*) from plans where owner_id='${uid}') plans, (select count(*) from plan_items i join plans pl on pl.id=i.plan_id where pl.owner_id='${uid}') items;`);
console.log('before', JSON.stringify(before));
await p.goto(`${BASE}/#/me`,{waitUntil:'networkidle'});
await p.waitForTimeout(1500);
await p.evaluate(()=>window.scrollTo(0, document.body.scrollHeight));
await p.waitForTimeout(600);
const del = p.getByText('회원 탈퇴',{exact:false}).first();
console.log('menu count', await p.getByText('회원 탈퇴',{exact:false}).count());
await del.click().catch(e=>console.log('menu click err',String(e).slice(0,80)));
await p.waitForTimeout(800);
await p.screenshot({path:'/workspace/work/moaplan/v236_15_delete_step1.png'});
// 동의 체크 + '탈퇴' 입력
const cb = p.locator('input[type="checkbox"]').first();
if (await cb.count()) await cb.check().catch(()=>{});
await p.getByRole('button',{name:/^계속$/}).click().catch(e=>console.log('step2 err',String(e).slice(0,80)));
await p.waitForTimeout(600);
const input = p.getByPlaceholder('탈퇴');
if (await input.count()) await input.fill('탈퇴');
await p.waitForTimeout(300);
await p.screenshot({path:'/workspace/work/moaplan/v236_16_delete_step2.png'});
await p.getByRole('button',{name:/계정 영구 삭제/}).last().click().catch(e=>console.log('delete click err',String(e).slice(0,80)));
await p.waitForTimeout(3500);
const body=(await p.locator('body').innerText()).replace(/\s+/g,' ');
console.log('after delete body:', body.slice(0,120));
await p.screenshot({path:'/workspace/work/moaplan/v236_17_after_delete.png'});
const after = await sql(`select (select count(*) from auth.users where id='${uid}') users, (select count(*) from plans where owner_id='${uid}') plans, (select count(*) from plan_items i join plans pl on pl.id=i.plan_id where pl.owner_id='${uid}') items;`);
console.log('after', JSON.stringify(after));
writeFileSync('/workspace/work/moaplan/v236-delete-check.json', JSON.stringify({uid,before,after,body:body.slice(0,200)},null,1));
await b.close();

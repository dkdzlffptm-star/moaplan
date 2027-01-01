import sharp from 'sharp';
import { readdirSync } from 'node:fs';
import path from 'node:path';
const ROOT=process.cwd();
const JPG=path.join(ROOT,'qa-results/v23194-live-1x-jpg');
const OUT=path.join(ROOT,'qa-results/v23194-eval-sheets');
const files=readdirSync(JPG).filter(f=>f.endsWith('.jpg')).sort();
const pick=(n)=>files.find(f=>f.startsWith(String(n).padStart(2,'0')+'-'));
const CELL_W=390, CELL_H=844, PAD=8, GAP=10;
async function sheet(name, nums, cols){
  const rows=Math.ceil(nums.length/cols);
  const W=PAD*2+cols*CELL_W+(cols-1)*GAP;
  const H=PAD*2+rows*CELL_H+(rows-1)*GAP;
  const comps=[];
  for(let i=0;i<nums.length;i++){
    const f=pick(nums[i]); if(!f) throw new Error('missing '+nums[i]);
    const r=Math.floor(i/cols), c=i%cols;
    const left=PAD+c*(CELL_W+GAP), top=PAD+r*(CELL_H+GAP);
    const buf=await sharp(path.join(JPG,f)).resize({width:Math.min(CELL_W,390)}).toBuffer();
    comps.push({input:buf,left,top});
  }
  await sharp({create:{width:W,height:H,channels:3,background:{r:255,g:255,b:255}}}).composite(comps).jpeg({quality:84}).toFile(path.join(OUT,name));
  console.log(name, W+'x'+H, nums.map(n=>pick(n)).join(' | '));
}
for(const [name,nums,cols] of [
  ['S1-cuts-1-4.jpg',[1,2,3,4],2],
  ['S2-cuts-5-8.jpg',[5,6,7,8],2],
  ['S3-cuts-11-14.jpg',[11,12,13,14],2],
  ['S4-cuts-15-18.jpg',[15,16,17,18],2],
  ['S5-cuts-19-20.jpg',[19,20],2],
]) await sheet(name,nums,cols);

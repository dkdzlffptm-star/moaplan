import sharp from 'sharp';
import { readdirSync } from 'node:fs';
import path from 'node:path';
const JPG=path.join(process.cwd(),'qa-results/v23194-live-1x-jpg');
const OUT=path.join(process.cwd(),'qa-results/v23194-eval-sheets');
const files=readdirSync(JPG).filter(f=>f.endsWith('.jpg')).sort();
const pick=(n)=>files.find(f=>f.startsWith(String(n).padStart(2,'0')+'-'));
const CELL_W=390, CELL_H=844, PAD=8, GAP=10, cols=3;
const nums=[15,16,17,18,19,20];
const rows=2; const W=PAD*2+cols*CELL_W+(cols-1)*GAP; const H=PAD*2+rows*CELL_H+GAP;
const comps=[];
for(let i=0;i<nums.length;i++){const r=Math.floor(i/cols), c=i%cols; const buf=await sharp(path.join(JPG,pick(nums[i]))).resize({width:390}).toBuffer(); comps.push({input:buf,left:PAD+c*(CELL_W+GAP),top:PAD+r*(CELL_H+GAP)});}
await sharp({create:{width:W,height:H,channels:3,background:{r:255,g:255,b:255}}}).composite(comps).jpeg({quality:84}).toFile(path.join(OUT,'S45-cuts-15-20.jpg'));
console.log('S45', W+'x'+H);

import sharp from 'sharp';
import path from 'node:path';
const JPG=path.join(process.cwd(),'qa-results/v23194-live-1x-jpg');
const OUT=path.join(process.cwd(),'qa-results/v23194-eval-sheets');
const CELL_W=390, CELL_H=844, PAD=8, GAP=10;
const items=[['ev1-06a-360-banner-194.jpg',360],['ev2-06a-390-banner-194.jpg',390],['ev3-06a-390-top-194.jpg',390],['ev4-06a-360-top-194.jpg',360]];
const W=PAD*2+2*CELL_W+GAP, H=PAD*2+2*CELL_H+GAP;
const comps=[];
for(let i=0;i<items.length;i++){
  const [f,w]=items[i]; const r=Math.floor(i/2), c=i%2;
  const buf=await sharp(path.join(JPG,f)).resize({width:w}).toBuffer();
  comps.push({input:buf,left:PAD+c*(CELL_W+GAP),top:PAD+r*(CELL_H+GAP)});
}
await sharp({create:{width:W,height:H,channels:3,background:{r:255,g:255,b:255}}}).composite(comps).jpeg({quality:86}).toFile(path.join(OUT,'E1-ev1-4.jpg'));
console.log('E1-ev1-4.jpg', W+'x'+H);

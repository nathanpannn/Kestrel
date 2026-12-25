import fs from 'node:fs';
import {PI,cos,sin,mix} from './geometry.mjs';

// Closed, tangent-continuous centreline. Redistribute the samples by road
// distance so even the tightest corner has short, overlapping wall segments.
function loop(knots){
 const raw=[],n=knots.length;
 let length=0;
 for(let i=0;i<=n*90;i++){
   const j=Math.floor(i/90),t=i/90-j;
   const p=[0,1].map(k=>{
     const [a,b,c,d]=[-1,0,1,2].map(h=>knots[(j+h+n)%n][k]);
     return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
   });
   if(i)length+=Math.hypot(p[0]-raw[i-1][0],p[1]-raw[i-1][1]);
   raw.push([...p,length]);
 }
 let j=1;
 const count=4*Math.ceil(length/18);
 return Array.from({length:count},(_,i)=>{
   const d=length*i/count;
   while(raw[j][2]<d)j++;
   const a=raw[j-1],b=raw[j];
   return [0,1].map(k=>mix(a[k],b[k],(d-a[2])/(b[2]-a[2])));
 });
}
const alpine=[];
for(let z=0;z<1100;z+=5)alpine.push([0,z]);
for(let j=0;j<28;j++)alpine.push([40-40*cos(j*PI/28),1100+40*sin(j*PI/28)]);
for(let z=1100;z>-50;z-=5)alpine.push([80,z]);
for(let j=0;j<28;j++)alpine.push([40+40*cos(j*PI/28),-50-40*sin(j*PI/28)]);
for(let z=-50;z<0;z+=5)alpine.push([0,z]);
export const routes={
 alpine,
 mesa:loop([[0,0],[0,147],[-82,286],[-57,378],[59,403],[190,306],[337,374],[419,315],[392,166],[246,90],[212,-55],[123,-147],[27,-113]]),
 harbour:loop([[0,0],[0,123],[53,183],[188,190],[246,260],[332,244],[386,172],[331,107],[178,88],[132,31],[191,-40],[287,-58],[324,-121],[253,-184],[59,-179],[0,-101]])
};
fs.mkdirSync('resources/kestrel/routes',{recursive:true});
for(const [name,points] of Object.entries(routes)){
 fs.writeFileSync('resources/kestrel/routes/'+name+'.txt',points.map(p=>p.map(x=>x.toFixed(3)).join(' ')).join('\n')+'\n');
}

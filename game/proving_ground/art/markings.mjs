// Original track furniture, painted symbols, and worn asphalt details.
// This generator does not consume the seed used by trees or buildings.
import fs from 'node:fs';
import {Y,add,mul,lerp,face,box,beam,smooth,PI} from './geometry.mjs';
function rng(seed){
 return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
}
export function markings(){
 const buf=Buffer.alloc(1024*1024*4),random=rng(720);
 const ink=[21,27,34],ivory=[238,239,229],tangerine=[254,95,42];
 const font=['69996','26227','E168F','E161E','99F11','F8E1E','68E96','F1244','69696','69F16'];
 const glyphs={K:'9ACA9',S:'78E1E',T:'F4444',R:'E9EA9',M:'9FF99',F:'F8E88',P:'E9E88'};
 for(let n=0;n<16;n++){
   const pixel=(x,y,c,a=255)=>{
     x=Math.floor(x);y=Math.floor(y);
     if(x<5||x>=251||y<5||y>=251)return;
     const i=4*((Math.floor(n/4)*256+y)*1024+(n%4)*256+x);
     for(let j=0;j<3;j++)buf[i+j]=Math.max(0,Math.min(255,c[j]));
     buf[i+3]=a;
   };
   const rect=(x,y,w,h,c)=>{for(let v=y;v<y+h;v++)for(let u=x;u<x+w;u++)pixel(u,v,c)};
   const type=(s,y,w,h,c)=>{
     for(let j=0;j<s.length;j++)for(let row=0;row<5;row++){
       const bits=parseInt((font[+s[j]]||glyphs[s[j]])[row],16);
       for(let i=0;i<4;i++)if(bits&(8>>i))rect(128+((5*j+i)-(s.length*5-1)*.5)*w,y+h*row,w,h,c);
     }
   };
   if(n<3){
     for(let y=0;y<256;y++)for(let x=0;x<256;x++){
       const a=Math.sin(x*.035+y*.097)+.62*Math.sin(y*.27+x*.054);
       if(n===0){
         // Two cutouts in the same tile. The new seal follows a trowelled
         // outline. The worn patch breaks up towards the feathered edges.
         const old=x>=128,u=(x%128-64)/48,v=(y-128)/100;
         const edge=Math.pow(Math.abs(u+.052*a),5)+Math.pow(Math.abs(v+.051*u),5);
         const depth=1-edge+.06*a+.13*(random()-.5);
         if(depth>0&&(!old||depth>.45*random())){
           const rim=!old&&depth<.22;
           const c=(old?82:rim?55:71)+(old?2:3)*a+14*(random()-.5);
           pixel(x,y,[c,c+5,c+10]);
         }
       }
       if(n===1 && Math.abs(x-128-8*a)<1.4+4*random())pixel(x,y,[55,59,64]);
       if(n===2 && (Math.abs(y-120-66*Math.sin(x*.024)-a*8)<.75+2*random()||
          x>143&&Math.abs(y-112+(x-143)*.85-a*3)<1.4))pixel(x,y,[53,57,62]);
     }
   }else if(n===3){
     rect(11,9,234,238,[111,115,117]);rect(19,18,218,220,ink);
     for(let i=0;i<10;i++)rect(24,26+i*22,206,9,[100,103,102]);rect(122,19,12,218,[91,93,96]);
   }else if(n===4 || n===5 || n===6){
     for(let i=0;i<(n===6?29:450);i++){
       const x=random()*256,y=random()*256;
       const size=1+random()*(n===6?9:5);
       const c=n===4?[164,149,132]:n===5?[95,95,93]:[240,154+Math.round(random()*63),193];
       rect(x,y,size,size*.60,c);
     }
   }else if(n<10){
     rect(8,8,240,240,ink);rect(14,16,228,224,ivory);
     rect(16,192,224,36,tangerine);type(['150','100','50'][n-7],55,14,22,ink);
   }else if(n===10){
     rect(8,8,240,240,ink);
     for(let y=42;y<165;y++)for(let j=0;j<3;j++)rect(36+j*58+(165-y)*.26,y,28,1,j?ivory:tangerine);
     type('KSTR',184,8,8,ivory);
   }else if(n===11){
     type('01',22,21,40,ivory);
   }else{
     const trim=[tangerine,[61,156,227],[210,48,40],[45,166,125]][n-12];
     rect(6,6,244,244,ink);rect(15,16,226,224,ivory);rect(14,14,228,49,ink);
     type('KSTR',22,8,6,ivory);type(['17','42','08','61'][n-12],75,19,26,ink);
     rect(14,215,228,27,trim);
   }
 }
 fs.mkdirSync('resources/kestrel/meshes',{recursive:true});
 fs.writeFileSync('resources/kestrel/meshes/decals.rgba',buf);
}
// Same four sampled corners as the base ribbon, lifted a few millimetres.
// A single cutout atlas covers shoulder wear, braking markers and grid IDs.
export function dressRoad({name,m,frames,count,point,steel,black}){
 const decals=m('decals',[1,1,1,.74,0,0,1024]),rngLocal=rng(259+count);
 const urban=['quay','marina','harbour'].includes(name);
 const shoulder=m('shoulder',[...({mesa:[.296,.196,.127],verde:[.15,.172,.089],sakura:[.175,.147,.124],alpine:[.18,.18,.171]}[name]||[.193,.201,.218]),.89]);
 const asphalt=m('track',[]),rubber=m('tire line',[]),soft=m('tyre bloom',[.071,.079,.089,.72]);
 const arc=(i,h)=>{
   const a=frames[(i+count)%count].f,b=frames[(i+h+count)%count].f;
   return b[0]*a[2]-b[2]*a[0];
 };
 const curves=frames.map((_,i)=>arc(i-4,8));
 const line=frames.map((_,i)=>{
   const c=arc(i-6,12),ahead=arc(i+6,12);
   return Math.max(-4.4,Math.min(4.4,5*c-3.2*ahead))+Math.sin(2*PI*i/count*5)*.38;
 });
 // Rank maintenance sites by corner load and the approach to a drain,
 // keeping the previous per-course draw budget. No extra faces at the rim.
 const pressure=k=>smooth((Math.max(Math.abs(curves[k]),Math.abs(curves[(k+10)%count])*.95)-.056)/.51);
 const quota={cape:91,ember:91,quay:55,alpine:62,mesa:47,harbour:47,verde:87,sakura:98,marina:108};
 const sites=[];
 for(let i=0;i<count;i++){
   const metre=(i+.5)*2*PI*400/count;
   if(name==='alpine'&&metre>=780&&metre<1020)continue;
   const drain=urban&&i%4===0;
   const load=pressure(i);
   const roll=-Math.log(1-rngLocal())/(.35+load+(drain?.59:0));
   sites.push({i,roll,load,drain});
 }
 const wear=new Map();
 for(const site of sites.sort((a,b)=>a.roll-b.roll)){
   if(wear.size>=(quota[name]??Math.round(.12*count)))break;
   if(!wear.has((site.i+1)%count)&&!wear.has((site.i+count-1)%count))wear.set(site.i,site);
 }
 const marked=(tile,a,b,c,d,up,old=false)=>{
   const k=decals.v.length;
   face(decals,a,b,c,d,up);
   for(let j=k;j<decals.v.length;j+=8){
     const u=.056+.888*decals.v[j+6];
     decals.v[j+6]=((tile%4)+(tile===0?(Number(old)+u)*.5:u))/4;
     decals.v[j+7]=(Math.floor(tile/4)+.056+.888*decals.v[j+7])/4;
   }
 };
 const boards=new Map();
 let last=-100;
 for(let i=0;i<count;i++){
   const turn=curves[i];
   if(Math.abs(turn)<.38||Math.abs(curves[(i+count-1)%count])>=.38||i-last<38)continue;
   last=i;
   for(let j=0;j<3;j++)boards.set((i-33+j*11+count)%count,{side:-Math.sign(turn),tile:7+j});
 }
 return (i,ice)=>{
   const next=(i+1)%count;
   const q=(t,s,h)=>lerp(point(i,s,h),point(next,s,h),t);
   const patch=(tile,x,y,width,h,level=.016,old=false)=>{
     const a=x-width/2,b=x+width/2;
     marked(tile,q(y+h,a,level),q(y+h,b,level),q(y,b,level),q(y,a,level),Y,old);
   };
   if(!ice){
     face(asphalt,point(i,-9.96,.009),point(i,9.96,.009),point(next,9.96,.009),point(next,-9.96,.009),Y);
     const site=wear.get(i);
     if(site){
       const side=rngLocal()<.5?-1:1;
       const x=site.drain?side*7.04:line[i]+side*(.72+1.52*rngLocal());
       const tile=rngLocal()<.23+.32*site.load?0:rngLocal()<.38?1:2;
       const width=tile===1?.83:1.26+1.1*rngLocal();
       const h=.29+.42*rngLocal();
       patch(tile,x,.06+(.86-h)*rngLocal(),width,h,.016,rngLocal()<.65);
     }
     // Two faint merged bands spread into the apex, with a gradual taper.
     const w=pressure(i),v=pressure(next);
     if(w+v>.01)for(const s of [-1,1]){
       const l=line[i]+s*.79,r=line[next]+s*.79,a=.39*w+.007,b=.39*v+.007;
       face((w+v)>.98?rubber:soft,point(i,l-a,.012),point(i,l+a,.012),point(next,r+b,.012),point(next,r-b,.012),Y);
     }
   }
   for(const s of [-1,1]){
     const rough=9.04+.09*Math.sin(i*2+s);
     face(shoulder,point(i,s*rough,.021),point(i,s*9.92,.021),point(next,s*9.92,.021),point(next,s*(9.04+.09*Math.sin(next*2+s)),.021),Y);
     if(i%4===0&&urban)patch(3,s*9.34,.43,.53,.17,.026);
     else if(i%3===0)patch(name==='sakura'?6:4,s*8.99,.02,1.13,.94,.041);
     else if(i%6===1)patch(5,s*8.42,.06,.78,.88,.041);
   }
   if(i===count-3)patch(11,3.85,.24,1.36,.5,.026);
   const sign=boards.get(i);
   if(sign||i%57===24){
     const {side,tile}=sign||{side:i%2?1:-1,tile:10};
     const r=side*10.43;
     beam(steel,point(i,r,.91),point(i,r,2.09),.093);
     const p=(x,y)=>point(i,r+x,y,-.21);
     marked(tile,p(-.75,2.75),p(.75,2.75),p(.75,1.53),p(-.75,1.53),-1);
   }
 };
}

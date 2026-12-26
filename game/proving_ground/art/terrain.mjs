import {Y,add,face,cos,sin,tau,lerp} from './geometry.mjs';

// A connected lip, drainage channel and tapering back slope. Drop both ends
// below grade where the channel runs into a district or a paved apron.
// These distances are outside the rail and never modify the driving surface.
export function roadBanks(ctx){
 const {m,name,count,point,clearance}=ctx;
 if(['harbour','marina','quay'].includes(name))return;
 const dry=name==='mesa',coast=name==='cape',rock=name==='alpine';
 const stone=m('verge gravel',dry?[.392,.195,.079,.89]:coast?[.364,.294,.18,.87]:[.207,.203,.155,.93]);
 const wet=m('drain bed',dry?[.269,.104,.043,.96]:[.081,.071,.048,.79]);
 const grass=m('bank turf',dry?[.467,.238,.096,.946]:rock?[.124,.156,.064,.94]:
   coast?[.241,.205,.068,.93]:name==='ember'?[.146,.12,.049,.93]:[.094,.145,.043,.97]);
 const finish=markGround(ctx,[stone,wet,grass]);
 for(const side of [-1,1]){
   const rows=Array.from({length:count},(_,i)=>{
     if(i<20||i>count-16)return;
     const phase=side*2.9+i*.137,meander=.58*sin(phase)+.38*cos(.413*i+side);
     const at=(u,y)=>point(i,side*u,y);
     const row=[at(10.21,-.06),at(10.46,.123),at(10.98+.13*meander,.012),
       at(12.27+.67*meander,.38+.227*meander),at(14.54+.85*meander,-.11)];
     const [x,,z]=row[3];
     if(ctx.reserved(x,z,1.85)||name==='ember'&&Math.abs(z-160)<34&&Math.abs(x)<20)return;
     if(name==='verde'&&side>0&&Math.abs(i/count*3315-945)<144)return;
     if(row.some(([a,,b])=>clearance(a,b)<10.05))return;
     return row;
   });
   for(const [i,row] of rows.entries()){
     if(!row)continue;
     if(!rows[i-1]||!rows[i+1])for(const p of row)p[1]=-.061;
     if(!rows[i-1])continue;
     // Scour appears where a high bank drains into a low channel. Leave the rail
     // and the road untouched. Reuse the verge material at exposed breaks.
     const exposure=sin(row[3][0]*.23+row[3][2]*.085)+.48*cos(i*.83);
     const runoff=row[3][1]>.4&&exposure>.55;
     const bare=dry||rock||coast&&exposure<-.18;
     const skirt=coast&&exposure<-.81?stone:grass;
     for(const [k,g] of [stone,wet,runoff?wet:bare?stone:grass,skirt].entries()){
       face(g,rows[i-1][k],row[k],row[k+1],rows[i-1][k+1],Y);
     }
   }
   // A few rough clasts along the drainage lip, anchored to the same bank.
   for(let i=22;i<rows.length-17;i+=7){
     const row=rows[i];if(!row||row[1][1]<0)continue;
     const tone=sin(i*.721+side);
     if(tone<-.35)continue;
     const p=lerp(row[1],row[2],.52+.18*tone);
     scree(stone,p,.14+.06*tone,.065+.049*tone,side*i);
     if(coast&&tone>.3)scree(stone,row[3],.24+.16*tone,.18+.12*tone,i*.13);
   }
 }
 finish();
}

// Capture only indices emitted in this scope. Other uses of a shared
// material (roofs, headwalls or scattered stones) do not support plants.
export function markGround(ctx,groups){
 const ranges=groups.map(g=>[g,g.i.length]);
 return ()=>{
   const faces=ctx.support??=[];
   for(const [g,start] of ranges){
     for(let i=start;i<g.i.length;i+=3){
       const corners=g.i.slice(i,i+3).map(k=>add(g.origin,g.v.slice(k*8,k*8+3)));
       faces.push({material:g.name,index:i/3,corners});
     }
   }
 };
}

export function terrainHeight(faces){
 const bins=new Map(),cell=x=>Math.floor(x/16),key=(x,z)=>x*65536+z;
 for(const {material,index,corners:[a,b,c]} of faces){
   const [ax,ay,az]=a,bx=b[0]-ax,bz=b[2]-az,cx=c[0]-ax,cz=c[2]-az;
   const den=bx*cz-bz*cx;
   if(Math.abs(den)<1e-6)continue;
   const slope=Math.hypot(((b[1]-ay)*cz-(c[1]-ay)*bz)/den,((c[1]-ay)*bx-(b[1]-ay)*cx)/den);
   const sample=(x,z)=>{
     const u=((x-ax)*cz-(z-az)*cx)/den,w=((z-az)*bx-(x-ax)*bz)/den;
     if(u<0||w<0||u+w>1)return;
     return {y:ay+(b[1]-ay)*u+(c[1]-ay)*w,material,index,slope};
   };
   for(let x=cell(Math.min(ax,b[0],c[0]));x<=cell(Math.max(ax,b[0],c[0]));x++){
     for(let z=cell(Math.min(az,b[2],c[2]));z<=cell(Math.max(az,b[2],c[2]));z++){
       const k=key(x,z);
       if(!bins.has(k))bins.set(k,[]);
       bins.get(k).push(sample);
     }
   }
 }
 const base={y:0,material:'floor',index:-1,slope:0};
 function hit(x,z){
   let best=base;
   for(const sample of bins.get(key(cell(x),cell(z)))||[]){
     const h=sample(x,z);
     if(h&&h.y>best.y)best=h;
   }
   return best;
 }
 const height=(x,z)=>hit(x,z).y;
 height.hit=hit;
 return height;
}

// Refine only the triangle spanning a crease. Midpoints catch ridges
// that miss the centre. Keep the original centre covered by child faces.
function drape(ctx,g,a,b,c,lift,depth=0){
 const points=[a,b,c],mid=points.map((v,i)=>lerp(v,points[(i+1)%3],.5));
 const center=lerp(mid[0],c,1/3);
 let error=0;
 for(const p of [...mid,center]){
   const hit=ctx.height.hit(p[0],p[2]);
   if(hit.slope>3.73)return; // No litter on walls steeper than 75 degrees.
   const y=hit.y+lift;
   error=Math.max(error,Math.abs(p[1]-y));
   p[1]=y;
 }
 if(error<.037||depth===4){
   face(g,a,b,c,null,Y);
   return;
 }
 for(let i=0;i<3;i++)drape(ctx,g,points[i],mid[i],mid[(i+2)%3],lift,depth+1);
 drape(ctx,g,...mid,lift,depth+1);
}

export function litter(ctx,g,points,lift=.017){
 const corners=points.map(([x,,z])=>[x,ctx.height(x,z)+lift,z]);
 drape(ctx,g,...corners,lift);
}

// Small non-circular patches of litter densest at the stem. Drape every
// vertex over the bank instead of leaving a floating horizontal decal.
export function rootShade(ctx,[x,,z],r){
 const pink=ctx.name==='sakura',autumn=ctx.name==='ember';
 const g=autumn?ctx.m('maple litter',[.164,.065,.023,.94]):
   pink?ctx.m('root loam',[.086,.061,.041,.97]):ctx.m('pine litter',[.124,.081,.039,.92]);
 const at=(k,d)=>{
   const a=k*tau/7+x*.11,u=x+d*cos(a),w=z+.83*d*sin(a);
   return [u,0,w];
 };
 const rim=k=>at(k,r*(1+.17*cos(k*tau*3/7+z)));
 for(let k=0;k<7;k++){
   const start=g.i.length/3,points=[at(0,0),rim(k),rim(k+1)];
   litter(ctx,g,points);
   if(ctx.patches)ctx.patches.push({start,end:g.i.length/3,points});
 }
 if(autumn||pink){
   const leaves=pink?ctx.m('fallen blossom',[.79,.435,.476,.79]):ctx.m('ochre leaf',[.51,.173,.018,.94]);
   for(const k of [1,3,5]){
     const p=at(k,r*(.62+.19*cos(x+k)));
     litter(ctx,leaves,[add(p,[-.09,0,0]),add(p,[0,0,.10]),add(p,[.17,0,-.06])],.034);
   }
 }
}

// Chipped angular clasts partly buried in the toe of an eroding slope.
export function scree(g,p,r,h,a){
 const at=k=>add(p,[cos(a+k*tau/5)*r,-.14*h-.052,.7*sin(a+k*tau/5)*r]);
 const peak=add(p,[.35*r*cos(a),h,.31*r*sin(a)]);
 for(let k=0;k<5;k++)face(g,at(k),at(k+1),peak,null,Y);
}

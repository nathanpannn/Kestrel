import {Y,add,face,cos,sin,tau,lerp,sat,smooth,sub} from './geometry.mjs';

// World-space fields sampled by banks, talus, roots and crowns. The same
// drainage basin continues across cell seams. Steep faces shed rain, while
// low concave ground retains it. A maintained apron has a hard height cap.
export function site(ctx,[x,,z],hit=ctx.height?.hit(x,z),distance=ctx.clearance(x,z)){
 const slope=hit?.slope??0,height=hit?.y??0;
 const basin=.5+.27*sin(.057*x+.039*z+.66*sin(.13*z))+.23*cos(.084*z-.021*x);
 const wind=sat(.48+.24*sin(.035*x+.016*z)+.21*cos(.058*z-.021*x)+.014*height);
 const rock=sat(.61*slope+.16*wind+(/shale|stone|gravel|chalk/.test(hit?.material??'')?.31:0));
 const water=sat(.16+.72*basin-.33*slope-.019*height-.11*wind);
 const soil=({mesa:.19,cape:.48,ember:.94,sakura:.87,verde:.95,alpine:.62})[ctx.name]??.31;
 const managed=ctx.reserved?.(x,z,1)||distance<12;
 const room=smooth((distance-11)/8)*(managed?.24:1);
 const growth=sat(soil*(.53+.74*water)*(1-.64*rock)*(.65+.35*room));
 return {height,slope,wind,rock,water,room,growth};
}

// Embed a weathered plinth at the four actual corners, including where
// one end of the wall lands on a slope and the other reaches the floor.
export function footing(ctx,g,corners,center){
 const rows=corners.map(p=>{
   const ground=site(ctx,p);
   const y=ground.height;
   return [[p[0],y-.09,p[2]],[p[0],y+.18+.28*ground.water,p[2]]];
 });
 for(let i=0;i<rows.length;i++){
   const [lo,hi]=rows[i],[next,top]=rows[(i+1)%rows.length];
   face(g,lo,next,top,hi,sub(lo,center));
 }
}

// A connected lip, drainage channel and tapering back slope. Drop both ends
// below grade where the channel runs into a district or a paved apron.
// These distances are outside the rail and never modify the driving surface.
export function roadBanks(ctx){
 const {m,name,count,point,clearance}=ctx;
 if(['harbour','marina','quay'].includes(name))return;
 const dry=name==='mesa',coast=name==='cape',rock=name==='alpine';
 const stone=m('verge gravel',dry?[.392,.195,.079,.89]:coast?[.364,.294,.18,.87]:[.207,.203,.155,.93]);
 const wet=m('drain bed',dry?[.316,.147,.063,.96]:[.121,.114,.081,.86]);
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
     const rise=row[3][1]-row[2][1];
     const land=site(ctx,row[3],{y:row[3][1],slope:Math.max(0,rise/1.31)},12.27);
     const runoff=rise>.24&&land.water>.51&&!dry;
     const bare=dry||land.rock>.34||rock&&land.growth<.39;
     const skirt=land.growth<.25&&land.wind>.47?stone:grass;
     const channel=runoff||land.water>.39&&rise<.32?wet:stone;
     for(const [k,g] of [stone,channel,runoff?wet:bare?stone:grass,skirt].entries()){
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

// Independent of the forest random stream. Broader slopes appear in groups
// with low ground between them. The taper at each end intersects the base
// sheet so there are no exposed vertical ends at a building or access gap.
export function outcrops(ctx,coast,plants){
 const {name,m,point,count,stations,clearance,reserved}=ctx;
 const cape=name==='cape',woods=name==='ember';
 const soil=cape?m('chalk seam',[.358,.276,.159,.93]):woods?
   m('leaf duff',[.156,.088,.033,.96]):m('dry wash',[.303,.124,.051,.94]);
 const grass=cape?m('rough verge',[.216,.228,.083,.95]):woods?
   m('moss',[.137,.146,.059,.96]):m('sand drift',[.55,.35,.196,.913]);
 const rock=cape?m('limestone bank',[.438,.351,.229,.93]):woods?
   m('shale',[.217,.195,.16,.915]):m('clay wash',[.388,.178,.081,.96]);
 const finish=markGround(ctx,[soil,grass,rock]);
 for(const s of [-1,1]){
   let prev;
   for(let i=22;i<count-17;i++){
     const d=stations[i],p=(u,y,t=0)=>point(i,u*s,y,t);
     const [x,,z]=p(19,0);
     const bridge=woods&&d>126&&d<197;
     const shelf=cape&&(s<0&&d>145&&d<301||s>0&&d>1180&&d<1382);
     const wash=name==='mesa'&&s>0&&d>596&&d<717;
     const focus=shelf||bridge||wash;
     const wave=sin(.081*x+.047*z)+.51*cos(.146*z-.061*x);
     const rubble=cos(.319*x+.092*z)+.32*sin(.49*z);
     // Mesa fans lie across, not along, the wash. The shallow trough bends
     // out to the rock shelf as deposition alternates from side to side.
     const dune=name==='mesa',u=18+1.44*wave+.41*rubble;
     const low=shelf&&s<0&&(d>173&&d<202||d>248&&d<274);
     const relief=bridge?.29:low?.126:cape?.61:.42;
     const h=relief*(.82+.24*wave+.16*rubble);
     const row=dune?[p(12.8,-.11),p(u-2.2,h*.86),p(u-.48,.061),p(u+1.05,.045),
       p(u+3.32,h),p(26+.52*wave,h*.41),p(31+rubble,-.14)]:
       [p(12.73,-.105),p(15+.58*wave,h*.37),p(u,h*.63),p(u+.62,h),
        p(22+.66*wave,h*.89),p(25+.78*rubble,h*.36),p(29+wave,-.16)];
     const blocked=i===count-18||woods&&!bridge||(!focus&&wave<-.52)||reserved(x,z,5.2)||
       row.some(([a,,b])=>clearance(a,b)<11.8||cape&&a<coast(b)+1.2);
     if(blocked&&!prev)continue;
     if(blocked||!prev)for(const v of row)v[1]=-.093;
     if(prev){
       const groups=dune?[rock,rock,soil,rock,grass,grass]:
         [soil,woods?soil:grass,rock,rubble>.08?rock:grass,grass,wave<0?soil:grass];
       for(const [k,g] of groups.entries())face(g,prev[k],row[k],row[k+1],prev[k+1],Y);
       if(bridge&&prev[3][1]>0&&row[3][1]>0&&wave>-.53){
         const g=ctx.m('oak root',[.105,.056,.028,.92]);
         const foot=lerp(row[3],prev[3],.71);
         // Traces of exposed roots taper into the cut. Bury the far end in
         // the moss, and vary the root direction with the ledge.
         const top=add(foot,[0,.096,0]);
         const end=lerp(prev[2],row[2],.58+.24*wave);
         face(g,lerp(foot,row[3],.07),top,end,null,Y);
         face(g,lerp(foot,prev[3],.16),top,end,null,Y);
       }
       if(!blocked&&row[3][1]>0&&rubble>-.52&&!low){
         if(plants&&wave>.05)for(let j=0;j<3;j++){
           const q=lerp(row[4],row[5],.22*(j+1));
           plants.tuft(add(q,[0,-.04,0]),.42+.22*wave+.09*j,1.11+.31*rubble,j%2,i*1.67+j);
         }
         const size=(dune?.39:cape?.51:.26)*(.95+.27*rubble);
         for(let j=0;j<(dune?6:3);j++){
           const q=lerp(row[dune?4:3],row[dune?2:4],j/(dune?6:3));
           const r=size*(1-j*.137);
           scree(j%3?rock:soil,q,r,r*.57,i+j);
         }
       }
     }
     prev=blocked?null:row;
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

export function terrainHeight(faces,baseLevel=0){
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
 const base={y:baseLevel,material:'floor',index:-1,slope:0};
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
 const rim=k=>at(k,r*(1+.17*cos(k*tau*3/7+z)+(pink?.31*sin(k*tau*2/7+x):0)));
 for(let k=0;k<7;k++){
   const start=g.i.length/3,points=[at(0,0),rim(k),rim(k+1)];
   litter(ctx,g,points);
   if(ctx.patches)ctx.patches.push({start,end:g.i.length/3,points});
 }
 if(autumn||pink){
   // Tapered buttress roots follow the local slope and merge into the
   // litter at the far end. Omit them on bare cliffs or vertical faces.
   const roots=ctx.m('oak root',[.105,.056,.028,.92]);
   for(const k of [0,2,5]){
     const tip=at(k,r*(.81+.27*cos(k+x)));
     const h=ctx.height.hit(tip[0],tip[2]);
     if(h.slope>.48||Math.abs(h.y-ctx.height(x,z))>r*.15)continue;
     tip[1]=h.y+.015;
     const base=at(k,.23*r),high=[base[0],ctx.height(base[0],base[2])+.17*r,base[2]];
     const side=j=>{
       const [u,,v]=at(k+j*.45,.18*r);
       return [u,ctx.height(u,v)+.026,v];
     };
     face(roots,side(-1),high,tip,null,Y);
     face(roots,side(1),high,tip,null,Y);
   }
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

// Cape Sol. The ocean follows the headland on the negative X side. The
// visible shelf ends above the water and the racing surface stays dry.
import {Y,add,mul,grid,face,pipe,lathe,box,obox,beam,cos,sin,mix,tau} from './geometry.mjs';
import {ocean,breakers,shelter} from './water.mjs';
import {nursery} from './plants.mjs';
import {outcrops,terrainHeight,footing} from './terrain.mjs';

export function cape(ctx){
 const {m,frames,point,count,rand,paint,steel,black,accent,glow,glass,clearance,reserved}=ctx;
 const plants=nursery(ctx);
 const water=m('water',[.018,.237,.341,.148,.24,0,16]);
 const chalk=m('ridge chalk',[.603,.437,.286,.91]),ochre=m('ridge amber',[.411,.208,.098,.884]);
 const grass=m('ridge maquis',[.178,.207,.077,.917]),pale=m('limestone',[.782,.619,.408,.947]);
 const earth=m('limestone bank',[.438,.351,.229,.93]),floor=m('floor',[.273,.26,.129,.938]);
 const white=m('limewash',[.813,.754,.62,.798]),tile=m('oxide',[.574,.113,.044,.757]);
 const coral=m('coral',[.806,.224,.083,.63]),blue=m('cobalt',[.024,.126,.251,.475,.18]);
 const green=m('juniper',[.041,.111,.042,.991]);
 const silver=m('sailcloth',[.841,.861,.819,.644]),signal=m('signal red',[.814,.04,.022,.34,.19]);
 const ca=t=>cos(tau*t),sa=t=>sin(tau*t);
 const free=(x,z,r)=>clearance(x,z)>r+11&&!reserved(x,z,r);
 const coast=z=>-44+5*cos(z*.032)+4*sin(z*.061)+8*sin(z*.011)+6*cos(z*.0049);
 const north=673,south=-388,far=1510;
 const shore=(u,y,z)=>[coast(z)-u,y,z];
 const slice=t=>mix(south,north,t);
 grid(floor,25,116,(u,v)=>shore(-u*(far-coast(slice(v))),-.047,slice(v)),Y);
 outcrops(ctx,coast,plants);
 ctx.height=terrainHeight(ctx.support,-.047);
 ocean(water,coast,south,north,far);
 const surf=m('spindrift',[.614,.754,.69,.403]);
 const wet=m('wet chalk',[.18,.127,.085,.397,.043]);
 for(let i=0;i<116;i++){
   const a=slice(i/116),b=slice((i+1)/116);
   // Shared waterline and a dark undercut. Recess the seams from the crest.
   const tide=z=>shore(.62,-.844+.075*cos(z*.067),z);
   face(i%6?chalk:ochre,shore(0,-.047,a),shore(0,-.047,b),tide(b),tide(a),[-1,0,0]);
   face(wet,tide(a),tide(b),shore(1,-1.42,b),shore(1,-1.42,a),[-1,0,0]);
   if(cos(.071*a)+.69*sin(.143*a)>.28){
     // Small pools of foam join the dark intertidal lip in exposed coves.
     const wave=(t,r)=>add(mul(shore(r,-1.14,a),1-t),mul(shore(r,-1.14,b),t));
     face(surf,wave(.03,.79),wave(.42,.87),wave(.46,1.52+.52*sin(i)),wave(.14,1.29),Y);
     face(surf,wave(.49,.84),wave(.61,.89),wave(.57,1.21),null,Y);
   }
 }
 // Keep the v1.6 scenery stream in sync after replacing the random
 // offshore triangles (eight wavelets, four samples per wavelet).
 for(let i=0;i<116*8*4;i++)rand(0,1);
 // Isolated eroded stacks. Each ring shares its footprint with adjacent
 // strata, but has independent fissures and a gently tilted crown.
 function headland(x,z,rx,rz,h,limestone=true){
   if(limestone)shelter(ctx,x,z,rx*.81,rz*.81);
   const base=rand(0,tau),slope=rand(-.17,.17),N=12;
   const ribs=Array.from({length:N},(_,j)=>{
     const a=base+tau*j/N,w=rand(.78,1);
     return [w*cos(a),w*sin(a),rand(.91,1.035)];
   });
   const profile=limestone?[[0,1],[.33,.78],[.38,.87],[.76,.741],[.83,.71],[.99,.64]]:
                          [[0,1],[.46,.79],[.72,.55],[.9,.312],[1,.13]];
   let prev;
   for(const [tier,[height,radius]] of profile.entries()){
     const row=ribs.map(([a,b,w],k)=>{
       const r=radius*(.92+.08*sin(3*k+tier*.9));
       return [x+rx*(a*r+.1*height),mix(-2.18,h,height*(w+slope*a)),z+rz*b*r];
     });
     if(prev&&h<9&&limestone&&prev.some(v=>v[1]<-1.17)&&row.some(v=>v[1]>-1.17))
       breakers(ctx,x,z,rx,rz,row,prev);
     if(prev)for(let k=0;k<N;k++){
       const next=(k+1)%N;
       const g=limestone?(tier===2||tier===4?ochre:k%4?chalk:earth):(tier>2?grass:k%3?earth:chalk);
       face(g,prev[k],prev[next],row[next],row[k],-1);
     }
     prev=row;
   }
   for(let k=0;k<N;k++)face(grass,prev[k],prev[(k+1)%N],[x+.12*rx,h*1.06,z],null,Y);
 }
 for(let j=0;j<54;j++){
   const x=rand(995,1370),z=rand(-630,887);
   headland(x,z,rand(120,229),rand(119,251),rand(75,216),false);
 }
 for(let j=0;j<19;j++){
   const x=rand(-898,-479),z=rand(-582,772);
   if(z>65&&z<272)continue;
   headland(x,z,rand(43,153),rand(34,115),rand(21,108));
 }
 for(let j=0;j<52;j++){
   const z=rand(south,north),x=coast(z)-rand(4,28);
   if(Math.abs(z-215)<25)continue;
   headland(x,z,rand(3,12),rand(4,14),rand(.17,4.8));
 }

 function lighthouse(x,z){
   const p=(y,r=0,t=0)=>[x+r*ca(t),y,z+r*sa(t)];
   headland(x,z,19,20,4.9);
   lathe(earth,p(0),Y,[[-1.8,8],[4.85,7.6],[5.22,7.6],[5.24,.03]],32);
   lathe(white,p(0),Y,[[5.2,4.7],[6.1,4.6],[6.55,4.25],[13,3.9],[22,3.4],[31.4,2.96]],32);
   for(const y of [10,18,26]){
     const r=4.27-.052*(y-6.55);
     pipe(signal,p(y),p(y+3.12),r+.064,r-.093,32);
   }
   for(let i=0;i<10;i++){
     const y=7.94+i*2.38,t=i*.186,r=4.35-.053*(y-6.55);
     pipe(blue,p(y,r-.22,t),p(y,r+.037,t),.494,.494,12,true);
     pipe(glass,p(y,r+.037,t),p(y,r+.06,t),.337,.337,12,true);
   }
   lathe(blue,p(0),Y,[[31.23,3.12],[32.4,4.29],[32.89,4.3],[32.89,2],[33.79,2.01]],32);
   pipe(glow,p(33.72),p(37.94),1.33,1.34,16,true);
   for(let i=0;i<20;i++){
     const t=i/20;
     pipe(black,p(32.8,4.02,t),p(34.37,4.02,t),.065,.065,6);
     for(const h of [33.64,34.33])beam(steel,p(h,4.02,t),p(h,4.02,t+.05),.087);
     if(!(i%2))pipe(blue,p(33.7,1.93,t),p(38.1,1.93,t),.105,.105,6);
   }
   for(let j=0;j<4;j++)pipe(silver,p(34.13+j*.953),p(34.23+j*.953),1.383,1.383,16);
   lathe(signal,p(0),Y,[[37.9,2.61],[38.3,2.61],[39.81,.86],[39.99,.36]],24);
   pipe(steel,p(39.89),p(42.71),.142,.06,8);
 }
 lighthouse(-42,215);

 // A small regatta rounds the cape. Quadratic sections form the gunwales.
 // The jib is set on the other tack and the luff rises alongside the mast.
 function cutter(x,z,t,h,colour){
   const p=(u,y,v)=>[x+h*(u*ca(t)+v*sa(t)),-1.18+h*y,z+h*(v*ca(t)-u*sa(t))];
   const hull=(u,k,s)=>p(s*(1-u**4)*[.088,.129,.125][k],[-.018,.063,.099][k]+u*u*.017,u*.49);
   for(let j=0;j<14;j++){
     const a=j/7-1,b=a+1/7;
     for(const s of [-1,1])for(let k=0;k<2;k++)
       face(k?silver:colour,hull(a,k,s),hull(b,k,s),hull(b,k+1,s),hull(a,k+1,s),mul([ca(t),0,-sa(t)],s));
     face(white,hull(a,2,-1),hull(b,2,-1),hull(b,2,1),hull(a,2,1),Y);
   }
   pipe(steel,p(0,.069,.02),p(0,1.31,.02),.13,.064,6);
   beam(steel,p(0,.165,.023),p(.15,.19,-.441),.106);
   for(const jib of [true,false]){
     const sail=(u,v)=>p((jib?-.16:.15)*(u*.74+.4*sin(Math.PI*u))*(1-v),.191+v*1.098,
                             (1-v)*((jib?.44:-.421)*u+(jib?.06:0))+.019);
     for(const side of [-1,1]){
       const normal=mul([ca(t),0,-sa(t)],side);
       for(const [v,w] of [[0,.18],[.18,.288],[.288,.686],[.686,.743],[.743,.999]]){
         for(let i=0;i<4;i++){
           const a=i*.25,b=a+.25;
           face(v===.686||v===.18?colour:silver,sail(a,v),sail(a,w),sail(b,w),sail(b,v),normal);
         }
       }
       face(surf,p(side*.077,.044/h,-.27),p(side*.32,.044/h,-1.02),p(side*.27,.044/h,-.886),null,Y);
     }
   }
 }
 for(let j=0;j<17;j++){
   const z=-324+j*56+rand(-9,9);
   cutter(coast(z)-rand(55,131),z,rand(-.26,.26),rand(13,26),[accent,coral,blue][j%3]);
 }
 for(let j=0;j<10;j++){
   const northbound=j<5;
   cutter(85+(j%5)*107+rand(-32,31),northbound?rand(704,766):rand(-485,-420),rand(.12,.35),rand(21,32),j%2?blue:signal);
 }

 // Three deep arcades span the valley. The centre arch carries a full
 // carriageway beneath its spring line, with masonry on the soffit too.
 const bridge=381;
 const {r:along,f:across}=frames[bridge];
 const aqueduct=(x,y,z=0)=>point(bridge,x,y,z);
 const wall=(g,x,y,z,w,h,d)=>obox(g,aqueduct(x,y,z),mul(along,w*.5),mul(Y,h*.5),mul(across,d*.5));
 for(let bay=-3;bay<=3;bay++){
   const x=bay*30;
   const arch=(i,r,z)=>aqueduct(x-r*cos(i*tau/44),6.55+r*sin(i*tau/44),z);
   for(let i=0;i<22;i++){
     for(const side of [-1,1]){
       const front=mul(across,side);
       const rim=(j,r)=>arch(j,r,side*2.42);
       const top=j=>aqueduct(x-14.93*cos(j*tau/44),22.1,side*2.27);
       face(chalk,arch(i,14.93,side*2.27),arch(i+1,14.93,side*2.27),top(i+1),top(i),front);
       face(i%2?pale:white,rim(i,13.41),rim(i+1,13.41),rim(i+1,14.995),rim(i,14.995),front);
     }
     face(earth,arch(i,13.41,-2.42),arch(i+1,13.41,-2.42),arch(i+1,13.41,2.42),arch(i,13.41,2.42),[0,-1,0]);
   }
   wall(earth,x,22.52,0,30.01,1,5.13);
   for(const side of [-1,1]){
     wall(pale,x,23.41,side*2.14,30,1.27,.47);
     wall(ochre,x,24.19,side*2.14,30,.36,.64);
     for(let i=-12;i<=12;i+=6)wall(chalk,x+i,23.68,side*2.16,.79,1.62,.79);
   }
 }
 for(let i=-4;i<4;i++){
   const x=i*30+15;
   wall(chalk,x,3.22,0,3.38,6.79,4.88);
   wall(earth,x,.83,0,4.36,1.85,5.37);
   wall(pale,x,6.29,0,4.13,.85,5.5);
   wall(ochre,x,5.79,0,3.74,.36,5.19);
   wall(chalk,x,12.25,0,.21,11.43,4.81);
 }
 // Limestone bluffs anchor the piers at each outer abutment.
 for(const s of [-1,1]){
   const [x,,z]=aqueduct(s*109,0);
   headland(x,z,38,36,26.7);
 }
 const inValley=(x,z,w)=>Math.abs((x-frames[bridge].p[0])*across[0]+(z-frames[bridge].p[2])*across[2])<w+6
   &&Math.abs((x-frames[bridge].p[0])*along[0]+(z-frames[bridge].p[2])*along[2])<w+123;

 // Stepped fishing village. Each frontage follows a local axis, allowing
 // terra-cotta eaves and blue wooden shutters to catch the afternoon sun.
 function casa(root,angle,w,d,h,detail){

   const east=[ca(angle),0,sa(angle)],out=[-sa(angle),0,ca(angle)];
   const q=(a,b,c)=>add(root,add(mul(east,a),add([0,b,0],mul(out,c))));
   const p=(g,a,b,c,dx,dy,dz)=>obox(g,q(a,b,c),mul(east,dx*.5),mul(Y,dy*.5),mul(out,dz*.5));
   const hue=rand(0,1),facade=hue<.75?white:hue<.89?pale:paint;
   const shutters=rand(0,1)<.5?blue:accent;
   const roof=hue>.45?tile:coral;
   const a=w/2,b=d/2,peak=d*.24;
   p(facade,0,h/2-.06,0,w,h+.14,d);
   p(shutters,0,.356,0,w+.11,.806,d+.11);
   const foot=m('damp base',[.294,.242,.173,.72]);
   p(foot,0,.132,0,w+.24,.31,d+.24);
   if(detail){
     p(earth,0,.045,b+.242,w+.61,.18,.49);
     p(foot,0,h-.22,b+.04,w+.16,.291,.12);
     for(let j=0;j<6;j++){
       const u=(j/6-.47)*w,v=.31+.13*sin(root[0]+j*1.42);
       face(foot,q(u-.38,.19,b+.069),q(u+.48,.19,b+.069),q(u+.16,v+.1,b+.069),q(u-.2,v,b+.069),out);
     }
   }
   for(const s of [-1,1]){
     const u=s*(b+.46),v=a+.42;
     face(roof,q(-v,h-.15,u),q(v,h-.15,u),q(v,h+peak,0),q(-v,h+peak,0),Y);
     face(facade,q(s*a,h,b),q(s*a,h,-b),q(s*a,h+peak,0),null,mul(east,s));
     p(roof,0,h-.158,u,w+.84,.28,.16);
     if(detail)p(blue,0,h-.32,u*.931,w+.42,.095,.11);
     for(const i of [-1,1]){
       const u=i*.23*d;
       for(let j=1;j<h-1;j+=3.49){
         const f=q(s*(a+.025),j,u);
         const g=q(s*(a+.025),j+1.72,u);
         const l=mul(out,.72);
         face(glass,add(f,l),add(g,l),add(g,mul(l,-1)),add(f,mul(l,-1)),mul(east,s));
       }
     }
   }
   p(white,-w*.27,h+peak*.56,d*.18,1,peak*1.23,1.19);
   p(roof,-w*.27,h+peak*1.19,d*.18,1.22,.29,1.29);
   const n=Math.max(2,Math.round(w/3));
   for(let j=0;j<n;j++){
     const u=w*((j+.5)/n-.5);
     for(let k=0;k<h-2.99;k+=3.49){
       const door=k===0&&j===0;
       const pane=(l,bottom,right,top)=>[q(l,bottom,b+.035),q(l,top,b+.035),q(right,top,b+.035),q(right,bottom,b+.035)];
       face(door?shutters:glass,...pane(u-.64,door?0:k+.84,u+.64,k+2.55),out);
       if(!detail)continue;
       p(pale,u,k+2.69,b+.106,1.82,.18,.41);
       for(const j of [-1,1]){
         const l=u+.63*j,r=u+.72*j;
         face(foot,q(l,k+.81,b+.04),q(l,k+2.57,b+.04),q(r,k+2.57,b+.19),q(r,k+.81,b+.19),out);
       }
       if(door)continue;
       for(const side of [-1,1])p(shutters,u+side*.95,k+1.69,b+.107,.511,1.64,.128);
       p(paint,u,k+1.69,b+.083,.066,1.64,.058);
       if(k>0&&j===1){
         p(pale,u,k+.67,b+.415,2.41,.19,.88);
         p(black,u,k+1.71,b+.865,2.45,.072,.077);
         for(let a=-1;a<=1;a+=.5)p(black,u+a,k+1.17,b+.865,.049,1.1,.059);
       }
     }
   }
 }

 const homes=[];
 function lot(x,z,angle,h,grade,detail){
   const w=rand(8.4,13.4),d=rand(6.8,10.2);
   if(!free(x,z,12.1)||inValley(x,z,11)||homes.some(([a,b])=>Math.hypot(a-x,b-z)<15))return;
   if(grade>0){
     box(earth,[x,grade*.5-.12,z],[18.5,grade+.24,18.5]);
     if(detail)footing(ctx,m('damp base',[.294,.242,.173,.72]),[
       [x-9.28,0,z-9.28],[x+9.28,0,z-9.28],[x+9.28,0,z+9.28],[x-9.28,0,z+9.28]],[x,0,z]);
   }
   casa([x,grade,z],angle,w,d,h,detail);
   homes.push([x,z]);
 }
 for(let i=0;i<4;i++){
   for(let j=0;j<12;j++){
     if(rand(0,1)<.19)continue;
     lot(28+i*18,108+18*j,.25,rand(5.8,11.2),i*4.85+rand(.19,1.14),i===0);
   }
   for(let j=0;j<8;j++)lot(812+18*i,337+j*18,.25,rand(7,18),i*6.5+1,i===0);
 }
 for(const [i,s] of [[123,1],[177,1],[244,-1],[431,-1],[531,-1],[614,1],[671,1],[728,1]]){
   const {r}=frames[i];
   for(let j=-2;j<=3;j++){
     const [x,,z]=point(i,s*rand(23,33),0,j*21);
     lot(x,z,Math.atan2(s*r[0],-s*r[2])/tau,rand(5.8,10.86),rand(.4,2.06),true);
   }
 }
 const vacant=(x,z,r)=>free(x,z,r)&&!inValley(x,z,r)&&x>coast(z)+r+7&&z<north-r&&z>south+r
     &&!homes.some(([a,b])=>(a-x)**2+(b-z)**2<(11+r)**2);
 // Break the skyline into sheltered orange groves, white road cuts, then
 // the higher coastal ridges. Leave clear space opposite the harbour.
 for(let j=0;j<570;j++){
   const x=rand(69,1040),z=rand(south+12,north-12),r=rand(15,82);
   if(!vacant(x,z,r*1.17))continue;
   headland(x,z,r,r*rand(.6,.99),r*rand(.46,1.38),j%3===0);
 }
 const trunk=m('bark',[.113,.067,.034,.89]);
 function cypress(p,h){
   const t=(y,k,r)=>add(p,[r*h*ca(k)+h*.039*y,y*h,r*h*sa(k)]);
   pipe(trunk,p,t(.57,0,0),.164,.091,5);
   const shape=[[.12,.046],[.24,.086],[.53,.093],[.82,.053],[1,.003]];
   let lower;
   for(const [y,w] of shape){
     const upper=Array.from({length:7},(_,i)=>t(y+rand(-.032,.032),i/7,w*rand(.85,1.14)));
     if(lower)for(let j=0;j<7;j++)face(j%3===0?grass:green,lower[j],upper[j],upper[(j+1)%7],lower[(j+1)%7]);
     lower=upper;
   }
 }
 for(let i=23;i<count-15;i++){
   for(const s of [-1,1]){
     const sea=(i<108||i>698)&&s<0;
     const [x,,z]=point(i,s*rand(15.1,19.3));
     if(i%4===1&&vacant(x,z,4.1)){
       const y=ctx.height(x,z);
       if(sea&&i%16===1&&Math.abs(z-215)>41)plants.palm([x,y-.15,z],rand(7,11.25));
       else if(!sea&&i%8===1)cypress([x,y-.13,z],rand(6.9,13.1));
       else if(!sea&&i%3!==0)plants.broad([x,y-.09,z],rand(3,5),false,false);
     }
     for(let k=0;k<2;k++){
       const p=point(i,s*rand(10.9,14.9),-.061,rand(-2,2));
       p[1]+=ctx.height(p[0],p[2]);
       if(!reserved(p[0],p[2],1))plants.tuft(p,rand(.35,1.15),rand(.68,1.96),k);
     }
   }
 }
}

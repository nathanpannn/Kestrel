import {parkland,nursery} from './plants.mjs';
import {X,Y,Z,add,sub,mul,lerp,face,pipe,box,beam,obox,ellipsoid,torus,cos,sin,tau,PI} from './geometry.mjs';
import {ridges,alpinePark} from './alpine.mjs';

export const venues={
 quay:{title:'Old Quay',seed:8127,color:[.98,.361,.049]},
 alpine:{title:'Alpine Ring',seed:3432,color:[.81,.04,.018]},
 mesa:{title:'Red Mesa',seed:5093,color:[.76,.035,.009]},
 harbour:{title:'Port Azure',seed:1782,color:[.023,.54,.66]},
 verde:{title:'Corsa Verde',seed:7321,color:[.014,.417,.21]},
 sakura:{title:'Sakura GP',seed:7213,color:[.89,.035,.16]},
 marina:{title:'Marina Lights',seed:9946,color:[.06,.23,.92]}
};

function paddock(ctx){
 const {point,frames,count,m,paint,steel,black,concrete,glass,accent,red,glow,rand,name}=ctx;
 const night=name==='marina', alpine=name==='alpine';
 const seats=[m('team wear',[...ctx.venue.color.map(v=>v*.59),.75]),m('linen',[.53,.52,.44,.81]),black,m('ochre',[.447,.19,.037,.73]),m('navy',[.045,.098,.169,.73]),m('team red',[.38,.041,.024,.76])];
 const faces=[m('crowd amber',[.52,.272,.159,.76]),m('crowd tan',[.26,.119,.059,.76]),m('crowd bronze',[.134,.061,.033,.79])];
 // Pit boxes, timing tower and spectators. Anchors follow the local tangent.
 for(let i=-11;i<19;i++){
   const {r,f}=frames[(i+count)%count];
   const block=(g,u,y,w,h,l,t=0)=>obox(g,point(i,u,y,t),mul(r,w*.5),mul(Y,h*.5),mul(f,l*.5));
   const tier=night?15.6:i===7||i===8?18:10.4;
   if(!night&&i<(name==='sakura'?4:name==='verde'?10:19)){
     block(black,-16,3,9,6,4.6);
     block(concrete,-11.67,3,.36,6,4.62);
     block(steel,-11.38,2.32,.25,4.5,3.71);
     for(let h=1;h<=8;h++)block(black,-11.23,h*.52,.046,.03,3.7);
     block(accent,-11.4,5.28,.35,.73,4.61);
     block(glass,-15,6+(tier-6)/2,7.8,tier-6,4.61);
     for(const y of [6.52,tier-1,tier])block(paint,-14.6,y,8.8,.21,4.65);
     block(steel,-11.01,(tier+6)/2,.24,tier-6,.27);
     block(glow,-10.7,6.25,.13,.08,4.34);
   }
   if(alpine || (name==='sakura'&&i>=14))continue;
   for(let j=0;j<9;j++){
     const y=1.52+j*.62,d=13.5+j*.92;
     block(j%2?steel:concrete,d,y/2,1.02,y,4.58);
     // Edge aisles and open seats break up the crowd. Taper shoulders
     // toward the neck and offset heads for spectators leaning over the rail.
     for(let s=-2;s<=2;s++){
       if((i+11)%6===0&&s<=-1)continue;
       const t=s*.837+rand(-.068,.068);
       const coat=seats[Math.floor(rand(0,seats.length))];
       if(rand(0,1)<.185){
         block(black,d+.22,y+.23,.151,.45,.48,t);
         continue;
       }
       const skin=faces[Math.floor(rand(0,faces.length))];
       const cap=rand(0,1)<.36?coat:black;
       const height=rand(.61,.92),lean=rand(-.19,.036),look=rand(-.085,.085);
       const seat=point(i,d+.036,y+.025,t);
       const shoulder=point(i,d+lean,y+height-.115,t+look);
       const neck=point(i,d+lean-.029,y+height,t+look);
       const crown=add(neck,[-.031,.179,look*.29]);
       pipe(coat,seat,shoulder,.166,.217,5);
       pipe(coat,shoulder,neck,.217,.092,5);
       pipe(skin,neck,crown,.085,.136,5);
       pipe(cap,crown,add(crown,[0,.098,0]),.148,.014,5);
       if(j<4){
         for(const side of [-1,1]){
           const elbow=point(i,d+lean-.16,y+height-.39,t+look+.234*side);
           const hand=point(i,d-.41,y+height-.28,t+look+.154*side);
           pipe(coat,point(i,d+lean,y+height-.153,t+look+.178*side),elbow,.078,.058,3);
           pipe(skin,elbow,hand,.058,.044,3);
         }
       }
     }
   }
   for(const h of [1.81,2.16,2.45])block(steel,12.47,h,.046,.047,4.59);
   block(steel,12.47,1.21,.073,2.49,.073);
   block(steel,22,6.5,.4,13,.32);
   const edge=point(i,11.8,10.82),back=point(i,23.6,13.22);
   beam(paint,edge,back,4.64,.28);
   beam(steel,point(i,21.9,9.12),point(i,15.5,11.6),.23);
   block(accent,11.72,10.86,.2,.72,4.62);
   block(glow,11.69,10.48,.14,.16,4.62);
 }
 for(let i=0;i<18;i++){
   const u=i%2?3.6:-3.6,z=-3-8*i;
   if(alpine)break;
   for(const side of [-1,1])box(paint,[u+side*1.36,.028,z],[.104,.016,1.42]);
   box(paint,[u,.028,z+.7],[2.8,.016,.121]);
 }
 // Five start-light banks and flags on both sides of the grid.
 for(let k=-2;k<=2;k++){
   box(black,[k*.78,4.98,6],[.73,.72,.3]);
   for(let j=0;j<2;j++)pipe(red,[k*.78,4.81+j*.34,5.84],[k*.78,4.81+j*.34,5.79],.129,.129,12,true);
 }
 for(let i=0;i<count;i+=7){
   if(i>34&&i<count-21&&i%35)continue;
   const sign=(i%2?1:-1);
   if(alpine&&i>=20&&i<=35)continue;
   const d=sign*11.59;
   beam(steel,point(i,d,0),point(i,d,6.9),.087);
   for(let j=0;j<4;j++){
     const q=(n,y)=>point(i,d+sign*(.16+.084*sin(n*1.3)),y-.074*n,n*.66);
     const a=q(j,5.29),b=q(j,6.8),c=q(j+1,6.8),e=q(j+1,5.29);
     const material=j===1?paint:accent;
     face(material,a,b,c,e);face(material,e,c,b,a);
   }
 }
}

function gardens(ctx){
 const {m,rand,name,point,clearance,count,steel,paint,black,accent,red,glow}=ctx;
 const pink=name==='sakura';
 parkland(ctx);
 if(pink){
   // Open-spoked observation wheel over the first left, with suspended cabins.
   const c=[34,54,284];
   for(const z of [-3,3]){
     for(const r of [41,45])torus(r===45?accent:paint,add(c,[0,0,z]),Z,r,.57,80,6);
     for(const side of [-1,1])beam(paint,[c[0]+side*26,0,c[2]+z],add(c,[0,0,z]),1.85);
     for(let i=0;i<32;i++){
       const a=tau*i/32,tip=add(c,[45*cos(a),45*sin(a),z]);
       beam(steel,add(c,[0,0,z]),tip,.176);
       if(z>0){
         beam(paint,tip,add(tip,[0,0,-6]),.28);
         box(i%2?red:accent,add(tip,[0,-2.23,-3]),[3.61,3.4,4.18]);
         box(black,add(tip,[0,-1.78,-3]),[3.73,1.6,4.35]);
       }
     }
   }
   pipe(accent,add(c,[0,0,-6]),add(c,[0,0,6]),4,4,24,true);
 }
 for(const i of [41,Math.round(.43*count),Math.round(.71*count)]){
   for(const s of [-1,1]){
     beam(accent,point(i,11.2*s,0),point(i,11.2*s,9.41),.94);
     beam(steel,point(i,11.2*s,3),point(i,5*s,6.73),.26);
   }
   beam(pink?accent:black,point(i,-14,7.7),point(i,14,7.7),3.32,2.4);
   beam(glow,point(i,-13.95,6.6,-1.67),point(i,13.95,6.6,-1.67),.11);
   for(let h=-5;h<=5;h++)beam(paint,point(i,h*2-.41,7.07,-1.69),point(i,h*2+.35,8.42,-1.69),.36);
 }
}
// Curved hull sections, inset windscreen and a rigged mainsail.
function yacht(ctx,x,z,length,bearing){
 const {paint,neon,steel,glass,black,glow}=ctx;
 const X=[cos(bearing),0,-sin(bearing)],Z=[sin(bearing),0,cos(bearing)];
 const f=length/25;
 const p=(u,y,t)=>[x+f*(u*X[0]+t*Z[0]),f*y,z+f*(u*X[2]+t*Z[2])];
 const sections=[[-12,2.9],[-10,3.72],[-4,4.21],[2,4.12],[6,3.37],[10,1.88],[13,.08]];
 for(let j=1;j<sections.length;j++){
   const [u,w]=sections[j-1],[v,r]=sections[j];
   const row=(t,d,s)=>[p(s*d*.69,-.22,t),p(s*d*.86,.57,t),p(s*d*.89,.74,t),p(s*d,2.16+.037*(t+12),t)];
   for(const side of [-1,1]){
     const a=row(u,w,side),b=row(v,r,side);
     for(let k=0;k<3;k++)face([black,neon,paint][k],a[k],b[k],b[k+1],a[k+1],mul(X,side));
     beam(steel,a[3],add(a[3],[0,.65,0]),.053);
     beam(paint,add(a[3],[0,.65,0]),add(b[3],[0,.65,0]),.062);
   }
   face(paint,row(u,w,-1)[3],row(u,w,1)[3],row(v,r,1)[3],row(v,r,-1)[3],Y);
 }
 const back=p(0,1.11,-12);
 obox(paint,back,mul(X,2.9*f),mul(Y,1.11*f),mul(Z,.11*f));
 for(let j=0;j<2;j++){
   const y=3.04+j*1.69;
   obox(glass,p(0,y,-1.6-j),mul(X,(3.2-.68*j)*f),mul(Y,.87*f),mul(Z,(7-1.91*j)*f));
   obox(paint,p(0,y+.94,-1.6-j),mul(X,(3.6-.59*j)*f),mul(Y,.18*f),mul(Z,(7.6-1.8*j)*f));
   for(const s of [-1,1])for(let u=-3;u<=2;u++){
     const d=s*(3.21-.68*j);
     beam(steel,p(d,y-.87,u*1.54-1.6),p(d,y+.86,u*1.54-1.91),.103);
   }
 }
 for(const side of [-1,1])beam(glow,p(3.3*side,3.74,-8.1),p(3.3*side,3.74,5),.047);
 const tip=p(0,24,-2);
 pipe(steel,p(0,5,-2),tip,.128,.061,8);
 for(const v of [-11,11])beam(steel,p(0,2.83,v),tip,.039);
 for(let i=0;i<6;i++){
   const sail=(j,t)=>p(sin(j*Math.PI/6)*1.73*(1-t),6.4+t*16.93,-1.82+j*1.68*(1-t));
   face(paint,sail(i,0),sail(i+1,0),sail(i,1),null);
   face(paint,sail(i+1,0),sail(i,0),sail(i,1),null);
 }
}
function waterfront(ctx){
 const {name,clearance,rand,count,point,concrete,black,glow,steel,paint,accent,neon}=ctx;
 const plants=nursery(ctx),port=name==='harbour';
 if(port){
   for(let i=0;i<8;i++){
     const z=-184+i*58,x=-64-i%2*43;
     // Triangulate gantry trusses and suspend the hook over the quay.
     for(let j=0;j<11;j++){
       const at=k=>[x-16+4.2*k,27+(k%2)*2.7,z];
       beam(steel,at(j),at(j+1),.18);
       if(j===10)beam(steel,[x-16,29.73,z],at(11),.21);
     }
     for(const s of [-1,1])beam(black,[x+23,27,z+1.5*s],[x+23,11,z+1.5*s],.072);
     box(accent,[x+23,10.4,z],[3.5,1.29,4.1]);
     for(let j=0;j<5;j++)for(let k=-4;k<=4;k++){
       box(steel,[x+14+k,2.35,z+j*3-4.64],[.085,2.38,.086]);
     }
   }
   for(let i=0;i<7;i++)yacht(ctx,-rand(26,31),-144+i*50,rand(16,23),rand(-.28,.28));
 }
 // Recessed waterside lights and raised stone palm planters.
 const min=port?-88:-270,max=port?113:410;
 for(let z=min;z<max;z+=17){
   const x=port?-11.37:-11.1;
   if(clearance(x,z)<10.8)continue;
   box(concrete,[x,.37,z],[1.83,.77,5.46]);
   box(black,[x,.75,z],[1.68,.11,5.24]);
   box(port?glow:neon,[x+.923,.6,z],[.048,.078,5.3]);
   plants.palm([x,.73,z],rand(7,13.6));
   for(let t of [-1.75,-.96,1.21,1.87])plants.tuft([x,.774,z+t],1.14,1.59);
 }
 for(let i=port?0:23;i<count-9;i+=4){
   const b=point(i,rand(13,20),-.04);
   if(clearance(b[0],b[2])<13)continue;
   plants.palm(b,rand(8.3,17));
   for(let j=-3;j<=3;j++)plants.tuft(add(b,[rand(-1,1),0,j*.87]),rand(.91,1.83),2.25);
 }
}

function skyline(ctx){
 const {m,clearance,rand,steel,glow,red,neon,black,paint,glass,accent}=ctx;
 const lagoon=m('water',[.025,.086,.129,.108,.32,0,16]);
 const rose=m('magenta',[1,.033,.25,.32,.22,3.3,64]);
 const gold=m('office',[.96,.56,.217,.28,.13,1.78,64]);
 // The western quay stays behind the outer barrier. Short cells keep the
 // water plane well-conditioned on phone depth buffers.
 for(let i=0;i<36;i++)for(let j=0;j<7;j++){
   const p=(a,b)=>[-11.4-52*(a+j),.005,-640+43*(b+i)];
   face(lagoon,p(0,0),p(1,0),p(1,1),p(0,1),Y);
 }
 for(let i=0;i<22;i++){
   const x=-rand(27,115),z=-324+i*40;
   yacht(ctx,x,z,rand(20,31),rand(-.68,.68));
 }
 // A tapering horizon tower group frames the long starting straight.
 for(let j=-5;j<=5;j++){
   const x=j*33-31,z=604+rand(0,62),h=rand(52,129)+78/(1+Math.abs(j));
   for(let k=0;k<4;k++){
     const w=30-k*3;
     box(glass,[x,h*(k+.5)/4,z],[w,h*.25,w]);
     for(let y=2;y<h/4;y+=5)box(gold,[x,h*k/4+y,z-w/2],[w*.78,1.17,.23]);
     box(j%3?neon:rose,[x,h*(k+1)/4,z],[w+.33,.42,w+.33]);
   }
   pipe(steel,[x,h,z],[x,h+18,z],.48,.18,6);
   box(red,[x,h+18,z],[1.33,1.33,1.33]);
 }
 const used=[];
 for(let i=0;i<370;i++){
   const x=rand(40,975),z=rand(-540,650),w=rand(19,46),h=rand(28,168);
   if(clearance(x,z)<w*.77+29||used.some(([a,b,d])=>Math.abs(x-a)<(w+d)*.54&&Math.abs(z-b)<(w+d)*.54))continue;
   used.push([x,z,w]);
   const trim=[neon,rose,glow][i%3];
   box(glass,[x,h/2,z],[w,h,w]);
   box(black,[x,h+2,z],[w*.65,4,w*.68]);
   box(trim,[x,h-1,z],[w+.5,.84,w+.5]);
   for(const side of [-1,1]){
     box(trim,[x+w*.49*side,h*.5,z-w*.5],[.51,h,.38]);
     for(let y=7;y<h-4;y+=5){
       const stripe=rand(0,1)<.4?gold:glow;
       for(let j=-1;j<=1;j++)if(rand(0,1)<.41){
         const u=j*w*.307;
         const a=[x+u,y,z+side*(w/2+.08)],b=[x+side*(w/2+.08),y,z+u];
         for(const [c,dir,n] of [[a,X,Z],[b,Z,X]]){
           const p=(k,l)=>add(add(c,mul(dir,k*w*.112)),[0,l,0]);
           face(stripe,p(-1,0),p(1,0),p(1,1.6),p(-1,1.6),mul(n,side));
         }
       }
     }
   }
   box(red,[x,h+4,z],[1.05,1,1.05]);
 }
}

// The old freight exchange has narrow brick warehouses, copper trim and a
// matching grid of new glass towers. Leave clear sight lines at every apex.
function freightYard(ctx){
 const {m,paint,accent,steel,black,glass,glow,rand,clearance,point,count}=ctx;
 const plants=nursery(ctx),brick=m('brick',[.39,.119,.057,.75]),cream=m('sandstone',[.72,.58,.42,.83]);
 for(let a=-4;a<=13;a++)for(let b=-7;b<=11;b++){
   const x=a*36+17,z=b*36+13,d=clearance(x,z);
   if(d<34||Math.hypot(x,z)<69||rand(0,1)<.17)continue;
   const floors=Math.floor(rand(2,d>100?18:7)),h=floors*3.55;
   const wall=floors<6?(a%2?brick:cream):glass;
   box(wall,[x,h/2,z],[24,h,25]);
   for(let j=0;j<floors;j++){
     const y=3.55*j;
     box(j===0?accent:steel,[x,y+3.49,z],[24.42,.21,25.42]);
     if(floors<6)for(const side of [-1,1]){
       box(glass,[x,y+2,z+side*12.55],[22,1.69,.24]);
       box(glass,[x+side*12.05,y+2,z],[.24,1.69,22]);
     }
   }
   if(d<100)for(const side of [-1,1])for(let j=-2;j<=2;j++){
     box(cream,[x+j*4.31,h/2,z+side*12.68],[.42,h,.44]);
     box(cream,[x+side*12.21,h/2,z+j*4.31],[.44,h,.42]);
   }
   box(steel,[x+4,h+1.6,z],[8,3.2,7]);
   if(h>24)box(glow,[x,h+3,z],[.49,.59,.49]);
 }
 for(let i=24;i<count-18;i+=4){
   const p=point(i,i%8?15:-15);
   if(clearance(p[0],p[2])<13)continue;
   box(black,[p[0],.36,p[2]],[2.6,.72,2.6]);
   plants.palm(p,rand(5.8,10.2));
 }
 for(const z of [-115,109]){
   for(const x of [-12,12]){
     box(steel,[x,3.9,z],[1,7.8,2.3]);
     box(accent,[x,6.4,z],[1.14,1.2,2.6]);
   }
   box(steel,[0,7.4,z],[26,.72,3.05]);
   box(glass,[0,9,z],[25,2.8,3]);
   for(let x=-12;x<=12;x+=2)box(paint,[x,9,z],[.11,3,3.1]);
   box(accent,[0,10.46,z],[26,.2,3.3]);
   box(glow,[0,7.12,z],[22,.13,3.19]);
 }
}

export function buildVenue(ctx){
 if(ctx.name!=='harbour')paddock(ctx);
 if(ctx.name==='quay'){freightYard(ctx);return}
 if(ctx.name==='marina'){skyline(ctx);waterfront(ctx);return}
 if(ctx.name==='harbour'){waterfront(ctx);return}
 ridges(ctx);
 if(ctx.name==='alpine')alpinePark(ctx);
 else gardens(ctx);
}

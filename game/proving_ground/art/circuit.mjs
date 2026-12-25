import {X,Y,Z,add,sub,mul,lerp,face,pipe,box,beam,obox,ellipsoid,torus,cos,sin,tau,PI} from './geometry.mjs';
import {ridges,alpinePark} from './alpine.mjs';

export const venues={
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
 const seats=[accent,paint,black,m('seat gold',[.86,.366,.03,.65]),m('seat blue',[.013,.18,.485,.48])];
 // Pit boxes, timing tower and spectators. Anchors follow the local tangent.
 for(let i=-11;i<19;i++){
   const {r,f}=frames[(i+count)%count];
   const block=(g,u,y,w,h,l,t=0)=>obox(g,point(i,u,y,t),mul(r,w*.5),mul(Y,h*.5),mul(f,l*.5));
   const tier=night?15.6:i===7||i===8?18:10.4;
   if(!night){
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
   if(alpine)continue;
   for(let j=0;j<10;j++){
     const y=1.52+j*.62,d=13.5+j*.92;
     block(j%2?steel:concrete,d,y/2,1.02,y,4.58);
     for(let s=-2;s<=2;s++){
       const t=s*.81;
       block(seats[Math.floor(rand(0,5))],d,y+.36,.52,.71,.56,t);
       if((i+s+j)%4)block(black,d,y+.85,.32,.31,.34,t);
     }
   }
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
 const bark=m('bark',[.116,.058,.032,.86]);
 const leaves=(pink?[[.91,.336,.465],[.98,.639,.701],[.84,.236,.327],[.20,.31,.108]]:
   [[.033,.139,.042],[.132,.277,.054],[.024,.105,.055],[.184,.30,.051]]).map((c,i)=>m('grove'+i,[...c,.85]));
 for(let i=0;i<count;i++){
   for(const sign of [-1,1]){
     if(i<20||i>count-13||rand(0,1)>.52)continue;
     const root=point(i,sign*rand(14,57),-.2);
     if(clearance(root[0],root[2])<13)continue;
     const h=rand(6,15),top=add(root,[0,h*.69,0]);
     pipe(bark,root,top,.34,.11,6);
     if(!pink&&i%3){
       pipe(leaves[i%4],add(root,[0,1.4,0]),add(root,[0,h*1.49,0]),1.76,.19,9,true);
     }else for(let j=0;j<3;j++){
       const b=add(top,[cos(j*2.1)*2.4,rand(-1,1.88),sin(j*2.1)*2.5]);
       pipe(bark,lerp(root,top,.39),b,.144,.06,5);
       ellipsoid(leaves[Math.floor(rand(0,4))],b,[3.3,2.6,3.45],7,4);
     }
   }
 }
 if(pink){
   // Open-spoked observation wheel over the first left, with suspended cabins.
   const c=[88,54,177];
   for(const z of [-3,3]){
     for(const r of [41,45])torus(r===45?accent:paint,add(c,[0,0,z]),Z,r,.57,80,6);
     for(const side of [-1,1])beam(paint,[88+side*26,0,177+z],add(c,[0,0,z]),1.85);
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
function skyline({m,clearance,rand,steel,glow,red,neon,black,paint,glass,accent}){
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
   box(paint,[x,1.3,z],[7.6,2.81,23]);
   box(glass,[x,3.8,z],[6.7,2.54,14]);
   box(paint,[x,5.2,z],[7,.61,16]);
   box(neon,[x,1,z],[7.8,.125,23.14]);
   pipe(steel,[x,5,z],[x,24,z],.14,.069,8);
   face(paint,[x,6,z],[x,23.6,z],[x+2,6,z+9],null,X);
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

export function buildVenue(ctx){
 paddock(ctx);
 if(ctx.name==='marina'){skyline(ctx);return}
 ridges(ctx);
 if(ctx.name==='alpine')alpinePark(ctx);
 else gardens(ctx);
}

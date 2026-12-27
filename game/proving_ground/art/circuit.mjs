import {roadBanks,terrainHeight,footing} from './terrain.mjs';
import {dock,windMask,shelter} from './water.mjs';
import {cape} from './cape.mjs';
import {ember} from './ember.mjs';
import {districts,stencil} from './corridor.mjs';
import {parkland,nursery} from './plants.mjs';
import {X,Y,Z,add,sub,mul,lerp,face,pipe,box,beam,obox,ellipsoid,torus,cos,sin,tau,PI} from './geometry.mjs';
import {ridges,alpinePark} from './alpine.mjs';

export const venues={
 cape:{title:'Cape Sol',seed:37711,color:[.014,.512,.488]},
 ember:{title:'Ember Pass',seed:12867,color:[.98,.288,.021]},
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
   if(!night&&i<(name==='sakura'||name==='cape'?4:name==='verde'||name==='ember'?10:19)){
     block(black,-16,3,9,6,4.6);
     block(concrete,-11.67,3,.36,6,4.62);
     block(steel,-11.38,2.32,.25,4.5,3.71);
     for(let h=1;h<=8;h++)block(black,-11.23,h*.52,.046,.039,3.7);
     // Alternate open service bays with numbered sectional shutters.
     if((i+11)%5===1){
       const opening=name==='quay'?2.55+.53*((i+11)%3):3.66;
       block(black,-11.14,opening*.5,.126,opening,3.55);
       for(const side of [-1,1]){
         block(accent,-11.04,opening*.5,.154,opening,.129,1.73*side);
         if(name==='quay')block(steel,-10.59,.046,.99,.065,.09,1.23*side);
       }
       block(glow,-10.998,opening-.03,.226,.093,3.19);
       if(name==='quay'&&opening>3){
         block(accent,-10.79,.65,.49,1.25,1.03,-.74);
         for(let row=0;row<4;row++)block(steel,-10.51,.68+row*.16,.081,.048,.84,-.74);
       }
     }else{
       block(i%3===0?accent:black,-11.092,3.25,.19,1.596,2.57);
       stencil(paint,i+12,(a,b)=>point(i,-10.96,3.25+b,a),1.09,r);
     }
     block(concrete,-11.14,.317,.26,.64,.29,2.1);
     block(accent,-11.09,.51,.29,.148,.32,2.1);
     block(accent,-11.4,5.28,.35,.73,4.61);
     block(glass,-15,6+(tier-6)/2,7.8,tier-6,4.61);
     for(const y of [6.52,tier-1,tier])block(paint,-14.6,y,8.8,.21,4.65);
     block(steel,-11.01,(tier+6)/2,.24,tier-6,.27);
     block(glow,-10.7,6.25,.13,.08,4.34);
   }
   if(alpine || (name==='sakura'&&i>=14))continue;
   const bay=Math.floor((i+11)/3);
   const home=seats[(bay*3+1)%seats.length];
   for(let j=0;j<8;j++){
     const y=1.52+j*.62,d=13.5+j*.92;
     block(j%2?steel:concrete,d,y/2,1.02,y,4.58);
     const aisle=(i+11)%6===0;
     // Section density and team colours vary as groups. Distant spectators
     // use a tapered jacket, triangular chin and cap, hiding unseen anatomy
     // behind the row ahead. Keep hands on the closest three terraces.
     for(let s=-2;s<=2;s++){
       if(aisle&&s<=0)continue;
       const t=s*.837+rand(-.11,.11);
       const coat=rand(0,1)<.41?home:seats[Math.floor(rand(0,seats.length))];
       if(j===6&&bay%3===1||rand(0,1)<(bay%3===2?.305:.149)){
         block(black,d+.22,y+.23,.151,.45,.48,t);continue;
       }
       const skin=faces[Math.floor(rand(0,faces.length))];
       const visor=rand(0,1)<.33,cap=visor?coat:black;
       const height=rand(.63,.93)+(j===0&&i%3===0&&s>0?.24:0);
       const lean=rand(-.22,.064),look=rand(-.136,.136);
       const seat=point(i,d+.036,y+.025,t);
       const shoulder=point(i,d+lean,y+height-.114,t+look);
       const neck=point(i,d+lean-.045,y+height,t+look);
       const crown=point(i,d+lean-.078,y+height+.193,t+look*1.26);
       if(j<3){
         // Horizontal shoulder span, slimmer waist and sloped clavicles.
         const bust=point(i,d+lean*.54,y+height*.56,t+look*.58);
         pipe(coat,seat,bust,.149,.183,5);
         pipe(coat,bust,shoulder,.183,.221,5);
         pipe(coat,shoulder,neck,.221,.096,5);
         pipe(skin,neck,crown,.087,.119+.009*((s+j+3)%3),6);
         if(j===0)for(const leg of [-1,1]){
           const knee=point(i,d-.32,y+.016,t+leg*.11);
           pipe(black,seat,knee,.091,.076,4);
           pipe(black,knee,point(i,d-.46,y-.36,t+leg*.11),.076,.049,4);
         }
         pipe(cap,crown,add(crown,[0,.097,0]),.144,.034,6);
         if(visor)block(cap,d+lean-.195,y+height+.20,.189,.035,.234,t+look*1.26);
         for(const handSide of [-1,1]){
           const cheer=rand(0,1)<.163;
           const elbow=point(i,d+lean-.145,y+height-(cheer?.042:.38),t+look+.255*handSide);
           const hand=point(i,d+lean-(cheer?.19:.397),y+height+(cheer?.281:-.23),t+look+.175*handSide);
           pipe(coat,point(i,d+lean,y+height-.153,t+look+.173*handSide),elbow,.081,.061,3);
           pipe(skin,elbow,hand,.061,.042,3,true);
         }
       }else{
         pipe(coat,seat,shoulder,.16,.223,4);
         pipe(coat,shoulder,neck,.223,.092,4);
         pipe(skin,neck,crown,.082,.133,4);
         pipe(cap,crown,add(crown,[0,.099,0]),.141,.012,4);
       }
     }
   }
   if(i%4===1){
     block(home,11.56,10.89,.17,1.02,4.60);
     for(let k=-2;k<=2;k++)beam(paint,point(i,11.42,10.5,k*.65-.31),point(i,11.42,11.21,k*.65+.27),.137);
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
   if((alpine&&i>=20&&i<=35)||(name==='ember'&&i>=28&&i<=43))continue;
   const d=sign*11.59;
   beam(steel,point(i,d,0),point(i,d,6.9),.087);
   for(let j=0;j<4;j++){
     const q=(n,y)=>point(i,d+sign*(.16+.084*sin(n*1.3)),y-.074*n,n*.66);
     const a=q(j,5.29),b=q(j,6.8),c=q(j+1,6.8),e=q(j+1,5.29);
     const material=j===1?m('flag trim',paint.mat):m('race flags',accent.mat);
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
   // These five submeshes share a pivot for a single cheap rotation.
   // Round glass pods read the same at every angle and need no hinge rig.
   const revolving=(n,g)=>ctx.world.part('wheel '+n,g.mat,c);
   const rim=revolving('rim',accent),spokes=revolving('spokes',steel),white=revolving('paint',paint);
   const cabins=revolving('cabins',accent),windows=revolving('windows',ctx.glass);
   for(const z of [-3,3]){
     for(const r of [41,45])torus(r===45?rim:white,add(c,[0,0,z]),Z,r,.57,72,5);
     for(const side of [-1,1])beam(paint,[c[0]+side*26,0,c[2]+z],add(c,[0,0,z]),1.85);
     for(let i=0;i<28;i++){
       const a=tau*i/28,tip=add(c,[45*cos(a),45*sin(a),z]);
       beam(spokes,add(c,[0,0,z]),tip,.176);
       if(z>0){
         beam(white,tip,add(tip,[0,0,-6]),.28);
         const at=d=>add(tip,[1.64*cos(a),1.64*sin(a),d-z]);
         pipe(windows,at(-1.92),at(1.92),1.88,1.88,10,true);
         for(const side of [-1,1]){
           torus(cabins,at(side*1.93),Z,1.808,.25,10,4);
           pipe(rim,at(side*1.93),at(side*2.08),.49,.42,6,true);
         }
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
 // Sample the hull along its keel so tilted yachts shelter the right side.
 for(const t of [-9,-6,-3,0,3,6,9]){
   const [u,,v]=p(0,0,t);
   shelter(ctx,u,v,(t===9?2:3.4)*f,3.8*f);
   const wake=ctx.m('tide rock',[.018,.048,.071,.35,.16]);
   // Baked wind shelter softens the broad reflection. A narrow stationary
   // shadow just above the water follows the actual curved waterline.
   if(t===9)continue;
   for(const side of [-1,1]){
     const under=(t,s)=>{
       const w=3.04-.012*(t+2)**2;
       const [a,,b]=p(side*(w+s),0,t);
       return [a,ctx.name==='marina'?.024:.032,b];
     };
     face(wake,under(t,-.54),under(t,.34),under(t+3,.34),under(t+3,-.54),Y);
   }
 }
 const sections=[[-12,2.9],[-10,3.72],[-4,4.21],[2,4.12],[6,3.37],[10,1.88],[13,.08]];
 for(let j=1;j<sections.length;j++){
   const [u,w]=sections[j-1],[v,r]=sections[j];
   const row=(t,d,s)=>[p(s*d*.69,-.22,t),p(s*d*.86,.57,t),p(s*d*.89,.74,t),p(s*d,2.16+.037*(t+12),t)];
   for(const side of [-1,1]){
     const a=row(u,w,side),b=row(v,r,side);
     for(let k=0;k<3;k++)face([black,neon,paint][k],a[k],b[k],b[k+1],a[k+1],mul(X,side));
     beam(steel,a[3],b[3],.113,.13);
     beam(black,a[1],b[1],.094,.12);
     if(j===2||j===5){
       const post=add(a[3],[0,.14,0]);
       beam(steel,a[3],post,.09);
       beam(steel,add(post,mul(Z,-.2)),add(post,mul(Z,.2)),.084);
     }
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
 dock(ctx);
 if(port){
   for(let i=0;i<8;i++){
     const z=-184+i*58,x=-64-i%2*43,lift=(i%3-1)*3;
     // Triangulate gantry trusses and suspend the hook over the quay.
     for(let j=0;j<11;j++){
       const at=k=>[x-16+4.2*k,27+lift+(k%2)*2.7,z];
       beam(steel,at(j),at(j+1),.18);
       if(j===10)beam(steel,[x-16,29.73+lift,z],at(11),.21);
     }
     for(const s of [-1,1])beam(black,[x+23,27+lift,z+1.5*s],[x+23,11,z+1.5*s],.072);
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
 for(let i=port?0:23;i<count-9;i+=port?4:5){
   const b=point(i,rand(13,20),-.04);
   if(clearance(b[0],b[2])<13||ctx.reserved(b[0],b[2],2))continue;
   plants.palm(b,rand(8.3,17));
   for(let j=-3;j<=3;j++)plants.tuft(add(b,[rand(-1,1),0,j*.87]),rand(.91,1.83),2.25);
 }
}

function skyline(ctx){
 const {m,clearance,rand,steel,glow,red,neon,black,paint,glass,accent}=ctx;
 const rose=m('magenta',[.765,.031,.188,.32,.22,1.18,64]);
 const gold=m('office',[.842,.461,.173,.28,.13,.89,64]);
 for(let i=0;i<16;i++){
   const x=-rand(27,115),z=-324+i*53;
   yacht(ctx,x,z,rand(20,31),rand(-.68,.68));
 }
 // Window occupancy, roof shapes and facade lighting follow districts.
 // Keep the promenade and podiums warm while the upper floors stay cool.
 const blue=m('blue steel',[.029,.043,.095,.262,.56]);
 const night=m('midnight',[.012,.024,.051,.26,.45]);
 const concreteTrim=m('stone lintel',[.184,.178,.164,.46,.17]);
 const occupied=m('interior glow',[.793,.543,.31,.407,.15,.32,64]);
 const frosted=m('blue hour',[.114,.228,.471,.403,.088,.298,64]);
 const window=(material,x,z,width,y,height,dir,side)=>{
   const v=(a,b)=>[x+dir[0]*width*a,y+b*height,z+dir[2]*width*a];
   face(material,v(-.5,0),v(.5,0),v(.5,1),v(-.5,1),[dir[2]*side,0,dir[0]*side]);
 };
 // Articulated stepped towers frame the opening. Let the bay breathe
 // between them and break up the horizon with distinct crown silhouettes.
 for(let j=-5;j<=5;j++){
   const x=j*38-31,z=604+rand(0,62),h=rand(57,129)+86/(1+Math.abs(j));
   const trim=[gold,neon,rose][Math.abs(j)%3],steps=3+Math.abs(j)%3;
   for(let k=0;k<steps;k++){
     const w=31-k*4,offset=j%2?k*1.27:0;
     box(k%2?night:blue,[x+offset,h*(k+.5)/steps,z],[w,h/steps,w]);
     for(let y=1;y<h/steps-3;y+=4.64){
       for(let a=-2;a<=2;a++)if(rand(0,1)<.57)
         window(rand(0,1)>.38?occupied:frosted,x+offset+a*w*.17,z-w/2-.09,w*rand(.068,.146),h*k/steps+y,1.76,X,-1);
     }
     if(k===steps-1||k===0)box(trim,[x+offset,h*(k+1)/steps,z],[w+.38,.28,w+.38]);
   }
   if(j%2===0){
     pipe(steel,[x,h,z],[x,h+18,z],.48,.18,6);
     box(red,[x,h+18,z],[1.06,1.06,1.06]);
   }else{
     for(const s of [-1,1])beam(trim,[x+5+s*6,h,z],[x+5,h+13,z],.82);
   }
 }
 const used=[];
 for(let i=0;i<290;i++){
   const x=rand(40,975),z=rand(-540,650),w=rand(19,46),h=rand(28,162);
   const d=clearance(x,z);
   if(d<w*.77+29||ctx.reserved(x,z,w*.75)||used.some(([a,b,d])=>Math.abs(x-a)<(w+d)*.54&&Math.abs(z-b)<(w+d)*.54))continue;
   used.push([x,z,w]);
   const trim=z<0?gold:x>460?rose:neon;
   const towers=i%4;
   box(towers===0?glass:towers===2?blue:night,[x,h/2,z],[w,h,w]);
   if(towers===0){
     box(black,[x,h+2,z],[w*.65,4,w*.68]);
     box(trim,[x,h-1,z],[w+.5,.46,w+.5]);
   }else if(towers===1){
     for(let b=0;b<3;b++)box(b===2?trim:glass,[x,h+2+b*4,z],[(.87-.195*b)*w,4,w*.71]);
   }else if(towers===2){
     pipe(steel,[x,h,z],[x,h+9,z],w*.36,w*.21,8,true);
     pipe(trim,[x,h+9,z],[x,h+10,z],w*.22,w*.22,8,true);
   }else{
     beam(steel,[x+w*.43,h,z],[x+w*.43,h+11,z],.52);
     box(red,[x+w*.43,h+11,z],[.96,.88,.96]);
   }
   if(d<103){
     const corner=w*.5+.37;
     footing(ctx,concreteTrim,[[x-corner,0,z-corner],[x+corner,0,z-corner],
       [x+corner,0,z+corner],[x-corner,0,z+corner]],[x,0,z]);
     box(steel,[x,4.35,z],[w+.5,8.7,w+.5]);
     box(night,[x,4.88,z],[w+1,5.8,w+1]);
     box(i%3?gold:trim,[x,7.97,z],[w+1.6,.16,w+1.6]);
     for(const side of [-1,1]){
       for(const q of [-.42,-.21,0,.21,.42]){
         box(concreteTrim,[x+w*q,3.84,z+side*(w/2+.5)],[.76,7.72,1]);
         box(concreteTrim,[x+side*(w/2+.5),3.84,z+w*q],[1,7.72,.76]);
       }
     }
   }
   const pattern=rand(.227,.534),rows=d>172?6.2:4.69;
   for(const side of [-1,1]){
     if(towers===0||towers===2)box(trim,[x+w*.48*side,h*.5,z-w*.5],[.31,h*.96,.326]);
     for(let y=10;y<h-4;y+=rows){
       const floor=Math.floor(y/rows);
       const stripe=rand(0,1)<.53?occupied:frosted;
       const lit=.47+.42*cos(.79*floor+.33*i);
       const size=towers%2?.131:.215;
       for(let j=-1;j<=1;j++)if(rand(0,1)<pattern*(.47+lit)){
         // Distant towers use a single grouped bank on selected floors.
         if(d>172&&(j!==0||floor%3===0))continue;
         if((floor+Math.abs(i))%7===0||cos(.79*floor+.33*i)<-.88)continue;
         const u=j*w*.307,wid=d>172?w*.387:w*size;
         window(stripe,x+u,z+side*(w/2+.078),wid,y,1.68,X,side);
         window(stripe,x+side*(w/2+.078),z+u,wid,y,1.68,Z,side);
       }
     }
   }
 }
}

// The old freight exchange has narrow brick warehouses, copper trim and a
// matching grid of new glass towers. Leave clear sight lines at every apex.
function freightYard(ctx){
 const {m,paint,accent,steel,black,glass,glow,rand,clearance,point,count}=ctx;
 const verdigris=m('copper',[.092,.203,.159,.5,.472]),rust=m('rust',[.27,.076,.046,.75,.233]);
 const blueGlass=m('river glass',[.032,.071,.126,.18,.54]);
 const plants=nursery(ctx),brick=m('brick',[.39,.119,.057,.75]),cream=m('sandstone',[.72,.58,.42,.83]);
 for(let a=-4;a<=13;a++)for(let b=-7;b<=11;b++){
   const x=a*36+17+1.17*sin(.94*b+1.83*a),z=b*36+13+1.56*cos(.63*a-b),d=clearance(x,z);
   if(d<35||Math.hypot(x,z)<69||ctx.reserved(x,z,17.3)||rand(0,1)<.17)continue;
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
   if(floors<6&&d<106){
     const damp=m('damp base',[.164,.126,.086,.62]),salt=m('salt line',[.432,.351,.257,.81]);
     box(damp,[x,.29,z],[24.37,.63,25.38]);
     // Raised lintels, repainted shutters, inset panes and copper downpipes.
     const shutter=(a+b)%3===0?accent:(a+b)%2?verdigris:rust;
     for(const side of [-1,1]){
       for(const offset of [-7.21,0,7.21]){
         // Deep reveals around the shutters and a worn projecting sill.
         // Keep the lip below the numbered transoms.
         const open=offset===0&&(a+b)%3!==1;
         if(open){
           box(black,[x,1.61,z+side*13.09],[5.65,3.19,.06]);
           box(black,[x+side*12.75,1.61,z],[.06,3.19,5.65]);
           for(const j of [-1,1]){
             box(damp,[x+j*2.88,1.61,z+side*13.34],[.16,3.19,.64]);
             box(damp,[x+side*13.01,1.61,z+j*2.88],[.63,3.19,.16]);
           }
         }
         const lip=Math.sin(offset+a*.38+b)*.027;
         box(salt,[x+offset,.073,z+side*13.23],[5.62,.144+lip,.67]);
         box(salt,[x+side*12.88,.073,z+offset],[.67,.144+lip,5.62]);
         box(shutter,[x+offset,1.77,z+side*12.83],[5.81,3.51,.37]);
         box(shutter,[x+side*12.45,1.77,z+offset],[.44,3.51,5.81]);
         box(steel,[x+offset,3.65,z+side*13.25],[6.16,.24,1.55]);
         box(steel,[x+side*12.86,3.65,z+offset],[1.41,.24,6.06]);
         for(let j=0;!open&&j<7;j++){
           const y=j*.41+.42;
           face(black,[x+offset-2.8,y,z+side*13.055],[x+offset+2.8,y,z+side*13.055],
              [x+offset+2.8,y+.055,z+side*13.055],[x+offset-2.8,y+.055,z+side*13.055],[0,0,side]);
           face(black,[x+side*12.72,y,z+offset-2.8],[x+side*12.72,y,z+offset+2.8],
              [x+side*12.72,y+.055,z+offset+2.8],[x+side*12.72,y+.055,z+offset-2.8],[side,0,0]);
         }
       }
       for(const j of [-1,1]){
         const u=x+j*3.59,v=z+side*12.72;
         box(damp,[u,.39,v],[1.18,.84,.41]);
         for(const h of [.24,.52,.76]){
           const q=(a,y)=>[u+a,h+y,v+side*.225];
           face(salt,q(-.58,0),q(.58,0),q(.58,.027),q(-.58,.031),[0,0,side]);
         }
         box(salt,[u,2.95,v+side*.07],[1.21,.123,.53]);
       }
       for(let k=0;k<2;k++)pipe(verdigris,[x+side*11.64,0,z+(k?1:-1)*12.79],
          [x+side*11.64,h+.27,z+(k?1:-1)*12.79],.141,.141,5);
       box(cream,[x,h-.81,z+side*12.65],[23.05,.52,.467]);
       for(let k=-2;k<=2;k++){
         box(black,[x+k*4.23,h-2.03,z+side*12.70],[.116,1.643,.186]);
       }
       if(a%2===0){
         box(black,[x,h-2.11,z+side*12.91],[6.73,2.08,.295]);
         stencil(cream,Math.abs(a+3*b)+10,(u,v)=>[x+u*side,h-2.11+v,z+side*13.132],1.14,[0,0,side]);
         for(let k=0;k<3;k++)beam(accent,[x+side*(1.33+k*.481),h-2.73,z+side*13.14],
            [x+side*(1.67+k*.481),h-1.51,z+side*13.14],.237);
       }
     }
   }else if(floors>=6){
     const height=floors%4*4.7+3;
     box(blueGlass,[x,h+height/2,z],[19,height,21]);
     box(floors%2?cream:steel,[x,h+height,z],[19.43,.42,21.57]);
     if(floors%3===0)for(const s of [-1,1])beam(steel,[x+s*8,h+height,z],[x+s*8,h+height+13,z],.44);
     if(d<148)for(const s of [-1,1]){
       box(steel,[x-8,h*.5,z+s*12.55],[.732,h,1.17]);
       box(steel,[x+8,h*.5,z+s*12.55],[.732,h,1.17]);
       box(black,[x,4.1,z+s*12.82],[20,8.2,.84]);
       for(let k=-4;k<=4;k++)box(cream,[x+k*2.31,4.13,z+s*13.34],[.42,8.26,.72]);
     }
   }
   box(steel,[x+4,h+1.6,z],[8,3.2,7]);
   if(h>24)box(glow,[x,h+3,z],[.49,.59,.49]);
 }
 for(let i=24;i<count-18;i+=4){
   const p=point(i,i%8?15:-15);
   if(clearance(p[0],p[2])<13||ctx.reserved(p[0],p[2],2))continue;
   box(black,[p[0],.36,p[2]],[2.6,.72,2.6]);
   plants.palm(p,rand(5.8,10.2));
   for(const side of [-1,1])plants.tuft([p[0]+side*.72,.713,p[2]],.49,1.08,0);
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
 districts(ctx);
 roadBanks(ctx);
 // Paved venues start with a level apron. Foothills and cuts are added
 // later by their respective terrain generators before planting.
 ctx.height=terrainHeight(ctx.support??[],ctx.name==='cape'?-.047:ctx.name==='ember'?-.004:-.01);
 if(ctx.name==='mesa')return;
 if(ctx.name!=='harbour')paddock(ctx);
 if(ctx.name==='cape'){cape(ctx);windMask(ctx);return}
 if(ctx.name==='ember'){ember(ctx);return}
 if(ctx.name==='quay'){freightYard(ctx);return}
 if(ctx.name==='marina'){skyline(ctx);waterfront(ctx);windMask(ctx);return}
 if(ctx.name==='harbour'){waterfront(ctx);windMask(ctx);return}
 ridges(ctx);
 if(ctx.name==='alpine'){alpinePark(ctx);windMask(ctx)}
 else gardens(ctx);
}

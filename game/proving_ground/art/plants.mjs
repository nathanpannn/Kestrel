import {Y,add,mul,sub,unit,cross,lerp,face,pipe,beam,box,cos,sin,tau} from './geometry.mjs';

// Foliage uses a single UV atlas, with a quarter turn of variation between
// successive boughs. Lighting normals wrap around the crown, not each plane.
function spray(g,tile,a,b,span,up,flip=false){
 const h=mul(span,.5),base=g.v.length/8;
 const x=tile%2,y=tile>>1;
 const AX=unit(span);
 for(const [side,t] of [[-1,0],[1,0],[1,1],[-1,1]]){
   const v=add(t?b:a,mul(h,side));
   const n=unit(add(up,add(mul(AX,side*.52),[0,(t-.5)*.46,0])));
   const u=((side>0)!==flip) ? .992 : .008;
   g.v.push(...v,...n,(x+u)*.5,(y+.008+t*.984)*.5);
 }
 g.i.push(base,base+1,base+2,base,base+2,base+3);
}
const radial=(a,w,h=0)=>[cos(a)*w,h,sin(a)*w];
export function nursery(ctx){
 const {m,rand}=ctx;
 const leaf=(n,r,g,b)=>m(n,[r,g,b,.89,0,0,512]);
 const flowers=[leaf('cherry dawn',1,.87,.94),leaf('cherry snow',1.03,1.15,1.08),leaf('cherry rose',.94,.59,.72)];
 const foliage=[leaf('leaf lime',.67,.69,.68),leaf('leaf deep',.24,.38,.48),leaf('leaf laurel',.43,.54,.58)];
 const bark=m('bark',[.087,.048,.032,.93]),pale=m('bark light',[.21,.123,.071,.88]);
 const palmLeaf=leaf('palm',.42,.62,.6),sunPalm=leaf('palm tips',.76,.82,.62);
 const grassy=[leaf('grass sage',.41,.66,.49),leaf('grass gold',.83,.66,.32),leaf('grass reed',.32,.56,.24)];
 function tuft(p,h,w,type=0){
   const a=rand(0,tau);
   for(let j=0;j<2;j++){
     const r=a+j*1.61;
     spray(grassy[type],3,p,add(p,radial(r+.7,.14*h,h)),radial(r,w),[0,1,0],j===0);
   }
 }
 function broad(root,h,pink,close,pine=false){
   const phase=rand(0,tau),lean=radial(phase,h*rand(.024,.115));
   const at=(x,y,z=0)=>add(root,add(mul(lean,y),radial(phase+z,x*h,y*h)));
   const mid=pine?.56:rand(.19,.29);
   const a=at(.019,mid*.52),fork=at(-.007,mid);
   const wood=pink?bark:pine?pale:bark;
   const sides=close?7:4;
   const ring=(center,r,j)=>add(center,radial(phase+j*tau/sides,r*h));
   for(let j=0;j<sides;j++){
     const normal=radial(phase+(j+.5)*tau/sides,1);
     const u=ring(a,.032,j),v=ring(a,.032,j+1);
     face(wood,ring(root,.041,j),u,v,ring(root,.041,j+1),normal);
     face(wood,u,ring(fork,.024,j),ring(fork,.024,j+1),v,normal);
   }
   const variety=Math.floor(rand(0,3)),palette=pink?flowers:foliage;
   const main=palette[variety];
   const count=close?7:4;
   for(let j=0;j<count;j++){
     const angle=phase+j*2.39996+rand(-.23,.23);
     const tier=j/(count-1),u=(.304-.22*tier)*rand(.88,1.14)*(pine?1.25:1);
     const rise=pine?.18+.055*tier:.16+.364*tier;
     const elbow=add(fork,radial(angle-.35,h*u*.47,h*rise*.51));
     const tip=add(fork,radial(angle,h*u,rise*h));
     const joint=close?elbow:fork;
     if(close)pipe(wood,fork,elbow,h*.018,h*.011,5);
     pipe(wood,lerp(joint,tip,-.037),tip,h*.011,h*.0035,4);
     const group=j%4?main:palette[(variety+1)%3];
     const branches=close?5:3;
     for(let k=0;k<branches;k++){
       const t=angle+k*2.39996+rand(-.31,.31);
       const breadth=h*rand(.35,.47)*(close?1:1.33);
       const start=lerp(joint,tip,rand(.52,.93));
       const d=h*rand(.102,.22);
       const end=add(tip,radial(t,d,h*rand(.125,pine?.178:.29)));
       const normal=radial(t,.62,.72);
       spray(group,pink?0:1,start,end,radial(t+1.57,breadth,h*rand(-.09,.09)),normal,k%2===0);
       if(close&&k<2){
         const knot=lerp(start,end,.48);
         pipe(wood,start,knot,.054,.014,3);
         const v=add(knot,radial(t+.6,h*.116,h*.105));
         spray(main,pink?0:1,knot,v,radial(t+2.22,.175*h),normal);
       }
     }
   }
 }
 function palm(p,h){
   const phase=rand(0,tau),lean=rand(.047,.193);
   const at=t=>add(p,radial(phase,h*lean*(2*t-t*t),h*t));
   for(let j=0;j<5;j++){
     pipe(j%2?pale:bark,at(j/5),at((j+1)/5),.245-j*.016,.211-j*.016,7);
     if(j>0)pipe(pale,at(j/5),at(j/5+.008),.245-j*.016,.252-j*.016,7);
   }
   const top=at(1);
   for(let j=0;j<15;j++){
     const a=phase+j*2.4,y=j/15,w=rand(3.4,5.6)*(1-.31*y);
     const far=add(top,radial(a,w,(-.72+1.56*y)*w));
     const middle=add(lerp(top,far,.5),[0,w*.285,0]);
     const normal=radial(a,.31,.92);
     const group=j>9?sunPalm:palmLeaf;
     // Bend each frond around its central rib. Both halves share the seam.
     const base=group.v.length/8;
     const span=radial(a+1.57,w*.49,w*rand(-.09,.09));
     for(const [k,c] of [top,middle,far].entries()){
       for(const sign of [-1,1]){
         const n=unit(add(normal,radial(a,.36*(k-1))));
         group.v.push(...add(c,mul(span,.5*sign)),...n,sign<0?.004:.496,.504+.246*k);
       }
       if(k){
         const b=base+(k-1)*2;
         group.i.push(b,b+1,b+3,b,b+3,b+2);
       }
     }
   }
 }
 return {tuft,broad,palm};
}

export function parkland(ctx){
 const {m,name,point,count,clearance,rand,red,steel,paint,accent,black,glow}=ctx;
 const pink=name==='sakura',plants=nursery(ctx);
 const used=[];
 const shade=m('basalt',[.151,.143,.127,.84]);
 const available=(x,z,r)=>clearance(x,z)>r+10.8&&!used.some(([a,b,d])=>(x-a)**2+(z-b)**2<(.79*(r+d))**2);
 function grow(p,h,close,flower){
   const w=h*.452;
   if(!available(p[0],p[2],w))return;
   used.push([p[0],p[2],w]);
   plants.broad(p,h,flower,close,!pink&&rand(0,1)<.42);
 }
 // Banked ground above the verges breaks up the horizon and buries the
 // bases of the distant groves. Low perimeter vertices meet the ground.
 const moss=[m('foothill lawn',pink?[.083,.132,.053,.98]:[.083,.17,.032,.98]),m('foothill moss',pink?[.105,.145,.058,.97]:[.117,.189,.047,.97])];
 for(let i=18;i<count-14;i+=4){
   for(const sign of [-1,1]){
     const center=point(i,sign*rand(31,87),-.2);
     const r=Math.min(clearance(center[0],center[2])-12,rand(23,46));
     if(r<17)continue;
     const y=rand(2.9,10.5)*r/37;
     const g=moss[i%12?0:1];
     // Shared vertices with radial normals keep grazing sunlight soft.
     const base=g.v.length/8;
     for(let j=0;j<10;j++){
       const a=tau*j/10;
       for(let k=0;k<3;k++){
         const t=[1,.61,.275][k],rise=[0,.57,.913][k];
         const v=add(center,radial(a,t*r*(.93+.06*sin(a*3+i)),y*rise));
         const n=unit(add(Y,radial(a,1.93*y*t/r)));
         g.v.push(...v,...n,j/10,k/3);
       }
     }
     g.v.push(...add(center,[0,y,0]),0,1,0,.5,1);
     for(let j=0;j<10;j++){
       const a=base+j*3,b=base+(j+1)%10*3;
       g.i.push(a,a+1,b, b,a+1,b+1, a+1,a+2,b+1, b+1,a+2,b+2, a+2,base+30,b+2);
     }
   }
 }
 // Roadside specimens alternate with drifts of smaller shrubs. Preserve
 // sightlines for pit buildings, grandstands and the overhead gantries.
 for(const s of [-1,1]){
   for(let i=0;i<count;i++){
     if(i>count-16||i<(s<0?(pink?5:11):19))continue;
     const near=rand(0,1)<(i<64?.74:.31);
     if(near){
       const h=rand(6.4,11.5);
       grow(point(i,s*rand(16.1,21.5),-.16),h,true,pink&&rand(0,1)<.91);
     }
     if(rand(0,1)<.52){
       const b=point(i,s*rand(11.6,15.3),-.05);
       if(clearance(b[0],b[2])<11.5)continue;
       const a=rand(0,tau);
       for(let k=0;k<4;k++){
         const v=add(b,radial(a+k*1.56,rand(.1,1.32)));
         plants.tuft(v,rand(.64,1.68),rand(1.24,2.85),k%2?2:0);
       }
       if(i%3===0){
         for(let j=0;j<4;j++){
           const r=rand(.62,1.1),v=add(b,radial(a+j*1.57,r*.48,-.21));
           spray(pink&&i%2?m('cherry dawn'):m('leaf deep'),pink&&i%2?0:1,v,add(v,radial(a+j,1.07,1.74*r)),radial(a+j+1.57,2.32),Y);
         }
       }
     }
   }
 }
 for(let j=0;j<count*.54;j++){
   const i=Math.floor(rand(0,count));
   if(i<17||i>count-14)continue;
   const p=point(i,(j%2?1:-1)*rand(27,101),-.2);
   grow(p,rand(10,21),false,pink&&j%3===0);
 }
 // Plant a line of near trees just beyond the garages.
 for(let i=0;i<12;i++){
   const p=point(i,-rand(27,31),-.08);
   grow(p,rand(14,20),false,pink);
 }
 // Stone-and-timber lamps along the cherry walks. White posts and paired
 // reflectors mark the parkland verges on Verde.
 for(let i=23;i<count-12;i+=10){
   const s=i%20===3?-1:1,p=(u,y,t=0)=>point(i,s*u,y,t);
   const base=p(12,0);
   if(clearance(base[0],base[2])<11)continue;
   if(pink){
     const b=base;
     pipe(shade,b,p(12,1.29),.23,.112,6);
     pipe(shade,p(12,1.2),p(12,1.36),.53,.41,6,true);
     pipe(glow,p(12,1.36),p(12,1.98),.305,.341,6);
     pipe(black,p(12,1.98),p(12,2.39),.655,.138,6,true);
     pipe(accent,p(12,2.39),p(12,2.64),.14,.021,6);
   }else{
     beam(paint,p(11.3,0),p(11.3,1.97),.146);
     beam(accent,p(11.3,1.64),p(11.3,1.85),.166);
   }
 }
}

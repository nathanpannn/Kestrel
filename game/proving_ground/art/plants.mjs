import {terrainHeight,rootShade,markGround,litter,site} from './terrain.mjs';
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
// The same light gaps drive inner crown density and clusters of understory.
function sunGap([x,,z]){
 return .5+.31*cos(.065*x-.031*z)+.19*sin(.094*z+.07*x);
}
export function nursery(ctx){
 const {m,rand}=ctx;
 const leaf=(n,r,g,b)=>m(n,[r,g,b,.89,0,0,512]);
 const flowers=[leaf('cherry dawn',1,.87,.94),leaf('cherry snow',1.03,1.15,1.08),leaf('cherry rose',.94,.59,.72)];
 const shadeFlowers=leaf('cherry shade',.64,.52,.71);
 const foliage=[leaf('leaf lime',.67,.69,.68),leaf('leaf deep',.24,.38,.48),leaf('leaf laurel',.43,.54,.58)];
 const bark=m('bark',[.087,.048,.032,.93]),pale=m('bark light',[.21,.123,.071,.88]);
 const palmLeaf=leaf('palm',.42,.62,.6),sunPalm=leaf('palm tips',.76,.82,.62);
 const grassy=[leaf('grass sage',.41,.66,.49),leaf('grass gold',.83,.66,.32),leaf('grass reed',.32,.56,.24)];
 // Only sub-metre blades and grass clumps are range-limited. Each
 // crossed pair belongs to one cell selected by its root. Zero disables
 // partitioning for comparisons against the original full-course batches.
 const cell=Number(process.env.KESTREL_GRASS_CELL??128);
 if(![0,128,256].includes(cell))throw Error('Use 0, 128 or 256 for KESTREL_GRASS_CELL');
 function tuft(p,h,w,type=0,a=rand(0,tau)){
   // Use density and wind for size only. Preserve the caller's random
   // stream and the maintenance gaps at braking boards and service roads.
   const land=site(ctx,p);
   h*=.68+.26*land.growth+.11*land.room;
   w*=.83+.14*land.growth;
   // Keep the entire tilted grass card out of the race corridor, including
   // on hairpins where the closest rail may lie behind the root.
   if(ctx.clearance){
     const depth=ctx.clearance(p[0],p[2])-10.3-.14*h;
     if(depth<.18)return;
     w=Math.min(w,2*depth);
   }
   const source=grassy[type];
   const group=cell?m(source.name+'@'+Math.floor(p[0]/cell)+','+Math.floor(p[2]/cell),source.mat):source;
   for(let j=0;j<2;j++){
     const r=a+j*1.61;
     spray(group,3,p,add(p,radial(r+.7,.14*h*(.52+.48*land.wind),h)),radial(r,w),[0,1,0],j===0);
   }
 }
 function broad(root,h,pink,close,pine=false){
   // Three botanical habits per species. Whorled umbrella stands, a
   // light spreading canopy and a more wind-swept, broken silhouette.
   const family=Math.floor(rand(0,3));
   const phase=rand(0,tau),lean=radial(phase,h*rand(.023,[.065,.101,.161][family]));
   const land=site(ctx,root);
   const density=.107*cos(root[0]*.069)+.068*sin(root[2]*.112)+.12*(land.growth-.63);
   const cover=ctx.name==='verde'||ctx.name==='sakura'?1.15-.53*sunGap(root):1;
   const spread=[.88,1.08,.94][family]*(1+density),height=[1.19,.92,.95][family];
   const at=(x,y,z=0)=>add(root,add(mul(lean,y),radial(phase+z,x*h,y*h)));
   const mid=pine?rand(.51,.64):rand(.20,.35);
   const a=at(.019,mid*.52),fork=at(-.007,mid);
   const wood=pink?bark:pine?pale:bark;
   const sides=close?6:4;
   const ring=(center,r,j)=>add(center,radial(phase+j*tau/sides,r*h));
   for(let j=0;j<sides;j++){
     const normal=radial(phase+(j+.5)*tau/sides,1);
     const u=ring(a,.032,j),v=ring(a,.032,j+1);
     face(wood,ring(root,.041,j),u,v,ring(root,.041,j+1),normal);
     face(wood,u,ring(fork,.024,j),ring(fork,.024,j+1),v,normal);
   }
   const variety=Math.floor(rand(0,3)),palette=pink?flowers:foliage;
   const main=palette[variety];
   const count=close?6:4;
   for(let j=0;j<count;j++){
     const angle=phase+j*2.39996+rand(-.23,.23);
     const tier=j/(count-1),u=(.304-.215*tier)*rand(.83,1.17)*(pine?1.27:1)*spread*(1+.198*cos(angle-phase));
     const rise=(pine?.152+.071*tier:.13+.378*tier)*height+rand(-.056,.036);
     const elbow=add(fork,radial(angle-.35,h*u*.47,h*rise*.51));
     const tip=add(fork,radial(angle,h*u,rise*h));
     const joint=close?elbow:fork;
     if(close)pipe(wood,fork,elbow,h*.018,h*.011,5);
     pipe(wood,lerp(joint,tip,-.037),tip,h*.011,h*.0035,4);
     const group=j%3?main:palette[(variety+(j===0?1:2))%3];
     const branches=close?5:3;
     for(let k=0;k<branches;k++){
       const t=angle+k*2.39996+rand(-.31,.31);
       // Preserve the outer leading bough and the silhouette of each tip.
       const breadth=h*rand(.302,.465)*(close?1:1.28)*spread*(k===0?1:cover);
       const start=lerp(joint,tip,rand(.52,.93));
       const d=h*rand(.102,.22);
       const end=add(tip,radial(t,d,h*rand(.125,pine?.178:.29)));
       const normal=radial(t,.62,.72);
       const leaves=pink&&k===1&&j%2===0;
       // Vary clusters by limb. Expose a little of the fork and cool
       // the shaded underside without changing the layout RNG sequence.
       const blossom=.5+.5*sin(.19*tip[0]+.34*tip[2]+phase);
       const cluster=.69+.23*blossom+.145*cos(3*angle+phase);
       const root=pink&&!leaves?lerp(start,tip,.28):start;
       const petals=pink&&k===2&&j%3===0?shadeFlowers:group;
       spray(leaves?foliage[2]:petals,pink&&!leaves?0:1,root,end,radial(t+1.57,breadth*(pink?cluster:1),h*rand(-.09,.09)),normal,k%2===0);
       if(pink&&close&&k===3&&cluster>.85){
         const bud=lerp(tip,end,.77);
         spray(main,0,bud,add(end,radial(t+.43,h*.04,h*.07)),radial(t+1.1,.132*h),normal);
       }
       if(close&&k===0){
         const knot=lerp(start,end,.48);
         pipe(wood,start,knot,.054,.014,3);
         const v=add(knot,radial(t+.6,h*.116,h*.105));
         spray(main,pink?0:1,knot,v,radial(t+2.22,.175*h),normal);
       }
     }
   }
 }
 function palm(p,h){
   const phase=rand(0,tau),lean=rand(.036,.154),fronds=12+Math.floor(rand(0,4));
   const at=t=>add(p,radial(phase,h*lean*(2*t-t*t),h*t));
   for(let j=0;j<5;j++){
     pipe(j%2?pale:bark,at(j/5),at((j+1)/5),.245-j*.016,.211-j*.016,7);
     if(j>0)pipe(pale,at(j/5),at(j/5+.008),.245-j*.016,.252-j*.016,7);
   }
   const top=at(1);
   for(let j=0;j<fronds;j++){
     const a=phase+j*2.4+rand(-.17,.17),y=j/fronds,w=Math.min(h*.56,rand(3.4,5.6))*(1-.31*y);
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
 const available=(x,z,r)=>!ctx.reserved(x,z,r)&&clearance(x,z)>r+10.8&&!used.some(([a,b,d])=>(x-a)**2+(z-b)**2<(.79*(r+d))**2);
 function grow(p,h,close,flower){
   // Stands share an age envelope. Keep the original clearance reservation.
   const w=h*.452;
   const land=site(ctx,p);
   const stand=.79*sin(.046*p[0]+.063*p[2])*cos(.012*p[2])+.21*(land.growth-land.wind);
   if(name==='verde')h*=(close?.87:1.13)+.14*stand;
   // Retain the spacing envelope used for the clearance test. Smaller
   // specimens under the windward canopy open gaps without moving trees.
   if(pink&&close)h*=stand<-.57?.60:flower?.97+.076*stand:.78+.11*stand;
   if(!available(p[0],p[2],w))return;
   used.push([p[0],p[2],w]);
   p[1]+=ctx.height(p[0],p[2]);
   if(close)rootShade(ctx,p,h*.157);
   plants.broad(p,h,flower,close,!pink&&rand(0,1)<.42);
 }
 // Banked ground above the verges breaks up the horizon and buries the
 // bases of the distant groves. Low perimeter vertices meet the ground.
 const moss=[m('foothill lawn',pink?[.083,.132,.053,.98]:[.083,.17,.032,.98]),m('foothill moss',pink?[.105,.145,.058,.97]:[.117,.189,.047,.97])];
 const finish=markGround(ctx,moss);
 for(let i=18;i<count-14;i+=4){
   for(const sign of [-1,1]){
     const center=point(i,sign*rand(31,87),-.2);
     const r=Math.min(clearance(center[0],center[2])-12,rand(23,46));
     if(r<17||ctx.reserved(center[0],center[2],r*.59))continue;
     const y=rand(2.9,10.5)*r/37;
     const g=moss[sin(center[0]*.046+center[2]*.09)+.57*cos(i*.21)<0?0:1];
     // Shared vertices with radial normals keep grazing sunlight soft.
     const base=g.v.length/8;
     for(let j=0;j<10;j++){
       const a=tau*j/10;
       for(let k=0;k<3;k++){
         const t=[1,.61,.275][k],rise=[0,.57,.913][k];
         const v=add(center,radial(a,t*r*(.89+.07*sin(a*3+i)+.037*cos(4*a-i)),y*rise));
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
 finish();
 ctx.height=terrainHeight(ctx.support);
 // The mowing bands along Pine Avenue darken under the pines.
 // Use the surface ribbon for colour, then ramp up to short tufts.
 if(name==='verde'){
   const stripe=m('cut grass',[.203,.251,.069,.94]),litter=m('pine litter',[.124,.081,.039,.92]);
   for(let i=0;i<count-1;i++){
     if(i/count*3315<808||i/count*3315>1081)continue;
     const band=(n,k)=>point(n,10.64+1.13*k+.24*cos(.42*n+k)+.18*k*sin(n*.29),.028);
     for(let k=0;k<4;k++){
       const quad=[band(i,k),band(i,k+1),band(i+1,k+1),band(i+1,k)];
       if(quad.every(([x,,z])=>clearance(x,z)>10.36)){
         face([stripe,moss[1],moss[0],litter][k],...quad,Y);
         if(k===3&&sin(i*.42)+.42*cos(i*.73)>.22){
           const g=m('rough verge',[.117,.154,.052,.94]);
           for(let j=1;j<6;j++){
             const foot=lerp(quad[0],quad[2],j/6);
             const h=.28+.19*cos(i+j*2.42);
             face(g,foot,add(foot,[.14,h,.13]),add(foot,[.02,0,.41]),null,ctx.frames[i].r);
           }
         }
       }
     }
   }
 }
 // Roadside specimens alternate with drifts of smaller shrubs. Preserve
 // sightlines for pit buildings, grandstands and the overhead gantries.
 for(const s of [-1,1]){
   for(let i=0;i<count;i++){
     if(i>count-16||i<(s<0?(pink?5:11):19))continue;
     const phase=tau*i/count;
     const grove=sin(phase*9+.5*s)+.62*cos(phase*16+1.3);
     const curve=Math.abs(cross(ctx.frames[i].f,ctx.frames[i+6].f)[1]);
     const avenue=!pink&&s>0&&Math.abs(i/count*3315-945)<137;
     const gap=cos(i*.173)+.55*sin(i*.41);
     const near=rand(0,1)<(avenue?(gap<-.57?.067:.76):i<64?.76:.32+.103*grove);
     if(near){
       const h=rand(6.4,curve>.29?9.1:12.8);
       grow(point(i,s*(rand(16.5,23.5)+(avenue?2.7*gap:0)),-.16,rand(-1.7,1.7)),h,true,pink&&rand(0,1)<(i<64?.90:.697+.248*grove));
     }
     if(rand(0,1)<.48+.1*grove){
       const b=point(i,s*rand(11.6,15.3),-.05);
       if(clearance(b[0],b[2])<11.5)continue;
       const a=rand(0,tau),light=sunGap(b),vigor=.56+.61*light;
       for(let k=0;k<4;k++){
         const v=add(b,radial(a+k*1.56,rand(.1,1.32)*vigor));
         v[1]+=ctx.height(v[0],v[2]);
         const layer=pink?1:grove<-.39?.58:curve>.29?.74:1+.14*grove;
         plants.tuft(v,rand(.64,1.68)*vigor*layer,rand(1.24,2.85)*vigor,k%2?2:light>.71?1:0);
       }
       if(i%3===0){
         for(let j=0;j<4;j++){
           const r=rand(.62,1.1),v=add(b,radial(a+j*1.57,r*.48,-.21));
           v[1]+=ctx.height(v[0],v[2]);
           spray(pink&&i%2?m('cherry dawn'):m('leaf deep'),pink&&i%2?0:1,v,add(v,radial(a+j,1.07*vigor,1.74*r*vigor)),radial(a+j+1.57,2.32),Y);
         }
       }
     }
   }
 }
 for(let j=0;j<count*.46;j++){
   const i=Math.floor(rand(0,count));
   if(i<17||i>count-14)continue;
   const p=point(i,(j%2?1:-1)*rand(27,101),-.2);
   grow(p,rand(10,21),false,pink&&j%3===0);
 }
 // Pale, straw-edged clearings follow terrain contours. The grouped
 // plants sit in soft, irregular raised earth rather than a green slab.
 const patches=[m('bank loam',pink?[.189,.137,.084,.95]:[.132,.181,.055,.95]),
   m('bank sage',pink?[.088,.151,.066,.93]:[.102,.143,.046,.93]),
   m('bank straw',pink?[.227,.185,.081,.94]:[.209,.235,.062,.94])];
 const petals=pink?m('fallen blossom',[.79,.435,.476,.79]):null;
 for(let j=18;j<count-13;j+=3){
   const side=j%2?1:-1,at=(u,t,h=0)=>point(j,u*side,h,t);
   const u=rand(16,26),a=at(u,0);
   const r=Math.min(rand(3.2,6.6),clearance(a[0],a[2])-11.3);
   if(r<2||ctx.reserved(a[0],a[2],r))continue;
   const top=at(u,0,rand(.29,.87));
   const edge=Array.from({length:8},(_,k)=>at(u+r*.68*sin(k*tau/8),r*cos(k*tau/8),-.11));
   const cover=patches[Math.floor(rand(0,patches.length))];
   for(let k=0;k<8;k++)face(cover,edge[k],edge[(k+1)%8],top,null,Y);
   for(let k=0;k<6;k++)plants.tuft(lerp(edge[k],top,.23),rand(.43,.926),rand(1.3,2.5),k%3);
   if(pink)for(let k=0;k<7;k++){
     const d=rand(11.04,12.48)+.41*(1+cos(.48*j)),f=rand(-2.4,4.3)+1.05*sin(j*.13)+.13*k;
     const lift=rand(.017,.031),a=at(d-.21,f),b=at(d,f+.24),c=at(d+.15,f+.02),e=at(d,f-.14);
     litter(ctx,petals,[a,b,c],lift);
     litter(ctx,petals,[a,c,e],lift);
   }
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

import {scree,markGround} from './terrain.mjs';
import {X,Y,Z,add,mul,lerp,obox,beam,face,pipe,cos,sin,tau} from './geometry.mjs';

// Distances in metres. Keep the gaps between these sequences quiet so that
// the following corner can be recognised by its silhouette before the apex.
// [entrance, end, bank, district, feature, highlight in linear RGB]
export const zones={
 cape:[
  [152,365,1,'Beacon point','hut',[.035,.504,.488]],
  [935,1110,-1,'Upper terrace','tower',[.723,.252,.129]],
  [1895,2290,1,'Aqueduct road','rescue',[.096,.462,.612]],
  [2900,3190,-1,'Sailing club','beacon',[.074,.498,.483]]],
 ember:[
  [264,475,-1,'Timber crossing','hut',[.625,.095,.034]],
  [818,1080,1,'Railway cut','rescue',[.856,.325,.063]],
  [2045,2300,-1,'Maple bend','hut',[.406,.203,.097]],
  [2820,3175,1,'Fire lookout','tower',[.86,.237,.036]]],
 alpine:[
  [208,412,-1,'Cable station','rescue',[.77,.093,.033]],
  [757,1036,-1,'Cold proving lane','ice',[.09,.47,.74]],
  [1192,1466,1,'Lake lookout','hut',[.082,.29,.35]],
  [1902,2140,-1,'Summit timing','tower',[.58,.102,.044]]],
 mesa:[
  [140,304,1,'Sunstone arch','hut',[.86,.36,.064]],
  [468,686,-1,'West quarry','cargo',[.25,.37,.32]],
  [922,1125,1,'Wind farm','rescue',[.86,.25,.037]],
  [1390,1590,-1,'High pass','tower',[.36,.107,.045]]],
 harbour:[
  [156,315,-1,'Slipway','cargo',[.61,.29,.048]],
  [522,757,1,'North breakwater','beacon',[.073,.328,.48]],
  [946,1130,1,'Bonded yard','cargo',[.58,.141,.07]],
  [1490,1604,-1,'Harbour control','tower',[.037,.28,.32]]],
 verde:[
  [235,450,-1,'Race control','bridge',[.048,.39,.23]],
  [808,1081,1,'Pine avenue','rescue',[.132,.26,.101]],
  [1725,1926,-1,'Woodland chicane','hut',[.474,.352,.112]],
  [2580,2791,1,'Club straight','tower',[.019,.29,.128]]],
 sakura:[
  [174,365,1,'Observation wheel','festival',[.751,.064,.16]],
  [892,1170,-1,'Cedar grove','hut',[.08,.212,.151]],
  [1775,2075,1,'Lantern walk','festival',[.72,.224,.204]],
  [2840,3110,-1,'East garden','tower',[.33,.091,.146]]],
 marina:[
  [260,496,-1,'Gold promenade','beacon',[.87,.412,.086]],
  [1081,1417,-1,'Blue galleries','bridge',[.017,.198,.72]],
  [2014,2283,1,'Orchid plaza','tower',[.671,.023,.24]],
  [3040,3302,-1,'Yacht club','beacon',[.09,.46,.68]]],
 quay:[
  [126,294,-1,'Customs house','warehouse',[.542,.158,.071]],
  [502,684,1,'Foundry yard','cargo',[.89,.268,.035]],
  [1090,1290,-1,'Switching station','warehouse',[.17,.25,.27]],
  [1510,1740,-1,'Signal box','tower',[.718,.267,.053]]]
};

// Geometric enamel numerals keep the signs legible on the low preset and
// share a draw group with the existing white road paint.
export function stencil(group,number,p,height,normal){
 const word=String(number).padStart(2,'0');
 for(const [index,digit] of [...word].entries()){
   const x=(index-(word.length-1)/2)*.78;
   const bars=[[0,1,.625,.116],[.25,.75,.116,.46],[.25,.25,.116,.46],
      [0,0,.625,.116],[-.25,.25,.116,.46],[-.25,.75,.116,.46],[0,.5,.625,.116]];
   const mask=[63,6,91,79,102,109,125,7,127,111][digit];
   bars.forEach(([u,y,w,h],j)=>{
     if(!(mask&(1<<j)))return;
     const q=(a,b)=>p((x+u+a*w*.5)*height,(y-.5+b*h*.5)*height);
     face(group,q(-1,-1),q(-1,1),q(1,1),q(1,-1),normal);
   });
 }
}

// Build a reusable roadside set in local coordinates. Civilian access
// roads and all prop footprints stay outside the original race corridor.
export function districts(ctx){
 const {frames,count,point,name,m,rand,paint,steel,black,concrete,accent,glow,red,glass,clearance}=ctx;
 const distance=[0];
 for(let i=1;i<=count;i++){
   const [x,,z]=frames[i-1].p,[a,,b]=frames[i%count].p;
   distance.push(distance.at(-1)+Math.hypot(a-x,b-z));
 }
 ctx.stations=distance;
 const index=s=>Math.min(count-1,distance.findIndex(v=>v>=s));
 const lots=[];
 ctx.reserved=(x,z,r=0)=>lots.some(b=>Math.hypot(x-b[0],z-b[2])<8+r);
 const night=name==='marina';
 for(const [j,[from,to,bank,title,kind,hue]] of zones[name].entries()){
   const color=m('zone '+title,[...hue,.45,.23,night?.12:0]);
   const sign=(j+1)*10;
   const i=index(from),side=bank;
   const {r,f}=frames[i],out=mul(r,side);
   const v=(u,y,t=0)=>point(i,u*side,y,t);
   const block=(g,u,y,t,a,b,c)=>obox(g,v(u,y,t),mul(out,a/2),mul(Y,b/2),mul(f,c/2));
   const frontage=(g,u,y,t,w,h)=>{
     const q=(a,b)=>v(u,y+b*h/2,t+side*a*w/2);
     face(g,q(-1,-1),q(-1,1),q(1,1),q(1,-1),mul(out,-1));
   };
   // Stagger entries, with repeating colours but no continuous run of props.
   const axis=bank<0?-1:1;
   for(let station=from+18;station<to;station+=(kind==='ice'?18:kind==='festival'?24:53)){
     const n=index(station),p=(u,y,t=0)=>point(n,u*axis,y,t);
     const [x,,z]=p(12,0);
     if(clearance(x,z)<11.84)continue;
     const local=(g,u,y,t,w,h,d)=>obox(g,p(u,y,t),mul(frames[n].r,w*.5),mul(Y,h*.5),mul(frames[n].f,d*.5));
     if(title==='Blue galleries'){
       // Step the window behind deep, load-bearing frames. Diffuse
       // ceiling panels illuminate the interior instead of the kerb.
       const pane=m('gallery glass',[.032,.094,.216,.23,.49]);
       const ceiling=m('gallery ceiling',[.317,.382,.5,.5,.08,.19,64]);
       const site=p(17,0);
       if(clearance(site[0],site[2])>16.9){
         local(black,18,4,0,1.52,8,11.86);
         for(let j=0;j<2;j++){
           const h=4*j;
           local(pane,17.13,h+1.91,0,.24,3.52,11.54);
           local(concrete,15.87,h+3.89,0,3.58,.27,12.32);
           for(let k=-2;k<2;k++){
             const t=2.92*(k+.5);
             if((Math.floor(station)+j+k)%3!==0)
               local(ceiling,15.96,h+3.69,t,1.43,.123,2.38);
             local(steel,16.47,h+1.5,t,.079,.081,2.86);
             local(paint,16.63,h+.12,t,.65,.14,2.86);
           }
         }
         for(let k=-2;k<=2;k++)local(color,15.83,4,k*2.92,2.21,8.05,.31);
       }
     }
     if(title==='North breakwater'){
       const tide=m('tide mark',[.057,.092,.098,.37]);
       local(concrete,13.12,.68,0,1.1,1.41,7.8);
       local(tide,12.55,.29,0,.069,.57,7.81);
       for(const t of [-2.4,1.75]){
         pipe(black,p(12.21,.84,t),p(12.63,.84,t),.67,.67,12);
         pipe(tide,p(12.2,.84,t),p(12.21,.84,t),.66,.35,12);
         pipe(steel,p(13.1,1.34,t),p(13.1,1.94,t),.18,.29,7,true);
         local(steel,13.1,1.4,t,.81,.079,.81);
         local(paint,12.53,.89,t+.78,.04,.68,.119);
       }
     }
     if(title==='Woodland chicane'){
       const humus=m('pine litter',[.124,.081,.039,.92]);
       local(humus,14.18,.034,0,3.5,.07,6.26);
       for(let k=0;k<8;k++){
         const a=p(13.26+.54*cos(k),.07,k*.69-2.6);
         for(let l=0;l<7;l++){
           const b=add(a,[.65*cos(l),.37+.31*sin(l*3+k),.58*sin(l)]);
           const mid=lerp(a,b,.55),w=[.081*sin(l),.071,-.081*cos(l)];
           face(accent,a,add(mid,w),b,add(mid,mul(w,-1)),Y);
         }
         beam(humus,a,p(14.11,.12,k*.69-2.95),.12);
       }
     }
     if(title==='Lantern walk'){
       const petals=m('petal drifts',[.78,.389,.476,.93]);
       for(let k=0;k<18;k++){
         const a=p(11.37+.49*cos(k*7),.051,k*.16-1.42);
         face(petals,a,add(a,[.136,0,.036]),add(a,[.031,.01,.111]),null,Y);
       }
     }
     if(title==='West quarry'){
       // The same inclination runs across the exposed ends and the face.
       const beds=[0,4,2,1,3].map(i=>m('ridge'+i));
       const dust=m('sand drift',[.55,.35,.196,.913]);
       const dip=([x,y,z])=>[x,y+(x-frames[n].p[0])*.052-(z-frames[n].p[2])*.027,z];
       const origin=dip(p(16,0));
       const cut=(u,y,t=0)=>add(dip(p(u,y,t)),[0,-origin[1],0]);
       for(let k=0;k<3;k++){
         let y=k*2-(k===0?.36:.047);
         for(const [j,h] of [k===0?.723:.41,.77,.209,.69].entries()){
           const u=16.9+2.2*k+.127*cos(j+station),c=cut(u,y+h*.5);
           const axisU=add(cut(u+1.97,y+h*.5),mul(c,-1));
           const axisT=add(cut(u,y+h*.5,4.4-.5*k),mul(c,-1));
           obox(beds[(j+2*k)%beds.length],c,axisU,mul(Y,h*.5),axisT);
           y+=h;
         }
         const foot=(u,h,t)=>k?cut(u+2.2*k,h+k*2+.032,t):p(u,h,t);
         for(let j=0;j<13;j++){
           const r=.21+.13*cos(4*j+station),t=j*.47-2.85;
           const spill=(d,v)=>foot(15.12-d*(1.04+.22*sin(2*v+station)),.285*(1-d)-.03,v);
           face(dust,spill(0,t),spill(0,t+.47),spill(1,t+.47),spill(1,t),Y);
           scree(beds[(j+k)%5],foot(14.49+.24*cos(j),.069,t),r,.81*r,station+j);
         }
       }
       for(const t of [-2,1.7])local(black,14.5,.048,t,.92,.065,.187);
     }
     if(title==='Railway cut'){
       const shale=m('shale',[.217,.195,.16,.915]),moss=m('moss',[.137,.146,.059,.96]);
       const damp=m('stone damp',[.086,.081,.063,.45,.027]);
       // A fractured ledge, moss cap and wet seam, tapering to grade at
       // both ends of the exposed cutting. Keep the station markers clear.
       let last;
       for(let j=0;j<=16;j++){
         const t=j*1.63-13,base=15+.58*sin(j+station);
         const lift=sin(j*tau/32)*(4.1+.74*cos(j*3))-.05;
         const row=[p(base,-.14,t),p(base+.67,.26*lift,t),
           p(base+.43,.32*lift,t),p(base+1.35,.77*lift,t),
           p(base+2.1,lift,t),p(base+7,-.18,t)];
         if(last){
           // The earthworks near 945 m also carry trees. Stop the scope
           // before generating loose stones in the same materials.
           const finish=markGround(ctx,[damp,shale,moss]);
           for(const [k,g] of [damp,shale,j%4?shale:damp,moss,moss].entries())
             face(g,last[k],row[k],row[k+1],last[k+1],k===4?Y:mul(frames[n].r,-axis));
           finish();
         }
         last=row;
         for(let q=0;q<4;q++){
           const size=.23+.15*sin(j*5+q);
           scree(q?shale:damp,p(base-.31-.53*cos(j+q),.036,t+.37*q),size,.82*size,j+q);
         }
       }
     }
     // A small buried foot and stain ground the station posts on low shadow settings.
     local(black,12,.029,0,.51,.076,.436);
     local(steel,12,.109,0,.237,.144,.221);
     const tall=kind==='festival'||kind==='ice'||kind==='beacon';
     const h=tall?5.4:2.95;
     beam(steel,p(12,0),p(12,h),.095);
     if(kind==='festival'){
       beam(black,p(11.39,h),p(12.61,h),.081);
       for(const w of [11.52,12.48]){
         pipe(black,p(w,5.36),p(w,5.08),.035,.035,4);
         pipe(glow,p(w,4.19),p(w,5.04),.251,.264,8);
         for(const y of [4.21,4.97])pipe(color,p(w,y),p(w,y+.09),.29,.29,8,true);
       }
     }else{
       const panel=(g,w,a,b)=>beam(g,p(12,a),p(12,b),w,w,frames[n].f);
       panel(color,.32,1.1,h-.02);panel(tall?glow:paint,.338,h-.38,h-.04);
       if(kind==='ice')for(const d of [-1,1])
         beam(paint,p(11.79,2.97-.34*d,-.19),p(12.21,2.97+.34*d,-.19),.098);
     }
   }

   // Most sites are a small marshal island. One has room for a long
   // warehouse or store. Sampling the actual route catches folded hairpins.
   const [x,,z]=v(18,0);
   if(clearance(x,z)<17.85)continue;
   lots.push([x,0,z]);
   block(concrete,18,.06,0,12,.17,15);
   block(black,18,.152,0,11.7,.025,14.73);
   for(const a of [-1,1])block(paint,18,.17,a*6.9,10.71,.018,.135);

   if(kind==='tower'||kind==='bridge'||kind==='beacon'){
     const height=kind==='bridge'?23:kind==='tower'?15:19;
     block(black,17,height*.5,0,3.8,height,4);
     for(const a of [-1,1]){
       block(color,15.05,height*.5,a*1.88,.25,height,.29);
       block(paint,17,height*.5,a*2.05,.39,height,.24);
     }
     block(glass,17,height-.62,0,6.1,3.46,7.61);
     for(const h of [-2.42,.91,1.14])block(h>1?color:paint,17,height+h,0,7,.28,8);
     for(let k=-2;k<=2;k++)block(steel,13.90,height-.68,k*1.79,.18,3.14,.146);
     block(glow,13.59,height-2.55,0,.16,.12,7.6);
     beam(steel,v(17,height),v(17,height+5.4),.18);
     block(red,17,height+5.4,0,.4,.44,.4);
     if(kind==='beacon'){
       for(let k=0;k<3;k++)block(glow,17,3+k*3.4,0,3.91,.53,4.1);
       for(const a of [-1,1])beam(color,v(18,0,a*4.3),v(17,height-2.33,a*2),.62);
     }else{
       for(let k=0;k<4;k++){
         frontage(steel,15.02,4.16+k*2.03,0,3,.066);
         stencil(k===0?glow:paint,sign+k,(a,b)=>v(14.98,3.1+k*2.03+b,a*side),1.32,mul(out,-1));
       }
     }
     if(kind==='bridge'){
       // A stepped glass pedestrian bridge, with a suspended V truss.
       block(concrete,-13,4,0,3,8,4);
       block(steel,0,7,0,30.4,.53,4.2);
       block(glass,0,8.63,0,30.1,2.76,4.06);
       for(const y of [7.28,10.1])block(y>8?color:paint,0,y,0,30.1,.28,4.69);
       for(let k=-6;k<=6;k++){
         const a=k*2.26;
         block(steel,a,8.65,0,.132,2.79,4.14);
         if(k<6)beam(paint,v(a,k%2?7.44:9.96,-2.19),v(a+2.26,k%2?9.96:7.44,-2.19),.157);
       }
       block(glow,0,6.67,-1.88,24,.16,.24);
     }
   }else if(kind==='cargo'||kind==='warehouse'){
     const brick=m('brick',[.334,.117,.057,.79]);
     if(title==='Customs house'){
       const mortar=m('mortar',[.148,.103,.084,.97]);
       const fired=m('brick shade',[.171,.061,.034,.89]);
       const sun=m('brick sun',[.372,.152,.077,.91]);
       const streak=m('rust runoff',[.166,.057,.021,.831]);
       const oak=m('rail timber',[.111,.061,.027,.832]);
       const lime=m('limewash',[.393,.311,.249,.925]);
       // A dark rear wall visible through three shallow arched portals.
       block(brick,21.98,4.18,0,3.1,8.24,14.1);
       block(brick,18.3,6.48,0,4.3,3.61,14.12);
       block(steel,18.31,8.39,0,5.18,.24,14.6);
       for(let k=-1;k<=1;k++){
         const t=4.4*k;
         // A weathered stone lip and recessed timber floor behind the rails.
         block(fired,15.91,.191,t,.74,.059,3.63);
         block(lime,15.59,.233,t,.168,.039,3.52);
         for(let q=0;q<9;q++)
           block(q%3?oak:mortar,16.413+q*.414,.177,t,.396,.024,3.595);
         for(let q=-3;q<=3;q++){
           frontage(q%2?fired:sun,16.132,5.25,t+q*.605,.584,.292);
           if(q%2===0){
             const u=t+q*.624,h=.6+.39*cos(k-q*2);
             face(streak,v(16.112,8.27,u-.074),v(16.112,8.27-h,u),
               v(16.112,8.27-h*.83,u+.039),v(16.112,8.27,u+.136),mul(out,-1));
           }
         }
         block(oak,16.129,5.72,t,.24,.24,4.36);
         block(steel,15.96,5.72,t,.121,.34,.135);
         block(black,20.23,2.39,t,.16,4.36,4.17);
         block(glass,20.08,2.78,t,.105,2.8,3.86);
         block(steel,19.94,2.71,t,.14,2.9,.15);
         block(steel,19.94,2.71,t,.14,.12,3.98);
         block(concrete,17.86,4.57,t,4.49,.18,4.35);
         const at=a=>v(16.08,2.54+1.94*sin(a),t+1.98*cos(a));
         for(let a=0;a<10;a++)beam(concrete,at(a*tau/20),at((a+1)*tau/20),.47,.38,out);
         for(const s of [-1,1]){
           const pier=t+2*s;
           block(mortar,17.98,1.39,pier,4.24,2.65,.4);
           for(let j=0;j<9;j++){
             const y=.325+j*.271;
             const color=j===0||j===1?fired:(j+k+s)%4?brick:sun;
             block(color,15.86,y,pier,.124,.244,.374);
             for(let n=0;n<6;n++){
               const u=16.24+n*.66;
               block((n+j)%5?color:fired,u,y,pier-s*.192,.637,.24,.068);
             }
           }
           block(fired,15.91,.332,pier,.61,.386,.425);
           block(lime,15.91,.563,pier,.68,.083,.444);
           block(steel,18.33,.183,t+s*1.09,4.68,.041,.093);
         }
         if(k!==1){
           block(glow,18.2,4.41,t,.32,.11,2.6);
           block(color,18.19,.71,t-.86,.83,1.14,1.16);
           for(let l=0;l<3;l++)block(steel,17.75,.69+l*.22,t-.86,.08,.044,.88);
         }
       }
     }else if(kind==='warehouse'){
       block(brick,20,4.14,0,7.1,8.3,14);
       block(steel,19.5,8.34,0,8.29,.41,14.67);
       block(glass,16.31,6.28,0,.29,1.91,13.3);
       for(let k=-3;k<=3;k++)block(concrete,16.19,6.23,k*2.10,.24,2.15,.23);
       for(let k=-1;k<=1;k++){
         const t=k*4.46;
         block(color,16.33,2.39,t,.29,4.36,4.04);
         for(let a=1;a<12;a++)frontage(black,16.156,.21+a*.36,t,4.05,.06);
         stencil(paint,sign+k,(a,b)=>v(16.10,2.84+b,t+a*side),1.25,mul(out,-1));
         block(steel,15.63,4.86,t,1.98,.23,4.21);
         block(glow,14.86,4.71,t,.20,.16,2.4);
       }
     }else if(title==='Bonded yard'){
       const oxide=m('oxide',[.23,.091,.033,.76,.14]);
       const streak=m('rust runoff',[.146,.046,.017,.92]);
       const patina=m('dock patina',[.112,.132,.122,.584,.52]);
       const seal=m('loading gasket',[.023,.024,.027,.79]);
       const hazard=m('handling label',[.682,.445,.087,.73]);
       block(black,21,3.67,0,4.29,7.18,14.38);
       for(let k=-1;k<=1;k++){
         const t=k*4.29;
         block(steel,18.26,5.71,t,3.87,.29,4.35);
         if(k!==0)block(glow,17.46,5.49,t,.19,.12,2.41);
         for(const side of [-1,1]){
           block(concrete,18.16,2.97,t+2.01*side,2.27,5.91,.37);
           block(seal,18.39,2.62,t+1.76*side,.42,4.94,.19);
           block(k===0?black:color,18.61,2.61,t+.82*side,.3,4.88,1.58);
           block(seal,18.42,2.61,t+.052*side,.15,4.88,.085);
           // Lower rub plate, chipped coating and tapered stains below
           // the hinge pins. Keep the locking hardware proud of the paint.
           frontage(patina,18.437,.426,t+.82*side,1.563,.491);
           for(let q=0;q<7;q++){
             const u=t+side*(.21+.195*q);
             frontage(q%3?oxide:steel,18.419,.319+.117*sin(q+k),u,.081+.052*cos(q),.062);
           }
           for(const h of [.84,2.43,4.52]){
             const dz=t+1.52*side,l=.41+.253*cos(h*4+k);
             block(patina,18.387,h,dz,.166,.217,.256);
             block(oxide,18.269,h,dz+.06*side,.116,.297,.096);
             face(streak,v(18.428,h,dz-.081),v(18.428,h-l,dz),v(18.428,h,dz+.072),null,mul(out,-1));
           }
           for(const offset of [.43,1.32]){
             const dz=t+side*offset;
             block(steel,18.326,2.66,dz,.085,4.7,.076);
             for(const h of [.46,2.18,4.86])block(steel,18.32,h,dz,.18,.13,.224);
           }
           block(steel,18.26,1.96,t+side*.721,.071,.091,.66);
         }
         frontage(hazard,18.425,3.54,t+.81,.59,.48);
         frontage(black,18.404,3.6,t+.84,.32,.081);
       }
     }else if(title!=='Foundry yard'){
       for(let k=0;k<5;k++){
         const d=15.1+k%3*2.79,y=1.47+(k>=3?2.64:0),t=k%2?1.33:-1.66;
         block([color,accent,steel][(j+k)%3],d,y,t,2.52,2.58,9.7);
         for(let i=-9;i<=9;i++)frontage(black,d-1.31,y,t+i*.49,.095,2.29);
         for(const a of [-1,1])block(steel,d+a*.95,y,t-4.88,.096,2.56,.09);
       }
     }
     for(let k=0;k<3;k++){
       const t=k*1.16-5;
       block(k%2?concrete:color,13.66,.82,t,1.46,1.34,1.08);
       for(const a of [-1,1])block(black,13.66,.82,t+a*.29,1.5,1.38,.085);
     }
   }else{
     const w=kind==='ice'?4.86:3.82;
     block(color,16,1.73,2.5,4,3.1,w);
     block(glass,15.97,2.49,2.5,4.14,1.39,w+.19);
     block(black,16,3.41,2.5,4.49,.23,w+.73);
     block(paint,16,3.61,2.5,4.54,.18,w+.81);
     for(const a of [-1,1])block(steel,13.9,2.4,2.5+a*w*.443,.126,1.68,.126);
     stencil(paint,sign,(a,b)=>v(13.96,1+b,2.5+a*side),.86,mul(out,-1));
     // Capped maintenance van with contrasting sill, glazing and a light bar.
     const h=kind==='rescue'?1.47:1.11;
     block(paint,15.55,h*.5+.56,-3,2.12,h,4.72);
     block(black,15.55,.59,-3,2.17,.23,4.85);
     block(glass,15.55,h+.68,-4.32,2.15,.75,1.58);
     block(paint,15.55,h+1.11,-3,2.17,.15,4.31);
     block(paint,15.55,h+.72,-2.03,2.14,.68,2.8);
     block(color,15.55,h+1.28,-4.34,1.3,.19,.34);
     block(color,15.55,1.11,-3,2.18,.26,4.81);
     for(const a of [-1,1])for(const b of [-1,1]){
       pipe(black,v(15.55+a*.74,.61,-3+b*1.49),v(15.55+a*1.16,.61,-3+b*1.49),.46,.46,9,true);
       block(glow,15.55+a*.75,1.3,-5.39,.39,.25,.07);
     }
   }
   // The approach gate fits on the existing concrete apron. Keep the
   // cable against the cabinet and well below the top rail.
   const end=j%2?1:-1;
   block(steel,12.88,.85,end*5.98,.65,1.39,.77);
   block(color,12.54,.91,end*5.98,.06,1.18,.68);
   block(black,12.49,1.16,end*5.98,.05,.22,.46);
   for(const t of [4.42,5.32]){
     block(steel,12.36,1.01,end*t,.118,1.73,.118);
     block(paint,12.36,1.9,end*t,.16,.085,.16);
     for(const y of [.53,1.47])block(black,12.28,y,end*t,.13,.18,.11);
   }
   for(const y of [.48,1.55])block(steel,12.36,y,end*4.87,.079,.095,.92);
   beam(black,v(12.87,.37,end*5.88),v(12.4,.31,end*5.32),.072);
   if(j===0||j===2)for(const t of [3.18,3.98]){
     const y=t>3.5?1.39:1.47;
     const at=(h,z=0)=>v(12.58,h+.17,t+z);
     for(const d of [-.13,.13]){
       pipe(black,at(0,d),at(.83,d*.59),.095,.113,5);
       beam(color,at(y-.16,d),at(.88,d*1.72),.11);
     }
     pipe(color,at(.8),at(y),.185,.222,6,true);
     pipe(paint,at(1.02),at(1.11),.205,.211,6);
     pipe(black,at(y),at(y+.28),.103,.14,6,true);
     pipe(paint,at(y+.21),at(y+.31),.156,.098,6,true);
   }
   if(title==='Foundry yard'){
     // Inset loading bays, patched brick, downspouts and disused rail.
     const brick=m('brick',[.334,.117,.057,.79]);
     block(brick,21.6,4.12,0,3.8,8,14);
     for(const t of [-4.5,0,4.5]){
       block(black,19.65,3.23,t,.24,6.1,4.27);
       block(steel,19.49,3.14,t,.12,5.74,3.87);
       for(let n=0;n<11;n++)block(black,19.415,.67+n*.49,t,.052,.04,3.83);
       block(concrete,19.28,6.36,t,.96,.46,4.33);
       block(brick,19.31,3.31,t+2.18,.88,6.35,.41);
       pipe(steel,v(18.81,.22,t+2.17),v(18.81,7.94,t+2.17),.096,.096,6);
       beam(steel,v(19.2,8.1,t-2.1),v(19.2,9.58,t+2.1),.29,1.74);
     }
     for(const d of [12.4,13.69])block(steel,d,.186,0,.071,.036,12.7);
   }
   if(title==='Yacht club'){
     const warm=m('club dining',[.78,.41,.186,.52,.06,.33,64]);
     for(let k=-2;k<2;k++){
       block(black,13.92,18.3,(k+.5)*1.79,.16,2.77,1.64);
       block(warm,13.81,18.64,(k+.5)*1.79,.08,1.75,1.48);
       for(const y of [17.36,19.8])block(paint,13.64,y,(k+.5)*1.79,.65,.112,1.68);
     }
   }
   // Catch fencing interrupted by the access bay, alternating sponsor slats.
   const guard=j%2?1:-1;
   for(let k=0;k<5;k++){
     const t=guard*(8+3*k);
     const site=v(11.45,0,t);
     if(clearance(site[0],site[2])<10.9)continue;
     block(steel,11.45,1.82,t,.122,3.64,.13);
     if(k===0)continue;
     for(const y of [1.4,2.45,3.58])block(steel,11.45,y,t-1.5*guard,.048,.052,3);
     if(k%2){
       block(color,11.48,1.98,t-1.5*guard,.114,.75,2.91);
       for(let q=0;q<3;q++)beam(paint,v(11.38,1.74,t-1.5*guard-.57+q*.4),v(11.38,2.24,t-1.5*guard-.23+q*.4),.105);
     }
   }
 }
}

import {X,Y,Z,add,mul,lerp,obox,beam,face,pipe,cos,sin,tau} from './geometry.mjs';

// Distances in metres. Keep the gaps between these sequences quiet so that
// the following corner can be recognised by its silhouette before the apex.
// [entrance, end, bank, district, feature, highlight in linear RGB]
export const zones={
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
     if(kind==='warehouse'){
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
     }else{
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

import {Y,box,face,beam,pipe,cos,sin,mix,sat,smooth,tau} from './geometry.mjs';

// Water has its own static geometry. u is a shoreline-to-depth weight, v a
// wind exposure. Both paths can drop normal animation without
// losing the shore profile. World-space waves never move the waterline.
function sheet(g,n,columns,point){
 const width=columns.length;
 for(let j=0;j<=n;j++){
   const row=g.v.length/8;
   for(const [i,d] of columns.entries()){
     const [[x,y,z],depth]=point(d,j/n);
     g.v.push(x,y,z,0,1,0,sat(depth),1);
     if(i&&j){
       const a=row+i-width-1,b=a+1,c=a+width+1,h=c-1;
       const p=g.v;
       const up=(k,l,m)=>(p[8*l+2]-p[8*k+2])*(p[8*m]-p[8*k])-(p[8*l]-p[8*k])*(p[8*m+2]-p[8*k+2]);
       for(const [l,r] of [[b,c],[c,h]]){
         const cross=up(a,l,r);
         if(Math.abs(cross)>1e-7)g.i.push(a,cross>0?l:r,cross>0?r:l);
       }
     }
   }
 }
}

// Stamp the real obstacle footprints onto the water grid at bake time.
// The lee extends downwind (+X, slightly +Z). Overlap by taking the strongest
// shelter so adjacent rocks and pilings never give a negative wave amplitude.
export function shelter(ctx,x,z,rx,rz){
 (ctx.obstacles??=[]).push({x,z,rx,rz});
}
export function windMask(ctx){
 const v=ctx.m('water').v;
 for(let k=0;k<v.length;k+=8){
   const x=v[k],z=v[k+2],depth=v[k+6];
   let cover=0;
   for(const o of ctx.obstacles){
     const dx=x-o.x,dz=z-o.z;
     const trail=Math.min(Math.max(dx,0),o.rx*2);
     const u=(dx-trail)/(o.rx+3),w=(dz-.24*trail)/(o.rz+3);
     const d2=u*u+w*w;
     if(d2<4)cover=Math.max(cover,(1-smooth((d2-.35)/3.65))*(1-.17*trail/o.rx));
   }
   const gust=.5+.27*sin(.035*x+.016*z)+.23*cos(.058*z-.021*x);
   const open=ctx.name==='alpine'?.49+.51*gust:ctx.name==='harbour'?.59+.41*gust:.79+.21*gust;
   const basin=ctx.name==='marina'||ctx.name==='harbour';
   v[k+7]=sat(open*(.44+.56*depth)*(1-(basin?.992:.94)*cover));
 }
}

export function lake(g,edge,polar){
 // Vary the width of the shelf instead of painting a concentric stripe.
 sheet(g,280,[0,1,3,6,11,19,38,72,130,215,300,360],(d,t)=>{
   const a=tau*t,r=edge(a),shelf=11+4*sin(8*a)+2*cos(21*a);
   const depth=d<=38?d:mix(38,r,(d-38)/322);
   return [polar(a,r-depth,.003),smooth(depth/(shelf*1.27))];
 });
}

// Segments match the cliff and the side caps exactly. The eight-metre reef
// fades into the sea, with the gradient bending around wave-cut spurs.
export function ocean(g,coast,south,north,far){
 const cols=[0,1,2.5,5,8,12,18,31,52,83,125,185,260,340,420,520,630,750,890,1050,1240,1460];
 sheet(g,116,cols,(d,v)=>{
   const z=mix(south,north,v);
   return [[coast(z)-d,-1.17,z],smooth(d/(11+2.7*sin(z*.068)+1.3*cos(z*.17)))];
 });
 for(const [z,s] of [[north,1],[south,-1]]){
   const coastX=coast(z);
   const edges=[...cols].reverse().map(d=>coastX-d);
   for(let j=1;j<=26;j++)edges.push(mix(coastX,far,j/26));
   sheet(g,14,edges,(x,v)=>{
     const u=Math.max(0,coastX-x);
     return [[x,-1.17,z+s*v*920],smooth(Math.hypot(u,920*v)/(11+2.7*sin(z*.068)+1.3*cos(z*.17)))];
   });
 }
}

// Only attach white water to exposed stone at its intersection with the
// sea. Wet lower ledges wrap the stack and darken before the dry cap.
export function breakers(ctx,x,z,rx,rz,ring,previous){
 const wet=ctx.m('wet chalk',[.18,.127,.085,.397,.043]);
 const pale=ctx.m('spindrift',[.614,.754,.69,.403]);
 const at=(k,y,push=0)=>{
   const a=previous[k],b=ring[k];
   const t=sat((y-a[1])/(b[1]-a[1]));
   const px=mix(a[0],b[0],t),pz=mix(a[2],b[2],t);
   return [px+push*(px-x)/rx,y,pz+push*(pz-z)/rz];
 };
 for(let k=0;k<ring.length;k++){
   const n=(k+1)%ring.length;
   if(Math.max(previous[k][1],previous[n][1])>=-1.17||Math.min(ring[k][1],ring[n][1])<-.89)continue;
   const hi=j=>at(j,-.92+.081*sin(j*3+x)+.043*cos(j*2-z),.039);
   face(wet,at(k,-1.23,.039),at(n,-1.23,.039),hi(n),hi(k),-1);
   if((previous[k][0]-x)/rx>.06 || sin(.85*z+3*k)+.36*cos(x+1.7*k)<-.49)continue;
   const fetch=sat((x-previous[k][0])/rx);
   const white=(j,t)=>at(j,-1.132+.019*cos(j+z),.04+t*(.35+.92*fetch)*(.71+.48*sin(z*.142+2*j)));
   face(pale,white(k,0),white(n,0),white(n,.56+.21*sin(z+k)),white(k,.71+.23*cos(x-k)),Y);
 }
}

export function dock(ctx){
 const port=ctx.name==='harbour';
 const x=port?-12.1:-11.4,y=port?.013:.005,z0=port?-468:-640,z1=port?572:908;
 const width=port?312:364;
 const g=ctx.m('water',port?[.039,.125,.156,.145,.13,0,16]:[.025,.086,.129,.108,.32,0,16]);
 // Preserve the bounding box of Port Azure's former dock_water. Its west
 // straight bows 4.36 m towards the sea. Recess the shore and quay around
 // this bend rather than letting the old rectangle clip the dry road.
 const inset=z=>port?5.9*smooth((z+184)/52)*smooth((182-z)/54):0;
 // Spend water vertices close to the piles and moorings. Keep the same
 // number of columns and allow larger, quiet facets out in the channel.
 sheet(g,port?390:388,[0,.6,1.8,3,5,8,12,16,21,27,35,47,63,86,112,188,width],(d,t)=>{
   const z=mix(z0,z1,t);
   return [[x-d-inset(z)*(1-d/width),y,z],smooth(d/(port?11+2*sin(.036*z):8+1.4*cos(.045*z)))];
 });
 const stone=ctx.m('quay stone',[.244,.235,.211,.81]);
 const damp=ctx.m('stone damp',[.078,.089,.082,.32,.09]);
 const timber=ctx.m('pile tide',[.045,.066,.081,.28,.16]);
 const iron=ctx.m('dock patina',[.112,.132,.122,.584,.52]);
 const amber=ctx.m('dock amber',[.738,.40,.185,.39,.04,.61,64]);
 const pitch=port?7.4:8.8;
 const start=port?-211:-279;
 for(let i=0;i<(port?61:86);i++){
   const z=start+i*pitch;
   const bank=x-inset(z),xx=bank-(port?.56:1.64);
   if(ctx.clearance(xx,z)<11.37)continue;
   // Broad coping, damp tide line and a narrow shadow below the overhang.
   const course=(material,offset,h,w,d)=>{
     const end=s=>{
       const u=z+s*pitch*.5;
       return [x-inset(u)+offset,h,u];
     };
     beam(material,end(-1),end(1),w,d);
   };
   course(stone,.13,.29,.83,.66);
   course(damp,-.315,.111,.088,.31);
   course(damp,-.315,.489,.091,.081);
   course(stone,.087,.604,1.019,.177);
   if(port){
     // Mineral deposits at the ends of the individual blocks. Streaks
     // cross the edge of the coping and end at the wet course below it.
     const salt=ctx.m('salt line',[.172,.181,.164,.71]);
     const q=(t,h,o)=>[x-inset(z+t)+o,h,z+t];
     const t=pitch*.38*sin(i*3.46),w=.22+.16*cos(i*.46);
     face(salt,q(t,.272,-.311),q(t+w,.272,-.311),q(t+w*.46,.51,-.311),q(t-.07,.51,-.311),[-1,0,0]);
     face(damp,q(t-.11,.702,-.406),q(t+w,.702,-.406),q(t+w+.13,.702,.49),q(t,.702,.49),Y);
   }
   if(i%2)continue;
   shelter(ctx,xx,z,1.53,1.44+.3*cos(.52*i));
   pipe(timber,[xx,-.16,z],[xx,1.55,z],.41,.36,7,true);
   pipe(damp,[xx,-.07,z],[xx,.42,z],.433,.421,7);
   pipe(iron,[xx,1.19,z],[xx,1.38,z],.398,.392,7);
   // Small lights above the piles break the edge into lit and dark spans.
   if(port?i%6!==2:i%8===0||i%8===2){
     box(iron,[xx,1.57,z],[.68,.124,.68]);
     box(port?amber:ctx.neon,[xx,1.72,z],[.42,.208,.42]);
     box(iron,[xx,1.86,z],[.56,.082,.56]);
   }
 }
 if(port)for(let i=0;i<8;i++){
   const z=-184+i*58,px=-64-i%2*43;
   shelter(ctx,px,z,24.5,12.5);
   box(damp,[px+24.52,.3,z],[.15,.625,24.95]);
   for(let j=-2;j<=2;j++){
     const u=z+5*j;
     box(timber,[px+24.79,.57,u],[.56,1.21,.676]);
     box(iron,[px+24.81,1.143,u],[.625,.21,.77]);
     if(j%2)box(amber,[px+24.47,1.44,u],[.42,.41,.39]);
   }
 }
}

import {Y,O,add,mul,sub,unit,cross,lerp,beam,pipe,face,box,cos,sin,tau,grid} from './geometry.mjs';
import {scree} from './terrain.mjs';
import {lake,shelter} from './water.mjs';
import {nursery} from './plants.mjs';

// Continuous erosion bands. The snow line follows the whole profile and
// never changes elevation at an individual triangle. Blend normals over the
// strata so that low sun reveals broad planes and shallow gullies.
export function ridges({name,m}){
 const alpine=name==='alpine',sakura=name==='sakura';
 const [cx,cz]=alpine?[400,0]:[285,230];
 const colors=alpine?[[.07,.113,.134],[.119,.169,.196],[.178,.236,.271],[.46,.55,.62],[.768,.838,.898]]:
   sakura?[[.077,.139,.123],[.119,.178,.193],[.186,.243,.275],[.39,.48,.56],[.80,.813,.844]]:
   [[.051,.105,.081],[.091,.143,.075],[.112,.187,.124],[.18,.244,.178],[.208,.282,.198]];
 for(let layer=0;layer<2;layer++){
   const rocks=colors.map((rgb,i)=>m('ridge'+layer+'_'+i,[...rgb.map((c,k)=>layer?
     (alpine?c*.705+[.116,.144,.176][k]:c*.54+[.147,.178,.219][k]):c),.948]));
   if(alpine)rocks.push(m('ridge'+layer+'_weathered',layer?
     [.147,.186,.212,.975]:[.082,.118,.129,.975]));
   const N=240,H=14,phase=layer*3;
   const contour=(a,t)=>{
     const rise=.55+.18*sin(7*a+phase)+.149*cos(13*a-1.5*layer)+.059*sin(32*a)+.027*sin(73*a+1.23);
     const saddle=.12*cos(a*3+phase)-.095*sin(a*4-.7*layer);
     const spur=alpine?(.1*sin(17*a+phase)+.036*cos(47*a))*(layer?.42:1):
       layer?0:.067*sin(29*a)*cos(13*a)+.039*cos(61*a);
     const crest=(alpine?178:sakura?120:59)*(.46+rise+saddle+spur)*(1+.86*layer);
     const edge=(alpine?503:811)+layer*305+13*sin(a*14)+9*cos(31*a);
     const gully=sin(23*a+.84*t+phase)*sin(11*a-3*t)+.38*sin(68*a+t*4.9);
     const r=edge+t*261+12*gully*t+4*sin(a*3+3*t);
     const sculpt=3.86*sin(11*t+sin(6*a))+4.27*gully+1.12*cos(t*18+3*a);
     const h=-9+crest*(.87*t+.13*t*t)+sculpt;
     return [cx+r*cos(a),h,cz+r*sin(a)];
   };
   const sample=Array.from({length:N},(_,i)=>{
     const a=tau*i/N;
     return Array.from({length:H+1},(_,j)=>contour(a,j/H));
   });
   const at=(i,j)=>sample[(i+N)%N][Math.min(H,Math.max(0,j))];
   const normals=sample.map((line,i)=>line.map((p,j)=>unit(cross(
     sub(at(i+1,j),at(i-1,j)),sub(at(i,j+1),at(i,j-1))))));
   const maps=rocks.map(()=>new Map());
   for(let i=0;i<N;i++)for(let j=0;j<H;j++){
     const a=tau*i/N,t=j/H,h=(at(i,j)[1]+at(i+1,j+1)[1])*.5;
     const line=(alpine?148:163)+9*sin(a*14)+5*cos(a*31);
     const band=t+.13*sin(a*7+phase)+.038*cos(a*43+3*t);
     // Shelves retain snow below the snowline. Steep outcrops stay exposed.
     const slope=Math.abs(normals[i][j][1]);
     let shade=(alpine||sakura)&&h>.83*line?3:band>.64?2:band>.24?1:0;
     if(alpine){
       const hollow=(at(i-1,j)[1]+at(i+1,j)[1])*.5-at(i,j)[1];
       const ledge=at(i,j+1)[1]-2*at(i,j)[1]+at(i,j-1)[1];
       const snow=h>line+35*(.84-slope)+5*sin(a*9+3*t)&&hollow>1.3&&slope>.57;
       const shadow=normals[i][j][0]<-.26||hollow>3.5;
       // Leave wind-scoured crests bare. Broad shaded faces, stained
       // recesses and isolated snow pockets remain legible at distance.
       if(snow)shade=4;
       else if((ledge<-.58&&shadow)||hollow>7)shade=5;
       else if(shadow||slope<.49)shade=Math.max(0,shade-1);
     }else if(sakura&&h>line)shade=4;
     const g=rocks[shade],map=maps[shade];
     const vertex=(u,v)=>{
       const k=(u%N)*(H+1)+v;
       if(!map.has(k)){
         map.set(k,g.v.length/8);
         g.v.push(...at(u,v),...normals[u%N][v],u/N,v/H);
       }
       return map.get(k);
     };
     const lo=vertex(i,j),next=vertex(i+1,j),top=vertex(i,j+1),other=vertex(i+1,j+1);
     g.i.push(lo,next,top,top,next,other);
   }
 }
}

export function alpinePark(ctx){
 const {m,point,steel,glass,paint,accent,black,glow,rand}=ctx;
 const water=m('water',[.014,.182,.245,.117,.24,0,16]);
 const bank=m('shingle',[.25,.27,.26,.92]);
 const needles=[[.017,.055,.036],[.028,.096,.064],[.043,.135,.087]].map((rgb,i)=>m('spruce'+i,[...rgb,.9]));
 const trunk=m('bark',[.082,.047,.036,.91]);
 const polar=(a,r,y)=>[400-r*cos(a),y,r*sin(a)];
 // The lake and its shore always finish behind the inner collision rail.
 const damp=m('shingle wet',[.089,.119,.134,.49,.068]);
 const rock=m('limestone',[.173,.196,.202,.91]);
 const plants=nursery(ctx);
 // Close the shore against a damp intertidal strip, then pebbled banks.
 const edge=t=>369+5*sin(6*t)+4*cos(13*t)+1.61*cos(38*t);
 lake(water,edge,polar);
 for(let i=0;i<280;i++){
   const a=tau*i/280,b=tau*(i+1)/280;
   const u=polar(a,edge(a),.003),v=polar(b,edge(b),.003);
   const p=t=>polar(t,edge(t)+2.8+sin(27*t),.168);
   face(damp,u,p(a),p(b),v,Y);
   face(bank,p(a),polar(a,383,.026),polar(b,383,.026),p(b),Y);
   // Low, broken outcrops in the shallows. The stones and contact mask
   // stay fixed while the shader scrolls only the ripple normals.
   if(sin(a*13)+.71*cos(a*37)>.23){
     const tide=m('tide rock',[.135,.161,.168,.57,.04]);
     for(let j=0;j<8;j++){
       const t=a+(b-a)*j/8,r=.13+.58*(.5+.5*sin(i*1.61+j*2.73))**2;
       const root=polar(t,edge(t)+.45+1.22*cos(i+j*2.4),-.067);
       scree(j%3?tide:damp,root,r,r*(.56+.21*sin(i+j)),i*.72+j);
       if(r>.61)shelter(ctx,root[0],root[2],r,r*.7);
     }
   }
   // Exposed points on the lake lookout. Split slabs meet the
   // waterline with a dark wet lower edge and a lighter broken cap.
   if(a>2.98&&a<3.67){
     for(let j=0;j<3;j++){
       for(let k=0;k<6;k++){
         const theta=a+j*.007+.0011*k,size=.23+.16*sin(k*4+i);
         scree(k%2?damp:rock,polar(theta,edge(theta)+1.15+1.85*cos(i+j+k),.054),size,.57*size,i+k);
       }
       const t=a+j*.007, r=edge(t)-1.9+2.55*cos(7*i+j*3);
       const h=.52+.26*sin(i*3.1+j),center=polar(t,r,h);
       shelter(ctx,center[0],center[2],2.1,1);
       const ring=Array.from({length:6},(_,k)=>{
         const phi=k*tau/6,dx=2.1*cos(phi),dz=sin(phi);
         return [polar(t+dz/370,r+dx,-.13),
           polar(t+.72*dz/370,r+.65*dx,h*(.78+.18*cos(phi+i)))];
       });
       for(let k=0;k<6;k++){
         const [lo,hi]=ring[k],[next,other]=ring[(k+1)%6];
         face(damp,lo,next,other,hi,sub(hi,center));
         face(k%3?rock:bank,hi,other,center,null,Y);
       }
     }
   }
   if(i%5!==0){
     const root=polar(a,381+rand(-1,1.6),0);
     plants.tuft(root,rand(.62,1.39),rand(2,4.4),i%7?2:1);
   }
 }
 // Talus, slabs and windblown plants below the glacial rim.
 for(let i=0;i<530;i++){
   const a=rand(.42,6.08),r=rand(416,449),h=rand(1.4,6.5);
   const spread=h*rand(.91,1.27);
   const v=polar(a,r,0);
   if(ctx.reserved(v[0],v[2],spread))continue;
   const ring=Array.from({length:6},(_,j)=>{
     const t=tau*j/6+a;
     const w=spread*rand(.81,1.17);
     const p=(d,y)=>add(v,[w*d*cos(t),y,w*d*sin(t)*.77]);
     return [p(1,-.23),p(rand(.56,.99),h*rand(.38,.75)),p(rand(.33,.68),h*rand(.81,1.06))];
   });
   const top=add(v,[.11*h,h,.08*h]);
   for(let j=0;j<6;j++){
     const [l,b,t]=ring[j],[L,B,T]=ring[(j+1)%6];
     face(damp,l,L,B,b,sub(b,v));
     const slope=Math.hypot(t[0]-b[0],t[2]-b[2])/Math.max(.05,t[1]-b[1]);
     face(slope<.48?rock:slope<1.1?bank:damp,b,B,T,t,sub(b,v));
     face(a>1.85&&a<2.64?paint:bank,t,T,top,null,Y);
   }
   plants.tuft(polar(a,r-spread,.01),1.22,2.42,i%2?1:2);
 }
 // Uneven radial tiers break up the cones. Each tree has one integrated
 // trunk lean, its own silhouette and occasional sprays at the low boughs.
 for(let i=0;i<1020;i++){
   const a=rand(0,tau),r=rand(416,488),density=.68+.2*sin(a*13)+.14*cos(a*37);
   if((a<.45||a>6.09)&&r<447||r<452&&rand(0,1)>density)continue;
   const h=rand(7,24),w=h*rand(.132,.197),x=rand(-.052,.052),z=rand(-.045,.045);
   const at=y=>add(polar(a,r,y),[x*y,0,z*y]);
   const root=at(0);
   if(ctx.reserved(root[0],root[2],w))continue;
   pipe(trunk,at(-.2),at(h*.88),.23,.07,5);
   const tiers=5+i%3,N=r<441?9:6,base=.154+.069*sin(i*1.72);
   for(let j=0;j<tiers;j++){
     const t=j/(tiers-1),lift=h*(base+(.78-base)*t),width=w*(1-.73*t)*(1+.12*cos(i*3+j*2));
     const pts=Array.from({length:N},(_,k)=>{
       const theta=tau*k/N+.76*j+a;
       const size=width*rand(.84,1.21);
       return add(at(lift),[size*sin(theta),h*rand(-.052,.036),size*cos(theta)]);
     });
     const tip=at(lift+h*(.36-.13*t));
     for(let k=0;k<N;k++){
       const l=pts[k],q=pts[(k+1)%N];
       face(needles[j>tiers-3?2:i%4?1:0],l,q,tip,null,Y);
       face(needles[0],q,l,at(lift+.16),null,[0,-1,0]);
     }
   }
   if(r<442&&i%3===0)plants.broad(polar(a+.003,r-1.7,-.16),rand(3.1,6.53),false,false);
 }
 // Sheltered sector over the first bend, with open sides facing the lake.
 for(let i=20;i<35;i++){
   const p=(d,y,n=0)=>point(i+n,d,y);
   for(const side of [-1,1]){
     if(i%2===0)beam(steel,p(side*10.5,0),p(side*10.5,6.64),.31);
     beam(accent,p(side*10.5,6.36),p(side*10.5,6.36,1),.38,.55);
     beam(glow,p(side*6,6.09),p(side*6,6.09,1),.16);
   }
   beam(steel,p(-10.63,6.3),p(10.63,6.3),.31);
   face(black,p(-10.67,6.58),p(10.67,6.58),p(10.67,6.58,1),p(-10.67,6.58,1),Y);
   face(paint,p(-10.67,6.62),p(10.67,6.62),p(10.67,6.62,1),p(-10.67,6.62,1),Y);
 }
 // Cross the circuit with a suspended cable lift.
 for(const station of [88,345]){
   for(const u of [-34,54]){
     const top=point(station,u,32);
     beam(steel,point(station,u,0),top,.79);
     beam(steel,point(station,u,32,-4),point(station,u,32,4),.4);
   }
   for(const t of [-3,3]){
     let prev;
     for(let j=0;j<=28;j++){
       const c=point(station,-34+88*j/28,32-3.6*sin(j/28*Math.PI),t);
       if(j)beam(black,prev,c,.078);
       if((j+(t>0?3:0))%8===2){
         beam(steel,c,add(c,[0,-1.7,0]),.12);
         box(glass,add(c,[0,-2.42,0]),[2.5,1.7,2.25]);
         for(const dy of [-1.53,-3.23])box(accent,add(c,[0,dy,0]),[2.7,.52,2.42]);
       }
       prev=c;
     }
   }
 }
}

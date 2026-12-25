import {Y,O,add,mul,lerp,beam,pipe,face,box,cos,sin,tau,grid} from './geometry.mjs';

// Tooth-like rock faces with a continuous snow line. Heights are shared by
// adjacent triangles so light cannot leak through gaps at the mountain crests.
export function ridges({name,m,rand}){
 const alpine=name==='alpine',sakura=name==='sakura';
 const [cx,cz]=alpine?[400,0]:[285,230];
 const colors=alpine?[[.065,.10,.125],[.137,.18,.226],[.27,.32,.40],[.73,.79,.85],[.935,.955,.97]]:
   sakura?[[.069,.114,.143],[.126,.19,.246],[.215,.286,.32],[.47,.52,.60],[.86,.85,.89]]:
   [[.055,.115,.06],[.113,.167,.078],[.14,.212,.099],[.18,.255,.113],[.197,.286,.14]];
 const rocks=colors.map((rgb,i)=>m('ridge'+i,[...rgb,.92]));
 for(let layer=0;layer<2;layer++){
   const N=360,previous=[];
   const profile=Array.from({length:N},(_,i)=>{
     const a=tau*i/N;
     const wave=.47+.24*sin(9*a+layer*3)+.14*cos(19*a-1.5*layer)+.08*sin(37*a)+rand(-.046,.047);
     const h=(alpine?157:sakura?125:51)*(.46+wave)*(1+.86*layer);
     const r=(alpine?488:794)+layer*305+rand(0,26)+18*sin(a*14);
     return {a,h,r};
   });
   for(let j=0;j<=20;j++){
     const t=j/20;
     const row=profile.map(({a,h,r},i)=>{
       const radius=r+t*244+rand(-4,4);
       return [cx+radius*cos(a),-6+h*t+rand(-3,3),cz+radius*sin(a)];
     });
     if(j)for(let i=0;i<N;i++){
       const k=(i+1)%N;
       const snow=alpine||sakura;
       const v=row[i][1]/(alpine?156:170);
       const shade=snow&&v>1.02+rand(-.08,.12)?4:snow&&v>.78+rand(-.12,.18)?3:Math.min(2,Math.floor(t*1.8+rand(0,1.25)));
       face(rocks[shade],previous[i],row[i],row[k],previous[k],Y);
     }
     previous.splice(0,previous.length,...row);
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
 for(let i=0;i<280;i++){
   const a=tau*i/280,b=tau*(i+1)/280;
   const edge=t=>370+5*sin(6*t)+4*cos(13*t);
   const u=polar(a,edge(a),.003),v=polar(b,edge(b),.003);
   face(water,[400,.003,0],u,v,null,Y);
   face(bank,u,polar(a,383,.014),polar(b,383,.014),v,Y);
 }
 for(let i=0;i<1040;i++){
   const a=rand(0,tau), r=rand(414,479);
   if((a<.45||a>6.09)&&r<447)continue;
   const h=rand(7,24),w=h*rand(.12,.215),at=y=>polar(a,r,y);
   pipe(trunk,at(-.2),at(h*.88),.23,.07,5);
   for(let j=0;j<6;j++){
     const lift=h*(.085+.123*j),width=w*(1-.126*j);
     for(let k=0;k<8;k++){
       const p=n=>add(at(lift+rand(-.36,.24)),[width*sin(tau*n/8+j),0,width*cos(tau*n/8+j)]);
       const l=p(k),q=p(k+1),tip=at(lift+h*.30);
       face(needles[Math.floor(rand(0,3))],l,q,tip,null,Y);
       face(needles[0],q,l,at(lift+.16),null,[0,-1,0]);
     }
   }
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

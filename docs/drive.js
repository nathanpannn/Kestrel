// Simulation is in metres, with +Z down the start straight. Yaw turns right.
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const approach=(a,b,rate,dt)=>a+(b-a)*(1-Math.exp(-rate*dt));
export const cars=[
 {id:'berlinetta',name:'Kestrel',body:'Sport coupe',torque:310,mass:1360,grip:11.8},
 {id:'meridian',name:'Meridian GT',body:'Shooting brake',torque:390,mass:1510,grip:11.3},
 {id:'vela',name:'Vela R',body:'Open speedster',torque:360,mass:1210,grip:12.35}
];
export function bakeRoute(track){
 const p=track.path;
 let distance=0;
 track.segments=p.map(([x,z],i)=>{
   const [a,b]=p[(i+1)%p.length];
   const length=Math.hypot(a-x,b-z);
   const segment={x,z,length,dx:(a-x)/length,dz:(b-z)/length,angle:Math.atan2(a-x,b-z),distance};
   distance+=length;
   return segment;
 });
 track.length=distance;
 return track;
}
export function reset(){
 return {x:0,z:0,yaw:0,cut:true,speed:0,steer:0,input:0,spin:0,roll:0,pitch:0,
   braking:false,reverse:false,hold:false,ice:false,nearest:0,lap:1,time:0,sector:0,
   distance:0,started:false,rivals:[],notice:'',noticeTime:0};
}
function nearest(track,s){
 const seg=track.segments,n=seg.length;
 let best=Infinity,match;
 // Search around the previous segment so nearby parallel lanes cannot steal the car.
 for(let off=-6;off<=6;off++){
   const i=(s.nearest+n+off)%n,r=seg[i];
   const x=s.x-r.x,z=s.z-r.z;
   const t=clamp(x*r.dx+z*r.dz,0,r.length);
   const d2=(x-t*r.dx)**2+(z-t*r.dz)**2;
   if(d2<best){
     match={r,i,t,side:x*r.dz-z*r.dx};best=d2;
   }
 }
 return match;
}
function walls(s,track){
 const {r,i,t,side}=nearest(track,s);
 s.nearest=i;s.distance=r.distance+t;
 const heading=wrap(s.yaw-r.angle);
 const width=1.07*Math.abs(Math.cos(heading))+2.26*Math.abs(Math.sin(heading));
 const edge=9.46-width;
 if(Math.abs(side)>edge){
   const normal=Math.sign(side);
   s.x+=r.dz*(normal*edge-side);s.z-=r.dx*(normal*edge-side);
   if(s.speed*normal*Math.sin(heading)>0){
     const alignment=Math.cos(heading)>=0?1:-1;
     const hit=Math.abs(s.speed*Math.sin(heading));
     s.speed*=.93-.63*Math.abs(Math.sin(heading));
     s.yaw+=wrap(r.angle+(alignment===1?0:Math.PI)-s.yaw)-normal*Math.sign(s.speed)*alignment*.072;
     s.spin=0;
     if(hit>9){s.notice='BARRIER';s.noticeTime=.62}
   }
 }
}
function traffic(s,dt,track){
 if(track.id!=='alpine')return;
 const seg=track.segments;
 for(let i=0;i<4;i++){
   const v=14+i*1.85;
   const t=s.rivals[i]??={d:160+i*570,index:0};
   t.d=(t.d+dt*v)%track.length;
   if(t.d<seg[t.index].distance)t.index=0;
   while(t.index+1<seg.length&&t.d>=seg[t.index+1].distance)t.index++;
   const r=seg[t.index],along=t.d-r.distance,lane=i%2?3.55:-3.55;
   t.x=r.x+along*r.dx+lane*r.dz;t.z=r.z+along*r.dz-lane*r.dx;
   t.yaw=r.angle;
   const x=s.x-t.x,z=s.z-t.z;
   const gap=x*r.dx+z*r.dz,side=x*r.dz-z*r.dx;
   if(Math.abs(gap)<4.45&&Math.abs(side)<1.94){
     if(4.45-Math.abs(gap)<1.94-Math.abs(side)){
       const shift=Math.sign(gap||1)*4.49-gap;
       s.x+=r.dx*shift;s.z+=r.dz*shift;
       if(gap<0)s.speed=Math.min(s.speed,v*.84);
       else s.speed=Math.max(s.speed,v*1.06);
     }else{
       const shift=Math.sign(side||1)*1.98-side;
       s.x+=r.dz*shift;s.z-=r.dx*shift;s.speed*=.96;
     }
   }
 }
}
// Run at a fixed 120 Hz. Ramp steering for both keyboard taps and touch buttons.
// A tyre acceleration limit prevents unrealistically fast rotation at high speed.
export function step(s,track,car,keys,dt){
 const gas=keys.has('gas'),brake=keys.has('brake'),hand=keys.has('hand');
 const input=Number(keys.has('right'))-Number(keys.has('left'));
 const v=Math.abs(s.speed);
 s.noticeTime-=dt;
 s.ice=track.id==='alpine'&&s.z>780&&s.z<1020&&Math.min(Math.abs(s.x),Math.abs(s.x-80))<8;
 if(gas||!brake){s.hold=false;s.reverse=false}
 if(brake&&s.speed>.05)s.hold=true;
 if(brake&&!s.hold&&!gas&&s.speed<=.05)s.reverse=true;
 s.braking=brake&&!s.reverse||hand;
 const drag=.19+.012*v+.00138*v*v;
 const engine=car.torque/car.mass*30/(1+Math.max(0,v-14)*.026);
 const traction=s.ice?.54:1;
 let a=gas&&!brake?engine*traction:s.reverse?-3.95*traction:0;
 const decel=drag+(s.braking?(hand?7.8:13.65)*traction:0);
 const next=clamp(s.speed+a*dt,-10,76);
 s.speed=Math.sign(next)*Math.max(0,Math.abs(next)-decel*dt);
 const rate=input===0?12.5:Math.sign(s.input)!==input?10.7:7.3;
 s.input=approach(s.input,input,rate,dt);
 const maxAngle=.57/(1+v*v*.0048);
 s.steer=s.input*maxAngle;
 const limit=car.grip*traction/Math.max(v,1);
 const target=clamp(s.speed*Math.tan(s.steer)/2.65,-limit,limit)*(hand?1.67:1);
 s.spin=approach(s.spin,target,s.ice?4:hand?6.7:11,dt);
 s.roll=approach(s.roll,clamp(s.spin*s.speed/12,-1,1),6,dt);
 s.pitch=approach(s.pitch,s.braking&&v>1?-1:gas?.65:0,8,dt);
 s.yaw+=s.spin*dt;
 const travel=s.yaw-s.spin*(hand?.29:.059);
 s.x+=Math.sin(travel)*s.speed*dt;s.z+=Math.cos(travel)*s.speed*dt;
 const before=s.distance;
 traffic(s,dt,track);
 walls(s,track);
 if(s.speed>.2)s.started=true;
 if(s.started)s.time+=dt;
 const part=Math.floor(4*s.distance/track.length);
 if(part===s.sector+1)s.sector++;
 if(part===s.sector-1)s.sector--;
 if(s.sector===3&&before>track.length*.95&&s.distance<track.length*.05){
   const result=s.time;s.time=0;s.sector=0;s.lap++;
   return result;
 }
 return 0;
}

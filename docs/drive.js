// Simulation is in metres, with +Z down the start straight. Yaw turns right.
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const approach=(a,b,rate,dt)=>a+(b-a)*(1-Math.exp(-rate*dt));
export const cars=[
 {id:'berlinetta',name:'Kestrel',body:'Sport coupe',torque:310,mass:1360,grip:11.8,finalDrive:3.82,wheelbase:2.65},
 {id:'meridian',name:'Meridian GT',body:'Shooting brake',torque:390,mass:1510,grip:11.3,finalDrive:3.58,wheelbase:2.65},
 {id:'vela',name:'Vela R',body:'Open speedster',torque:360,mass:1210,grip:12.35,finalDrive:4.04,wheelbase:2.65},
 {id:'swift',name:'Swift 1.6',body:'Classic hatch',torque:145,mass:920,grip:10.7,finalDrive:4.22,wheelbase:2.65}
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
 if(track.id==='alpine')track.trafficAt=(seconds,rivals=[])=>placeTraffic(track,seconds,rivals);
 // The approach speed for Arcade's brake assist follows the local bend radius.
 // Work backwards twice to cover the finish line, allowing 6 m/s² to slow down.
 const segments=track.segments,n=segments.length;
 let v2=76*76,buttonV2=v2;
 for(let i=2*n-1;i>=0;i--){
   const r=segments[i%n],previous=segments[(i+n-1)%n];
   const curvature=Math.abs(wrap(r.angle-previous.angle))/r.length;
   const ice=track.id==='alpine'&&r.distance>=780&&r.distance<1020;
   v2=Math.min(v2+12*r.length,(ice?6:11)/Math.max(curvature,.0001),76*76);
   r.pace=Math.sqrt(v2);
   // Reserve a slower recovery line when a button driver runs wide.
   // Weather remains a visual setting on web and Android.
   buttonV2=Math.min(buttonV2+9.6*r.length,(ice?4:6.6)/Math.max(curvature,.0001),76*76);
   r.buttonPace=Math.max(8,Math.sqrt(buttonV2));
 }
 return track;
}
export function reset(){
 return {x:0,z:0,yaw:0,cut:true,speed:0,steer:0,input:0,spin:0,roll:0,pitch:0,
   braking:false,reverse:false,hold:false,ice:false,nearest:0,lap:1,time:0,sector:0,
   distance:0,started:false,rivals:[],trafficTime:0,notice:'',noticeTime:0,
   gear:1,rpm:900,shiftTime:0,slip:0,grip:1,lateralG:0,brakeTemp:20,drifting:false,
   tcActive:false,absActive:false,stabilityActive:false,cornerAssist:false,driftHold:0};
}
// A standing start would bias a short sector. Approach the gate rolling
// on the centre line with the same speed and gear on every attempt.
export function rollingStart(track,distance){
 const s=reset();
 s.distance=(distance+track.length)%track.length;
 while(track.segments[s.nearest+1]?.distance<=s.distance)s.nearest++;
 const seg=track.segments[s.nearest],along=s.distance-seg.distance;
 return Object.assign(s,{x:seg.x+along*seg.dx,z:seg.z+along*seg.dz,yaw:seg.angle,
   started:true,speed:60/3.6,gear:2,sector:Math.floor(4*s.distance/track.length)});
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
// Resolve the velocity at the rail. Keep chassis heading independent of travel.
export function railStrike(speed,angle,side,repeat=false){
 const into=Math.max(0,speed*side*Math.sin(angle)),v=Math.abs(speed);
 const severity=clamp((into-2.3)/6,0,1);
 const tangent=speed*Math.cos(angle);
 const rebound=into*(repeat?0:.05+.12*severity);
 const loss=(.07*v+.63*into)*(1+.15*severity);
 const retained=repeat?Math.abs(tangent)*.995:Math.max(0,v-loss);
 const along=Math.sign(tangent)*Math.sqrt(Math.max(0,retained**2-Math.min(retained,rebound)**2));
 const velocity=Math.sign(speed)*Math.min(v,Math.hypot(along,rebound));
 return {into,severity,velocity,angle:Math.atan2(-side*rebound*Math.sign(speed),along*Math.sign(speed))};
}
function walls(s,track,dt){
 const {r,i,t,side}=nearest(track,s);
 s.nearest=i;s.distance=r.distance+t;
 const heading=wrap(s.yaw-r.angle);
 const width=1.07*Math.abs(Math.cos(heading))+2.26*Math.abs(Math.sin(heading));
 const edge=9.46-width;
 s.barrier=Math.abs(side)>edge;
 s.railTimer=Math.max(0,(s.railTimer||0)-dt);
 s.kick=Math.max(0,(s.kick||0)-dt);
 if(!s.barrier)return;
 const normal=Math.sign(side);
 s.x+=r.dz*(normal*edge-side);s.z-=r.dx*(normal*edge-side);
 const travel=heading-s.slip*Math.PI/180;
 const repeat=s.railTimer>0&&normal===s.railSide;
 s.railTimer=.12;s.railSide=normal;
 if(s.speed*normal*Math.sin(travel)<=0)return;
 const impact=railStrike(s.speed,travel,normal,repeat);
 s.speed=impact.velocity;
 s.slip=wrap(heading-impact.angle)*180/Math.PI;
 s.drifting=false;s.driftHold=0;
 if(repeat)return;
 s.kick=.12+.18*impact.severity;
 s.kickStrength=Math.min(1,impact.into/15);
 s.spin=clamp(s.spin*.35-normal*Math.sign(s.speed)*(.06+impact.severity*.85),-1.35,1.35);
 if(impact.into>6){s.notice='BARRIER';s.noticeTime=.62}
}
// Rebuild traffic deterministically from the race clock during replays.
// Only live rivals can make contact with the player's car.
function placeTraffic(track,seconds,rivals){
 const seg=track.segments;
 for(let i=0;i<4;i++){
   const t=rivals[i]??={speed:14+i*1.85,index:0};
   t.d=(160+i*570+seconds*t.speed)%track.length;
   if(t.d<seg[t.index].distance)t.index=0;
   while(t.index+1<seg.length&&t.d>=seg[t.index+1].distance)t.index++;
   const r=seg[t.index],along=t.d-r.distance,lane=i%2?3.55:-3.55;
   t.x=r.x+along*r.dx+lane*r.dz;t.z=r.z+along*r.dz-lane*r.dx;
   t.yaw=r.angle;
 }
 return rivals;
}
function traffic(s,dt,track){
 if(!track.trafficAt)return;
 s.trafficTime+=dt;
 track.trafficAt(s.trafficTime,s.rivals);
 for(const t of s.rivals){
   const r=track.segments[t.index],v=t.speed;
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
// Ratios, shift times and engine limits follow the desktop car presets.
const ratios=[0,3.7,2.31,1.62,1.22,1,.81];
const radius=.326;
const degrees=180/Math.PI;
export function shift(s,delta){
 const gear=s.gear+Math.sign(delta);
 if(s.reverse||s.shiftTime>0||gear<1||gear>6||gear===s.gear)return false;
 // Reject a downshift that would push the engine above its rev limiter.
 if(s.rpm*ratios[gear]/ratios[s.gear]>7200)return false;
 s.gear=gear;s.shiftTime=.18;
 return true;
}
function powertrain(s,car,manual,v){
 s.gear=s.reverse?-1:Math.max(1,s.gear);
 const axleRpm=v*car.finalDrive*30/(Math.PI*radius);
 const rpm=()=>clamp(axleRpm*(s.reverse?3.5:ratios[s.gear]),900,7200);
 s.rpm=rpm();
 if(s.reverse)return 0;
 if(!manual){
   if(s.rpm>=6550)shift(s,1);
   else if(s.rpm<=2100)shift(s,-1);
   s.rpm=rpm();
 }
 // Torque rises to peak at 4400 RPM and falls towards the rev limiter.
 const torque=car.torque*clamp(1-Math.abs(s.rpm-4400)*.00009,.67,1);
 const clutch=clamp(1-s.shiftTime/.18,0,1);
 const limiter=clamp((7200-s.rpm)/240,0,1);
 return torque*ratios[s.gear]*car.finalDrive*.92*clutch*limiter/(radius*car.mass);
}
// Resolve keyboard and analogue inputs together before integrating a tick.
// Keeping these reads separate also avoids intermittent brake inputs with
// V8 Maglev during sustained, repeated key transitions.
function buttons(keys){
 const pad=keys.pad;
 const gas=keys.has('gas')?1:pad?.gas||0,brake=keys.has('brake')?1:pad?.brake||0;
 const hand=keys.has('hand')||!!pad?.hand;
 const digital=Number(keys.has('right'))-Number(keys.has('left'));
 const input=digital||pad?.steer||0;
 return {gas,brake,hand,digital,input};
}
// Estimate the lock needed to follow the driver's chosen bend. Only cap
// an existing request in its own direction. Leave corrections, straights,
// handbrake slides and analogue steering under direct control.
function bendLock(s,track,turn,limit){
 const v=s.speed,seg=track.segments,n=seg.length,r=seg[s.nearest];
 // Alpine starts on a broad curve. A held right key must find the
 // gentle lock of the ring even during the standing start.
 if(v<(track.id==='alpine'?1.5:9))return turn;
 const yaw=s.yaw-s.slip/degrees,vx=Math.sin(yaw),vz=Math.cos(yaw);
 if(vx*r.dx+vz*r.dz<.8)return turn;
 const look=clamp(v*.95,12,38);
 for(let j=1;j<n;j++){
   const p=seg[(s.nearest+j)%n],x=p.x-s.x,z=p.z-s.z,d2=x*x+z*z;
   if(d2<look*look)continue;
   if(turn*(r.dz*p.dx-r.dx*p.dz)<=.014||x*vx+z*vz<=0)return turn;
   const demand=turn*2*v*v*(vz*x-vx*z)/d2;
   return turn*clamp(demand/(1.13*limit),.004,1);
 }
 return turn;
}
// Run at a fixed 120 Hz. Digital inputs are smoothed before calculating tyre
// loads. Travel direction and body angle stay independent throughout a slide.
export function step(s,track,car,keys,dt,options={}){
 const {simulation=false,abs=true,tc=true,stability=true,manual=false}=options;
 const {gas,brake,hand,digital,input}=buttons(keys);
 const v=Math.abs(s.speed);
 s.noticeTime-=dt;
 s.shiftTime=Math.max(0,s.shiftTime-dt);
 s.ice=track.id==='alpine'&&s.distance>=780&&s.distance<1020;
 if(gas||!brake){s.hold=false;s.reverse=false}
 if(brake&&s.speed>.05)s.hold=true;
 if(brake&&!s.hold&&!gas&&s.speed<=.05)s.reverse=true;

 const buttonsOnly=!simulation&&(digital!==0||keys.has('gas')||!keys.pad);
 const counter=input*s.slip<0&&Math.abs(s.slip)>5;
 // Carry a brief Drift/Space tap into a slide, without applying another
 // tick of handbrake drag. Lifting, countersteering or braking cancels it.
 const canTap=buttonsOnly&&digital!==0&&!brake&&!counter&&s.speed>7;
 s.driftHold=canTap?digital*(hand?.52:Math.max(0,digital*s.driftHold-dt)):0;
 const assist=!simulation&&s.speed>0&&!hand&&!brake&&!s.driftHold&&(!buttonsOnly||!s.drifting);
 const r=track.segments[s.nearest];
 // Keep the original Cup pace on a clean line. Gradually gain braking
 // room as a late turn takes the car farther off the centre line.
 const offset=Math.abs((s.x-r.x)*r.dz-(s.z-r.z)*r.dx);
 const pace=buttonsOnly?r.pace+(r.buttonPace-r.pace)*clamp((offset-1.5)/3,0,1):r.pace;
 const excess=assist?v-pace:-10;
 const assistBrake=clamp(excess*5,0,7.8);
 s.cornerAssist=assistBrake>0||!!gas&&excess>-2;
 s.braking=brake&&!s.reverse||hand||assistBrake>.5;
 const surface=s.ice?.54:1;
 const grip=car.grip*surface;
 const engine=powertrain(s,car,manual,v);
 const request=gas&&!brake?gas*engine*clamp(-excess/2,0,1):0;
 const drivenGrip=grip*clamp(.73-Math.abs(s.lateralG)*.22,.36,.73);
 const wheelspin=clamp(request/drivenGrip-1,0,1);
 s.tcActive=tc&&wheelspin>0;
 const drive=Math.min(request,drivenGrip)*(tc?1:1-.26*wheelspin);
 const foot=brake&&!s.reverse;
 const fade=clamp(1-(s.brakeTemp-520)/800,.55,1);
 const brakeForce=foot?brake*16*fade:assistBrake;
 const lock=brakeForce>grip*1.1&&v>2;
 s.absActive=lock&&abs;
 const decel=Math.min(brakeForce,grip*1.1)*(lock&&!abs?.78:1);
 const slideSpeed=clamp((s.speed-7)/(canTap?4:6),0,1);
 const pulling=hand&&input!==0&&slideSpeed>0&&(!buttonsOnly||!digital||canTap);
 const handForce=hand?(pulling?4.6:8.6)*surface:0;
 const friction=Math.max(decel,handForce);
 const drag=.16+.005*v+.44*v*v/car.mass+Math.abs(s.slip)*.027;
 const next=clamp(s.speed+(s.reverse?-3.95*brake*surface:drive)*dt,-10,76);
 s.speed=Math.sign(next)*Math.max(0,Math.abs(next)-(drag+friction)*dt);
 // Kinetic energy absorbed by the discs, with speed-dependent air cooling.
 s.brakeTemp=clamp(s.brakeTemp+dt*(friction*v*car.mass/18000
   -(s.brakeTemp-20)*(.012+.00065*v)),20,920);

 // Scale lock with speed so short taps stay proportional even at racing
 // speed. A sustained press reaches the tyre limit, including in hairpins.
 const latLimit=grip*(simulation?1:1.34)*(lock&&!abs?.24:1)
   *(1-(simulation?.5:.22)*decel/(grip*1.1));
 const rate=counter?23:input===0?18:simulation?9:digital?15:12;
 const requested=assist&&digital&&!counter?bendLock(s,track,digital,latLimit):input;
 s.input=approach(s.input,requested,rate*(digital?keys.keyRate||1:1),dt);
 const angle=Math.min(.58,Math.atan(1.13*car.wheelbase*latLimit/Math.max(v*v,1)));
 s.steer=s.input*angle*(1-(s.kick||0)*1.4);
 const maxRate=latLimit/Math.max(v,1);
 const desired=clamp(s.speed*Math.tan(s.steer)/car.wheelbase,-maxRate,maxRate);
 const turnRate=desired*(pulling?1.08:1)+maxRate*.11*clamp(s.slip/25,-1,1);
 s.spin=approach(s.spin,turnRate,simulation?9:15,dt);

 // The rear steps out progressively when the handbrake is pulled in a turn.
 // Throttle can carry a slide, countersteering catches it. Returning grip
 // rotates the body back onto its path without snapping the velocity vector.
 const travel=s.yaw-s.slip/degrees+s.spin*dt;
 const powerSlip=tc?0:wheelspin*(stability?5:19);
 const loose=!stability&&s.ice?6:0;
 const sustain=clamp(Math.abs(s.driftHold)/.2,0,1);
 const target=s.input*slideSpeed*(pulling?(simulation?34:28):Math.max(22*sustain,powerSlip+loose));
 const carrying=!hand&&gas&&input*s.slip>0&&Math.abs(s.slip)>8;
 const recovery=counter?10:carrying?1.45:stability?5.6:3.2;
 s.stabilityActive=stability&&!pulling&&!sustain&&Math.abs(s.slip)>5;
 s.slip=approach(s.slip,target,pulling||sustain?6.8:v<7?12:recovery,dt);
 s.drifting=s.speed>7&&Math.abs(s.slip)>=8;
 s.yaw=travel+s.slip/degrees;
 s.x+=Math.sin(travel)*s.speed*dt;s.z+=Math.cos(travel)*s.speed*dt;
 s.lateralG=s.spin*s.speed/9.81;
 s.grip=clamp(1-Math.hypot(s.spin*s.speed/latLimit,friction/(grip*1.1),
   drive/grip,s.slip/32),0,1);
 s.roll=approach(s.roll,clamp(s.lateralG*.82+(s.kick||0)*(s.railSide||0)*1.6,-1,1),6,dt);
 s.pitch=approach(s.pitch,s.braking&&v>1?-1:gas?.65:0,8,dt);
 const before=s.distance;
 traffic(s,dt,track);
 walls(s,track,dt);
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

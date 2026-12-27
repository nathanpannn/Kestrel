import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {bakeRoute,cars,reset,shift,step} from '../docs/drive.js';

const dt=1/120;
const circuits=['alpine','mesa','harbour','verde','sakura','marina','quay','cape','ember'];
const tracks=circuits.map(id=>bakeRoute({id,path:JSON.parse(
 readFileSync(new URL('../docs/assets/'+id+'.json',import.meta.url),'utf8'))}));
const road=tracks[3]; // Start straight of Corsa Verde.
const fresh=speed=>({...reset(),speed});
function run(s,ticks,inputs,options={},car=cars[0]){
 const keys=new Set(inputs);
 for(let i=0;i<ticks;i++)step(s,road,car,keys,dt,options);
 return s;
}
for(const car of cars){
 for(const turn of ['right','left']){
   const sign=turn==='right'?1:-1;
   const s=run(fresh(22),45,['hand',turn],{},car);
   assert(s.drifting&&s.slip*sign>20&&s.lateralG*sign>1);
   assert(s.speed>18&&s.speed<22);
   assert.equal(s.grip,0);
   const slide={...s};
   const recover=run({...s},15,[],{},car);
   const catchSlide=run({...s},15,[sign>0?'left':'right'],{},car);
   assert(Math.abs(catchSlide.slip)<Math.abs(recover.slip));
   assert(recover.stabilityActive);
   run(s,75,[],{},car);
   assert(!s.drifting&&Math.abs(s.slip)<1);
   const unassisted=run(slide,75,[],{stability:false},car);
   assert(!unassisted.stabilityActive&&Math.abs(unassisted.slip)>2);
   assert(!run(fresh(4),45,[turn,'hand'],{},car).drifting);
   // A 67 ms tap is enough for a keyboard or touch slide. Let go of
   // Drift but keep steering, then independently exercise each exit.
   const tap=run(fresh(22),8,[turn,'hand'],{},car);
   run(tap,23,[turn],{},car);
   assert(tap.drifting&&tap.driftHold*sign>.3&&tap.slip*sign>10);
   assert(!tap.braking,'slide must not lock the wheels after release');
   for(const exit of [[],[turn,'brake'],[sign>0?'left':'right']])
     assert.equal(Math.abs(run({...tap},1,exit,{},car).driftHold),0);
   run(tap,42,[turn],{},car);
   assert.equal(Math.abs(tap.driftHold),0);
   const direct=run(fresh(22),8,[turn,'hand'],{simulation:true},car);
   assert.equal(direct.driftHold,0);
   assert(!run(direct,23,[turn],{simulation:true},car).drifting);
 }
 const arcade=run(fresh(25),60,['left'],{},car);
 const sim=run(fresh(25),60,['left'],{simulation:true},car);
 assert(Math.abs(arcade.x)>Math.abs(sim.x)*1.25);
 const auto=run(reset(),600,['gas'],{},car);
 const manual=run(reset(),600,['gas'],{manual:true},car);
 assert(auto.gear>=2&&manual.gear===1&&manual.speed<auto.speed);
 assert(shift(manual,1));
 assert(!shift(manual,1));
 run(manual,240,['gas'],{manual:true},car);
 assert(manual.gear===2&&manual.speed>16&&manual.rpm<=7200);
 assert(!shift(manual,-1)); // Over-rev protection.
 const abs=run(fresh(26),60,['brake','right'],{},car);
 const locked=run(fresh(26),60,['brake','right'],{abs:false},car);
 assert(abs.absActive&&!locked.absActive&&abs.speed<locked.speed);
 assert(abs.x>locked.x*2&&abs.brakeTemp>20);
 const temp=abs.brakeTemp;
 run(abs,120,[],{},car);
 assert(abs.brakeTemp<temp);
}
const tc=run(fresh(10),20,['gas'],{},cars[2]);
const spin=run(fresh(10),20,['gas'],{tc:false},cars[2]);
assert(tc.tcActive&&!spin.tcActive&&tc.speed>spin.speed);
console.log('Drift, recovery, steering, gears, brake heat and ABS/TC/stability checks passed.');

// The wide, right-handed ring should accept one sustained press from
// the grid. Lifting the steering key must never initiate a turn.
for(const car of cars){
 const ring=tracks[0],s=reset(),keys=new Set(['gas','right']);
 let lap=0;
 for(let tick=0;tick<120*95&&!lap;tick++){
   lap=step(s,ring,car,keys,dt);
   assert(!s.barrier,car.id+' held right');
 }
 assert(lap>0);
 const straight=fresh(27);
 step(straight,ring,car,new Set(['gas']),dt);
 assert.equal(straight.steer,0);
 const wrong=fresh(27);
 step(wrong,ring,car,new Set(['gas','left']),dt);
 assert(wrong.steer<0);
}
console.log('Four held-right Alpine laps, no steering injection or rail contact.');

// Hold gas for an entire lap. A test driver steers 15 times per second and
// leaves the braking to Arcade. Check every sample instead of just impacts.
for(const track of tracks){
 let maxOffset=0;
 for(const car of cars){
   const s=reset(),keys=new Set(['gas']);
   let result=0;
   for(let i=0;i<120*300&&!result;i++){
     if(i%8===0){
       const look=Math.max(3,Math.round(s.speed*.145));
       const [x,z]=track.path[(s.nearest+look)%track.path.length];
       const angle=Math.atan2(x-s.x,z-s.z)-s.yaw;
       const error=Math.atan2(Math.sin(angle),Math.cos(angle));
       keys.delete('left');keys.delete('right');
       if(Math.abs(error)>.016)keys.add(error>0?'right':'left');
     }
     result=step(s,track,car,keys,dt);
     const r=track.segments[s.nearest];
     maxOffset=Math.max(maxOffset,Math.abs((s.x-r.x)*r.dz-(s.z-r.z)*r.dx));
   }
   assert(result>0&&s.lap===2&&maxOffset<5,track.id+' '+car.id);
 }
 console.log(track.id,cars.length,'full-throttle laps, peak offset',maxOffset.toFixed(2),'m');
}

import {calibrate} from '../docs/pad.js';
const pad={axes:[.05],buttons:Array.from({length:8},()=>({value:0}))};
const calibration={dead:.1,sensitivity:1,triggerMin:.1,triggerMax:.9};
assert.equal(calibrate(pad,calibration).steer,0);
pad.axes[0]=-.55;pad.buttons[7].value=.5;
const input=calibrate(pad,calibration);
assert(Math.abs(input.steer+.5)<1e-6&&input.gas===.5&&input.brake===0);
const analog=new Set();analog.pad=input;
const slow=reset(),fast=reset();
for(let i=0;i<120;i++){
 step(slow,road,cars[0],analog,1/120);
 step(fast,road,cars[0],new Set(['gas','left']),1/120);
}
assert(slow.speed>0&&slow.speed<fast.speed&&slow.steer<0&&slow.steer>fast.steer);
console.log('Analog steering, dead zone and trigger range passed.');

// Magnitudes measured against the previous straight-rail response.
const {railStrike}=await import('../docs/drive.js');
for(const car of cars)for(const kph of [45,90,135])for(const side of [-1,1])for(const deg of [5,20,45]){
 const v=kph/3.6,a=deg*Math.PI/180;
 for(const dir of [-1,1]){
   const hit=railStrike(v*dir,side*dir*a,side);
   const after=Math.abs(hit.velocity),prior=v*(.07+.63*Math.sin(a));
   assert(after<v&&hit.velocity*dir>=0&&hit.angle*side*dir<=0);
   if(kph===90)assert(Math.abs((v-after)/prior-(deg===5?1:1.15))<1e-5);
   assert(Math.abs(railStrike(hit.velocity,side*dir*a,side,true).velocity)<=after);
 }
}
console.log('Both sides, three angles and three speeds passed in forward and reverse.');

// Exercise the full integrator across a straight segment join. A repeat
// contact must not retrigger the initial kick or snap the chassis to the rail.
for(const car of cars)for(const side of [-1,1])for(const direction of [-1,1]){
 const s={...reset(),speed:25*direction,x:8.3*side,z:road.segments[1].z-.06*direction,
          yaw:side*direction*.35,nearest:1};
 const opts={simulation:true};
 const before={...s};
 run(s,1,[],opts,car);
 assert(s.barrier&&s.kick>0&&Math.abs(s.speed)<25&&Math.abs(s.yaw)>.25);
 const kick=s.kick;
 for(let i=0;i<7;i++){
   const speed=Math.abs(s.speed);
   run(s,1,[],opts,car);
   assert(Math.abs(s.speed)<=speed+.001);
   assert(Math.abs(s.x)<=8.40&&s.kick<kick);
 }
 const repeat=run(before,8,[],opts,car);
 assert.deepEqual(repeat,s);
 const clean=reset();
 assert(!clean.barrier&&!clean.railTimer&&!clean.kick);
}
console.log('Segment join, repeat contact, deterministic recovery and reset passed.');

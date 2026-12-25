import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {reset,step,bakeRoute,cars} from '../docs/drive.js';
import {begin} from '../docs/session.js';
const dt=1/120;
const tracks=['mesa','alpine','harbour','verde','sakura','marina','quay','cape','ember'].map(id=>bakeRoute({id,path:JSON.parse(
 readFileSync(new URL('../docs/assets/'+id+'.json',import.meta.url),'utf8'))}));
const straight=tracks[1];
for(const car of cars){
 const s=reset();
 function run(seconds,...inputs){
   const held=new Set(inputs);
   for(let i=0;i<seconds/dt;i++)step(s,straight,car,held,dt);
 }
 run(2,'gas');assert(s.speed>9);
 run(2,'brake');assert.equal(s.speed,0);
 run(.1);run(1,'brake');assert(s.speed<0);
 run(2,'gas','left');assert(s.steer<0&&s.x<0);
 run(.7);assert(Math.abs(s.steer)<.002);
}
console.log('Drive, stopping, reverse and steering passed for all cars.');
for(const track of tracks){
 for(const car of cars){
   // A test driver follows a target a few route samples ahead using the
   // same five buttons available to players. No pose changes or shortcuts.
   const s=reset(),keys=new Set();
   const run=begin(track,car,{mode:"timed"});
   let result=0,contacts=0;
   for(let i=0;i<120*360&&!result;i++){
     if(i%8===0){
       const [x,z]=track.path[(s.nearest+3)%track.path.length];
       const angle=Math.atan2(x-s.x,z-s.z)-s.yaw;
       const error=Math.atan2(Math.sin(angle),Math.cos(angle));
       keys.clear();
       if(s.speed<15)keys.add('gas');
       if(s.speed>17)keys.add('brake');
       if(Math.abs(error)>.018)keys.add(error>0?'right':'left');
     }
     result=step(s,track,car,keys,dt);
     run.tick(s,dt);
     if(s.notice==='BARRIER'&&s.noticeTime===.62)contacts++;
   }
   assert(result>50&&s.lap===2,track.id+' '+car.id+' incomplete lap');
   const finish=run.lap(result,s);
   assert.equal(finish.reason,'',track.id+' '+car.id+' '+finish.reason);
   assert(Math.abs(finish.sectors.reduce((a,b)=>a+b)-result)<.02);
   assert.equal(contacts,0);
   console.log(track.id,car.id,result.toFixed(2)+' s');
 }
 for(const side of [-1,1]){
   const s=reset();s.yaw=side*Math.PI/2;s.speed=60;
   const held=new Set(['gas',side>0?'right':'left']);
   for(let i=0;i<120*15;i++){
     step(s,track,cars[0],held,dt);
     const r=track.segments[s.nearest];
     assert(Math.abs((s.x-r.x)*r.dz-(s.z-r.z)*r.dx)<9.47);
   }
 }
}
console.log(tracks.length*cars.length,'full laps and',tracks.length*2,'barrier containment checks passed.');

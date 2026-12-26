// Deterministic Simulation laps using ordinary steering, throttle and brake inputs.
// A conservative reference driver cannot establish whether a human can win.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {bakeRoute,cars,reset,step} from '../docs/drive.js';
import {begin,gates,cupMillis} from '../docs/session.js';
const memory=new Map();
globalThis.localStorage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)};
const attack=Number(process.argv[2]??.92);
assert(attack>0&&attack<=1.1);
const anticipation=Number(process.argv[3]??.145);
assert(anticipation>=.08&&anticipation<=.24);
console.log('track,car,lap_ms,target_ms,won,contact');
for(const id of Object.keys(gates)){
 const t=bakeRoute({id,path:JSON.parse(readFileSync(new URL('../docs/assets/'+id+'.json',import.meta.url)))});
 for(const car of cars){
   const s=reset(),keys=new Set(),prefs={simulation:true,mode:'cup'};
   const run=begin(t,car,prefs);
   let time=0,contact=false;
   for(let i=0;i<120*300&&!time;i++){
     if(i%6===0){
       const pace=t.segments[s.nearest].pace*attack;
       const look=Math.max(3,Math.round(s.speed*anticipation));
       const [x,z]=t.path[(s.nearest+look)%t.path.length];
       const angle=Math.atan2(x-s.x,z-s.z)-s.yaw;
       const error=Math.atan2(Math.sin(angle),Math.cos(angle));
       keys.clear();
       if(s.speed<pace)keys.add('gas');
       if(s.speed>pace+1)keys.add('brake');
       if(Math.abs(error)>.016)keys.add(error>0?'right':'left');
     }
     time=step(s,t,car,keys,1/120,prefs);
     run.tick(s,1/120);
     contact||=s.barrier;
   }
   assert(time>0,id+' '+car.id+' incomplete');
   const finish=run.lap(time,s);
   assert.equal(finish.reason,'',id+' '+car.id);
   console.log([id,car.id,Math.round(finish.time*1000),cupMillis(t,car),+finish.medal,+contact].join(','));
 }
}
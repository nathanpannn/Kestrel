import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {bakeRoute,cars,reset,step} from '../docs/drive.js';
import {begin,hasReplay,replay,summary,target,medals,history} from '../docs/session.js';

const tracks=['alpine','mesa','harbour','verde','sakura','marina','quay'].map(id=>bakeRoute({
 id,path:JSON.parse(readFileSync(new URL('../docs/assets/'+id+'.json',import.meta.url),'utf8'))
}));
const files=new Map();
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
 getItem:key=>files.get(key)??null,
 setItem:(key,value)=>files.set(key,value)
}});
const dt=1/120;
const [track]=tracks,[car]=cars;
const pose=()=>({...reset(),speed:25,started:true,steer:.14,gear:3,rpm:4600});
function record(track,car,mode,seconds,finish=true){
 const run=begin(track,car,{mode,manual:true,abs:true,ghost:true,paint:'#ff4500'});
 const s=pose();
 const count=Math.round(seconds/dt);
 for(let i=1;i<=count;i++){
   s.time=i*dt;
   s.x=Math.sin(.01*s.time)*12;
   s.z=s.time*2;
   s.yaw=3+s.time*.25; // crosses the -PI/PI seam repeatedly
   s.distance=s.time*9;
   run.tick(s,dt);
 }
 if(finish)run.lap(seconds,s);
 run.finish(s);
 run.finish(s);
 return s;
}
assert.equal(hasReplay(track,car),false);
assert.equal(replay(track,car)(0),null);
const old=record(track,car,'drive',15);
assert(hasReplay(track,car));
assert.deepEqual(summary(track,car),{laps:1,best:15,last:15,medal:false});
const playback=begin(track,car,{mode:'replay'});
const sample=playback.playback(12);
assert(Math.abs(sample.yaw-6)<.003&&Math.abs(sample.z-24)<.08);
assert.equal(sample.gear,3);assert.equal(sample.speed,25);
assert.equal(playback.playback(15.1),null);
playback.finish(reset());
assert.equal(history(track,car).length,1);
assert.equal(history(track,car)[0].settings.paint,'#ff4500');
const on=begin(track,car,{mode:'timed',ghost:true});
const off=begin(track,car,{mode:'timed',ghost:false});
const s=pose();s.time=4;
on.tick(s,dt);
assert(s.ghost&&Math.abs(s.ghost.z-8)<.08);
off.tick(s,dt);
assert.equal(s.ghost,null);
record(track,car,'timed',17);
record(track,car,'drive',4,false);
assert.deepEqual(summary(track,car),{laps:2,best:15,last:17,medal:false});
assert.equal(replay(track,car)(4.1),null);
const next=begin(track,car,{ghost:true});s.time=14.5;
next.tick(s,dt);
assert(Math.abs(s.ghost.z-old.z+1)<.08); // best ghost survived a partial drive
assert.notEqual(record(track,car,'cup',target(track,car)+1),null);
assert.equal(summary(track,car).medal,false);
record(track,car,'cup',target(track,car));
assert.equal(summary(track,car).medal,true);
assert.equal(summary(track,cars[1]).medal,false);
files.set('kestrel-v1-mesa-swift','94.25');
assert.equal(summary(tracks[1],cars[3]).best,94.25);
// Replay must retain the traffic clock even when we cut the pre-drive wait.
const live=reset(),traffic=begin(track,car,{mode:'drive'});
for(let i=0;i<600;i++){
 step(live,track,car,new Set(i<240?[]:['gas']),dt);
 traffic.tick(live,dt);
}
traffic.finish(live);
const rivals=replay(track,car)(2).rivals;
assert.equal(rivals.length,4);
for(const [i,t] of rivals.entries()){
 assert(Math.abs(t.d-(live.rivals[i].d-t.speed))<1);
}
files.clear();
for(const c of cars){
 for(const t of tracks){
   const seconds=target(t,c)-1;
   record(t,c,'cup',seconds);
   record(t,c,'drive',340,false); // exercises adaptive sample thinning
   assert(hasReplay(t,c));
   const play=replay(t,c);
   assert(Math.abs(play(310).yaw-(3+310*.25))<.01);
   assert(Math.abs(play(339.96).z-679.92)<.1);
   assert.equal(play(341),null);
   assert.equal(summary(t,c).best,seconds);
 }
 assert(medals(tracks,c).every(Boolean));
}
const bytes=2*[...files.entries()].reduce((sum,[key,value])=>sum+key.length+value.length,0);
assert(bytes<4*1024*1024);
console.log(cars.length*tracks.length,'pairs stored with best ghosts, full and partial sessions at',bytes,'UTF-16 bytes');
for(const name of files.keys())files.set(name,'broken');
assert(!hasReplay(track,car));
assert.deepEqual(summary(track,car),{laps:0,best:0,last:0,medal:false});
Object.defineProperty(globalThis,'localStorage',{get(){throw Error('blocked')}});
record(track,car,'drive',3);
assert(hasReplay(track,car)); // in-memory fallback
assert.equal(summary(track,car).best,3);
console.log('Replay interpolation, championship targets, history, malformed and denied storage passed.');

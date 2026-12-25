import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {bakeRoute,cars,reset,step} from '../docs/drive.js';
import {begin,hasReplay,replay,summary,target,medals,history,nextCup,sessionOnly} from '../docs/session.js';

const tracks=['alpine','mesa','harbour','verde','sakura','marina','quay','cape','ember'].map(id=>bakeRoute({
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
function place(track,s,d){
 if(d<track.segments[s.nearest].distance)s.nearest=0;
 while(track.segments[s.nearest+1]?.distance<=d)s.nearest++;
 const a=track.segments[s.nearest];
 s.distance=d;
 s.x=a.x+(d-a.distance)*a.dx;s.z=a.z+(d-a.distance)*a.dz;
 return s;
}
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
   if(finish)place(track,s,i===count?0:track.length*i/count);
   run.tick(s,dt);
 }
 if(finish){
   const outcome=run.lap(seconds,s);
   assert.equal(outcome.reason,'',track.id+' '+car.id);
   assert(Math.abs(outcome.time-seconds)<.00001);
   assert.equal(run.lap(seconds,s),null);
 }
 run.finish(s);
 run.finish(s);
 return s;
}
assert.equal(hasReplay(track,car),false);
assert.equal(replay(track,car)(0),null);
record(track,car,'drive',60);
assert(hasReplay(track,car));
assert.deepEqual(summary(track,car),{laps:1,best:60,last:60,medal:false,legacy:0});
const playback=begin(track,car,{mode:'replay'});
const sample=playback.playback(12);
assert(Math.abs(sample.yaw-6)<.003&&Math.abs(sample.z-place(track,pose(),track.length*.2).z)<.08);
assert.equal(sample.gear,3);assert.equal(sample.speed,25);
assert.equal(playback.playback(60.1),null);
playback.finish(reset());
assert.equal(history(track,car).length,1);
assert.equal(history(track,car)[0].settings.paint,'#ff4500');
const on=begin(track,car,{mode:'drive',manual:true,ghost:true});
const off=begin(track,car,{mode:'drive',manual:true,ghost:false});
const s=pose();s.time=4;
on.tick(s,dt);
assert(s.ghost&&Math.abs(s.ghost.z-place(track,pose(),track.length/15).z)<.08);
off.tick(s,dt);
assert.equal(s.ghost,null);
record(track,car,'timed',67);
record(track,car,'drive',4,false);
assert.deepEqual(summary(track,car),{laps:2,best:60,last:67,medal:false,legacy:0});
assert.equal(replay(track,car)(4.1),null);
const next=begin(track,car,{manual:true,ghost:true});s.time=59.5;
next.tick(s,dt);
assert(Math.abs(s.ghost.z-place(track,pose(),track.length*59.5/60).z)<.08); // best ghost survived a partial drive
assert.notEqual(record(track,car,'cup',target(track,car)+1),null);
assert.equal(summary(track,car).medal,false);
record(track,car,'cup',target(track,car));
assert.equal(summary(track,car).medal,true);
assert.equal(summary(track,cars[1]).medal,false);
files.set('kestrel-v1-mesa-swift','94.25');
assert.equal(summary(tracks[1],cars[3]).legacy,94.25);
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
   const id='kestrel-drive-v1/'+t.id+'/'+c.id,baseline=files.get(id);
   for(const failure of ['crash','replay','reset','missed','assist','wrong way','false time','reverse finish','off course']){
     const prefs={mode:['crash','replay'].includes(failure)?failure:'cup',manual:true,abs:true};
     const attempt=begin(t,c,prefs),p=pose();
     for(let i=1;i<=600;i++){
       p.distance=i===600?0:t.length*i/600;
       if(i===300){
         if(failure==='assist')prefs.abs=false;
         if(failure==='reset')p.started=false;
         if(failure==='missed')p.distance+=60;
         if(failure==='wrong way')p.distance-=11;
       }else p.started=true;
       place(t,p,p.distance);
       if(i===600&&failure==='reverse finish')p.speed=-1;
       if(i===400&&failure==='off course')p.x+=42;
       attempt.tick(p,.1);
     }
     const result=attempt.lap(failure==='false time'?20:60,p);
     assert(!result||result.reason,failure);
     assert.equal(files.get(id),baseline,t.id+' '+c.id+' '+failure);
   }
 }
 assert(medals(tracks,c).every(Boolean));
}
assert.equal(nextCup(tracks,car),5);
const id='kestrel-drive-v1/alpine/berlinetta';
const good=history(track,car)[0];
files.set(id+'/history',JSON.stringify([null,good,{},good]));
assert.equal(history(track,car).length,2);
const damaged=JSON.parse(files.get(id));
Object.values(damaged.records)[0].ghost='broken';
files.set(id,JSON.stringify(damaged));
assert(begin(track,car,{mode:'cup',manual:true}).missingGhost);
assert.equal(summary(track,car).best,69);
const bytes=2*[...files.entries()].reduce((sum,[key,value])=>sum+key.length+value.length,0);
assert(bytes<4*1024*1024);
console.log(cars.length*tracks.length,'pairs stored with best ghosts, full and partial sessions at',bytes,'UTF-16 bytes');
for(const name of files.keys())files.set(name,'broken');
assert(!hasReplay(track,car));
assert.deepEqual(summary(track,car),{laps:0,best:0,last:0,medal:false,legacy:0});
Object.defineProperty(globalThis,'localStorage',{get(){throw Error('blocked')}});
record(track,car,'drive',63);
assert(hasReplay(track,car)); // in-memory fallback
assert.equal(summary(track,car).best,63);
assert(sessionOnly());
Object.defineProperty(globalThis,'localStorage',{value:{getItem:k=>files.get(k),setItem:(k,v)=>files.set(k,v)}});
record(track,car,'drive',62);
assert(!sessionOnly());
assert.equal(summary(track,car).best,62);
console.log('Replay interpolation, championship targets, history, malformed and denied storage passed.');

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {bakeRoute,cars,reset,step,rollingStart} from '../docs/drive.js';
import {benchmark,cupRow,cupMillis,clip,pinLap,discardClip,practice,gates,compareSectors,mastery,paceTarget,begin,hasReplay,replay,summary,target,medals,history,nextCup,sessionOnly} from '../docs/session.js';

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
function record(track,car,mode,seconds,finish=true,dt=1/120,start=begin){
 const run=start(track,car,{mode,manual:true,abs:true,ghost:true,paint:'#ff4500'});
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
// Both the original seven courses and the expanded Cup use the same v2
// rules keys and seven-field pose recordings. Load those existing bytes as
// they were written before checksums and optional mastery were introduced.
for(const count of [7,tracks.length]){
 files.clear();
 for(const t of tracks.slice(0,count)){
   const id='kestrel-drive-v1/'+t.id+'/'+car.id;
   const signature=[t.id,1,car.id,'cup','arcade',0,1,1,1,'default'].join('/');
   const best=target(t,car)-5;
   const ghost=JSON.stringify([best,best/2,btoa(String.fromCharCode(...new Uint8Array(21))),
     0,signature+'/'+best,3,2]);
   const old={version:2,laps:1,last:best,medal:true,legacy:best+2,records:{
     [signature]:{best,splits:[best/3,2*best/3,best],ghost}
   }};
   files.set(id,JSON.stringify(old));
   const prefs={mode:'cup',ghost:true};
   assert.equal(summary(t,car,prefs).best,best);
   assert.equal(summary(t,car,{mode:'drive'}).best,0);
   const p={...pose(),time:1};
   begin(t,car,prefs).tick(p,dt);
   assert(p.ghost);
   assert(!mastery(t,car,prefs).unlocked);
   record(t,car,'drive',best-1);
   assert.equal(summary(t,car,prefs).legacy,best+2);
   assert.deepEqual(JSON.parse(files.get(id)).records[signature],old.records[signature]);
 }
 assert.deepEqual(medals(tracks,car),tracks.map((_,i)=>i<count));
 if(count<tracks.length)assert.equal(nextCup(tracks,car),count);
}
console.log('Existing seven- and nine-course v2 Cup profiles retained their medals, legacy times and ghosts.');
// Reproduce the review sequence and reverse it. First Cup medals may be
// slower than Free Drive. Their references still need independent ghosts.
const free={mode:'drive',manual:true,ghost:true},cup={...free,mode:'cup'};
for(const sequence of [
 [['drive',56],['cup',61.6],['cup',64.4],['drive',56.56]],
 [['cup',61.6],['drive',56],['drive',56.56],['cup',64.4]]
]){
 files.clear();
 for(const [event,time] of sequence)record(track,car,event,time,true,.01);
 for(const [setup,seconds] of [[free,56],[cup,61.6]]){
   const resumed=begin(track,car,setup);
   assert.equal(summary(track,car,setup).best,seconds);
   const p={...pose(),time:seconds/2};
   resumed.tick(p,dt);
   assert(p.ghost);
   const expected=place(track,pose(),track.length/2);
   assert(Math.hypot(p.ghost.x-expected.x,p.ghost.z-expected.z)<2);
   assert.equal(summary(track,car,{...setup,abs:false}).best,0);
   assert.equal(summary({...track,revision:2},car,setup).best,0);
 }
 assert.equal(summary(track,car).best,56);
 assert(!summary(track,car).medal); // 61.6 s misses the revised 56 s goal
}
const rival=begin(track,car,{...cup,paceGhost:true});
const rivalFrame={...pose(),time:61.6*.98/2};
rival.tick(rivalFrame,dt);
assert(rivalFrame.ghost&&Math.abs(rivalFrame.ghost.x-place(track,pose(),track.length/2).x)<2);
assert.equal(summary(track,car,{...cup,paceGhost:true}).best,61.6);
const compare=compareSectors([31,29,30.8],[31.2,29.3,30]);
assert.equal(compare.loss,2);
assert(Math.abs(compare.deltas[2]-.8)<1e-8);
const stored=JSON.stringify([...files]);
for(const t of tracks){
 const bounds=[0,...gates[t.id],t.length];
 for(let i=0;i<3;i++){
   const attempt=practice(t,i);
   const carState=rollingStart(t,attempt.approach);
   assert.equal(carState.gear,2);
   assert.equal(carState.speed,60/3.6);
   assert.deepEqual(carState,rollingStart(t,attempt.approach));
   let result;
   for(let j=1;j<20000&&!result;j++){
     carState.distance=(t.length+attempt.approach+j*31*dt)%t.length;
     result=attempt.tick(carState,dt);
   }
   assert(Math.abs(result.time-(bounds[i+1]-bounds[i])/31)<.00001);
   assert.equal(attempt.tick(carState,dt),undefined);
 }
}
assert.equal(stored,JSON.stringify([...files]));
const pin=clip(track,car);
assert(pin.clean&&pinLap(track,car));
assert.equal(pin.gates.length,2);
assert(pin.play(pin.gates[1]).ghost);
record(track,car,'drive',25,false);
assert.equal(clip(track,car,true).duration,pin.duration);
assert.equal(clip(track,car).mode,'drive');
assert(!pinLap(track,car));
assert(clip(track,car,true).play(0));
assert.equal(clip({...track,revision:2},car,true).error,'Different circuit version');
const slot='kestrel-drive-v1/alpine/berlinetta/pinned',packed=JSON.parse(files.get(slot));
const changed=structuredClone(packed);
changed[2]=(changed[2][0]==='A'?'B':'A')+changed[2].slice(1);
files.set(slot,JSON.stringify(changed));
assert.equal(clip(track,car,true).error,'Damaged recording');
packed[4].build='unknown';files.set(slot,JSON.stringify(packed));
assert.equal(clip(track,car,true).error,'Different game version');
files.set(slot,'bad');assert.equal(clip(track,car,true).error,'Damaged recording');
discardClip(track,car,true);
assert(!hasReplay(track,car,true)&&hasReplay(track,car));
assert.equal(summary(track,car,cup).best,61.6);
files.clear();
function masteryAttempt(barrier,offset,simulation=false){
 const run=begin(track,car,{mode:'cup',simulation});
 const s=pose();
 for(let i=1;i<=600;i++){
   place(track,s,i===600?0:track.length*i/600);
   const seg=track.segments[s.nearest];
   s.x+=offset*seg.dz;s.z-=offset*seg.dx;
   s.barrier=barrier&&i===5;
   run.tick(s,.075);
 }
 return run.lap(45,s);
}
assert(masteryAttempt(true,0).pace);
assert(!mastery(track,car,cup).precision);
assert(!masteryAttempt(false,4).precision);
assert(!mastery(track,car,cup).unlocked);
assert(masteryAttempt(false,0).unlock);
assert(mastery(track,car,cup).unlocked);
assert(!mastery(track,car,{simulation:true}).pace);
assert(paceTarget(track,car,cup)<target(track,car));
const limited=globalThis.localStorage.setItem;
globalThis.localStorage.setItem=(k,v)=>{
 if(k.endsWith('/berlinetta')&&v.includes('"ghost"'))throw new DOMException('Quota','QuotaExceededError');
 limited(k,v);
};
record(track,car,'cup',60);
assert.equal(summary(track,car,cup).best,60);
assert.equal(begin(track,car,cup).missingGhost,true);
assert(!sessionOnly());
globalThis.localStorage.setItem=limited;
console.log('Class references, mastery, all',3*tracks.length,'rolling sectors and pinned recordings passed.');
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
assert.equal(summary(track,car).best,target(track,car)-1);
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

// An installed upgrade must read the original, checksummed bytes unchanged.
const current=readFileSync(new URL('../docs/index.html',import.meta.url),'utf8').match(/name="application-version" content="([^"]+)"/)[1];
globalThis.document={querySelector:()=>({content:current})};
const upgraded=await import('../docs/session.js?upgraded');
for(const content of ['1.7.0','1.8.0','1.9.0','1.9.1',current]){
 files.clear();
 globalThis.document={querySelector:()=>({content})};
 const oldEdition=await import('../docs/session.js?migration='+content);
 record(track,car,'cup',63,true,1/120,oldEdition.begin);
 assert(oldEdition.pinLap(track,car));
 const priorBytes=JSON.stringify([...files]);
 for(const pinned of [false,true]){
   const replay=upgraded.clip(track,car,pinned);
   assert(replay.clean&&replay.play(4),content);
   assert.equal(upgraded.clip({...track,revision:2},car,pinned).error,'Different circuit version');
 }
 assert.equal(JSON.stringify([...files]),priorBytes);
 console.log(content,'replay compatibility passed on',current);
}
delete globalThis.document;

// Drive every scoring boundary through the lap validator, not just the target function.
const csv=readFileSync(new URL('./cup-targets.csv',import.meta.url),'utf8').trim().split(/\r?\n/).slice(1);
assert.equal(csv.length,36);
const checked=new Set();
for(const line of csv){
 const [id,,name,prior,current]=line.split(',');
 const t=tracks.find(t=>t.id===id),c=cars.find(c=>c.name===name);
 checked.add(id+'/'+c.id);
 assert.equal(benchmark(t,c)*1000,+prior);
 assert.equal(cupMillis(t,c),+current);
 for(const offset of [1,0,-1]){
   files.clear();
   const ms=+current+offset;
   record(t,c,'cup',ms/1000,true,ms/1000/2400);
   const row=cupRow(t,c);
   assert.equal(row.best,ms);assert.equal(row.won,offset<=0);
   assert.equal(row.gap,offset);
   assert(!cupRow({...t,revision:2},c).best);
 }
}
assert.equal(checked.size,36);
files.clear();
for(const c of cars)record(track,c,'cup',target(track,c)+5);
const beforeBoard=cars.map(c=>cupRow(track,c));
record(track,cars[2],'cup',target(track,cars[2]));
record(track,cars[1],'timed',50);
for(const [i,c] of cars.entries()){
 if(i!==2)assert.deepEqual(cupRow(track,c),beforeBoard[i]);
 else assert(cupRow(track,c).won);
}
console.log('All 108 Cup thresholds and four-car isolation passed.');

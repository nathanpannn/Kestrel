import {strict as assert} from 'node:assert';
import {FrameBudget,GpuBudget,GpuTimer,renderProfile,ThermalBudget} from '../docs/budget.js';

for(let quality=0;quality<=4;quality++){
  const cold=renderProfile(quality,0,-1);
  assert.deepEqual(cold,renderProfile(quality,0,0),'missing sensor uses normal operation');
  for(let load=0;load<=5;load++){
    let last=renderProfile(quality,load,-1);
    for(let status=1;status<=6;status++){
      const next=renderProfile(quality,load,status);
      assert(next.shadowSize<=last.shadowSize);
      assert(next.shadowExtent<=last.shadowExtent);
      assert(next.waterDetail<=last.waterDetail);
      assert(next.brushRange<=last.brushRange);
      assert(!next.terrainDetail||last.terrainDetail);
      if(status>=4)assert(next.capped);
      if(status>=2)assert.equal(next.waterDetail,0);
      assert(next.pixels*next.scale**2<=last.pixels*last.scale**2);
      if(status>=3)assert(!next.effects&&next.shadowRate<=30);
      if(status>=4)assert.equal(next.load,5);
      last=next;
    }
  }
}
const phone=renderProfile(0,0,0,true),desktop=renderProfile(0,0,0,false);
assert.equal(desktop.waterDetail,2);
assert.equal(phone.waterDetail,1);
assert(!phone.terrainDetail&&desktop.terrainDetail);
assert(!phone.capped&&!desktop.capped);
const heat=new ThermalBudget();
assert(heat.report(4));
assert.equal(heat.current,4);
assert(!heat.report(0));
for(let i=0;i<400;i++)heat.sample(.04);
assert.equal(heat.current,4,'slow frames block recovery');
for(let i=0;i<300;i++)heat.sample(1/60);
assert.equal(heat.current,4,'five good seconds cannot promote a hot phone');
for(let i=0;i<100;i++)heat.sample(1/60);
assert.equal(heat.current,3,'allow a single recovery step');
assert(heat.report(5));
assert.equal(heat.current,5,'reduce detail immediately');
assert(heat.report(-1));
assert.equal(heat.current,-1,'unavailable sensor falls back to the frame budget');
const saver=renderProfile(3,0);
assert(saver.capped&&!saver.terrainDetail&&!saver.waterDetail);
assert(!saver.effects&&saver.saver&&saver.shadowRate<=15);
const governor=new FrameBudget();
for(let i=0;i<300;i++)governor.sample(.5/30);
assert.equal(governor.level,0,'intentional 30 Hz cap is not a missed frame');
for(let i=0;i<40;i++)governor.sample(.5/20);
assert(governor.level>0,'saver can reduce detail under additional load');
console.log('Thermal adaptation, shadows and 30 Hz saver checks passed.');

const gpu=new GpuBudget();
function frames(count,ms,dt=1/60){
 let changes=0;
 for(let i=0;i<count;i++)if(gpu.sample(ms,dt))changes++;
 return changes;
}
assert.equal(frames(600,15,1/30),0,'CPU stalls cannot lower detail');
assert.equal(frames(239,15),0,'wait for two complete slow windows');
gpu.clearWindow();
assert.equal(frames(1,15),0,'cut discards prior window');
assert.equal(frames(239,15),1);
assert.equal(gpu.level,1);
assert.equal(frames(600,NaN),0,'missing results are ignored');
assert.equal(frames(240,16),1);
assert.equal(gpu.level,2);
assert.equal(frames(599,10),0);
assert.equal(frames(1,10),1);
assert.equal(gpu.level,1);
for(const handheld of [true,false]){
 const a=renderProfile(4,0,-1,handheld),b=renderProfile(4,2,-1,handheld);
 assert.equal(a.scale,b.scale);
 assert.equal(a.pixels,b.pixels);
 assert.equal(a.shadowSize,b.shadowSize);
 assert(b.casterRange<a.casterRange&&b.waterDetail<=a.waterDetail);
}
const fallback=new GpuTimer({getExtension:()=>null});
assert(!fallback.supported&&!fallback.poll(1/60,false)&&!fallback.begin(1/60));
let ready=false,disjoint=false,begun=0,ended=0,reads=0,released=0;
const timer=new GpuTimer({
 getExtension:()=>({}),createQuery:()=>({}),beginQuery:()=>begun++,endQuery:()=>ended++,
 QUERY_RESULT_AVAILABLE:0,QUERY_RESULT:1,getParameter:()=>disjoint,
 getQueryParameter:(_,p)=>p===0?ready:(reads++,16e6),deleteQuery:()=>released++
});
function measure(n,cut=false){
 for(let i=0;i<n;i++){
   timer.poll(1/60,cut);
   if(timer.begin(1/60))timer.end();
 }
}
measure(180);
assert.equal(begun,8);assert.equal(reads,0,'never wait for pending reads');
disjoint=true;measure(1);disjoint=false;ready=true;measure(121);
assert.equal(reads,0,'discard disjoint results');
measure(245);
assert.equal(timer.budget.level,1);
measure(1,true);measure(2);assert.equal(timer.budget.samples,0);
timer.dispose();assert.equal(begun,ended);assert.equal(released,8);
console.log('Opt-in GPU windows, thermal limits, fixed resolution and asynchronous timer fallback passed.');

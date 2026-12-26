import {strict as assert} from 'node:assert';
import {FrameBudget,renderProfile,ThermalBudget} from '../docs/budget.js';

for(let quality=0;quality<=3;quality++){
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

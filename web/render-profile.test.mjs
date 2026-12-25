import {strict as assert} from 'node:assert';
import {FrameBudget,renderProfile} from '../docs/budget.js';

for(let quality=0;quality<=3;quality++){
  const cold=renderProfile(quality,0,-1);
  assert.deepEqual(cold,renderProfile(quality,0,0),'missing sensor uses normal operation');
  for(let load=0;load<=5;load++){
    let last=renderProfile(quality,load,-1);
    for(let status=1;status<=6;status++){
      const next=renderProfile(quality,load,status);
      assert(next.shadowSize<=last.shadowSize);
      assert(next.shadowExtent<=last.shadowExtent);
      assert(next.pixels*next.scale**2<=last.pixels*last.scale**2);
      if(status>=3)assert(!next.effects&&next.shadowRate<=30);
      if(status>=4)assert.equal(next.load,5);
      last=next;
    }
  }
}
const saver=renderProfile(3,0);
assert(!saver.effects&&saver.saver&&saver.shadowRate<=15);
const governor=new FrameBudget();
for(let i=0;i<300;i++)governor.sample(.5/30);
assert.equal(governor.level,0,'intentional 30 Hz cap is not a missed frame');
for(let i=0;i<40;i++)governor.sample(.5/20);
assert(governor.level>0,'saver can reduce detail under additional load');
console.log('Thermal adaptation, shadows and 30 Hz saver checks passed.');

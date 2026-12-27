// Deterministic controller and asset validation. These intervals represent
// presentation timing, not a device benchmark.
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {FrameBudget} from '../docs/budget.js';

function present(controller,fps,seconds){
  for(let i=0;i<Math.ceil(fps*seconds);i++)controller.sample(1/fps);
}
const b=new FrameBudget();
present(b,60,10);
assert.equal(b.level,0);
const interrupted=new FrameBudget();
present(interrupted,60,.7); interrupted.sample(.115);
assert.equal(interrupted.level,0,'one long shader stall must not trigger a resize');
present(b,52,.8);
assert.equal(b.level,1,'recover on sustained sub-60 rates');
present(b,30,.8);
const loaded=b.level;
assert(loaded>=3,'react faster to heavily loaded scenes');
present(b,60,4);
assert.equal(b.level,loaded,'wait before increasing detail');
present(b,60,2);
assert.equal(b.level,loaded-1);
present(b,52,.9);
assert.equal(b.level,loaded);
present(b,60,10);
assert.equal(b.level,loaded,'avoid repeated quality oscillation');
present(b,60,105);
assert.equal(b.level,0);
b.sample(3);
assert.equal(b.level,0,'suspending the tab cannot lower quality');
present(b,20,10);
assert.equal(b.level,5);
console.log('Frame pacing, recovery, pause and quality bounds passed.');

for(const model of ['alpine','harbour','mesa','verde','sakura','marina','quay','cape','ember','berlinetta','meridian','vela','swift','forged','forged_gt','forged_r','forged_s','touring']){
  const data=gunzipSync(readFileSync(new URL('../docs/assets/'+model+'.bin',import.meta.url)));
  const end=data.readUInt32LE(0)+4;
  const groups=JSON.parse(data.toString('utf8',4,end));
  let cursor=end,total=0,low=0,water=0,shore=0,deep=0,profiles=0;
  const tints=new Set(),winds=new Set(),crossfall=new Set();
  for(const group of groups){
    const nv=group[7],ni=group[8],lod=group[15];
    assert(nv>0&&nv<=65536);
    assert(ni>0&&ni%3===0&&lod>=0&&lod<=ni&&lod%3===0);
    const runs=group[16]||[];
    assert(runs.length%2===0);
    for(let i=0;i<runs.length;i+=2){
      assert(Number.isInteger(runs[i])&&runs[i]>=0&&runs[i]<nv);
      assert(i===0||runs[i-2]<runs[i]);
      const code=runs[i+1];
      assert(Number.isInteger(code)&&code>=0&&code<=65535&&(code&15)<=11);
      if(code>=16)assert((code&15)>0&&((code>>4)&31)>0&&((code>>9)&15)>0&&(code>>13)<=5);
      profiles++;
    }
    if(group[0]==='water'){
      assert.equal(group[5],48,model+' requires depth and wind masks');
      for(let v=0;v<nv;v++){
        const p=cursor+v*12+9;
        if(data[p]===0)shore++;
        if(data[p]===255)deep++;
        winds.add(data[p+1]);tints.add(data[p+2]);
        water++;
      }
    }
    cursor+=12*nv;
    if(group[0]==='road'&&model==='harbour'){
      assert.equal(group[5],32,'Port Azure needs a crossfall mask');
      for(let v=0;v<nv;v++)crossfall.add(data[cursor++]);
    }
    if(['canopy','decals','livery'].includes(group[0]))cursor+=2*nv;
    for(let i=0;i<ni+lod;i++,cursor+=2)assert(data.readUInt16LE(cursor)<nv);
    total+=ni/3;low+=(lod||ni)/3;
  }
  assert.equal(cursor,data.length);
  if(model==='harbour')assert(crossfall.has(0)&&crossfall.has(255),'missing road edge coordinates');
  if(['alpine','harbour','marina','cape'].includes(model)){
    assert(water&&shore&&deep,model+' needs shallow and deep gradients');
    assert(winds.size>8&&tints.size>32,model+' missing shelter or bed variation');
  }else assert.equal(water,0,model+' unexpected water material');
  if(['alpine','harbour','marina','cape','mesa','verde','sakura','quay','ember'].includes(model))
    assert(profiles>0,model+' missing surface profiles');
  if(['harbour','mesa','verde','sakura','marina','quay','cape','ember'].includes(model)){
    assert(groups.some(g=>g[0]==='canopy'),model+' has no detailed foliage');
    assert.equal(groups.some(g=>g[0]==='canopy'&&(g[5]&128)),['ember','sakura'].includes(model),model+' crown animation');
  }
  if(['berlinetta','vela','swift','meridian'].includes(model)){
    assert(low/total<.58);
    assert(total<87500,model+' car budget');
    assert(groups.some(g=>g[0]==='livery'),'missing number panel');
  }
  if(model.startsWith('forged'))assert(total<14000,model+' wheel budget');
  if(['alpine','mesa','harbour','verde','sakura','marina','quay','cape','ember'].includes(model))assert(total<400000,'course geometry budget');
  console.log(model,total,'triangles, reduced index set',low);
}

const decals=gunzipSync(readFileSync(new URL('../docs/assets/decals.bin',import.meta.url)));
assert.equal(decals.length,4194304);
for(let n=0;n<16;n++){
 let occupied=0;
 for(let y=0;y<256;y++)for(let x=0;x<256;x++)
   occupied+=decals[4*((256*(n>>2)+y)*1024+(n%4)*256+x)+3]>100;
 assert(occupied>100,'empty atlas cell '+n);
}
const atlas=gunzipSync(readFileSync(new URL('../docs/assets/foliage.bin', import.meta.url)));
assert.equal(atlas.length,5592404);
for(let cell=0;cell<4;cell++){
 let opaque=0;
 for(let y=0;y<512;y++)for(let x=0;x<512;x++){
   const index=(y+512*(cell>>1))*1024+x+512*(cell%2);
   if(atlas[index*4+3]>96)opaque++;
 }
 assert(opaque>26000 && opaque<222000,'botanical atlas '+cell);
}
console.log('Foliage masks and mip chain passed.');

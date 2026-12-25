// Read the baked PhysX boxes, including rounded rotations, independently of the mesh generator.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {routes} from './art/routes.mjs';
for(const name of Object.keys(routes)){
const baked=fs.readFileSync('resources/kestrel/routes/'+name+'.txt','utf8').trim().split(/\r?\n/);
assert.deepEqual(baked,routes[name].map(p=>p.map(x=>x.toFixed(3)).join(' ')),name+' centreline differs from current course generator');
const world=name==='alpine'?'kestrel':'kestrel_'+name;
const xml=fs.readFileSync('worlds/'+world+'.world','utf8');
const route=baked.map(row=>row.split(' ').map(Number));
const values=(line,key)=>line.match(new RegExp(key+'="([^"]+)"'))[1].split(' ').map(Number);
const rails=[];
for(const [,entity,physics] of xml.matchAll(/(<Entity name="guardrail" [^>]+>)\s*(<physics [^>]+>)/g)){
  assert(physics.includes('is_static="true"') && physics.includes('body_type="0"'));
  const [x,y,z]=values(entity,'position'), [w,h,l]=values(entity,'scale');
  assert(y-h/2<0 && y+h/2>1);
  const [,s,,c]=values(entity,'rotation');
  const angle=2*Math.atan2(s,c);
  rails.push({x,z,axes:[[Math.cos(angle),-Math.sin(angle)],[Math.sin(angle),Math.cos(angle)]],half:[w/2,l/2]});
}
const radius=(box,x,z)=>box.axes.reduce((r,[u,v],i)=>r+box.half[i]*Math.abs(u*x+v*z),0);
const touches=(a,b)=>[...a.axes,...b.axes].every(([x,z])=>
  Math.abs(x*(a.x-b.x)+z*(a.z-b.z))<radius(a,x,z)+radius(b,x,z)-.002);
// Each rail overlaps exactly two neighbours. The only connected components
// must be the outside and inside loops, each extending beyond the entire route.
const graph=rails.map(a=>rails.filter(b=>a!==b && touches(a,b)));
const unseen=new Set(rails);
let loops=0;
while(unseen.size){
  const pending=[unseen.values().next().value], zs=[];
  while(pending.length){
    const box=pending.pop();
    if(!unseen.delete(box)) continue;
    const neighbours=graph[rails.indexOf(box)];
    assert.equal(neighbours.length,2,'Open or overlapping rail near '+[box.x,box.z]);
    zs.push(box.z);
    pending.push(...neighbours);
  }
  const z=route.map(p=>p[1]);
  assert(Math.min(...zs)<Math.min(...z)+15 && Math.max(...zs)>Math.max(...z)-15);
  loops++;
}
assert.equal(loops,2);
for(const [x,z] of route){
  for(const rail of rails){
    const d=rail.axes.map(([a,b],i)=>Math.max(0,Math.abs((x-rail.x)*a+(z-rail.z)*b)-rail.half[i]));
    assert(Math.hypot(...d)>8.5,'Obstruction on '+name+' at '+[x,z]);
  }
}
console.log(name,rails.length,'connected static barriers in two closed loops. Centreline clear.');
assert.equal(rails.length,2*route.length);
assert.equal(route.length%4,0,'Checkpoint stride');
if(name==='alpine'){
  for(const [x,z] of route)assert(Math.abs(Math.hypot(x-400,z)-400)<.001,'Broken Alpine ring');
  assert(xml.includes('name="traffic_4"')&&xml.includes('name="impact_wall"'));
  console.log('400 m circle verified.');
}
}

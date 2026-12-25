// Run from a baked Spartan engine root. Validate the KSMs that the game
// actually loads, including every model's own wheel and race-number panel.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import path from 'node:path';
const base=path.join(process.argv[2]??'.','resources/kestrel/meshes');
const files=['berlinetta','meridian','vela','swift'];
const wheels=['forged','forged_gt','forged_r','forged_s'];
function verify(file,family){
 const car=files.includes(file);
 const bin=readFileSync(path.join(base,file+'.ksm'));
 const u=i=>bin.readUInt32LE(i),f=i=>bin.readFloatLE(i);
 assert.equal(u(0),0x314d534b,file+' KSM1 signature');
 const names=new Set(),sides=new Set();
 let offset=8,triangles=0,outerRadius=0;
 for(let j=0;j<u(4);j++){
   const name=bin.toString('ascii',offset,offset+32).split('\0')[0];
   const flags=u(offset+32),nv=u(offset+36),ni=u(offset+40);
   const label=file+' / '+name;
   assert(!names.has(name)&&nv>0&&ni>0&&ni%3===0,label);
   names.add(name);
   for(let i=48;i<84;i+=4)assert(Number.isFinite(f(offset+i)),label+' material and pivot');
   offset+=84;
   for(let i=0;i<nv;i++,offset+=32){
     const x=f(offset),y=f(offset+4),z=f(offset+8),u=f(offset+24),v=f(offset+28);
     const n=Math.hypot(f(offset+12),f(offset+16),f(offset+20));
     assert(Number.isFinite(x+y+z+u+v)&&Math.abs(n-1)<.00001,label+' vertex '+i);
     if(name==='livery'){
       assert(flags&1024,label+' requires a decal material');
       assert(u>family*.25&&u<(family+1)*.25&&v>.75&&v<1,label+' race number tile');
       sides.add(Math.sign(x));
     }
     if(name==='tread')outerRadius=Math.max(outerRadius,Math.hypot(y,z));
   }
   for(let i=0;i<ni;i++,offset+=4)assert(u(offset)<nv,label+' index '+i);
   triangles+=ni/3;
 }
 assert.equal(offset,bin.length,file+' payload');
 for(const tag of car?['Rosso vulcano','windshield','livery','driving lights','tail signature','brakelight','handwheel','panel0','panel1','panel2','panel3']:
   ['tread','turbine','graphite','rotor','brake_caliper'])assert(names.has(tag),file+' missing '+tag);
 if(car)assert.deepEqual(sides,new Set([-1,1]),file+' door numbers');
 else assert(Math.abs(outerRadius-.326)<.0001,file+' contact radius');
 return triangles;
}
for(const [family,name] of files.entries()){
 const chassis=verify(name,family),wheel=verify(wheels[family],family);
 const total=chassis+4*wheel;
 assert(chassis<=70000&&wheel<=4600&&total<=88000,name+' exceeds assembled vehicle budget');
 console.log(name,total,'triangles including wheels, KSM checks passed');
}

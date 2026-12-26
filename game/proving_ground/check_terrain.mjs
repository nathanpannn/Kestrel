// Bake with KESTREL_SUPPORT_FILE=support.json, then run
// node proving_ground/check_terrain.mjs support.json [path/to/v1.7/ember.ksm]
// The debug overlay is written alongside the report, outside release assets.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {terrainHeight} from './art/terrain.mjs';
import {routes} from './art/routes.mjs';

function mesh(path){
 const data=readFileSync(path),parts=new Map();
 assert.equal(data.readUInt32LE(0),0x314d534b);
 let off=8;
 for(let j=0;j<data.readUInt32LE(4);j++){
   const name=data.toString('ascii',off,off+32).split('\0')[0];
   const v=off+84,i=v+32*data.readUInt32LE(off+36),n=data.readUInt32LE(off+40);
   const origin=[0,1,2].map(k=>data.readFloatLE(off+48+4*k));
   const vertex=id=>origin.map((u,k)=>u+data.readFloatLE(v+id*32+4*k));
   const triangle=t=>[0,1,2].map(k=>vertex(data.readUInt32LE(i+4*(3*t+k))));
   parts.set(name,{count:n/3,triangle});
   off=i+4*n;
 }
 return parts;
}

const file=process.argv[2]??process.env.KESTREL_SUPPORT_FILE??'support.json';
const {faces,patches}=JSON.parse(readFileSync(file,'utf8'));
const current=mesh('resources/kestrel/meshes/ember.ksm');
const before=process.argv[3]?mesh(process.argv[3]).get('maple litter'):null;
const litter=current.get('maple litter');
assert.equal(patches.length,2016);
if(before)assert.equal(before.count,patches.length);
// Recover the exact, rounded KSM geometry and detect stale sidecars.
for(const f of faces){
 const baked=current.get(f.material).triangle(f.index);
 assert(baked.every((p,j)=>p.every((v,k)=>Math.abs(v-f.corners[j][k])<.0001)), 'Rebake the support report');
 f.corners=baked;
}
const ground=terrainHeight(faces);
const center=points=>[0,1,2].map(k=>points.reduce((a,p)=>a+p[k],0)/points.length);
const heightAt=([x,,z],[a,b,c])=>{
 const cross=(p,q)=>(p[0]-x)*(q[2]-z)-(q[0]-x)*(p[2]-z);
 const w=[cross(b,c),cross(c,a),cross(a,b)],sum=w[0]+w[1]+w[2];
 if(Math.abs(sum)<1e-10||w.some(v=>v/sum<-.001))return;
 return (w[0]*a[1]+w[1]*b[1]+w[2]*c[1])/sum;
};
const route=routes.ember,distance=[0];
for(let i=1;i<route.length;i++){
 const [u,w]=route[i-1],[x,z]=route[i];
 distance.push(distance[i-1]+Math.hypot(x-u,z-w));
}
function station(x,z){
 let d=Infinity,s=0;
 for(const [i,[u,w]] of route.entries()){
   const r=(x-u)**2+(z-w)**2;
   if(r<d){s=distance[i];d=r}
 }
 return Math.round(s);
}

const samples=[],missing=[],probes=[];
for(const [i,{start,end,points}] of patches.entries()){
 const [x,old,z]=center(before?before.triangle(i):points);
 const [u,,w]=center(points);
 assert(Math.hypot(x-u,z-w)<.0001,'Original patch moved '+i);
 const hit=ground.hit(x,z),target=hit.y+.017;
 let y;
 for(let j=start;j<end;j++){
   const tri=litter.triangle(j);
   y??=heightAt([x,0,z],tri);
   const mid=tri.map((v,k)=>center([v,tri[(k+1)%3]]));
   for(const [a,h,b] of [center(tri),...mid])
     probes.push(Math.abs(h-ground(a,b)-.017));
 }
 if(y===undefined){missing.push({i,x,z});continue}
 samples.push({i,x,z,y,target,hit,station:station(x,z),error:y-target,previous:before?old-target:undefined});
}
function report(label,values){
 const abs=values.map(Math.abs);
 console.log(label,{count:abs.length,over5cm:abs.filter(v=>v>.05).length,
   over25cm:abs.filter(v=>v>.25).length,over50cm:abs.filter(v=>v>.50).length,
   peakMetres:+Math.max(...abs).toFixed(5)});
}
if(before)report('v1.7 centres',samples.map(s=>s.previous));
report('Resampled centres',samples.map(s=>s.error));
report('New centres and edge midpoints',probes);
const exceptions=samples.filter(s=>Math.abs(s.error)>.05);
console.log('Missing coverage',missing.length,missing);
console.log('Exceptions',exceptions);

// Ground selected by the query (gold) and subdivided litter (turquoise).
// The cross-section through the tested point shows both sides of the root.
function view(s,row){
 const {x,z,target,hit,station}=s;
 const crop=(a,b)=>Math.abs(x-a)<4&&Math.abs(z-b)<4;
 const plan=([a,,b])=>[215+43*(a-x),177+43*(b-z)];
 const side=(a,h)=>[645+43*(a-x),177-43*(h-target)];
 const polygon=(points,fill,stroke)=>'<polygon points="'+points.map(plan).join(' ')+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width=".85"/>';
 let plot='<g transform="translate(0 '+row*395+')"><text x="25" y="26">'+station+' m  ·  '+hit.material+' #'+hit.index+'  ·  X '+x.toFixed(2)+'  Z '+z.toFixed(2)+'  ·  offset '+(100*s.error).toFixed(2)+' cm</text><svg x="22" y="38" width="390" height="334">';
 for(const f of faces){
   if(!f.corners.some(([a,,b])=>crop(a,b)))continue;
   plot+=polygon(f.corners,'none','#526575');
 }
 const selected=faces.find(f=>f.material===hit.material&&f.index===hit.index);
 if(selected)plot+=polygon(selected.corners,'#885f23','#f6be52');
 const crossSection=[];
 for(let j=0;j<litter.count;j++){
   const tri=litter.triangle(j);
   if(!tri.some(([a,,b])=>crop(a,b)))continue;
   plot+=polygon(tri,'none','#45e9cc');
   const slice=[];
   for(const [k,a] of tri.entries()){
     const b=tri[(k+1)%3],t=(z-a[2])/(b[2]-a[2]);
     if(t>=0&&t<=1)slice.push(side(a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])));
   }
   if(slice.length===2)crossSection.push('<polyline stroke="#45e9cc" stroke-width="2" points="'+slice.join(' ')+'"/>');
 }
 const line=Array.from({length:401},(_,i)=>x-5+i/40).map(a=>side(a,ground(a,z)));
 return plot+'<circle cx="215" cy="177" r="4" fill="white"/></svg><g transform="translate(0 38)"><polyline points="'+line.join(' ')+'" fill="none" stroke="#f6be52" stroke-width="4"/>'+crossSection.join('')+'<circle cx="645" cy="177" r="3" fill="white"/></g></g>';
}
// Track these exact v1.7 problem locations even without a reference KSM.
const sites=[[945,187.745,491.434,'moss'],[1343,425.997,421.430,'plinth'],
 [2534,156.103,-87.759,'plinth']].map(([d,x,z,material])=>{
 const sample=samples.find(p=>p.station===d&&Math.hypot(p.x-x,p.z-z)<.01);
 assert(sample,'No sample at '+d);
 assert.equal(sample.hit.material,material,'Unexpected surface at '+d);
 return sample;
});
console.log('Inspection sites',sites);
const views=[...new Set([...sites,...exceptions])];
writeFileSync(file+'.svg','<svg xmlns="http://www.w3.org/2000/svg" width="900" height="'+views.length*395+'" font-family="sans-serif" font-size="16" fill="#f7fcff"><rect width="100%" height="100%" fill="#16212c"/>'+views.map(view).join('')+'</svg>');
assert.equal(missing.length,0);
assert(exceptions.length<patches.length*.02);
assert(samples.every(s=>Math.abs(s.error)<=.25));
assert(probes.every(v=>v<=.05),'New patch centre or edge over 5 cm from terrain');

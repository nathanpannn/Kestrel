// Build OPTIONAL comparison meshes. Never overwrite a production mesh.
// node game/proving_ground/compare_cells.mjs <baked engine root> [new scratch directory]
// Group new indices by material and grid cell, keeping all triangles connected
// through a vertex in the same piece. Reuse material names, flags and origins.
// Distance is a geometry estimate only. Renderer clipping and shadows still
// require matched native traces. No hard cutoff is baked into the prototypes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const [, ,root='.',out]=process.argv;
const base=path.join(root,'resources/kestrel');
if(out)fs.mkdirSync(out);
function cells(v,idx,origin,width){
 const parent=Int32Array.from({length:v.length/32},(_,i)=>i);
 const find=a=>{
  while(parent[a]!==a){parent[a]=parent[parent[a]];a=parent[a]}
  return a;
 };
 const join=(a,b)=>{parent[find(a)]=find(b)};
 // Join duplicate positions across UV and hard-normal seams, too.
 const positions=new Map();
 for(let i=0;i<parent.length;i++){
  const key=v.toString('hex',i*32,i*32+12);
  if(positions.has(key))join(positions.get(key),i);else positions.set(key,i);
 }
 for(let i=0;i<idx.length;i+=3){join(idx[i],idx[i+1]);join(idx[i],idx[i+2])}
 const pieces=new Map();
 for(let i=0;i<parent.length;i++){
  const id=find(i),p=pieces.get(id)??[0,0,0];
  p[0]+=v.readFloatLE(32*i)+origin[0];p[1]+=v.readFloatLE(32*i+8)+origin[2];p[2]++;
  pieces.set(id,p);
 }
 const buckets=new Map();
 for(let i=0;i<idx.length;i+=3){
  const [sx,sz,count]=pieces.get(find(idx[i]));
  const key=Math.floor(sx/count/width)+','+Math.floor(sz/count/width);
  let b=buckets.get(key);
  if(!b){
   b={verts:[],indices:[],map:new Map(),bounds:[Infinity,Infinity,-Infinity,-Infinity]};
   buckets.set(key,b);
  }
  for(let j=0;j<3;j++){
   const old=idx[i+j];
   if(!b.map.has(old)){
    const vert=v.subarray(32*old,32*(old+1)),x=origin[0]+vert.readFloatLE(0),z=origin[2]+vert.readFloatLE(8);
    const e=b.bounds;
    e[0]=Math.min(e[0],x);e[1]=Math.min(e[1],z);e[2]=Math.max(e[2],x);e[3]=Math.max(e[3],z);
    b.map.set(old,b.verts.length);b.verts.push(vert);
   }
   b.indices.push(b.map.get(old));
  }
 }
 return [...buckets.values()];
}
function writeGroup(h,b){
 const header=Buffer.from(h);
 header.writeUInt32LE(b.verts.length,36);header.writeUInt32LE(b.indices.length,40);
 const bytes=Buffer.alloc(4*b.indices.length);
 b.indices.forEach((n,i)=>bytes.writeUInt32LE(n,4*i));
 return Buffer.concat([header,...b.verts,bytes]);
}
function run(id,material,width){
 const route=fs.readFileSync(path.join(base,'routes',id+'.txt'),'utf8').trim().split(/\r?\n/).map(s=>s.split(/\s+/).map(Number));
 const data=fs.readFileSync(path.join(base,'meshes',id+'.ksm'));
 assert.equal(data.readUInt32LE(0),0x314d534b);
 const output=[],groups=data.readUInt32LE(4);
 let at=8,found=false;
 for(let i=0;i<groups;i++){
  const start=at,h=data.subarray(at,at+84);
  const name=h.toString('ascii',0,32).split('\0')[0],nv=h.readUInt32LE(36),ni=h.readUInt32LE(40);
  const v=data.subarray(at+84,at+84+32*nv);
  at+=84+32*nv+4*ni;
  if(name!==material){output.push(data.subarray(start,at));continue}
  assert(!found);found=true;
  const idx=Uint32Array.from({length:ni},(_,j)=>data.readUInt32LE(at-4*(ni-j)));
  const bins=cells(v,idx,[h.readFloatLE(48),0,h.readFloatLE(56)],width);
  assert.equal(bins.reduce((n,b)=>n+b.indices.length,0),ni);
  let candidates=0,draws=0;
  for(const b of bins){
   output.push(writeGroup(h,b));
   const [x0,z0,x1,z1]=b.bounds;
   for(const [x,z] of route){
    if(Math.max(x0-x,0,x-x1)**2+Math.max(z0-z,0,z-z1)**2<=250**2){
     draws++;candidates+=b.indices.length/3;
    }
   }
  }
  console.log(JSON.stringify({id,material,width,samples:route.length,triangles:ni/3,bins:bins.length,
    meanGroups:+(draws/route.length).toFixed(2),meanTriangles:Math.round(candidates/route.length)}));
 }
 assert(found,id+' missing '+material);
 assert.equal(at,data.length);assert(output.length<=1024);
 const magic=Buffer.from(data.subarray(0,8));magic.writeUInt32LE(output.length,4);
 if(out)fs.writeFileSync(path.join(out,id+'-'+width+'.ksm'),Buffer.concat([magic,...output]));
}
for(const [id,name] of [['marina','zinc'],['sakura','bark']])for(const width of [256,128])run(id,name,width);

// The production 128 m groups already keep both blades together. Every
// group maps to exactly one parent at 256 m, including negative cell IDs.
// Union the real bounds to compare all three layouts without rebaking.
function compareGrass(){
 const cases=[0,128,256].map(width=>({width,groups:0,draws:0,triangles:0}));
 let points=0;
 for(const id of ['alpine','mesa','harbour','verde','sakura','marina','quay','cape','ember']){
  const route=fs.readFileSync(path.join(base,'routes',id+'.txt'),'utf8').trim().split(/\r?\n/).map(s=>s.split(/\s+/).map(Number));
  points+=route.length;
  const data=fs.readFileSync(path.join(base,'meshes',id+'.ksm'));
  const cells=new Map(cases.map(c=>[c.width,new Map()]));
  let at=8;
  for(let i=0;i<data.readUInt32LE(4);i++){
   const start=at,name=data.toString('ascii',at,at+32).split('\0')[0];
   const count=data.readUInt32LE(at+36),indices=data.readUInt32LE(at+40);
   at+=84+32*count+4*indices;
   if(!name.startsWith('grass '))continue;
   const match=/^(grass [^@]+)@(-?\d+),(-?\d+)$/.exec(name);
   assert(match,'Use the default 128 m bake for grass comparisons');
   assert(count%8===0&&indices===count*1.5,'split grass clump');
   const [,type,a,b]=match;
   const x=data.readFloatLE(start+48),z=data.readFloatLE(start+56);
   for(const [width,groups] of cells){
    const key=width?type+'@'+Math.floor(a*128/width)+','+Math.floor(b*128/width):type;
    const g=groups.get(key)??{left:Infinity,right:-Infinity,top:Infinity,bottom:-Infinity,tris:0};
    for(let v=0;v<count;v++){
     const pos=start+84+v*32;
     const X=x+data.readFloatLE(pos),Z=z+data.readFloatLE(pos+8);
     g.left=Math.min(X,g.left);g.right=Math.max(X,g.right);
     g.top=Math.min(Z,g.top);g.bottom=Math.max(Z,g.bottom);
    }
    g.tris+=indices/3;groups.set(key,g);
   }
  }
  assert(at===data.length);
  for(const record of cases){
   const groups=cells.get(record.width);
   record.groups+=groups.size;
   for(const [x,z] of route)for(const g of groups.values()){
    if(Math.max(g.left-x,0,x-g.right)**2+Math.max(g.top-z,0,z-g.bottom)**2>180**2)continue;
    record.draws++;record.triangles+=g.tris;
   }
  }
 }
 for(const c of cases)console.log(JSON.stringify({material:'grass',width:c.width,samples:points,bins:c.groups,
  meanGroups:+(c.draws/points).toFixed(2),meanTriangles:Math.round(c.triangles/points)}));
}
compareGrass();

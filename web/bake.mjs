// Convert Spartan KSM1 geometry into independently cullable WebGL 2 batches.
// Rebuild from the generated Windows meshes. Each batch has a local 16-bit
// position grid, signed normals, vertex colours and a 16-bit index buffer.
import {MeshoptSimplifier as simplifier} from 'meshoptimizer';
import fs from 'node:fs';
import {surfaceProfile,surfaceCode,terrainTint,waterTint} from './surface.mjs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';
import {Pack,obox,grid} from '../game/proving_ground/art/geometry.mjs';
const out=fileURLToPath(new URL('../docs/assets/',import.meta.url));
const base=path.resolve(process.argv[2]??'build/SpartanEngine');
await simplifier.ready;

// Store a second index range over the SAME vertices. Switching detail in
// the browser is a drawRange change, without buffers to rebuild or upload.
function reduced(batch,vehicle){
 const {idx,v,mat}=batch;
 const kind=mat[0],far=mat[6];
 // A stripe sits only 4 mm above its deck. Preserve the trim's boundary
 // and limit the surface error underneath it on the reduced car.
 if(idx.length<360 || kind==='racing stripe'||kind==='livery')return [];
 if(kind==='trees'||kind==='brush'||kind==='canopy'){
   // Keep the broad boughs and skip small leaf tips at distance.
   const keep=[];
   for(let i=0;i<idx.length;i+=3){
     const a=9*idx[i],b=9*idx[i+1],c=9*idx[i+2];
     const u=v[b]-v[a],w=v[b+1]-v[a+1],q=v[b+2]-v[a+2];
     const x=v[c]-v[a],y=v[c+1]-v[a+1],z=v[c+2]-v[a+2];
     const area4=(w*z-q*y)**2+(q*x-u*z)**2+(u*y-w*x)**2;
     if(kind==='canopy' ? area4>13 || batch.uv[idx[i]*2+1]>=128 : area4>(kind==='trees'?.044:.055))keep.push(idx[i],idx[i+1],idx[i+2]);
   }
   return keep.length>0&&keep.length<idx.length*.85?keep:[];
 }
 if(!far&&!vehicle)return [];
 const target=3*Math.floor(idx.length*(far?.135:.33)/3);
 const data=new Float32Array(v);
 // Preserve normals on curved paint, and shared edges between terrain tiles.
 const [lod]=far?
   simplifier.simplify(new Uint32Array(idx),data,9,target,.004,['LockBorder']):
   simplifier.simplifyWithAttributes(new Uint32Array(idx),data,9,data.filter((_,i)=>i%9>=3&&i%9<6),3,
     [.033,.033,.033],null,target,kind==='Rosso vulcano'?.00085:kind==='weave'||kind==='polished black'?.002:.014,[]);
 return lod.length&&lod.length<idx.length*.88?lod:[];
}
const byte=x=>Math.max(0,Math.min(255,Math.round(x)));
const leaves=fs.readFileSync(path.join(base,'resources/kestrel/meshes/foliage.rgba'));
if(leaves.length!==5592404)throw Error('Incomplete foliage mip chain');
fs.writeFileSync(out+'foliage.bin',gzipSync(leaves));
const decals=fs.readFileSync(path.join(base,'resources/kestrel/meshes/decals.rgba'));
if(decals.length!==4194304)throw Error('Invalid decal atlas');
fs.writeFileSync(out+'decals.bin',gzipSync(decals));
const models=['berlinetta','meridian','vela','swift','forged','forged_gt','forged_r','forged_s','touring'];
const tracks=['mesa','harbour','alpine','verde','sakura','marina','quay','cape','ember'];
const reports=path.join(base,'resources/kestrel/reports');
const native=JSON.parse(fs.readFileSync(path.join(reports,'materials.json'),'utf8'));
if(native.version!==1||native.unmapped.length)throw Error('Regenerate the native material report before baking');
const report={version:native.version,venues:{}};
for(const id of [...models,...tracks]){
 const landscape=tracks.includes(id), bins=new Map(),batches=[];
 const raw=fs.readFileSync(path.join(base,'resources/kestrel/meshes/'+id+'.ksm'));
 const source=native.venues[id];
 if(landscape&&source?.sha256!==createHash('sha256').update(raw).digest('hex'))
   throw Error('Stale material manifest for '+id);
 const audit=Object.create(null);
 const make=(key,mat)=>{
    const b={mat,idx:[],v:[],uv:[],surfaces:[],map:new Map(),min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]};
    bins.set(key,b);batches.push(b);return b;
 };
 let group=0;
 function add(name,mat,origin,vertices,indices,range,role){
   group++;
   const [r,g,b,rough=.5,metal=0,emit=0,style=0]=mat;
   const color=[r,g,b].map(x=>byte(Math.sqrt(x)*255));
   const moving=!landscape && id!=='touring';
   const pivoted=landscape&&name.startsWith('wheel ');
   const kind=moving?name:style&1024?'decals':pivoted?'skywheel':
     (name==='race flags'||name==='flag trim')?'flags':
     (name==='brick'||name==='brick shade'||name==='brick sun')?'brick':name==='shoulder'||name==='kerb'?name:name==='plinth'?'concrete':
     name==='white line'?'lane':name==='tyre bloom'?'rubber':style&512?'canopy':name.startsWith('spruce')||name.startsWith('bark')?'trees':name.startsWith('juniper')||name==='wild grass'||name.startsWith('grass ')?'brush':name==='floor'?'floor':name==='tire line'?'rubber':name==='track'?'road':name==='glass'?'glass':name==='water'?'water':name==='ice'?'ice':name==='snow'?'snow':emit>.03?'lamp':metal>.52?'steel':'scenery';
   const scenic=landscape&&kind==='water';
   const drainage=id==='harbour'&&kind==='road';
   // Isolate sub-metre grass from full tree crowns. Both use the same
   // atlas, shader and UV encoding, but only grass uses the brush radius.
   const grass=kind==='canopy'&&name.startsWith('grass ');
   const land=landscape&&['scenery','trees','floor','concrete','steel','brick'].includes(kind);
   const surface=land?surfaceProfile(name,id,role):0;
   const code=surfaceCode(surface,role);
   if(role){
     if(land&&!surface&&!role.exclusion)throw Error('Unmapped web surface '+id+'/'+name);
     audit[name]={kind,profile:surface,code,...role};
   }
   const far=landscape && (name.startsWith('ridge') && ['alpine','verde','sakura','cape','ember'].includes(id));
   const keyBase=(far?'far:':grass?'grass:':role?.sway?'sway:':'')+kind+':';
   const tiled=landscape&&!['road','water','skywheel','flags','decals','lane','kerb','shoulder','rubber'].includes(kind);
   const info=[kind,moving||pivoted?[...origin.slice(0,2),-origin[2]]:[0,0,0],moving?rough:0,moving?metal:0,moving?emit:0,moving||kind==='decals'?style:scenic?48:drainage?32:grass?64:role?.sway?128:0,far?1:0];
   const tile=far?880:grass?88:kind==='canopy'?68:kind==='trees'?68:kind==='brush'?62:kind==='floor'?410:id==='alpine'?80:105;
   for(let i=0;i<indices.length;i+=3){
     const k=indices[i]*8;
     // Office windows are 16 cm deep boxes against a solid facade. The
     // four narrow returns and hidden back have no visible contribution.
     if(id==='harbour'&&(name==='office'||name==='studio')){
       const axis=Math.floor(i%18/6);
       if(axis===1)continue;
       const start=Math.floor(i/36)*36;
       const coord=j=>vertices[indices[start+j]*8+axis];
       if(Math.abs(coord(axis*6)-coord(18+axis*6))>.20)continue;
     }
     // Replace the 1.8 km sand slab with a subdivided surface below.
     if(id==='mesa'&&name==='stone'&&Math.abs(vertices[k])>600)continue;
     const key=keyBase+(tiled?Math.floor((vertices[k]+origin[0])/tile)+'_'+Math.floor((vertices[k+2]+origin[2])/tile):'full');
     let bucket=bins.get(key);
     if(!bucket || bucket.v.length/9>65530)bucket=make(key,info);
     for(const j of [0,2,1]){
       const index=indices[i+j],offset=index*8,tag=group*10000000+index;
       let n=bucket.map.get(tag);
       if(n===undefined){
         n=bucket.v.length/9;bucket.map.set(tag,n);
         for(let axis=0;axis<3;axis++){
           const t=(vertices[offset+axis]+(moving||pivoted?0:origin[axis]))*(axis===2?-1:1);
           bucket.v.push(t);
           bucket.min[axis]=Math.min(bucket.min[axis],t);
           bucket.max[axis]=Math.max(bucket.max[axis],t);
         }
         // Preserve lane coordinate across each port road segment.
         if(drainage)bucket.uv.push(byte(vertices[offset+6]*255));
         if(kind==='canopy'||kind==='decals'||kind==='livery')bucket.uv.push(byte(vertices[offset+6]*255),byte(vertices[offset+7]*255));
         bucket.v.push(vertices[offset+3],vertices[offset+4],-vertices[offset+5]);
         if(scenic){
           // Scenic water has its own palette. Reuse the colour channels
           // for depth, wind exposure and independent tint, all linear.
           const depth=vertices[offset+6],exposure=vertices[offset+7];
           if(!(depth>=0&&depth<=1&&exposure>=0&&exposure<=1))throw Error('Water mask out of range: '+id);
           const tint=waterTint(vertices[offset]+origin[0],vertices[offset+2]+origin[2]);
           bucket.v.push(byte(depth*255),byte(exposure*255),byte(tint*255));
         }else{
           const runs=bucket.surfaces;
           if(code!==(runs.at(-1)??0))runs.push(n,code);
           if(!surface)bucket.v.push(...color);
           else{
             const shade=Math.sqrt(terrainTint(surface,vertices[offset]+origin[0],vertices[offset+1]+origin[1],
               vertices[offset+2]+origin[2],vertices[offset+4]));
             bucket.v.push(byte(shade*color[0]),byte(shade*color[1]),byte(shade*color[2]));
           }
         }
       }
       bucket.idx.push(n);
     }
   }
 }
 let p=8;
 for(let i=0;i<raw.readUInt32LE(4);i++){
   const name=raw.toString('ascii',p,p+32).split('\0')[0],flags=raw.readUInt32LE(p+32),nv=raw.readUInt32LE(p+36),ni=raw.readUInt32LE(p+40),range=raw.readUInt32LE(p+44);
   const f=Array.from({length:9},(_,k)=>raw.readFloatLE(p+48+k*4));p+=84;
   const verts=new Float32Array(raw.buffer,raw.byteOffset+p,nv*8);p+=nv*32;
   const idx=new Uint32Array(raw.buffer,raw.byteOffset+p,ni);p+=ni*4;
   const role=source?.groups[name];
   if(landscape&&(!role||role.style!==flags||role.vertices!==nv||role.triangles!==ni/3))
     throw Error('Missing or stale material '+id+'/'+name);
   add(name,[...f.slice(3),flags],f.slice(0,3),verts,idx,range,role);
 }
 if(landscape){
  const file=id==='alpine'?'kestrel':'kestrel_'+id;
  const xml=fs.readFileSync(path.join(base,'worlds/'+file+'.world'),'utf8');
  const world=new Pack();
  for(const [,name,pos,rotation,scale,material] of xml.matchAll(/<Entity name="([^"]+)"[^>]* position="([^"]+)" rotation="([^"]+)" scale="([^"]+)"[^>]*>\s*<render [^>]*material_name="([^"]+)"/g)){
   if(['sector','circuit','stripe','impact_wall'].includes(name)||name.startsWith('traffic_'))continue;
   const [x,y,z]=pos.split(' ').map(Number),[sx,sy,sz]=scale.split(' ').map(Number);
   const rgb={asphalt:[.092,.099,.11],steel:[.12,.135,.154],ink:[.023,.028,.039],red:[.62,.022,.003],stripe:[.83,.845,.796],dirt:[.104,.129,.057],gravel:[.154,.139,.115],gold:[1,.53,.027],white:[.8,.81,.82],frost:[.39,.6,.75],snow:[.902,.928,.95],wet:[.061,.092,.102],bath:[.039,.163,.196],teal:[.034,.52,.56],blue:[.028,.18,.65]}[material];
   if(!rgb)throw Error('Unknown '+material);
   const kind={asphalt:'track',bath:'water',frost:'ice',snow:'snow'}[material]||material;
   const a=2*Math.asin(Number(rotation.split(' ')[1])),c=Math.cos(a),s=Math.sin(a);
   const lift=['stripe','gold','teal','blue'].includes(material)&&sy<.1?.022:0;
   // Large faces crossing the near plane lose depth precision on mobile GPUs.
   // Grid the top of large horizontal slabs, keeping road paint above them.
   if(sy<=1.1 && Math.max(sx,sz)>70){
     const base=name==='track_base'||name==='proving_pad';
     const terrain={quay:[.139,.146,.153],mesa:[.48,.293,.152],alpine:[.097,.153,.081],verde:[.125,.245,.064],sakura:[.108,.19,.096],marina:[.096,.105,.145]};
     const tint=base&&terrain[id]?terrain[id]:rgb;
     const surface=world.part(base?'floor':kind,tint);
     grid(surface,Math.ceil(sx/38),Math.ceil(sz/38),(u,v)=>[
        x+(u-.5)*sx*c+(v-.5)*sz*s,y+sy/2+lift-(base?.055:0),z+(v-.5)*sz*c-(u-.5)*sx*s
     ],[0,1,0]);
     continue;
   }
   obox(world.part(kind,rgb),[x,y+lift,z],[sx*c/2,0,-sx*s/2],[0,sy/2,0],[sz*s/2,0,sz*c/2]);
  }
  for(const g of world.groups.values())add(g.name,g.mat,g.origin,g.v,g.i,0);
  const track=fs.readFileSync(path.join(base,'resources/kestrel/routes/'+id+'.txt'),'utf8').trim().split(/\r?\n/).map(line=>line.split(' ').map(Number));
  fs.writeFileSync(out+id+'.json',JSON.stringify(track));
 }
 const blobs=[],header=[];
 for(const b of batches){
  const nv=b.v.length/9,ni=b.idx.length;
  const span=b.max.map((x,i)=>Math.max(.00001,x-b.min[i]));
  const lod=reduced(b,!landscape&&id!=='touring');
  const record=[...b.mat,nv,ni,...b.min,...span,lod.length];
  if(b.surfaces.length)record.push(b.surfaces);
  header.push(record);
  const indexStart=nv*12+b.uv.length;
  const data=Buffer.alloc(indexStart+(ni+lod.length)*2);
  data.set(b.uv,nv*12);
  for(let i=0;i<nv;i++)for(let j=0;j<3;j++){
    data.writeUInt16LE(Math.round((b.v[i*9+j]-b.min[j])/span[j]*65535),i*12+j*2);
    data.writeInt8(Math.max(-127,Math.min(127,Math.round(b.v[i*9+3+j]*127))),i*12+6+j);
    data[i*12+9+j]=b.v[i*9+6+j];
  }
  for(let i=0;i<ni;i++)data.writeUInt16LE(b.idx[i],indexStart+2*i);
  for(let i=0;i<lod.length;i++)data.writeUInt16LE(lod[i],indexStart+(ni+i)*2);
  blobs.push(data);
 }
 const h=Buffer.from(JSON.stringify(header)),prefix=Buffer.alloc(4);prefix.writeUInt32LE(h.length);
 console.log('triangles',header.reduce((a,h)=>a+h[8]/3,0),'->',header.reduce((a,h)=>a+(h[15]||h[8])/3,0));
 const file=gzipSync(Buffer.concat([prefix,h,...blobs]),{level:6});
 fs.writeFileSync(out+id+'.bin',file);
 if(landscape){
   if(Object.keys(audit).length!==Object.keys(source.groups).length)throw Error('Missing web group in '+id);
   report.venues[id]={source:source.sha256,export:createHash('sha256').update(file).digest('hex'),groups:audit};
 }
 console.log(id,batches.length,(file.length/1e6).toFixed(2)+' MB');
}
fs.writeFileSync(path.join(reports,'web-materials.json'),JSON.stringify(report,null,1)+'\n');

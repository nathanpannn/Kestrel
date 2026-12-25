// Convert Spartan KSM1 geometry into independently cullable WebGL 2 batches.
// Rebuild from the generated Windows meshes. Each batch has a local 16-bit
// position grid, signed normals, vertex colours and a 16-bit index buffer.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';
import {Pack,obox,grid} from '../game/proving_ground/art/geometry.mjs';
const out=fileURLToPath(new URL('../docs/assets/',import.meta.url));
const base=path.resolve(process.argv[2]??'build/SpartanEngine');
const byte=x=>Math.max(0,Math.min(255,Math.round(x)));
const models=['berlinetta','meridian','vela','forged','touring'];
const tracks=['mesa','harbour','alpine'];
for(const id of [...models,...tracks]){
 const landscape=tracks.includes(id), bins=new Map(),batches=[];
 const raw=fs.readFileSync(path.join(base,'resources/kestrel/meshes/'+id+'.ksm'));
 const make=(key,mat)=>{
    const b={mat,idx:[],v:[],map:new Map(),min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]};
    bins.set(key,b);batches.push(b);return b;
 };
 let group=0;
 function add(name,mat,origin,vertices,indices,range){
   group++;
   const [r,g,b,rough=.5,metal=0,emit=0,style=0]=mat;
   const color=[r,g,b].map(x=>byte(Math.sqrt(x)*255));
   const moving=!landscape && id!=='touring';
   const kind=moving?name:name==='track'?'road':name==='glass'?'glass':name==='water'?'water':name==='ice'?'ice':name==='snow'?'snow':emit>.03?'lamp':metal>.52?'steel':'scenery';
   const keyBase=kind+':';
   const far=landscape && (name.startsWith('ridge') && id==='alpine');
   const tiled=landscape && !far && kind!=='road' && kind!=='water';
   const info=[kind,moving?[...origin.slice(0,2),-origin[2]]:[0,0,0],moving?rough:0,moving?metal:0,moving?emit:0,moving?style:0,far?1:0];
   const tile=id==='alpine'?88:110;
   for(let i=0;i<indices.length;i+=3){
     const k=indices[i]*8;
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
           const t=(vertices[offset+axis]+(moving?0:origin[axis]))*(axis===2?-1:1);
           bucket.v.push(t);
           bucket.min[axis]=Math.min(bucket.min[axis],t);
           bucket.max[axis]=Math.max(bucket.max[axis],t);
         }
         bucket.v.push(vertices[offset+3],vertices[offset+4],-vertices[offset+5],...color);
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
   add(name,[...f.slice(3),flags],f.slice(0,3),verts,idx,range);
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
     const tint=name==='track_base'&&id==='mesa'?[.48,.293,.152]:rgb;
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
  header.push([...b.mat,nv,ni,...b.min,...span]);
  const data=Buffer.alloc(nv*12+ni*2);
  for(let i=0;i<nv;i++)for(let j=0;j<3;j++){
    data.writeUInt16LE(Math.round((b.v[i*9+j]-b.min[j])/span[j]*65535),i*12+j*2);
    data.writeInt8(Math.max(-127,Math.min(127,Math.round(b.v[i*9+3+j]*127))),i*12+6+j);
    data[i*12+9+j]=b.v[i*9+6+j];
  }
  for(let i=0;i<ni;i++)data.writeUInt16LE(b.idx[i],nv*12+2*i);
  blobs.push(data);
 }
 const h=Buffer.from(JSON.stringify(header)),prefix=Buffer.alloc(4);prefix.writeUInt32LE(h.length);
 const file=gzipSync(Buffer.concat([prefix,h,...blobs]),{level:6});
 fs.writeFileSync(out+id+'.bin',file);
 console.log(id,batches.length,(file.length/1e6).toFixed(2)+' MB');
}

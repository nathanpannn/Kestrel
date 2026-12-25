import * as T from './vendor/three.module.min.js';
import {FrameBudget,renderProfile} from './budget.js?v=1.2.0';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const scene=new T.Scene(),cam=new T.PerspectiveCamera(49,1,.245,3400);
const renderer=new T.WebGLRenderer({canvas:document.querySelector('#scene'),antialias:true,powerPreference:'high-performance',alpha:false});
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.outputColorSpace=T.SRGBColorSpace;
renderer.toneMappingExposure=1.12;
const ambient=new T.HemisphereLight(0xe1efff,0xb69d85,1.82);
const sun=new T.DirectionalLight(0xffe3b9,3.4);
sun.castShadow=true;
sun.shadow.mapSize.set(1536,1536);
Object.assign(sun.shadow.camera,{left:-27,right:27,bottom:-27,top:27,near:.6,far:190});
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.normalBias=.024;sun.shadow.bias=-.00019;
scene.add(sun,sun.target,ambient);
const skyMat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,
 uniforms:{direction:{value:V()},upper:{value:new T.Color()},horizon:{value:new T.Color()},day:{value:1}},
 vertexShader:`varying vec3 ray;
 void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 ray;
 uniform vec3 direction, upper,horizon;
 uniform float day;
 float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 float n(vec2 p){vec2 f=fract(p),u=f*f*(3.-2.*f);p=floor(p);
 return mix(mix(hash(p),hash(p+vec2(1,0)),u.x),mix(hash(p+vec2(0,1)),hash(p+1.),u.x),u.y);}
 void main(){
 vec3 d=normalize(ray);
 float solar=max(0.,dot(d,direction));
 vec3 glow=mix(vec3(.39,.51,.89),vec3(1.,.65,.36),day);
 vec3 c=mix(horizon,upper,pow(smoothstep(-.06,.8,d.y),.42));
 vec2 q=d.xz/max(.035,d.y+.1)*2.2;
 float f=n(q)*.53+n(q*2.08)*.26+n(q*4.23)*.14+n(q*8.4)*.07;
 c=mix(c,mix(vec3(.047,.054,.092),vec3(1.,.89,.84),day)*(.76+f*.48),smoothstep(.535,.78,f)*smoothstep(0.,.24,d.y)*.68);
 c+=glow*(.027+.973*day)*(pow(solar,10.)*.54+pow(solar,145.)*2.95+pow(solar,1200.)*4.8+smoothstep(.99979,.99991,solar)*12.);
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
const sky=new T.Mesh(new T.SphereGeometry(2300,36,24),skyMat);sky.renderOrder=1000;scene.add(sky);
const lighting={
 quay:[0x416ca7,0xffdfbc,0xffe2bd,0xcbcac8,.00195,3.13,1.71,-.68,.48,-.63],
 mesa:[0x517fc5,0xffdfba,0xffdbab,0xe2b594,.00155,3.65,1.74,.55,.62,-.87],
 alpine:[0x4674b2,0xffead3,0xffe0ae,0xc6cbd0,.00138,3.5,1.69,.58,.42,-.89],
 verde:[0x356ea5,0xffedcc,0xffe7c2,0xc9d0b4,.0016,3.66,1.82,-.52,.73,-.67],
 sakura:[0x6c81bf,0xffc4aa,0xffd2bb,0xe7bdc2,.0018,3.11,1.71,.84,.37,-.75],
 marina:[0x050d24,0x45325d,0xc3d2ff,0x403458,.0023,.83,.96,.4,.29,-.87],
 harbour:[0x514e99,0xffad99,0xffac81,0xd996aa,.00248,1.85,1.16,-.65,.184,-.9]};
const direction=V();
function light(id){
 const [top,horizon,warm,haze,density,power,fill,x,y,z]=lighting[id];
 direction.set(x,y,z).normalize();
 skyMat.uniforms.direction.value.copy(direction);
 skyMat.uniforms.day.value=id==='marina'?0:id==='harbour'?.47:1;
 skyMat.uniforms.upper.value.setHex(top);skyMat.uniforms.horizon.value.setHex(horizon);
 scene.fog=new T.FogExp2(haze,density);
 ambient.color.setHex(id==='marina'?0xbfcaff:id==='harbour'?0xcbc9ff:0xe5efff);
 ambient.groundColor.setHex(id==='mesa'?0xd59a6a:0x988992);
 ambient.intensity=fill;
 sun.color.setHex(warm);sun.intensity=power;
 renderer.toneMappingExposure=id==='marina'?1.54:id==='harbour'?1.33:1.12;
}
function noiseMaps(){
 const size=256,buf=new Uint8Array(size*size*4),normal=buf.slice();
 let seed=873451;const noise=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
 for(let i=0;i<buf.length;i+=4){
   const c=(noise()+noise()+noise())*44+124;
   buf.set([c,c,c,255],i);
   normal.set([94+noise()*68,94+noise()*68,247,255],i);
 }
 return [buf,normal].map(data=>{
   const tex=new T.DataTexture(data,size,size);
   tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;
   tex.minFilter=T.LinearMipMapLinearFilter;tex.magFilter=T.LinearFilter;tex.anisotropy=4;tex.needsUpdate=true;return tex;
 });
}
const [grain,normals]=noiseMaps();
// Filtered cutout mips keep fine twigs and blossoms stable in motion.
// The atlas is shared across all venues and loaded only when needed.
let foliage,loading;
async function canopyTexture(){
 const res=await fetch('./assets/foliage.bin?v=1.2.0');
 if(!res.ok)throw Error('Missing foliage');
 const data=await inflate(res);
 if(data.byteLength!==5592404)throw Error('Incomplete foliage atlas');
 let p=0;
 const tex=new T.DataTexture(new Uint8Array(data,0,4194304),1024,1024);
 for(let n=1024;n>=1;n/=2){
   tex.mipmaps.push({data:new Uint8Array(data,p,4*n*n),width:n,height:n});p+=4*n*n;
 }
 tex.colorSpace=T.SRGBColorSpace;tex.generateMipmaps=false;
 tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
 tex.needsUpdate=true;
 foliage=tex;
}
const materialCache=new Map();
function material(kind,rough,metal,emit,flags,moving){
 const key=[kind,rough,metal,emit,flags,moving].join();
 if(materialCache.has(key))return materialCache.get(key);
 const paint=flags&1,glass=kind.includes('glass')||kind==='windshield',wet=kind==='water'||kind==='ice';
 const road=kind==='road';
 // Keep image-based lighting on paint, glass, metals, wet surfaces and
 // asphalt. Matte distant geometry does not need per-pixel BRDF lookups.
 if(kind==='lamp'&&!moving){
   const bulb=new T.MeshBasicMaterial({vertexColors:true,color:new T.Color(2.51,2.38,2.27)});
   materialCache.set(key,bulb);return bulb;
 }
 if(kind==='canopy'){
   const leaves=new T.MeshLambertMaterial({vertexColors:true,map:foliage,alphaTest:.38,side:T.DoubleSide});
   // Back-lit foliage transmits some of the sky and direct sunlight.
   leaves.onBeforeCompile=s=>{
     s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',
       'totalEmissiveRadiance += diffuseColor.rgb * (gl_FrontFacing ? 0.12 : 0.27);');
   };
   materialCache.set(key,leaves);return leaves;
 }
 const matte=!moving&&['trees','brush','scenery','snow','floor'].includes(kind);
 const M=paint?T.MeshPhysicalMaterial:T.MeshStandardMaterial;
 const m=matte?new T.MeshLambertMaterial({vertexColors:true,color:new T.Color(1.13,1.13,1.13)}):
   new M({vertexColors:true,roughness:paint?.195:glass?.098:wet?.13:road?.79:moving?rough:kind==='steel'?.32:.875,
  metalness:paint?.38:glass?.57:wet?.39:kind==='steel'?.54:moving?metal:.025,
  envMapIntensity:paint?1.51:glass||wet?1.2:moving?.79:.13});
 if(matte)m.emissive.setRGB(.011,.012,.014);
 if(paint){m.clearcoat=1;m.clearcoatRoughness=.092}
 if(road||kind==='scenery'||kind==='floor'||kind==='rubber'||kind==='ice'){
   m.map=grain;if(!matte)m.roughnessMap=grain;
   if(road){m.normalMap=normals;m.normalScale.set(.51,.51)}
 }
 if(kind==='scenery'){
   m.onBeforeCompile=shader=>{
     shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
     float grain=texture2D(map,vMapUv*0.071).r;
     float rock=texture2D(map,vMapUv*vec2(.005,.022)).r;
     float band=sin(33.*vMapUv.y+1.9*grain+2.3*rock);
     float sandstone=smoothstep(.06,.21,vColor.r-vColor.b);
     diffuseColor.rgb*=mix(.88+.16*grain,.39+.57*grain+.33*rock+.041*band,sandstone);`);
   };
 }
 if(kind==='water'||kind==='ice'){m.normalMap=normals;m.normalScale.set(.065,.065)}
 if(kind==='lamp'||emit>.03){
   // Preserve each light's authored vertex colour through the emissive pass.
   m.emissive.setRGB(1,1,1);m.emissiveIntensity=kind==='lamp'?1.66:emit;
   m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','totalEmissiveRadiance *= vColor.rgb;')};
 }
 materialCache.set(key,m);return m;
}
async function inflate(res){
 let buf=await res.arrayBuffer();
 if(new Uint8Array(buf)[0]===31){
   const stream=new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
   buf=await new Response(stream).arrayBuffer();
 }
 return buf;
}
async function loadModel(id){
 const res=await fetch('./assets/'+id+'.bin?v=1.2.0');
 if(!res.ok)throw Error('Missing '+id);
 const buf=await inflate(res);
 const data=new DataView(buf),h=data.getUint32(0,true);
 const groups=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,h)));
 if(groups.some(g=>g[0]==='canopy')&&!foliage){
   try{await (loading??=canopyTexture())}catch(err){loading=null;throw err}
 }
 let p=4+h;
 const root=new T.Group(),moving=!lighting[id];
 let slice=performance.now();
 for(const [kind,pivot,rough,metal,emit,flags,far,nv,ni,x,y,z,w,v,d,lod=0] of groups){
   const pos=new Float32Array(nv*3),normal=new Int8Array(nv*3),color=new Uint8Array(nv*3),uv=new Float32Array(nv*2);
   const indices=new Uint16Array(ni+lod);
   for(let i=0;i<nv;i++,p+=12){
     const a=i*3;
     pos[a]=x+data.getUint16(p,true)*w/65535;
     pos[a+1]=y+data.getUint16(p+2,true)*v/65535;
     pos[a+2]=z+data.getUint16(p+4,true)*d/65535;
     for(let j=0;j<3;j++){
       normal[a+j]=data.getInt8(p+6+j);color[a+j]=Math.round(data.getUint8(p+9+j)**2/255);
     }
     uv[2*i]=(pos[a]+.32*pos[a+1])*.39;uv[2*i+1]=(pos[a+2]+.56*pos[a+1])*.39;
   }
   if(kind==='canopy')for(let i=0;i<2*nv;i++)uv[i]=data.getUint8(p++)/255;
   for(let i=0;i<ni+lod;i++,p+=2)indices[i]=data.getUint16(p,true);
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.BufferAttribute(pos,3));
   g.setAttribute('normal',new T.BufferAttribute(normal,3,true));
   g.setAttribute('color',new T.BufferAttribute(color,3,true));
   g.setAttribute('uv',new T.BufferAttribute(uv,2));
   g.setIndex(new T.BufferAttribute(indices,1));g.computeBoundingSphere();g.setDrawRange(0,ni);
   const mesh=new T.Mesh(g,material(kind,rough,metal,emit,flags,moving));
   mesh.name=kind;mesh.position.fromArray(pivot);
   const caster=!far&&['scenery','steel','glass','trees','canopy'].includes(kind);
   mesh.castShadow=moving||caster;
   mesh.receiveShadow=!far && kind!=='lamp';
   mesh.userData={far,kind,ni,lod,caster,paint:!!(flags&1)};
   mesh.updateMatrix();mesh.matrixAutoUpdate=false;
   root.add(mesh);
   if(performance.now()-slice>15){await new Promise(requestAnimationFrame);slice=performance.now()}
 }
 if(p!==buf.byteLength)throw Error('Incomplete mesh '+id);
 return root;
}
function radial(){
 const c=document.createElement('canvas');c.width=c.height=128;
 const ctx=c.getContext('2d'),gradient=ctx.createRadialGradient(64,64,1,64,64,64);
 gradient.addColorStop(0,'#fff');gradient.addColorStop(.3,'#ffffff92');gradient.addColorStop(1,'#ffffff00');
 ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);return new T.CanvasTexture(c)
}
const soft=radial();
function glow(x,y,z,color,scale){
 const m=new T.SpriteMaterial({map:soft,color,depthWrite:false,blending:T.AdditiveBlending,transparent:true,opacity:.49,toneMapped:false});
 const sprite=new T.Sprite(m);sprite.position.set(x,y,z);sprite.scale.set(scale,scale*.56,1);return sprite;
}
const contact=new T.Mesh(new T.PlaneGeometry(3.65,6.32),new T.MeshBasicMaterial({color:0x030407,map:soft,transparent:true,opacity:.94,depthWrite:false}));
contact.rotation.x=-Math.PI/2;contact.position.y=.06;
const car=new T.Group();scene.add(car);car.add(contact);
// Canvas markings keep the crash wall readable in one draw call. Create
// its resources only when the player first selects the Alpine impact test.
let crashWall;
function showCrashWall(active){
 if(active&&!crashWall){
   const sign=document.createElement('canvas');sign.width=960;sign.height=400;
   const ctx=sign.getContext('2d');
   ctx.fillStyle='#ffbf19';ctx.fillRect(0,0,960,400);
   ctx.fillStyle='#151a23';
   for(let x=-480;x<960;x+=164){
     ctx.beginPath();ctx.moveTo(x,400);ctx.lineTo(x+82,400);
     ctx.lineTo(x+382,0);ctx.lineTo(x+300,0);ctx.fill();
   }
   ctx.fillStyle='#242933';ctx.fillRect(0,70,960,260);
   ctx.fillStyle='#f7fafc';ctx.font='bold 64px Arial';ctx.textAlign='center';
   ctx.fillText('IMPACT',174,222);ctx.fillText('TEST',786,222);
   for(let i=5;i>0;i--){
     ctx.fillStyle=i%2?'#ff461c':'#ffffff';
     ctx.beginPath();ctx.arc(480,200,i*27,0,2*Math.PI);ctx.fill();
   }
   const texture=new T.CanvasTexture(sign);
   texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=2;
   const geometry=new T.BoxGeometry(4.8,2,.8),uv=geometry.getAttribute('uv');
   // Keep the lettering and target on the two broad faces.
   for(let i=0;i<16;i++)uv.setY(i,uv.getY(i)*.17);
   crashWall=new T.Mesh(geometry,new T.MeshStandardMaterial({map:texture,roughness:.76}));
   const angle=68/400;
   crashWall.position.set(400*(1-Math.cos(angle)),1.009,-400*Math.sin(angle));
   crashWall.rotation.y=-angle;crashWall.castShadow=crashWall.receiveShadow=true;
   crashWall.visible=false;scene.add(crashWall);
 }
 if(crashWall&&crashWall.visible!==active){
   crashWall.visible=active;renderer.shadowMap.needsUpdate=true;
 }
}
// Two tyre ribbons share one bounded vertex buffer, including on long
// sessions. Space samples by distance so 30 and 60 Hz leave equal tracks.
const markCount=144,markPositions=new T.BufferAttribute(new Float32Array(markCount*24),3).setUsage(T.DynamicDrawUsage);
const marksGeometry=new T.BufferGeometry(),markIndices=[];
for(let n=0;n<markCount*8;n+=4)markIndices.push(n,n+1,n+2,n+1,n+3,n+2);
marksGeometry.setAttribute('position',markPositions);
marksGeometry.setIndex(markIndices);
const marks=new T.Mesh(marksGeometry,new T.MeshBasicMaterial({
 color:0x0c1017,opacity:.36,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true
}));
marks.visible=false;marks.frustumCulled=false;scene.add(marks);
let markCursor=0,markLength=0,markPrev=false,markX=0,markZ=0,markCos=0,markSin=0;
function tyreMarks(s,reset){
 if(reset||!profile.effects||garage){
   markCursor=markLength=0;markPrev=marks.visible=false;
 }
 if(!s.drifting||s.ice||!profile.effects||garage){markPrev=false;return}
 const sn=Math.sin(s.yaw),cs=Math.cos(s.yaw);
 const x=s.x-1.325*sn,z=-s.z+1.325*cs;
 const d2=(x-markX)**2+(z-markZ)**2;
 if(markPrev&&d2<.35)return;
 if(markPrev&&d2<100){
   let i=markCursor*8;
   for(let tyre=0;tyre<2;tyre++){
     const left=tyre?.68:-.9,right=left+.22;
     markPositions.setXYZ(i++,markX+left*markCos,.025,markZ+left*markSin);
     markPositions.setXYZ(i++,markX+right*markCos,.025,markZ+right*markSin);
     markPositions.setXYZ(i++,x+left*cs,.025,z+left*sn);
     markPositions.setXYZ(i++,x+right*cs,.025,z+right*sn);
   }
   markPositions.addUpdateRange(markCursor*24,24);markPositions.needsUpdate=true;
   markCursor=(markCursor+1)%markCount;markLength=Math.min(markLength+1,markCount);
   marksGeometry.setDrawRange(0,markLength*12);marks.visible=true;
 }
 markX=x;markZ=z;markCos=cs;markSin=sn;markPrev=true;
}
const tail=[-1,1].map(sign=>glow(.581*sign,.65,2.22,0xff1b06,1.33));
car.add(...tail);
const flares=new T.Group();scene.add(flares);
// The native start gantries use world-space text. Rasterise their lettering
// once per circuit so the mobile renderer needs just one additional draw.
const plate=new T.Mesh(new T.PlaneGeometry(15.7,1.76),new T.MeshBasicMaterial({transparent:true,depthWrite:false}));
plate.position.set(0,6.31,-5.67);scene.add(plate);
function gantry(){
 plate.visible=true;
 const c=document.createElement('canvas');c.width=1536;c.height=176;
 const g=c.getContext('2d');g.textAlign='center';g.textBaseline='middle';
 g.fillStyle='#f8faff';g.font='bold 100px Inter, Arial, sans-serif';
 g.fillText(stage.name.toUpperCase().split('').join(' '),768,94);
 for(const side of [-1,1])for(let i=0;i<3;i++){
   const x=768+side*(525+i*64);
   g.fillStyle=i?'#fff':({mesa:'#ff672d',alpine:'#ff5522',verde:'#22d688',sakura:'#ff5295'})[stage.id]||'#00efff';
   g.beginPath();g.moveTo(x-40,137);g.lineTo(x-5,39);g.lineTo(x+40,39);g.lineTo(x+5,137);g.fill();
 }
 plate.material.map?.dispose();plate.material.map=new T.CanvasTexture(c);
 plate.material.map.colorSpace=T.SRGBColorSpace;plate.material.needsUpdate=true;
}
const sunHalo=glow(0,0,0,0xffc890,115);
sunHalo.material.opacity=.49;scene.add(sunHalo);
let world,body,wheels,stage,traffic,quality=0,garage=true,aspect=1,view=0,spin=0;
const paints=[0,0x1860ed,0xffc32a,0xeff4fa,0x129463],finishes=[0,0x23262d,0xc68f55];
let paint=0,finish=0;
function tint(m,color){
 const stock=!color;
 if(m.vertexColors!==stock){m.vertexColors=stock;m.needsUpdate=true}
 m.color.setHex(color||0xffffff);
}
export function customize(paintIndex=0,rimIndex=0){
 paint=paints[paintIndex]||0;finish=finishes[rimIndex]||0;
 applyFinish();
}
function applyFinish(){
 if(!body)return;
 for(const m of body.children)if(m.userData.paint)tint(m.material,paint);
 // The four instances share the turbine material, separate from the tyre
 // rubber, brake discs and the vehicle's polished metal trim.
 for(const m of wheels[0].children[0].children)if(m.name==='turbine')tint(m.material,finish);
}
// Reuse just the exterior shell, glazing and tyre geometry. No extra
// physics body, interiors, environment probe or shadow passes for the ghost.
const ghost=new T.Group(),ghostWheels=[];
const ghostMaterial=new T.MeshLambertMaterial({
 color:0x7ceeff,emissive:0x136a80,transparent:true,opacity:.36,depthWrite:false
});
ghost.visible=false;scene.add(ghost);
function prepareGhost(){
 ghost.clear();ghostWheels.length=0;ghost.visible=false;
 for(const m of body.children){
   if(!m.userData.paint&&m.name!=='windshield'&&m.name!=='privacy glass')continue;
   const part=new T.Mesh(m.geometry,ghostMaterial);
   part.position.copy(m.position);part.position.y+=body.position.y;
   ghost.add(part);
 }
 for(const hub of wheels){
   const tread=hub.getObjectByName('tread');
   if(!tread)continue;
   const tyre=new T.Mesh(tread.geometry,ghostMaterial);
   tyre.position.copy(hub.position);ghost.add(tyre);ghostWheels.push(tyre);
 }
}
function showGhost(g){
 ghost.visible=false;
 if(garage||!g)return;
 const d2=(g.x-car.position.x)**2+(g.z+car.position.z)**2;
 if(d2<1||d2>180**2)return;
 ghostMaterial.opacity=.4*Math.min(1,(d2-1)/10,(180**2-d2)/8000);
 ghost.visible=true;ghost.position.set(g.x,0,-g.z);ghost.rotation.y=-g.yaw;
 for(const tyre of ghostWheels)if(tyre.position.z<0)tyre.rotation.y=-(g.steer||0);
}
const models=new Map();
async function cached(id){
 if(!models.has(id))models.set(id,loadModel(id));return models.get(id);
}
const reflection=new T.WebGLCubeRenderTarget(128,{type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
const probe=new T.CubeCamera(.4,3300,reflection);
function capture(){
 car.visible=false;sky.position.set(0,1.3,0);probe.position.copy(sky.position);
 scene.environment=null;
 renderer.shadowMap.autoUpdate=false;
 renderer.shadowMap.needsUpdate=false;
 probe.update(renderer,scene);renderer.shadowMap.autoUpdate=true;
 scene.environment=reflection.texture;
 car.visible=true;
}
function paintLights(id){
 for(const f of flares.children)f.material.dispose();
 flares.clear();
 if(id==='harbour'||id==='marina')for(let i=0;i<6;i++){
   const [x,z]=stage.path[i*(id==='marina'?7:9)];
   for(const side of [-1,1])flares.add(glow(x+side*7.63,7.6,-z,0xffd1ad,2.83));
 }
}
let sequence=0;
export async function select(track,model){
 const token=++sequence;
 const changed=stage?.id!==track.id;
 const [chassis,wheel,course,rivals]=await Promise.all([cached(model),cached('forged'),changed?loadModel(track.id):world,track.id==='alpine'?cached('touring'):null]);
 if(token!==sequence){if(changed)course.children.forEach(m=>m.geometry.dispose());return false}
 if(body)car.remove(body);
 body=chassis;body.position.y=.634;car.add(body);
 if(!wheels){
   wheels=[];
   for(const side of [-1,1])for(const z of [-1.325,1.325]){
    const hub=new T.Group(),rim=wheel.clone();
    hub.position.set(side*.79,.333,z);if(side>0)rim.rotation.y=Math.PI;
    hub.add(rim);wheels.push(hub);car.add(hub);
   }
 }
 if(changed){
   if(world){scene.remove(world);world.children.forEach(m=>m.geometry.dispose())}
   if(traffic)scene.remove(traffic);
   budget=new FrameBudget();stage=track;world=course;scene.add(world);
   world.updateMatrixWorld(true);world.matrixWorldAutoUpdate=false;
   for(const mesh of world.children)mesh.matrixWorldAutoUpdate=false;
   light(stage.id);paintLights(stage.id);gantry();
   if(rivals){
     traffic=new T.Group();
     for(let i=0;i<4;i++){const r=rivals.clone();r.visible=false;traffic.add(r)}
     scene.add(traffic);
   }else traffic=null;
   sun.position.copy(direction).multiplyScalar(90);sun.target.position.set(0,0,0);
   marks.visible=ghost.visible=false;showCrashWall(false);
   resize();cull(0,0);capture();
 }
 applyFinish();
 prepareGhost();
 return true;
}

let cameraYaw=0,cameraSlip=0,elapsed=0;
let budget=new FrameBudget(),shadowAge=Infinity,thermal=-1,profile;
const aim=V(),delta=V(),right=V();
function detail(mesh,low){
 const {ni,lod}=mesh.userData;
 if(!lod)return;
 mesh.geometry.setDrawRange(low?ni:0,low?lod:ni);
}
const interior=new Set(['gauge marks','red zone','tach needle','speed needle','handwheel']);
const shadowParts=new Set(['Rosso vulcano','privacy glass','windshield','shadow','aerofoil','tread','panel0','panel1','panel2','panel3']);
function vehicleDetail(){
 const low=!profile.high&&(!garage||profile.load>=3);
 for(const group of [body,...wheels.map(hub=>hub.children[0])]){
   for(const m of group.children){
     m.visible=!low||!interior.has(m.name);
     m.castShadow=!low||m.userData.paint||shadowParts.has(m.name);
     detail(m,low);
   }
 }
}
function cull(x,z){
 const {high,load,shadowExtent}=profile;
 const range=high?465:[305,285,255,230,202,175][load];
 const treeRange=high?range:Math.min(245-load*17,range);
 const brushRange=high?range:123-load*12;
 for(const mesh of world.children){
   const {center:c,radius:r}=mesh.geometry.boundingSphere;
   const d2=(c.x-x)**2+(c.z+z)**2;
   const {far,kind,caster,lod}=mesh.userData;
   const limit=(kind==='trees'||kind==='canopy')?treeRange:kind==='brush'?brushRange:range;
   const skyline=(stage.id==='marina'||stage.id==='harbour'||stage.id==='quay')&&c.y+r>49;
   mesh.visible=!!far||d2<((skyline?Math.max(limit,540-load*42):limit)+r)**2;
   if(!mesh.visible)continue;
   mesh.castShadow=caster&&d2<(shadowExtent*1.56+r)**2;
   if(lod)detail(mesh,!high&&(far||d2>(r+70-load*8)**2));
 }
}
function resize(){
 const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight);
 aspect=w/h;
 // Scale only the WebGL surface. The instruments and controls stay at
 // native device resolution, and the projection never changes with load.
 profile=renderProfile(quality,garage?0:budget.level,thermal);
 const {pixels,scale,high,shadowExtent:extent,shadowSize:size}=profile;
 const base=Math.min(devicePixelRatio,high?3:2,Math.sqrt(pixels/(w*h)));
 const ratio=Math.max(Math.min(base,Math.sqrt(275000/(w*h))),base*scale);
 const width=Math.round(w*ratio),height=Math.round(h*ratio);
 if(renderer.domElement.width!==width||renderer.domElement.height!==height)
   renderer.setSize(width,height,false);
 cam.aspect=aspect;cam.updateProjectionMatrix();
 Object.assign(sun.shadow.camera,{left:-extent,right:extent,bottom:-extent,top:extent});
 sun.shadow.camera.updateProjectionMatrix();
 if(sun.shadow.mapSize.x!==size){
   sun.shadow.mapSize.set(size,size);
   sun.shadow.map?.dispose();sun.shadow.map=null;
 }
 flares.visible=profile.effects;
 if(body)vehicleDetail();
 renderer.shadowMap.needsUpdate=true;
}
addEventListener('resize',()=>{budget.clearWindow();resize()});resize();
export function setQuality(index){
 quality=index;budget=new FrameBudget();resize();
}
export function setThermal(level){
 const next=Number.isInteger(level)&&level>=0&&level<=6?level:-1;
 if(thermal===next)return;
 thermal=next;budget.clearWindow();resize();
}
export function draw(s,dt,inGarage,camIndex){
 if(!world)return;
 const reset=garage!==inGarage||s.cut;
 const cut=reset||camIndex!==view;
 const change=garage!==inGarage;
 garage=inGarage;view=camIndex;s.cut=false;
 if(cut)budget.clearWindow();
 // Normalize the 30 Hz saver cadence to the governor's 60 Hz target.
 if(change||(!garage&&!cut&&budget.sample(profile.saver?dt*.5:dt)))resize();
 else if(cut)vehicleDetail();
 elapsed+=dt;shadowAge+=dt;
 const {yaw,speed,steer}=s;
 car.position.set(s.x,0,-s.z);
 car.rotation.y=-yaw;
 body.rotation.z=-s.roll*.038;
 body.rotation.x=-s.pitch*.026;
 spin=(spin-speed*dt/.333)%(2*Math.PI);
 for(const hub of wheels){
   hub.rotation.y=hub.position.z<0?-steer:0;
   hub.children[0].rotation.x=spin;
 }
 for(const l of tail){l.visible=profile.effects||s.braking;l.material.opacity=s.braking?.93:.17}
 tyreMarks(s,reset);showGhost(s.ghost);
 showCrashWall(!garage&&stage.id==='alpine'&&!!s.crashTest);
 if(traffic)traffic.children.forEach((obj,i)=>{
   const t=s.rivals[i];obj.visible=!!t;
   if(t){obj.position.set(t.x,.625,-t.z);obj.rotation.y=-t.yaw}
 });
 const portrait=aspect<1;
 if(garage){
   const a=2.26+.22*Math.sin(elapsed*.32);
   const hFov=portrait?44:54;
   cam.fov=T.MathUtils.radToDeg(2*Math.atan(Math.tan(T.MathUtils.degToRad(hFov/2))/aspect));
   const dist=(portrait?6.0:Math.max(8.7,aspect*4.18))/(2*Math.tan(T.MathUtils.degToRad(hFov/2)));
   delta.set(Math.sin(a),0,Math.cos(a));right.set(delta.z,0,-delta.x);
   aim.copy(car.position).addScaledVector(right,portrait?0:-dist*.154);
   aim.y=portrait?.59:.29;
   cam.position.copy(aim).addScaledVector(delta,dist);cam.position.y=dist*.143+.53;
   cam.lookAt(aim);
   cameraYaw=yaw;
 }else{
   // Follow the direction of travel through a slide, keeping the exit
   // visible and leaving the driver room to see the rear rotate. Unwrap
   // the angle across the +/-pi boundary, including replay samples.
   const slip=T.MathUtils.clamp((s.slip||0)*Math.PI/180,-.72,.72);
   cameraSlip=cut?slip:cameraSlip+(slip-cameraSlip)*(1-Math.exp(-dt*7));
   const target=yaw-.76*cameraSlip,turn=target-cameraYaw;
   cameraYaw=cut?target:cameraYaw+Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*8.7));
   const angle=view===2?yaw:cameraYaw;
   const expansion=Math.min(1,Math.abs(speed)/46);
   const slide=Math.abs(cameraSlip);
   const distance=view===2?-1.18:(view===1?9.6:7.13)+slide*1.4;
   const height=view===2?1.25:(view===1?4.05:2.46)+slide*.72;
   const adjust=portrait&&view!==2?Math.max(1,.545/aspect):1;
   cam.fov=(portrait?68:view===2?64:51)+expansion*8;
   delta.set(Math.sin(angle),0,-Math.cos(angle));
   cam.position.copy(car.position).addScaledVector(delta,-distance*adjust);
   cam.position.y=height*adjust;
   aim.copy(car.position).addScaledVector(delta,(view===2?18:4.7)*adjust);
   aim.y=view===2?.75:portrait?1.08:.34;
   cam.lookAt(aim);
 }
 cam.updateProjectionMatrix();
 cull(s.x,s.z);
 sky.position.copy(cam.position);
 sunHalo.visible=profile.effects&&stage.id!=='marina';
 sunHalo.position.copy(direction).multiplyScalar(990).add(cam.position);
 sun.position.copy(direction).multiplyScalar(90).add(car.position);
 sun.target.position.copy(car.position);
 renderer.shadowMap.autoUpdate=false;
 // Garage camera movement never changes a shadow. Avoid refreshing a
 // stationary light map while retaining contact shadows at driving speed.
 const rate=profile.load>=2&&Math.abs(speed)<10?Math.min(30,profile.shadowRate):profile.shadowRate;
 if(cut||(!garage&&shadowAge>=1/rate-.001&&(Math.abs(speed)>.01||traffic||Math.abs(steer)>.005||Math.abs(s.roll)>.005||Math.abs(s.pitch)>.005))){
   renderer.shadowMap.needsUpdate=true;
 }
 if(renderer.shadowMap.needsUpdate)shadowAge=0;
 renderer.render(scene,cam);
}

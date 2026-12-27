import * as T from './vendor/three.module.min.js';
import {FrameBudget,GpuTimer,renderProfile,ThermalBudget} from './budget.js?v=1.10.0';
import {waters,fitGantry,titleWidth,shadeWater,shadeLand,rippleSlopes,surfaceBuffer} from './landscape.js?v=1.10.0';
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
// Upper sky, horizon, key, fog, extinction, sun and fill, direction,
// sky and ground bounce, exposure. Values are calibrated against the studio.
const lighting={
 cape:[0x207cba,0xffefd7,0xffefcb,0x9bd4df,.00147,3.35,1.92,-.58,.75,-.42,0xe0f3ff,0xd0bf94,1.04],
 ember:[0x5c78a0,0xffcb91,0xffc183,0xd5a586,.00179,3.28,1.88,.76,.39,-.72,0xfff2de,0xb18063,1.084],
 quay:[0x5276a7,0xffdebd,0xffe5c3,0xd0ccbc,.0023,3.12,1.82,-.68,.48,-.63,0xe6efff,0xb29e8e,1.065],
 mesa:[0x537fc5,0xffdfba,0xffdfb1,0xe5b896,.00192,3.43,1.88,.55,.62,-.87,0xeaf4ff,0xd5a688,1.035],
 alpine:[0x366caa,0xffead3,0xffe2b4,0xb4cde0,.00186,3.41,1.88,.58,.42,-.89,0xe4f0ff,0xada7a4,1.067],
 verde:[0x3469a0,0xffedcc,0xffebc7,0xc0d2bb,.00205,3.36,1.84,-.52,.73,-.67,0xe0efff,0x96ac84,1.04],
 sakura:[0x687fb5,0xffc4aa,0xffd8c4,0xe2c3c6,.00212,3.01,1.91,.84,.37,-.75,0xf2eeff,0xb49c99,1.075],
 marina:[0x050e25,0x2c3553,0xc3d2ff,0x323856,.00276,.96,1.19,.4,.4,-.87,0xb3cdff,0x8b87ac,1.27],
 harbour:[0x484b89,0xffb39a,0xffb27c,0xd699a6,.00261,1.91,1.46,-.65,.225,-.9,0xdad8ff,0xc79588,1.175]};
const direction=V();
function light(id){
 const [top,horizon,warm,haze,density,power,fill,x,y,z,bounce,ground,exposure]=lighting[id];
 direction.set(x,y,z).normalize();
 skyMat.uniforms.direction.value.copy(direction);
 skyMat.uniforms.day.value=id==='marina'?0:id==='harbour'?.47:1;
 skyMat.uniforms.upper.value.setHex(top);skyMat.uniforms.horizon.value.setHex(horizon);
 scene.fog=new T.FogExp2(haze,density);
 ambient.color.setHex(bounce);ambient.groundColor.setHex(ground);ambient.intensity=fill;
 sun.color.setHex(warm);sun.intensity=power;
 renderer.toneMappingExposure=exposure;
}
// Sparse art-directed bounce probes. Interpolate the local sky opening and
// reflected light colour around the lap, keeping the costly cubemap static.
const bounceZones={
 cape:[[1.09,0x9bdfed],[.93,0xffeacc],[.84,0xffc798],[1.05,0x9cd5df]],
 ember:[[.74,0xce8959],[.94,0xf2a54e],[.78,0xa87d5d],[1,0xffbc71]],
 alpine:[[.93,0xb6cae1],[1.06,0xeffaff],[.92,0xbce2ff],[.77,0x8eaba4]],
 mesa:[[.91,0xfec7a1],[.78,0xffb283],[1.08,0xffefcb],[.86,0xffbe91]],
 harbour:[[.81,0xffaa81],[1.18,0xffdad2],[.87,0xffc38a],[1.12,0xb8ddff]],
 verde:[[1,0xefe7d6],[.73,0x8eaa75],[.91,0xc7dda1],[.8,0x9ab16e]],
 sakura:[[.93,0xffdbd5],[1.05,0xffe3d6],[.8,0xc69aab],[.88,0xb3be82]],
 marina:[[1.11,0xe7d8ff],[.7,0xa3b7ef],[1.05,0xffbf95],[.85,0xdda5dc]],
 quay:[[.84,0xf4b98d],[.75,0xd4aaa1],[1.05,0xffe4bd],[.81,0xe7cda0]]};
const bounceTint=new T.Color(),skyTint=new T.Color();
function localLight(s){
 const id=stage.id,profile=lighting[id],zones=bounceZones[id];
 const d=s.distance||0,pos=Math.max(0,d/(stage.length||1))*zones.length;
 const a=zones[Math.floor(pos)%zones.length],b=zones[(Math.floor(pos)+1)%zones.length];
 const t=T.MathUtils.smootherstep(pos%1,0,1);
 const mix=T.MathUtils.lerp(a[0],b[0],t);
 const pool=id==='marina'?.11*(.5+.5*Math.cos(d*.2)):0;
 ambient.intensity=profile[6]*(.77+.23*mix+pool);
 ambient.groundColor.setHex(profile[11]).lerp(bounceTint.setHex(a[1]).lerp(skyTint.setHex(b[1]),t),.24);
 scene.environmentIntensity=.46+.47*mix+pool;
}
function noiseMaps(){
 const size=256,buf=new Uint8Array(size*size*4),normal=buf.slice();
 let seed=873451;const noise=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
 for(let i=0;i<buf.length;i+=4){
   const c=(noise()+noise()+noise())*42+135;
   buf.set([c,c,c,255],i);
   normal.set([97+noise()*62,97+noise()*62,248,255],i);
 }
 return [buf,normal].map(data=>{
   const tex=new T.DataTexture(data,size,size);
   tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;
   tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.anisotropy=4;tex.needsUpdate=true;return tex;
 });
}
const [grain,normals]=noiseMaps();
// Filtered cutout mips keep fine twigs and blossoms stable in motion.
// The atlas is shared across all venues and loaded only when needed.
let foliage,loading;
async function canopyTexture(){
 const res=await fetch('./assets/foliage.bin?v=1.10.0');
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
let decals,decalLoad;
async function markings(){
 const res=await fetch('./assets/decals.bin?v=1.10.0');
 if(!res.ok)throw Error('Missing decal atlas');
 const rgba=new Uint8Array(await inflate(res));
 if(rgba.length!==4194304)throw Error('Incomplete decal atlas');
 const tex=new T.DataTexture(rgba,1024,1024);
 tex.colorSpace=T.SRGBColorSpace;tex.generateMipmaps=true;
 tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
 tex.anisotropy=4;tex.needsUpdate=true;decals=tex;
}
// All normal and roughness variation reuses two 256px mipmapped fields.
// Large changes in aggregate are independent of the close-range grain.
const roadFinish=`
 #include <map_fragment>
 vec2 p=vMapUv;
 float patchiness=texture2D(map,p*vec2(.034,.012)).g-.78;
 float streak=texture2D(map,p*vec2(.19,.024)).r-.78;
 float joined=smoothstep(.465,.495,abs(fract(p.y*.141+p.x*.034)-.5));
 diffuseColor.rgb*=vec3(1.136+patchiness*.44+streak*.21-joined*.031);
`;
const rain={value:0},film={value:0};
// The road and its roughness share one UV and grain texture. Sample once.
// Only Port Azure carries a crown-to-gutter coordinate. Pools widen near
// the edges, where the existing environment probe catches the evening sky.
function shadeRoad(shader,port){
 shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',roadFinish)
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=roughness*sampledDiffuseColor.g;');
 if(!port)return;
 shader.uniforms.uFilm=film;
 shader.vertexShader='attribute float roadAcross; varying float vAcross;\n'+shader.vertexShader
   .replace('#include <uv_vertex>','#include <uv_vertex>\n vAcross=roadAcross;');
 shader.fragmentShader='uniform float uFilm; varying float vAcross;\n'+shader.fragmentShader
   .replace('#include <metalnessmap_fragment>',`
     #include <metalnessmap_fragment>
     float pool=0.;
     if(uFilm>0.){
       float gutter=smoothstep(.07,.83,abs(2.*vAcross-1.));
       float drainage=texture2D(map,p*vec2(.0019,.0026)).r-.78;
       // The open lane dries before low pockets at the edge.
       float puddle=gutter*smoothstep(-.112,.071,drainage+.27*patchiness);
       pool=.11*uFilm*uFilm+.82*puddle*smoothstep(.0,.62,uFilm);
       diffuseColor.rgb*=1.-.32*pool;
       float flooded=smoothstep(.24,.77,pool);
       float aggregate=roughnessFactor*(1.-.28*uFilm*uFilm);
       roughnessFactor=mix(aggregate,.145,flooded);
     }
   `).replace('#include <lights_fragment_maps>',`
     #include <lights_fragment_maps>
     radiance*=1.+pool*(1.7+3.1*smoothstep(.24,.77,pool));
   `);
}
const masonry=`
 #include <map_fragment>
 vec2 p=vMapUv*vec2(5.3,11.9);
 p.x+=.5*mod(floor(p.y),2.);
 vec2 seam=abs(fract(p)-.5);
 float gap=smoothstep(.38,.49,max(seam.x,seam.y));
 float detail=1.-smoothstep(.18,.63,max(fwidth(p).x,fwidth(p).y));
 float oxide=texture2D(map,(floor(p)+.5)*.017).r;
 diffuseColor.rgb*=mix(1.,.59+.53*oxide,detail);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.283,.224),.46*gap*detail);
`;
const windTime={value:0},windStrength={value:1},crownWind={value:0};
function flagWind(shader){
 shader.uniforms.uTime=windTime;shader.uniforms.uWind=windStrength;
 shader.vertexShader='uniform float uTime,uWind;\n'+shader.vertexShader.replace('#include <begin_vertex>',
 `#include <begin_vertex>
   float heightMask=smoothstep(.4,5.0,position.y);
   float wave=sin(position.x*.72+position.z*.53+position.y*.86+uTime*3.7);
   transformed.x+=wave*heightMask*uWind*.077;
   transformed.z+=wave*heightMask*uWind*.088;`);
}
// Atlas cells span half a texture. Anchor the root of every bough even
// on hills. Nearby crowns share a gust and have distinct tip movement.
let crownDepth;
function branchWind(shader){
 shader.uniforms.uTime=windTime;shader.uniforms.uWind=crownWind;
 shader.vertexShader='uniform float uTime,uWind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   if(uWind>0.){
     float tip=smoothstep(.03,.94,fract(uv.y*2.));
     float gust=sin(dot(position.xz,vec2(.061,.037))+uTime*1.16);
     float flutter=sin(dot(position,vec3(.34,.67,.28))+uTime*2.31);
     transformed.xz+=tip*uWind*vec2(.059*gust+.017*flutter,.025*gust-.011*flutter);
   }`);
}
// Lane stripes, flags and decal sheets share one batch across the venue.
// Hide the far part before its supporting terrain is culled.
const corridorExtent={value:260};
function softenDistance(shader){
 shader.uniforms.uRoadRange=corridorExtent;
 shader.fragmentShader='uniform float uRoadRange;\n'+shader.fragmentShader.replace('#include <fog_fragment>',`
  #include <fog_fragment>
  #ifdef USE_FOG
   if(vFogDepth>uRoadRange-22.){
     float fade=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
     if(vFogDepth>uRoadRange-22.*fade)discard;
   }
  #endif
 `);
}
const terrainKinds=new Set(['scenery','floor','trees','concrete','steel']);
const landDetail={value:1};
const waterUniforms={
 uShoal:{value:new T.Color()},uDeep:{value:new T.Color()},uSea:{value:new T.Vector4()},
 uRain:rain,uWindField:{value:new T.Vector4()},
 uWaterDetail:{value:0},uWaterClock:{value:0},uRipple:{value:null},
 uSun:{value:new T.Color()},uKey:{value:direction},
 uHorizon:skyMat.uniforms.horizon,uSky:skyMat.uniforms.upper
};
function coast(id){
 const bay=waters[id];
 if(!bay)return;
 if(!waterUniforms.uRipple.value){
   const tex=new T.DataTexture(rippleSlopes(128),128,128);
   tex.wrapS=tex.wrapT=T.RepeatWrapping;
   tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
   tex.generateMipmaps=true;tex.needsUpdate=true;
   waterUniforms.uRipple.value=tex;
 }
 waterUniforms.uSea.value.fromArray(bay.sea);
 waterUniforms.uWindField.value.fromArray(bay.wind);
 waterUniforms.uShoal.value.fromArray(bay.shallow);
 waterUniforms.uDeep.value.fromArray(bay.deep);
 waterUniforms.uSun.value.copy(sun.color).multiplyScalar(sun.intensity*.7);
}
const materialCache=new Map();
function material(kind,rough,metal,emit,flags,moving){
 const key=[kind,rough,metal,emit,flags,moving].join();
 if(materialCache.has(key))return materialCache.get(key);
 const paint=flags&1,glass=kind.includes('glass')||kind==='windshield',ice=kind==='ice',water=kind==='water';
 const road=kind==='road',rubber=kind==='rubber';
 if(water&&!moving){
   const surface=new T.MeshLambertMaterial({vertexColors:true});
   surface.onBeforeCompile=s=>shadeWater(s,waterUniforms);
   materialCache.set(key,surface);return surface;
 }
 if(kind==='lamp'&&!moving){
   const bulb=new T.MeshBasicMaterial({vertexColors:true,color:new T.Color(1.48,1.46,1.41)});
   bulb.onBeforeCompile=softenDistance;
   materialCache.set(key,bulb);return bulb;
 }
 if(kind==='decals'||kind==='livery'){
   const m=new T.MeshLambertMaterial({vertexColors:true,map:decals,alphaTest:.42,
    alphaToCoverage:true,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
   if(kind==='decals')m.onBeforeCompile=s=>{
     softenDistance(s);
     // Wear is confined to the first three atlas cells. Keep braking
     // boards, drain grates, grid IDs and livery sharp at every distance.
     s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
       #include <map_fragment>
       #ifdef USE_FOG
         if(vMapUv.y<0.25 && vMapUv.x<0.75)
           diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.084,.094,.105),.66*smoothstep(14.,55.,vFogDepth));
       #endif
     `);
   };
   materialCache.set(key,m);return m;
 }
 if(kind==='canopy'){
   const leaves=new T.MeshLambertMaterial({vertexColors:true,map:foliage,alphaTest:.38,alphaToCoverage:true,side:T.DoubleSide});
   const animated=!!(flags&128);
   leaves.customProgramCacheKey=()=>animated?'crown':'still';
   if(animated&&!crownDepth){
     crownDepth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:foliage,alphaTest:.38,side:T.DoubleSide});
     crownDepth.onBeforeCompile=branchWind;
   }
   leaves.onBeforeCompile=s=>{
     if(animated)branchWind(s);
     s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',
       'totalEmissiveRadiance += diffuseColor.rgb * (gl_FrontFacing ? 0.104 : 0.22);');
   };
   materialCache.set(key,leaves);return leaves;
 }
 const matte=!moving&&['trees','brush','scenery','snow','floor','flags','skywheel','shoulder','concrete','brick','lane','kerb'].includes(kind);
 const M=paint?T.MeshPhysicalMaterial:T.MeshStandardMaterial;
 const m=matte?new T.MeshLambertMaterial({vertexColors:true,color:new T.Color(1.085,1.085,1.085)}):
   new M({vertexColors:true,roughness:paint?.225:glass?.135:ice?.355:road?.877:rubber?.75:moving?rough:kind==='steel'?.39:.875,
   metalness:paint?.34:glass?.48:ice?.05:moving?metal:kind==='steel'?.53:.01,
   envMapIntensity:paint?1.22:glass?1.04:ice?.57:moving?.93:.13});
 if(matte)m.emissive.setRGB(.007,.009,.012);
 if(kind==='flags'){m.side=T.DoubleSide;m.onBeforeCompile=s=>{flagWind(s);softenDistance(s)}}
 if(kind==='lane'||kind==='kerb')m.onBeforeCompile=softenDistance;
 if(paint){m.clearcoat=.96;m.clearcoatRoughness=.126}
 if(moving&&glass){
   m.transparent=true;m.opacity=kind==='windshield'?.70:.824;m.depthWrite=false;
 }
 if(kind==='tread'){
   m.roughness=.64;m.color.setScalar(1.17);
   m.emissive.setRGB(.004,.005,.007);
 }
 if(road||rubber||ice||['scenery','floor','shoulder','brick','concrete'].includes(kind)){
   m.map=grain;
   if(!matte&&!road)m.roughnessMap=grain;
 }
 if(road){
   m.normalMap=normals;m.normalScale.set(.205,.205);
   m.onBeforeCompile=flags&32?s=>shadeRoad(s,true):s=>shadeRoad(s,false);
 }
 if(rubber){m.color.setScalar(1.14);m.polygonOffset=true;m.polygonOffsetFactor=-1;m.polygonOffsetUnits=-1}
 if(kind==='brick')m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',masonry)};
 if(!moving&&terrainKinds.has(kind)){
   m.map=grain;
   m.onBeforeCompile=s=>shadeLand(s,landDetail,film);
 }
 if(ice){m.normalMap=normals;m.normalScale.set(.115,.115)}
 if(moving&&emit>.03){
   m.emissive.setRGB(1,1,1);m.emissiveIntensity=Math.min(1.28,emit);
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
 const res=await fetch('./assets/'+id+'.bin?v=1.10.0');
 if(!res.ok)throw Error('Missing '+id);
 const buf=await inflate(res);
 const data=new DataView(buf),h=data.getUint32(0,true);
 const groups=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,h)));
 if(groups.some(g=>g[0]==='canopy')&&!foliage){
   try{await (loading??=canopyTexture())}catch(err){loading=null;throw err}
 }
 if(groups.some(g=>g[0]==='decals'||g[0]==='livery')&&!decals){
   try{await (decalLoad??=markings())}catch(err){decalLoad=null;throw err}
 }
 let p=4+h;
 const root=new T.Group(),moving=!lighting[id];
 let slice=performance.now();
 for(const [kind,pivot,rough,metal,emit,flags,far,nv,ni,x,y,z,w,v,d,lod=0,surfaces] of groups){
   const pos=new Float32Array(nv*3),normal=new Int8Array(nv*3),color=new Uint8Array(nv*3),uv=new Float32Array(nv*2);
   const indices=new Uint16Array(ni+lod);
   const wet=kind==='water';
   for(let i=0;i<nv;i++,p+=12){
     const a=i*3;
     pos[a]=x+data.getUint16(p,true)*w/65535;
     pos[a+1]=y+data.getUint16(p+2,true)*v/65535;
     pos[a+2]=z+data.getUint16(p+4,true)*d/65535;
     for(let j=0;j<3;j++){
       normal[a+j]=data.getInt8(p+6+j);
       const raw=data.getUint8(p+9+j);
       // v1.8 adds independent wind and tint. Older cached meshes
       // carry only depth and tint, or no water calibration at all.
       color[a+j]=!wet?Math.round(raw**2/255):flags&32?raw:
         flags&16?(j===0?raw:j===1?160:data.getUint8(p+10)):j===0?205:128;
     }
     uv[2*i]=(pos[a]+.32*pos[a+1])*.39;uv[2*i+1]=(pos[a+2]+.56*pos[a+1])*.39;
   }
   if(kind==='brick'){
     for(let i=0;i<nv;i++){
       uv[i*2]=Math.abs(normal[3*i])>60?pos[3*i+2]:pos[3*i];
       uv[i*2+1]=pos[3*i+1];
     }
   }
   if(kind==='canopy'||kind==='decals'||kind==='livery')for(let i=0;i<2*nv;i++)uv[i]=data.getUint8(p++)/255;
   for(let i=0;i<ni+lod;i++,p+=2)indices[i]=data.getUint16(p,true);
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.BufferAttribute(pos,3));
   g.setAttribute('normal',new T.BufferAttribute(normal,3,true));
   g.setAttribute('color',new T.BufferAttribute(color,3,true));
   g.setAttribute('uv',new T.BufferAttribute(uv,2));
   if(kind==='road'&&(flags&32)){
     g.setAttribute('roadAcross',new T.BufferAttribute(new Uint8Array(buf,p,nv).slice(),1,true));
     p+=nv;
   }
   if(!moving&&terrainKinds.has(kind))
     g.setAttribute('terrainProfile',new T.BufferAttribute(surfaceBuffer(nv,surfaces),1));
   g.setIndex(new T.BufferAttribute(indices,1));g.computeBoundingSphere();g.setDrawRange(0,ni);
   const mesh=new T.Mesh(g,material(kind,rough,metal,emit,flags,moving));
   if(kind==='canopy'&&(flags&128))mesh.customDepthMaterial=crownDepth;
   mesh.name=kind;mesh.position.fromArray(pivot);
   const caster=!far&&!(kind==='canopy'&&(flags&64))&&['scenery','steel','glass','trees','canopy','brick','skywheel'].includes(kind);
   mesh.castShadow=moving||caster;
   mesh.receiveShadow=!far && kind!=='lamp';
   mesh.userData={far,kind,ni,lod,caster,flags,paint:!!(flags&1)};
   if(!moving){
     const {center:c,radius:r}=g.boundingSphere;
     const grass=kind==='canopy'&&!!(flags&64);
     const tree=!grass&&(kind==='canopy'||kind==='trees');
     Object.assign(mesh.userData,{
       cx:c.x+mesh.position.x,cz:c.z+mesh.position.z,r,tree,brush:grass||kind==='brush',
       skyline:c.y+r>49&&['marina','harbour','quay','cape','ember'].includes(id),
       stagger:tree?7*Math.sin(c.x*.31+c.z*.71):0
     });
   }
   mesh.updateMatrix();mesh.matrixAutoUpdate=kind==='skywheel';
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
// One soft contact mask includes the individual tyre patches so the wheels
// remain grounded even if a low preset refreshes directional shadows less often.
function contactMask(){
 const c=document.createElement('canvas');c.width=160;c.height=256;
 const g=c.getContext('2d');
 function oval(x,y,w,h,alpha){
   g.save();g.translate(x,y);g.scale(w,h);
   const shadow=g.createRadialGradient(0,0,0,0,0,1);
   shadow.addColorStop(0,'rgba(255,255,255,'+alpha+')');
   shadow.addColorStop(.44,'rgba(255,255,255,'+alpha*.82+')');
   shadow.addColorStop(1,'rgba(255,255,255,0)');
   g.fillStyle=shadow;g.fillRect(-1,-1,2,2);g.restore();
 }
 oval(80,128,75,120,.96);
 for(const x of [45,115])for(const y of [74,182])oval(x,y,16,23,.98);
 const tex=new T.CanvasTexture(c);tex.anisotropy=4;return tex;
}
const contact=new T.Mesh(new T.PlaneGeometry(3.65,6.32),new T.MeshBasicMaterial({color:0x030407,map:contactMask(),transparent:true,opacity:.94,depthWrite:false}));
contact.rotation.x=-Math.PI/2;contact.position.y=.045;
const car=new T.Group();scene.add(car);car.add(contact);
// A fixed environment map for a neutral cyclorama, separately lit from the
// race venue. Broad softboxes produce readable metal and glazing highlights
// through the existing PBR path. There is no per-frame reflection pass.
function softBoxes(){
 const w=512,h=256,data=new Uint16Array(w*h*4);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const angle=2*Math.PI*(i/w-.5),lat=(j/h-.5)*Math.PI;
   const x=Math.cos(angle)*Math.cos(lat),y=Math.sin(lat),z=Math.sin(angle)*Math.cos(lat);
   const wall=Math.exp(-((y-.04)**2)/.026)*.32;
   const key=Math.abs(z)<.84&&x<-.08&&y>.34&&y<.65?3.9:0;
   const rim=Math.abs(z)<.77&&x>.12&&y>.12&&y<.25?3.8:0;
   const top=Math.abs(x)<.38&&Math.abs(z)<.68&&y>.77?3.2:0;
   const end=Math.abs(z)>.52&&Math.abs(x-.13)<.18&&y>0&&y<.62?2.3:0;
   const k=(j*w+i)*4,f=.14+wall+key+top+Math.max(y,0)*.24;
   data[k]=T.DataUtils.toHalfFloat(f+end+.79*rim);
   data[k+1]=T.DataUtils.toHalfFloat(f*.978+end*.98+.93*rim);
   data[k+2]=T.DataUtils.toHalfFloat(f+end*.89+rim);
   data[k+3]=T.DataUtils.toHalfFloat(1);
 }
 const tex=new T.DataTexture(data,w,h,T.RGBAFormat,T.HalfFloatType);
 tex.mapping=T.EquirectangularReflectionMapping;
 tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
 return tex;
}
// One small, lazily refreshed colour lookup, blurred across the satin
// turntable. The driving path and thermally limited devices skip this pass.
const mirror=new T.WebGLRenderTarget(256,128,{depthBuffer:true});
const mirrorCam=new T.PerspectiveCamera(),mirrorSize={value:new T.Vector2()},strength={value:0};
let mirrorDirty=true,mirrorAngle=0,mirrorZoom=0;
const clearColor=new T.Color();
function reflectionShader(shader){
 Object.assign(shader.uniforms,{uGlass:{value:mirror.texture},uScreen:mirrorSize,uMix:strength});
 shader.fragmentShader='uniform sampler2D uGlass; uniform vec2 uScreen; uniform float uMix;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
  outgoingLight*=.58;
  if(uMix>0.){
  vec2 uv=gl_FragCoord.xy/uScreen;uv.y=1.-uv.y;
  vec2 blur=vec2(.0035,.0095);
  vec4 image=texture2D(uGlass,uv)*.36+
    (texture2D(uGlass,uv+blur)+texture2D(uGlass,uv-blur)+
     texture2D(uGlass,uv+vec2(blur.x,-blur.y))+texture2D(uGlass,uv+vec2(-blur.x,blur.y)))*.16;
  outgoingLight=mix(outgoingLight,image.rgb,uMix*image.a);
  }
  #include <opaque_fragment>
 `);
}
function floorImage(){
 strength.value=profile.effects&&!calibration?.137:0;
 if(!strength.value)return;
 if(!mirrorDirty&&Math.abs(mirrorAngle-showAngle)<.007&&Math.abs(mirrorZoom-showZoom)<.005)return;
 mirrorDirty=false;mirrorAngle=showAngle;mirrorZoom=showZoom;
 mirrorSize.value.set(renderer.domElement.width,renderer.domElement.height);
 mirrorCam.copy(cam);
 mirrorCam.position.y*=-1;mirrorCam.lookAt(0,-aim.y,0);
 mirrorCam.projectionMatrix.elements[9]*=-1;
 mirrorCam.projectionMatrixInverse.copy(mirrorCam.projectionMatrix).invert();
 studio.visible=contact.visible=false;
 renderer.getClearColor(clearColor);const alpha=renderer.getClearAlpha();
 const update=renderer.shadowMap.needsUpdate;
 renderer.shadowMap.needsUpdate=false;
 renderer.setClearColor(0,0);renderer.setRenderTarget(mirror);renderer.render(scene,mirrorCam);
 renderer.setRenderTarget(null);renderer.setClearColor(clearColor,alpha);
 renderer.shadowMap.needsUpdate=update;
 studio.visible=contact.visible=true;
}
const studio=new T.Group(),swatches=new T.Group();
studio.visible=false;scene.add(studio);studio.add(swatches);
let neutralEnv,calibration=false,stable=false,showAngle=.84,showZoom=1,centered=false;
let aimAngle=showAngle,aimZoom=1;
export function setShowcase(angle,zoom=1,center=false){
 if(Number.isFinite(angle))aimAngle=angle;
 aimZoom=T.MathUtils.clamp(zoom,.78,1.22);
 if(centered!==!!center)mirrorDirty=true;
 centered=!!center;
}
export function setStable(enabled){stable=!!enabled}
export function setCalibration(enabled){
 calibration=!!enabled;mirrorDirty=true;
 renderer.shadowMap.needsUpdate=true;
}
function buildStudio(){
 neutralEnv=softBoxes();
 const cyclorama=new T.Mesh(new T.SphereGeometry(120,32,24),
   new T.ShaderMaterial({side:T.BackSide,depthWrite:false,
   vertexShader:'varying vec3 point;void main(){point=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec3 point;
   void main(){
     vec3 d=normalize(point);
     float strip=exp(-145.*pow(abs(d.y-.044),2.));
     vec3 c=vec3(.012,.019,.029)+vec3(.066,.091,.126)*strip;
     c+=vec3(.037,.041,.054)*smoothstep(.36,.98,abs(d.x));
     c+=vec3(.012,.02,.028)*smoothstep(.05,.46,d.y);
     gl_FragColor=vec4(c,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
   }`}));
 cyclorama.renderOrder=1;studio.add(cyclorama);
 const wall=new T.Mesh(new T.CircleGeometry(67,96),new T.MeshStandardMaterial({
   color:0x253243,roughness:.58,metalness:.21,envMapIntensity:.14
 }));
 wall.material.onBeforeCompile=s=>{
   s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
    float pool=1.-smoothstep(4.,19.,length(vViewPosition));
    outgoingLight=mix(vec3(.055,.077,.107),.36*outgoingLight,pool);
    #include <opaque_fragment>
   `);
 };
 wall.rotation.x=-Math.PI/2;wall.position.y=-.026;wall.receiveShadow=true;studio.add(wall);
 // Satin floor, two flush trim rings and subtle painted reflections.
 const pad=new T.Mesh(new T.CircleGeometry(4.32,96),new T.MeshStandardMaterial({
   color:0x485363,metalness:.27,roughness:.52,envMapIntensity:.19
 }));
 pad.material.onBeforeCompile=reflectionShader;
 pad.rotation.x=-Math.PI/2;pad.receiveShadow=true;studio.add(pad);
 for(const r of [3.41,3.48,4.24]){
   const edge=new T.Mesh(new T.RingGeometry(r,r+(r===4.24?.044:.01),128),
     new T.MeshBasicMaterial({color:r===4.24?0x1a2533:0x626d7a}));
   edge.rotation.x=-Math.PI/2;edge.position.y=.003;studio.add(edge);
 }
 for(const side of [-1,1]){
   const strip=new T.Mesh(new T.RingGeometry(3.41,3.48,32,1,side*.5*Math.PI-.18,.36),
    new T.MeshBasicMaterial({color:0xff662f}));
   strip.rotation.x=-Math.PI/2;strip.position.y=.003;studio.add(strip);
 }
 for(let i=0;i<6;i++){
   const m=[
    {color:0x777777,roughness:.9},{color:0xeeeeee,roughness:.9},{color:0x151515,roughness:.9},
    {color:0xf36625,roughness:.18,metalness:.5,clearcoat:1},
    {color:0x50617f,metalness:.62,roughness:.105,transparent:true,opacity:.77},
    {color:0x5b6067,map:grain,normalMap:normals,normalScale:new T.Vector2(.205,.205),roughness:.87,roughnessMap:grain}
   ][i];
   const ball=new T.Mesh(i===5?new T.BoxGeometry(.91,.92,.91):new T.SphereGeometry(.48,48,28),new T.MeshPhysicalMaterial(m));
   ball.position.set((i-2.5)*1.1,.489,0);ball.castShadow=ball.receiveShadow=true;swatches.add(ball);
 }
}
const floorTint=new T.Mesh(new T.PlaneGeometry(5,7),new T.MeshBasicMaterial({
 color:0xff6b1f,transparent:true,map:soft,blending:T.AdditiveBlending,opacity:.12,depthWrite:false
}));
floorTint.rotation.x=-Math.PI/2;floorTint.position.y=.006;studio.add(floorTint);
function lightingMode(){
 if(garage&&!neutralEnv)buildStudio();
 studio.visible=garage;world.visible=plate.visible=sky.visible=!garage;
 flares.visible=!garage&&profile.effects;
 if(garage){
   scene.environment=neutralEnv;scene.environmentIntensity=.96;scene.fog=null;
   ambient.color.setHex(0xf1f6ff);ambient.groundColor.setHex(0xcbd0dc);ambient.intensity=1.35;
   direction.set(-.58,1,-.63).normalize();
   sun.color.setHex(0xfff5eb);sun.intensity=2.29;
   renderer.toneMappingExposure=1.005;
 }else{
   light(stage.id);
   scene.environment=reflection.texture;
 }
 renderer.shadowMap.needsUpdate=true;
}
function showcase(dt,cut){
 const instant=cut||!dt||stable;
 showAngle+=Math.atan2(Math.sin(aimAngle-showAngle),Math.cos(aimAngle-showAngle))*(instant?1:1-Math.exp(-dt*6));
 showZoom+=(aimZoom-showZoom)*(instant?1:1-Math.exp(-dt*9));
 const a=calibration?0:Math.PI-showAngle;
 const studioMode=calibration||centered||aspect<1;
 const f=calibration?8.3:studioMode?Math.max(5.88,aspect*2.98):Math.max(8.93,aspect*4.67);
 const dist=f/(2*Math.tan(.354)) / (calibration?1:showZoom);
 cam.fov=T.MathUtils.radToDeg(2*Math.atan(Math.tan(.354)/aspect));
 aim.set(0,calibration?.49:.65,0);
 cam.position.set(Math.sin(a)*dist,dist*(calibration?.195:.153)+aim.y,Math.cos(a)*dist);
 cam.lookAt(aim);cam.updateProjectionMatrix();
 if(!studioMode){
   cam.projectionMatrix.elements[8]=-.316;cam.projectionMatrix.elements[9]=-.229;
   cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
 }
 swatches.visible=calibration;floorTint.visible=car.visible=!calibration;
}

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
const markTime=new Float32Array(markCount),markTint=new T.BufferAttribute(new Float32Array(markCount*8*4),4).setUsage(T.DynamicDrawUsage);
marksGeometry.setAttribute('color',markTint);
marks.material.vertexColors=true;
let lastFade=0;
function fade(){
 if(!marks.visible||elapsed-lastFade<.1)return;
 let visible=false;
 for(let j=0;j<markLength;j++){
   const alpha=1-T.MathUtils.smoothstep(elapsed-markTime[j],1.4,6.2);
   if(alpha>0)visible=true;
   for(let k=0;k<8;k++)markTint.setW(j*8+k,alpha);
 }
 markTint.needsUpdate=true;marks.visible=visible;lastFade=elapsed;
}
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
   markTime[markCursor]=elapsed;
   for(let i=0;i<8;i++)markTint.setXYZW(markCursor*8+i,1,1,1,1);
   markTint.needsUpdate=true;
   markPositions.addUpdateRange(markCursor*24,24);markPositions.needsUpdate=true;
   markCursor=(markCursor+1)%markCount;markLength=Math.min(markLength+1,markCount);
   marksGeometry.setDrawRange(0,markLength*12);marks.visible=true;
 }
 markX=x;markZ=z;markCos=cs;markSin=sn;markPrev=true;
}
// A single bounded particle pool handles two rear contact patches, shoulder
// dust and short-lived impact sparks. It allocates nothing during a drive.
const particles=40,cloud=new T.BufferGeometry();
const centres=new T.BufferAttribute(new Float32Array(particles*3),3).setUsage(T.DynamicDrawUsage);
const tones=new T.BufferAttribute(new Float32Array(particles*4),4).setUsage(T.DynamicDrawUsage);
const diameters=new T.BufferAttribute(new Float32Array(particles),1).setUsage(T.DynamicDrawUsage);
cloud.setAttribute('position',centres);cloud.setAttribute('tone',tones);cloud.setAttribute('diameter',diameters);
const particle=new T.Points(cloud,new T.ShaderMaterial({
 transparent:true,depthWrite:false,uniforms:{pixels:{value:1}},
 vertexShader:`attribute vec4 tone;attribute float diameter;varying vec4 tint;uniform float pixels;
 void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;
 gl_PointSize=clamp(diameter*pixels/max(-p.z,.5),1.,112.);tint=tone;}`,
 fragmentShader:`varying vec4 tint;
 void main(){vec2 p=gl_PointCoord*2.-1.;float a=max(0.,1.-dot(p,p));
 gl_FragColor=vec4(tint.rgb,tint.a*a*a);
 #include <colorspace_fragment>
 }`}));
particle.visible=false;particle.frustumCulled=false;scene.add(particle);
// One instanced pass with no screen copy, history buffer or per-frame
// particle uploads. The depth-tested streaks fade over the braking line.
// Lens beads occupy the side margins only and can be removed independently.
const drops=new T.InstancedBufferGeometry();
drops.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
drops.setIndex([0,1,2,0,2,3]);
const showerUniforms={
 uRain:rain,uTime:windTime,uSpeed:{value:0},uRatio:{value:1},uStreaks:{value:0},uBonnet:{value:0}
};
const showers=new T.Mesh(drops,new T.ShaderMaterial({
 transparent:true,depthWrite:false,uniforms:showerUniforms,
 vertexShader:`
   uniform float uTime,uSpeed,uRatio,uStreaks,uBonnet;
   varying vec2 vLocal;
   varying float vLens,vOpacity;
   void main(){
     float i=float(gl_InstanceID)+.5;
     vec3 seed=fract(i*vec3(.75487766,.56984029,.38196601));
     vec2 centre,offset;
     float depth;
     vLocal=position.xy;
     vLens=step(uStreaks,i);
     if(vLens>.5){
       float life=fract(seed.z+uTime*(.17+.09*seed.x));
       float edge=seed.x<.5?-1.:1.;
       centre=vec2(edge*(.69+.29*fract(seed.x*2.)),seed.y*1.68-.74-.14*life*life);
       offset=vLocal*vec2(.86/uRatio,1.)*(.007+.008*seed.z);
       vOpacity=.32*smoothstep(.0,.13,life)*(1.-smoothstep(.67,1.,life));
       // Clear the inside edge of the bonnet-view droplets in a soft
       // travelling sweep. Keep atmospheric streaks in the depth pass.
       float sweep=fract(uTime*.73-.21*(centre.y+.4*abs(centre.x)));
       vOpacity*=1.-uBonnet*smoothstep(.0,.045,sweep)*(1.-smoothstep(.08,.38,sweep));
       depth=-.88;
     }else{
       float life=fract(seed.y+uTime*(.79+1.08*seed.z));
       centre=vec2(2.1*fract(seed.x+.037*life)-1.05,1.07-2.14*life);
       float halfSpan=(.006+.012*seed.z)*(1.+.35*uSpeed);
       offset=vec2(vLocal.x*.0018/uRatio,vLocal.y*halfSpan);
       offset.x+=offset.y*(.045+.24*uSpeed*centre.x);
       vOpacity=(.11+.15*seed.z)*smoothstep(.10,.72,length(centre));
       depth=.968-.127*seed.z;
     }
     gl_Position=vec4(centre+offset,depth,1.);
   }`,
 fragmentShader:`
   uniform float uRain;
   varying vec2 vLocal;
   varying float vLens,vOpacity;
   void main(){
     float r=dot(vLocal,vLocal);
     float alpha=1.-smoothstep(.03,1.,r);
     if(vLens>.5){
       float rim=smoothstep(.18,.61,r)*(1.-smoothstep(.62,1.,r));
       alpha=.19*alpha+rim*(.45-.46*vLocal.y);
     }
     gl_FragColor=vec4(.68,.79,.92,uRain*alpha*vOpacity);
     #include <colorspace_fragment>
   }`
}));
showers.visible=false;showers.renderOrder=1010;showers.frustumCulled=false;scene.add(showers);
let rainEnabled=false,reducedLens=false;
export function setWeather(enabled,reduced){
 rainEnabled=!!enabled;reducedLens=!!reduced;
}
function weather(speed,dt){
 // The weather is purely visual. Keep it out of race and replay inputs.
 const allowed=!garage&&stage.id==='harbour'&&profile.showers;
 const active=allowed&&rainEnabled;
 rain.value=active?Math.min(1,rain.value+dt*2.5):0;
 film.value=allowed?Math.max(rain.value,film.value-dt*.16):0;
 showers.visible=rain.value>0;
 if(!showers.visible)return;
 const streaks=profile.load>=2?116:compact?225:392;
 showerUniforms.uSpeed.value=Math.min(1,Math.abs(speed)/50);
 showerUniforms.uRatio.value=aspect;
 showerUniforms.uBonnet.value=view===2?1:0;
 showerUniforms.uStreaks.value=streaks;
 drops.instanceCount=streaks+(stable||reducedLens||profile.load>=2?0:20);
}
const puffs=Array.from({length:particles},()=>({life:0}));
let slot=0,serial=0,nextPuff=0,slipTime=0,lastImpact=-4;
function spawn(x,z,s,type,side){
 const p=puffs[slot];slot=(slot+1)%particles;
 const wave=Math.sin(++serial*3.753),spark=type===2;
 const speed=spark?2.8:.78;
 p.x=x;p.y=spark?.33:.125;p.z=z;
 p.dx=speed*(Math.sin(s.yaw)+side*wave);
 p.dz=speed*(-Math.cos(s.yaw)+wave*.43);
 p.dy=spark?1.65+wave:.35+.15*wave;
 p.t=0;p.life=spark?.192:.64+.105*wave;p.type=type;
 if(type===3){
   const travel=Math.min(1,Math.abs(s.speed)/45);
   p.dx=-Math.sin(s.yaw)*1.8+.61*side;
   p.dz=Math.cos(s.yaw)*1.8;
   p.dy=.41+.42*travel+.09*wave;
   p.life=.34-.13*travel;
   p.opacity=film.value*(.15-.06*travel);
 }
}
function smoke(s,dt,cut){
 particle.visible=false;
 if(cut||garage||!profile.effects){
   slipTime=nextPuff=serial=0;lastImpact=-4;
   for(const p of puffs)p.life=0;
   return;
 }
 const sn=Math.sin(s.yaw),cs=Math.cos(s.yaw);
 const r=stage.segments?.[s.nearest];
 const lateral=r?(s.x-r.x)*r.dz-(s.z-r.z)*r.dx:0;
 const loose=Math.abs(lateral)>7.45&&s.speed>10&&['mesa','verde','sakura','alpine'].includes(stage.id);
 const spray=film.value>.18&&s.speed>9&&view!==2;
 slipTime=s.drifting?slipTime+dt:0;
 if(s.notice==='BARRIER'&&s.noticeTime>.3&&elapsed-lastImpact>1&&dt>0){
   const side=Math.sign(lateral)||1;
   for(let j=0;j<8;j++)spawn(s.x+1.2*side*cs,-s.z+1.2*side*sn,s,2,side);
   lastImpact=elapsed;
 }
 if(dt>0&&!s.ice&&(slipTime>.19||loose||spray)&&elapsed>nextPuff){
   for(const side of [-1,1]){
     if(!spray&&!s.drifting&&side*lateral<0)continue;
     spawn(s.x-1.325*sn+.78*side*cs,-s.z+1.325*cs+.78*side*sn,s,spray?3:loose?1:0,side);
   }
   nextPuff=elapsed+(profile.load>=2?.098:spray?.065:.057);
 }
 const pixels=renderer.domElement.height*cam.projectionMatrix.elements[5]*.5;
 let n=0,coverage=renderer.domElement.width*renderer.domElement.height*.016;
 for(const p of puffs){
   if(p.life<=0)continue;
   p.t+=dt;const f=p.t/p.life;
   if(f>=1){p.life=0;continue}
   p.x+=p.dx*dt;p.z+=p.dz*dt;p.y+=p.dy*dt;
   if(p.type===2)p.dy-=dt*9;
   const size=p.type===2?.048:p.type===3?.19+.39*f:.41+1.02*f;
   if(p.type===3){
     // Bound combined spray coverage in screen pixels, even at a cut
     // or a low cinematic angle. No extra emitter or texture allocation.
     const m=cam.matrix.elements;
     const depth=(cam.position.x-p.x)*m[8]+(cam.position.y-p.y)*m[9]+(cam.position.z-p.z)*m[10];
     const area=Math.min(112,size*pixels/Math.max(.5,depth))**2;
     if(!spray||area>coverage)continue;
     coverage-=area;
   }
   centres.setXYZ(n,p.x,p.y,p.z);
   diameters.setX(n,size);
   if(p.type===2)tones.setXYZW(n,1,.53,.074,1-f);
   else if(p.type===1)tones.setXYZW(n,.59,.40,.255,.26*(1-f));
   else if(p.type===3)tones.setXYZW(n,.49,.58,.69,p.opacity*(1-f));
   else tones.setXYZW(n,.63,.685,.724,.235*(1-f));
   n++;
 }
 if(n){
   particle.visible=true;cloud.setDrawRange(0,n);
   centres.needsUpdate=tones.needsUpdate=diameters.needsUpdate=true;
   particle.material.uniforms.pixels.value=pixels;
 }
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
 const {label}=fitGantry(g,stage.name);
 g.fillStyle='#f8faff';
 g.fillText(label,768,94,titleWidth);
 for(const side of [-1,1])for(let i=0;i<3;i++){
   const x=768+side*(525+i*64);
   g.fillStyle=i?'#fff':({mesa:'#ff672d',alpine:'#ff5522',verde:'#22d688',sakura:'#ff5295'})[stage.id]||'#00efff';
   g.beginPath();g.moveTo(x-40,137);g.lineTo(x-5,39);g.lineTo(x+40,39);g.lineTo(x+5,137);g.fill();
 }
 plate.material.map?.dispose();plate.material.map=new T.CanvasTexture(c);
 plate.material.map.colorSpace=T.SRGBColorSpace;plate.material.map.anisotropy=4;
 plate.material.needsUpdate=true;
}
const sunHalo=glow(0,0,0,0xffc890,115);
sunHalo.material.opacity=.285;scene.add(sunHalo);
let world,body,wheels,stage,traffic,quality=0,garage=true,aspect=1,view=0,spin=0;
const paints=[0,0x1860ed,0xffc32a,0xeff4fa,0x129463,0x893bc7],finishes=[0,0x23262d,0xc68f55];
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
 mirrorDirty=true;
 if(!body)return;
 floorTint.material.color.setHex(paint||paintDefaults[modelName]);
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
// Pool the existing lamps' bounce into one instanced, soft shape on the
// tarmac. Omit distant glints and the most expensive point-light shaders.
const pools=new T.InstancedMesh(new T.PlaneGeometry(11.4,18.6),
 new T.MeshBasicMaterial({map:soft,transparent:true,opacity:.135,depthWrite:false,blending:T.AdditiveBlending}),256);
pools.visible=false;scene.add(pools);
function paintLights(id){
 for(const f of flares.children)f.material.dispose();
 flares.clear();pools.count=0;
 if(id!=='harbour'&&id!=='marina')return;
 const night=id==='marina',stride=night?8:11;
 const q=new T.Quaternion().setFromAxisAngle(V(1,0,0),-Math.PI/2);
 const turn=new T.Quaternion(),axis=V(0,1,0),matrix=new T.Matrix4();
 pools.material.color.setHex(night?0xb5c8ed:0xffb379);
 pools.material.opacity=night?.126:.062;
 for(let i=0;i<stage.path.length;i+=stride){
   const [x,z]=stage.path[i],[nx,nz]=stage.path[(i+1)%stage.path.length];
   const theta=Math.atan2(nx-x,nz-z),dx=Math.cos(theta),dz=Math.sin(theta);
   matrix.makeRotationFromQuaternion(turn.setFromAxisAngle(axis,-theta).multiply(q));
   for(const side of [-1,1]){
     if(i<stride*6)flares.add(glow(x+dx*side*7.83,7.6,-z+dz*side*7.83,night?0xfce0bf:0xffc385,1.69));
     if(i%(stride*2)||pools.count>=256)continue;
     matrix.setPosition(x+dx*side*5.38,.033,-z+dz*side*5.38);
     pools.setMatrixAt(pools.count++,matrix);
   }
 }
 pools.instanceMatrix.needsUpdate=true;pools.computeBoundingSphere();
}
let sequence=0,modelName;
const wheelNames={berlinetta:'forged',meridian:'forged_gt',vela:'forged_r',swift:'forged_s'};
const paintDefaults={berlinetta:0xf65c18,meridian:0x2c87dd,vela:0xe1ded2,swift:0x1cbd81};
export async function select(track,model){
 const token=++sequence;
 const changed=stage?.id!==track.id;
 const [chassis,wheel,course,rivals]=await Promise.all([cached(model),cached(wheelNames[model]),changed?loadModel(track.id):world,track.id==='alpine'?cached('touring'):null]);
 if(token!==sequence){if(changed)course.children.forEach(m=>m.geometry.dispose());return false}
 if(body)car.remove(body,...wheels);
 modelName=model;body=chassis;body.position.y=.634;car.add(body);
 wheels=[];spin=0;
 for(const side of [-1,1])for(const z of [-1.325,1.325]){
   const hub=new T.Group(),rim=wheel.clone();
   hub.position.set(side*.79,.333,z);if(side>0)rim.rotation.y=Math.PI;
   hub.add(rim);wheels.push(hub);car.add(hub);
   const caliper=rim.getObjectByName('brake_caliper');
   if(caliper)caliper.matrixAutoUpdate=true;
   hub.userData.caliper=caliper;
 }
 for(const m of body.children)if(m.userData.flags&128)m.matrixAutoUpdate=true;
 for(const l of tail){
   l.position.z=model==='swift'?2.067:2.22;
   l.position.x=Math.sign(l.position.x)*(model==='vela'?.612:model==='swift'?.645:.581);
   l.scale.set(model==='vela'?.69:1.07,.51,1);
 }
 if(changed){
   if(world){scene.remove(world);world.children.forEach(m=>m.geometry.dispose())}
   if(traffic)scene.remove(traffic);
   budget=new FrameBudget();gpu?.reset();stage=track;world=course;scene.add(world);
   world.updateMatrixWorld(true);world.matrixWorldAutoUpdate=false;
   studio.visible=pools.visible=false;sky.visible=true;scene.environmentIntensity=1;
   rotors=world.children.filter(m=>m.name==='skywheel');
   for(const mesh of world.children)mesh.matrixWorldAutoUpdate=mesh.name==='skywheel';
   light(stage.id);coast(stage.id);paintLights(stage.id);gantry();
   if(rivals){
     traffic=new T.Group();
     for(let i=0;i<4;i++){const r=rivals.clone();r.visible=false;traffic.add(r)}
     scene.add(traffic);
   }else traffic=null;
   sun.position.copy(direction).multiplyScalar(90);sun.target.position.set(0,0,0);
   rain.value=film.value=0;showers.visible=false;
   marks.visible=ghost.visible=sunHalo.visible=particle.visible=false;showCrashWall(false);
   resize();cull(0,0);capture();
   // The cube probe sees only the starting grid. Prime distant materials
   // while loading, including the single program for all water tiers.
   renderer.compile(world,cam,scene);
   // One instanced shader serves full and reduced lens settings. Prepare
   // this Port-only program before the first driving frame.
   if(stage.id==='harbour'){
     renderer.compile(showers,cam,scene);
     renderer.compile(particle,cam,scene);
   }
 }
 applyFinish();prepareGhost();lightingMode();
 return true;
}
let cameraYaw=0,cameraSlip=0,elapsed=0;
let budget=new FrameBudget(),shadowAge=Infinity,profile,gpu;
const thermal=new ThermalBudget();
const compact=matchMedia('(pointer: coarse)').matches||navigator.maxTouchPoints>0;
const aim=V(),delta=V(),right=V();
function detail(mesh,low){
 mesh.userData.coarse=low;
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
let rotors=[],lastCullProfile,lastCullX,lastCullZ;
function cull(x,z,cut=false){
 if(profile.effects)for(const mesh of rotors){
   mesh.rotation.z=-elapsed*.028;mesh.updateMatrixWorld(true);
 }
 // Only the camera frustum changes while the car is stationary. Let
 // Three handle that per frame and reuse the radial tile decisions.
 if(!cut&&lastCullProfile===profile&&(lastCullX-x)**2+(lastCullZ-z)**2<1.44)return;
 lastCullProfile=profile;lastCullX=x;lastCullZ=z;
 const {high,load,shadowExtent}=profile;
 const range=high?465:[305,285,255,230,202,175][load];
 // Fog depth is measured along the view axis. Leave headroom at the
 // frame edges where a radial culling distance projects closer.
 corridorExtent.value=range*.82;
 const treeRange=high?range:Math.min(245-load*17,range);
 const brushRange=profile.brushRange;
 for(const mesh of world.children){
   const {cx,cz,r,stagger,tree,brush,skyline,far,kind,caster,lod}=mesh.userData;
   const d2=(cx-x)**2+(cz+z)**2;
   const limit=tree?treeRange:brush?brushRange:range;
   const limitDist=skyline?Math.max(limit,540-load*42):limit;
   // Leave a short dead band on every threshold to keep detail from
   // flickering while the camera steers around the edge of a tile.
   mesh.visible=!!far||kind==='skywheel'||d2<(limitDist+r+(mesh.visible?9:0))**2;
   if(!mesh.visible)continue;
   mesh.castShadow=caster&&d2<(shadowExtent*profile.casterRange+r)**2;
   // Stagger foliage tiles deterministically without moving the far limit.
   if(lod){
     const coarse=!high&&!!(far||d2>(r+74+stagger-load*8+(mesh.userData.coarse?-6:6))**2);
     if(coarse!==mesh.userData.coarse)detail(mesh,coarse);
   }
 }
}
function resize(){
 mirrorDirty=true;
 const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight);
 aspect=w/h;
 // Scale only the WebGL surface. The instruments and controls stay at
 // native device resolution, and the projection never changes with load.
 profile=renderProfile(quality,garage?0:(gpu?.budget.level??budget.level),thermal.current,compact);
 landDetail.value=profile.terrainDetail?1:0;
 const {pixels,scale,high}=profile;
 const extent=garage?4.7:profile.shadowExtent,size=garage?Math.min(1280,profile.shadowSize):profile.shadowSize;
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
 flares.visible=!garage&&profile.effects;
 if(body)vehicleDetail();
 renderer.shadowMap.needsUpdate=true;
}
addEventListener('resize',()=>{budget.clearWindow();gpu?.reset();resize()});resize();
export function setQuality(index){
 gpu?.dispose();
 gpu=index===4?new GpuTimer(renderer.getContext()):null;
 quality=index;budget=new FrameBudget();resize();
}
export function setThermal(level){
 if(thermal.report(level)){budget.clearWindow();gpu?.reset();resize()}
}
// Per-model close camera distance, height, bonnet position and eye height.
const cameras={berlinetta:[6.02,2.17,1.27,1.13],meridian:[6.26,2.39,1.31,1.21],
 vela:[5.83,1.96,1.29,1.065],swift:[5.67,2.32,1.27,1.235]};
let cameraRoll=0,cameraPitch=0,speedFov=0;
function chase(s,dt,cut){
 const instant=cut||!dt;
 const settle=instant?1:1-Math.exp(-dt*6.3);
 const [close,baseY,hood,eye]=cameras[modelName];
 const slip=T.MathUtils.clamp((s.slip||0)*Math.PI/180,-.72,.72);
 cameraSlip+=(slip-cameraSlip)*settle;
 cameraPitch+=((s.pitch||0)-cameraPitch)*settle;
 cameraRoll+=((s.roll||0)-cameraRoll)*settle;
 const target=s.yaw-.82*cameraSlip,turn=target-cameraYaw;
 cameraYaw=instant?target:cameraYaw+Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*(stable?7.1:9.3)));
 const angle=view===2?s.yaw:cameraYaw;
 const slide=Math.abs(cameraSlip),cockpit=view===2,high=view===1;
 const distance=cockpit?-hood:(high?9.36:close)+slide*1.05;
 const height=cockpit?eye:(high?4.29:baseY)+slide*.53;
 const adjust=aspect<1&&!cockpit?Math.max(1,.62/aspect):1;
 speedFov+=(Math.min(1,Math.abs(s.speed)/55)-speedFov)*settle;
 const lean=stable||cockpit?0:cameraRoll*.118;
 const rise=stable?0:cameraPitch*(cockpit?.013:.065);
 cam.fov=(aspect<1?68:cockpit?62:high?52:49)+(stable?0:speedFov*4.25);
 delta.set(Math.sin(angle),0,-Math.cos(angle));right.set(-delta.z,0,delta.x);
 cam.position.copy(car.position).addScaledVector(delta,-distance*adjust).addScaledVector(right,-lean);
 cam.position.y=height*adjust+rise;
 aim.copy(car.position).addScaledVector(delta,(cockpit?17:high?6.95:4.02)*adjust).addScaledVector(right,lean*1.45);
 aim.y=cockpit?.68:high?.12:-.125;
 if(view===3){
   // A low, moving trackside view. Pull it in near rails and avoid jumping
   // across the centre line when the driver corrects the steering.
   const r=stage.segments?.[s.nearest];
   const side=r?(s.x-r.x)*r.dz-(s.z-r.z)*r.dx:0;
   const travel=Math.sin(elapsed*.29);
   cam.position.copy(car.position).addScaledVector(delta,-5.1)
     .addScaledVector(right,T.MathUtils.clamp(3.95+travel-side*.74,-3,5));
   cam.position.y=1.19+(stable?0:travel*.18);
   aim.copy(car.position).addScaledVector(delta,.91);aim.y=.68;cam.fov=40;
 }
 cam.lookAt(aim);cam.updateProjectionMatrix();
}
export function limitFrames(){return profile.capped}
export function getStats(){
 const {calls,triangles}=renderer.info.render;
 return {calls,triangles,width:renderer.domElement.width,height:renderer.domElement.height,quality,level:profile.load,
   textures:renderer.info.memory.textures,geometries:renderer.info.memory.geometries,
   programs:renderer.info.programs.length,crownWind:crownWind.value,
   outputWidth:Math.round(innerWidth*devicePixelRatio),outputHeight:Math.round(innerHeight*devicePixelRatio),
   trim:profile.trim,gpuStatus:!gpu?'':gpu.supported?gpu.budget.status:'Fixed · GPU timing unavailable',
   shadow:profile.shadowSize,shadowRate:profile.shadowRate,effects:profile.effects,waterDetail:profile.waterDetail,
   rain:rain.value,wetness:film.value,lens:showers.visible&&drops.instanceCount>showerUniforms.uStreaks.value,
   terrainDetail:profile.terrainDetail,thermal:thermal.current,target:profile.capped?30:60};
}
export function draw(s,dt,inGarage,camIndex){
 if(!world)return;
 const reset=garage!==inGarage||s.cut;
 const cut=reset||camIndex!==view;
 const change=garage!==inGarage;
 garage=inGarage;view=camIndex;s.cut=false;
 if(cut)budget.clearWindow();
 const interval=profile.capped?dt*.5:dt;
 const recovered=thermal.sample(cut?0:interval);
 const adjust=gpu?gpu.poll(interval,garage||cut||recovered||thermal.current>=1):
   !garage&&!cut&&budget.sample(interval);
 if(change||recovered||adjust)resize();
 else if(cut)vehicleDetail();
 if(change)lightingMode();
 elapsed+=dt;shadowAge+=dt;
 windTime.value=elapsed;windStrength.value=profile.effects&&!stable?1:0;
 crownWind.value=profile.effects&&profile.load<2&&!stable&&!garage?1:0;
 waterUniforms.uWaterDetail.value=stable?0:profile.waterDetail;
 if(!garage&&!stable&&profile.waterDetail)waterUniforms.uWaterClock.value+=dt;
 const {yaw,speed,steer}=s;
 weather(speed,dt);
 car.position.set(garage?0:s.x,0,garage?0:-s.z);
 car.rotation.y=garage?0:-yaw;
 body.rotation.z=garage?0:-s.roll*.038;
 body.rotation.x=garage?0:-s.pitch*.026;
 if(reset)spin=0;
 spin=(spin-speed*dt/.333)%(2*Math.PI);
 for(const hub of wheels){
   hub.rotation.y=hub.position.z<0?(garage?-.127:-steer):0;
   const rim=hub.children[0];
   rim.rotation.x=spin;
   if(hub.userData.caliper)hub.userData.caliper.rotation.x=hub.position.x>0?spin:-spin;
 }
 for(const m of body.children){
   if(m.name==='brakelight')m.material.emissiveIntensity=s.braking?1.78:.18;
   if(m.name==='aerofoil')m.rotation.x=garage?0:Math.min(.16,Math.abs(speed)*.0025)+(s.braking?.10:0);
   if(m.name==='handwheel')m.rotation.z=garage?0:-steer*3.1;
 }
 for(const l of tail){
   l.visible=!garage&&(profile.effects||s.braking);
   l.material.opacity=s.braking?.46:stage.id==='marina'?.104:.049;
 }
 tyreMarks(s,reset);fade();showGhost(s.ghost);
 showCrashWall(!garage&&stage.id==='alpine'&&!!s.crashTest);
 if(traffic)traffic.children.forEach((obj,i)=>{
   const t=s.rivals[i];obj.visible=!!t&&!garage;
   if(t){obj.position.set(t.x,.625,-t.z);obj.rotation.y=-t.yaw}
 });
 if(garage){
   showcase(dt,cut);
   cameraYaw=yaw;
 }else{
   car.visible=true;chase(s,dt,cut);localLight(s);cull(s.x,s.z,cut);
   sky.position.copy(cam.position);
 }
 pools.visible=!garage&&profile.effects&&pools.count>0;
 if(film.value>0)cam.updateMatrix();
 smoke(s,dt,cut);
 sunHalo.visible=!garage&&profile.effects&&stage.id!=='marina';
 sunHalo.position.copy(direction).multiplyScalar(990).add(cam.position);
 sun.position.copy(direction).multiplyScalar(90).add(car.position);
 sun.target.position.copy(car.position);
 renderer.shadowMap.autoUpdate=false;
 const rate=profile.load>=2&&Math.abs(speed)<10?Math.min(30,profile.shadowRate):profile.shadowRate;
 const movingLeaves=crownWind.value>0&&(stage.id==='ember'||stage.id==='sakura')&&shadowAge>=1/20;
 if(cut||(!garage&&shadowAge>=1/rate-.001&&(movingLeaves||Math.abs(speed)>.01||traffic||Math.abs(steer)>.005||Math.abs(s.roll)>.005||Math.abs(s.pitch)>.005))){
   renderer.shadowMap.needsUpdate=true;
 }
 if(renderer.shadowMap.needsUpdate)shadowAge=0;
 if(garage)floorImage();
 const timed=gpu?.begin(interval);
 try{renderer.render(scene,cam)}finally{if(timed)gpu.end()}
}

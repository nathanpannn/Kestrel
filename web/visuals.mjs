// Run with Playwright Core and a Chromium installation. No remote resources.
// node web/visuals.mjs docs build/visuals all
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.KESTREL_PLAYWRIGHT||'playwright-core');
const [root,output]=process.argv.slice(2,4).map(p=>path.resolve(p));
const task=process.argv[4]||'all';
const venues={alpine:'Alpine Ring',marina:'Marina Lights',harbour:'Port Azure',mesa:'Red Mesa',sakura:'Sakura GP',verde:'Corsa Verde',quay:'Old Quay',cape:'Cape Sol',ember:'Ember Pass'};
const cars=['berlinetta','meridian','vela','swift'];
fs.mkdirSync(output,{recursive:true});
const host=http.createServer((req,res)=>{
 const n=new URL(req.url,'http://localhost').pathname;
 if(n==='/')return res.setHeader('Content-Type','text/html').end('<link rel="icon" href="data:,"><style>*{margin:0;overflow:hidden}canvas{width:100%;height:100%}</style><canvas id="scene"></canvas>');
 const f=path.resolve(root,'.'+n);
 if(!f.startsWith(root+path.sep)||!fs.statSync(f,{throwIfNoEntry:false})?.isFile())return res.writeHead(404).end();
 res.setHeader('Content-Type',({'.js':'text/javascript','.json':'application/json','.html':'text/html; charset=utf-8',
  '.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.webmanifest':'application/manifest+json'})[path.extname(n)]||'application/octet-stream');
 if((task==='surfaces'||task==='details')&&n==='/render.js'){
   // Only the isolated review server exposes these light and decal switches.
   res.end(fs.readFileSync(f,'utf8')+"\n"+`
     export function roadside(yaw,side){
       // A static inspection camera above the centreline. Use the exact
       // route tangent so the same bay stays framed across art revisions.
       const right=V().set(Math.cos(yaw),0,Math.sin(yaw));
       const forward=V().set(Math.sin(yaw),0,-Math.cos(yaw));
       cam.position.copy(car.position).addScaledVector(forward,-6);
       cam.position.y=3.64;
       const target=car.position.clone().addScaledVector(right,side*16.8);
       target.y=3.93;
       cam.fov=36;cam.lookAt(target);cam.updateProjectionMatrix();
       renderer.render(scene,cam);
     }
     export function layers(mode){
       const visible=[];
       const shadows=sun.castShadow;
       for(const mesh of world.children)if(mesh.userData.kind==='decals'&&mesh.visible){
         visible.push(mesh);
         if(mode==='shadows')mesh.visible=false;
       }
       if(mode==='decals')sun.castShadow=false;
       renderer.shadowMap.needsUpdate=true;
       renderer.render(scene,cam);
       for(const mesh of visible)mesh.visible=true;
       sun.castShadow=shadows;
       renderer.shadowMap.needsUpdate=true;
     }
   `);
   return;
 }
 if(task==='panels'&&n==='/render.js'){
   // Expose diagnostic materials only in the isolated local test server.
   res.end(fs.readFileSync(f,'utf8')+"\n"+`
     const inspection={
       solid:new T.MeshStandardMaterial({color:0xb6b8bf,roughness:.5}),
       normal:new T.MeshNormalMaterial(),
       wire:new T.MeshBasicMaterial({wireframe:true,color:0xfee8c9})
     };
     export function inspect(mode,low,angle){
       direction.set(Math.sin(angle),.8,-Math.cos(angle)).normalize();
       for(const mesh of body.children){
         mesh.userData.stock??=mesh.material;
         mesh.material=inspection[mode]??mesh.userData.stock;
         detail(mesh,low);
       }
       renderer.render(scene,cam);
     }
   `);
   return;
 }
 fs.createReadStream(f).pipe(res);
});
await new Promise(resolve=>host.listen(0,'127.0.0.1',resolve));
// Installed only in the isolated 'loading' benchmark. Measure allocations
// without GPU readbacks in the upload path. These are logical WebGL texture
// bytes (including mip levels and targets), not physical driver memory.
function monitorStorage(){
 const gl=WebGL2RenderingContext.prototype;
 const bindings=new Map(),textures=new WeakMap(),unknown=new Set();
 let unit=gl.TEXTURE0,current=0,peak=0,peakHeap=0;
 const cube=t=>t>=gl.TEXTURE_CUBE_MAP_POSITIVE_X&&t<=gl.TEXTURE_CUBE_MAP_NEGATIVE_Z;
 const target=t=>cube(t)?gl.TEXTURE_CUBE_MAP:t;
 const slot=t=>unit*65536+target(t);
 const watch=(name,record)=>{
   const fn=gl[name];
   gl[name]=function(...args){
     const value=fn.apply(this,args);
     record(...args);return value;
   };
 };
 function bpp(fmt){
   if([gl.RGBA8,gl.SRGB8_ALPHA8,gl.RGBA,gl.RG16F,gl.R32F,gl.DEPTH_COMPONENT24,gl.DEPTH_COMPONENT32F,gl.DEPTH24_STENCIL8].includes(fmt))return 4;
   if([gl.RGBA16F,gl.RG32F].includes(fmt))return 8;
   if(fmt===gl.RGBA32F)return 16;
   if([gl.RGB8,gl.RGB,gl.SRGB8].includes(fmt))return 3;
   if([gl.R16F,gl.RG8,gl.DEPTH_COMPONENT16].includes(fmt))return 2;
   if(fmt===gl.R8)return 1;
   unknown.add(fmt);return 0;
 }
 function allocate(t,level,w,h,bytes,faces=1){
   const tex=bindings.get(slot(t));
   if(!tex||!w||!h)return;
   if(!textures.has(tex))textures.set(tex,new Map());
   const entries=textures.get(tex),key=t*64+level,sum=w*h*bytes*faces;
   current+=sum-(entries.get(key)?.sum||0);
   entries.set(key,{w,h,bytes,sum});
   peak=Math.max(peak,current);
 }
 watch('activeTexture',u=>unit=u);
 watch('bindTexture',(t,tex)=>bindings.set(slot(t),tex));
 watch('texStorage2D',(t,levels,fmt,w,h)=>{
   for(let i=0;i<levels;i++)allocate(t,i,Math.max(1,w>>i),Math.max(1,h>>i),bpp(fmt),t===gl.TEXTURE_CUBE_MAP?6:1);
 });
 watch('texImage2D',(...args)=>{
   const [t,i,fmt,w,h,src]=args;
   if(args.length===6)allocate(t,i,src.width,src.height,bpp(fmt));
   else allocate(t,i,w,h,bpp(fmt));
 });
 watch('generateMipmap',t=>{
   const entries=textures.get(bindings.get(slot(t)));
   if(!entries)return;
   const faces=t===gl.TEXTURE_CUBE_MAP?6:1;
   for(let j=0;j<faces;j++){
     const face=faces===1?t:gl.TEXTURE_CUBE_MAP_POSITIVE_X+j;
     const base=entries.get(face*64);
     if(!base)continue; // Cube-map storage already counted en bloc.
     for(let i=1;Math.max(base.w,base.h)>>i;i++)
       allocate(face,i,Math.max(1,base.w>>i),Math.max(1,base.h>>i),base.bytes);
   }
 });
 watch('deleteTexture',tex=>{
   const entries=textures.get(tex);
   if(entries)for(const entry of entries.values())current-=entry.sum;
   textures.delete(tex);
 });
 const heap=()=>peakHeap=Math.max(peakHeap,performance.memory?.usedJSHeapSize||0);
 function sample(){heap();requestAnimationFrame(sample)}
 sample();
 window.loadingSample=()=>{
   heap();
   const entries=performance.getEntriesByType('resource');
   const total=field=>entries.reduce((n,e)=>n+e[field],0);
   return {transfer:total('transferSize'),encoded:total('encodedBodySize'),textures:current,
     peakTextures:peak,unknownFormats:[...unknown],sampledPeakJSHeap:peakHeap||null};
 };
}

let browser;
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH,channel:process.env.CHROME_PATH?undefined:'chrome',args:[...(task==='loading'?['--enable-precise-memory-info']:[]),'--enable-gpu','--use-angle=d3d11','--disable-background-timer-throttling']});
 const film=task==='film',phone=task==='bench'||task==='loading'||task==='rain-phone',bench=task==='bench'||task==='bench-desktop',cal=task==='studio';
 const dims=film?[960,540]:phone?[844,390]:[1280,720];
 const page=await browser.newPage({viewport:{width:dims[0],height:dims[1]},deviceScaleFactor:phone?3:1,hasTouch:phone});
 page.on('pageerror',e=>{console.error(e.message.slice(0,200));process.exitCode=1});
 page.on('console',e=>{if(e.type()==='error'){console.error(e.text().slice(0,260));process.exitCode=1}});
 if(task==='loading')await page.addInitScript(monitorStorage);
 await page.goto('http://127.0.0.1:'+host.address().port);
 await page.evaluate(async()=>{
   const r=window.r=await import('./render.js'),d=await import('./drive.js');
   const canvas=document.querySelector('#scene'),gl=canvas.getContext('webgl2');
   window.pick=async(id,name,model)=>{
     const t=window.track=d.bakeRoute({id,name,path:await(await fetch('assets/'+id+'.json')).json()});
     if(!await r.select(t,model))throw Error('Model selection failed');
     window.s=d.reset();window.car=d.cars.find(c=>c.id===model);
   };
   window.pose=(fraction,speed=0,slip=0)=>{
     const t=window.track,s=window.s;
     const k=((fraction%1+1)%1)*t.segments.length,i=Math.floor(k),seg=t.segments[i];
     const a=t.segments[(i-1+t.segments.length)%t.segments.length].angle;
     const q=k-i,yaw=a+Math.atan2(Math.sin(seg.angle-a),Math.cos(seg.angle-a))*q;
     Object.assign(s,{x:seg.x+seg.dx*seg.length*q,z:seg.z+seg.dz*seg.length*q,
       yaw:yaw+slip*Math.PI/180,speed,nearest:i,distance:seg.distance+q*seg.length,slip,drifting:Math.abs(slip)>8});
   };
   window.snap=(frac,view,garage,angle,quality)=>{
     r.setQuality(quality);r.setShowcase?.(angle,1,true);
     window.pose(frac);s.cut=true;
     r.draw(s,0,garage,view);r.draw(s,0,garage,view);
     return canvas.toDataURL('image/jpeg',.938);
   };
   window.measure=async()=>{
     const t=window.track;
     s.cut=true;r.setQuality(0);
     const intervals=[];
     let before=0;
     // Travel a complete lap in 300 sampled positions to exercise culling
     // without wall-clock waits at the straight or a parked start.
     for(let i=-80;i<300;i++){
       const now=await new Promise(resolve=>requestAnimationFrame(resolve));
       const step=before?(now-before):16.667;
       if(i>=0)intervals.push(step);
       before=now;
       window.pose(i/300,30);
       r.draw(s,Math.min(.1,step/1000),false,0);
     }
     const mean=intervals.reduce((a,b)=>a+b,0)/intervals.length;
     intervals.sort((a,b)=>a-b);
     const ext=gl.getExtension('WEBGL_debug_renderer_info');
     return {fps:+(1000/mean).toFixed(1),ms95:+intervals[284].toFixed(2),ms99:+intervals[296].toFixed(2),
       worstMs:+intervals.at(-1).toFixed(2),above33:intervals.filter(n=>n>33.5).length,above50:intervals.filter(n=>n>50).length,
       above100:intervals.filter(n=>n>100).length,renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unknown',buffer:[canvas.width,canvas.height],...r.getStats?.()};
   };
   window.mov=(id,i)=>{
     const t=window.track,corner=id==='marina'?402:175;
     // Simulate at 60 Hz, then sample every other frame for video.
     // A 24 or 30 Hz simulation would trigger dynamic resolution.
     if(i===0){s.cut=true;r.setQuality(1)}
     for(let step=0;step<2;step++){
       const frame=i+step*.5;
       const slip=id==='marina'?0:22*Math.pow(Math.max(0,Math.sin(Math.PI*(frame-18)/55)),2);
       window.pose((corner+frame*(id==='marina'?43:26)/30)/t.length,id==='marina'?43:26,slip);
       s.braking=frame>40&&frame<61;s.roll=slip/28;
       r.draw(s,1/60,false,0);
     }
     return canvas.toDataURL('image/jpeg',.92);
   };
 });
 const write=(name,data)=>fs.writeFileSync(path.join(output,name+'.jpg'),Buffer.from(data.split(',')[1],'base64'));
 const select=(id,car)=>page.evaluate(([i,n,m])=>window.pick(i,n,m),[id,venues[id],car]);
 const shot=async(name,f=0,v=0,garage=false,angle=.72,q=1)=>write(name,await page.evaluate(args=>window.snap(...args),[f,v,garage,angle,q]));
 const scores={};
 if(task==='weather-cycles'){
   // Repeat the visual weather cycle around a dry night pass. This is
   // an accelerated resource/setting regression, not a displayed FPS run.
   const laps=[];
   for(const id of ['harbour','marina','harbour','marina','ember','sakura']){
     await select(id,'berlinetta');
     const rows=await page.evaluate(id=>{
       const wet=id==='harbour',trees=id==='ember'||id==='sakura',rows=[];
       r.setQuality(4);
       for(let i=0;i<480;i++){
         window.pose((i%160)/160,32);
         r.setWeather(i>=32&&i<178,false);
         r.draw(s,1/30,false,i>=140&&i<158?2:0);
         if(![24,86,146,180,421,479].includes(i))continue;
         const m=r.getStats();
         if(!wet&&(m.rain||m.wetness||m.lens))throw Error('Weather leaked '+id);
         if(wet&&i===86&&(m.rain!==1||m.wetness!==1))throw Error('Storm failed');
         if(wet&&i===180&&(m.rain||!m.wetness))throw Error('No drying transition');
         if(i>420&&m.wetness)throw Error('Puddles remained after dry-out');
         if(trees&&!m.crownWind)throw Error('Missing canopy motion');
         if(rows.length&&(rows[0].width!==m.width||rows[0].height!==m.height))
           throw Error('GPU Budget changed scene resolution');
         rows.push({i,...m});
       }
       r.setQuality(3);r.draw(s,1/30,false,0);
       if(r.getStats().crownWind)throw Error('No static canopy fallback');
       return rows;
     },id);
     const prior=laps.find(p=>p.id===id)?.rows.at(-1);
     const last=rows.at(-1);
     if(prior&&(last.geometries>prior.geometries||last.textures>prior.textures))
       throw Error('Retained resource growth '+id+' '+JSON.stringify({prior,last}));
     laps.push({id,rows});
   }
   fs.writeFileSync(path.join(output,'cycles.json'),JSON.stringify(laps,null,2));
   console.log('Repeated storm, dry night, memory counts, fixed scene scale and canopy checks passed');
 }else if(task==='loading'){
   // Start each comparison with a new browser context. This measures the
   // first playable WebGL frame, excluding menu time and user input.
   for(const id of Object.keys(venues)){
     const result=await page.evaluate(async ([id,name])=>{
       const start=performance.now();
       await window.pick(id,name,'berlinetta');
       window.pose(0);
       r.setQuality(0);s.cut=true;
       r.draw(s,1/60,false,0);
       const gl=document.querySelector('#scene').getContext('webgl2');
       gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
       const firstFrameMs=performance.now()-start;
       await new Promise(resolve=>requestAnimationFrame(resolve));
       return {firstFrameMs,fromNavigationMs:start+firstFrameMs,...window.loadingSample()};
     },[id,venues[id]]);
     if(!result.peakTextures||result.unknownFormats.length)throw Error('Check texture accounting '+JSON.stringify(result));
     scores[id]=result;
     console.log('loading',id,result.firstFrameMs.toFixed(1),'ms',result.peakTextures,'peak texture bytes');
     fs.writeFileSync(path.join(output,'loading.json'),JSON.stringify(scores,null,2));
   }
 }else if(task==='rain'||task==='rain-phone'){
   await select('harbour','berlinetta');
   for(const speed of [20,45])for(const camera of [0,1,2,3]){
     const result=await page.evaluate(([speed,camera])=>{
       const canvas=document.querySelector('#scene');
       const copy=document.createElement('canvas');
       copy.width=480;copy.height=270;
       const g=copy.getContext('2d',{willReadFrequently:true});
       const pixels=()=>{
         g.drawImage(canvas,0,0,copy.width,copy.height);
         return g.getImageData(0,0,copy.width,copy.height).data;
       };
       const start=track.segments.findIndex(seg=>seg.distance>=200);
       r.setQuality(0);r.setWeather(false,false);
       window.pose(start/track.segments.length,speed);s.cut=true;
       r.draw(s,1/60,false,camera);
       if(r.getStats().rain)throw Error('Dry default failed');
       r.setWeather(true,false);
       for(let n=0;n<26;n++){
         const metres=200+n*speed/60;
         const i=track.segments.findIndex(seg=>seg.distance>=metres)-1;
         const segment=track.segments[i];
         window.pose((i+(metres-segment.distance)/segment.length)/track.segments.length,speed);
         s.braking=n>=20;
         r.draw(s,1/60,false,camera);
       }
       // Identical cut, position, time, weather and camera for both images.
       const capture=reduced=>{
         r.setWeather(true,reduced);s.cut=true;r.draw(s,0,false,camera);
         const stats=r.getStats();
         if(stats.rain!==1||stats.lens===reduced)throw Error('Rain visibility '+JSON.stringify(stats));
         return {bytes:pixels(),jpg:canvas.toDataURL('image/jpeg',.95)};
       };
       const wet=capture(false),clear=capture(true);
       let changed=0,central=0;
       for(let j=0;j<wet.bytes.length;j+=4){
         const x=(j/4)%copy.width;
         if(Math.abs(wet.bytes[j]-clear.bytes[j])+Math.abs(wet.bytes[j+1]-clear.bytes[j+1])+
            Math.abs(wet.bytes[j+2]-clear.bytes[j+2])<4)continue;
         changed++;
         if(Math.abs(x/copy.width-.5)<.32)central++;
       }
       if(!changed||central)throw Error('Lens coverage '+JSON.stringify({changed,central}));
       return {changed,central,wet:wet.jpg,clear:clear.jpg,...r.getStats()};
     },[speed,camera]);
     const label='harbour-'+speed+'-view'+camera;
     write(label+'-rain',result.wet);write(label+'-reduced',result.clear);
     delete result.wet;delete result.clear;scores[label]=result;
   }
   await page.evaluate(()=>{
     r.setWeather(false,false);r.draw(s,1/60,false,0);
     const drying=r.getStats();
     if(drying.rain||drying.lens||drying.wetness<=0||drying.wetness>=1)
       throw Error('Road must dry after the rain stops');
     r.setWeather(true,false);
     for(const [heat,quality] of [[2,0],[4,0],[-1,3]]){
       r.setThermal(heat);r.setQuality(quality);r.draw(s,1/60,false,0);
       const stats=r.getStats();
       if(stats.rain||stats.lens||stats.wetness)throw Error('Thermal or saver fallback '+JSON.stringify(stats));
     }
     r.setQuality(0);
   });
   await select('cape','berlinetta');
   await page.evaluate(()=>{
     window.pose(.08,20);r.draw(s,1/60,false,0);
     if(r.getStats().rain)throw Error('Weather leaked to Cape Sol');
   });
   // Confirm that changing visual preferences leaves the race setup intact.
   await page.goto('http://127.0.0.1:'+host.address().port+'/index.html');
   const open=async()=>{
     await page.locator('#tune').click();
     await page.locator('[data-tab=style]').click();
   };
   await open();
   const setup=()=>page.evaluate(()=>Object.entries(localStorage).filter(([k])=>k.startsWith('kestrel-setup-')).sort());
   const before=JSON.stringify(await setup());
   for(let i=0;i<4;i++)await page.locator('#graphics').click();
   if(await page.locator('#graphics b').textContent()!=='GPU Budget')throw Error('GPU Budget selection');
   for(const id of ['rain','lens']){
     const b=page.locator('#'+id);
     if(await b.getAttribute('aria-pressed')!=='false')throw Error('Default '+id);
     await b.click();
   }
   await page.locator('#done').click();
   if(JSON.stringify(await setup())!==before)throw Error('Setup changed with cosmetic settings');
   await page.reload();await open();
   if(await page.locator('#graphics b').textContent()!=='GPU Budget')throw Error('Lost GPU Budget preference');
   for(const id of ['rain','lens'])if(await page.locator('#'+id).getAttribute('aria-pressed')!=='true')
     throw Error('Lost preference '+id);
   fs.writeFileSync(path.join(output,'rain.json'),JSON.stringify(scores,null,2));
   console.log('Rain, lens coverage, heat, saver and persistence passed for',Object.keys(scores).length,'views and speeds');
 }else if(task==='landscape'){
   const fits=await page.evaluate(async names=>{
     const {fitGantry,titleWidth}=await import('./landscape.js');
     const c=document.createElement('canvas');
     c.width=1536;c.height=176;
     const g=c.getContext('2d',{willReadFrequently:true}),tests=[];
     g.textAlign='center';g.textBaseline='middle';
     for(const name of names)for(const family of ['Inter, Arial, sans-serif','monospace']){
       g.clearRect(0,0,c.width,c.height);
       const {label,width,size}=fitGantry(g,name,family);
       g.fillText(label,c.width/2,94,titleWidth);
       const rgba=g.getImageData(0,0,c.width,c.height).data;
       let x0=c.width,x1=0;
       for(let i=3;i<rgba.length;i+=4)if(rgba[i]){
         const x=(i>>2)%c.width;
         x0=Math.min(x0,x);x1=Math.max(x1,x);
       }
       if(x1<=x0||x0<307||x1>=1229||width>titleWidth)throw Error('Gantry overflow '+name+' '+family+' '+[x0,x1,width]);
       tests.push({name,family,x0,x1,size,width});
     }
     return tests;
   },Object.values(venues));
   console.log('Gantry checks passed',fits.length);
   fs.writeFileSync(path.join(output,'gantries.json'),JSON.stringify(fits,null,2));
   const locations={alpine:1220,mesa:140,harbour:209,verde:1725,sakura:992,marina:3090,quay:126,cape:215,ember:130};
   for(const [id,distance] of Object.entries(locations)){
     const start=performance.now();
     await select(id,'berlinetta');
     const fraction=await page.evaluate(d=>track.segments.findIndex(seg=>seg.distance>=d)/track.segments.length,distance);
     await shot(id+'-grid',0,0,false,0,0);
     const firstImageMs=performance.now()-start;
     await shot(id+'-shore',fraction,1,false,0,0);
     const summary=await page.evaluate(position=>{
       const warm=r.getStats();
       // Exercise the same thermal path a loaded Android WebView reports.
       r.setThermal(4);
       window.pose(position,20);s.cut=true;r.draw(s,1/30,false,1);
       const low=r.getStats(),capture=document.querySelector('#scene').toDataURL('image/jpeg',.935);
       if(low.effects||low.waterDetail!==0||low.terrainDetail||low.target!==30||low.shadow>warm.shadow)
         throw Error('Thermal profile '+JSON.stringify(low));
       r.setThermal(0);
       if(r.getStats().target!==30)throw Error('Thermal rebound');
       r.setThermal(-1);
       if(r.getStats().target!==60)throw Error('Missing sensor fallback');
       return {warm,low,capture};
     },fraction);
     write(id+'-hot',summary.capture);
     scores[id]={warm:summary.warm,low:summary.low,firstImageMs};
     console.log('landscape',id,'triangles',summary.warm.triangles,'->',summary.low.triangles);
     fs.writeFileSync(path.join(output,'landscape.json'),JSON.stringify(scores,null,2));
   }
 }else if(task==='panels'){
   for(const car of cars){
     await select('alpine',car);
     for(const low of [false,true])for(const mode of ['solid','normal','wire','stock']){
       for(const angle of [-.7,0,.7]){
         const data=await page.evaluate(([mode,low,angle])=>{
           window.snap(0,0,true,angle,1);
           r.inspect(mode,low,angle);
           return document.querySelector('#scene').toDataURL('image/jpeg',.97);
         },[mode,low,angle]);
         write([car,low?'low':'full',mode,angle].join('-'),data);
       }
     }
     console.log('panel views',car);
   }
 }else if(task==='details'){
   for(const [id,side,stations] of [
     ['marina',-1,[1099,1152,1205,1258,3040,3170,3302]],['harbour',1,[156,235,315,946]],['quay',-1,[126]],
     ['sakura',-1,[892,937,992]],['alpine',1,[1192,1220,1360,1466]],['verde',1,[921,1002]],
     ['cape',-1,[152,215,365]],['ember',1,[130]]
   ]){
     await select(id,'berlinetta');
     for(const metres of stations){
       const data=await page.evaluate(([metres,side])=>{
         const k=track.segments.findIndex(seg=>seg.distance>=metres);
         window.snap(k/track.segments.length,0,false,.72,1);
         r.roadside(s.yaw,side);
         return document.querySelector('#scene').toDataURL('image/jpeg',.94);
       },[metres,side]);
       write(id+'-'+metres,data);
     }
   }
 }else if(task==='surfaces'){
   const zones={sakura:892,marina:1081,quay:126,harbour:946,alpine:1192,mesa:1390,verde:808,cape:215,ember:130};
   for(const [id,distance] of Object.entries(zones)){
     await select(id,'berlinetta');
     const length=await page.evaluate(()=>track.length);
     for(const range of [55,25,5,-21,-75]){
       await shot(id+'-'+range,(distance-range)/length);
     }
     await shot(id+'-high',distance/length,1,false,.72,2);
     if(id==='sakura'||id==='marina'){
       for(const speed of [20,45])for(let n=0;n<12;n++){
         const frame=await page.evaluate(([start,speed,n])=>{
           if(!n){s.cut=true;r.setQuality(speed===20?1:2)}
           window.pose((start-10+n*speed/30)/track.length,speed);
           r.draw(s,1/30,false,1);
           return document.querySelector('#scene').toDataURL('image/jpeg',.94);
         },[distance,speed,n]);
         write([id,speed,n].join('-'),frame);
       }
       for(const mode of ['decals','shadows','both']){
         const data=await page.evaluate(([mode,start])=>{
           window.snap(start/track.length,1,false,.72,1);
           r.layers(mode);
           return document.querySelector('#scene').toDataURL('image/jpeg',.94);
         },[mode,id==='sakura'?887:0]);
         write(id+'-'+mode,data);
       }
     }
     console.log('surface views',id);
   }
   for(const model of cars){
     await select('alpine',model);
     await shot(model+'-hero',0,0,true,.73);
   }
 }else if(task==='review'){
   const sections={alpine:780,mesa:140,harbour:522,verde:1725,sakura:1775,marina:3040,quay:502,cape:215,ember:130};
   for(const [id,distance] of Object.entries(sections)){
     await select(id,'berlinetta');
     const length=await page.evaluate(()=>track.length);
     await shot(id+'-grid');
     for(const range of [100,25,5])await shot(id+'-'+range,(distance-range)/length);
     console.log('approach',id);
   }
   for(const [id,metres] of [['marina',0],['sakura',0],['sakura',248],['alpine',780],['harbour',522]]){
     await select(id,'berlinetta');
     for(const view of [0,1,2])for(const sign of [1,-1]){
       for(let i=0;i<24;i++){
         const frame=await page.evaluate(([start,view,sign,i])=>{
           if(!i){s.cut=true;r.setQuality(1)}
           window.pose((start+(i-12)*sign*.75)/track.length,sign*45);
           r.draw(s,1/60,false,view);
           return document.querySelector('#scene').toDataURL('image/jpeg',.96);
         },[metres,view,sign,i]);
         write([id,metres,view,sign,String(i).padStart(2,'0')].join('-'),frame);
       }
     }
     console.log('motion',id,metres);
   }
 }else if(cal){
   for(const car of cars){
     await select('alpine',car);
     for(const [view,angle] of Object.entries({front:0,side:1.57,rear:Math.PI,hero:.73}))await shot(car+'-'+view,0,0,true,angle);
   }
   await page.evaluate(()=>r.setCalibration(true));await shot('materials',0,0,true);
 }else for(const id of (task==='new'?['cape','ember']:film||task==='sample'?['alpine','marina']:Object.keys(venues))){
   await select(id,id==='marina'?'vela':'berlinetta');
   if(bench){
     const result=await page.evaluate(()=>window.measure());scores[id]=result;
     console.log(id,result.fps,'fps',result.ms95,'ms p95',result.buffer);
     fs.writeFileSync(path.join(output,'scores.json'),JSON.stringify(scores,null,2));
   }else if(film){
     for(let i=0;i<90;i++)write(id+'-'+String(i).padStart(3,'0'),await page.evaluate(args=>window.mov(...args),[id,i]));
   }else{
     const positions={alpine:[0,.29,.45,.77],mesa:[0,.21,.48,.73],harbour:[0,.225,.385,.752],sakura:[0,.23,.51,.795],marina:[0,.102,.394,.746],quay:[0,.25,.55,.78],cape:[0,.041,.23,.58],ember:[0,.028,.35,.68],verde:[0,.14,.395,.70]};
     for(const [i,f] of positions[id].entries())await shot(id+'-'+i,f);
     await shot(id+'-low',positions[id][1],0,false,0,2);
     await shot(id+'-cockpit',positions[id][1],2);
     await shot(id+'-high',positions[id][2],1);
   }
   if(!bench)console.log(task,id);
 }
}finally{await browser?.close();host.close()}

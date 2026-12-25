// Run with Playwright Core and a Chromium installation. No remote resources.
// node web/visuals.mjs docs build/visuals all
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.KESTREL_PLAYWRIGHT||'playwright-core');
const [root,output]=process.argv.slice(2,4).map(p=>path.resolve(p));
const task=process.argv[4]||'all';
const venues={alpine:'Alpine Ring',marina:'Marina Lights',harbour:'Port Azure',mesa:'Red Mesa',sakura:'Sakura GP',verde:'Corsa Verde',quay:'Old Quay'};
const cars=['berlinetta','meridian','vela','swift'];
fs.mkdirSync(output,{recursive:true});
const host=http.createServer((req,res)=>{
 const n=new URL(req.url,'http://localhost').pathname;
 if(n==='/')return res.setHeader('Content-Type','text/html').end('<link rel="icon" href="data:,"><style>*{margin:0;overflow:hidden}canvas{width:100%;height:100%}</style><canvas id="scene"></canvas>');
 const f=path.resolve(root,'.'+n);
 if(!f.startsWith(root+path.sep)||!fs.statSync(f,{throwIfNoEntry:false})?.isFile())return res.writeHead(404).end();
 res.setHeader('Content-Type',({'.js':'text/javascript','.json':'application/json'})[path.extname(n)]||'application/octet-stream');
 fs.createReadStream(f).pipe(res);
});
await new Promise(resolve=>host.listen(0,'127.0.0.1',resolve));
let browser;
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH,channel:process.env.CHROME_PATH?undefined:'chrome',args:['--enable-gpu','--use-angle=d3d11','--disable-background-timer-throttling']});
 const film=task==='film',bench=task==='bench',cal=task==='studio';
 const dims=film?[960,540]:bench?[844,390]:[1280,720];
 const page=await browser.newPage({viewport:{width:dims[0],height:dims[1]},deviceScaleFactor:bench?3:1});
 page.on('pageerror',e=>{console.error(e.message.slice(0,200));process.exitCode=1});
 page.on('console',e=>{if(e.type()==='error'){console.error(e.text().slice(0,260));process.exitCode=1}});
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
     return {fps:+(1000/mean).toFixed(1),ms95:+intervals[284].toFixed(2),renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unknown',buffer:[canvas.width,canvas.height],...r.getStats?.()};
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
 if(cal){
   for(const car of cars){
     await select('alpine',car);
     for(const [view,angle] of Object.entries({front:0,side:1.57,rear:Math.PI,hero:.73}))await shot(car+'-'+view,0,0,true,angle);
   }
   await page.evaluate(()=>r.setCalibration(true));await shot('materials',0,0,true);
 }else for(const id of (film||task==='sample'?['alpine','marina']:Object.keys(venues))){
   await select(id,id==='marina'?'vela':'berlinetta');
   if(bench){
     const result=await page.evaluate(()=>window.measure());scores[id]=result;
     console.log(id,result.fps,'fps',result.ms95,'ms p95',result.buffer);
     fs.writeFileSync(path.join(output,'scores.json'),JSON.stringify(scores,null,2));
   }else if(film){
     for(let i=0;i<90;i++)write(id+'-'+String(i).padStart(3,'0'),await page.evaluate(args=>window.mov(...args),[id,i]));
   }else{
     const positions={alpine:[0,.29,.45,.77],mesa:[0,.21,.48,.73],harbour:[0,.225,.385,.752],sakura:[0,.23,.51,.795],marina:[0,.102,.394,.746],quay:[0,.25,.55,.78],verde:[0,.14,.395,.70]};
     for(const [i,f] of positions[id].entries())await shot(id+'-'+i,f);
     await shot(id+'-low',positions[id][1],0,false,0,2);
     await shot(id+'-cockpit',positions[id][1],2);
     await shot(id+'-high',positions[id][2],1);
   }
   if(!bench)console.log(task,id);
 }
}finally{await browser?.close();host.close()}

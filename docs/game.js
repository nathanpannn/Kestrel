import {cars,bakeRoute,reset,step} from './drive.js?v=1.1.2';
const $=id=>document.getElementById(id);
const tracks=[
 {id:'alpine',name:'Alpine Ring',type:'Mountain'},
 {id:'mesa',name:'Red Mesa',type:'Desert'},
 {id:'harbour',name:'Port Azure',type:'Waterfront'},
 {id:'verde',name:'Corsa Verde',type:'Parkland'},
 {id:'sakura',name:'Sakura GP',type:'Hills'},
 {id:'marina',name:'Marina Lights',type:'Night race'}
];
let render,model=0,course=0,mode='garage',ready=false,quality=0,camera=0;
let frameCount=0,frameSeconds=0,hudAge=0;
let state=reset(),best=0,previous=0,bank=0;
const keys=new Set(),touches=new Map(),keyboard=new Map();
const controls=[...document.querySelectorAll('[data-key]')];
const bindings={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'gas',
 KeyW:'gas',ArrowDown:'brake',KeyS:'brake',Space:'hand'};
function sync(){
 keys.clear();
 for(const v of keyboard.values())keys.add(v);
 for(const v of touches.values())keys.add(v);
 for(const b of controls)b.classList.toggle('held',keys.has(b.dataset.key));
}
function release(){
 keyboard.clear();touches.clear();sync();
}
for(const button of controls){
 button.onpointerdown=e=>{
   if(mode!=='race')return;
   e.preventDefault();button.setPointerCapture(e.pointerId);
   touches.set(e.pointerId,button.dataset.key);sync();
 };
 button.onpointermove=e=>{
   if(!touches.has(e.pointerId))return;
   const next=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-key]');
   if(next&&next.parentNode===button.parentNode){
     touches.set(e.pointerId,next.dataset.key);sync();
   }
 };
 button.onlostpointercapture=button.onpointercancel=button.onpointerup=e=>{
   touches.delete(e.pointerId);sync();
 };
}
document.oncontextmenu=e=>e.preventDefault();
const pad=(n,width=2)=>String(n).padStart(width,'0');
const stamp=t=>pad(Math.floor(t/60))+':'+pad(Math.floor(t%60))+'.'+pad(Math.floor(t*100)%100);
function mapView(track){
 const p=track.path.map(([x,z])=>[x,-z]);
 const xs=p.map(a=>a[0]),ys=p.map(a=>a[1]);
 const x=Math.min(...xs),y=Math.min(...ys);
 const w=Math.max(...xs)-x,h=Math.max(...ys)-y;
 const scale=Math.min(118/w,100/h);
 track.xy=([a,b])=>{
   const [u,v]=[a,-b];
   return [70+(u-x-w*.5)*scale,61+(v-y-h*.5)*scale];
 };
 const points=track.path.map(pt=>track.xy(pt).map(v=>v.toFixed(1)).join(',')).join(' ');
 return '<polygon fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="5" points="'+points+'"/>';
}
let startupTimer;
function loading(label){
 clearInterval(startupTimer);
 const start=performance.now(),button=$('go');
 button.disabled=true;
 button.textContent=label;
 startupTimer=setInterval(()=>{
   const seconds=Math.floor((performance.now()-start)/1000);
   button.textContent=label+'  '+seconds+'s';
 },1000);
}
function stopLoading(){
 clearInterval(startupTimer);
}
async function load(){
 ready=false;
 const car=cars[model],track=tracks[course];
 $('distance').textContent=' / '+(track.length/1000).toFixed(2)+' KM';
 $('index').textContent=pad(model+1)+' OF 03';
 $('name').textContent=car.name;
 $('class').textContent=car.body.toUpperCase();
 $('torque').textContent=car.torque+' Nm';$('mass').textContent=car.mass+' kg';
 loading('LOADING '+track.name.toUpperCase());
 for(const [i,t] of tracks.entries()){
   t.button.classList.toggle('selected',i===course);
   t.button.setAttribute('aria-pressed',i===course);
 }
 try{
   if(!await render.select(track,car.id))return;
   state=reset();render.draw(state,0,true,0);
   stopLoading();ready=true;$('go').textContent='DRIVE';$('go').disabled=false;
 }catch(e){fail(e)}
}
function choose(m,t){
 if(mode!=='garage'||!ready)return;
 model=(m+cars.length)%cars.length;
 course=(t+tracks.length)%tracks.length;
 load();
}
$('prev').onclick=()=>choose(model-1,course);
$('next').onclick=()=>choose(model+1,course);
$('quality').onclick=()=>{
 quality=(quality+1)%3;
 $('quality').textContent='Graphics · '+['Auto','High','Performance'][quality];
 render.setQuality(quality);
};
const recordKey=()=>[tracks[course].id==='alpine'?'kestrel-ring-v2':'kestrel-v1',tracks[course].id,cars[model].id].join('-');
function change(next){
 mode=next;release();bank=previous=hudAge=frameCount=frameSeconds=0;
 if(next==='race')$('fps').textContent='';
 $('garage').hidden=mode!=='garage';
 $('race').hidden=mode!=='race';
 $('paused').hidden=mode!=='pause';
 if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
}
function start(){
 if(!ready||!$('rotate').hidden)return;
 change('race');
 state=reset();
 $('map').innerHTML=tracks[course].map+'<circle id="marker" r="6" stroke="#fff" stroke-width="2" fill="#ff5522"/>';
 best=0;
 try{best=Number(localStorage.getItem(recordKey()))||0}catch{}
 hud();
}
function garage(){
 change('garage');state=reset();
}
function pause(){
 if(mode==='race')change('pause');
 else if(mode==='pause')change('race');
}
$('go').onclick=$('reset').onclick=start;
$('view').onclick=()=>camera=(camera+1)%3;
$('pause').onclick=$('resume').onclick=pause;
$('leave').onclick=garage;
addEventListener('blur',()=>{release();if(mode==='race')pause()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='race')pause()});
addEventListener('keydown',e=>{
 const k=e.code;
 if(e.ctrlKey||e.altKey||e.metaKey)return;
 if(bindings[k]||k==='F2'||k==='Enter')e.preventDefault();
 if(e.repeat)return;
 if(mode==='garage'){
   if(k==='Enter')start();
   if(bindings[k]==='left')choose(model-1,course);
   if(bindings[k]==='right')choose(model+1,course);
   if(bindings[k]==='gas')choose(model,course-1);
   if(bindings[k]==='brake')choose(model,course+1);
   return;
 }
 if(k==='F2'){garage();return}
 if(k==='Escape'||k==='KeyP'){pause();return}
 if(mode!=='race')return;
 if(k==='KeyV')$('view').click();
 if(k==='KeyR')start();
 if(bindings[k]){keyboard.set(k,bindings[k]);sync()}
});
addEventListener('keyup',e=>{keyboard.delete(e.code);sync()});

const limits=[0,47,82,121,158,192,270];
function label(id,value){
 const node=$(id);
 if(node.textContent!==value)node.textContent=value;
}
function hud(){
 const track=tracks[course],s=state;
 const [x,y]=track.xy([s.x,s.z]);
 const marker=$('marker');
 marker.setAttribute('cx',x.toFixed(1));marker.setAttribute('cy',y.toFixed(1));
 const speed=Math.round(3.6*Math.abs(s.speed));
 const gear=limits.findIndex(v=>v>speed);
 const rpm=(speed-limits[gear-1])/(limits[gear]-limits[gear-1]);
 $('rev').style.setProperty('--rpm',(15+rpm*85)+'%');
 label('gear',s.reverse||s.speed<-.1?'R':String(gear));
 label('speed',String(speed));
 label('time',stamp(s.time));
 label('title',track.name.toUpperCase()+' · LAP '+pad(s.lap));
 label('record',best?'BEST  '+stamp(best):'BEST  --:--.--');
 const approachingIce=track.id==='alpine'&&s.distance>=685&&s.distance<780;
 label('message',s.noticeTime>0?s.notice:approachingIce?'ICE AHEAD':s.ice?'ICE':'');
}
function lap(result){
 const pb=!best||result<best;
 if(pb){
   best=result;
   try{localStorage.setItem(recordKey(),String(best))}catch{}
 }
 state.notice=(pb?'BEST LAP  ':'LAP  ')+stamp(result);state.noticeTime=4;
}
function frame(now){
 const elapsed=previous?(now-previous)/1000:0;
 const dt=Math.min(.125,elapsed);
 previous=now;
 if(ready&&mode!=='pause'&&!document.hidden&&$('rotate').hidden){
   if(mode==='race'){
     bank+=dt;
     while(bank>=1/120){
       const result=step(state,tracks[course],cars[model],keys,1/120);
       if(result)lap(result);
       bank-=1/120;
     }
     // Keep the controls and physics responsive without forcing a DOM
     // layout on every frame. Count rendered frames, not physics steps.
     hudAge+=elapsed;
     if(hudAge>=1/30-.0005){hud();hudAge=Math.max(0,hudAge-1/30) % (1/30)}
     if(elapsed>0){frameSeconds+=elapsed;frameCount++}
     if(frameSeconds>=1){
       label('fps',Math.round(frameCount/frameSeconds)+' FPS');
       frameSeconds=frameCount=0;
     }
   }
   render.draw(state,dt,mode==='garage',camera);
 }
 requestAnimationFrame(frame);
}
$('retry').onclick=()=>location.reload();
function fail(error){
 stopLoading();
 ready=false;
 console.error(error);
 $('error').hidden=false;
 $('errorText').textContent=location.hostname==='appassets.androidplatform.net'
   ? 'Kestrel could not open the garage. Try again or update Android System WebView.'
   : 'Kestrel could not load. Check your connection and use a browser with WebGL 2 enabled.';
}
// Browsers that disallow orientation lock keep the game paused until
// the phone turns sideways. Desktop windows can still be freely resized.
const portrait=matchMedia('(orientation: portrait)');
const handheld=matchMedia('(pointer: coarse)');
function orientation(){
 const blocked=portrait.matches&&(handheld.matches||navigator.maxTouchPoints>0);
 $('rotate').hidden=!blocked;
 if(blocked){
   release();
   if(mode==='race')pause();
 }
 previous=bank=0;
}
portrait.addEventListener('change',orientation);
handheld.addEventListener('change',orientation);
addEventListener('resize',orientation);
$('wide').hidden=!(document.fullscreenEnabled&&screen.orientation?.lock);
$('wide').onclick=async()=>{
 try{
   if(!document.fullscreenElement)await document.documentElement.requestFullscreen();
   await screen.orientation.lock('landscape');
 }catch{
   $('wide').hidden=true;
   $('rotate').querySelector('p').textContent='Enable auto-rotate and turn your device sideways to play.';
 }
};
orientation();
async function init(){
 loading('STARTING GRAPHICS');
 render=await import('./render.js?v=1.1.2');
 $('scene').addEventListener('webglcontextlost',e=>{e.preventDefault();fail('WebGL context lost')});
 $('quality').disabled=false;
 loading('READING CIRCUITS');
 await Promise.all(tracks.map(async t=>{
   t.path=await (await fetch('assets/'+t.id+'.json?v=1.1.2')).json();
   bakeRoute(t);t.map=mapView(t);
 }));
 for(const [i,t] of tracks.entries()){
   const button=t.button=document.createElement('button');
   button.className='track';
   button.innerHTML='<svg viewBox="0 0 140 122">'+t.map+'</svg><div><b>'+t.name+
    '</b><small><span class="type">'+t.type+' · </span>'+(t.length/1000).toFixed(2)+' km</small></div>';
   button.onclick=()=>choose(model,i);
   $('tracks').append(button);
 }
 await load();requestAnimationFrame(frame);
}
init().catch(fail);

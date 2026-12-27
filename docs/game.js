import {calibrate} from './pad.js?v=1.10.0';
import {cupRow,benchmark,millis,clip,pinLap,discardClip,practice,gates,paceTarget,mastery,nextCup,read as saved,save as persist,sessionOnly,begin,summary,history,medals,target} from './session.js?v=1.10.0';
import {enableAudio,feedback} from './feedback.js?v=1.10.0';
import {editControls,closeControls,restoreControls} from './controls.js?v=1.10.0';
import {cars,bakeRoute,reset,rollingStart,step,shift} from './drive.js?v=1.10.0';
const $=id=>document.getElementById(id);
const tracks=[
 {id:'alpine',name:'Alpine Ring',type:'Mountain'},
 {id:'mesa',name:'Red Mesa',type:'Desert'},
 {id:'harbour',name:'Port Azure',type:'Waterfront'},
 {id:'verde',name:'Corsa Verde',type:'Parkland'},
 {id:'sakura',name:'Sakura GP',type:'Hills'},
 {id:'marina',name:'Marina Lights',type:'Night race'},
 {id:'quay',name:'Old Quay',type:'Street'},
 {id:'cape',name:'Cape Sol',type:'Coastal GP'},
 {id:'ember',name:'Ember Pass',type:'Forest'}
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
 keys.pad=null;keyboard.clear();touches.clear();sync();
}
for(const button of controls){
 button.onpointerdown=e=>{
   if(mode!=='race'||playback)return;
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
function stamp(t){
 const ticks=Math.round(t*100);
 return pad(Math.floor(ticks/6000))+':'+pad(Math.floor(ticks/100)%60)+'.'+pad(ticks%100);
}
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
 ready=false;$('tune').disabled=true;
 const car=cars[model],track=tracks[course];
 $('distance').textContent=' / '+(track.length/1000).toFixed(2)+' KM';
 $('index').textContent=pad(model+1)+' OF '+pad(cars.length);
 $('name').textContent=car.name;
 $('class').textContent=car.body.toUpperCase()+'  /  RWD';
 $('power').textContent=[172,216,199,80][model]+' kW';
 $('torque').textContent=car.torque+' Nm';$('mass').textContent=car.mass+' kg';
 loading('LOADING '+track.name.toUpperCase());
 for(const [i,t] of tracks.entries()){
   t.button.classList.toggle('selected',i===course);
   t.button.setAttribute('aria-pressed',i===course);
 }
 try{
   if(!await render.select(track,car.id))return;
   restoreDriver();
   savePrefs();$('tune').disabled=false;
   state=reset();render.draw(state,0,true,0);
   stopLoading();ready=true;commitDriver();$('go').textContent='DRIVE';$('go').disabled=false;
 }catch(e){fail(e)}
}
function choose(m,t){
 if(mode!=='garage'||!ready)return;
 savePrefs();
 model=(m+cars.length)%cars.length;
 course=(t+tracks.length)%tracks.length;
 load();
}
$('prev').onclick=()=>choose(model-1,course);
$('next').onclick=()=>choose(model+1,course);
const defaults={simulation:true,mode:'drive',manual:false,abs:true,tc:true,stability:true,telemetry:false,ghost:true,paceGhost:false,paint:0,rim:0};
const events={drive:'Free drive',timed:'Time trial',crash:'Crash test',cup:'Cup'};
const graphics=['Auto','High','Performance','Battery Saver','GPU Budget'];
const finishes=['Factory','Graphite','Bronze'];
let prefs={...defaults},audioOn=false,run=null,playback=null,playTime=0,layoutActive=false;
let nextFrame=0,impact=null;
let drill=null,finishCard=null,selected=0,watching=null,halfSpeed=false,held=false;
const violet=()=>tracks.some(t=>mastery(t,cars[model],prefs).unlocked);
// Profiles alternate between two slots. The v1.8 per-course keys remain intact.
let driver,blocked=false,loaded=false;
function restoreDriver(){
 if(!driver){
   const profiles=[];
   for(const slot of [0,1]){
     const value=saved('kestrel-driver-'+slot);
     if(value==null)continue;
     try{
       const d=JSON.parse(value);
       if(Number.isSafeInteger(d?.serial)&&d.serial>0&&d.prefs&&typeof d.prefs.simulation==='boolean'&&
          Object.hasOwn(events,d.prefs.mode)&&Array.isArray(d.styles)&&d.styles.length===cars.length&&
          Number.isInteger(d.model)&&Number.isInteger(d.course)&&cars[d.model]&&tracks[d.course]&&
          d.styles.every(s=>Number.isInteger(s?.paint)&&s.paint>=0&&s.paint<6&&
            Number.isInteger(s.rim)&&s.rim>=0&&s.rim<3))profiles.push(d);
     }catch{}
     blocked=true;
   }
   driver=profiles.sort((a,b)=>b.serial-a.serial)[0];
   if(driver){blocked=false;model=driver.model;course=driver.course}
   else{
     const legacy=(t,c)=>{
       const raw=saved('kestrel-setup-'+t.id+'-'+c.id);
       try{return JSON.parse(raw)}catch{return null}
     };
     const last=legacy(tracks[course],cars[model]);
     // Never rank ambiguous appearance values by arbitrary circuit order.
     const styles=cars.map((c,i)=>{
       const options=tracks.map(t=>legacy(t,c)).filter(Boolean);
       const value=i===model?last:options.every(s=>s.paint===options[0].paint&&s.rim===options[0].rim)?options[0]:null;
       return {paint:Number.isInteger(value?.paint)&&value.paint>=0&&value.paint<6?value.paint:0,
               rim:Number.isInteger(value?.rim)&&value.rim>=0&&value.rim<3?value.rim:0};
     });
     driver={serial:0,prefs:validated(last),styles};
     blocked||=sessionOnly();
   }
 }
 prefs=validated({...driver.prefs,...driver.styles[model]});
 loaded=true;
}
function commitDriver(){
 if(!loaded||!ready||playback)return;
 const {paint,rim,...common}=prefs;
 if(course!==0&&driver.prefs.mode==='crash'&&common.mode==='drive')common.mode='crash';
 const prior=JSON.stringify(driver);
 driver.styles[model]={paint,rim};
 Object.assign(driver,{model,course,prefs:common});
 if(!blocked&&(prior!==JSON.stringify(driver)||!driver.serial||sessionOnly())){
   const serial=++driver.serial;
   persist('kestrel-driver-'+(serial%2),JSON.stringify(driver));
 }
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)commitDriver()});
addEventListener('pagehide',commitDriver);
const profile={dead:.08,sensitivity:1,triggerMin:.03,triggerMax:1,keyRate:1};
for(const k of Object.keys(profile)){
 const slider=$(k),name='kestrel-input-'+k;
 slider.value=saved(name)??profile[k];
 profile[k]=Number(slider.value);
 slider.oninput=()=>{profile[k]=Number(slider.value);persist(name,slider.value)};
}
function contrast(enabled){
 document.body.classList.toggle('contrast',enabled);
 $('contrast').setAttribute('aria-pressed',String(enabled));
}
contrast(saved('kestrel-contrast')==='true');
$('contrast').onclick=()=>{
 const enabled=!document.body.classList.contains('contrast');
 contrast(enabled);persist('kestrel-contrast',String(enabled));
};
let controller;
function pollPad(){
 let pad;
 try{pad=Array.from(navigator.getGamepads?.()??[]).find(p=>p?.connected&&p.mapping==='standard')}catch{}
 if(controller!=null&&controller!==pad?.index){
   release();if(mode==='race'&&!playback){run?.invalidate('Controller disconnected');pause()}
 }
 controller=pad?.index;
 const values=pad&&calibrate(pad,profile);
 keys.pad=mode==='race'&&!playback?values:null;
 keys.keyRate=profile.keyRate;
 if(!$('setup').hidden&&!$('style').hidden){
   const percent=v=>Math.round(v*100)+'%';
   label('meter',values?'Steer '+percent(values.steer)+'   /   Gas '+percent(values.gas)+'   /   Brake '+percent(values.brake):'Connect a standard gamepad and press a button to test inputs.');
 }
}
// Camera comfort is a device preference, independent of race setup and car.
let stable=false,clean=false,reference=false,viewIndex=0,angle=.84,zoom=1,drag;
const angles=[['Studio',.84],['Front',0],['Profile',-Math.PI/2],['Rear',-Math.PI],['Tail',-3.98]];
function motion(on){
 stable=on;render.setStable(on);
 for(const b of document.querySelectorAll('[data-stable]')){
   b.querySelector('b').textContent=on?'On':'Off';
   b.setAttribute('aria-pressed',on);
 }
}
function switchMotion(){
 motion(!stable);persist('kestrel-stable',String(stable));
 if(mode==='race'){state.notice=stable?'STABLE CAMERA':'DYNAMIC CAMERA';state.noticeTime=1.35}
}
for(const b of document.querySelectorAll('[data-stable]'))b.onclick=switchMotion;
function showStudio(){
 // Reserve room at the nose and tail, including after leaving a zoomed shot.
 zoom=Math.min(zoom,clean?1.07:1.045);
 render.setShowcase(angle,zoom,clean);
 $('angle').querySelector('b').textContent=viewIndex<0?'Orbit':angles[viewIndex][0];
}
function turn(){
 if(!ready||mode!=='garage')return;
 viewIndex=(viewIndex+1)%angles.length;
 angle=angles[viewIndex][1];zoom=1;showStudio();
}
function photograph(hide,card=false){
 if(!ready||layoutActive||mode==='pause')return;
 clean=hide;reference=card;drag=null;
 $('materials').hidden=!card;
 $('garage').hidden=hide||mode!=='garage';
 $('race').hidden=hide||mode!=='race';
 $('scene').classList.toggle('clean',hide);
 if(mode==='garage'){
   render.setCalibration(card);showStudio();
 }else if(hide){
   // Hidden touch buttons may lose pointer capture. Never strand a pedal.
   touches.clear();sync();
 }
}
$('angle').onclick=turn;
$('photo').onclick=$('hide').onclick=()=>photograph(true);
$('reference').onclick=()=>photograph(true,true);
$('inspect').onclick=()=>{setup(false);photograph(true,true)};
$('return').onclick=()=>photograph(false);
function orbitControl(surface){
 surface.onpointerdown=e=>{
   if(!e.isPrimary||e.button!==0||!ready||reference||(!clean&&surface===$('scene')))return;
   drag={id:e.pointerId,x:e.clientX,angle,moved:false};
   surface.setPointerCapture(e.pointerId);
 };
 surface.onpointermove=e=>{
   if(!drag||drag.id!==e.pointerId||mode!=='garage')return;
   const dx=e.clientX-drag.x;
   if(!drag.moved&&Math.abs(dx)<5)return;
   drag.moved=true;angle=drag.angle-dx/innerWidth*6.28;viewIndex=-1;showStudio();
 };
 surface.onpointerup=e=>{
   if(!drag||drag.id!==e.pointerId)return;
   if(!drag.moved){if(clean)photograph(false);else turn()}
   drag=null;
 };
 surface.onlostpointercapture=surface.onpointercancel=()=>{drag=null};
 surface.onwheel=e=>{
   if(!ready||mode!=='garage'||reference||e.ctrlKey)return;
   e.preventDefault();
   zoom=Math.max(.84,zoom*Math.exp(-e.deltaY*.0008));
   showStudio();
 };
}
orbitControl($('orbit'));orbitControl($('scene'));
let driverCam=[0,1,2,3].includes(+saved('kestrel-camera'))?+saved('kestrel-camera'):0;
function setCamera(index){
 camera=index;
 if(!playback){driverCam=index;persist('kestrel-camera',String(index))}
 const name=['Close chase','High chase','Bonnet','Cinematic'][index];
 $('view').textContent=index===3?'CINE':'CAM '+(index+1);
 $('view').title=name+' · Change camera (V)';
}
function validated(src){
 const p={...defaults};
 for(const k of Object.keys(p))if(typeof p[k]==='boolean'&&typeof src?.[k]==='boolean')p[k]=src[k];
 if(Object.hasOwn(events,src?.mode)&&(src.mode!=='crash'||course===0))p.mode=src.mode;
 for(const [k,n] of [['rim',3],['paint',violet()?6:5]])if(Number.isInteger(src?.[k])&&src[k]>=0&&src[k]<n)p[k]=src[k];
 return p;
}
function savePrefs(){
 commitDriver();
 render.customize(prefs.paint,prefs.rim);
 $('feel').textContent=prefs.simulation?'Simulation':'Arcade';
 const t=tracks[course],c=cars[model];
 $('event').textContent=events[prefs.mode]+(prefs.mode==='cup'?' · '+stamp(target(t,c))+' · '+medals(tracks,c).filter(Boolean).length+'/9':'');
 showBoard('garageCup',prefs.mode==='cup');
}
function official(ms){
 return Math.floor(ms/60000)+':'+pad(Math.floor(ms/1000)%60)+'.'+pad(ms%1000,3);
}
function showBoard(id,show){
 const board=$(id);board.hidden=!show;
 if(!show)return;
 board.replaceChildren();
 const t=tracks[course];
 const add=(cells,cls='')=>{
   const row=document.createElement('div');row.className=cls;
   for(const text of cells){const cell=document.createElement('span');cell.textContent=text;row.append(cell)}
   board.append(row);
 };
 add(['CUP','BEST','TARGET','GAP','MEDAL'],'head');
 let info='Selected car · No Cup lap yet';
 for(const [i,c] of cars.entries()){
   const r=cupRow(t,c);
   add([c.name,r.best?official(r.best):'—',official(r.goal),r.best?(r.gap>0?'+':'')+(r.gap/1000).toFixed(3):'—',
     r.won?'Won':r.previous?'Prior':r.best?'Open':'No lap'],i===model?'picked':'');
   if(i===model&&r.best){
     const [mode,manual,abs,tc,esc]=r.setup.split('/');
     info='Best · '+(mode==='sim'?'Simulation':'Arcade')+' · '+(+manual?'Manual':'Auto')+
       ' · '+['ABS','TC','ESC'].filter((_,i)=>+[abs,tc,esc][i]).join(' / ').replace(/^$/,'No assists');
   }
 }
 const note=document.createElement('small');note.textContent=info;board.append(note);
}
function graphicsNote(){
 const stats=render.getStats();
 const status=quality===4?' · '+stats.gpuStatus+'. Fixed scale. Only shadows and water adapt to GPU time.':'';
 label('graphicsNote','Scene '+stats.width+' × '+stats.height+' · Display '+stats.outputWidth+' × '+stats.outputHeight+status);
}
function applyQuality(q){
 quality=q;render.setQuality(q);nextFrame=0;
 $('quality').textContent='Graphics · '+graphics[quality];
 $('graphics').querySelector('b').textContent=graphics[quality];
 graphicsNote();
 persist('kestrel-render',String(q));
}
function setupWeather(){
 const settings=['kestrel-harbour-rain','kestrel-reduced-lens'];
 const values=settings.map(key=>saved(key)==='true');
 const buttons=[$('rain'),$('lens')];
 function refresh(){
   render.setWeather(...values);
   buttons.forEach((b,i)=>{
     b.querySelector('b').textContent=values[i]?'On':'Off';
     b.setAttribute('aria-pressed',values[i]);
   });
 }
 buttons.forEach((b,i)=>b.onclick=()=>{
   values[i]=!values[i];
   persist(settings[i],String(values[i]));
   refresh();
 });
 refresh();
}
function changeEvent(){
 const modes=course===0?['drive','timed','crash','cup']:['drive','timed','cup'];
 prefs.mode=modes[(modes.indexOf(prefs.mode)+1)%modes.length];
 savePrefs();
}
function selectTab(id){
 if(id==='style')graphicsNote();
 for(const tab of document.querySelectorAll('[data-tab]'))tab.setAttribute('aria-pressed',String(tab.dataset.tab===id));
 for(const page of document.querySelectorAll('.setupBody'))page.hidden=page.id!==id;
 $('setupMain').scrollTop=0;
}
function sheet(){
 const c=cars[model],t=tracks[course],stats=summary(t,c,prefs),wins=medals(tracks,c);
 const event=events[prefs.mode],all=summary(t,c),m=mastery(t,c,prefs),unlocked=violet();
 $('swatches').lastElementChild.disabled=!unlocked;
 label('violetNote',unlocked?'Violet unlocked for '+c.name+'.':'Earn Precision and Pace at one circuit with this car to unlock Violet.');
 const values={ghost:!prefs.ghost?'Off':prefs.paceGhost?'2% faster':'Best',simulation:prefs.simulation?'Simulation':'Arcade',mode:events[prefs.mode],
  manual:prefs.manual?'Manual':'Auto',rim:finishes[prefs.rim],sound:audioOn?'On':'Off'};
 $('setupTitle').textContent=c.name+'  /  '+t.name+'  ·  '+(stats.best?'Best '+stamp(stats.best):'No scored laps')+(stats.legacy?' · Legacy '+stamp(stats.legacy):'');
 for(const b of document.querySelectorAll('[data-pref]')){
   const k=b.dataset.pref;
   b.querySelector('b').textContent=values[k]??(prefs[k]?'On':'Off');
 }
 for(const b of $('swatches').children)b.setAttribute('aria-pressed',String(+b.dataset.paint===prefs.paint));
 $('setupNote').textContent=(prefs.simulation?'You control entry speed. ':'Arcade helps brake and hold a bend. Steer and tap Drift or Space to slide. ')+
  (prefs.mode==='cup'?'Match or beat '+stamp(target(t,c))+' here to earn a Cup win. For Precision, centre the car at both marked exits and avoid the barriers. Pace target '+official(millis(paceTarget(t,c,prefs)))+'. ':prefs.mode==='crash'?'Aim for the barrier on Alpine Ring. ':prefs.mode==='timed'?'Improve your personal best. Benchmark '+stamp(benchmark(t,c))+'. ':prefs.simulation?'Steer at speed and tap Drift or Space to slide. ':'')+
  (prefs.manual?'Shift with + / − or Page Up / Down.':prefs.simulation?'Countersteer to recover.':'Release steering to recover.');
 label('standing','Cup  '+wins.filter(Boolean).length+' / '+tracks.length+'   ·   '+event+' best  '+
   (stats.best?stamp(stats.best):'—')+'   ·   Overall  '+(all.best?stamp(all.best):'—'));
 label('mastery','Precision '+(m.precision?'✓':'○')+'  ·  Both exits within 3 m of centre, no wall contact.   Pace '+
   (m.pace?'✓':'○')+'  ·  '+(prefs.simulation?'Simulation ':'Arcade ')+official(millis(paceTarget(t,c,prefs)))+'.');
 $('cupList').replaceChildren(...tracks.map((track,i)=>{
   const tag=document.createElement('span');tag.textContent=track.name+(cupRow(track,c).previous?' · Prior win':'');
   tag.classList.toggle('won',wins[i]);return tag;
 }));
 const last=clip(t,c),pinned=clip(t,c,true);
 $('watch').disabled=!last.duration;
 $('watchPinned').disabled=!pinned.duration;
 $('pin').disabled=!last.clean;
 label('pin',pinned.duration?'Replace pinned lap':'Pin clean Cup lap');
 $('clipDetails').replaceChildren();
 for(const [name,item,pin] of [['Last drive',last,false],['Pinned lap',pinned,true]]){
   if(!item.duration&&!item.error)continue;
   const line=document.createElement('div'),discard=document.createElement('button');
   line.textContent=name+' · '+(item.error||events[item.mode]+' · '+(item.simulation?'Simulation':'Arcade')+' · '+stamp(item.duration));
   discard.textContent='Discard';discard.onclick=()=>{discardClip(t,c,pin);sheet()};
   line.append(discard);$('clipDetails').append(line);
 }
 $('history').replaceChildren(...history(t,c).map(row=>{
   const b=document.createElement('button'),action=document.createElement('b');
   b.textContent=new Date(row.at).toLocaleDateString()+' · '+(events[row.mode]||'Drive')+' · '+stamp(row.duration)+' · '+(row.laps||0)+' laps'+(row.practice?.length?' · Practice · '+row.practice.at(-1)?.reason:'');
   action.textContent='Use setup';b.append(action);
   b.onclick=()=>{prefs=validated(row.settings);savePrefs();sheet();selectTab('driving')};return b;
 }));
 if(!$('history').children.length)$('history').textContent='Return to the garage after a drive to watch it here.';
}
function setup(open){
 if(!ready||mode!=='garage')return;
 $('setup').hidden=!open;
 $('garage').inert=open;
 if(open){sheet();selectTab('driving');$('done').focus()}
 else{savePrefs();$('tune').focus()}
}
for(const b of document.querySelectorAll('[data-tab]'))b.onclick=()=>selectTab(b.dataset.tab);
for(const b of document.querySelectorAll('[data-pref]'))b.onclick=()=>{
 const k=b.dataset.pref;
 if(k==='mode')changeEvent();
 else if(k==='ghost'){
   // Cycle independently of lap eligibility or handling settings.
   if(!prefs.ghost){prefs.ghost=true;prefs.paceGhost=false}
   else if(!prefs.paceGhost)prefs.paceGhost=true;
   else prefs.ghost=prefs.paceGhost=false;
 }
 else if(k==='rim')prefs.rim=(prefs.rim+1)%finishes.length;
 else if(k==='sound'){audioOn=!audioOn;persist('kestrel-tyres',String(audioOn))}
 else prefs[k]=!prefs[k];
 savePrefs();sheet();
};
for(const [i,name] of ['Factory','Cobalt','Saffron','Pearl','Emerald','Violet'].entries()){
 const b=document.createElement('button');b.dataset.paint=i;b.title=name;b.setAttribute('aria-label',name);
 b.style.background=['linear-gradient(130deg,#e24e27 50%,#8997ba 50%)','#1860ed','#ffc32a','#eff4fa','#129463','#893bc7'][i];
 b.onclick=()=>{prefs.paint=i;savePrefs();sheet()};
 $('swatches').append(b);
}
$('layout').onclick=()=>{
 layoutActive=true;$('setup').hidden=true;$('garage').hidden=true;$('race').hidden=false;
 $('shifts').hidden=!prefs.manual;$('telemetry').hidden=true;$('drifting').hidden=true;
 editControls(()=>{
   layoutActive=false;$('race').hidden=true;$('garage').hidden=false;$('setup').hidden=false;
   restoreControls();sheet();selectTab('style');
 });
};
$('nextEvent').onclick=async()=>{
 const i=nextCup(tracks,cars[model]);
 setup(false);course=i;await load();
 if(ready){prefs.mode='cup';savePrefs()}
};
$('watch').onclick=()=>{setup(false);start(true)};
$('watchPinned').onclick=()=>{setup(false);start(true,false,true)};
$('pin').onclick=()=>{if(pinLap(tracks[course],cars[model]))sheet()};
$('pinResult').onclick=()=>{
 if(pinLap(tracks[course],cars[model])){
   $('pinResult').disabled=true;label('pinResult','Pinned');
 }
};
$('watchResult').onclick=()=>start(true);
$('done').onclick=()=>setup(false);
$('tune').onclick=()=>setup(true);
$('event').onclick=()=>{if(ready)changeEvent()};
$('quality').onclick=$('graphics').onclick=()=>applyQuality((quality+1)%graphics.length);
window.kestrelThermal=level=>render?.setThermal(level);
window.kestrelBack=()=>{
 if(clean){photograph(false);return true}
 if(layoutActive){closeControls();return true}
 if(!$('setup').hidden){setup(false);return true}
 if(mode==='race'){pause();return true}
 if(mode==='pause'||mode==='result'){garage();return true}
 return false;
};
function shiftGear(delta){
 if(mode==='race'&&prefs.manual&&!playback)shift(state,delta);
}
$('up').onclick=()=>shiftGear(1);
$('down').onclick=()=>shiftGear(-1);
function showDriveControls(){
 $('race').classList.toggle('replaying',!!playback);
 $('transport').hidden=!playback;
 $('steering').hidden=$('pedals').hidden=!!playback;
 $('shifts').hidden=!prefs.manual||!!playback;
 $('telemetry').hidden=!prefs.telemetry;
}
function finishRun(){
 if(run){run.finish(state);run=null}
 playback=watching=drill=null;feedback(null);
}
addEventListener('pagehide',()=>{if(mode!=='garage')garage()});
function change(next){
 if(clean)photograph(false);
 mode=next;release();bank=previous=hudAge=frameCount=frameSeconds=0;nextFrame=0;
 if(next==='race')$('fps').textContent='';
 else feedback(null);
 $('garage').hidden=mode!=='garage';
 $('race').hidden=mode!=='race';
 $('paused').hidden=mode!=='pause';
 $('result').hidden=mode!=='result';
 if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
}
function seek(seconds){
 if(!playback)return;
 playTime=Math.min(watching.duration,Math.max(0,seconds));
 Object.assign(state,playback(playTime),{cut:true});
 $('seek').value=playTime;
 hud();
}
$('seek').oninput=()=>seek(+$('seek').value);
$('restartClip').onclick=()=>seek(0);
$('jump1').onclick=()=>seek(watching.gates[0]);
$('jump2').onclick=()=>seek(watching.gates[1]);
function speedControl(slow,freeze){
 halfSpeed=slow;held=freeze;
 label('slow',halfSpeed?'½×':'1×');
 $('slow').setAttribute('aria-pressed',String(halfSpeed));
 label('freeze',held?'Play':'Hold');
}
$('slow').onclick=()=>speedControl(!halfSpeed,held);
$('freeze').onclick=()=>speedControl(halfSpeed,!held);
function start(watch=false,resetting=false,pinned=false,sector=null){
 if(!ready||!$('rotate').hidden||layoutActive||!$('setup').hidden)return;
 if(clean)photograph(false);
 if(resetting)run?.invalidate('Reset');
 finishRun();
 const t=tracks[course],car=cars[model];
 if(watch){
   watching=clip(t,car,pinned);
   if(!watching.duration){garage();return}
   playback=watching.play;
   $('seek').max=watching.duration;$('seek').value=0;
   $('jump1').disabled=!watching.gates[0];$('jump2').disabled=!watching.gates[1];
   speedControl(false,false);
 }else if(sector!==null){
   drill=practice(t,sector);
 }else {
   run=begin(t,car,prefs);
   persist('kestrel-last',JSON.stringify([course,model]));
 }
 setCamera(playback?3:driverCam);
 playTime=0;impact=null;state=drill?rollingStart(t,drill.approach):reset();
 state.crashTest=course===0&&(watch?watching.mode:prefs.mode)==='crash';
 change('race');showDriveControls();restoreControls();
 enableAudio(audioOn);
 const pins=!playback&&prefs.mode==='cup'?gates[t.id].map(d=>{
   const seg=t.segments.find(v=>d>=v.distance&&d<=v.distance+v.length);
   const [x,y]=t.xy([seg.x+(d-seg.distance)*seg.dx,seg.z+(d-seg.distance)*seg.dz]);
   return '<circle r="4" fill="#ffba64" stroke="#0e1621" cx="'+x+'" cy="'+y+'"/>';
 }).join(''):'';
 $('map').innerHTML=t.map+pins+'<circle id="marker" r="6" stroke="#fff" stroke-width="2" fill="#ff5522"/>';
 best=summary(t,car,prefs).best;
 if(prefs.ghost&&run?.missingGhost){state.notice='GHOST UNAVAILABLE · SET A NEW BEST';state.noticeTime=4}
 else if(run&&prefs.ghost&&prefs.paceGhost){
   state.notice=best?'RIVAL  '+stamp(best*.98):'SET A BEST TO RACE YOUR RIVAL';state.noticeTime=4;
 }
 hud();
}
function garage(){
 finishRun();change('garage');state=reset();savePrefs();
 showDriveControls();
 $('message').textContent='';
}
function pause(){
 if(mode==='race'){
   label('pauseTitle',playback?'Replay paused':drill?'Practice · S'+(drill.sector+1):events[prefs.mode]+' paused');
   label('pauseTrack',tracks[course].name+'  /  '+cars[model].name);
   change('pause');
 }
 else if(mode==='pause'&&$('rotate').hidden){change('race');enableAudio(audioOn)}
}
$('go').onclick=()=>start();
function retry(){
 if(playback){seek(0);speedControl(halfSpeed,false)}
 else start(false,true,false,drill?.sector??null);
}
$('reset').onclick=retry;
$('view').onclick=()=>setCamera((camera+1)%(playback?4:3));
$('pause').onclick=$('resume').onclick=pause;
$('leave').onclick=garage;
addEventListener('blur',()=>{release();if(mode==='race')pause()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='race')pause()});
function toggle(k){
 if(k!=='telemetry')run?.invalidate('Rules changed');
 prefs[k]=!prefs[k];savePrefs();showDriveControls();restoreControls();
 const words={abs:'ABS',tc:'TRACTION',stability:'STABILITY',manual:'MANUAL',telemetry:'TELEMETRY'};
 state.notice=words[k]+(prefs[k]?' ON':' OFF');state.noticeTime=1.2;
}
addEventListener('keydown',e=>{
 const k=e.code;
 if(e.ctrlKey||e.altKey||e.metaKey)return;
 if(k==='F6')e.preventDefault();
 if(layoutActive){if(k==='Escape')closeControls();return}
 if(k==='KeyZ'&&ready&&!e.repeat){switchMotion();return}
 if(!$('setup').hidden){
   if(k==='Escape'){e.preventDefault();setup(false)}
   return;
 }
 if(bindings[k]||['F2','Enter','F8','PageUp','PageDown','Tab'].includes(k))e.preventDefault();
 if(e.repeat)return;
 if(mode==='result'){
   if(k==='Enter')$('advance').click();
   if(k==='KeyR')retry();
   if(k==='F2'||k==='Escape')garage();
   return;
 }
 if(k==='F6'){photograph(!clean);return}
 if(clean&&k==='Escape'){photograph(false);return}
 if(mode==='garage'){
   if(k==='KeyL'){photograph(!reference,!reference);return}
   if(reference)return;
   if(k==='KeyQ'){turn();return}
   if(clean&&k==='Tab'){photograph(false);return}
   if(k==='Tab')setup(true);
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
 if(k==='KeyR')retry();
 if(playback)return;
 if(k==='PageUp'||k==='Equal')shiftGear(1);
 if(k==='PageDown'||k==='Minus')shiftGear(-1);
 const pref={KeyM:'manual',KeyB:'abs',KeyJ:'tc',KeyK:'stability',F8:'telemetry'}[k];
 if(pref&&(!drill||pref==='telemetry'))toggle(pref);
 if(bindings[k]){keyboard.set(k,bindings[k]);sync()}
});
addEventListener('keyup',e=>{keyboard.delete(e.code);sync()});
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
 $('rev').style.setProperty('--rpm',Math.min(100,s.rpm/68)+'%');
 label('gear',s.reverse||s.speed<-.1?'R':String(s.gear));
 label('speed',String(speed));
 label('time',stamp(s.time));
 const name=events[watching?.mode??prefs.mode].toUpperCase();
 label('title',(playback?'REPLAY · ':drill?'PRACTICE S'+(drill.sector+1)+' · ':'')+name+' · '+track.name.toUpperCase());
 if(playback){
   label('time',stamp(playTime));label('record',stamp(watching.duration)+' TOTAL');
   $('seek').value=playTime;
 }else if(drill){
   label('record',s.time?'REF  '+stamp(finishCard.reference?.[selected]??finishCard.sectors[selected]):'ROLLING START');
 }else{
   const trial=prefs.mode==='timed',delta=trial?run?.delta(s.distance):null;
   const faster=prefs.ghost&&prefs.paceGhost&&!run?.missingGhost&&!run?.reason;
   const lead=trial?(best?'PB '+stamp(best)+(delta!=null?'  ~'+(delta>0?'+':'')+delta.toFixed(2):''):'BENCHMARK '+stamp(benchmark(track,cars[model]))):
     prefs.mode==='cup'?'CUP '+official(millis(target(track,cars[model]))):'LAP '+pad(s.lap);
   label('record',lead+(!trial&&best?(faster?'  ·  RIVAL  '+stamp(best*.98):'  ·  BEST  '+stamp(best)):''));
 }
 const left=run?.gate-s.distance;
 const showExit=prefs.mode==='cup'&&!run?.reason&&left>0&&left<=120;
 $('exitHint').hidden=!showExit;
 if(showExit){
   const lane=track.segments[s.nearest];
   const offset=(s.x-lane.x)*lane.dz-(s.z-lane.z)*lane.dx;
   $('exitHint').classList.toggle('aligned',Math.abs(offset)<=3);
   label('exitHint',(Math.abs(offset)<=3?'ON LINE':offset>0?'← LEFT':'RIGHT →')+'   ·   '+Math.ceil(left)+' M');
 }
 const approachingIce=track.id==='alpine'&&s.distance>=685&&s.distance<780;
 const hint=s.crashTest&&s.distance<40?'AIM FOR THE BARRIER':s.absActive?'ABS':s.tcActive?'TC':s.stabilityActive?'STABILITY':s.cornerAssist?'CORNER ASSIST':'';
 label('message',impact||(run?.reason?'PRACTICE · '+run.reason:'')|| (s.noticeTime>0?s.notice:approachingIce?'ICE AHEAD':s.ice?'ICE':!s.drifting?hint:''));
 $('drifting').hidden=!s.drifting;
 if(s.drifting)label('drifting','DRIFT  '+Math.round(Math.abs(s.slip))+'°');
 if(prefs.telemetry){
   label('slip','SLIP   '+s.slip.toFixed(1)+'°');
   label('heat','BRAKES   '+Math.round(s.brakeTemp)+' °C');
   label('force',s.lateralG.toFixed(2)+' G   ·   '+Math.round(s.rpm)+' RPM');
   $('grip').style.setProperty('--grip',Math.round(s.grip*100)+'%');
 }
}
$('again').onclick=retry;
$('train').onclick=()=>start(false,false,false,selected);
$('returnGarage').onclick=garage;
$('advance').onclick=async()=>{
 if(drill){start();return}
 garage();course=nextCup(tracks,cars[model]);await load();
 if(ready){prefs.mode='cup';savePrefs();start()}
};
function drawSectors(card){
 const strip=$('splits');
 const signed=d=>(d>0?'+':'')+d.toFixed(2)+' s';
 strip.replaceChildren(...(card.sectors||[]).map((time,i)=>{
   const cell=document.createElement('button'),value=document.createElement('strong');
   const delta=card.deltas?.[i],comparison=document.createElement('small');
   cell.textContent='S'+(i+1)+(i===card.loss&&delta>0?' · Most lost':'');
   value.textContent=time.toFixed(2)+' s';
   comparison.textContent=delta==null?'First reference':'Best '+card.reference[i].toFixed(2)+'  /  '+signed(delta);
   comparison.className=delta>0?'loss':delta<0?'gain':'';
   cell.append(value,comparison);
   cell.setAttribute('aria-pressed',String(i===selected));
   cell.onclick=()=>{selected=i;drawSectors(card)};
   return cell;
 }));
 label('train','Practise S'+(selected+1));
}
function practiceResult(result){
 const ref=finishCard.reference?.[selected]??finishCard.sectors[selected];
 const gain=ref-result.time;
 label('cupStatus','SECTOR PRACTICE   /   '+tracks[course].name.toUpperCase());
 label('outcome',result.reason||'S'+(selected+1)+'  ·  '+stamp(result.time));
 label('gap',result.reason?'Retry from the rolling approach.':Math.abs(gain).toFixed(2)+' s '+
   (gain>=0?'ahead of':'behind')+' reference '+stamp(ref));
 showBoard('finishCup',false);
 label('challenge','Practice leaves Cup times, medals and recordings unchanged.');
 $('splits').replaceChildren();
 $('watchResult').hidden=$('pinResult').hidden=$('train').hidden=true;
 label('advance','Return to Cup');
 change('result');
}
function lap(result){
 const finish=run.lap(result,state);
 if(!finish)return;
 const {reason,time,medal,pb,sectors}=finish;
 best=finish.best;
 const car=cars[model],gap=prefs.mode==='cup'?(millis(time)-millis(target(tracks[course],car)))/1000:time-benchmark(tracks[course],car);
 state.notice=reason?'PRACTICE · '+reason:(pb?'BEST LAP  ':gap<=0&&prefs.mode==='timed'?'TARGET BEATEN  ':'LAP  ')+stamp(time);
 state.noticeTime=4;
 if(prefs.mode!=='cup'){
   if(sectors)state.notice+='  ·  S3 '+sectors[2].toFixed(2);
   return;
 }
 const wins=medals(tracks,car).filter(Boolean).length;
 finishCard=finish;selected=finish.loss??0;
 label('cupStatus',tracks[course].name.toUpperCase()+'  /  '+car.name.toUpperCase()+'   /   CUP   '+wins+' OF '+tracks.length);
 label('outcome',reason?'Practice · '+reason:(medal?'New medal':gap<=0?'Target beaten':'Try again')+' · '+official(millis(time)));
 label('gap',(reason?'No score':Math.abs(gap).toFixed(3)+(gap>0?' s to gain':' s under target'))+(best?'   /   Best '+official(millis(best)):''));
 showBoard('finishCup',true);drawSectors(finish);
 const item=clip(tracks[course],car);
 $('train').hidden=!sectors;$('watchResult').hidden=!item.duration;
 $('pinResult').hidden=!item.clean;$('pinResult').disabled=false;
 label('pinResult',clip(tracks[course],car,true).duration?'Replace pin':'Pin lap');
 label('challenge',reason?'':'Precision '+(finish.precision?'✓':'○')+'   ·   Pace '+(finish.pace?'✓':'○')+'  '+
   official(millis(paceTarget(tracks[course],car,prefs)))+(finish.unlock?'   ·   Violet unlocked':''));

 label('advance',(wins===tracks.length?'Improve ':'Next · ')+tracks[nextCup(tracks,car)].name);
 change('result');
}
function simulate(dt){
 if(playback){
   const sample=playback(playTime);
   if(!sample){garage();return}
   Object.assign(state,sample);
   state.noticeTime=Math.max(0,state.noticeTime-dt);
   if(!held)playTime+=dt*(halfSpeed?.5:1);return;
 }
 if(impact)return;
 const t=tracks[course],c=cars[model];
 bank+=dt;
 while(bank>=1/120){
   const result=step(state,t,c,keys,1/120,prefs);
   if(state.kick>0&&!state.pulsed){
     state.pulsed=true;
     if(navigator.userActivation?.hasBeenActive)navigator.vibrate?.(Math.round(12+45*state.kickStrength));
   }else if(!state.kick)state.pulsed=false;
   bank-=1/120;
   if(state.crashTest&&state.distance>=65.3&&state.distance<70.7){
     const a=68/400,side=(state.x-400*(1-Math.cos(a)))*Math.cos(a)-(state.z-400*Math.sin(a))*Math.sin(a);
     if(Math.abs(side)<3.36){
       impact='IMPACT  '+Math.round(Math.abs(state.speed)*3.6)+' KM/H  ·  '+Math.round(.0005*c.mass*state.speed**2)+' kJ';
       state.speed=state.spin=state.slip=0;state.drifting=false;state.braking=true;
     }
   }
   if(drill){
     const score=drill.tick(state,1/120);
     if(score){practiceResult(score);break}
     continue;
   }
   run.tick(state,1/120);
   if(result)lap(result);
   if(impact||mode!=='race')break;
 }
}
function frame(now){
 pollPad();
 $('unsaved').hidden=!blocked&&!sessionOnly();
 if(quality===3||render?.limitFrames()){
   if(now+.3<nextFrame){requestAnimationFrame(frame);return}
   nextFrame=(nextFrame&&now-nextFrame<34?nextFrame:now)+1000/30;
 }
 const elapsed=previous?(now-previous)/1000:0;
 const dt=Math.min(.125,elapsed);
 previous=now;
 if(ready&&mode!=='result'&&mode!=='pause'&&!document.hidden&&$('rotate').hidden){
   if(mode==='race'){
     simulate(dt);
     if(mode==='race'){
       feedback(state);
       hudAge+=elapsed;
       if(hudAge>=1/30-.0005){hud();hudAge=Math.max(0,hudAge-1/30)%(1/30)}
       if(elapsed>0){frameSeconds+=elapsed;frameCount++}
       if(frameSeconds>=1&&frameCount>1){
         const rate=frameCount/frameSeconds;
         const count=rate<1?'<1 FPS':Math.round(rate)+' FPS';
         if(quality===4){
           const stats=render.getStats();
           label('fps',count+' · '+(stats.thermal>=1?'Thermal':stats.gpuStatus.startsWith('Fixed')?'Fixed':'GPU '+stats.trim+'/2'));
         }else label('fps',count);
         frameSeconds=frameCount=0;
       }
     }
   }
   render.draw(state,dt,mode==='garage'&&!layoutActive,camera);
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
addEventListener('resize',()=>{orientation();if(!layoutActive)restoreControls()});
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
 render=await import('./render.js?v=1.10.0');
 $('scene').addEventListener('webglcontextlost',e=>{e.preventDefault();fail('WebGL context lost')});
 render.setThermal(window.kestrelThermalStatus??-1);
 motion(saved('kestrel-stable')==='true');
 setupWeather();
 audioOn=saved('kestrel-tyres')==='true';
 const q=Number(saved('kestrel-render'));
 applyQuality(Number.isInteger(q)&&q>=0&&q<graphics.length?q:0);
 $('quality').disabled=false;
 loading('READING CIRCUITS');
 await Promise.all(tracks.map(async t=>{
   t.path=await (await fetch('assets/'+t.id+'.json?v=1.10.0')).json();
   bakeRoute(t);t.map=mapView(t);
 }));
 for(const [i,t] of tracks.entries()){
   const button=t.button=document.createElement('button');
   button.className='track';
   button.style.setProperty('--thumbnail','url("assets/'+t.id+'.jpg?v=1.10.0")');
   button.innerHTML='<svg viewBox="0 0 140 122">'+t.map+'</svg><div><b>'+t.name+
    '</b><small><span class="type">'+t.type+' · </span>'+(t.length/1000).toFixed(2)+' km</small></div>';
   button.onclick=()=>choose(model,i);
   $('tracks').append(button);
 }
 try{
   const [t,c]=JSON.parse(saved('kestrel-last')||'[]');
   if(Number.isInteger(t)&&Number.isInteger(c)&&tracks[t]&&cars[c]){course=t;model=c}
 }catch{}
 restoreDriver();await load();requestAnimationFrame(frame);
}
init().catch(fail);

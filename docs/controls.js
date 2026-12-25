// A saved coordinate is a fraction of the space left after subtracting
// the control's own dimensions and the device's safe insets.
const storageKey='kestrel-touch-layout-v1';
const groups=[
  ['Steering','left','right'],
  ['Pedals','brake','gas'],
  ['Drift','hand']
];
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const valid=p=>p&&[p.x,p.y,p.scale].every(Number.isFinite);
let saved=[],editor=null,placed=[],bounds;
try{
  const value=JSON.parse(localStorage.getItem(storageKey));
  if(Array.isArray(value))saved=value.slice(0,groups.length).map(p=>valid(p)?p:null);
}catch{}

function measure(){
  const race=document.getElementById('race'),hidden=race.hidden;
  // The garage can be open during a resize. Measure the original responsive
  // CSS synchronously, before any of the fixed positions are applied.
  race.hidden=false;
  try{
    const buttons=groups.map(([, ...keys])=>keys.map(key=>race.querySelector('[data-key="'+key+'"]')));
    for(const group of buttons)for(const button of group){
      for(const prop of ['position','top','bottom','left','right','transform','transform-origin'])
        button.style.removeProperty(prop);
    }
    const box=race.getBoundingClientRect();
    const probe=document.createElement('div');
    probe.style.cssText='position:fixed;inset:calc(var(--top) + 54px) max(8px,env(safe-area-inset-right)) var(--foot) max(8px,env(safe-area-inset-left))';
    race.append(probe);
    const {left,right,top,bottom,width,height}=probe.getBoundingClientRect();
    bounds={left,right,top,bottom,width,height};probe.remove();
    // Keep the speedometer and optional manual shift paddles accessible.
    // The paddles may be hidden when the garage first opens.
    const speed=race.querySelector('#rev')?.getBoundingClientRect();
    const paddles=race.querySelector('#shifts')?.getBoundingClientRect();
    bounds.obstacles=[speed,paddles?.width?paddles:new DOMRect((box.width-116)/2,box.height-145,116,45)]
      .filter(r=>r?.width);
    bounds.hud=['#map','#timing'].map(id=>race.querySelector(id)?.getBoundingClientRect()).filter(r=>r?.width);
    return buttons.map(group=>{
      const parts=group.map(button=>({button,rect:button.getBoundingClientRect()}));
      const x=Math.min(...parts.map(p=>p.rect.x)),y=Math.min(...parts.map(p=>p.rect.y));
      const w=Math.max(...parts.map(p=>p.rect.right))-x,h=Math.max(...parts.map(p=>p.rect.bottom))-y;
      return {parts,x,y,w,h};
    });
  }finally{race.hidden=hidden}
}

// Look for the nearest unobstructed placement using the edges of each
// obstacle. This also handles an old layout on a smaller phone.
function fit(group,pos,obstacles){
  const min=Math.min(1,Math.max(.85,44/group.h));
  const maximum=Math.min(1.35,bounds.width/group.w,bounds.height/group.h);
  for(let scale=clamp(pos.scale,min,maximum);;scale=Math.max(min,scale-.05)){
    const w=group.w*scale,h=group.h*scale;
    const x=bounds.left+clamp(pos.x,0,1)*(bounds.width-w);
    const y=bounds.top+clamp(pos.y,0,1)*(bounds.height-h);
    const xs=[x,bounds.left,bounds.right-w],ys=[y,bounds.top,bounds.bottom-h];
    for(const r of obstacles){
      xs.push(r.left-w-6,r.right+6);ys.push(r.top-h-6,r.bottom+6);
    }
    let best,score=Infinity;
    for(const left of xs)for(const top of ys){
      if(left<bounds.left||left+w>bounds.right+.01||top<bounds.top||top+h>bounds.bottom+.01)continue;
      const distance=(left-x)**2+(top-y)**2;
      if(distance>=score||obstacles.some(r=>left+w+5>r.left&&left<r.right+5&&top+h+5>r.top&&top<r.bottom+5))continue;
      best={scale,rect:new DOMRect(left,top,w,h)};score=distance;
    }
    if(best)return best;
    if(scale<=min)return null;
  }
}
const relative=(x,y,w,h,scale)=>({
  x:clamp((x-bounds.left)/Math.max(1,bounds.width-w),0,1),
  y:clamp((y-bounds.top)/Math.max(1,bounds.height-h),0,1),scale
});
function place(group,i){
  const {rect:r,scale}=group;
  for(const {button,rect} of group.parts){
    Object.assign(button.style,{
      position:'fixed',right:'auto',bottom:'auto',transformOrigin:'top left',
      transform:'scale('+scale+')',left:r.x+(rect.x-group.x)*scale+'px',top:r.y+(rect.y-group.y)*scale+'px'
    });
  }
  if(editor)Object.assign(editor.handles[i].style,{
    left:r.x+'px',top:r.y+'px',width:r.width+'px',height:r.height+'px'
  });
}

export function restoreControls(){
  const draft=editor?.draft||saved;
  if(!editor&&!draft.some(valid)&&!placed.length)return;
  const measured=measure();
  placed=[];
  if(!editor&&!draft.some(valid))return;
  const obstacles=bounds.obstacles.slice();
  for(const [i,g] of measured.entries()){
    const desired=valid(draft[i])?draft[i]:relative(g.x,g.y,g.w,g.h,1);
    const result=fit(g,desired,obstacles.concat(bounds.hud))||fit(g,desired,obstacles);
    if(!result){placed=[];return} // Leave the native layout on very small screens.
    placed.push(Object.assign(g,result));obstacles.push(result.rect);
  }
  placed.forEach(place);
  if(editor){editor.drag=null;select(editor.active)}
}

function select(i){
  editor.active=i;
  editor.handles.forEach((h,j)=>h.setAttribute('aria-pressed',String(j===i)));
  const size=Math.round((placed[i]?.scale||1)*100);
  editor.slider.min=i===2?95:85;
  editor.slider.value=size;
  editor.caption.textContent=groups[i][0]+' '+size+'%';
}
function move(i,x,y,scale){
  const g=placed[i];
  if(!g)return;
  const obstacles=bounds.obstacles.concat(placed.filter(p=>p!==g).map(p=>p.rect));
  const desired=relative(x,y,g.w*scale,g.h*scale,scale);
  const result=fit(g,desired,obstacles.concat(bounds.hud))||fit(g,desired,obstacles);
  if(!result)return;
  Object.assign(g,result);
  const r=g.rect;
  editor.draft[i]=relative(r.x,r.y,r.width,r.height,g.scale);
  place(g,i);select(i);
}

export function closeControls(){
  if(!editor)return false;
  const {layer,done}=editor;
  layer.remove();editor=null;
  restoreControls();done();
  return true;
}
export function editControls(done){
  if(editor)return;
  const layer=document.createElement('section');
  layer.id='touch-layout';
  layer.setAttribute('role','dialog');
  layer.setAttribute('aria-label','Touch control layout');
  layer.innerHTML=`
    <style>
      #touch-layout{position:fixed;inset:0;z-index:8;background:#07101d4d;touch-action:none}
      #touch-layout nav{position:absolute;top:var(--top);left:50%;transform:translateX(-50%);display:flex;gap:8px;align-items:center;background:#0a101bf7;padding:4px 6px;border-radius:10px;white-space:nowrap}
      #touch-layout strong{font-size:11px;letter-spacing:.08em;color:var(--muted);padding:0 8px}
      #touch-layout label{font-size:12px;font-weight:600;min-width:96px;text-align:center}
      #touch-layout input{accent-color:var(--accent);width:clamp(76px,19vw,190px);height:40px}
      #touch-layout button{padding:0 14px;font-size:12px}
      #touch-layout [data-save]{background:var(--accent);color:#09111b}
      #touch-layout .move{position:absolute;min-height:0;border:1px dashed #fff9;background:transparent;cursor:grab;outline-offset:1px;border-radius:18px}
      #touch-layout .move[aria-pressed=true]{border:2px solid var(--accent);background:#ff683b1a;box-shadow:0 0 0 2px #08122288}
      #touch-layout .move:active{transform:none;cursor:grabbing}
      @media(max-width:750px){#touch-layout strong{font-size:0;padding:0 3px}#touch-layout strong:after{content:'DRAG';font-size:11px}#touch-layout button{padding:0 10px}}
      @media(max-width:535px){#touch-layout strong{display:none}#touch-layout nav{gap:3px}#touch-layout button{padding:0 5px;font-size:11px}#touch-layout label{min-width:0;font-size:11px}}
    </style>
    <nav>
      <strong>DRAG TO MOVE</strong><label for="touch-size"></label>
      <input id="touch-size" type="range" min="85" max="135" step="5" aria-label="Control size">
      <button data-reset>Reset</button><button data-cancel>Cancel</button><button data-save>Save</button>
    </nav>`;
  const slider=layer.querySelector('input');
  editor={layer,done,slider,caption:layer.querySelector('label'),draft:saved.slice(),active:0};
  editor.handles=groups.map(([name],i)=>{
    const handle=document.createElement('button');
    handle.className='move';handle.setAttribute('aria-label','Move '+name);
    handle.onpointerdown=e=>{
      if(!placed[i]||editor.drag)return;
      select(i);
      const r=placed[i].rect;
      editor.drag={id:e.pointerId,x:e.clientX-r.x,y:e.clientY-r.y};
      handle.setPointerCapture(e.pointerId);
    };
    handle.onpointermove=e=>{
      const drag=editor.drag;
      if(drag?.id===e.pointerId)move(i,e.clientX-drag.x,e.clientY-drag.y,placed[i].scale);
    };
    handle.onlostpointercapture=handle.onpointercancel=handle.onpointerup=e=>{
      if(editor?.drag?.id===e.pointerId)editor.drag=null;
    };
    handle.onfocus=()=>select(i);
    layer.append(handle);return handle;
  });
  slider.oninput=()=>{
    const i=editor.active,g=placed[i],scale=Number(slider.value)/100;
    if(g)move(i,g.rect.x+(g.scale-scale)*g.w/2,g.rect.y+(g.scale-scale)*g.h/2,scale);
  };
  layer.querySelector('[data-reset]').onclick=()=>{editor.draft=[];restoreControls()};
  layer.querySelector('[data-cancel]').onclick=closeControls;
  layer.querySelector('[data-save]').onclick=()=>{
    saved=editor.draft;
    try{localStorage.setItem(storageKey,JSON.stringify(saved))}catch{}
    closeControls();
  };
  document.body.append(layer);
  restoreControls();
}

// Frame-time governor. The browser supplies a presentation timestamp on each
// animation callback. Count whole intervals, including missed refreshes.
// Keep the decision independent of the 120 Hz physics tick.
export class FrameBudget {
  level = 0;
  seconds = 0;
  frames = 0;
  late = 0;
  healthy = 0;
  sinceDrop = Infinity;
  stable = 0;
  probeDelay = 5;
  sinceRaise = Infinity;

  clearWindow() {
    this.frames = this.seconds = this.stable = this.late = this.healthy = 0;
  }

  sample(dt) {
    if (!(dt > 0) || dt > .25) {
      this.clearWindow();
      return false;
    }
    // Bound a single GC or shader-compilation stall to a missed refresh.
    // Sustained low rates still trigger the consecutive-late-frame path.
    this.seconds += Math.min(dt, 1/30);
    this.frames++;
    this.sinceRaise += dt;
    this.sinceDrop += dt;
    this.healthy = dt < .0185 ? this.healthy + 1 : 0;
    this.late = dt > .025 ? this.late + 1 : 0;
    // A sudden slowdown should not wait on a window filled with good
    // frames. Leave time to measure the previous resize before the next.
    const emergency = this.late >= 8 && this.sinceDrop > .48;
    if (!emergency && this.seconds < .72) return false;
    const fps = this.frames / this.seconds;
    const previous = this.level;
    // Ignore stale misses when a sustained run of fast frames has already
    // recovered. A single shader compile should not blur an entire lap.
    if (emergency || (fps < 57.5 && this.healthy < 14)) {
      this.level = Math.min(5, this.level + (emergency || fps < 40 ? 2 : 1));
      this.stable = 0;
      this.sinceDrop = this.late = 0;
      // If the last upgrade caused drops, hold the sustainable setting.
      if (this.sinceRaise < 2.5) this.probeDelay = Math.min(60, this.probeDelay * 3);
    } else if (fps >= 59 && this.level) {
      this.stable += this.seconds;
      if (this.stable >= this.probeDelay) {
        this.level--;
        this.stable = this.sinceRaise = 0;
      }
    } else {
      this.stable = 0;
    }
    this.frames = this.seconds = 0;
    return previous !== this.level;
  }
}

// GPU Budget is opt-in. Compare the p95 against the two thresholds by
// counting exceedances. No sorting or allocation in the drawing loop.
export class GpuBudget {
  level=0;
  constructor(){this.clearWindow()}
  clearWindow(){
    this.seconds=this.samples=this.hot=this.warm=this.over=this.cool=0;
    this.status='Measuring';
  }
  sample(ms,dt){
    if(!Number.isFinite(ms)||ms<=0||!(dt>0&&dt<=.1))return false;
    this.seconds+=dt;
    this.samples++;
    // Reject long CPU gaps as evidence of GPU pressure.
    if(ms>14&&ms>=dt*800)this.hot++;
    if(ms>=12)this.warm++;
    if(this.seconds<2-1e-6)return false;
    const enough=this.samples>=30;
    const heavy=enough&&this.hot>this.samples*.05;
    const cool=enough&&this.warm<=this.samples*.05;
    this.over=heavy?this.over+1:0;
    this.cool=cool?this.cool+1:0;
    this.status=heavy?'GPU over budget':cool?'GPU below budget':'Holding';
    this.seconds=this.samples=this.hot=this.warm=0;
    const before=this.level;
    if(this.over>=2){this.level=Math.min(2,this.level+1);this.over=0}
    if(this.cool>=5){this.level=Math.max(0,this.level-1);this.cool=0}
    return this.level!==before;
  }
}

// Query the previous rendered frames asynchronously. Only read a result
// after WebGL reports it ready. A missing extension keeps a fixed preset.
export class GpuTimer {
  budget=new GpuBudget();
  slots=[];
  head=0;
  pending=0;
  epoch=0;
  constructor(gl){
    this.gl=gl;
    this.ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
    if(this.ext){
      for(let i=0;i<8;i++){
        const query=gl.createQuery();
        if(!query)break;
        this.slots.push({query});
      }
    }
    this.reset();
  }
  get supported(){return !!this.slots.length}
  reset(){
    this.epoch++;this.warmup=2;
    this.budget.clearWindow();
  }
  poll(dt,cut){
    if(!this.supported)return false;
    if(cut||!(dt>0&&dt<=.1)){this.reset();return false}
    if(this.warmup>0){this.warmup-=dt;return false}
    const {gl,ext,slots}=this;
    if(gl.getParameter(ext.GPU_DISJOINT_EXT)){this.reset();return false}
    let changed=false;
    while(this.pending){
      const slot=slots[this.head];
      if(!gl.getQueryParameter(slot.query,gl.QUERY_RESULT_AVAILABLE))break;
      if(slot.epoch===this.epoch){
        const ms=gl.getQueryParameter(slot.query,gl.QUERY_RESULT)/1e6;
        if(this.budget.sample(ms,slot.dt))changed=true;
      }
      this.head=(this.head+1)%slots.length;this.pending--;
    }
    return changed;
  }
  begin(dt){
    if(this.warmup>0||this.pending===this.slots.length)return false;
    const slot=this.slots[(this.head+this.pending)%this.slots.length];
    slot.epoch=this.epoch;slot.dt=dt;
    this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT,slot.query);
    this.pending++;
    return true;
  }
  end(){this.gl.endQuery(this.ext.TIME_ELAPSED_EXT)}
  dispose(){for(const slot of this.slots)this.gl.deleteQuery(slot.query)}
}

// Raise the load floor immediately on a thermal warning. A cooler reading
// can raise quality by only one step after sustained smooth frames. The
// frame-time governor can independently keep a slower device at a lower tier.
export class ThermalBudget{
  current=-1;
  reported=-1;
  stable=0;
  report(level){
    const sensor=Number.isInteger(level)&&level>=0&&level<=6?level:-1;
    if(sensor===this.reported)return false;
    this.reported=sensor;this.stable=0;
    if(sensor>=0&&sensor<this.current)return false;
    this.current=sensor;
    return true;
  }
  sample(dt){
    if(this.reported>=this.current)return false;
    if(!(dt>0)||dt>.25){this.stable=0;return false}
    this.stable=dt<.019?this.stable+dt:Math.max(0,this.stable-.25);
    if(this.stable<6)return false;
    this.current--;this.stable=0;
    return true;
  }
}

// Recalculate only when the selected preset, frame budget or platform
// thermal status changes. Android reports -1 for unavailable and 0..6
// from normal through shutdown. Other browsers rely on frame time alone.
export function renderProfile(quality, level, thermal=-1, handheld=false) {
  const saver=quality===3;
  // GPU Budget adjusts distant casters and water only. Leave the image
  // scale and shadow allocation fixed except for Android thermal limits.
  const trim=quality===4?Math.min(2,level):0;
  if(quality===4)level=0;
  const heat=thermal>=4?5:thermal>=3?4:thermal>=2?2:thermal>=1?1:0;
  const load=Math.max(level,heat,quality===2?2:saver?3:0);
  const high=quality===1&&load<2;
  const effects=!saver&&load<4;
  // Severe Android heat uses the same pacing as the user-selected
  // battery saver. In Auto the normal target remains 60 updates/s.
  const capped=saver||thermal>=4;
  // Tier 2 adds crosswind chop and rain rings. Tier 1 has a single animated ripple
  // field. Tier 0 retains baked depth and the Fresnel sky gradient.
  const waterDetail=load>=2?0:handheld||load||trim?1:2;
  const terrainDetail=!handheld&&load<2;
  const brushRange=high?465:[123,110,93,74,58,44][load];
  // Keep the cockpit, tree crowns and braking boards intact before
  // trading distant shadow texels or update frequency on a phone.
  const shadowSize=handheld?(high?1536:load>=4?512:load>=2?768:1024):
    high?2048:load>=4?640:load>=2?896:1280;
  const shadowRate=saver?15:handheld?(load>=4?20:load>=1?30:60):load>=4?30:60;
  const showers=effects&&thermal<2;
  return {
    shadowSize,shadowRate:trim===2?Math.min(30,shadowRate):shadowRate,showers,
    casterRange:1.56-trim*.24,trim,
    high,load,effects,saver,capped,waterDetail,terrainDetail,brushRange,
    pixels:high?3100000:saver?580000:quality===2?770000:1350000,
    scale:[1,.91,.81,.72,.63,.54][Math.max(level,heat)],
    shadowExtent:high?32:[27,26,24,21,19,17][load]
  };
}

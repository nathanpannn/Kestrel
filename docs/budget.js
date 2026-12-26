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
  const heat=thermal>=4?5:thermal>=3?4:thermal>=2?2:thermal>=1?1:0;
  const load=Math.max(level,heat,quality===2?2:saver?3:0);
  const high=quality===1&&load<2;
  const effects=!saver&&load<4;
  // Severe Android heat uses the same pacing as the user-selected
  // battery saver. In Auto the normal target remains 60 updates/s.
  const capped=saver||thermal>=4;
  // Tier 2 adds crosswind chop and rain rings. Tier 1 has a single animated ripple
  // field. Tier 0 retains baked depth and the Fresnel sky gradient.
  const waterDetail=load>=2?0:handheld||load?1:2;
  const terrainDetail=!handheld&&load<2;
  const brushRange=high?465:[123,110,93,74,58,44][load];
  // Keep the cockpit, tree crowns and braking boards intact before
  // trading distant shadow texels or update frequency on a phone.
  const shadowSize=handheld?(high?1536:load>=4?512:load>=2?768:1024):
    high?2048:load>=4?640:load>=2?896:1280;
  const shadowRate=saver?15:handheld?(load>=4?20:load>=1?30:60):load>=4?30:60;
  const showers=effects&&thermal<2;
  return {
    shadowSize,shadowRate,showers,
    high,load,effects,saver,capped,waterDetail,terrainDetail,brushRange,
    pixels:high?3100000:saver?580000:quality===2?770000:1350000,
    scale:[1,.91,.81,.72,.63,.54][Math.max(level,heat)],
    shadowExtent:high?32:[27,26,24,21,19,17][load]
  };
}

// One local noise buffer feeds two resonators. The broad one follows tyre
// load and the narrow one follows brake pressure, disc heat and road speed.
let audio=null,enabled=false;
function graph(){
 const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
 if(!Audio)return null;
 const context=new Audio();
 try{
   const buffer=context.createBuffer(1,context.sampleRate*2,context.sampleRate);
   const samples=buffer.getChannelData(0);
   for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
   const source=context.createBufferSource();
   source.buffer=buffer;source.loop=true;
   function channel(q){
     const filter=context.createBiquadFilter(),gain=context.createGain();
     filter.type='bandpass';filter.Q.value=q;gain.gain.value=0;
     source.connect(filter);filter.connect(gain);gain.connect(context.destination);
     return {pitch:filter.frequency,level:gain.gain};
   }
   const tyre=channel(1.3),brake=channel(50);
   source.start();
   return {context,tyre,brake};
 }catch{
   context.close?.()?.catch(()=>{});
   return null;
 }
}
// Call from a user gesture so the browser can unlock audio on mobile.
export function enableAudio(on){
 enabled=Boolean(on);
 if(!enabled){feedback(null);return}
 try{
   if(!audio||audio.context.state==='closed')audio=graph();
   if(audio&&audio.context.state!=='running')audio.context.resume()?.catch(()=>{});
 }catch{enabled=false}
}
const unit=value=>Math.max(0,Math.min(1,value));
export function feedback(s){
 if(!audio)return;
 const {context,tyre,brake}=audio,now=context.currentTime;
 if(!enabled||!s){
   for(const {level} of [tyre,brake]){
     level.cancelScheduledValues(now);
     level.setValueAtTime(0,now);
   }
   if(context.state==='running')context.suspend()?.catch(()=>{});
   return;
 }
 if(context.state!=='running')return;
 const speed=Math.abs(s.speed??0),rolling=unit((speed-2)/9);
 const slide=unit(Math.abs(s.slip??0)/28);
 const corner=unit((.32-(s.grip??1))/.32)*unit(Math.abs(s.lateralG??1)/.9);
 const scrub=rolling*unit(.7*corner+.8*slide+(s.drifting?.25:0)+(s.railTimer?.48:0));
 if(s.kick>0&&!s.sounded){
   s.sounded=true;
   const gain=context.createGain(),tone=context.createOscillator();
   const pan=context.createStereoPanner();
   pan.pan.value=s.railSide*.74;tone.frequency.value=115;
   tone.frequency.exponentialRampToValueAtTime(39,now+.12);
   gain.gain.value=.06+.26*s.kickStrength;
   gain.gain.exponentialRampToValueAtTime(.001,now+.15);
   tone.connect(gain);gain.connect(pan);pan.connect(context.destination);
   tone.start();tone.stop(now+.16);
 }
 if(!s.kick)s.sounded=false;
 const heat=unit(((s.brakeTemp??20)-20)/240);
 const squeal=s.braking?rolling*(.4+.6*heat)*(s.drifting?.22:1):0;
 tyre.pitch.setTargetAtTime(480+speed*9+slide*560,now,.08);
 brake.pitch.setTargetAtTime(2500+speed*8+heat*530,now,.11);
 tyre.level.setTargetAtTime(.18*scrub,now,.04);
 brake.level.setTargetAtTime(.24*squeal,now,.04);
}

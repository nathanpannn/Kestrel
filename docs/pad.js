const unit=x=>Number.isFinite(x)?Math.max(0,Math.min(1,x)):0;
export function calibrate(pad,{dead,sensitivity,triggerMin,triggerMax}){
 const x=pad.axes[0],range=triggerMax-triggerMin;
 const trigger=i=>unit(((pad.buttons[i]?.value||0)-triggerMin)/range);
 return {steer:(Math.sign(x)||0)*unit((Math.abs(x)-dead)/(1-dead))**(1/sensitivity),
   gas:trigger(7),brake:trigger(6),hand:!!pad.buttons[1]?.pressed};
}

// Track coordinates in metres. The scenic mesh and PhysX share every guardrail joint.
export const straightStart=-50, straightEnd=1100, turnSegments=78;
export const railX=(lane,side)=>lane+side*(lane===0 && side===-1 ? 13.9 : 10.11);
export const barrierWidth=.575;
export function bendPoint(end,outer,j){
  const t=Math.PI*j/turnSegments, c=Math.cos(t);
  // Ease out to the wider shoulder beside the pit buildings, with zero slope
  // at the straight. The inside barrier follows a constant radius.
  const left=40-railX(0,-1), right=railX(80,1)-40;
  const radius=outer ? right+(left-right)*Math.max(c,0)**10 : 40-railX(0,1);
  return [40-radius*c,.462,(end===1?straightEnd:straightStart)+end*radius*Math.sin(t)];
}
export const channels={start:250,end:780,edge:11.5,width:6,margin:.5};
export function byChannel(x,z){
  const d=Math.min(x,80-x);
  return z>=channels.start-1 && z<=channels.end+1 && d>channels.edge-.2 && d<channels.edge+channels.width+.2;
}

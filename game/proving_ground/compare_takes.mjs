// Read the fixed-step tail of each Drive Replay frame. Compare floats bit for bit.
import { readFileSync } from 'node:fs';
const fields=('x y z qx qy qz qw vx vy vz wx wy wz rpm clutch slip_rpm coolant oil fuel synchro front rear left right chassis engine_bay tank leak joules wheel_fl wheel_fr wheel_rl wheel_rr panel_mask impacts spin_fl spin_fr spin_rl spin_rr throttle brake steering commands weather').split(' ');
function* samples(file){
  const b=readFileSync(file);
  let p=0;
  function line(){
    const end=b.indexOf(10,p);
    if(end<0||end-p>1024) throw Error('Invalid drive header');
    const str=b.toString('utf8',p,end);
    p=end+1;
    return str;
  }
  if(line()!=='SP_DRIVE_2') throw Error('Record an instrumented Kestrel take first');
  const world=line(),model=line(),frames=Number(line());
  if(!Number.isSafeInteger(frames)||frames<2||frames>1000000) throw Error('Invalid frame count');
  let last;
  for(let f=0;f<frames;f++){
    const n=b.readUInt32LE(p); p+=4;
    if(n<3||n>16384||p+4*n>b.length) throw Error('Bad frame '+f);
    const end=p+n*4;
    const count=b.readFloatLE(end-4);
    let pos=end-4-count*(fields.length+1)*4;
    if(!Number.isInteger(count)||count<0||count>128||pos<p+8||b.readFloatLE(pos-4)!==count) throw Error('Bad step count');
    for(let j=0;j<count;j++){
      const index=b.readFloatLE(pos); pos+=4;
      if(!Number.isInteger(index)|| (last!==undefined && index!==last+1)) throw Error('Non-contiguous steps at '+index);
      const row=b.subarray(pos,pos+fields.length*4);
      if(!fields.every((_,i)=>Number.isFinite(row.readFloatLE(i*4)))) throw Error('Nonfinite sample');
      yield {world,model,index,row};
      pos+=row.length; last=index;
    }
    p=end;
  }
  if(last===undefined) throw Error('No physics samples');
}
function compare(a,b){
  const left=samples(a),right=samples(b);
  let count=0;
  for(;;){
    const x=left.next().value, y=right.next().value;
    if(!x && !y) return {equal:true,steps:count,first_divergent_step:-1};
    if(!x||!y||x.world!==y.world||x.model!==y.model||x.index!==y.index)
      return {equal:false,first_divergent_step:x?.index??y.index,field:'world, model or step range'};
    for(let i=0;i<fields.length;i++){
      if(x.row.readUInt32LE(i*4)!==y.row.readUInt32LE(i*4))
        return {equal:false,first_divergent_step:x.index,field:fields[i],a:x.row.readFloatLE(i*4),b:y.row.readFloatLE(i*4)};
    }
    count++;
  }
}
const result=compare(process.argv[2],process.argv[3]);
console.log(JSON.stringify(result));
if(!result.equal) process.exitCode=1;

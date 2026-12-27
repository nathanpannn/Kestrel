// Run from the overlaid engine directory. Keep each scene in its own fresh
// process. A rejected input is recorded separately and never pooled.
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const runner=fileURLToPath(new URL('./kestrel_visuals.mjs',import.meta.url));
const cells=[
  ['A','2560x1440','--kestrel-base1080','--kestrel-input100'],
  ['B','3840x2160','--kestrel-base1080','--kestrel-input100'],
  ['C','3840x2160','--kestrel-base1440','--kestrel-input75'],
  ['D','3840x2160','--kestrel-base-native','--kestrel-half-input'],
];
const scenes={ember:'--kestrel-approach',harbour:'--kestrel-rain'};
const only=process.argv.slice(2);
const selected=only.length?only:Object.keys(scenes);
if(selected.some(id=>!Object.hasOwn(scenes,id)))throw Error('Choose ember or harbour');
for(const id of selected){
  for(const [cell,size,base,input] of cells){
    console.log('Starting',id,cell,size,base,input);
    const r=spawnSync(process.execPath,[runner,'--trace','--balanced','--kestrel-fast','--cut',
      '--repeat=4','--no-stills','--equal-input','--tracks='+id,'--size='+size,base,input,scenes[id]],
      {stdio:'inherit'});
    if(r.error)throw r.error;
    if(r.status!==0){
      console.error('Excluded',id,cell);
      process.exitCode=1;
    }
  }
}

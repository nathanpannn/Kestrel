import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';

// This is the same table that the native mesh loader compiles. Reject a
// malformed line rather than silently dropping a surface from one platform.
const source=readFileSync(new URL('../../source/car/kestrel_surfaces.inl',import.meta.url),'utf8');
const version=1;
if(!source.startsWith('// Kestrel material schema v'+version+'.'))throw Error('Material schema version mismatch');
const rules=new Map();
for(const line of source.split(/\r?\n/)){
 if(!line||line.startsWith('//'))continue;
 const row=/^\{"([^"]+)",P::(\w+),([\d.]+)f,([\d.]+)f,"(\w+)","(\w+)","(\w*)"\},$/.exec(line);
 if(!row)throw Error('Invalid material declaration '+line);
 const [,tag,family,amount,tile,variation,weather,venue]=row;
 const strength=Number(amount),scale=Number(tile);
 const key=venue+'/'+tag;
 if(rules.has(key)||!(scale>0&&scale<16&&strength>0&&strength<=1))throw Error('Invalid rule '+key);
 rules.set(key,{family,scale,strength,variation,weather});
}

// Keep the list explicit. An unfamiliar name must be reviewed, even if it
// resembles a glass, paint or terrain tag. Distant ridges share an authored
// colour ramp and intentionally omit close-up relief.
const excluded=new Map();
for(const [reason,list] of Object.entries({
 'furniture':'loading bay|loading gasket|handling label|gantry|race flags|sailcloth|signal red|midnight|buttermilk|cobalt|copper|coral',
 'spectators':'crowd amber|crowd bronze|crowd tan|team red|team wear|ochre|navy|linen',
 'reflective glazing':'river glass|gallery glass|glass',
 'road overlay':'tire line|tyre bloom',
 'shore contact':'spindrift|tide mark|tide rock',
 'small trim':'bridge moss|fallen blossom|ochre leaf|petal drifts',
 'solid vegetation':'juniper|spruce|spruce tips|spruce0|spruce1|spruce2|cacti',
 'snow field':'snow'
}))for(const name of list.split('|'))excluded.set(name,reason);

function classify(venue,name,style){
 const custom=rules.get(venue+'/'+name)??rules.get('/'+name);
 if(custom&&!(style&(1|2|4|8|16|32|512|1024)))return custom;
 const plain=(family,variation,weather,exclusion)=>({family,variation,weather,scale:0,strength:0,exclusion});
 if(name==='water')return {family:'Water',variation:venue,weather:'sheltered',scale:1,strength:1};
 if(style&32)return plain('Asphalt','aggregate','puddle','dedicated road shader');
 if(style&512){
   const sway=(venue==='ember'||venue==='sakura')&&/^(?:cherry|maple|leaf) /.test(name);
   return {...plain('Foliage',sway?'crown':'static','canopy','alpha atlas'),sway};
 }
 if(style&1024)return plain('Decal','paint','fixed','decal atlas');
 if(style&16)return plain('Paint','trim','fixed','road paint');
 if(style&64)return plain('Lamp','emissive','fixed','emissive');
 if(/^ridge(?: ember )?[01]_(?:[0-5]|weathered)$/.test(name))
   return plain('Ridge','strata','haze','distant ridge');
 if(/^(?:wheel|zone) /.test(name))return plain('Landmark','trim','fixed','landmark');
 if(excluded.has(name))return plain('Authored','baked','fixed',excluded.get(name));
 return plain('Unmapped','unknown','unknown',null);
}

export function materialReport(){
 return {version,units:'repeats per metre',venues:{},unmapped:[]};
}

// Read back KSM1 after serialisation so the report describes exactly the
// groups that shipped, including grass cells, counts and baked roughness.
export function inspectVenue(report,venue,path='resources/kestrel/meshes/'+venue+'.ksm'){
 const bytes=readFileSync(path);
 if(bytes.readUInt32LE(0)!==0x314d534b)throw Error('Invalid KSM1 file '+path);
 const groups=Object.create(null),exclusions=Object.create(null);
 let offset=8,triangles=0;
 for(let j=0;j<bytes.readUInt32LE(4);j++){
   const name=bytes.toString('ascii',offset,offset+32).split('\0')[0];
   const style=bytes.readUInt32LE(offset+32),vertices=bytes.readUInt32LE(offset+36);
   const n=bytes.readUInt32LE(offset+40)/3,roughness=+bytes.readFloatLE(offset+72).toFixed(4);
   if(!name||name in groups||!vertices||!Number.isInteger(n)||n<1)throw Error(venue+' malformed group '+name);
   const role=classify(venue,name,style);
   if(role.family==='Unmapped')report.unmapped.push(venue+'/'+name);
   if(role.exclusion)exclusions[role.exclusion]=(exclusions[role.exclusion]??0)+1;
   groups[name]={...role,style,roughness,triangles:n,vertices};
   offset+=84+32*vertices+12*n;
   triangles+=n;
 }
 if(offset!==bytes.length)throw Error(venue+' KSM1 byte count mismatch');
 report.venues[venue]={sha256:createHash('sha256').update(bytes).digest('hex'),triangles,groups,exclusions};
}

export function saveReport(report){
 mkdirSync('resources/kestrel/reports',{recursive:true});
 writeFileSync('resources/kestrel/reports/materials.json',JSON.stringify(report,null,1)+'\n');
 if(report.unmapped.length)throw Error('Review unassigned materials in reports/materials.json: '+report.unmapped.join(', '));
}

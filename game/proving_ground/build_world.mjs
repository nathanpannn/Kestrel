// Run from the repository root to bake the complete Kestrel scene.
import {railX,turnSegments,bendPoint,barrierWidth,straightStart,straightEnd,channels} from './art/circuit.mjs';
import {bakeCourses} from './art/courses.mjs';
import './art/coupe.mjs';
import './art/alpine.mjs';
import fs from 'node:fs';
fs.mkdirSync('resources/kestrel/materials',{recursive:true});
const colors={
 asphalt:[.10,.115,.13,.78], bath:[.055,.095,.125,.10], wet:[.066,.075,.09,.29],
 frost:[.38,.59,.71,.18], snow:[.84,.88,.9,.8], gravel:[.113,.098,.073,.95],
 dirt:[.077,.095,.037,.96], stripe:[.92,.93,.85,.53], gold:[1,.48,.024,.54],
 ink:[.009,.013,.023,.40], steel:[.131,.153,.18,.42], teal:[.02,.49,.51,.25], red:[.81,.048,.02,.36],
 glass:[.019,.042,.068,.17], rubber:[.015,.018,.02,.85], white:[.93,.96,1,.21], blue:[.028,.18,.49,.29]
};
for(const [name,[r,g,b,rough]] of Object.entries(colors)){
 const values={thickness:name==='bath'?.008:name==='wet'?.00045:0,normal:['asphalt','wet','bath','frost','snow'].includes(name)?.215:0,is_road_paint:['stripe','gold'].includes(name)?1:0,metalness:name==='steel'?.67:0,emissive_from_albedo:name==='white'?.061:0,color_r:r,color_g:g,color_b:b,color_a:1,roughness:rough,terrain_blend:0,is_road_surface:['asphalt','wet','bath','snow','frost'].includes(name)?1:0};
 fs.writeFileSync('resources/kestrel/materials/'+name+'.xml','<Material>\n'+Object.entries(values).map(([k,v])=>' <'+k+'>'+v+'</'+k+'>').join('\n')+'\n</Material>\n');
}
let serial=800000;
const idrot='0 0 0 1', unit='1 1 1';
const xyz=(...a)=>a.map(v=>+v.toFixed(5)).join(' ');
const yaw=t=>xyz(0,Math.sin(t/2),0,Math.cos(t/2));
const entity=(name,pos,scale,inside,id=++serial,rot=idrot,extra='')=>
 '<Entity name="'+name+'" id="'+id+'" active="true" position="'+pos+'" rotation="'+rot+'" scale="'+scale+'" '+extra+'>\n'+inside+'</Entity>\n';
const render=(mat,mesh='standard_cube')=>'<render mesh_name="'+mesh+'" mesh_path="" sub_mesh_index="0" material_name="'+mat+'" material_path="resources/kestrel/materials/'+mat+'.xml" material_default="false" flags="1" max_render_distance="1800" max_shadow_distance="450"/>\n';
const physics=(moving=false)=>'<physics mass="'+(moving?1450:1)+'" friction="0.82" friction_rolling="0.7" restitution="0.04" is_static="'+!moving+'" is_kinematic="'+moving+'" distance_streaming="false" body_type="0"/>\n';
const box=(name,x,y,z,w,h,l,color,solid=false,rot=idrot)=>entity(name,xyz(x,y,z),xyz(w,h,l),render(color)+(solid?physics():''),undefined,rot);
const label=(name,x,y,z,text,size)=>entity(name,xyz(x,y,z),unit,render('white','')+'<text_3d text="'+text+'" font_path="data/fonts/OpenSans/OpenSans-Medium.ttf" size="'+size+'" depth="0.035" weight="0" resolution="96" alignment="1"/>\n',undefined,idrot);
const empty=fs.readFileSync('worlds/empty_example.world','utf8');
let xml=empty.slice(0,empty.indexOf('  <Entity name="floor"'))
 .replace('<ConsoleVariables>', '<ConsoleVariables>\n  <Variable name="r.depth_of_field" value="0" />\n  <Variable name="r.bloom" value="0.34" />\n  <Variable name="r.bloom_scatter" value="0.5" />\n  <Variable name="r.tonemapping" value="0" />\n  <Variable name="r.grade.exposure" value="0.48" />\n  <Variable name="r.grade.highlights" value="-0.12" />\n  <Variable name="r.grade.local_exposure" value="1" />\n  <Variable name="r.ssao" value="1" />\n  <Variable name="r.subsurface_scattering" value="1" />\n  <Variable name="r.atmosphere.mist_height" value="135" />\n  <Variable name="r.atmosphere.mist_variation" value="0.72" />')
 .replace('north_degrees="0"','north_degrees="114"').replace('utc_days="9665.11"','utc_days="9665.198"')
 .replace('distance_shadows="64"','distance_shadows="325"')
 .replace('</ConsoleVariables>', Object.entries({
   'r.ray_traced_reflections':1,'r.ray_traced_sun_shadows':1,'r.ray_traced_local_shadows':0,'r.ray_traced_gi':0,
   'r.atmosphere.cloud_motion':1,'r.motion_blur':1,'r.resolution_scale':.67,'r.rt_half_res':1,'r.ssao_half_res':1
 }).map(([name,value])=> ' <Variable name="'+name+'" value="'+value+'" />').join('\n  ')+'\n  <Variable name="r.sharpness" value="0.16" />\n  <Variable name="r.atmosphere.ground_mist" value="1.34" />\n </ConsoleVariables>')
 .replace('name="empty_example"','name="kestrel"').replace(/description="[^"]+"/,'description="Kestrel proving ground"')
 .replace(/ <OwnedResources>[\s\S]*?<\/OwnedResources>/,'').replace('auto_exposure_compensation="1.0"','auto_exposure_compensation="0.15"')
 .replace(/cloud_coverage="[^"]+"/,'cloud_coverage="0.15"')
 .replace('0 2 -10','-1.9 1.1 -0.5')
 .replace(/   <script .*\r?\n/,'').replace('<light flags="3"','<light flags="11"').replace('time_scale="1"','time_scale="0"');
const header=xml;
// Spot beams share the physical lamp positions in alpine.mjs.
const down=xyz(Math.SQRT1_2,0,0,Math.SQRT1_2);
function luminaire(x,y,z,flux,reach,shadow=false,warm=false){
 const tint=warm?'color_r="1" color_g=".713" color_b=".47"':'color_r=".813" color_g=".912" color_b="1"';
 xml+=entity('track_light',xyz(x,y,z),unit,'<light flags="'+(shadow?1:0)+'" light_type="2" intensity_photometric="'+flux+'" range="'+reach+'" angle="1.06" '+tint+'/>\n',undefined,down);
}
// Light from the start marshals' platform behind the grid.
luminaire(-3.8,6.26,-6.62,16500,22,true);
for(let j=0;j<24;j++){
 const z=-35+48*j;
 for(const x of [7.965,72.035])luminaire(x,8.76,z,22000,29,false,true);
}
for(const z of [10,255,500,745,990])
 for(const x of [-3.85,3.85])luminaire(x,4.68,z-.24,7750,17,true);
for(let z=92;z<156;z+=8)
 for(const x of [-5.66,5.66])luminaire(x,4.892,z,4600,13);
for(const z of [18,115,212])
 for(let k=-2;k<3;k++)luminaire(-16.53,6.91,z+13.6*k,12000,21,false,true);
xml+=entity('alpine','0 0 0',unit,'',770121);
const player=entity('player_car','0 0.73 0',unit,'<prefab type="car" file="resources/kestrel/cars/kestrel/kestrel.car" drivable="true" telemetry="false" camera_follows="true"/>\n<car_reset spawn_point_entity_id="770102"/>\n'+entity('grid','0 0 0',unit,'<spawn_point/>\n',770102),770101,idrot,'tags="player_car,focal_point,current_car"');
xml+=player;
// One continuous collider across all changes of material. Thin surfacing, paint and joints are visual.
xml+=box('proving_pad',40,-.51,525,240,1,1530,'gravel',true);
xml+=box('pit_lane',-13.89,0,102,11.76,.018,309,'asphalt');
xml+=box('pit_stripe',-9.17,.014,102,.14,.007,309,'stripe');
xml+=box('infield',40,-.006,525,62,.005,1100,'dirt');
xml+=box('soil',127,-.005,525,75,.008,1530,'dirt');
// A continuous static rail is cheaper and smoother to slide against than a
// collider on each post. Overlap each joint 6 cm to seal the outside corners.
function barrier(a,b){
 const dx=b[0]-a[0], dz=b[2]-a[2];
 xml+=entity('guardrail',xyz((a[0]+b[0])/2,.47,(a[2]+b[2])/2),
   xyz(barrierWidth,1.26,Math.hypot(dx,dz)+.12),physics(),undefined,yaw(Math.atan2(dx,dz)));
}
for(const end of [-1,1]) for(const outer of [false,true]){
 for(let j=0;j<turnSegments;j++) barrier(bendPoint(end,outer,j),bendPoint(end,outer,j+1));
}
for(const x of [0,80]){
 for(const side of [-1,1]){
  const wall=railX(x,side)+side*(barrierWidth/2-.16);
  barrier([wall,0,straightStart],[wall,0,straightEnd]);
 }
 const {start,end,edge,width,margin}=channels;
 const center=x+(x?-1:1)*(edge+width/2);
 xml+=box('drain_water',center,.004,(start+end)/2,width-2*margin,.014,end-start,'bath');
 for(const s of [-1,1]){
  xml+=box('drain_bank',center+s*(width-margin)/2,.004,(start+end)/2,margin,.014,end-start,'wet');
  xml+=box('drain_lip',center+s*(width+.12)/2,.035,(start+end)/2,.12,.09,end-start,'steel');
 }
 for (const [lo,hi,color] of [[-104,780,'asphalt'],[780,1020,'frost'],[1020,1154,'asphalt']]){
  xml+=box('surface_'+color,x,0,(lo+hi)/2,16,.018,hi-lo,color);
 }
 if(!x) xml+=box('snow_strip',6,.011,900,4,.005,240,'snow');
 for(const edge of [-7.6,7.6]) xml+=box('verge',x+edge,.013,525,.18,.008,1150,'stripe');
 for(let i=-45;i<1100;i+=12) xml+=box('lane_mark',x+(x?-1.825:1.825),.016,i,.13,.008,5,'stripe');
 for(let i=-45;i<1100;i+=45){
  let xx=x+(x?-8.6:8.6);
  xml+=box('marker',xx,.54,i,.18,1.08,.15,'stripe');
  xml+=box('reflector',xx,1,i,.19,.19,.16,'gold');
 }
}
for(const [z,d] of [[1100,1],[-50,-1]]){
 xml+=box('turn_pad',40,0,z+d*27,64,.018,54,'asphalt');
 for(let j=0;j<30;++j){
  const a=(j+.5)*Math.PI/30;
  for (const r of [32.5,38.175,47.5]) xml+=box('bend',40-r*Math.cos(a),.016,z+d*r*Math.sin(a),.18,.008,r===38.175?2.3:r*.105,r===38.175?'stripe':'gold',false,yaw(d*a));
 }
}
for (const [z,text,accent] of [[10,'01   DRY','gold'],[255,'02   VALLEY','teal'],[500,'03   RIDGE','blue'],[745,'04   ICE  /  SNOW','steel'],[990,'FINISH','red']]){
 for(const x of [-8.4,8.4]) xml+=box('gantry',x,3,z,.34,6,.43,'steel',true);
 xml+=box('sign',0,5.63,z,11.7,1.32,.41,'ink');
 xml+=box('signal',0,4.93,z,11.71,.067,.44,accent);
 xml+=label('sector',0,5.435,z-.22,text,.61);
 xml+=box('timing_line',0,.017,z,15.4,.01,.115,'stripe');
}
xml+=box('start_truss',0,6.62,-6.62,17.5,.44,.48,'steel');
for(const s of [-1,1])xml+=box('start_post',s*8.59,3.33,-6.62,.28,6.66,.44,'steel');
xml+=box('canopy',0,5.25,124,16,.42,64,'ink',true);
for(let z=93;z<158;z+=15.5) for(const x of [-7.95,7.95]){
 xml+=box('pier',x,2.6,z,.48,5.2,.7,'steel',true);
 xml+=box('pier_band',x,1.16,z,.5,.46,.72,'gold');
}
for(let z=18;z<1090;z+=97){
 xml+=box('pit_wall',-15,.685,z,.47,1.37,94,'steel',true);
 xml+=box('pit_wall_cap',-15,1.372,z,.495,.036,94,'red');
 if(z<250) xml+=box('paddock',-27,3.57,z,16,7.14,68,'ink');
}
for(let j=0;j<5;++j){
 const [z,lane]=[[115,0],[243,0],[376,1],[880,0],[746,1]][j];
 let children=physics(true)+render(['blue','stripe','red','teal','gold'][j]);
 // Local sizes below account for the scaled collision box.

 children+=entity('traffic_lamps','0 0 0.55',unit,'<light flags="0" light_type="2" intensity_photometric="1650" range="55" angle="0.35" color_r="1" color_g=".97" color_b=".82"/>\n');
 xml+=entity('traffic_'+j,xyz(j===4?76.35:3.65*lane,.62,z),'1.8 0.76 4.25',children,770110+j,j===4?yaw(Math.PI):idrot);
}
xml+=entity('impact_wall','0 -5 68','4.8 2 .8',physics(true)+render('red')+box('stripe',0,0,-.51,1,.2,.03,'stripe'),770120);
// Keep fine markings together after the structures.
let paint='';
xml=xml.replace(/<Entity name="(?:lane_mark|marker|reflector|bend)"[^>]*>\n<render[^>]*>\n<\/Entity>\n/g,m=>{paint+=m; return '';});
xml+=paint;
fs.writeFileSync('worlds/kestrel.world',xml+' </Entities>\n</World>\n');
bakeCourses({header,player,entity,physics,xyz,unit,yaw,ground:box,label});

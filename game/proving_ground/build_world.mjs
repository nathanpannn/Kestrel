// Run from the repository root to bake the complete Kestrel scene.
import {markings} from './art/markings.mjs';
import {bakeFoliage} from './art/atlas.mjs';
import {bakeCourses} from './art/courses.mjs';
import './art/coupe.mjs';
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
 .replace('<ConsoleVariables>', '<ConsoleVariables>\n  <Variable name="r.depth_of_field" value="0" />\n  <Variable name="r.bloom" value="0.34" />\n  <Variable name="r.bloom_scatter" value="0.34" />\n  <Variable name="r.tonemapping" value="0" />\n  <Variable name="r.grade.exposure" value="0.48" />\n  <Variable name="r.grade.highlights" value="-0.19" />\n  <Variable name="r.grade.local_exposure" value="1" />\n  <Variable name="r.ssao" value="1" />\n  <Variable name="r.subsurface_scattering" value="1" />\n  <Variable name="r.atmosphere.mist_height" value="135" />\n  <Variable name="r.atmosphere.mist_variation" value="0.72" />')
 .replace('north_degrees="0"','north_degrees="114"').replace('utc_days="9665.11"','utc_days="9665.198"')
 .replace('distance_shadows="64"','distance_shadows="325"')
 .replace('</ConsoleVariables>', Object.entries({
   'r.ray_traced_reflections':1,'r.ray_traced_sun_shadows':1,'r.ray_traced_local_shadows':0,'r.ray_traced_gi':0,
   'r.atmosphere.cloud_motion':1,'r.motion_blur':0,'r.resolution_scale':.67,'r.rt_half_res':1,'r.ssao_half_res':1
 }).map(([name,value])=> ' <Variable name="'+name+'" value="'+value+'" />').join('\n  ')+'\n  <Variable name="r.sharpness" value="0.16" />\n  <Variable name="r.atmosphere.ground_mist" value="1.34" />\n </ConsoleVariables>')
 .replace('name="empty_example"','name="kestrel"').replace(/description="[^"]+"/,'description="Kestrel proving ground"')
 .replace(/ <OwnedResources>[\s\S]*?<\/OwnedResources>/,'').replace('auto_exposure_compensation="1.0"','auto_exposure_compensation="0.15"')
 .replace(/cloud_coverage="[^"]+"/,'cloud_coverage="0.15"')
 .replace('0 2 -10','-1.9 1.1 -0.5')
 .replace(/   <script .*\r?\n/,'').replace('<light flags="3"','<light flags="11"').replace('time_scale="1"','time_scale="0"');
const header=xml;
const player=entity('player_car','0 0.73 0',unit,'<prefab type="car" file="resources/kestrel/cars/kestrel/kestrel.car" drivable="true" telemetry="false" camera_follows="true"/>\n<car_reset spawn_point_entity_id="770102"/>\n'+entity('grid','0 0 0',unit,'<spawn_point/>\n',770102),770101,idrot,'tags="player_car,focal_point,current_car"');
// Place the traffic shells on their physical lanes, including the initial frame.
let traffic='';
for(const [j,[s,lane]] of [[165,0],[293,0],[426,1],[930,0],[1630,1]].entries()){
 const theta=s/400, r=400-3.65*lane;
 const lamp=entity('traffic_lamps','0 0 0.55',unit,'<light flags="0" light_type="2" intensity_photometric="1650" range="55" angle="0.35" color_r="1" color_g=".97" color_b=".82"/>\n');
 const shell=physics(true)+render(['blue','stripe','red','teal','gold'][j])+lamp;
 traffic+=entity('traffic_'+j,xyz(400-r*Math.cos(theta),.62,r*Math.sin(theta)),'1.8 0.76 4.25',shell,770110+j,yaw(theta));
}
const crash=68/400;
traffic+=entity('impact_wall',xyz(400-400*Math.cos(crash),-5,400*Math.sin(crash)),'4.8 2 .8',physics(true)+render('red')+box('stripe',0,0,-.51,1,.2,.03,'stripe'),770120,yaw(crash));
bakeFoliage();
markings();
bakeCourses({header,player,traffic,entity,physics,xyz,unit,yaw,ground:box,label});

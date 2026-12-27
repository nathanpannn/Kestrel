import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {ShaderLib} from '../docs/vendor/three.module.min.js';
import {terrainTint,surfaceProfile} from './surface.mjs';
import {waters,fitGantry,titleWidth,rippleSlopes,shadeWater,shadeLand,surfaceBuffer} from '../docs/landscape.js';

// A deterministic width model checks reduction order and unusual font
// widths. web/visuals.mjs landscape also measures real Chromium pixels.
const names=Array.from(readFileSync(new URL('../docs/game.js',import.meta.url),'utf8')
 .matchAll(/\{id:'[^']+',name:'([^']+)',type:/g),m=>m[1]);
assert.equal(names.length,9);
for(const name of names)for(const factor of [.6,.91]){
 const ctx={
   measureText(label){
     const size=Number(this.font.match(/(\d+)px/)[1]);
     if(size<100)assert(!label.includes('\u200a')&&!label.includes('  '),'reduce tracking before font size');
     const width=Array.from(label,c=>c===' '?.32:c==='\u200a'?.1:factor).reduce((a,b)=>a+b,0)*size;
     return {width,actualBoundingBoxLeft:width/2,actualBoundingBoxRight:width/2};
   }
 };
 const {label,width,size}=fitGantry(ctx,name);
 assert(width<=titleWidth&&size>=48,name);
 assert.equal(label.replace(/\s/g,''),name.replace(/\s/g,'').toUpperCase());
}
assert.deepEqual(Object.keys(waters).sort(),['alpine','cape','harbour','marina']);
assert.equal(new Set(Object.values(waters).map(p=>p.deep.join())).size,4);
for(const bay of Object.values(waters)){
 assert(bay.shallow[1]>bay.deep[1]);
 assert(bay.sea[1]>0);
}
const slopes=rippleSlopes(128);
assert.deepEqual(slopes,rippleSlopes(128));
for(const channel of [0,1]){
 const bytes=slopes.filter((_,i)=>i%4===channel);
 const mean=bytes.reduce((a,b)=>a+b,0)/bytes.length;
 assert(Math.abs(mean-127.5)<.05&&Math.min(...bytes)>0&&Math.max(...bytes)<255);
}
assert.equal(surfaceProfile('ridge maquis'),2);
assert.equal(surfaceProfile('ridge chalk'),1);
assert.equal(surfaceProfile('wet chalk'),6);
assert.equal(surfaceProfile('road'),0);
assert.equal(surfaceProfile('floor','cape'),10);
assert.equal(surfaceProfile('floor','ember'),8);
assert.equal(surfaceProfile('drain bed'),7);
assert.equal(surfaceProfile('moss'),9);
assert.equal(surfaceProfile('oak root'),3);
for(const pair of [['dry wash','bank sage'],['bank turf','rough verge'],['salt line','chalk seam'],['tide rock','damp base']]){
 assert(surfaceProfile(pair[0]));
 assert.equal(surfaceProfile(pair[0]),surfaceProfile(pair[1]));
}
assert(terrainTint(7,8,-.1,9,1)<terrainTint(7,8,.4,9,1));
for(let id=1;id<=11;id++)for(let x=-500;x<=500;x+=7){
 const tint=terrainTint(id,x,Math.sin(x),x*.5,.8);
 assert(tint>.45&&tint<1.35,'bounded terrain tint '+id);
}
assert.equal(terrainTint(0,13,1,5,.65),1);
assert(terrainTint(1,15,3,9,0)<terrainTint(1,15,3,9,1));
assert.deepEqual([...surfaceBuffer(7,[1,3,4,0,6,6])],[0,3,3,3,0,0,6]);
for(const family of ['lambert','standard']){
 const program={...ShaderLib[family],uniforms:{}};
 shadeLand(program,{value:1});
 assert(program.vertexShader.includes('vTerrain=terrainProfile'));
 assert(program.fragmentShader.includes('uLandDetail>'));
}
const water={...ShaderLib.lambert,uniforms:{}};
shadeWater(water,{});
assert(water.vertexShader.includes('vWaterPos=(modelMatrix'));
assert(water.fragmentShader.includes('depth=vColor.r'));
assert(water.fragmentShader.includes('uWaterDetail>.5'));
assert(water.fragmentShader.includes('#include <fog_fragment>'));
console.log('Nine gantry layouts, water fields, terrain profiles and Three shader hooks passed.');

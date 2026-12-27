// Run from the baked engine root. Refuse stale native meshes or an old
// manifest after a rule change. The web exporter validates its own output.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {materialReport,inspectVenue} from './art/materials.mjs';
import {routes} from './art/routes.mjs';

const current=JSON.parse(readFileSync('resources/kestrel/reports/materials.json','utf8'));
const expected=materialReport();
for(const venue of Object.keys(routes)){
 inspectVenue(expected,venue);
 const {groups,triangles,sha256}=expected.venues[venue];
 const actual=current.venues[venue];
 assert.equal(actual?.sha256,sha256,'Rebake '+venue);
 for(const [tag,row] of Object.entries(groups))
   assert.deepEqual(actual.groups[tag],row,venue+' stale material '+tag);
 const all=Object.values(groups),wind=all.filter(g=>g.sway).length;
 assert.equal(wind>0,['ember','sakura'].includes(venue),venue+' crown wind');
 console.log(venue,triangles,'triangles,',all.length,'groups,',all.filter(g=>g.exclusion).length,'intentional exclusions,',wind,'crown groups');
}
assert.deepEqual(expected.unmapped,[]);
assert.deepEqual(current,JSON.parse(JSON.stringify(expected)));
assert.equal(current.venues.cape.groups.floor.family,'Generic');
assert.equal(current.venues.ember.groups.floor.family,'Scrub');
assert.equal(current.venues.mesa.groups.stone.family,'Generic');
assert.equal(current.venues.marina.groups['tide rock'].exclusion,'shore contact');
assert.equal(current.venues.alpine.groups['tide rock'].family,'Rock');

// Run in the baked SpartanEngine directory alongside check_track.mjs.
// This checks mesh vertices. The independent physics test checks the rail loops.
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { zones } from './art/corridor.mjs';

const root = 'resources/kestrel';
const cell = (x, z) => Math.floor(x / 16) * 100000 + Math.floor(z / 16);

function routeGrid(id) {
  const points = readFileSync(root + '/routes/' + id + '.txt', 'utf8')
    .trim().split(/\r?\n/).map(row => row.split(/\s+/).map(Number));
  const grid = new Map();
  let length = 0;
  for (const [i, [x, z]] of points.entries()) {
    const [a, b] = points[(i + 1) % points.length];
    const dx = a - x, dz = b - z, squared = dx * dx + dz * dz;
    // Each segment plus the clearance radius fits within one grid cell
    // in each direction from the first endpoint, including the final seam.
    assert(squared > 0 && squared <= 36, id + ' invalid segment ' + i);
    length += Math.sqrt(squared);
    const segment = { x, z, dx, dz, squared };
    for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) {
      const key = cell(x + u * 16, z + v * 16);
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(segment);
    }
  }
  return { grid, length };
}

function checkCourse(id) {
  const { grid, length } = routeGrid(id);
  const data = readFileSync(root + '/meshes/' + id + '.ksm');
  assert.equal(data.readUInt32LE(0), 0x314d534b, id + ' invalid KSM signature');
  assert(data.readUInt32LE(4) <= 1024, id + ' native material group limit');
  const pivots = new Map(), shoreline = new Map();
  const level = {alpine: .003, cape: -1.17, harbour: .013, marina: .005}[id];
  let offset = 8, triangles = 0;
  let sheets = 0, shallow = 1, deep = 0, sheltered = 1, open = 0;
  for (let group = 0; group < data.readUInt32LE(4); group++) {
    const name = data.toString('ascii', offset, offset + 32).split('\0')[0];
    const count = data.readUInt32LE(offset + 36), indices = data.readUInt32LE(offset + 40);
    const origin = [0, 1, 2].map(i => data.readFloatLE(offset + 48 + i * 4));
    const label = id + ' / ' + name;
    assert(name && count && indices && indices % 3 === 0, label + ' malformed group');
    if (name.startsWith('grass ')) {
      assert(count % 8 === 0 && indices === count / 8 * 12, label + ' split grass clump');
      assert(data.readUInt32LE(offset + 32) & 512, label + ' lost canopy material');
    }
    if (name === 'water') {
      assert.equal(data.readUInt32LE(offset + 32), 16, label + ' material');
      assert.deepEqual(origin, [0, 0, 0], label + ' must use world coordinates');
      sheets++;
    }
    pivots.set(name, origin);
    triangles += indices / 3;
    offset += 84;
    assert(offset + count * 32 + indices * 4 <= data.length, label + ' truncated');
    for (let i = 0; i < count; i++, offset += 32) {
      const x = data.readFloatLE(offset) + origin[0];
      const y = data.readFloatLE(offset + 4) + origin[1];
      const z = data.readFloatLE(offset + 8) + origin[2];
      assert(Number.isFinite(x + y + z), label + ' invalid vertex');
      if (name === 'water') {
        assert(Math.abs(y - level) < .00001, label + ' incorrect water level');
        assert(data.readFloatLE(offset + 16) > .999, label + ' incorrect normal');
        const depth = data.readFloatLE(offset + 24), exposure = data.readFloatLE(offset + 28);
        assert(depth >= 0 && depth <= 1 && exposure >= 0 && exposure <= 1, label + ' invalid depth or exposure');
        // The radial lake seam, its centre and the two ocean caps reuse
        // positions. A mismatch splits reflected light as the camera moves.
        const position = Math.round(100*x) + ',' + Math.round(100*z);
        const previous = shoreline.get(position);
        if (previous) assert(Math.abs(previous.depth-depth)<1e-5 && Math.abs(previous.exposure-exposure)<1e-5,
          label + ' discontinuous wind or depth at '+position);
        else shoreline.set(position,{depth,exposure});
        shallow = Math.min(shallow, depth);
        deep = Math.max(deep, depth);
        sheltered = Math.min(sheltered, exposure);
        open = Math.max(open, exposure);
      } else if (y < .072 || y > 3.93) continue;
      const segments = grid.get(cell(x, z));
      if (!segments) continue;
      // Sign brackets overhang the outer edge of the barrier slightly.
      const margin = name === 'graphite' && y > 1.30 ? 9.35 : 9.56;
      for (const s of segments) {
        const u = x - s.x, v = z - s.z;
        const t = Math.min(1, Math.max(0, (u * s.dx + v * s.dz) / s.squared));
        if ((u - t * s.dx) ** 2 + (v - t * s.dz) ** 2 < margin ** 2)
          assert.fail(label + ' intrudes on route near ' + [x, y, z].join(', '));
      }
    }
    for (let i = 0; i < indices; i++, offset += 4)
      assert(data.readUInt32LE(offset) < count, label + ' invalid index');
  }
  assert.equal(sheets, level === undefined ? 0 : 1, id + ' wrong number of water surfaces');
  if (sheets) assert(sheltered < .15 && open > .85, id + ' incomplete water wind mask');
  if (sheets) assert(shallow === 0 && deep === 1, id + ' missing shelf or deep water');
  if (id === 'harbour') assert(!readFileSync('worlds/kestrel_harbour.world','utf8').includes('dock_water'), 'duplicate dock water');
  assert.equal(offset, data.length, id + ' unexpected trailing data');
  assert(triangles < 400000, id + ' exceeds triangle budget');
  assert.equal(zones[id].length, 4, id + ' missing district');
  let last = 0;
  for (const [start, end, bank, title] of zones[id]) {
    assert(start >= last && start < end && end <= length, id + ' invalid range for ' + title);
    assert(Math.abs(bank) === 1 && pivots.has('zone ' + title), id + ' missing ' + title);
    last = end;
  }
  if (id !== 'mesa' && id !== 'harbour')
    assert(pivots.has('race flags') && pivots.has('flag trim'), id + ' missing flag parts');
  if (id === 'sakura')
    for (const part of ['rim', 'spokes', 'paint', 'cabins', 'windows'])
      assert.deepEqual(pivots.get('wheel ' + part), [34, 54, 284], 'wheel ' + part + ' pivot');
  console.log(id, Math.round(length) + ' m', zones[id].length + ' zones', triangles + ' triangles');
}

assert.equal(statSync(root + '/meshes/foliage.rgba').size, 5592404, 'Incomplete 1024px RGBA mip chain');
for (const id of Object.keys(zones)) checkCourse(id);
